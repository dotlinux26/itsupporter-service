import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVietQrPayload,
  decodeQrImage,
  generateVietQrDataUrl,
  parseVietQrPayload,
} from '../src/index.js';
import { parseVietQrPayload as parseBrowserPayload } from '../src/browser.js';

const config = {
  bankBin: '000000',
  accountNumber: '0000000000',
  accountName: 'TEST ACCOUNT',
};

test('builds and parses VietQR payloads with validated fields and CRC', () => {
  const payload = buildVietQrPayload(config, 123000, 'ORD-000006 ITS-SERVICE');
  const result = parseVietQrPayload(payload);

  assert.equal(result.format, 'VIETQR');
  assert.equal(result.fields.bankBin, config.bankBin);
  assert.equal(result.fields.accountNumber, config.accountNumber);
  assert.equal(result.fields.accountName, config.accountName);
  assert.equal(result.fields.amount, 123000);
  assert.equal(result.fields.transferContent, 'ORD-000006 ITS-SERVICE');
  assert.equal(result.checksum.valid, true);
  assert.deepEqual(result.warnings, []);
  const merchantAccount = result.tags.find(({ tag }) => tag === '38');
  const bankAccount = merchantAccount?.children?.find(({ tag }) => tag === '01');
  assert.equal(bankAccount?.children?.find(({ tag }) => tag === '01')?.value, config.accountNumber);
});

test('reports checksum failures without dropping decoded fields', () => {
  const payload = buildVietQrPayload(config, 123000, 'ORD-000006 ITS-SERVICE');
  const corrupted = `${payload.slice(0, -1)}${payload.endsWith('0') ? '1' : '0'}`;
  const result = parseVietQrPayload(corrupted);

  assert.equal(result.fields.accountNumber, config.accountNumber);
  assert.equal(result.checksum.valid, false);
  assert.ok(result.warnings.some((warning) => warning.includes('CRC')));
});

test('preserves malformed payloads with a warning for manual review', () => {
  const result = parseVietQrPayload('not-an-emvco-payload');

  assert.equal(result.rawPayload, 'not-an-emvco-payload');
  assert.equal(result.format, 'UNKNOWN');
  assert.equal(result.checksum.valid, null);
  assert.equal(result.warnings.length, 1);
});

test('browser entry parses payloads without the Node-only entry point', () => {
  const payload = buildVietQrPayload(config, 10000, 'MINQR BROWSER');
  const result = parseBrowserPayload(payload);

  assert.equal(result.format, 'VIETQR');
  assert.equal(result.checksum.valid, true);
});

test('decodes an image generated from a VietQR payload', async () => {
  const dataUrl = await generateVietQrDataUrl(config, 10000, 'MINQR TEST');
  const imageBytes = Buffer.from(dataUrl.split(',')[1], 'base64');
  const result = await decodeQrImage(imageBytes);

  assert.equal(result.format, 'VIETQR');
  assert.equal(result.fields.bankBin, config.bankBin);
  assert.equal(result.fields.transferContent, 'MINQR TEST');
  assert.equal(result.checksum.valid, true);
});
