import { buildVietQrPayload, generateVietQrDataUrl, MinqrError } from '@dotlinux26/minqr';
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
  try {
    return buildVietQrPayload(config, amount, memo);
  } catch (error) {
    if (error instanceof MinqrError) {
      throw new AppError('VALIDATION_ERROR', error.message, 400);
    }
    throw error;
  }
}

export async function generatePaymentQrDataUrl(
  config: PaymentQrConfig,
  amount: number,
  transferContent: string
): Promise<string> {
  const normalizedConfig = normalizePaymentQrConfig(config);
  const memo = normalizeText(transferContent, 'Nội dung chuyển khoản', 25);
  try {
    return await generateVietQrDataUrl(normalizedConfig, amount, memo);
  } catch (error) {
    if (error instanceof MinqrError) {
      throw new AppError('VALIDATION_ERROR', error.message, 400);
    }
    throw error;
  }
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
