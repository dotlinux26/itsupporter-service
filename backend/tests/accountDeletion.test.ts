import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtempSync, existsSync, unlinkSync, rmdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The test process always owns its isolated database; never reads the application database.
const testDir = mkdtempSync(path.join(os.tmpdir(), 'itsupporter-delete-account-'));
const databasePath = path.join(testDir, 'test.sqlite');
process.env.DATABASE_PATH = databasePath;
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const { getDb, closeDb } = await import('../src/config/database.js');
const { runMigrations } = await import('../src/scripts/migrate.js');
const { hashPassword } = await import('../src/utils/password.js');
const { deleteOwnAccount, deleteAccountSchema } = await import('../src/services/accountDeletionService.js');
const { refreshSession, login, verifyLogin2FA } = await import('../src/services/authService.js');
const { signAccessToken, signRefreshToken, signTemp2FAToken } = await import('../src/utils/jwt.js');
const { authenticate } = await import('../src/middleware/auth.js');
runMigrations();
const db = getDb();
const password = 'Test-only-password!';
const passwordHash = await hashPassword(password);
const input = { locale: 'vi' as const, confirmation: 'tôi đồng ý', currentPassword: password };

function createUser(role = 'GUEST') {
  const result = db.prepare('INSERT INTO users (email, name, password_hash, role, phone, contact_info) VALUES (?, ?, ?, ?, ?, ?)')
    .run(`test-${crypto.randomUUID()}@example.test`, 'Nguyễn Test', passwordHash, role, '0912345678', 'private contact');
  return Number(result.lastInsertRowid);
}
function row(id: number): any { return db.prepare('SELECT * FROM users WHERE id = ?').get(id); }
const packageId = Number(db.prepare('INSERT INTO service_packages (name, price, features) VALUES (?, ?, ?)').run('Test service', 100000, '[]').lastInsertRowid);
function createOrder(id: number, status: string, paymentStatus = 'UNPAID', amount = 100000) {
  return Number(db.prepare(`INSERT INTO orders (code, customer_id, package_id, scheduled_date, scheduled_start, scheduled_end,
    location, note, final_amount, status, payment_status) VALUES (?, ?, ?, '2026-12-01', '09:00', '10:00', 'private address', 'private note', ?, ?, ?)`)
    .run(`T-${crypto.randomUUID()}`, id, packageId, amount, status, paymentStatus).lastInsertRowid);
}

after(() => {
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    const ownedFile = `${databasePath}${suffix}`;
    if (existsSync(ownedFile)) unlinkSync(ownedFile);
  }
  rmdirSync(testDir);
});

test('requires exact phrase for each language and current password', async () => {
  assert.equal(deleteAccountSchema.safeParse({ ...input, confirmation: 'Tôi đồng ý' }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ ...input, confirmation: 'tôi đồng ý ' }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ ...input, locale: 'en', confirmation: 'I agree' }).success, true);
  assert.equal(deleteAccountSchema.safeParse({ ...input, locale: 'en' }).success, false);
  const id = createUser();
  await assert.rejects(deleteOwnAccount(id, { ...input, currentPassword: 'wrong-password' }));
  await assert.rejects(deleteOwnAccount(id, { ...input, confirmation: 'anything' }));
  assert.equal(row(id).is_deleted, 0);
});

test('blocks staff, active orders and unpaid completed orders without mutating data', async () => {
  for (const role of ['ADMIN', 'MANAGER', 'TECHNICIAN']) {
    const id = createUser(role);
    await assert.rejects(deleteOwnAccount(id, input), /nhân sự/);
    assert.equal(row(id).is_deleted, 0);
  }
  const formerStaff = createUser();
  db.prepare('INSERT INTO technician_profiles (user_id, bio) VALUES (?, \'old staff bio\')').run(formerStaff);
  await assert.rejects(deleteOwnAccount(formerStaff, input), /nhân sự/);
  assert.equal(row(formerStaff).is_deleted, 0);
  for (const state of ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED_UNPAID', 'COMPLETED']) {
    const id = createUser();
    const orderId = createOrder(id, state);
    await assert.rejects(deleteOwnAccount(id, input), /chưa thanh toán/);
    assert.equal(row(id).is_deleted, 0);
    assert.equal((db.prepare('SELECT note FROM orders WHERE id = ?').get(orderId) as any).note, 'private note');
  }
});

test('requires login 2FA; backup code deletion anonymizes identity while preserving accounting and revoking sessions', async () => {
  const id = createUser();
  const original = row(id);
  const accessToken = signAccessToken(original);
  const refreshToken = signRefreshToken(id);
  const tempToken = signTemp2FAToken(id);
  db.prepare('UPDATE users SET is_2fa_enabled = 1, two_factor_backup_codes = ?, recovery_secret = ?, is_recovery_enabled = 1 WHERE id = ?')
    .run(JSON.stringify(['ABCD-1234', 'EFGH-5678']), 'secret-to-remove', id);
  const orderId = createOrder(id, 'COMPLETED', 'PAID');
  const technician = createUser('TECHNICIAN');
  db.prepare('INSERT INTO payments (order_id, amount, method, reason, recorded_by) VALUES (?, 100000, \'CASH\', \'private payment note\', ?)').run(orderId, technician);
  db.prepare(`INSERT INTO technician_booking_invitations (token_hash, technician_id, package_id, price, duration_minutes,
    scheduled_date, scheduled_start, scheduled_end, location, note, expires_at, order_id)
    VALUES (?, ?, ?, 100000, 60, '2026-12-01', '09:00', '10:00', 'private location', 'private invite note', '2026-12-02', ?)`)
    .run(`invite-${id}`, technician, packageId, orderId);
  db.prepare(`INSERT INTO financial_transactions (transaction_code, order_id, type, amount, direction) VALUES (?, ?, 'ORDER_REVENUE', 100000, 'IN')`).run(`ledger-${id}`, orderId);
  db.prepare('INSERT INTO notifications (user_id, type, title, content) VALUES (?, \'test\', \'private\', \'private\')').run(id);
  db.prepare('INSERT INTO notifications (user_id, order_id, type, title, content) VALUES (?, ?, \'test\', \'private customer name\', \'private phone\')').run(technician, orderId);
  db.prepare('INSERT INTO reviews (order_id, customer_id, rating, content) VALUES (?, ?, 5, \'private review\')').run(orderId, id);
  db.prepare('INSERT INTO order_messages (order_id, sender_id, message) VALUES (?, ?, \'private message\')').run(orderId, id);
  db.prepare('INSERT INTO account_recovery_requests (user_id, username_or_email, full_name, contact_phone, reason) VALUES (?, ?, \'Private name\', \'0912345678\', \'Private reason\')').run(id, original.email);
  db.prepare('INSERT INTO audit_logs (actor_id, actor_email, action, ip, metadata) VALUES (?, ?, \'LOGIN\', \'127.0.0.1\', \'private data\')').run(id, original.email);

  await assert.rejects(deleteOwnAccount(id, input), /Mã 2FA/);
  assert.equal(row(id).is_deleted, 0);
  await deleteOwnAccount(id, { ...input, twoFactorCode: 'ABCD-1234' });
  const deleted = row(id);
  assert.equal(deleted.is_deleted, 1);
  assert.equal(deleted.status, 'DISABLED');
  assert.equal(deleted.name, 'Tài khoản đã xóa');
  assert.notEqual(deleted.email, original.email);
  for (const field of ['phone', 'contact_info', 'avatar_url', 'recovery_secret', 'recovery_backup_codes', 'two_factor_secret', 'two_factor_backup_codes']) assert.equal(deleted[field], null);
  assert.notEqual(deleted.password_hash, passwordHash);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?').get(id) as any).n, 0);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM reviews WHERE customer_id = ?').get(id) as any).n, 0);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM order_messages WHERE order_id = ?').get(orderId) as any).n, 0);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM account_recovery_requests WHERE user_id = ?').get(id) as any).n, 0);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  assert.equal(order.final_amount, 100000);
  assert.equal(order.status, 'COMPLETED');
  assert.equal(order.payment_status, 'PAID');
  assert.equal(order.note, null);
  assert.equal(order.location, 'Thông tin đã xóa');
  assert.equal((db.prepare('SELECT amount FROM payments WHERE order_id = ?').get(orderId) as any).amount, 100000);
  assert.equal((db.prepare('SELECT reason FROM payments WHERE order_id = ?').get(orderId) as any).reason, null);
  assert.equal((db.prepare('SELECT note FROM technician_booking_invitations WHERE order_id = ?').get(orderId) as any).note, null);
  assert.equal((db.prepare('SELECT content FROM notifications WHERE order_id = ? AND user_id = ?').get(orderId, technician) as any).content, null);
  assert.equal((db.prepare('SELECT amount FROM financial_transactions WHERE order_id = ?').get(orderId) as any).amount, 100000);
  const pastLog = db.prepare('SELECT * FROM audit_logs WHERE actor_id = ? AND action = \'LOGIN\'').get(id) as any;
  assert.equal(pastLog.actor_email, null);
  assert.equal(pastLog.ip, null);
  assert.equal(pastLog.metadata, null);
  await assert.rejects(refreshSession(refreshToken));
  await assert.rejects(login({ email: original.email, password }));
  await assert.rejects(verifyLogin2FA(tempToken, 'EFGH-5678'));
  let denied: unknown;
  authenticate({ headers: { authorization: `Bearer ${accessToken}` } } as any, {} as any, (error) => { denied = error; });
  assert.ok(denied);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('cancelled unpaid orders do not block deletion', async () => {
  const id = createUser();
  createOrder(id, 'CANCELLED');
  await deleteOwnAccount(id, { ...input, locale: 'en', confirmation: 'I agree' });
  assert.equal(row(id).is_deleted, 1);
});

test('scrubs related staff-authored audit payloads without altering actors, events or unrelated targets', async () => {
  const id = createUser();
  const original = row(id);
  const adminId = createUser('ADMIN');
  const admin = row(adminId);
  const otherId = createUser();
  const orderId = createOrder(id, 'COMPLETED', 'PAID');
  const otherOrderId = createOrder(otherId, 'COMPLETED', 'PAID');
  const recoveryInsert = db.prepare(`INSERT INTO account_recovery_requests
    (user_id, username_or_email, full_name, contact_phone, reason)
    VALUES (?, ?, 'Private customer', '0912345678', 'Private explanation')`);
  const recoveryId = Number(recoveryInsert.run(id, original.email).lastInsertRowid);
  // A request submitted before the account existed can only be matched by email.
  const emailOnlyRecoveryId = Number(recoveryInsert.run(null, original.email.toUpperCase()).lastInsertRowid);
  const otherRecoveryId = Number(recoveryInsert.run(otherId, row(otherId).email).lastInsertRowid);
  const metadata = JSON.stringify({ username_or_email: original.email, note: 'private phone and name' });
  const createdAt = '2026-12-07 00:00:00';
  const auditInsert = db.prepare(`INSERT INTO audit_logs
    (actor_id, actor_email, action, target_type, target_id, ip, metadata, created_at)
    VALUES (?, ?, ?, ?, ?, '192.0.2.1', ?, ?)`);
  const addAudit = (action: string, type: string, target: number) => Number(auditInsert.run(
    adminId, admin.email, action, type, String(target), metadata, createdAt
  ).lastInsertRowid);
  const related = [
    addAudit('MANAGER_CONFIRM_ORDER_PAYMENT', 'ORDER', orderId),
    addAudit('ADMIN_APPROVE_RECOVERY_REQUEST', 'account_recovery_request', recoveryId),
    addAudit('ADMIN_REJECT_RECOVERY_REQUEST', 'AcCoUnT_ReCoVeRy_ReQuEsT', emailOnlyRecoveryId),
  ];
  const unrelated = [
    addAudit('MANAGER_CONFIRM_ORDER_PAYMENT', 'ORDER', otherOrderId),
    addAudit('ADMIN_APPROVE_RECOVERY_REQUEST', 'ACCOUNT_RECOVERY_REQUEST', otherRecoveryId),
    // Reusing the same numeric ID in another target type must not widen the scrub.
    addAudit('ADMIN_UPDATE_SETTING', 'SYSTEM_SETTINGS', orderId),
  ];
  const before = new Map(related.map((auditId) => [auditId, db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(auditId) as any]));

  await deleteOwnAccount(id, input);

  for (const auditId of related) {
    const audit = db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(auditId) as any;
    assert.equal(audit.metadata, null);
    for (const field of ['actor_id', 'actor_email', 'action', 'target_type', 'target_id', 'ip', 'created_at', 'result']) {
      assert.equal(audit[field], before.get(auditId)[field], field);
    }
  }
  for (const auditId of unrelated) {
    const audit = db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(auditId) as any;
    assert.equal(audit.metadata, metadata);
    assert.equal(audit.actor_email, admin.email);
  }
  assert.equal(db.prepare('SELECT id FROM account_recovery_requests WHERE id = ?').get(recoveryId), undefined);
  assert.equal(db.prepare('SELECT id FROM account_recovery_requests WHERE id = ?').get(emailOnlyRecoveryId), undefined);
  assert.ok(db.prepare('SELECT id FROM account_recovery_requests WHERE id = ?').get(otherRecoveryId));
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});
