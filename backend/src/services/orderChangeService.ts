import { z } from 'zod';
import { getDb } from '../config/database.js';
import { getSystemSettings } from './settingsService.js';
import { AppError } from '../utils/AppError.js';
import { ORDER_CHANGE_POLICY, RESCHEDULE_NOTICE_MS, buildChangeSlots, canSubmitReschedule, changeAppointmentTime,
  changeTimeMinutes, intervalsOverlap, isFutureChangeSlot, validChangeDate, vietnamDayOffset, type ChangeWorkingSettings } from '../utils/orderChangePolicy.js';

export interface OrderChangeActor { id: number; role: string; email?: string }
export interface OrderChangeOrder {
  id: number; code: string; customer_id: number; technician_id: number | null; status: string;
  scheduled_date: string; scheduled_start: string; scheduled_end: string;
  payment_status: string; started_at: string | null; completed_at: string | null; completion_result: string | null;
}
export interface OrderChangeRequest {
  id: number; order_id: number; customer_id: number; type: 'RESCHEDULE' | 'CANCEL'; status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  original_scheduled_date: string; original_scheduled_start: string; original_scheduled_end: string;
  original_technician_id: number | null; original_status: string;
  requested_date: string | null; requested_start: string | null; requested_end: string | null;
  customer_note: string | null; review_note: string | null; cancellation_fee_percent: number; cancellation_fee_amount: number;
  is_near_time: number; created_at: string; reviewed_at: string | null; reviewed_by: number | null;
}
interface ChangeDb {
  prepare(sql: string): { get(...params: any[]): any; all(...params: any[]): any[]; run(...params: any[]): { changes: number; lastInsertRowid: number | bigint } };
  transaction<T>(fn: () => T): { (): T; immediate(): T };
}
export interface OrderChangeDependencies { db: ChangeDb; settings: () => ChangeWorkingSettings; now: () => number }
const customerNote = z.string().trim().min(1, 'Vui lòng nhập lý do.').max(1000, 'Lý do tối đa 1000 ký tự.');
const requestedDate = z.string().refine(validChangeDate, 'Ngày hẹn không hợp lệ.');
const requestedStart = z.string().refine((value) => Number.isFinite(changeTimeMinutes(value)), 'Giờ hẹn không hợp lệ.');
export const createOrderChangeSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('CANCEL'), note: customerNote }),
  z.object({ type: z.literal('RESCHEDULE'), note: customerNote, requestedDate, requestedStart }),
]);
export const reviewOrderChangeSchema = z.object({ decision: z.enum(['ACCEPTED', 'REJECTED']), note: z.string().trim().max(1000).optional() });

export function createOrderChangeService({ db, settings, now }: OrderChangeDependencies) {
  const fail = (message: string, status = 409): never => { throw new AppError(status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 400 ? 'VALIDATION_ERROR' : 'CONFLICT', message, status); };
  const orderById = (id: number): OrderChangeOrder => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as OrderChangeOrder | undefined;
    return order || fail('Không tìm thấy đơn hàng.', 404);
  };
  const canReview = (order: OrderChangeOrder, actor: OrderChangeActor) => ['MANAGER', 'ADMIN'].includes(actor.role) ||
    (actor.role === 'TECHNICIAN' && order.technician_id === actor.id);
  const canView = (order: OrderChangeOrder, actor: OrderChangeActor) => canReview(order, actor) || (actor.role === 'GUEST' && order.customer_id === actor.id);
  const assertView = (order: OrderChangeOrder, actor: OrderChangeActor) => { if (!canView(order, actor)) fail('Bạn không có quyền xem yêu cầu của đơn này.', 403); };
  const mutable = (order: OrderChangeOrder) => ['PENDING', 'CONFIRMED'].includes(order.status) && !order.started_at && !order.completed_at &&
    !order.completion_result && order.payment_status !== 'PAID' &&
    !db.prepare("SELECT id FROM payments WHERE order_id = ? AND status = 'PAID' LIMIT 1").get(order.id) &&
    !db.prepare('SELECT id FROM financial_transactions WHERE order_id = ? LIMIT 1').get(order.id);
  const assertMutable = (order: OrderChangeOrder) => {
    if (!mutable(order)) fail('Đơn đã bắt đầu, kết thúc hoặc có dữ liệu thanh toán. Vui lòng liên hệ quản lý để được hỗ trợ.');
  };
  const pending = (orderId: number) => db.prepare("SELECT * FROM order_change_requests WHERE order_id = ? AND status = 'PENDING'").get(orderId) as OrderChangeRequest | undefined;
  const rowById = (id: number): OrderChangeRequest => db.prepare('SELECT * FROM order_change_requests WHERE id = ?').get(id) as OrderChangeRequest;
  const snapshotMatches = (order: OrderChangeOrder, request: OrderChangeRequest) => order.scheduled_date === request.original_scheduled_date &&
    order.scheduled_start === request.original_scheduled_start && order.scheduled_end === request.original_scheduled_end;
  const duration = (order: OrderChangeOrder) => changeTimeMinutes(order.scheduled_end) - changeTimeMinutes(order.scheduled_start);

  function technicianAvailable(technicianId: number, order: OrderChangeOrder, date: string, start: string, end: string, working: ChangeWorkingSettings): boolean {
    if (!db.prepare("SELECT id FROM users WHERE id = ? AND role = 'TECHNICIAN' AND status = 'ACTIVE' AND is_deleted = 0").get(technicianId)) return false;
    const day = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
    const schedule = db.prepare('SELECT start_time, end_time, slots FROM technician_schedules WHERE technician_id = ? AND day_of_week = ? AND is_active = 1')
      .get(technicianId, day) as { start_time: string; end_time: string; slots: string | null } | undefined;
    if (!schedule) return false;
    let tickedSlots: unknown;
    try { tickedSlots = schedule.slots ? JSON.parse(schedule.slots) : undefined; } catch { tickedSlots = undefined; }
    if (Array.isArray(tickedSlots)) {
      const grid = buildChangeSlots(working, working.slotDurationMinutes);
      const required = grid.filter((slot) => intervalsOverlap(start, end, slot.start, slot.end));
      if (!required.length || required.some((slot) => !tickedSlots.includes(slot.start))) return false;
    } else {
      const scheduleStart = changeTimeMinutes(schedule.start_time), scheduleEnd = changeTimeMinutes(schedule.end_time);
      if (!Number.isFinite(scheduleStart) || !Number.isFinite(scheduleEnd) || scheduleEnd <= scheduleStart ||
        changeTimeMinutes(start) < scheduleStart || changeTimeMinutes(end) > scheduleEnd) return false;
    }
    if (db.prepare(`SELECT id FROM technicians_availability WHERE technician_id = ? AND date = ?
      AND status != 'AVAILABLE' AND start_time < ? AND end_time > ? LIMIT 1`).get(technicianId, date, end, start)) return false;
    return !db.prepare(`SELECT id FROM orders WHERE technician_id = ? AND scheduled_date = ? AND id != ?
      AND status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS') AND scheduled_start < ? AND scheduled_end > ? LIMIT 1`)
      .get(technicianId, date, order.id, end, start);
  }
  function available(order: OrderChangeOrder, date: string, start: string, end: string, working: ChangeWorkingSettings): boolean {
    if (order.technician_id !== null) return technicianAvailable(order.technician_id, order, date, start, end, working);
    return (db.prepare("SELECT id FROM users WHERE role = 'TECHNICIAN' AND status = 'ACTIVE' AND is_deleted = 0").all() as { id: number }[])
      .some((tech) => technicianAvailable(tech.id, order, date, start, end, working));
  }
  function proposedSlot(order: OrderChangeOrder, date: string, start: string) {
    if (!isFutureChangeSlot(date, start, now())) fail('Lịch mới cần cách hiện tại ít nhất 2 giờ và trong 30 ngày tới (giờ Việt Nam).', 400);
    const working = settings();
    const slot = buildChangeSlots(working, duration(order)).find((item) => item.start === start);
    if (!slot) return fail('Khung giờ không còn hợp lệ hoặc không đủ thời lượng dịch vụ trong giờ làm việc.', 400);
    if (date === order.scheduled_date && start === order.scheduled_start && slot.end === order.scheduled_end) fail('Vui lòng chọn lịch khác lịch hẹn hiện tại.', 400);
    if (!available(order, date, start, slot.end, working)) fail('Kỹ thuật viên không còn trống trong toàn bộ khung giờ đã chọn. Vui lòng chọn lịch khác.');
    return slot;
  }
  function history(order: OrderChangeOrder, actorId: number, note: string, toStatus = order.status) {
    db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, actor_id, note) VALUES (?, ?, ?, ?, ?)')
      .run(order.id, order.status, toStatus, actorId, note);
  }
  function audit(order: OrderChangeOrder, actor: OrderChangeActor, action: string, request: OrderChangeRequest) {
    db.prepare('INSERT INTO audit_logs (actor_id, actor_email, action, target_type, target_id, metadata) VALUES (?, ?, ?, \'ORDER\', ?, ?)')
      .run(actor.id, actor.email || null, action, String(order.id), JSON.stringify({ request_id: request.id, type: request.type,
        cancellation_fee_percent: 0, cancellation_fee_amount: 0, is_near_time: request.is_near_time }));
  }
  function notify(order: OrderChangeOrder, title: string, content: string) {
    const recipients = new Set<number>([order.customer_id]);
    if (order.technician_id !== null) recipients.add(order.technician_id);
    else for (const user of db.prepare("SELECT id FROM users WHERE role IN ('MANAGER', 'ADMIN') AND status = 'ACTIVE' AND is_deleted = 0").all() as { id: number }[]) recipients.add(user.id);
    const insert = db.prepare("INSERT INTO notifications (user_id, order_id, type, title, content) VALUES (?, ?, 'ORDER_CHANGE_REQUEST', ?, ?)");
    for (const id of recipients) insert.run(id, order.id, title, content);
  }
  function list(orderId: number, actor: OrderChangeActor) {
    const order = orderById(orderId);
    assertView(order, actor);
    const requests = db.prepare('SELECT * FROM order_change_requests WHERE order_id = ? ORDER BY id DESC').all(orderId) as OrderChangeRequest[];
    const currentPending = requests.find((item) => item.status === 'PENDING');
    const canRequest = actor.role === 'GUEST' && actor.id === order.customer_id && mutable(order) && !currentPending;
    return { requests, can_request: Boolean(canRequest), can_cancel: Boolean(canRequest),
      can_reschedule: Boolean(canRequest && canSubmitReschedule(order.scheduled_date, order.scheduled_start, now())),
      can_review: Boolean(currentPending && canReview(order, actor) && mutable(order)), policy: ORDER_CHANGE_POLICY };
  }
  function slots(orderId: number, actor: OrderChangeActor, date: string) {
    const order = orderById(orderId);
    assertView(order, actor);
    assertMutable(order);
    if (!canSubmitReschedule(order.scheduled_date, order.scheduled_start, now())) fail('Đổi lịch cần được yêu cầu trước giờ hẹn ít nhất 2 giờ.', 400);
    const offset = vietnamDayOffset(date, now());
    if (!validChangeDate(date) || offset < 0 || offset > 30) fail('Ngày đổi lịch phải trong 30 ngày tới.', 400);
    const working = settings();
    return { date, slots: buildChangeSlots(working, duration(order)).map((slot) => ({ ...slot,
      available: isFutureChangeSlot(date, slot.start, now()) && !(date === order.scheduled_date && slot.start === order.scheduled_start) &&
        available(order, date, slot.start, slot.end, working) })) };
  }
  function create(orderId: number, actor: OrderChangeActor, body: unknown): OrderChangeRequest {
    const input = createOrderChangeSchema.parse(body);
    return db.transaction(() => {
      const order = orderById(orderId);
      if (actor.role !== 'GUEST' || order.customer_id !== actor.id) fail('Chỉ khách hàng của đơn mới được gửi yêu cầu.', 403);
      assertMutable(order);
      if (pending(orderId)) fail('Đơn đang có yêu cầu chờ duyệt. Vui lòng chờ xử lý yêu cầu hiện tại.');
      let target: { start: string; end: string } | undefined;
      if (input.type === 'RESCHEDULE') {
        if (!canSubmitReschedule(order.scheduled_date, order.scheduled_start, now())) fail('Đổi lịch cần được yêu cầu trước giờ hẹn ít nhất 2 giờ.', 400);
        target = proposedSlot(order, input.requestedDate, input.requestedStart);
      }
      const result = db.prepare(`INSERT INTO order_change_requests (order_id, customer_id, type,
        original_scheduled_date, original_scheduled_start, original_scheduled_end, original_technician_id, original_status,
        requested_date, requested_start, requested_end, customer_note, is_near_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(order.id, actor.id, input.type, order.scheduled_date, order.scheduled_start, order.scheduled_end, order.technician_id, order.status,
          input.type === 'RESCHEDULE' ? input.requestedDate : null, target?.start || null, target?.end || null, input.note,
          Number(input.type === 'CANCEL' && changeAppointmentTime(order.scheduled_date, order.scheduled_start) - now() < RESCHEDULE_NOTICE_MS));
      const request = rowById(Number(result.lastInsertRowid));
      const label = input.type === 'CANCEL' ? 'hủy đơn' : 'đổi lịch';
      history(order, actor.id, `Khách hàng gửi yêu cầu ${label} #${request.id}; lịch cũ giữ nguyên trong lúc chờ duyệt.`);
      audit(order, actor, 'ORDER_CHANGE_REQUEST_CREATE', request);
      notify(order, `Yêu cầu ${label} chờ duyệt`, `Đơn ${order.code} có yêu cầu ${label} #${request.id}. Phí hủy: 0%.`);
      return request;
    }).immediate();
  }
  function review(orderId: number, requestId: number, actor: OrderChangeActor, body: unknown): OrderChangeRequest {
    const input = reviewOrderChangeSchema.parse(body);
    return db.transaction(() => {
      const order = orderById(orderId);
      if (!canReview(order, actor)) fail('Chỉ kỹ thuật viên đang phụ trách hoặc quản lý được duyệt yêu cầu.', 403);
      const request = rowById(requestId);
      if (!request || request.order_id !== orderId) fail('Không tìm thấy yêu cầu của đơn hàng này.', 404);
      if (request.status !== 'PENDING') fail('Yêu cầu đã được xử lý. Vui lòng tải lại đơn hàng.');
      let nextStatus = order.status;
      if (input.decision === 'ACCEPTED') {
        assertMutable(order);
        if (!snapshotMatches(order, request)) fail('Lịch hẹn đã thay đổi từ khi gửi yêu cầu. Vui lòng từ chối yêu cầu cũ và gửi yêu cầu mới.');
        if (request.type === 'RESCHEDULE') {
          const slot = proposedSlot(order, request.requested_date!, request.requested_start!);
          if (slot.end !== request.requested_end) fail('Khung giờ hoặc thời lượng đã thay đổi. Vui lòng gửi lại yêu cầu.');
          db.prepare("UPDATE orders SET scheduled_date = ?, scheduled_start = ?, scheduled_end = ?, updated_at = datetime('now') WHERE id = ?")
            .run(request.requested_date, request.requested_start, request.requested_end, order.id);
        } else {
          nextStatus = 'CANCELLED';
          db.prepare("UPDATE orders SET status = 'CANCELLED', completion_result = 'CANCELLED', final_amount = 0, unpaid_reason = NULL, payment_qr_path = NULL, updated_at = datetime('now') WHERE id = ?").run(order.id);
        }
      }
      const changed = db.prepare("UPDATE order_change_requests SET status = ?, review_note = ?, reviewed_at = datetime('now'), reviewed_by = ? WHERE id = ? AND status = 'PENDING'")
        .run(input.decision, input.note || null, actor.id, requestId);
      if (changed.changes !== 1) fail('Yêu cầu vừa được xử lý ở phiên khác.');
      history(order, actor.id, `${input.decision === 'ACCEPTED' ? 'Chấp nhận' : 'Từ chối'} yêu cầu ${request.type === 'CANCEL' ? 'hủy đơn' : 'đổi lịch'} #${request.id}. Phí hủy 0%.`, nextStatus);
      audit(order, actor, `ORDER_CHANGE_REQUEST_${input.decision}`, request);
      notify(order, input.decision === 'ACCEPTED' ? 'Yêu cầu đã được chấp nhận' : 'Yêu cầu đã bị từ chối',
        `Yêu cầu #${request.id} của đơn ${order.code} đã được xử lý.${request.type === 'CANCEL' ? ' Phí hủy: 0%.' : ''}`);
      return rowById(requestId);
    }).immediate();
  }
  function supersede(orderId: number, actorId: number, reason: string): number {
    return db.transaction(() => {
      const request = pending(orderId);
      if (!request) return 0;
      const order = orderById(orderId);
      const note = reason.slice(0, 1000);
      db.prepare("UPDATE order_change_requests SET status = 'REJECTED', review_note = ?, reviewed_at = datetime('now'), reviewed_by = ? WHERE id = ? AND status = 'PENDING'")
        .run(note, actorId, request.id);
      history(order, actorId, `Yêu cầu #${request.id} không còn hiệu lực: ${note}`);
      audit(order, { id: actorId, role: '' }, 'ORDER_CHANGE_REQUEST_SUPERSEDED', request);
      notify(order, 'Yêu cầu thay đổi không còn hiệu lực', `Yêu cầu #${request.id} của đơn ${order.code}: ${note}`);
      return 1;
    }).immediate();
  }
  return { list, slots, create, review, supersede };
}

function service() { return createOrderChangeService({ db: getDb(), settings: getSystemSettings, now: Date.now }); }
export const listOrderChangeRequests = (orderId: number, actor: OrderChangeActor) => service().list(orderId, actor);
export const getOrderChangeSlots = (orderId: number, actor: OrderChangeActor, date: string) => service().slots(orderId, actor, date);
export const createOrderChangeRequest = (orderId: number, actor: OrderChangeActor, body: unknown) => service().create(orderId, actor, body);
export const reviewOrderChangeRequest = (orderId: number, requestId: number, actor: OrderChangeActor, body: unknown) => service().review(orderId, requestId, actor, body);
export const supersedePendingOrderChangeRequests = (orderId: number, actorId: number, reason: string) => service().supersede(orderId, actorId, reason);
