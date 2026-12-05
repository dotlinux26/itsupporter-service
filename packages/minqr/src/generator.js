import QRCode from 'qrcode';
import { buildVietQrPayload } from './core.js';

export async function generateVietQrDataUrl(config, amount, transferContent) {
  const payload = buildVietQrPayload(config, amount, transferContent);
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 3,
    width: 600,
    color: { dark: '#000000', light: '#FFFFFF' },
  });
}
