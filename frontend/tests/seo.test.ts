import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanSeoText, DEFAULT_SEO_IMAGE, getCanonicalUrl, getRouteSEO, getSeoImageUrl, resolveSEO, SEO_ORIGIN } from '../src/utils/seo';

test('indexes only the public route allowlist and dynamic public profiles/services', () => {
  for (const route of ['/', '/services', '/about', '/terms', '/privacy', '/minqr', '/services/42', '/ktv/nguyen-van-a']) {
    assert.equal(getRouteSEO(route, false).noIndex, false, route);
    assert.equal(getRouteSEO(`${route === '/' ? '' : route}/?tracking=1#section`, true).noIndex, false, route);
  }
  for (const route of ['/public-orders', '/login', '/register', '/forgot-password', '/account-recovery', '/booking', '/booking/invite', '/orders', '/orders/42', '/orders/42/chat', '/profile', '/my-vouchers', '/technician', '/technician/orders/42', '/technician/orders/42/chat', '/technician/invite', '/manager', '/manager/orders', '/admin', '/admin/settings', '/missing', '/services/42/private', '/ktv/name/private', '//missing']) {
    assert.equal(getRouteSEO(route, false).noIndex, true, route);
    assert.equal(resolveSEO(route, true, { noIndex: false }).noIndex, true, route);
  }
});

test('canonical URLs use the fixed origin and remove query, hash and trailing slashes', () => {
  assert.equal(getCanonicalUrl('/'), `${SEO_ORIGIN}/`);
  assert.equal(getCanonicalUrl('/services/42///?utm_source=test#details'), `${SEO_ORIGIN}/services/42`);
  assert.equal(getCanonicalUrl('/booking/invite?token=private#section'), `${SEO_ORIGIN}/booking/invite`);
  assert.equal(getCanonicalUrl('/ktv/old', '/ktv/current/?tracking=1'), `${SEO_ORIGIN}/ktv/current`);
  for (const unsafe of ['https://attacker.test/path', '//attacker.test/path', 'javascript:alert(1)', 'https://user:pass@itsupporter.io.vn/path']) {
    assert.equal(getCanonicalUrl('/services/42', unsafe), `${SEO_ORIGIN}/services/42`, unsafe);
  }
});

test('share images are absolute HTTP(S), while malformed and executable URLs use the brand fallback', () => {
  assert.equal(getSeoImageUrl('/uploads/photo.webp'), `${SEO_ORIGIN}/uploads/photo.webp`);
  assert.equal(getSeoImageUrl('https://cdn.example.test/photo.jpg'), 'https://cdn.example.test/photo.jpg');
  for (const unsafe of ['', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'file:///private/image.png', 'https://user:pass@example.test/image.jpg']) {
    assert.equal(getSeoImageUrl(unsafe), DEFAULT_SEO_IMAGE, unsafe);
  }
});

test('page overrides tighten indexing and never retain optional metadata from a previous resolution', () => {
  const previous = resolveSEO('/ktv/example', false, { title: 'Kỹ thuật viên', keywords: 'old', ogImage: '/api/public/technicians/example/og', ogImageWidth: 1200, ogImageHeight: 630, jsonLd: { '@type': 'Person' } });
  assert.equal(previous.twitterCard, 'summary_large_image');
  assert.equal(previous.ogImageWidth, 1200);
  const next = resolveSEO('/privacy', true);
  assert.equal(next.keywords, '');
  assert.equal(next.ogImage, DEFAULT_SEO_IMAGE);
  assert.equal(next.twitterCard, 'summary');
  assert.equal(next.ogImageWidth, 1667);
  assert.equal(next.ogImageHeight, 1668);
  assert.equal(next.jsonLd, undefined);
  assert.equal(next.locale, 'en_US');
  assert.equal(next.language, 'en');
  const customImage = resolveSEO('/services/42', false, { ogImage: '/uploads/another.webp' });
  assert.equal(customImage.ogImageWidth, undefined);
  assert.equal(customImage.ogImageHeight, undefined);
  const missing = resolveSEO('/services/404', false, { noIndex: true, jsonLd: { '@type': 'Service' } });
  assert.equal(missing.noIndex, true);
  assert.equal(missing.jsonLd, undefined);
});

test('plain metadata removes markdown and HTML while keeping meaningful text and identifiers', () => {
  assert.equal(cleanSeoText('**Vệ sinh** [máy tính](https://example.test) và `PC`'), 'Vệ sinh máy tính và PC');
  assert.equal(cleanSeoText('__Bảo dưỡng__ &amp; &lt;b&gt;bảo mật&lt;/b&gt;'), 'Bảo dưỡng & bảo mật');
  assert.equal(cleanSeoText('KhoiPhuc_MatKhau'), 'KhoiPhuc_MatKhau');
  assert.equal(cleanSeoText(' # Tiêu đề\n\n![ảnh](image.png) Nội dung'), 'Tiêu đề Nội dung');
  assert.equal(cleanSeoText('A long description', 7), 'A long…');
});
