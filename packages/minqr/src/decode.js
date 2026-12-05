import { readBarcodes } from 'zxing-wasm/reader';
import { MinqrError, parseVietQrPayload } from './core.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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
