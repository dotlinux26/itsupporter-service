import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoryDatabase } from './helpers/sqlite.js';
import { buildChangeSlots, canSubmitReschedule, isFutureChangeSlot, intervalsOverlap, vietnamDayOffset } from '../src/utils/orderChangePolicy.js';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const { createOrderChangeService } = await import('../src/services/orderChangeService.js');

function fixture() {
  const memory = createMemoryDatabase();
  const { db, raw } = memory;
  let clock = Date.parse('2026-12-07T08:00:00+07:00');
  const service = createOrderChangeService({ db, settings: () => ({ workingStart: '07:00', workingEnd: '19:00', slotDurationMinutes: 60 }), now: () => clock });
  const user = (role: string) => {
    const id = Number(db.prepare('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(`${role}-${crypto.randomUUID()}@example.test`, role, 'unused-test-hash', role).lastInsertRowid);
    return { id, role, email: `${role}@example.test` };
  };
  const customer = user('GUEST'), technician = user('TECHNICIAN'), manager = user('MANAGER');
  const packageId = Number(db.prepare("INSERT INTO service_packages (name, price, features) VALUES ('test', 100000, '[]')").run().lastInsertRowid);
  for (let day = 1; day <= 7; day++) db.prepare("INSERT INTO technician_schedules (technician_id, day_of_week, start_time, end_time) VALUES (?, ?, '07:00', '19:00')").run(technician.id, day);
  const order = (patch: { date?: string; start?: string; end?: string; tech?: number | null; status?: string; customer?: number } = {}) =>
    Number(db.prepare(`INSERT INTO orders (code, customer_id, technician_id, package_id, scheduled_date, scheduled_start, scheduled_end,
      location, price, final_amount, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'workshop', 100000, 100000, ?)`)
      .run(`TEST-${crypto.randomUUID()}`, patch.customer ?? customer.id, patch.tech === undefined ? technician.id : patch.tech, packageId,
        patch.date || '2026-12-07', patch.start || '10:00', patch.end || '11:00', patch.status || 'CONFIRMED').lastInsertRowid);
  const row = (id: number): any => db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return { ...memory, service, customer, technician, manager, user, order, row, setNow: (value: string) => { clock = Date.parse(value); } };
}

test('reschedule policy uses inclusive two-hour notice, Vietnam midnight and thirty calendar days', () => {
  const now = Date.parse('2026-12-07T08:00:00+07:00');
  assert.equal(canSubmitReschedule('2026-12-07', '10:00', now), true);
  assert.equal(canSubmitReschedule('2026-12-07', '10:00', now + 1), false);
  assert.equal(isFutureChangeSlot('2026-12-07', '10:00', now), true);
  assert.equal(isFutureChangeSlot('2026-12-07', '10:00', now + 1), false);
  const midnight = Date.parse('2026-12-06T18:01:00Z');
  assert.equal(vietnamDayOffset('2026-12-07', midnight), 0);
  assert.equal(isFutureChangeSlot('2027-01-06', '10:00', midnight), true);
  assert.equal(isFutureChangeSlot('2027-01-07', '10:00', midnight), false);
  assert.equal(isFutureChangeSlot('2026-02-30', '10:00', now), false);
  assert.equal(intervalsOverlap('09:00', '11:00', '10:00', '12:00'), true);
  assert.equal(intervalsOverlap('09:00', '10:00', '10:00', '11:00'), false);
  assert.deepEqual(buildChangeSlots({ workingStart: '07:00', workingEnd: '09:00', slotDurationMinutes: 0 }, 60), []);
});

test('pending reschedule preserves old booking and one pending request per order, then approval changes only schedule', () => {
  const f = fixture();
  try {
    const id = f.order();
    const request = f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '12:00', note: 'Đổi lịch giúp tôi' });
    assert.equal(f.row(id).scheduled_date, '2026-12-07');
    assert.equal(f.row(id).scheduled_start, '10:00');
    assert.equal(f.service.list(id, f.customer).can_request, false);
    assert.throws(() => f.service.create(id, f.customer, { type: 'CANCEL', note: 'duplicate' }), /chờ duyệt/);
    assert.throws(() => f.db.prepare(`INSERT INTO order_change_requests (order_id, customer_id, type, original_scheduled_date, original_scheduled_start,
      original_scheduled_end, original_status) VALUES (?, ?, 'CANCEL', '2026-12-07', '10:00', '11:00', 'CONFIRMED')`).run(id, f.customer.id));
    const result = f.service.review(id, request.id, f.technician, { decision: 'ACCEPTED' });
    assert.equal(result.status, 'ACCEPTED');
    assert.equal(f.row(id).scheduled_start, '12:00');
    assert.equal(f.row(id).scheduled_end, '13:00');
    assert.equal(f.row(id).status, 'CONFIRMED');
    assert.equal(f.row(id).final_amount, 100000);
    assert.equal(f.row(id).payment_status, 'UNPAID');
    assert.throws(() => f.service.review(id, request.id, f.manager, { decision: 'ACCEPTED' }), /đã được xử lý/);
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM notifications WHERE order_id = ?').get(id) as any).n, 4);
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM audit_logs WHERE target_id = ?').get(String(id)) as any).n, 2);
  } finally { f.close(); }
});

test('near-time cancellation remains zero fee, clears amount due, never marks paid or creates financial entries', () => {
  const f = fixture();
  try {
    const id = f.order({ start: '09:00', end: '10:00' });
    const policy = f.service.list(id, f.customer);
    assert.equal(policy.can_cancel, true);
    assert.equal(policy.can_reschedule, false);
    assert.throws(() => f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '10:00', note: 'late reschedule' }), /ít nhất 2 giờ/);
    const request = f.service.create(id, f.customer, { type: 'CANCEL', note: 'Tôi cần hủy' });
    assert.equal(request.is_near_time, 1);
    assert.equal(request.cancellation_fee_percent, 0);
    assert.equal(request.cancellation_fee_amount, 0);
    f.service.review(id, request.id, f.technician, { decision: 'ACCEPTED' });
    assert.equal(f.row(id).status, 'CANCELLED');
    assert.equal(f.row(id).completion_result, 'CANCELLED');
    assert.equal(f.row(id).price, 100000);
    assert.equal(f.row(id).final_amount, 0);
    assert.equal(f.row(id).payment_status, 'UNPAID');
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM payments').get() as any).n, 0);
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM financial_transactions').get() as any).n, 0);
  } finally { f.close(); }
});

test('cross-customer and unassigned technician access is denied; requests cannot be reviewed under another order ID', () => {
  const f = fixture();
  try {
    const id = f.order(), other = f.order({ date: '2026-12-09' });
    const stranger = f.user('GUEST'), outsiderTech = f.user('TECHNICIAN');
    assert.throws(() => f.service.list(id, stranger), /không có quyền/);
    assert.throws(() => f.service.slots(id, stranger, '2026-12-08'), /không có quyền/);
    assert.throws(() => f.service.create(id, stranger, { type: 'CANCEL', note: 'not mine' }), /Chỉ khách hàng/);
    const request = f.service.create(id, f.customer, { type: 'CANCEL', note: 'cancel' });
    assert.throws(() => f.service.review(id, request.id, outsiderTech, { decision: 'ACCEPTED' }), /đang phụ trách/);
    assert.throws(() => f.service.review(other, request.id, f.manager, { decision: 'ACCEPTED' }), /Không tìm thấy yêu cầu/);
    assert.equal(f.row(id).status, 'CONFIRMED');
  } finally { f.close(); }
});

test('paid, started, completed and financially posted orders require management instead of self-service changes', () => {
  const f = fixture();
  try {
    for (const state of ['IN_PROGRESS', 'COMPLETED', 'COMPLETED_UNPAID', 'CANCELLED']) {
      const id = f.order({ status: state });
      assert.equal(f.service.list(id, f.customer).can_request, false);
      assert.throws(() => f.service.create(id, f.customer, { type: 'CANCEL', note: 'cancel' }), /liên hệ quản lý/);
    }
    const paid = f.order(); f.db.prepare("UPDATE orders SET payment_status = 'PAID' WHERE id = ?").run(paid);
    const started = f.order(); f.db.prepare("UPDATE orders SET started_at = '2026-12-07T00:00:00Z' WHERE id = ?").run(started);
    const payment = f.order(); f.db.prepare("INSERT INTO payments (order_id, amount, method, recorded_by) VALUES (?, 100000, 'CASH', ?)").run(payment, f.manager.id);
    const ledger = f.order(); f.db.prepare("INSERT INTO financial_transactions (transaction_code, order_id, type, amount, direction) VALUES ('TEST-LEDGER', ?, 'ORDER_REVENUE', 100000, 'IN')").run(ledger);
    for (const id of [paid, started, payment, ledger]) assert.throws(() => f.service.create(id, f.customer, { type: 'CANCEL', note: 'cancel' }), /liên hệ quản lý/);
  } finally { f.close(); }
});

test('approval rechecks interval overlaps, technician time off and disabled account after submission', () => {
  const f = fixture();
  try {
    const id = f.order({ start: '10:00', end: '12:00' });
    const request = f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '09:00', note: 'move' });
    assert.equal(request.requested_end, '11:00');
    const conflicting = f.order({ date: '2026-12-08', start: '10:30', end: '11:30' });
    assert.throws(() => f.service.review(id, request.id, f.technician, { decision: 'ACCEPTED' }), /không còn trống/);
    f.db.prepare("UPDATE orders SET status = 'CANCELLED' WHERE id = ?").run(conflicting);
    f.db.prepare("INSERT INTO technicians_availability (technician_id, date, start_time, end_time, status) VALUES (?, '2026-12-08', '10:00', '11:00', 'OFF')").run(f.technician.id);
    assert.throws(() => f.service.review(id, request.id, f.technician, { decision: 'ACCEPTED' }), /không còn trống/);
    f.db.prepare('DELETE FROM technicians_availability').run();
    f.db.prepare("UPDATE users SET status = 'DISABLED' WHERE id = ?").run(f.technician.id);
    assert.throws(() => f.service.review(id, request.id, f.manager, { decision: 'ACCEPTED' }), /không còn trống/);
    assert.equal(f.row(id).scheduled_date, '2026-12-07');
  } finally { f.close(); }
});

test('all ticked schedule cells must cover full service duration; closing time and old slot identity are checked', () => {
  const f = fixture();
  try {
    const id = f.order({ start: '10:00', end: '12:00' });
    f.db.prepare('UPDATE technician_schedules SET slots = ? WHERE technician_id = ?').run(JSON.stringify(['09:00']), f.technician.id);
    const slots = f.service.slots(id, f.customer, '2026-12-08').slots;
    assert.equal(slots.find((slot) => slot.start === '09:00')?.available, false);
    assert.equal(slots.some((slot) => slot.start === '18:00'), false);
    f.db.prepare('UPDATE technician_schedules SET slots = NULL WHERE technician_id = ?').run(f.technician.id);
    assert.equal(f.service.slots(id, f.customer, '2026-12-07').slots.find((slot) => slot.start === '10:00')?.available, false);
    assert.throws(() => f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-07', requestedStart: '10:00', note: 'same' }), /khác lịch hẹn/);
  } finally { f.close(); }
});

test('competing proposals are checked at approval and leave losing request and original booking intact', () => {
  const f = fixture();
  try {
    const first = f.order(), second = f.order({ date: '2026-12-09' });
    const proposal = { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '14:00', note: 'move' };
    const a = f.service.create(first, f.customer, proposal), b = f.service.create(second, f.customer, proposal);
    f.service.review(first, a.id, f.technician, { decision: 'ACCEPTED' });
    assert.throws(() => f.service.review(second, b.id, f.manager, { decision: 'ACCEPTED' }), /không còn trống/);
    assert.equal(f.service.list(second, f.customer).requests[0].status, 'PENDING');
    assert.equal(f.row(second).scheduled_date, '2026-12-09');
  } finally { f.close(); }
});

test('malformed legacy technician ranges fail closed instead of bypassing availability through NaN comparisons', () => {
  const f = fixture();
  try {
    const id = f.order();
    const request = f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '14:00', note: 'move' });
    for (const [start, end] of [['bad-time', '19:00'], ['07:00', '25:00'], ['19:00', '07:00'], ['07:00', '07:00']]) {
      f.db.prepare('UPDATE technician_schedules SET start_time = ?, end_time = ?, slots = NULL WHERE technician_id = ?').run(start, end, f.technician.id);
      assert.equal(f.service.slots(id, f.customer, '2026-12-08').slots.find((slot) => slot.start === '14:00')?.available, false);
      assert.throws(() => f.service.review(id, request.id, f.manager, { decision: 'ACCEPTED' }), /không còn trống/);
      assert.equal(f.row(id).scheduled_date, '2026-12-07');
    }
  } finally { f.close(); }
});

test('unassigned requests notify managers and stay unassigned on approval; claim/reassignment changes current reviewer', () => {
  const f = fixture();
  try {
    const id = f.order({ tech: null, status: 'PENDING' });
    const request = f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '14:00', note: 'move' });
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ?').get(f.manager.id) as any).n, 1);
    assert.throws(() => f.service.list(id, f.technician), /không có quyền/);
  } finally { f.close(); }
  const g = fixture();
  try {
    const id = g.order({ tech: null, status: 'PENDING' });
    const request = g.service.create(id, g.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '14:00', note: 'move' });
    g.service.review(id, request.id, g.manager, { decision: 'ACCEPTED' });
    assert.equal(g.row(id).technician_id, null);
    assert.equal(g.row(id).status, 'PENDING');
    const next = g.service.create(id, g.customer, { type: 'CANCEL', note: 'cancel' });
    g.db.prepare("UPDATE orders SET technician_id = ?, status = 'CONFIRMED' WHERE id = ?").run(g.technician.id, id);
    g.service.review(id, next.id, g.technician, { decision: 'ACCEPTED' });
    assert.equal(g.row(id).status, 'CANCELLED');
  } finally { g.close(); }
});

test('stale schedule and elapsed proposed slot cannot be approved, rejection changes no booking', () => {
  const f = fixture();
  try {
    const id = f.order();
    const request = f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '12:00', note: 'move' });
    f.db.prepare("UPDATE orders SET scheduled_start = '11:00', scheduled_end = '12:00' WHERE id = ?").run(id);
    assert.throws(() => f.service.review(id, request.id, f.manager, { decision: 'ACCEPTED' }), /Lịch hẹn đã thay đổi/);
    f.service.review(id, request.id, f.manager, { decision: 'REJECTED', note: 'Lịch đã cập nhật' });
    assert.equal(f.row(id).scheduled_start, '11:00');
    const later = f.service.create(id, f.customer, { type: 'RESCHEDULE', requestedDate: '2026-12-08', requestedStart: '13:00', note: 'move again' });
    f.setNow('2026-12-08T12:00:00+07:00');
    assert.throws(() => f.service.review(id, later.id, f.manager, { decision: 'ACCEPTED' }), /ít nhất 2 giờ/);
  } finally { f.close(); }
});

test('review transaction rolls back order, request, history and notifications if audit fails', () => {
  const f = fixture();
  try {
    const id = f.order();
    const request = f.service.create(id, f.customer, { type: 'CANCEL', note: 'cancel' });
    const beforeHistory = (f.db.prepare('SELECT COUNT(*) n FROM order_status_history').get() as any).n;
    const beforeNotifications = (f.db.prepare('SELECT COUNT(*) n FROM notifications').get() as any).n;
    f.raw.exec("CREATE TRIGGER fail_change_audit BEFORE INSERT ON audit_logs WHEN NEW.action = 'ORDER_CHANGE_REQUEST_ACCEPTED' BEGIN SELECT RAISE(ABORT, 'test audit failure'); END");
    assert.throws(() => f.service.review(id, request.id, f.manager, { decision: 'ACCEPTED' }), /test audit failure/);
    assert.equal(f.row(id).status, 'CONFIRMED');
    assert.equal(f.row(id).final_amount, 100000);
    assert.equal(f.service.list(id, f.customer).requests[0].status, 'PENDING');
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM order_status_history').get() as any).n, beforeHistory);
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM notifications').get() as any).n, beforeNotifications);
  } finally { f.close(); }
});

test('superseding pending request nests safely inside legacy mutation transaction', () => {
  const f = fixture();
  try {
    const id = f.order();
    f.service.create(id, f.customer, { type: 'CANCEL', note: 'cancel' });
    f.db.transaction(() => {
      f.db.prepare("UPDATE orders SET status = 'IN_PROGRESS', started_at = '2026-12-07T03:00:00Z' WHERE id = ?").run(id);
      assert.equal(f.service.supersede(id, f.technician.id, 'Đơn đã bắt đầu theo xác nhận trực tiếp'), 1);
    }).immediate();
    assert.equal(f.service.list(id, f.customer).requests[0].status, 'REJECTED');
    assert.equal(f.service.supersede(id, f.manager.id, 'no-op'), 0);
    assert.deepEqual(f.raw.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { f.close(); }
});

test('an outer legacy transaction failure rolls back nested request invalidation and notifications', () => {
  const f = fixture();
  try {
    const id = f.order();
    f.service.create(id, f.customer, { type: 'CANCEL', note: 'cancel' });
    const before = (f.db.prepare('SELECT COUNT(*) n FROM notifications').get() as any).n;
    assert.throws(() => f.db.transaction(() => {
      f.service.supersede(id, f.technician.id, 'Đang bắt đầu');
      f.db.prepare("UPDATE orders SET status = 'IN_PROGRESS' WHERE id = ?").run(id);
      throw new Error('legacy mutation failed');
    }).immediate(), /legacy mutation failed/);
    assert.equal(f.row(id).status, 'CONFIRMED');
    assert.equal(f.service.list(id, f.customer).requests[0].status, 'PENDING');
    assert.equal((f.db.prepare('SELECT COUNT(*) n FROM notifications').get() as any).n, before);
  } finally { f.close(); }
});
