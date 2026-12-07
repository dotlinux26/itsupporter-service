import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ZodError } from 'zod';
import { changePasswordSchema, loginSchema, passwordSchema, registerSchema, technicianProfileUpdateSchema } from '../src/validators/auth.js';
import { deleteAccountSchema } from '../src/services/accountDeletionService.js';
import { createOrderChangeSchema, reviewOrderChangeSchema } from '../src/services/orderChangeService.js';

const registration = { name: 'Nguyễn Test', email: 'test+support@fit-haui.edu.vn', password: 'password123', termsAccepted: true };

test('password bounds preserve existing UTF-16 and HTML maxlength behavior after Zod upgrade', () => {
  for (const value of ['12345678', '😀'.repeat(4), 'x'.repeat(128), '😀'.repeat(64)]) {
    assert.equal(passwordSchema(8).safeParse(value).success, true, `accepted length ${value.length}`);
    assert.equal(registerSchema.safeParse({ ...registration, password: value }).success, true);
    assert.equal(changePasswordSchema.safeParse({ currentPassword: 'current', newPassword: value }).success, true);
  }
  for (const value of ['', '1234567', '😀'.repeat(3), 'x'.repeat(129), '😀'.repeat(65)]) {
    assert.equal(passwordSchema(8).safeParse(value).success, false, `rejected length ${value.length}`);
    assert.equal(registerSchema.safeParse({ ...registration, password: value }).success, false);
  }
  const preserved = ' Pass😀word ';
  assert.equal(passwordSchema(8).parse(preserved), preserved);
});

test('login and deletion retain exact current-password bytes and the 128-unit maximum', () => {
  const confirmation = { locale: 'en', confirmation: 'I agree' };
  for (const value of ['x', ' password ', '😀'.repeat(64)]) {
    assert.equal(loginSchema.parse({ email: registration.email, password: value }).password, value);
    assert.equal(deleteAccountSchema.parse({ ...confirmation, currentPassword: value }).currentPassword, value);
  }
  for (const value of ['', 'x'.repeat(129), '😀'.repeat(65)]) {
    assert.equal(loginSchema.safeParse({ email: registration.email, password: value }).success, false);
    assert.equal(deleteAccountSchema.safeParse({ ...confirmation, currentPassword: value }).success, false);
    assert.equal(changePasswordSchema.safeParse({ currentPassword: value, newPassword: 'password123' }).success, false);
  }
});

test('registration consent, role stripping, email checks and alias restrictions stay intact', () => {
  const parsed = registerSchema.parse({ ...registration, email: ` ${registration.email} `, role: 'ADMIN' });
  assert.equal(parsed.email, registration.email);
  assert.equal('role' in parsed, false);
  for (const termsAccepted of [false, undefined, 'true', 1]) assert.equal(registerSchema.safeParse({ ...registration, termsAccepted }).success, false);
  for (const email of ['.test@example.com', 'test..name@example.com', 'test@localhost', 'not-an-email']) assert.equal(loginSchema.safeParse({ email, password: 'password' }).success, false);
  assert.equal(technicianProfileUpdateSchema.parse({ alias: ' Tech-Canh ' }).alias, 'tech-canh');
  for (const alias of ['admin', 'TECH NAME', 'name/../admin']) assert.equal(technicianProfileUpdateSchema.safeParse({ alias }).success, false);
});

test('validation errors keep the middleware flatten contract and useful field paths', () => {
  const result = registerSchema.safeParse({ ...registration, password: 'short', termsAccepted: false });
  assert.equal(result.success, false);
  if (result.success) return;
  assert.ok(result.error instanceof ZodError);
  const details = result.error.flatten();
  assert.deepEqual(details.formErrors, []);
  assert.ok(details.fieldErrors.password?.includes('Mật khẩu phải có ít nhất 8 ký tự.'));
  assert.ok(details.fieldErrors.termsAccepted?.includes('Vui lòng đồng ý với Điều khoản dịch vụ.'));
});

test('order change discriminated payload validation remains bounded and trims notes', () => {
  assert.deepEqual(createOrderChangeSchema.parse({ type: 'CANCEL', note: '  Xin hủy  ', role: 'ADMIN' }), { type: 'CANCEL', note: 'Xin hủy' });
  assert.equal(createOrderChangeSchema.safeParse({ type: 'RESCHEDULE', requestedDate: '2026-02-30', requestedStart: '10:00', note: 'move' }).success, false);
  assert.equal(createOrderChangeSchema.safeParse({ type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '24:00', note: 'move' }).success, false);
  for (const note of ['', ' '.repeat(10), 'x'.repeat(1001)]) assert.equal(createOrderChangeSchema.safeParse({ type: 'CANCEL', note }).success, false);
  assert.deepEqual(reviewOrderChangeSchema.parse({ decision: 'REJECTED', note: ' reason ' }), { decision: 'REJECTED', note: 'reason' });
  assert.equal(reviewOrderChangeSchema.safeParse({ decision: 'PENDING' }).success, false);
});
