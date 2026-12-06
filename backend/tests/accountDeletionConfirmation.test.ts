import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deleteAccountSchema } from '../src/services/accountDeletionService.js';

test('account deletion requires an explicit supported language and its exact confirmation phrase', () => {
  const valid = { locale: 'vi', confirmation: 'tôi đồng ý', currentPassword: 'current password' };
  assert.equal(deleteAccountSchema.safeParse(valid).success, true);
  assert.equal(deleteAccountSchema.safeParse({ ...valid, locale: 'en', confirmation: 'I agree' }).success, true);
  for (const confirmation of ['Tôi đồng ý', 'tôi đồng ý ', ' tôi đồng ý', 'I agree', '', 'true']) {
    assert.equal(deleteAccountSchema.safeParse({ ...valid, confirmation }).success, false, confirmation);
  }
  for (const confirmation of ['i agree', 'I Agree', 'I agree ', 'tôi đồng ý', 'i agrre']) {
    assert.equal(deleteAccountSchema.safeParse({ ...valid, locale: 'en', confirmation }).success, false, confirmation);
  }
  assert.equal(deleteAccountSchema.safeParse({ ...valid, locale: undefined }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ ...valid, locale: 'fr' }).success, false);
});

test('deletion rejects missing password and excessively long password or authentication code', () => {
  const valid = { locale: 'en', confirmation: 'I agree', currentPassword: 'current password' };
  assert.equal(deleteAccountSchema.safeParse({ ...valid, currentPassword: '' }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ ...valid, currentPassword: undefined }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ ...valid, currentPassword: 'x'.repeat(129) }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ ...valid, twoFactorCode: 'x'.repeat(65) }).success, false);
});
