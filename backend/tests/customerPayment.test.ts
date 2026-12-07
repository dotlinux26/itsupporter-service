import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canCustomerViewPaymentQr } from '../src/utils/customerPayment.js';

const ready = { status: 'COMPLETED_UNPAID', payment_status: 'UNPAID', completion_result: 'SUCCESS',
  completed_at: '2026-12-07T05:00:00.000Z', final_amount: 100000 };

test('customer QR is locked before completion, even if a stale record contains a QR or completed timestamp', () => {
  for (const status of ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'CANCELLED']) {
    assert.equal(canCustomerViewPaymentQr({ ...ready, status }), false, status);
  }
  assert.equal(canCustomerViewPaymentQr({ ...ready, completed_at: null }), false);
  assert.equal(canCustomerViewPaymentQr({ ...ready, completion_result: 'CANCELLED' }), false);
});

test('only an unpaid positive amount on finished service can unlock payment instructions', () => {
  assert.equal(canCustomerViewPaymentQr(ready), true);
  assert.equal(canCustomerViewPaymentQr({ ...ready, status: 'COMPLETED' }), true);
  for (const final_amount of [0, -1, NaN, Infinity, 1.5]) {
    assert.equal(canCustomerViewPaymentQr({ ...ready, final_amount }), false);
  }
  assert.equal(canCustomerViewPaymentQr({ ...ready, payment_status: 'PAID' }), false);
  assert.deepEqual(ready.payment_status, 'UNPAID');
});
