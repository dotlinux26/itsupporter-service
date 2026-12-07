import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../src/i18n';

test('patched i18next preserves Vietnamese and English text, fallback and interpolation', async () => {
  await i18n.changeLanguage('vi');
  assert.match(i18n.t('home.seoTitle'), /Vệ sinh laptop/);
  assert.match(i18n.t('booking.changeRequestNotice'), /0%/);
  assert.match(i18n.t('orders.latePenaltyDeduction', { percent: 15 }), /15/);
  const description = i18n.t('home.heroDescription', { teamName: 'Test team', address: 'Test workshop' });
  assert.match(description, /Test team/);
  assert.match(description, /Test workshop/);
  assert.ok(!description.includes('{{'));
  await i18n.changeLanguage('en');
  assert.match(i18n.t('home.seoTitle'), /Laptop Cleaning/);
  assert.match(i18n.t('booking.changeRequestNotice'), /0%/);
  assert.equal(i18n.t('a.missing.translation', { defaultValue: 'Fallback text' }), 'Fallback text');
  await i18n.changeLanguage('vi');
});

test('React keeps interpolated account/admin text escaped after the translation upgrade', async () => {
  await i18n.changeLanguage('vi');
  const text = i18n.t('home.heroDescription', { teamName: '<script>alert(1)</script>', address: '<img src=x onerror=alert(1)>' });
  const html = renderToStaticMarkup(createElement('p', null, text));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img '));
  assert.ok(html.includes('&lt;script&gt;'));
});
