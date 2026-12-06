import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { renderSeoHtml, absoluteSeoImage, SEO_LOGO, canonicalSeoUrl, type HtmlSEO } from '../src/utils/seoHtml.js';

const template = readFileSync(new URL('../../frontend/index.html', import.meta.url), 'utf8');
const metadata: HtmlSEO = { path: '/services/42?tracking=1#details', title: 'PC & laptop $& "test"',
  description: 'Description </title><script>alert(1)</script>', indexable: true,
  jsonLd: { '@context': 'https://schema.org', name: '</script><script>alert(1)</script> & \u2028' } };

test('replaces stale metadata once while preserving the entire SPA body and assets', () => {
  const legacy = template.replace('</head>', '<script type="application/ld+json">{"name":"old"}</script></head>');
  const html = renderSeoHtml(legacy, metadata);
  assert.equal(html.split('<body>')[1], template.split('<body>')[1]);
  assert.ok(html.includes('fonts.googleapis.com'));
  assert.equal((html.match(/<title>/g) || []).length, 1);
  for (const marker of ['name="description"', 'rel="canonical"', 'property="og:image"', 'name="robots"', 'id="dynamic-seo-jsonld"']) {
    assert.equal(html.split(marker).length - 1, 1, marker);
  }
  assert.ok(html.includes('https://itsupporter.io.vn/services/42'));
  assert.ok(!html.includes('tracking=1'));
  assert.equal(renderSeoHtml(html, metadata).replace(/\s+/g, ' '), html.replace(/\s+/g, ' '));
});

test('escapes HTML and JSON-LD without replacement-string interpolation or script injection', () => {
  const html = renderSeoHtml(template, metadata);
  assert.ok(html.includes('PC &amp; laptop $&amp; &quot;test&quot;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  const script = html.match(/id="dynamic-seo-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
  assert.ok(!/[<>&\u2028]/.test(script));
  assert.deepEqual(JSON.parse(script), metadata.jsonLd);
});

test('uses actual logo dimensions and removes old image dimensions for unknown custom images', () => {
  const logo = renderSeoHtml(template, { ...metadata, jsonLd: undefined });
  assert.match(logo, /property="og:image:width" content="1667"/);
  assert.match(logo, /name="twitter:card" content="summary"/);
  const custom = renderSeoHtml(logo, { ...metadata, image: 'http://example.test/image.jpg', jsonLd: undefined });
  assert.ok(!custom.includes('og:image:width'));
  assert.ok(!custom.includes('og:image:secure_url'));
  assert.ok(!custom.includes('dynamic-seo-jsonld'));
  const card = renderSeoHtml(template, { ...metadata, image: '/api/public/ktv/7/og-image', imageWidth: 1200, imageHeight: 630 });
  assert.match(card, /name="twitter:card" content="summary_large_image"/);
});

test('utility metadata is noindex and unsafe image schemes cannot enter the head', () => {
  const html = renderSeoHtml(template, { ...metadata, path: '/login', indexable: false, jsonLd: undefined });
  assert.match(html, /name="robots" content="noindex, follow"/);
  for (const input of ['javascript:alert(1)', 'data:image/svg+xml,test', 'https://user:pass@example.test/a']) {
    assert.equal(absoluteSeoImage(input), SEO_LOGO);
  }
  assert.equal(canonicalSeoUrl('//services//42/?q=secret'), 'https://itsupporter.io.vn/services/42');
});
