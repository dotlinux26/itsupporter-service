import { createHash, randomBytes } from 'node:crypto';
import { getDb, withTransaction } from '../config/database.js';
import type { OrderRow } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { toISOWithZone } from '../utils/dateTime.js';
import { buildSlots, isTechnicianAvailable } from './calendarService.js';
import { bookInvitedOrder } from './bookingService.js';

interface BookingInvitationInput {
  technicianId: number;
  packageId: number;
  scheduledDate: string;
  scheduledStart: string;
  location: string;
  note: string;
}

interface BookingInvitationRow {
  id: number;
  token_hash: string;
  technician_id: number;
  package_id: number;
  scheduled_date: string;
  scheduled_start: string;
  scheduled_end: string;
  location: string;
  note: string | null;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  order_id: number | null;
  technician_name: string;
  package_name: string;
  price: number;
  duration_minutes: number;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function findInvitation(token: string): BookingInvitationRow | undefined {
  return getDb().prepare(`
    SELECT i.*, u.name AS technician_name, p.name AS package_name
    FROM technician_booking_invitations i
    JOIN users u ON u.id = i.technician_id
    JOIN service_packages p ON p.id = i.package_id
    WHERE i.token_hash = ?
  `).get(hashToken(token)) as BookingInvitationRow | undefined;
}

function findOwnedInvitation(id: number, technicianId: number): BookingInvitationRow | undefined {
  return getDb().prepare(`
    SELECT i.*, u.name AS technician_name, p.name AS package_name
    FROM technician_booking_invitations i
    JOIN users u ON u.id = i.technician_id
    JOIN service_packages p ON p.id = i.package_id
    WHERE i.id = ? AND i.technician_id = ?
  `).get(id, technicianId) as BookingInvitationRow | undefined;
}

function assertInvitationOpen(invitation: BookingInvitationRow): void {
  if (invitation.accepted_at || invitation.order_id) {
    throw new AppError('CONFLICT', 'Link mời này đã được sử dụng.', 409);
  }
  if (invitation.revoked_at) {
    throw new AppError('CONFLICT', 'Link mời này đã bị thu hồi.', 410);
  }
  if (new Date(invitation.expires_at).getTime() <= Date.now()) {
    throw new AppError('CONFLICT', 'Link mời đã hết hạn.', 410);
  }
}

export function listTechnicianBookingInvitations(technicianId: number) {
  return getDb().prepare(`
    SELECT i.id, p.name AS package_name, i.price, i.scheduled_date,
           i.scheduled_start, i.scheduled_end, i.location, i.note,
           i.created_at, i.expires_at, i.accepted_at, i.revoked_at,
           i.order_id,
           CASE
             WHEN i.accepted_at IS NOT NULL OR i.order_id IS NOT NULL THEN 'USED'
             WHEN i.revoked_at IS NOT NULL THEN 'REVOKED'
             WHEN julianday(i.expires_at) <= julianday('now') THEN 'EXPIRED'
             ELSE 'ACTIVE'
           END AS status
    FROM technician_booking_invitations i
    JOIN service_packages p ON p.id = i.package_id
    WHERE i.technician_id = ?
    ORDER BY i.created_at DESC, i.id DESC
    LIMIT 50
  `).all(technicianId);
}

export function revokeTechnicianBookingInvitation(id: number, technicianId: number): void {
  withTransaction(() => {
    const invitation = findOwnedInvitation(id, technicianId);
    if (!invitation) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy link mời.', 404);
    }
    assertInvitationOpen(invitation);

    const result = getDb().prepare(`
      UPDATE technician_booking_invitations
      SET revoked_at = datetime('now')
      WHERE id = ? AND technician_id = ? AND token_hash = ?
        AND accepted_at IS NULL AND order_id IS NULL AND revoked_at IS NULL
        AND julianday(expires_at) > julianday('now')
    `).run(id, technicianId, invitation.token_hash);
    if (result.changes !== 1) {
      throw new AppError('CONFLICT', 'Link mời không còn hiệu lực để thu hồi.', 409);
    }
  });
}

export function rotateTechnicianBookingInvitation(id: number, technicianId: number): { token: string; expiresAt: string } {
  return withTransaction(() => {
    const invitation = findOwnedInvitation(id, technicianId);
    if (!invitation) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy link mời.', 404);
    }
    assertInvitationOpen(invitation);

    const token = randomBytes(32).toString('hex');
    const result = getDb().prepare(`
      UPDATE technician_booking_invitations
      SET token_hash = ?
      WHERE id = ? AND technician_id = ? AND token_hash = ?
        AND accepted_at IS NULL AND order_id IS NULL AND revoked_at IS NULL
        AND julianday(expires_at) > julianday('now')
    `).run(hashToken(token), id, technicianId, invitation.token_hash);
    if (result.changes !== 1) {
      throw new AppError('CONFLICT', 'Link mời không còn hiệu lực để tạo lại.', 409);
    }

    return { token, expiresAt: invitation.expires_at };
  });
}

export function createBookingInvitation(input: BookingInvitationInput): { token: string; expiresAt: string } {
  const db = getDb();
  const dateTime = toISOWithZone(input.scheduledDate, input.scheduledStart);
  const dateMatches = /^\d{4}-\d{2}-\d{2}$/.test(input.scheduledDate);
  const timeMatches = /^\d{2}:\d{2}$/.test(input.scheduledStart);
  const [year, month, day] = input.scheduledDate.split('-').map(Number);
  const [hour, minute] = input.scheduledStart.split(':').map(Number);
  const validDate = dateMatches &&
    new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === input.scheduledDate;
  if (
    !dateMatches ||
    !timeMatches ||
    !validDate ||
    hour > 23 ||
    minute > 59 ||
    Number.isNaN(dateTime.getTime()) ||
    dateTime.getTime() <= Date.now()
  ) {
    throw new AppError('VALIDATION_ERROR', 'Ngày hoặc giờ hẹn không hợp lệ hoặc đã qua.', 400);
  }

  const slot = buildSlots().find((item) => item.start === input.scheduledStart);
  if (!slot) {
    throw new AppError('VALIDATION_ERROR', 'Ca dịch vụ không nằm trong khung giờ làm việc.', 400);
  }

  const technician = db.prepare(`
    SELECT id FROM users
    WHERE id = ? AND role = 'TECHNICIAN' AND status = 'ACTIVE' AND is_deleted = 0
  `).get(input.technicianId);
  if (!technician) {
    throw new AppError('FORBIDDEN', 'Tài khoản kỹ thuật viên không hoạt động.', 403);
  }

  const servicePackage = db.prepare(`
    SELECT id, price, duration_minutes FROM service_packages WHERE id = ? AND is_active = 1
  `).get(input.packageId) as { id: number; price: number; duration_minutes: number } | undefined;
  if (!servicePackage) {
    throw new AppError('NOT_FOUND', 'Gói dịch vụ không tồn tại hoặc đã bị tắt.', 404);
  }

  if (!input.location.trim() || input.location.trim().length > 500) {
    throw new AppError('VALIDATION_ERROR', 'Địa điểm phải có độ dài từ 1 đến 500 ký tự.', 400);
  }
  if (input.note.trim().length < 5 || input.note.trim().length > 1000) {
    throw new AppError('VALIDATION_ERROR', 'Ghi chú phải có độ dài từ 5 đến 1000 ký tự.', 400);
  }
  if (!isTechnicianAvailable(input.technicianId, input.scheduledDate, input.scheduledStart)) {
    throw new AppError('CONFLICT', 'Bạn không khả dụng trong ca đã chọn.', 409);
  }

  const token = randomBytes(32).toString('hex');
  const expiresAt = dateTime.toISOString();
  db.prepare(`
    INSERT INTO technician_booking_invitations (
      token_hash, technician_id, package_id, price, duration_minutes, scheduled_date, scheduled_start,
      scheduled_end, location, note, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    hashToken(token),
    input.technicianId,
    input.packageId,
    servicePackage.price,
    servicePackage.duration_minutes,
    input.scheduledDate,
    input.scheduledStart,
    slot.end,
    input.location.trim(),
    input.note.trim(),
    expiresAt,
  );

  return { token, expiresAt };
}

export function getBookingInvitation(token: string) {
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy lời mời đặt lịch.', 404);
  }
  const invitation = findInvitation(token);
  if (!invitation) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy lời mời đặt lịch.', 404);
  }
  assertInvitationOpen(invitation);

  return {
    technician_name: invitation.technician_name,
    package_name: invitation.package_name,
    price: invitation.price,
    duration_minutes: invitation.duration_minutes,
    scheduled_date: invitation.scheduled_date,
    scheduled_start: invitation.scheduled_start,
    scheduled_end: invitation.scheduled_end,
    location: invitation.location,
    note: invitation.note,
    expires_at: invitation.expires_at,
  };
}

export function acceptBookingInvitation(token: string, customerId: number): OrderRow {
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy lời mời đặt lịch.', 404);
  }

  return withTransaction(() => {
    const invitation = findInvitation(token);
    if (!invitation) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy lời mời đặt lịch.', 404);
    }
    assertInvitationOpen(invitation);
    const activeTechnician = getDb().prepare(`
      SELECT id FROM users
      WHERE id = ? AND role = 'TECHNICIAN' AND status = 'ACTIVE' AND is_deleted = 0
    `).get(invitation.technician_id);
    if (!activeTechnician) {
      throw new AppError('CONFLICT', 'Kỹ thuật viên của lời mời hiện không khả dụng.', 409);
    }

    const order = bookInvitedOrder({
      customerId,
      packageId: invitation.package_id,
      scheduledDate: invitation.scheduled_date,
      scheduledStart: invitation.scheduled_start,
      requestedTechnicianId: invitation.technician_id,
      location: invitation.location,
      note: invitation.note,
    }, invitation.price);

    const result = getDb().prepare(`
      UPDATE technician_booking_invitations
      SET accepted_at = datetime('now'), order_id = ?
      WHERE id = ? AND accepted_at IS NULL AND order_id IS NULL AND revoked_at IS NULL
        AND julianday(expires_at) > julianday('now')
    `).run(order.id, invitation.id);
    if (result.changes !== 1) {
      throw new AppError('CONFLICT', 'Link mời đã được khách khác sử dụng.', 409);
    }

    return order;
  });
}
