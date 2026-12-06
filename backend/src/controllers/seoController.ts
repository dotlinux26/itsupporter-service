import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response, NextFunction } from 'express';
import { getDb } from '../config/database.js';
import { getSystemSettings } from '../services/settingsService.js';
import logger from '../utils/logger.js';
import { SEO_ORIGIN, SEO_LOGO, INDEX_ROBOTS, NOINDEX_ROBOTS, absoluteSeoImage,
  canonicalSeoUrl, cleanMetadata, normalizeSeoPath, renderSeoHtml, type HtmlSEO } from '../utils/seoHtml.js';

const directory = path.dirname(fileURLToPath(import.meta.url));
const frontendRoots = [path.resolve(process.cwd(), 'frontend'), path.resolve(process.cwd(), '../frontend'),
  path.resolve(directory, '../../../frontend'), path.resolve(directory, '../../frontend'), '/var/www/itsupporter/frontend'];
const publicPages: Record<string, [string, string]> = {
  '/': ['Vệ sinh và bảo dưỡng PC, laptop tại HaUI', 'Đặt lịch vệ sinh, bảo dưỡng PC và laptop với IT Supporter HaUI; tiếp nhận trực tiếp tại phòng làm việc của đội.'],
  '/services': ['Gói dịch vụ PC và laptop', 'Xem các gói vệ sinh, bảo dưỡng và nâng cấp PC, laptop cùng thông tin dịch vụ của IT Supporter HaUI.'],
  '/about': ['Về đội IT Supporter HaUI', 'Tìm hiểu đội IT Supporter HaUI và hoạt động hỗ trợ, vệ sinh, bảo dưỡng máy tính tại Đại học Công nghiệp Hà Nội.'],
  '/terms': ['Điều khoản dịch vụ', 'Đọc điều khoản sử dụng tài khoản, đặt lịch, tiếp nhận thiết bị và các cam kết dịch vụ của IT Supporter HaUI.'],
  '/privacy': ['Quyền riêng tư và bảo mật', 'Tìm hiểu cách IT Supporter HaUI sử dụng dữ liệu tài khoản, đặt lịch, cứu trợ và các lựa chọn về quyền riêng tư của bạn.'],
  '/minqr': ['minqr QR Playground', 'Tạo và thử nghiệm mã QR trong minqr QR Playground của IT Supporter HaUI.'],
};
const accountPages: Record<string, string> = {
  '/login': 'Đăng nhập', '/register': 'Đăng ký tài khoản', '/forgot-password': 'Khôi phục mật khẩu',
  '/account-recovery': 'Cứu trợ tài khoản', '/public-orders': 'Tra cứu đơn hàng', '/booking': 'Đặt lịch dịch vụ',
  '/booking/invite': 'Xác nhận lịch hẹn', '/profile': 'Hồ sơ tài khoản', '/orders': 'Đơn hàng của bạn', '/my-vouchers': 'Voucher của bạn',
};

function getTemplate(): string | undefined {
  const file = frontendRoots.map((root) => path.join(root, 'dist/index.html')).find((candidate) => fs.existsSync(candidate));
  if (!file) return undefined;
  const html = fs.readFileSync(file, 'utf8');
  return /<\/head>/i.test(html) ? html : undefined;
}
function page(pathname: string, title: string, description: string, indexable = true): HtmlSEO {
  return { path: pathname, title: `${title} | IT Supporter HaUI`, description, indexable };
}
interface SeoDependencies {
  getDb: typeof getDb;
  getSystemSettings: typeof getSystemSettings;
  readTemplate: () => string | undefined;
}

function resolvePage(pathname: string, dependencies: SeoDependencies): { metadata: HtmlSEO; status: number } {
  const copy = publicPages[pathname];
  if (copy) {
    const metadata = page(pathname, ...copy);
    if (pathname === '/') {
      const settings = dependencies.getSystemSettings();
      metadata.jsonLd = { '@context': 'https://schema.org', '@graph': [
        { '@type': 'Organization', '@id': `${SEO_ORIGIN}/#organization`, name: cleanMetadata(settings.teamName),
          url: `${SEO_ORIGIN}/`, logo: SEO_LOGO, address: { '@type': 'PostalAddress', streetAddress: settings.workshopAddress },
          telephone: settings.contactPhone || undefined, email: settings.contactEmail || undefined },
        { '@type': 'WebSite', '@id': `${SEO_ORIGIN}/#website`, name: cleanMetadata(settings.teamName),
          url: `${SEO_ORIGIN}/`, inLanguage: 'vi', publisher: { '@id': `${SEO_ORIGIN}/#organization` } },
      ] };
    }
    return { metadata, status: 200 };
  }
  const serviceMatch = /^\/services\/(\d+)$/.exec(pathname);
  if (serviceMatch && Number.isSafeInteger(Number(serviceMatch[1]))) {
    const service = dependencies.getDb().prepare('SELECT id, name, description, price, image FROM service_packages WHERE id = ? AND is_active = 1')
      .get(Number(serviceMatch[1])) as { id: number; name: string; description: string; price: number; image: string | null } | undefined;
    if (service) {
      const metadata = page(`/services/${service.id}`, cleanMetadata(service.name, 90), cleanMetadata(service.description)
        || 'Thông tin gói dịch vụ PC, laptop và đặt lịch tiếp nhận tại IT Supporter HaUI.');
      metadata.image = service.image || undefined;
      metadata.jsonLd = { '@context': 'https://schema.org', '@type': 'Service', name: cleanMetadata(service.name),
        description: metadata.description, url: canonicalSeoUrl(metadata.path), image: absoluteSeoImage(service.image),
        provider: { '@id': `${SEO_ORIGIN}/#organization`, '@type': 'Organization', name: 'IT Supporter HaUI' },
        ...(Number.isFinite(service.price) && service.price >= 0 ? { offers: { '@type': 'Offer', price: service.price,
          priceCurrency: 'VND', url: canonicalSeoUrl(metadata.path) } } : {}),
      };
      return { metadata, status: 200 };
    }
  }
  const technicianMatch = /^\/(?:ktv|technicians\/profile)\/([^/]+)$/.exec(pathname);
  if (technicianMatch) {
    let alias: string;
    try { alias = decodeURIComponent(technicianMatch[1]).replace(/[./]+$/, '').trim(); } catch { alias = ''; }
    if (alias) {
      const numeric = /^\d+$/.test(alias);
      const technician = dependencies.getDb().prepare(`SELECT u.id, u.name, u.avatar_url, p.bio, p.alias
        FROM users u LEFT JOIN technician_profiles p ON p.user_id = u.id
        WHERE u.role = 'TECHNICIAN' AND u.status = 'ACTIVE' AND u.is_deleted = 0
        AND (${numeric ? 'u.id = ? OR LOWER(p.alias) = LOWER(?)' : "LOWER(p.alias) = LOWER(?) OR LOWER(u.name) = LOWER(?) OR (instr(u.email, '@') > 0 AND LOWER(substr(u.email, 1, instr(u.email, '@') - 1)) = LOWER(?))"})
        ORDER BY u.id LIMIT 1`).get(...(numeric ? [Number(alias), alias] : [alias, alias, alias])) as
          { id: number; name: string; avatar_url: string | null; bio: string | null; alias: string | null } | undefined;
      if (technician) {
        const slug = encodeURIComponent(technician.alias?.trim() || String(technician.id));
        const name = cleanMetadata(technician.name, 90);
        const metadata = page(`/ktv/${slug}`, `${name} – Kỹ thuật viên`, cleanMetadata(technician.bio)
          || `Hồ sơ kỹ thuật viên ${name} thuộc IT Supporter HaUI, dịch vụ vệ sinh và bảo dưỡng PC, laptop.`);
        Object.assign(metadata, { image: `${SEO_ORIGIN}/api/public/ktv/${slug}/og-image`, imageWidth: 1200, imageHeight: 630, type: 'profile' });
        metadata.jsonLd = { '@context': 'https://schema.org', '@type': 'ProfilePage', url: canonicalSeoUrl(metadata.path),
          mainEntity: { '@type': 'Person', name, url: canonicalSeoUrl(metadata.path), description: metadata.description,
            ...(technician.avatar_url ? { image: absoluteSeoImage(technician.avatar_url) } : {}),
            worksFor: { '@type': 'Organization', '@id': `${SEO_ORIGIN}/#organization`, name: 'IT Supporter HaUI' } } };
        return { metadata, status: 200 };
      }
    }
  }
  const accountTitle = accountPages[pathname];
  if (accountTitle || /^\/(?:admin|manager|technician)(?:\/|$)/.test(pathname) || /^\/orders\/[^/]+(?:\/chat)?$/.test(pathname)) {
    return { metadata: page(pathname, accountTitle || 'Quản lý dịch vụ',
      'Truy cập tài khoản và quản lý dịch vụ trên hệ thống IT Supporter HaUI.', false), status: 200 };
  }
  return { metadata: page(pathname, 'Không tìm thấy trang', 'Không tìm thấy trang được yêu cầu. Trở về IT Supporter HaUI để tiếp tục.', false), status: 404 };
}

/** Reuses the built SPA body and supplies route metadata before JavaScript runs. */
export function createSeoHtmlHandler(dependencies: SeoDependencies = { getDb, getSystemSettings, readTemplate: getTemplate }) {
  return function handleHtml(req: Request, res: Response, next: NextFunction): void {
    const isAssetPath = /\.[a-z0-9]{1,8}$/i.test(req.path) && !/^\/(?:ktv|technicians\/profile)\//.test(req.path);
    if (/^\/(?:api|uploads|assets)(?:\/|$)/.test(req.path) || isAssetPath) {
      next();
      return;
    }
    let template: string | undefined;
    try {
      template = dependencies.readTemplate();
      if (!template) throw new Error('Frontend build index.html is missing or invalid');
      const pathname = normalizeSeoPath(req.path);
      const { metadata, status } = resolvePage(pathname, dependencies);
      if (status === 200 && metadata.indexable && pathname !== metadata.path) {
        res.redirect(301, canonicalSeoUrl(metadata.path));
        return;
      }
      res.setHeader('X-Robots-Tag', metadata.indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS);
      res.setHeader('Cache-Control', metadata.indexable ? 'public, max-age=60, s-maxage=300' : 'no-store');
      res.status(status).type('html').send(renderSeoHtml(template, metadata));
    } catch (err) {
      logger.error({ err }, 'Unable to render SEO HTML');
      res.setHeader('X-Robots-Tag', NOINDEX_ROBOTS);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Retry-After', '60');
      const metadata = page(normalizeSeoPath(req.path), 'Tạm thời chưa thể tải trang', 'Vui lòng thử lại sau.', false);
      res.status(503).type('html').send(renderSeoHtml(template || '<!doctype html><html lang="vi"><head><meta charset="UTF-8"></head><body><p>Vui lòng thử lại sau.</p></body></html>', metadata));
    }
  };
}

export const handleSeoHtml = createSeoHtmlHandler();
