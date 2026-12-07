import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrderChangePostGuard, orderChangeTrustedOrigins, validateOrderChangePostHeaders } from '../src/middleware/orderChangePostGuard.js';

const trusted = orderChangeTrustedOrigins('https://frontend.example.test/app', ['https://preview.example.test', 'http://localhost:5172']);

test('JSON writes from official, configured public and explicitly allowed development origins remain accepted', () => {
  for (const origin of ['https://itsupporter.io.vn', 'https://frontend.example.test', 'https://preview.example.test', 'http://localhost:5172']) {
    assert.equal(validateOrderChangePostHeaders({ origin, 'content-type': 'application/json;charset=UTF-8', 'sec-fetch-site': 'same-origin' }, trusted).allowed, true, origin);
  }
  assert.equal(validateOrderChangePostHeaders({ origin: 'https://preview.example.test', 'content-type': 'Application/JSON; charset=utf-8', 'sec-fetch-site': 'cross-site' }, trusted).allowed, true);
});

test('simple form, text, missing and alternate JSON media types are rejected before business handlers', () => {
  for (const contentType of [undefined, 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=abc', 'text/plain', 'application/problem+json', 'application/json, text/plain', ['application/json']]) {
    const result = validateOrderChangePostHeaders({ origin: 'https://itsupporter.io.vn', 'content-type': contentType }, trusted);
    assert.equal(result.allowed, false, String(contentType));
    if (!result.allowed) assert.equal(result.status, 415);
  }
});

test('untrusted same-site subdomains, opaque/null, malformed and credential-bearing origins are forbidden', () => {
  for (const origin of ['https://evil.itsupporter.io.vn', 'https://itsupporter.io.vn.evil.test', 'https://www.itsupporter.io.vn', 'null', '', 'https://frontend.example.test/',
    'https://frontend.example.test/path', 'https://frontend.example.test?x=1', 'https://frontend.example.test#x', 'https://user@frontend.example.test',
    'https://frontend.example.test, https://evil.test', ['https://frontend.example.test'], 'https://frontend.example.test\n']) {
    const result = validateOrderChangePostHeaders({ origin, 'content-type': 'application/json', 'sec-fetch-site': 'same-site' }, trusted);
    assert.equal(result.allowed, false, String(origin));
    if (!result.allowed) assert.equal(result.status, 403);
  }
});

test('cross-site requests require a trusted Origin while ordinary non-browser JSON API clients remain allowed', () => {
  assert.equal(validateOrderChangePostHeaders({ 'content-type': 'application/json' }, trusted).allowed, true);
  assert.equal(validateOrderChangePostHeaders({ 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, trusted).allowed, true);
  assert.equal(validateOrderChangePostHeaders({ 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }, trusted).allowed, false);
  assert.equal(validateOrderChangePostHeaders({ 'content-type': 'application/json', 'sec-fetch-site': ['same-origin'] }, trusted).allowed, false);
  assert.equal(validateOrderChangePostHeaders({ 'content-type': 'application/json', 'sec-fetch-site': 'unexpected' }, trusted).allowed, false);
});

test('configuration normalization rejects opaque/wildcard credentials and does not trust request Host', () => {
  const origins = orderChangeTrustedOrigins('http://localhost:5172/', ['*', 'null', 'file:///tmp/test', 'https://user:secret@example.test', 'https://GOOD.example.test:443/path']);
  assert.ok(origins.has('https://itsupporter.io.vn'));
  assert.ok(origins.has('http://localhost:5172'));
  assert.ok(origins.has('https://good.example.test'));
  assert.ok(!origins.has('null'));
  assert.ok(!origins.has('https://example.test'));
  const guard = createOrderChangePostGuard({ publicBaseUrl: 'https://frontend.example.test', corsOrigin: [] });
  let error: any;
  guard({ headers: { origin: 'https://evil.test', host: 'evil.test', 'x-forwarded-host': 'evil.test', 'content-type': 'application/json' } } as any, {} as any, (value) => { error = value; });
  assert.equal(error?.statusCode, 403);
  error = undefined;
  let calls = 0;
  guard({ headers: { origin: 'https://frontend.example.test', 'content-type': 'application/json' } } as any, {} as any, (value) => { error = value; calls++; });
  assert.equal(error, undefined);
  assert.equal(calls, 1);
});
