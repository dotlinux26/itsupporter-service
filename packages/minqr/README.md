# minqr

`minqr` builds VietQR/EMVCo payment payloads locally, renders them as QR images,
and decodes QR images for assisted bank-account setup. The decoder preserves the
raw payload and parsed tags, reports CRC status and warnings, and only extracts
bank fields it recognizes; it does not guess unsupported formats.

[Try the interactive browser playground](https://itsupporter.io.vn/minqr).

## Install

```sh
npm install @dotlinux26/minqr
```

## Node.js API

```js
import {
  buildVietQrPayload,
  decodeQrImage,
  generateVietQrDataUrl,
  parseVietQrPayload,
} from '@dotlinux26/minqr';
import { readFile } from 'node:fs/promises';

const config = {
  bankBin: '000000',
  accountNumber: '0000000000',
  accountName: 'TEST ACCOUNT',
};

const payload = buildVietQrPayload(config, 10000, 'ORD-000006 ITS-SERVICE');
const imageDataUrl = await generateVietQrDataUrl(config, 10000, 'ORD-000006 ITS-SERVICE');
const parsedPayload = parseVietQrPayload(payload);
const importedQr = await decodeQrImage(new Uint8Array(await readFile('bank-qr.png')));
```

The Node.js entry requires Node.js 20 or later. Its `decodeQrImage` accepts one
encoded image as a `Uint8Array` (including Node.js `Buffer`) and is limited to
5 MiB. It loads the version-matched ZXing WebAssembly reader from the installed
`zxing-wasm` package rather than a CDN.

## Browser API

```js
import { decodeQrImage, generateVietQrDataUrl } from '@dotlinux26/minqr/browser';

const result = await decodeQrImage(new Uint8Array(await imageFile.arrayBuffer()));
const qrImage = await generateVietQrDataUrl(config, 10000, 'MINQR DEMO');
```

For on-demand decoding, import `decodeQrImage` from `@dotlinux26/minqr/browser/decode`.

The browser entry does not depend on Node.js APIs. ZXing's reader WASM is
downloaded from the CDN configured by `zxing-wasm` on first use; the selected
image bytes themselves stay in the browser and are not uploaded by `@dotlinux26/minqr`.
`decodeQrImage` has the same 5 MiB limit in both runtimes.

The image decoder supports QR Code symbols. `parseVietQrPayload` can also be
used directly with a decoded string. For unsupported or malformed EMVCo
payloads, it returns the original payload and warnings. CRC validity is reported
separately so callers can prevent untrusted fields from being auto-applied.

## License

This package is released under the MIT License. Third-party dependencies and
their upstream licenses are listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
