import type { RequestHandler } from 'express';
import config from '../config/index.js';
import { AppError } from '../utils/AppError.js';

const OFFICIAL_FRONTEND_ORIGIN = 'https://itsupporter.io.vn';
type HeaderValue = string | string[] | undefined;
export interface OrderChangePostHeaders {
  'content-type'?: HeaderValue;
  origin?: HeaderValue;
  'sec-fetch-site'?: HeaderValue;
}
type GuardResult = { allowed: true } | { allowed: false; status: 403 | 415; message: string };

export function orderChangeTrustedOrigins(publicBaseUrl: string, corsOrigins: readonly string[]): ReadonlySet<string> {
  const origins = new Set<string>([OFFICIAL_FRONTEND_ORIGIN]);
  for (const value of [publicBaseUrl, ...corsOrigins]) {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) origins.add(url.origin);
    } catch { /* Ignore invalid configuration entries; never grant wildcard or opaque origins. */ }
  }
  return origins;
}

/** A simple HTML form cannot satisfy the JSON requirement; browser writes must also have a trusted Origin. */
export function validateOrderChangePostHeaders(headers: OrderChangePostHeaders, trustedOrigins: ReadonlySet<string>): GuardResult {
  if (typeof headers['content-type'] !== 'string' || headers['content-type'].split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return { allowed: false, status: 415, message: 'Yêu cầu thay đổi đơn phải sử dụng Content-Type application/json.' };
  }

  let trustedOrigin = false;
  if (headers.origin !== undefined) {
    const origin = headers.origin;
    if (typeof origin !== 'string' || !/^https?:\/\/[^/\\?#\s\u0000-\u001F]+$/i.test(origin)) {
      return { allowed: false, status: 403, message: 'Nguồn gửi yêu cầu không được phép.' };
    }
    try {
      const url = new URL(origin);
      trustedOrigin = !url.username && !url.password && trustedOrigins.has(url.origin);
    } catch { trustedOrigin = false; }
    if (!trustedOrigin) return { allowed: false, status: 403, message: 'Nguồn gửi yêu cầu không được phép.' };
  }

  const fetchSite = headers['sec-fetch-site'];
  if (fetchSite !== undefined) {
    if (typeof fetchSite !== 'string' || !['same-origin', 'same-site', 'cross-site', 'none'].includes(fetchSite.trim().toLowerCase())) {
      return { allowed: false, status: 403, message: 'Thông tin nguồn gửi yêu cầu không hợp lệ.' };
    }
    if (fetchSite.trim().toLowerCase() === 'cross-site' && !trustedOrigin) {
      return { allowed: false, status: 403, message: 'Yêu cầu từ website bên ngoài không được phép.' };
    }
  }
  // Non-browser API clients may send JSON without Origin/Fetch Metadata headers.
  return { allowed: true };
}

export function createOrderChangePostGuard(options: { publicBaseUrl: string; corsOrigin: readonly string[] }): RequestHandler {
  const origins = orderChangeTrustedOrigins(options.publicBaseUrl, options.corsOrigin);
  return (req, _res, next) => {
    const result = validateOrderChangePostHeaders(req.headers, origins);
    if (!result.allowed) { next(new AppError(result.status === 403 ? 'FORBIDDEN' : 'VALIDATION_ERROR', result.message, result.status)); return; }
    next();
  };
}

export const orderChangePostGuard = createOrderChangePostGuard(config);
