interface CustomerPaymentOrder {
  status: string;
  payment_status: string;
  completion_result?: string | null;
  completed_at?: string | null;
  final_amount: number;
}

/** A QR is payment instructions, never proof of payment. Staff still confirms collection. */
export function canCustomerViewPaymentQr(order: CustomerPaymentOrder): boolean {
  return ['COMPLETED_UNPAID', 'COMPLETED'].includes(order.status) && Boolean(order.completed_at) &&
    order.completion_result !== 'CANCELLED' && order.payment_status === 'UNPAID' &&
    Number.isSafeInteger(Number(order.final_amount)) && Number(order.final_amount) > 0;
}
