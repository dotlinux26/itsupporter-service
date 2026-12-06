import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SITEMAP_ORIGIN, STATIC_SITEMAP_PATHS, buildSitemapEntries, canonicalSitemapUrl,
  escapeSitemapXml, formatSitemapDate, latestSitemapDate, serializeSitemap, sitemapImageUrl,
  type SitemapTechnicianRow } from '../src/utils/sitemap.js';

const technician = (patch: Partial<SitemapTechnicianRow> = {}): SitemapTechnicianRow => ({
  id: 7, role: 'TECHNICIAN', status: 'ACTIVE', is_deleted: 0, alias: 'test-tech', avatar_url: '/uploads/avatar.png',
  user_updated_at: '2026-12-01 01:00:00', profile_updated_at: '2026-12-02 01:00:00',
  post_created_at: '2026-12-03 01:00:00', review_created_at: null, order_completed_at: null, ...patch,
});

test('sitemap includes only six static routes, active packages and active public technicians', () => {
  const entries = buildSitemapEntries([], [
    { id: 1, is_active: 1, image: null, updated_at: '2026-12-01 01:00:00' },
    { id: 2, is_active: 0, image: null, updated_at: '2026-12-02 01:00:00' },
  ], [technician(), technician({ id: 8, is_deleted: 1 }), technician({ id: 9, status: 'DISABLED' }), technician({ id: 10, role: 'GUEST' })]);
  assert.deepEqual(entries.map((entry) => entry.path), [...STATIC_SITEMAP_PATHS, '/services/1', '/ktv/test-tech']);
  const xml = serializeSitemap(entries);
  assert.equal((xml.match(/<url>/g) || []).length, 8);
  assert.ok(!xml.includes('/services/2'));
  for (const path of ['/booking', '/public-orders', '/login', '/register', '/forgot-password', '/account-recovery', '/profile', '/orders', '/admin']) {
    assert.equal(canonicalSitemapUrl(path), undefined, path);
    assert.ok(!xml.includes(`<loc>${SITEMAP_ORIGIN}${path}</loc>`));
  }
});

test('canonical locations use the official HTTPS domain and reject hosts, utility URLs and traversal', () => {
  assert.equal(canonicalSitemapUrl('/services/12'), `${SITEMAP_ORIGIN}/services/12`);
  for (const path of ['https://evil.test/services/1', '//evil.test/services/1', '/ktv/..', '/ktv/%2E%2E', '/services/1?invite=secret', '/services/1#secret', '/ktv/a/b']) {
    assert.equal(canonicalSitemapUrl(path), undefined, path);
  }
  const entries = buildSitemapEntries([], [], [technician({ alias: 'An & Minh' }), technician({ id: 8, alias: null }), technician({ id: 9, alias: '..' })]);
  assert.ok(entries.some((entry) => entry.path === '/ktv/An%20%26%20Minh'));
  assert.ok(entries.some((entry) => entry.path === '/ktv/8'));
  assert.ok(entries.some((entry) => entry.path === '/ktv/9'));
  assert.ok(!serializeSitemap(entries).includes('evil.test'));
});

test('SQLite dates are UTC regardless of host timezone and timezone offsets retain the true instant', () => {
  const previousTimezone = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    assert.equal(formatSitemapDate('2026-12-07 01:02:03'), '2026-12-07T01:02:03.000Z');
    process.env.TZ = 'Asia/Ho_Chi_Minh';
    assert.equal(formatSitemapDate('2026-12-07 01:02:03'), '2026-12-07T01:02:03.000Z');
    assert.equal(formatSitemapDate('2026-12-07T01:02:03+07:00'), '2026-12-06T18:02:03.000Z');
  } finally {
    if (previousTimezone === undefined) delete process.env.TZ; else process.env.TZ = previousTimezone;
  }
});

test('missing or invalid lastmod dates are omitted instead of replaced with today', () => {
  for (const value of [undefined, null, '', 'invalid', '2026-02-30', '2026-13-01', '2026-12-07 25:00:00', '2026-12-07\n']) {
    assert.equal(formatSitemapDate(value), undefined, String(value));
  }
  assert.equal(formatSitemapDate('2024-02-29'), '2024-02-29');
  assert.equal(latestSitemapDate(null, 'invalid'), undefined);
  const xml = serializeSitemap(buildSitemapEntries([], [], []));
  assert.ok(!xml.includes('<lastmod>'));
  assert.ok(!xml.includes('<priority>'));
  assert.ok(!xml.includes('<changefreq>'));
});

test('content-specific settings dates and the newest real technician update determine lastmod', () => {
  const entries = buildSitemapEntries([
    { key: 'privacy_markdown', updated_at: '2026-12-04 08:30:00' },
    { key: 'terms_markdown_en', updated_at: '2026-12-05 08:30:00' },
    { key: 'turnstile_secret', updated_at: '2030-01-01 00:00:00' },
  ], [], [technician({ profile_updated_at: '2026-12-06 01:00:00', review_created_at: '2026-12-07 02:00:00' })]);
  assert.equal(entries.find((entry) => entry.path === '/privacy')?.lastmod, '2026-12-04T08:30:00.000Z');
  assert.equal(entries.find((entry) => entry.path === '/terms')?.lastmod, '2026-12-05T08:30:00.000Z');
  assert.equal(entries.find((entry) => entry.path === '/ktv/test-tech')?.lastmod, '2026-12-07T02:00:00.000Z');
  assert.equal(entries.find((entry) => entry.path === '/minqr')?.lastmod, undefined);
  assert.ok(!serializeSitemap(entries).includes('2030-01-01'));
});

test('images support only HTTP(S) and safe site-relative URLs, excluding injected schemes and credentials', () => {
  assert.equal(sitemapImageUrl('/uploads/example.png'), `${SITEMAP_ORIGIN}/uploads/example.png`);
  assert.equal(sitemapImageUrl('uploads/example.png'), `${SITEMAP_ORIGIN}/uploads/example.png`);
  assert.equal(sitemapImageUrl('https://cdn.example.test/image.webp'), 'https://cdn.example.test/image.webp');
  for (const value of ['javascript:alert(1)', 'data:image/png;base64,abc', 'file:///etc/test', '//evil.test/a.png', 'https://name:password@example.test/a.png', '/\\evil.test/a.png', 'https://cdn.example.test/a.png\n']) {
    assert.equal(sitemapImageUrl(value), undefined, value);
  }
});

test('XML is escaped once and image metadata uses supported image:loc without deprecated captions', () => {
  assert.equal(escapeSitemapXml('An & <Minh> "x" \'y\''), 'An &amp; &lt;Minh&gt; &quot;x&quot; &apos;y&apos;');
  assert.equal(escapeSitemapXml('a\u0000b'), 'ab');
  assert.equal(escapeSitemapXml('Máy tính 🛠️'), 'Máy tính 🛠️');
  const xml = serializeSitemap([{ path: '/ktv/a&b', images: ['https://cdn.example.test/a.png?crop=1&quality=80'] }]);
  assert.ok(xml.includes('<loc>https://itsupporter.io.vn/ktv/a&amp;b</loc>'));
  assert.ok(xml.includes('crop=1&amp;quality=80'));
  assert.ok(!xml.includes('&amp;amp;'));
  assert.ok(!xml.includes('image:title'));
  assert.ok(!xml.includes('image:caption'));
});

test('serialization deduplicates URLs and images while preserving the latest known date', () => {
  const xml = serializeSitemap([
    { path: '/services/1', lastmod: '2026-12-01', images: ['/uploads/a.png'] },
    { path: '/services/1', lastmod: '2026-12-03', images: ['/uploads/a.png'] },
  ]);
  assert.equal((xml.match(/<url>/g) || []).length, 1);
  assert.equal((xml.match(/<image:image>/g) || []).length, 1);
  assert.ok(xml.includes('<lastmod>2026-12-03</lastmod>'));
});

test('static fallback and robots keep public routes consistent and allow noindex discovery', () => {
  const fallback = readFileSync(new URL('../../frontend/public/sitemap.xml', import.meta.url), 'utf8');
  const paths = [...fallback.matchAll(/<loc>https:\/\/itsupporter\.io\.vn([^<]*)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(paths, [...STATIC_SITEMAP_PATHS]);
  assert.ok(!fallback.includes('<lastmod>'));
  const robots = readFileSync(new URL('../../frontend/public/robots.txt', import.meta.url), 'utf8');
  assert.ok(robots.includes(`Sitemap: ${SITEMAP_ORIGIN}/sitemap.xml`));
  const blocked = [...robots.matchAll(/^Disallow:\s*(\S+)/gm)].map((match) => match[1]);
  assert.deepEqual(blocked, ['/api/']);
  for (const path of ['/api/public/info', '/api/public/packages', '/api/public/technicians', '/api/public/reviews', '/api/public/ktv/*/og-image']) assert.ok(robots.includes(`Allow: ${path}`));
});
