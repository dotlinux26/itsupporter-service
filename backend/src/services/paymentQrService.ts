import QRCode from 'qrcode';
import { getSystemSettings } from './settingsService.js';
import { AppError } from '../utils/AppError.js';

export interface PaymentQrConfig {
  bankBin: string;
  accountNumber: string;
  accountName: string;
}

function normalizeCharacters(value: string): string {
  return value
    .replace(/[đĐ]/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 .&/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function normalizeText(value: string, label: string, maxLength: number): string {
  const normalized = normalizeCharacters(value);
  if (!normalized || normalized.length > maxLength) {
    throw new AppError('VALIDATION_ERROR', `${label} phải có từ 1 đến ${maxLength} ký tự hợp lệ.`, 400);
  }
  return normalized;
}

export function buildOrderTransferContent(orderCode: string, packageName: string): string {
  const normalizedOrderCode = normalizeText(orderCode, 'Mã đơn', 25);
  const normalizedPackageName = normalizeCharacters(packageName);
  const availablePackageLength = Math.max(0, 25 - normalizedOrderCode.length - 1);
  const packagePrefix = normalizedPackageName.slice(0, availablePackageLength).trimEnd();
  const truncatedPackageName =
    packagePrefix.length < normalizedPackageName.length && packagePrefix.includes(' ')
      ? packagePrefix.slice(0, packagePrefix.lastIndexOf(' '))
      : packagePrefix;
  const transferContent =
    truncatedPackageName && availablePackageLength > 0
      ? `${normalizedOrderCode} ${truncatedPackageName}`
      : normalizedOrderCode;

  return normalizeText(transferContent, 'Nội dung chuyển khoản', 25);
}

export function normalizePaymentQrConfig(input: PaymentQrConfig): PaymentQrConfig {
  const bankBin = input.bankBin.trim();
  const accountNumber = input.accountNumber.trim();
  const accountName = normalizeText(input.accountName, 'Tên chủ tài khoản', 25);

  if (!/^\d{6}$/.test(bankBin)) {
    throw new AppError('VALIDATION_ERROR', 'Mã BIN ngân hàng phải gồm đúng 6 chữ số.', 400);
  }
  if (!/^\d{1,19}$/.test(accountNumber)) {
    throw new AppError('VALIDATION_ERROR', 'Số tài khoản phải gồm 1 đến 19 chữ số.', 400);
  }

  return { bankBin, accountNumber, accountName };
}

function tlv(tag: string, value: string): string {
  const length = Buffer.byteLength(value, 'utf8');
  if (length > 99) {
    throw new AppError('VALIDATION_ERROR', 'Một trường dữ liệu QR vượt quá độ dài cho phép.', 400);
  }
  return `${tag}${String(length).padStart(2, '0')}${value}`;
}

function crc16CcittFalse(value: string): string {
  let crc = 0xffff;
  for (let index = 0; index < value.length; index += 1) {
    crc ^= value.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPaymentQrPayload(
  input: PaymentQrConfig,
  amount: number,
  transferContent: string
): string {
  const config = normalizePaymentQrConfig(input);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 500_000_000) {
    throw new AppError('VALIDATION_ERROR', 'Số tiền phải từ 1 đến 500.000.000 VNĐ.', 400);
  }
  const memo = normalizeText(transferContent, 'Nội dung chuyển khoản', 25);
  const beneficiaryAccount = tlv('00', config.bankBin) + tlv('01', config.accountNumber);
  const vietQrAccount = tlv('00', 'A000000727') + tlv('01', beneficiaryAccount) + tlv('02', 'QRIBFTTA');
  const additionalData = tlv('08', memo);
  const payload =
    tlv('00', '01') +
    tlv('01', '12') +
    tlv('38', vietQrAccount) +
    tlv('53', '704') +
    tlv('54', String(amount)) +
    tlv('58', 'VN') +
    tlv('59', config.accountName) +
    tlv('62', additionalData) +
    '6304';

  return `${payload}${crc16CcittFalse(payload)}`;
}

export async function generatePaymentQrDataUrl(
  config: PaymentQrConfig,
  amount: number,
  transferContent: string
): Promise<string> {
  const payload = buildPaymentQrPayload(config, amount, transferContent);
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 3,
    width: 600,
    color: { dark: '#000000', light: '#FFFFFF' },
  });
}

export async function getOrderPaymentQr(
  orderCode: string,
  amount: number,
  packageName: string
): Promise<{ dataUrl: string | null; transferContent: string }> {
  const transferContent = buildOrderTransferContent(orderCode, packageName);
  const settings = getSystemSettings();
  const config = {
    bankBin: settings.paymentBankBin,
    accountNumber: settings.paymentAccountNumber,
    accountName: settings.paymentAccountName,
  };
  if (!config.bankBin && !config.accountNumber && !config.accountName) {
    return { dataUrl: null, transferContent };
  }

  const dataUrl = await generatePaymentQrDataUrl(config, amount, transferContent);
  return { dataUrl, transferContent };
}
