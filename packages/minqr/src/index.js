import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { prepareZXingModule } from 'zxing-wasm/reader';
import { decodeQrImage } from './decode.js';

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

export { MinqrError, buildVietQrPayload, parseEmvCoTlv, parseVietQrPayload } from './core.js';
export { generateVietQrDataUrl } from './generator.js';
export { decodeQrImage };
