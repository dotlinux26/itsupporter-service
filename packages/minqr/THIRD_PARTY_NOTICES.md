# Third-party notices

`minqr` uses the following third-party packages:

| Package | License | Included components / notes |
|---|---|---|
| [`qrcode`](https://www.npmjs.com/package/qrcode) `^1.5.4` | MIT | QR image encoder |
| [`zxing-wasm`](https://www.npmjs.com/package/zxing-wasm) `3.1.8` | MIT | The upstream project also identifies bundled `zxing-cpp` and its WebAssembly wrapper as Apache-2.0, and `zint` as BSD-3-Clause. See the [upstream license notes](https://github.com/Sec-ant/zxing-wasm#license). |

The Node.js entry loads the matching ZXing reader WASM file from the installed
`zxing-wasm` package. The browser entry uses the CDN location configured by
`zxing-wasm`; it downloads decoder code only, never the QR image being decoded.
