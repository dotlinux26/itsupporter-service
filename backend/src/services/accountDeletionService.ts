import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { passwordSchema } from '../validators/auth.js';
import config from '../config/index.js';
import { getDb } from '../config/database.js';
import type { User } from '../models/index.js';
import { AppError, BadRequestError, ConflictError } from '../utils/AppError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { verifyAndConsumeBackupCode, verifyTotpToken } from './totpService.js';
import logger from '../utils/logger.js';

export const deleteAccountSchema = z.object({
  locale: z.enum(['vi', 'en']),
  confirmation: z.string().max(32),
  currentPassword: passwordSchema(),
  twoFactorCode: z.string().max(64).optional(),
}).superRefine((input, ctx) => {
  const expected = input.locale === 'en' ? 'I agree' : 'tôi đồng ý';
  if (input.confirmation !== expected) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmation'], message: `Nhập chính xác: ${expected}` });
  }
});

export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

/** Keep a non-identifying tombstone for order/accounting foreign keys. */
export async function deleteOwnAccount(userId: number, input: DeleteAccountInput): Promise<void> {
  // Validate again here so callers cannot bypass the confirmation requirement.
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) throw new BadRequestError('Thông tin xác nhận xóa tài khoản không hợp lệ.');
  const isEn = input.locale === 'en';
  const message = (vi: string, en: string) => isEn ? en : vi;
  const db = getDb();
  const original = db.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0 AND status = \'ACTIVE\'').get(userId) as User | undefined;
  if (!original) throw new AppError('UNAUTHORIZED', message('Phiên đăng nhập không còn hợp lệ.', 'Your session is no longer valid.'), 401);
  const hasStaffHistory = () => Boolean(db.prepare(`SELECT 1 FROM technician_profiles WHERE user_id = @id
    UNION ALL SELECT 1 FROM orders WHERE technician_id = @id
    UNION ALL SELECT 1 FROM technician_booking_invitations WHERE technician_id = @id
    UNION ALL SELECT 1 FROM financial_transactions WHERE technician_id = @id OR created_by = @id
    UNION ALL SELECT 1 FROM settlements WHERE technician_id = @id OR manager_id = @id
    UNION ALL SELECT 1 FROM payments WHERE recorded_by = @id
    UNION ALL SELECT 1 FROM vouchers WHERE technician_id = @id LIMIT 1`).get({ id: userId }));
  if (original.role !== 'GUEST' || hasStaffHistory()) {
    throw new AppError('FORBIDDEN', message(
      'Tài khoản nhân sự cần liên hệ quản trị viên để bàn giao công việc và xử lý dữ liệu trước khi xóa.',
      'Staff accounts must contact an administrator to hand over assignments and settle records before deletion.'
    ), 403);
  }
  if (!await verifyPassword(original.password_hash, input.currentPassword)) {
    throw new BadRequestError(message('Mật khẩu hiện tại không chính xác.', 'Your current password is incorrect.'));
  }
  const tombstonePassword = await hashPassword(crypto.randomBytes(48).toString('hex'));

  const ownedAvatars = db.transaction(() => {
    const current = db.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0 AND status = \'ACTIVE\'').get(userId) as User | undefined;
    if (!current || current.role !== 'GUEST' || current.password_hash !== original.password_hash ||
      current.is_2fa_enabled !== original.is_2fa_enabled || current.two_factor_secret !== original.two_factor_secret) {
      throw new ConflictError(message('Thông tin bảo mật vừa thay đổi. Vui lòng tải lại trang và xác nhận lại.', 'Security settings changed. Reload the page and confirm again.'));
    }
    if (hasStaffHistory()) throw new ConflictError(message(
      'Tài khoản còn dữ liệu công việc nhân sự. Vui lòng liên hệ quản trị viên trước khi xóa.',
      'This account still has staff work records. Contact an administrator before deletion.'
    ));
    const unfinished = db.prepare(`SELECT id FROM orders WHERE customer_id = ? AND (
      status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED_UNPAID')
      OR (status = 'COMPLETED' AND payment_status != 'PAID' AND final_amount > 0)
    ) LIMIT 1`).get(userId);
    if (unfinished) throw new ConflictError(message(
      'Bạn còn đơn đang xử lý hoặc chưa thanh toán. Vui lòng hoàn tất hoặc hủy đơn hợp lệ trước khi xóa tài khoản.',
      'You have an active or unpaid order. Complete it or cancel it where permitted before deleting your account.'
    ));

    if (current.is_2fa_enabled) {
      const code = input.twoFactorCode?.trim() || '';
      const totpValid = current.two_factor_secret && verifyTotpToken(code, current.two_factor_secret, current.id);
      const backupValid = !totpValid && verifyAndConsumeBackupCode(code, current.two_factor_backup_codes).valid;
      if (!totpValid && !backupValid) throw new BadRequestError(message(
        'Mã 2FA đăng nhập hoặc mã dự phòng không đúng, đã dùng hoặc đã hết hạn.',
        'Your sign-in 2FA or backup code is incorrect, already used, or expired.'
      ));
      // Both secrets and all backup codes are erased by this same transaction.
    }

    // Upload audits establish ownership; user-editable avatar_url alone does not.
    const avatarUrls = (db.prepare(`SELECT metadata FROM audit_logs WHERE actor_id = ? AND action = 'UPLOAD_AVATAR'
      AND metadata IS NOT NULL`).all(userId) as { metadata: string }[]).flatMap((audit) => {
        try {
          const value: unknown = JSON.parse(audit.metadata).avatarUrl;
          return typeof value === 'string' ? [value] : [];
        } catch { return []; }
      });

    db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);
    db.prepare(`UPDATE notifications SET title = 'Đơn hàng của tài khoản đã xóa', content = NULL
      WHERE order_id IN (SELECT id FROM orders WHERE customer_id = ?)`).run(userId);
    db.prepare('DELETE FROM reviews WHERE customer_id = ?').run(userId);
    db.prepare('DELETE FROM order_messages WHERE sender_id = ? OR order_id IN (SELECT id FROM orders WHERE customer_id = ?)').run(userId, userId);
    db.prepare(`UPDATE orders SET location = 'Thông tin đã xóa', note = NULL, unpaid_reason = NULL,
      updated_at = datetime('now') WHERE customer_id = ?`).run(userId);
    db.prepare('UPDATE order_status_history SET note = NULL WHERE order_id IN (SELECT id FROM orders WHERE customer_id = ?)').run(userId);
    db.prepare('UPDATE reschedule_requests SET note = NULL WHERE order_id IN (SELECT id FROM orders WHERE customer_id = ?)').run(userId);
    db.prepare('UPDATE order_change_requests SET customer_note = NULL, review_note = NULL WHERE customer_id = ? OR order_id IN (SELECT id FROM orders WHERE customer_id = ?)').run(userId, userId);
    db.prepare('UPDATE payments SET reason = NULL WHERE order_id IN (SELECT id FROM orders WHERE customer_id = ?)').run(userId);
    db.prepare(`UPDATE technician_booking_invitations SET location = 'Thông tin đã xóa', note = NULL
      WHERE order_id IN (SELECT id FROM orders WHERE customer_id = ?)`).run(userId);
    // Staff-authored order/recovery audits can copy customer details into free text.
    // Resolve recovery target IDs before deleting requests; preserve the staff actor and event.
    db.prepare(`UPDATE audit_logs SET metadata = NULL WHERE
      (LOWER(target_type) = 'order' AND target_id IN (
        SELECT CAST(id AS TEXT) FROM orders WHERE customer_id = @userId
      )) OR
      (LOWER(target_type) = 'account_recovery_request' AND target_id IN (
        SELECT CAST(id AS TEXT) FROM account_recovery_requests
        WHERE user_id = @userId OR LOWER(username_or_email) = LOWER(@email)
      ))`).run({ userId, email: current.email });
    db.prepare(`DELETE FROM account_recovery_requests WHERE user_id = ? OR LOWER(username_or_email) = LOWER(?)`).run(userId, current.email);
    db.prepare(`UPDATE vouchers SET status = CASE WHEN status = 'active' THEN 'voided' ELSE status END,
      updated_at = datetime('now') WHERE customer_id = ?`).run(userId);
    // Preserve action timestamps/IDs, but remove free-text identifying audit payloads.
    db.prepare(`UPDATE audit_logs SET actor_email = NULL, ip = NULL, metadata = NULL
      WHERE actor_id = ? OR (LOWER(target_type) IN ('user', 'users') AND target_id = ?)`).run(userId, String(userId));
    db.prepare(`UPDATE users SET email = ?, name = 'Tài khoản đã xóa', phone = NULL,
      password_hash = ?, avatar_url = NULL, contact_info = NULL, status = 'DISABLED', is_deleted = 1,
      is_recovery_enabled = 0, recovery_secret = NULL, recovery_backup_codes = NULL,
      is_2fa_enabled = 0, two_factor_secret = NULL, two_factor_backup_codes = NULL,
      last_totp_used_at = NULL, updated_at = datetime('now') WHERE id = ?`).run(
      `deleted-${userId}-${crypto.randomBytes(12).toString('hex')}@deleted.invalid`,
      tombstonePassword, userId
    );
    db.prepare(`INSERT INTO audit_logs (actor_id, action, target_type, target_id, metadata)
      VALUES (?, 'USER_DELETE_ACCOUNT', 'USER', ?, ?)`).run(userId, String(userId), JSON.stringify({ anonymized: true }));
    return [...new Set(avatarUrls)];
  }).immediate();

  // Only remove locally generated avatar filenames; arbitrary profile URLs are never filesystem paths.
  for (const avatar of ownedAvatars) {
    if (/^\/uploads\/[a-f0-9]{32}\.(png|jpe?g|webp|gif)$/i.test(avatar) &&
    !db.prepare('SELECT id FROM users WHERE avatar_url = ? LIMIT 1').get(avatar)) {
      const uploadRoot = path.resolve(config.uploadDir);
      const avatarPath = path.resolve(uploadRoot, path.basename(avatar));
      if (path.dirname(avatarPath) === uploadRoot) {
        try { await fs.unlink(avatarPath); }
        catch (err) { logger.warn({ userId, err }, 'Unable to remove deleted account avatar file'); }
      }
    }
  }
}
