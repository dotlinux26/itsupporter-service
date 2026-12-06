export const SITEMAP_ORIGIN = 'https://itsupporter.io.vn';
export const STATIC_SITEMAP_PATHS = ['/', '/services', '/about', '/terms', '/privacy', '/minqr'] as const;

export interface SitemapSettingRow { key: string; updated_at: string | null }
export interface SitemapPackageRow {
  id: number; is_active: number | boolean; updated_at: string | null; image: string | null;
}
export interface SitemapTechnicianRow {
  id: number; role: string; status: string; is_deleted: number | boolean;
  alias: string | null; avatar_url: string | null;
  user_updated_at: string | null; profile_updated_at: string | null;
  post_created_at: string | null; review_created_at: string | null; order_completed_at: string | null;
}
export interface SitemapEntry { path: string; lastmod?: string; images?: string[] }

export function escapeSitemapXml(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[\uD800-\uDFFF]/gu, '')
    .replace(/[<>&'"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[char]!);
}

/** SQLite datetime('now') values have no suffix but are UTC, not server-local time. */
export function formatSitemapDate(value?: string | null): string | undefined {
  if (!value || value !== value.trim()) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!match) return undefined;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, fraction = '', zone = 'Z'] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (year < 100 || month < 1 || month > 12 || day < 1 || day > daysInMonth) return undefined;
  if (!hourText) return `${yearText}-${monthText}-${dayText}`;
  if (Number(hourText) > 23 || Number(minuteText) > 59 || Number(secondText) > 59) return undefined;
  const date = new Date(`${yearText}-${monthText}-${dayText}T${hourText}:${minuteText}:${secondText}${fraction}${zone}`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function latestSitemapDate(...values: Array<string | null | undefined>): string | undefined {
  return values.map(formatSitemapDate).filter((value): value is string => Boolean(value))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
}

export function canonicalSitemapUrl(path: string): string | undefined {
  if (!path.startsWith('/') || path.startsWith('//') || /[?#\\\s\u0000-\u001F]/.test(path)) return undefined;
  const isAllowed = (candidate: string) => (STATIC_SITEMAP_PATHS as readonly string[]).includes(candidate) ||
    /^\/services\/[1-9]\d*$/.test(candidate) || /^\/ktv\/[^/]+$/.test(candidate);
  if (!isAllowed(path)) return undefined;
  const url = new URL(path, SITEMAP_ORIGIN);
  if (url.origin !== SITEMAP_ORIGIN || url.pathname !== path || !isAllowed(url.pathname)) return undefined;
  return url.href;
}

export function sitemapImageUrl(input?: string | null): string | undefined {
  if (!input || input !== input.trim() || /[\\\u0000-\u001F]/.test(input) || input.startsWith('//')) return undefined;
  if (!/^https?:\/\//i.test(input) && !/^\/?[a-zA-Z0-9_.-]/.test(input)) return undefined;
  try {
    const url = new URL(input, `${SITEMAP_ORIGIN}/`);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined;
    url.hash = '';
    return url.href;
  } catch { return undefined; }
}

const HOME_SETTING_KEYS = new Set([
  'team_name', 'team_name_en', 'workshop_address', 'workshop_address_en', 'booking_notice', 'booking_notice_en',
  'warranty_policy_enabled', 'warranty_policy_days', 'warranty_policy_days_en', 'warranty_policy_title', 'warranty_policy_title_en',
  'late_penalty_minutes', 'late_penalty_percent', 'free_service_after_minutes',
]);

export function buildSitemapEntries(
  settings: SitemapSettingRow[], packages: SitemapPackageRow[], technicians: SitemapTechnicianRow[]
): SitemapEntry[] {
  const activePackages = packages.filter((item) => (item.is_active === 1 || item.is_active === true) && Number.isSafeInteger(item.id) && item.id > 0);
  const activeTechnicians = technicians.filter((item) => item.role === 'TECHNICIAN' && item.status === 'ACTIVE' &&
    (item.is_deleted === 0 || item.is_deleted === false) && Number.isSafeInteger(item.id) && item.id > 0);
  const datesFor = (keys: Set<string>) => settings.filter((item) => keys.has(item.key)).map((item) => item.updated_at);
  const technicianDate = (item: SitemapTechnicianRow) => latestSitemapDate(
    item.user_updated_at, item.profile_updated_at, item.post_created_at, item.review_created_at, item.order_completed_at
  );
  const staticEntries: SitemapEntry[] = [
    { path: '/', lastmod: latestSitemapDate(...datesFor(HOME_SETTING_KEYS), ...activePackages.map((item) => item.updated_at),
      ...activeTechnicians.map(technicianDate)), images: [`${SITEMAP_ORIGIN}/logo_bo3goc.png`] },
    { path: '/services', lastmod: latestSitemapDate(...activePackages.map((item) => item.updated_at)) },
    { path: '/about', lastmod: latestSitemapDate(...datesFor(new Set(['about_markdown', 'about_markdown_en']))) },
    { path: '/terms', lastmod: latestSitemapDate(...datesFor(new Set(['terms_markdown', 'terms_markdown_en']))) },
    { path: '/privacy', lastmod: latestSitemapDate(...datesFor(new Set(['privacy_markdown', 'privacy_markdown_en']))) },
    { path: '/minqr' },
  ];
  const serviceEntries: SitemapEntry[] = activePackages.map((item) => ({
    path: `/services/${item.id}`, lastmod: formatSitemapDate(item.updated_at), images: item.image ? [item.image] : [],
  }));
  const technicianEntries: SitemapEntry[] = activeTechnicians.map((item) => {
    const alias = item.alias?.trim();
    const slug = alias && alias !== '.' && alias !== '..' ? alias : String(item.id);
    return { path: `/ktv/${encodeURIComponent(slug)}`, lastmod: technicianDate(item), images: item.avatar_url ? [item.avatar_url] : [] };
  });
  return [...staticEntries, ...serviceEntries, ...technicianEntries];
}

export function serializeSitemap(entries: SitemapEntry[]): string {
  const uniqueEntries = new Map<string, { lastmod?: string; images: Set<string> }>();
  for (const entry of entries) {
    const loc = canonicalSitemapUrl(entry.path);
    if (!loc) continue;
    const existing = uniqueEntries.get(loc);
    const images = new Set(existing?.images || []);
    for (const image of entry.images || []) {
      const imageUrl = sitemapImageUrl(image);
      if (imageUrl) images.add(imageUrl);
    }
    uniqueEntries.set(loc, { lastmod: latestSitemapDate(existing?.lastmod, entry.lastmod), images });
  }
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'];
  for (const [loc, entry] of uniqueEntries) {
    lines.push('  <url>', `    <loc>${escapeSitemapXml(loc)}</loc>`);
    if (entry.lastmod) lines.push(`    <lastmod>${entry.lastmod}</lastmod>`);
    for (const image of entry.images) lines.push('    <image:image>', `      <image:loc>${escapeSitemapXml(image)}</image:loc>`, '    </image:image>');
    lines.push('  </url>');
  }
  lines.push('</urlset>', '');
  return lines.join('\n');
}
