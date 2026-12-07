import assert from 'node:assert/strict';
import { after, mock, test } from 'node:test';
import { createMemoryDatabase } from './helpers/sqlite.js';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const memory = createMemoryDatabase();
const { db } = memory;
after(() => memory.close());
// Replace only infrastructure: exercise real controllers, request SQL and financial ledger.
// No HTTP listener, production SQLite file, Telegram delivery or bank service is used.
mock.module(new URL('../src/config/database.ts', import.meta.url).href, { namedExports: {
  getDb: () => db, closeDb: () => {}, withTransaction: (fn: () => unknown) => db.transaction(fn)(),
} });
const noop = async () => {};
mock.module(new URL('../src/services/telegramService.ts', import.meta.url).href, { namedExports: {
  notifyNewOrder: noop, notifyOrderClaimed: noop, notifyOrderAssigned: noop, notifyOrderCancelled: noop,
  notifyOrderCompleted: noop, notifyAccountRecoveryRequest: noop, testTelegramConnection: noop,
  detectTelegramChatId: noop, sendTelegramMessage: noop, escapeHtml: (value: string) => value,
} });
let qrMode = 'dynamic';
let qrCalls = 0;
mock.module(new URL('../src/services/paymentQrService.ts', import.meta.url).href, { namedExports: {
  getOrderPaymentQr: async (code: string) => {
    qrCalls++;
    if (qrMode === 'error') throw new Error('Test QR unavailable');
    if (qrMode === 'paid-during-generation') db.prepare("UPDATE orders SET payment_status = 'PAID' WHERE code = ?").run(code);
    if (qrMode === 'amount-changed-during-generation') db.prepare('UPDATE orders SET final_amount = 75000 WHERE code = ?').run(code);
    return { dataUrl: qrMode === 'dynamic' ? 'data:image/png;base64,TEST' : null, transferContent: code };
  },
  generatePaymentQrDataUrl: noop, normalizePaymentQrConfig: (value: unknown) => value,
} });
const controller = await import('../src/controllers/orderController.js');
const changes = await import('../src/services/orderChangeService.js');
const managerRouter = (await import('../src/routes/manager.routes.js')).default;
const adminRouter = (await import('../src/routes/admin.routes.js')).default;

const user = (role: string) => {
  const id = Number(db.prepare('INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)')
    .run(`${crypto.randomUUID()}@example.test`, role, 'unused-test-hash', role, '0900000000').lastInsertRowid);
  return { id, role, name: role, email: `${role}@example.test` };
};
const customer = user('GUEST'), technician = user('TECHNICIAN'), manager = user('MANAGER');
const packageId = Number(db.prepare("INSERT INTO service_packages (name, price, features) VALUES ('Test service', 100000, '[]')").run().lastInsertRowid);
db.prepare("INSERT INTO qr_configs (path, uploaded_by, is_active) VALUES ('/uploads/fallback-test.png', ?, 1)").run(manager.id);
function order(status = 'CONFIRMED', payment = 'UNPAID', amount = 100000, completed = false, result: string | null = null) {
  return Number(db.prepare(`INSERT INTO orders (code, customer_id, technician_id, package_id, scheduled_date, scheduled_start,
    scheduled_end, location, price, final_amount, status, payment_status, payment_qr_path, completed_at, completion_result)
    VALUES (?, ?, ?, ?, '2099-12-07', '10:00', '11:00', 'test workshop', 100000, ?, ?, ?, '/uploads/stored-test.png', ?, ?)`)
    .run(`TEST-${crypto.randomUUID()}`, customer.id, technician.id, packageId, amount, status, payment,
      completed ? '2026-12-07 05:00:00' : null, result).lastInsertRowid);
}
const row = (id: number): any => db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
const ledgerCount = (id: number) => Number(db.prepare('SELECT COUNT(*) AS n FROM financial_transactions WHERE order_id = ?').get(id)!.n);
async function invoke(handler: any, orderId: number, actor = customer, body: unknown = {}) {
  let payload: any;
  let error: any;
  const headers: Record<string, string> = {};
  const response = { setHeader(name: string, value: string) { headers[name] = value; }, json(value: unknown) { payload = value; },
    status() { return this; } };
  await handler({ params: { id: String(orderId) }, user: actor, body, headers: {}, ip: '127.0.0.1' }, response, (value: unknown) => { error = value; });
  if (error) throw error;
  return { data: payload?.data, headers };
}

test('customer API cannot leak dynamic, stored or fallback QR before completion, after payment, on free/cancelled orders', async () => {
  for (const id of [order('PENDING'), order('CONFIRMED'), order('IN_PROGRESS'), order('CANCELLED'),
    order('COMPLETED', 'PAID', 100000, true, 'SUCCESS'), order('COMPLETED_UNPAID', 'UNPAID', 0, true, 'SUCCESS'),
    order('COMPLETED', 'UNPAID', 100000, true, 'CANCELLED')]) {
    const callsBefore = qrCalls;
    const { data, headers } = await invoke(controller.getOrderDetailHandler, id);
    assert.equal(data.customer_payment_qr_available, false);
    assert.equal(data.payment_qr_data_url, null);
    assert.equal(data.payment_qr_path, null);
    assert.equal(data.payment_fallback_qr_path, null);
    assert.equal(data.payment_transfer_content, null);
    assert.equal(qrCalls, callsBefore);
    assert.match(headers['Cache-Control'], /no-store/);
  }
});

test('ready customer keeps dynamic and fallback options, even if the dynamic generator fails; staff QR flow is preserved', async () => {
  const id = order('COMPLETED_UNPAID', 'UNPAID', 100000, true, 'SUCCESS');
  for (const mode of ['dynamic', 'none', 'error']) {
    qrMode = mode;
    const { data } = await invoke(controller.getOrderDetailHandler, id);
    assert.equal(data.customer_payment_qr_available, true);
    assert.equal(Boolean(data.payment_qr_data_url), mode === 'dynamic');
    assert.equal(data.payment_fallback_qr_path, '/uploads/fallback-test.png');
    assert.equal(data.payment_status, 'UNPAID');
    assert.equal(ledgerCount(id), 0);
  }
  qrMode = 'dynamic';
  assert.ok((await invoke(controller.getOrderDetailHandler, order('IN_PROGRESS'), technician)).data.payment_qr_data_url);
});

test('customer cannot bypass order-scoped QR policy through the global active QR endpoint', async () => {
  const route = (adminRouter as any).stack.find((layer: any) => layer.route?.path === '/qr/active').route;
  const handler = route.stack.at(-1).handle;
  await assert.rejects(invoke(handler, 0, customer), (error: any) => error.statusCode === 403);
  assert.equal((await invoke(handler, 0, technician)).data.path, '/uploads/fallback-test.png');
});

test('a payment or amount update while QR generation is in flight cannot return the stale QR', async () => {
  for (const mode of ['paid-during-generation', 'amount-changed-during-generation']) {
    qrMode = mode;
    const id = order('COMPLETED_UNPAID', 'UNPAID', 100000, true, 'SUCCESS');
    const { data } = await invoke(controller.getOrderDetailHandler, id);
    assert.equal(data.payment_qr_data_url, null);
    if (mode === 'paid-during-generation') {
      assert.equal(data.customer_payment_qr_available, false);
      assert.equal(data.payment_fallback_qr_path, null);
      assert.equal(data.payment_qr_path, null);
    } else assert.equal(data.final_amount, 75000);
  }
  qrMode = 'dynamic';
});

test('claim preserves pending customer request, start closes it atomically, and an accepted cancellation cannot be started', async () => {
  const id = order('PENDING');
  const request = changes.createOrderChangeRequest(id, customer, { type: 'CANCEL', note: 'Test cancellation' });
  await invoke(controller.technicianConfirmHandler, id, technician);
  assert.equal(changes.listOrderChangeRequests(id, customer).requests[0].status, 'PENDING');
  await invoke(controller.technicianStartHandler, id, technician);
  assert.equal(row(id).status, 'IN_PROGRESS');
  assert.equal(row(id).payment_status, 'UNPAID');
  assert.equal(changes.listOrderChangeRequests(id, customer).requests[0].status, 'REJECTED');
  assert.throws(() => changes.reviewOrderChangeRequest(id, request.id, technician, { decision: 'ACCEPTED' }));
  const cancelledId = order();
  const cancellation = changes.createOrderChangeRequest(cancelledId, customer, { type: 'CANCEL', note: 'Test cancellation' });
  changes.reviewOrderChangeRequest(cancelledId, cancellation.id, technician, { decision: 'ACCEPTED' });
  await assert.rejects(invoke(controller.technicianStartHandler, cancelledId, technician));
  assert.equal(row(cancelledId).final_amount, 0);
  assert.equal(ledgerCount(cancelledId), 0);
});

test('existing manager cancellation also closes pending requests without creating a payment', async () => {
  const id = order();
  changes.createOrderChangeRequest(id, customer, { type: 'CANCEL', note: 'Test cancellation' });
  const handler = (managerRouter as any).stack.find((layer: any) => layer.route?.path === '/orders/:id/status').route.stack.at(-1).handle;
  await invoke(handler, id, manager, { status: 'CANCELLED', confirm_text: 'tôi xác nhận' });
  assert.equal(row(id).status, 'CANCELLED');
  assert.equal(row(id).payment_status, 'UNPAID');
  assert.equal(changes.listOrderChangeRequests(id, customer).requests[0].status, 'REJECTED');
  assert.equal(ledgerCount(id), 0);
});

test('customer input cannot assign ownership, approve itself, change a fee or mark a payment', () => {
  const id = order();
  const note = "'; DROP TABLE orders; -- <img src=x onerror=alert(1)>";
  const request = changes.createOrderChangeRequest(id, customer, JSON.parse(JSON.stringify({
    type: 'CANCEL', note, customer_id: manager.id, order_id: id + 1, status: 'ACCEPTED', reviewed_by: customer.id,
    cancellation_fee_percent: 15, cancellation_fee_amount: 15000, payment_status: 'PAID', final_amount: 1,
  })));
  assert.equal(request.customer_id, customer.id);
  assert.equal(request.order_id, id);
  assert.equal(request.status, 'PENDING');
  assert.equal(request.reviewed_by, null);
  assert.equal(request.cancellation_fee_percent, 0);
  assert.equal(request.cancellation_fee_amount, 0);
  assert.equal(request.customer_note, note);
  assert.equal(row(id).status, 'CONFIRMED');
  assert.equal(row(id).final_amount, 100000);
  assert.equal(row(id).payment_status, 'UNPAID');
  assert.equal(ledgerCount(id), 0);
  assert.throws(() => changes.reviewOrderChangeRequest(id, request.id, customer, { decision: 'ACCEPTED' }),
    (error: any) => error.statusCode === 403);
});

test('normal completion, unpaid confirmation and final settlement still require real staff actions', async () => {
  const id = order();
  await invoke(controller.technicianStartHandler, id, technician);
  await invoke(controller.technicianCompleteHandler, id, technician, { completion_result: 'SUCCESS', payment_status: 'UNPAID',
    unpaid_reason: 'Customer will pay after inspection', note: 'Service finished, waiting for payment' });
  assert.equal(row(id).status, 'COMPLETED_UNPAID');
  assert.equal(ledgerCount(id), 0);
  assert.equal((await invoke(controller.getOrderDetailHandler, id)).data.customer_payment_qr_available, true);
  assert.equal(row(id).payment_status, 'UNPAID');
  await invoke(controller.technicianPaymentHandler, id, technician, { payment_status: 'PAID', note: 'Receipt verified in bank account' });
  assert.equal(row(id).payment_status, 'PAID');
  assert.equal((await invoke(controller.getOrderDetailHandler, id)).data.customer_payment_qr_available, false);
  await invoke(controller.technicianCompleteHandler, id, technician, { completion_result: 'SUCCESS', payment_status: 'PAID', note: 'Final receipt verified' });
  assert.equal(row(id).status, 'COMPLETED');
  assert.equal(Number(db.prepare("SELECT COUNT(*) AS n FROM financial_transactions WHERE order_id = ? AND type = 'ORDER_REVENUE'").get(id)!.n), 1);
});

test('account deletion erases new request notes while retaining the non-personal order audit trail', async () => {
  const { hashPassword } = await import('../src/utils/password.js');
  const { deleteOwnAccount } = await import('../src/services/accountDeletionService.js');
  const owner = user('GUEST');
  const password = 'Test-privacy-only-password!';
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(password), owner.id);
  const id = order();
  db.prepare('UPDATE orders SET customer_id = ? WHERE id = ?').run(owner.id, id);
  const request = changes.createOrderChangeRequest(id, owner, { type: 'CANCEL', note: 'Private contact details to erase' });
  changes.reviewOrderChangeRequest(id, request.id, technician, { decision: 'ACCEPTED', note: 'Private staff response to erase' });
  await deleteOwnAccount(owner.id, { locale: 'vi', confirmation: 'tôi đồng ý', currentPassword: password });
  const historical = db.prepare('SELECT * FROM order_change_requests WHERE id = ?').get(request.id)!;
  assert.equal(historical.customer_note, null);
  assert.equal(historical.review_note, null);
  assert.equal(historical.status, 'ACCEPTED');
  assert.equal(row(id).status, 'CANCELLED');
  assert.equal(ledgerCount(id), 0);
});
