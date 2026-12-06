export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'GUEST' | 'TECHNICIAN' | 'MANAGER' | 'ADMIN';
  status: 'ACTIVE' | 'DISABLED';
  avatar_url: string | null;
  contact_info: string | null;
  bio?: string | null;
  public_profile?: string | null;
  alias?: string | null;
  bank_info?: string | null;
  bank_qr_path?: string | null;
  is_recovery_enabled?: boolean | number;
  is_2fa_enabled?: boolean | number;
  created_at: string;
  updated_at: string;
}

export interface AccountRecoveryRequest {
  id: number;
  user_id: number | null;
  username_or_email: string;
  full_name: string;
  contact_phone: string;
  contact_email: string | null;
  reason: string;
  evidence_url: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  admin_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  resolved_by: number | null;
}


export interface ServicePackage {
  id: number;
  name: string;
  name_en?: string;
  description: string | null;
  description_en?: string | null;
  price: number;
  image: string | null;
  duration_minutes: number;
  features: string;
  features_en?: string;
  display_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'COMPLETED_UNPAID' | 'CANCELLED';
export type CompletionResult = 'SUCCESS' | 'FAILED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PAID';

export interface Order {
  id: number;
  code: string;
  customer_id: number;
  technician_id: number | null;
  package_id: number;
  scheduled_date: string;
  scheduled_start: string;
  scheduled_end: string;
  location: string;
  note: string | null;
  price: number;
  penalty: number;
  discount: number;
  extend_fee: number;
  final_amount: number;
  status: OrderStatus;
  completion_result: CompletionResult | null;
  payment_status: PaymentStatus;
  unpaid_reason: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderRow extends Order {
  customer_name?: string;
  customer_phone?: string | null;
  customer_email?: string;
  customer_avatar_url?: string | null;
  customer_contact_info?: string | null;
  package_name?: string;
  package_name_en?: string;
  package_price?: number;
  package_description?: string | null;
  package_description_en?: string | null;
  package_features?: string | null;
  package_features_en?: string | null;
  technician_name?: string | null;
  technician_phone?: string | null;
  technician_email?: string | null;
  technician_avatar?: string | null;
  technician_avatar_url?: string | null;
  technician_bio?: string | null;
  actor_name?: string | null;
  has_unread?: number;
  last_message_at?: string | null;
}

export interface OrderTimelineItem {
  from_status: string | null;
  to_status: string;
  actor_id: number | null;
  actor_name: string | null;
  note: string | null;
  created_at: string;
}

export interface OrderMessage {
  id: number;
  order_id: number;
  sender_id: number;
  message: string;
  read_at: string | null;
  created_at: string;
  sender_name?: string;
}

export interface NotificationRecord {
  id: number;
  user_id: number;
  order_id: number | null;
  type: string;
  title: string;
  content: string | null;
  is_read: number;
  read_at: string | null;
  created_at: string;
}

export interface Review {
  id: number;
  order_id: number;
  customer_id: number;
  technician_id: number | null;
  rating: number;
  content: string;
  created_at: string;
  order_code?: string;
  package_name?: string;
  technician_name?: string | null;
  customer_name?: string;
}

export interface FinancialTransaction {
  id: number;
  transaction_code: string;
  order_id: number | null;
  technician_id: number | null;
  type: string;
  amount: number;
  direction: 'IN' | 'OUT';
  created_at: string;
  created_by: number | null;
  reference: string | null;
}

export interface SystemSettings {
  authBackgroundImage?: string;
  latePenaltyMinutes: number;
  latePenaltyPercent: number;
  freeServiceAfterMinutes: number;
  workingStart: string;
  workingEnd: string;
  slotDurationMinutes: number;
  timezone: string;
  technicianSharePercent: number;
  teamSharePercent: number;
  aboutMarkdown?: string;
  termsMarkdown?: string;
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface DaySlots {
  date: string;
  dayName: string;
  dayNumber: number;
  slots: Array<{
    start: string;
    end: string;
    available: boolean;
    bookable?: boolean;
    is_too_soon?: boolean;
    reason?: 'TOO_SOON_4H' | 'NO_TECHNICIAN' | null;
    diff_hours?: number;
    technicians: Array<{
      id: number;
      name: string;
      avatar_url: string | null;
    }>;
  }>;
}

export interface TechnicianBrief {
  id: number;
  name: string;
  avatar_url: string | null;
  rating?: number;
  rating_count?: number;
  completed_orders_count?: number;
  email?: string;
  phone?: string;
  bio?: string | null;
  public_profile?: string | null;
  alias?: string | null;
  generation_tag_name?: string | null;
  display_name_style?: string | null;
  display_name_color?: string | null;
  display_name_animation?: 'none' | 'pulse' | 'glow';
  display_name_font_family?: 'default' | 'sans' | 'serif' | 'mono';
  display_name_outline_color?: string;
  display_name_outline_width?: number;
  display_name_brightness?: number;
  display_name_soft_shadow?: number;
  display_name_typing?: number;
  display_name_glow_blur?: number;
}

export interface Settlement {
  id: number;
  code?: string;
  settlement_code?: string;
  technician_id: number;
  manager_id: number;
  amount: number;
  notes: string | null;
  created_at: string;
  technician_name: string;
  manager_name?: string;
  payout_status?: 'PENDING' | 'TRANSFERRED';
  transferred_at?: string | null;
  transferred_by?: number | null;
  transferred_by_name?: string | null;
}

export interface AuditLogItem {
  id: number;
  actor_id: number | null;
  actor_email: string | null;
  actor_name?: string | null;
  actor_avatar?: string | null;
  actor_role?: string | null;
  action: string;
  target_type: string;
  target_id: number | null;
  ip_address: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
}

export interface RevenueSummary {
  from: string;
  to: string;
  total: number;
}

export interface ApiError {
  code: string;
  message: string;
  statusCode: number;
  details?: unknown;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
}

export interface OrderTimelineItem {
  id: number;
  order_id: number;
  from_status: string | null;
  to_status: string;
  reason: string | null;
  changed_by: number | null;
  changed_by_name?: string | null;
  created_at: string;
}
