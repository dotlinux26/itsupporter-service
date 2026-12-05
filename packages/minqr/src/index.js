import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import QRCode from 'qrcode';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

const MAX_PAYLOAD_BYTES = 8192;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const VIETQR_GUID = 'A000000727';

const require = createRequire(import.meta.url);
const readerPath = require.resolve('zxing-wasm/reader');
const readerWasmPath = path.resolve(path.dirname(readerPath), '..', '..', 'reader', 'zxing_reader.wasm');
const wasmBytes = readFileSync(readerWasmPath);
const wasmBinary = new Uint8Array(wasmBytes.byteLength);
wasmBinary.set(wasmBytes);

prepareZXingModule({
  overrides: {
    wasmBinary: wasmBinary.buffer,
  },
});

export class MinqrError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MinqrError';
  }
}

function assertText(value, label, maxBytes) {
  if (typeof value !== 'string' || value.length === 0 || Buffer.byteLength(value, 'utf8') > maxBytes) {
    throw new MinqrError(`${label} must be a non-empty string of at most ${maxBytes} bytes.`);
  }
}

function tlv(tag, value) {
  const length = Buffer.byteLength(value, 'utf8');
  if (length > 99) {
    throw new MinqrError(`TLV value for tag ${tag} exceeds 99 bytes.`);
  }
  return `${tag}${String(length).padStart(2, '0')}${value}`;
}

function normalizeConfig(config) {
  if (!config || typeof config !== 'object') {
    throw new MinqrError('A VietQR bank account configuration is required.');
  }

  const bankBin = String(config.bankBin ?? '').trim();
  const accountNumber = String(config.accountNumber ?? '').trim();
  const accountName = String(config.accountName ?? '').trim();

  if (!/^\d{6}$/.test(bankBin)) {
    throw new MinqrError('Bank BIN must contain exactly 6 digits.');
  }
  if (!/^\d{1,19}$/.test(accountNumber)) {
    throw new MinqrError('Account number must contain 1 to 19 digits.');
  }
  assertText(accountName, 'Account name', 25);

  return { bankBin, accountNumber, accountName };
}

function crc16CcittFalse(value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value, 'utf8');
  let crc = 0xffff;

  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQrPayload(config, amount, transferContent) {
  const normalized = normalizeConfig(config);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 500_000_000) {
    throw new MinqrError('Amount must be an integer from 1 to 500,000,000 VND.');
  }
  assertText(transferContent, 'Transfer content', 25);

  const beneficiaryAccount = tlv('00', normalized.bankBin) + tlv('01', normalized.accountNumber);
  const vietQrAccount = tlv('00', VIETQR_GUID) + tlv('01', beneficiaryAccount) + tlv('02', 'QRIBFTTA');
  const additionalData = tlv('08', transferContent);
  const payload =
    tlv('00', '01') +
    tlv('01', '12') +
    tlv('38', vietQrAccount) +
    tlv('53', '704') +
    tlv('54', String(amount)) +
    tlv('58', 'VN') +
    tlv('59', normalized.accountName) +
    tlv('62', additionalData) +
    '6304';

  return `${payload}${crc16CcittFalse(payload)}`;
}

export async function generateVietQrDataUrl(config, amount, transferContent) {
  const payload = buildVietQrPayload(config, amount, transferContent);
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 3,
    width: 600,
    color: { dark: '#000000', light: '#FFFFFF' },
  });
}

export function parseEmvCoTlv(input) {
  assertText(input, 'EMVCo payload', MAX_PAYLOAD_BYTES);
  const bytes = Buffer.from(input, 'utf8');
  const fields = [];
  let offset = 0;

  while (offset < bytes.length) {
    if (offset + 4 > bytes.length) {
      throw new MinqrError('Malformed EMVCo TLV payload: incomplete tag or length.');
    }

    const tag = bytes.toString('ascii', offset, offset + 2);
    const lengthText = bytes.toString('ascii', offset + 2, offset + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) {
      throw new MinqrError('Malformed EMVCo TLV payload: tag and length must be two digits.');
    }

    const length = Number(lengthText);
    const valueStart = offset + 4;
    const valueEnd = valueStart + length;
    if (valueEnd > bytes.length) {
      throw new MinqrError(`Malformed EMVCo TLV payload: tag ${tag} exceeds the payload length.`);
    }

    fields.push({
      tag,
      value: bytes.subarray(valueStart, valueEnd).toString('utf8'),
      offset,
    });
    offset = valueEnd;
  }

  return fields;
}

function findValue(fields, tag) {
  return fields.find((field) => field.tag === tag)?.value ?? null;
}

function parseNestedValue(value, warning, label) {
  if (value === null) return [];
  try {
    return parseEmvCoTlv(value);
  } catch (error) {
    if (!(error instanceof MinqrError)) throw error;
    warning.push(`${label} is not valid nested EMVCo TLV data.`);
    return [];
  }
}

function parseNested(fields, tag, warning, label) {
  return parseNestedValue(findValue(fields, tag), warning, label);
}

function parseAmount(value, warnings) {
  if (value === null) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    warnings.push('The amount field is not a valid numeric amount.');
    return null;
  }

  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    warnings.push('The amount field is outside the supported numeric range.');
    return null;
  }
  return amount;
}

function emptyResult(rawPayload, warnings) {
  return {
    rawPayload,
    format: 'UNKNOWN',
    fields: {
      bankBin: null,
      accountNumber: null,
      accountName: null,
      amount: null,
      transferContent: null,
      currency: null,
      country: null,
    },
    checksum: { expected: null, actual: null, valid: null },
    tags: [],
    warnings,
  };
}

export function parseVietQrPayload(rawPayload) {
  if (typeof rawPayload !== 'string' || rawPayload.length === 0) {
    throw new MinqrError('QR payload must be a non-empty string.');
  }
  if (Buffer.byteLength(rawPayload, 'utf8') > MAX_PAYLOAD_BYTES) {
    throw new MinqrError(`QR payload exceeds the ${MAX_PAYLOAD_BYTES}-byte limit.`);
  }

  const warnings = [];
  let topLevel;
  try {
    topLevel = parseEmvCoTlv(rawPayload);
  } catch (error) {
    if (!(error instanceof MinqrError)) throw error;
    const detail = error instanceof Error ? error.message : 'Invalid EMVCo TLV payload.';
    return emptyResult(rawPayload, [`Payload could not be parsed as EMVCo TLV: ${detail}`]);
  }

  const merchantAccountTags = topLevel.filter((field) => {
    const tagNumber = Number(field.tag);
    return tagNumber >= 26 && tagNumber <= 51;
  });
  const parsedMerchantAccounts = new Map();
  let accountFields = [];
  let recognizedMerchantOffset = null;
  let isVietQr = false;

  for (const merchantAccount of merchantAccountTags) {
    const merchantFields = parseNestedValue(
      merchantAccount.value,
      warnings,
      `Merchant account tag ${merchantAccount.tag}`
    );
    parsedMerchantAccounts.set(merchantAccount.offset, merchantFields);
    if (findValue(merchantFields, '00') === VIETQR_GUID) {
      if (!isVietQr) {
        isVietQr = true;
        recognizedMerchantOffset = merchantAccount.offset;
        accountFields = parseNested(
          merchantFields,
          '01',
          warnings,
          `Bank account data in tag ${merchantAccount.tag}`
        );
      }
    }
  }

  const crcTags = topLevel.filter((field) => field.tag === '63');
  let checksum = { expected: null, actual: null, valid: null };
  if (crcTags.length !== 1 || topLevel[topLevel.length - 1]?.tag !== '63' || !/^[0-9A-Fa-f]{4}$/.test(crcTags[0]?.value ?? '')) {
    warnings.push('The QR payload is missing a valid final CRC field.');
  } else {
    const crcField = crcTags[0];
    const expected = crcField.value.toUpperCase();
    const payloadBytes = Buffer.from(rawPayload, 'utf8');
    const actual = crc16CcittFalse(payloadBytes.subarray(0, crcField.offset + 4));
    checksum = { expected, actual, valid: expected === actual };
    if (!checksum.valid) warnings.push('The QR payload CRC does not match.');
  }

  const bankBin = findValue(accountFields, '00');
  const accountNumber = findValue(accountFields, '01');
  if (!isVietQr) {
    warnings.push('This is not a recognized VietQR merchant account template.');
  }
  if (!bankBin || !/^\d{6}$/.test(bankBin)) {
    warnings.push('A valid 6-digit bank BIN was not found.');
  }
  if (!accountNumber || !/^\d{1,19}$/.test(accountNumber)) {
    warnings.push('A valid bank account number was not found.');
  }
  if (!findValue(topLevel, '59')) {
    warnings.push('An account holder name was not found.');
  }

  const additionalFields = parseNested(topLevel, '62', warnings, 'Additional data');
  const formatIndicator = findValue(topLevel, '00');
  const tags = topLevel.map((field) => {
    const hasMerchantChildren = parsedMerchantAccounts.has(field.offset);
    const hasAdditionalChildren = field.tag === '62';
    if (!hasMerchantChildren && !hasAdditionalChildren) {
      return { tag: field.tag, value: field.value };
    }

    const children = hasMerchantChildren
      ? parsedMerchantAccounts.get(field.offset)
      : additionalFields;
    return {
      tag: field.tag,
      value: field.value,
      children: children.map((child) => ({
        tag: child.tag,
        value: child.value,
        ...(field.offset === recognizedMerchantOffset && child.tag === '01'
          ? { children: accountFields.map(({ tag, value }) => ({ tag, value })) }
          : {}),
      })),
    };
  });

  return {
    rawPayload,
    format: isVietQr ? 'VIETQR' : formatIndicator === '01' ? 'EMVCO' : 'UNKNOWN',
    fields: {
      bankBin: bankBin && /^\d{6}$/.test(bankBin) ? bankBin : null,
      accountNumber: accountNumber && /^\d{1,19}$/.test(accountNumber) ? accountNumber : null,
      accountName: findValue(topLevel, '59'),
      amount: parseAmount(findValue(topLevel, '54'), warnings),
      transferContent: findValue(additionalFields, '08'),
      currency: findValue(topLevel, '53'),
      country: findValue(topLevel, '58'),
    },
    checksum,
    tags,
    warnings,
  };
}

export async function decodeQrImage(imageBytes) {
  if (!(imageBytes instanceof Uint8Array) || imageBytes.byteLength === 0) {
    throw new MinqrError('QR image must be provided as a non-empty Uint8Array.');
  }
  if (imageBytes.byteLength > MAX_IMAGE_BYTES) {
    throw new MinqrError(`QR image exceeds the ${MAX_IMAGE_BYTES}-byte limit.`);
  }

  const results = await readBarcodes(imageBytes, {
    formats: ['QRCode'],
    tryHarder: true,
    maxNumberOfSymbols: 2,
  });
  if (results.length === 0 || !results[0].text) {
    throw new MinqrError('No readable QR code was found in the image.');
  }
  if (results.length > 1) {
    throw new MinqrError('More than one QR code was found; upload an image containing a single QR code.');
  }

  return parseVietQrPayload(results[0].text);
}
