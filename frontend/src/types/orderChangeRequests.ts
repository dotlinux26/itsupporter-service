export type OrderChangeType = 'RESCHEDULE' | 'CANCEL';
export type OrderChangeStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type OrderChangeDecision = Exclude<OrderChangeStatus, 'PENDING'>;

export interface OrderChangeRequest {
  id: number;
  order_id: number;
  customer_id: number;
  type: OrderChangeType;
  status: OrderChangeStatus;
  original_scheduled_date: string;
  original_scheduled_start: string;
  original_scheduled_end: string;
  original_technician_id: number | null;
  original_status: string;
  requested_date: string | null;
  requested_start: string | null;
  requested_end: string | null;
  customer_note: string | null;
  review_note: string | null;
  cancellation_fee_percent: number;
  cancellation_fee_amount: number;
  is_near_time: number;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: number | null;
}

export interface OrderChangeRequestsData {
  requests: OrderChangeRequest[];
  can_request: boolean;
  can_reschedule: boolean;
  can_cancel: boolean;
  can_review: boolean;
  policy: { reschedule_notice_hours: number; cancellation_fee_percent: number };
}

export interface OrderChangeSlot {
  start: string;
  end: string;
  available: boolean;
}

export interface CreateOrderChangeRequest {
  type: OrderChangeType;
  requestedDate?: string;
  requestedStart?: string;
  note: string;
}

export interface ReviewOrderChangeRequest {
  decision: OrderChangeDecision;
  note?: string;
}
