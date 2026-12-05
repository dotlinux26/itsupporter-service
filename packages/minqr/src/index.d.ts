export interface VietQrConfig {
  bankBin: string;
  accountNumber: string;
  accountName: string;
}

export interface QrPayloadTag {
  tag: string;
  value: string;
  children?: QrPayloadTag[];
}

export interface VietQrParseResult {
  rawPayload: string;
  format: 'VIETQR' | 'EMVCO' | 'UNKNOWN';
  fields: {
    bankBin: string | null;
    accountNumber: string | null;
    accountName: string | null;
    amount: number | null;
    transferContent: string | null;
    currency: string | null;
    country: string | null;
  };
  checksum: {
    expected: string | null;
    actual: string | null;
    valid: boolean | null;
  };
  tags: QrPayloadTag[];
  warnings: string[];
}

export class MinqrError extends Error {
  constructor(message: string);
}

export function buildVietQrPayload(
  config: VietQrConfig,
  amount: number,
  transferContent: string
): string;
export function generateVietQrDataUrl(
  config: VietQrConfig,
  amount: number,
  transferContent: string
): Promise<string>;
export function parseEmvCoTlv(input: string): Array<QrPayloadTag & { offset: number }>;
export function parseVietQrPayload(rawPayload: string): VietQrParseResult;
export function decodeQrImage(imageBytes: Uint8Array): Promise<VietQrParseResult>;
