import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { Request, Response } from 'express';
import type { getDb } from '../src/config/database.js';
import type { getSystemSettings } from '../src/services/settingsService.js';

// No application database, network listener, or native better-sqlite3 binding is used.
process.env.LOG_LEVEL = 'silent';
const { createSeoHtmlHandler } = await import('../src/controllers/seoController.js');
const db = new DatabaseSync(':memory:');
const migrations = new URL('../migrations/', import.meta.url);
db.exec('PRAGMA foreign_keys = OFF');
for (const name of readdirSync(migrations).filter((file) => file.endsWith('.sql')).sort()) {
  db.exec(readFileSync(new URL(name, migrations), 'utf8'));
}
db.prepare('INSERT INTO service_packages (id, name, description, price, features, is_active) VALUES (?, ?, ?, ?, ?, ?)')
  .run(9001, 'Test & laptop $&', '<b>Service details</b>', 50000, '[]', 1);
db.prepare('INSERT INTO service_packages (id, name, price, features, is_active) VALUES (?, ?, ?, ?, ?)')
  .run(9002, 'Inactive package', 50000, '[]', 0);
for (const [id, status, deleted, role] of [[9001, 'ACTIVE', 0, 'TECHNICIAN'], [9002, 'DISABLED', 0, 'TECHNICIAN'],
  [9003, 'ACTIVE', 1, 'TECHNICIAN'], [9004, 'ACTIVE', 0, 'GUEST']] as const) {
  db.prepare('INSERT INTO users (id, name, email, password_hash, role, status, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, `Test ${id}`, `test${id}@example.test`, 'unused-test-hash', role, status, deleted);
}
db.prepare('INSERT INTO technician_profiles (user_id, alias, bio) VALUES (?, ?, ?)').run(9001, 'test-tech', '**Public bio**');
after(() => db.close());

const template = readFileSync(new URL('../../frontend/index.html', import.meta.url), 'utf8');
const dependencies = {
  getDb: (() => db) as unknown as typeof getDb,
  getSystemSettings: (() => ({ teamName: 'Test team', workshopAddress: 'Test workshop', contactPhone: '0123456789',
    contactEmail: 'test@example.test' })) as typeof getSystemSettings,
  readTemplate: () => template,
};
function request(path: string, overrides = {}) {
  const result = { status: 200, headers: {} as Record<string, string>, body: '', redirect: '', passed: false };
  const response = {
    setHeader(name: string, value: string) { result.headers[name] = value; },
    status(code: number) { result.status = code; return this; },
    type() { return this; }, send(body: string) { result.body = body; },
    redirect(code: number, url: string) { result.status = code; result.redirect = url; },
  } as unknown as Response;
  createSeoHtmlHandler({ ...dependencies, ...overrides })({ path } as Request, response, () => { result.passed = true; });
  return result;
}

test('public pages, valid services, and technician SQL resolve against actual migrated schema', () => {
  for (const path of ['/', '/services', '/about', '/terms', '/privacy', '/minqr', '/services/9001', '/ktv/test-tech']) {
    const result = request(path);
    assert.equal(result.status, 200, path);
    assert.match(result.headers['X-Robots-Tag'], /^index, follow/);
    assert.ok(result.body.includes('<div id="root"></div>'));
    assert.ok(result.body.includes(`https://itsupporter.io.vn${path}`));
  }
  const service = request('/services/9001').body;
  assert.match(service, /Test &amp; laptop \$&amp;/);
  assert.match(service, /"price":50000/);
  assert.match(request('/ktv/test-tech').body, /api\/public\/ktv\/test-tech\/og-image/);
});

test('old technician aliases and alternate service IDs redirect to the actual canonical path', () => {
  for (const path of ['/ktv/9001', '/ktv/TEST-TECH', '/technicians/profile/test-tech', '/ktv/test9001']) {
    const result = request(path);
    assert.equal(result.status, 301, path);
    assert.equal(result.redirect, 'https://itsupporter.io.vn/ktv/test-tech');
  }
  assert.equal(request('/services/09001').redirect, 'https://itsupporter.io.vn/services/9001');
});

test('missing, inactive, deleted, and wrong-role public entities return404 and noindex', () => {
  for (const path of ['/missing', '/services/0', '/services/9002', '/services/not-an-id', '/ktv/missing', '/ktv/9002', '/ktv/9003', '/ktv/9004', '/ktv/%E0%A4']) {
    const result = request(path);
    assert.equal(result.status, 404, path);
    assert.equal(result.headers['X-Robots-Tag'], 'noindex, follow');
    assert.ok(!result.body.includes('dynamic-seo-jsonld'));
  }
});

test('account pages stay accessible with noindex and API/upload/assets requests pass through', () => {
  for (const path of ['/login', '/register', '/forgot-password', '/account-recovery', '/booking', '/booking/invite',
    '/orders/1/chat', '/profile', '/public-orders', '/admin/settings', '/manager/orders', '/technician/orders/1']) {
    const result = request(path);
    assert.equal(result.status, 200, path);
    assert.equal(result.headers['X-Robots-Tag'], 'noindex, follow');
    assert.equal(result.headers['Cache-Control'], 'no-store');
  }
  for (const path of ['/api/missing', '/uploads/missing.jpg', '/assets/missing.js', '/missing.css']) {
    assert.equal(request(path).passed, true, path);
  }
});

test('missing builds and database failures return503 without cacheable fake indexable pages', () => {
  for (const result of [request('/', { readTemplate: () => undefined }),
    request('/services/9001', { getDb: () => { throw new Error('test unavailable'); } })]) {
    assert.equal(result.status, 503);
    assert.equal(result.headers['Cache-Control'], 'no-store');
    assert.equal(result.headers['Retry-After'], '60');
    assert.equal(result.headers['X-Robots-Tag'], 'noindex, follow');
  }
});
