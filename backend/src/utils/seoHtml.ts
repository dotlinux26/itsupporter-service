export const SEO_ORIGIN = 'https://itsupporter.io.vn';
export const SEO_LOGO = `${SEO_ORIGIN}/logo_bo3goc.png`;
export const INDEX_ROBOTS = 'index, follow, max-image-preview:large';
export const NOINDEX_ROBOTS = 'noindex, follow';

export interface HtmlSEO {
  title: string;
  description: string;
  path: string;
  indexable: boolean;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string;
  type?: string;
  jsonLd?: unknown;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

export function cleanMetadata(value: unknown, limit = 160): string {
  const text = String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`~>|]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return Array.from(text).slice(0, limit).join('');
}

export function absoluteSeoImage(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return SEO_LOGO;
  try {
    const url = new URL(value, SEO_ORIGIN);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : SEO_LOGO;
  } catch { return SEO_LOGO; }
}

export function normalizeSeoPath(value: string): string {
  const path = value.split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/');
  return `/${path.replace(/^\/+|\/+$/g, '')}`;
}

export function canonicalSeoUrl(path: string): string {
  return `${SEO_ORIGIN}${normalizeSeoPath(path)}`;
}

/** Render route metadata without touching Vite's application scripts or body. */
export function renderSeoHtml(template: string, metadata: HtmlSEO): string {
  const canonical = canonicalSeoUrl(metadata.path);
  const image = absoluteSeoImage(metadata.image);
  const isLogo = image === SEO_LOGO;
  const width = metadata.imageWidth ?? (isLogo ? 1667 : undefined);
  const height = metadata.imageHeight ?? (isLogo ? 1668 : undefined);
  const robots = metadata.indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS;
  const meta = (attribute: 'name' | 'property', key: string, content: string | number) =>
    `<meta ${attribute}="${escapeHtml(key)}" content="${escapeHtml(content)}" />`;
  const tags = [
    `<title>${escapeHtml(metadata.title)}</title>`,
    meta('name', 'description', metadata.description),
    meta('name', 'robots', robots),
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    meta('property', 'og:type', metadata.type || 'website'),
    meta('property', 'og:site_name', 'IT Supporter HaUI'),
    meta('property', 'og:locale', 'vi_VN'),
    meta('property', 'og:url', canonical),
    meta('property', 'og:title', metadata.title),
    meta('property', 'og:description', metadata.description),
    meta('property', 'og:image', image),
    meta('property', 'og:image:alt', metadata.imageAlt || metadata.title),
    meta('name', 'twitter:card', width && height && width / height > 1.4 ? 'summary_large_image' : 'summary'),
    meta('name', 'twitter:url', canonical),
    meta('name', 'twitter:title', metadata.title),
    meta('name', 'twitter:description', metadata.description),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', metadata.imageAlt || metadata.title),
  ];
  if (image.startsWith('https://')) tags.push(meta('property', 'og:image:secure_url', image));
  if (width && height) tags.push(meta('property', 'og:image:width', width), meta('property', 'og:image:height', height));
  if (metadata.jsonLd) {
    const json = JSON.stringify(metadata.jsonLd).replace(/[<>&\u2028\u2029]/g, (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
    tags.push(`<script id="dynamic-seo-jsonld" type="application/ld+json">${json}</script>`);
  }

  return template
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\b[^>]*>/gi, (tag) => /\b(?:name|property)\s*=\s*["'](?:description|keywords|robots|googlebot|og:[^"']+|twitter:[^"']+)["']/i.test(tag) ? '' : tag)
    .replace(/<link\b[^>]*>/gi, (tag) => /\brel\s*=\s*["']canonical["']/i.test(tag) ? '' : tag)
    .replace(/<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<html\b([^>]*)>/i, (_tag, attributes: string) => `<html${attributes.replace(/\s+lang\s*=\s*["'][^"']*["']/i, '')} lang="vi">`)
    .replace(/<\/head>/i, () => `${tags.join('\n    ')}\n  </head>`);
}
