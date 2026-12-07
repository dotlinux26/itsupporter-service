import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { VietQrParseResult } from '@dotlinux26/minqr';
import type { ApiError } from '../types';
import type { CreateOrderChangeRequest, OrderChangeRequest, OrderChangeRequestsData, OrderChangeSlot, ReviewOrderChangeRequest } from '../types/orderChangeRequests';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

let refreshPromise: Promise<void> | null = null;

function refreshSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true })
      .then(() => undefined)
      .catch((refreshError: unknown) => {
        if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
          window.dispatchEvent(new Event('auth:session-expired'));
        }
        throw refreshError;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const requestUrl = originalRequest?.url || '';
    const publicAuthEndpoints = [
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/forgot-password/totp',
    ];
    const isPublicAuthEndpoint = publicAuthEndpoints.some(
      (endpoint) => requestUrl === endpoint || requestUrl.startsWith(`${endpoint}/`)
    );

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isPublicAuthEndpoint
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      await refreshSession();
      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export const authApi = {
  login: (email: string, password: string, rememberMe?: boolean) =>
    api.post('/auth/login', { email, password, rememberMe }),
  register: (name: string, email: string, password: string, phone: string | undefined, termsAccepted: boolean) =>
    api.post('/auth/register', { name, email, password, phone, termsAccepted }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  refresh: () => api.post('/auth/refresh'),
  updateProfile: (data: {
    name?: string;
    phone?: string | null;
    contactInfo?: string | null;
    avatarUrl?: string | null;
    bio?: string | null;
    publicProfile?: string | null;
    alias?: string | null;
    bankInfo?: string | null;
    bankQrPath?: string | null;
  }) => api.patch('/auth/profile', data),
  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return api.post('/auth/upload-avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadBankQr: (file: File) => {
    const formData = new FormData();
    formData.append('qr', file);
    return api.post('/auth/upload-bank-qr', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),
  deleteAccount: (data: { locale: 'vi' | 'en'; confirmation: string; currentPassword: string; twoFactorCode?: string }) =>
    api.delete('/auth/account', { data }),
  login2FA: (tempToken: string, code: string, rememberMe?: boolean) =>
    api.post('/auth/login/2fa', { tempToken, code, rememberMe }),
  setupRecovery: () => api.get('/auth/recovery/setup'),
  confirmRecovery: (token: string, secret: string, backupCodes: string[]) =>
    api.post('/auth/recovery/confirm', { token, secret, backupCodes }),
  setup2FA: () => api.get('/auth/2fa/setup'),
  confirm2FA: (token: string, secret: string, backupCodes: string[]) =>
    api.post('/auth/2fa/confirm', { token, secret, backupCodes }),
  disable2FA: (tokenOrPassword: string) =>
    api.post('/auth/2fa/disable', { tokenOrPassword }),
  forgotPasswordTotp: (identifier: string, code: string, newPassword: string, turnstileToken?: string) =>
    api.post('/auth/forgot-password/totp', {
      identifier,
      code,
      newPassword,
      turnstileToken,
      'cf-turnstile-response': turnstileToken,
    }),
};


export const orderApi = {
  create: (data: {
    packageId: number;
    scheduledDate: string;
    scheduledStart: string;
    requestedTechnicianId?: number | null;
    location: string;
    note?: string | null;
    'cf-turnstile-response'?: string;
    turnstileToken?: string;
  }) => api.post('/orders', data),
  createInvitation: (data: {
    packageId: number;
    scheduledDate: string;
    scheduledStart: string;
    location: string;
    note: string;
  }) => api.post('/orders/invitations', data),
  listInvitations: () => api.get('/orders/invitations'),
  revokeInvitation: (id: number) => api.post(`/orders/invitations/${id}/revoke`),
  rotateInvitation: (id: number) => api.post(`/orders/invitations/${id}/rotate`),
  getInvitation: (token: string) => api.post('/orders/invitations/resolve', { token }),
  acceptInvitation: (token: string, turnstileToken: string) =>
    api.post('/orders/invitations/accept', {
      token,
      turnstileToken,
      'cf-turnstile-response': turnstileToken,
    }),
  listMy: (params?: { limit?: number; offset?: number }) =>
    api.get('/orders', { params }),
  get: (id: number) => api.get(`/orders/${id}`),
  changeRequests: (id: number) => api.get<{ data: OrderChangeRequestsData }>(`/orders/${id}/change-requests`),
  changeSlots: (id: number, date: string) => api.get<{ data: { date: string; slots: OrderChangeSlot[] } }>(`/orders/${id}/change-slots`, { params: { date } }),
  createChangeRequest: (id: number, data: CreateOrderChangeRequest) => api.post<{ data: OrderChangeRequest }>(`/orders/${id}/change-requests`, data),
  reviewChangeRequest: (id: number, requestId: number, data: ReviewOrderChangeRequest) => api.post<{ data: OrderChangeRequest }>(`/orders/${id}/change-requests/${requestId}/review`, data),
  confirm: (id: number) => api.post(`/orders/${id}/confirm`),
  start: (id: number) => api.post(`/orders/${id}/start`),
  complete: (id: number, data: {
    completion_result: 'SUCCESS' | 'FAILED' | 'CANCELLED';
    payment_status?: 'PAID' | 'UNPAID';
    unpaid_reason?: string | null;
    note?: string | null;
  }) => api.post(`/orders/${id}/complete`, data),
  timeline: (id: number) => api.get(`/orders/${id}/timeline`),
  getMessages: (id: number) => api.get(`/orders/${id}/messages`),
  sendMessage: (id: number, message: string) => api.post(`/orders/${id}/messages`, { message }),
  markRead: (id: number) => api.patch(`/orders/${id}/messages/read`),
  getUnreadCount: (id: number) => api.get(`/orders/${id}/messages/unread`),
};

export const chatApi = {
  list: (orderId: number) => api.get(`/orders/${orderId}/messages`),
  send: (orderId: number, message: string) => api.post(`/orders/${orderId}/messages`, { message }),
  sendVoucher: (orderId: number, voucherId: number, note?: string) =>
    api.post(`/orders/${orderId}/messages/voucher`, { voucherId, note }),
  markRead: (orderId: number) => api.patch(`/orders/${orderId}/messages/read`),
  unreadCount: (orderId: number) => api.get(`/orders/${orderId}/messages/unread`),
};

export const notificationApi = {
  list: (params?: { unreadOnly?: boolean; limit?: number; offset?: number }) =>
    api.get('/notifications', { params }),
  unreadCount: () => api.get('/notifications/unread'),
  markRead: (id: number) => api.patch(`/notifications/${id}/read`),
};

export const reviewApi = {
  create: (data: { orderId: number; rating: number; content: string }) =>
    api.post('/reviews', data),
  listMy: () => api.get('/reviews'),
  getByTechnician: (technicianId: number) => api.get(`/reviews/technician/${technicianId}`),
  getByOrder: (orderId: number) => api.get(`/orders/${orderId}/review`),
};

export const technicianApi = {
  community: () => api.get('/technician/community'),
  updateNameStyle: (style: string, options?: {
    color?: string | null;
    animation?: string;
    font_family?: string;
    outline_color?: string;
    outline_width?: number;
    brightness?: number;
    soft_shadow?: boolean;
    typing?: boolean;
    glow_blur?: number;
  }) =>
    api.patch('/technician/community/name-style', { style, ...options }),
  createPost: (data: FormData) => api.post('/technician/community/posts', data, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  updatePost: (id: number, data: FormData) => api.patch(`/technician/community/posts/${id}`, data, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  deletePost: (id: number) => api.delete(`/technician/community/posts/${id}`),
  schedule: (date: string) => api.get('/technician/schedule', { params: { date } }),
  finance: () => api.get('/technician/finance'),
  getShifts: () => api.get('/technician/shifts'),
  updateShifts: (shifts: Array<{ day_of_week: number; start_time: string; end_time: string; is_active: boolean | number }>) =>
    api.put('/technician/shifts', { shifts }),
  orders: (params?: { status?: string }) => api.get('/technician/orders', { params }),
  orderDetail: (id: number) => api.get(`/technician/orders/${id}`),
  confirm: (id: number) => api.post(`/technician/orders/${id}/confirm`),
  start: (id: number) => api.post(`/technician/orders/${id}/start`),
  penalty: (id: number, data: { penalty_percent?: number; late_minutes?: number; reason?: string }) =>
    api.post(`/technician/orders/${id}/penalty`, data),
  extend: (id: number, data: { extend_fee: number; reason?: string }) =>
    api.post(`/technician/orders/${id}/extend`, data),
  saleProgram: (id: number, programId: number) =>
    api.post(`/technician/orders/${id}/sale-program`, { programId }),
  redeemVoucher: (id: number, code: string) =>
    api.post(`/technician/orders/${id}/redeem-voucher`, { code }),
  payment: (id: number, data: { payment_status: 'PAID' | 'UNPAID'; unpaid_reason?: string | null; payment_qr_path?: string | null; note?: string | null }) =>
    api.post(`/technician/orders/${id}/payment`, data),
  complete: (id: number, data: {
    completion_result: 'SUCCESS' | 'FAILED' | 'CANCELLED';
    payment_status?: 'PAID' | 'UNPAID';
    unpaid_reason?: string | null;
    note?: string | null;
  }) => api.post(`/technician/orders/${id}/complete`, data),
  timeline: (id: number) => api.get(`/technician/orders/${id}/timeline`),
};

export const managerApi = {
  orders: (params?: { status?: string; technician_id?: number; from?: string; to?: string }) =>
    api.get('/manager/orders', { params }),
  analytics: (params?: { days?: number }) =>
    api.get('/manager/analytics', { params }),
  orderAvailableTechnicians: (orderId: number) =>
    api.get(`/manager/orders/${orderId}/available-technicians`),
  assignTechnician: (orderId: number, technicianId: number, confirm_text?: string) =>
    api.post(`/manager/orders/${orderId}/assign`, { technician_id: technicianId, confirm_text }),
  updateOrderStatus: (orderId: number, status: string, notes?: string, confirm_text?: string) =>
    api.patch(`/manager/orders/${orderId}/status`, { status, notes, confirm_text }),
  updateOrderPayment: (orderId: number, note: string) =>
    api.patch(`/manager/orders/${orderId}/payment`, { payment_status: 'PAID', note }),
  technicians: () => api.get('/manager/technicians'),
  generationTags: () => api.get('/manager/generation-tags'),
  createGenerationTag: (name: string) => api.post('/manager/generation-tags', { name }),
  updateGenerationTag: (id: number, name: string) => api.patch(`/manager/generation-tags/${id}`, { name }),
  deleteGenerationTag: (id: number) => api.delete(`/manager/generation-tags/${id}`),
  updateTechnicianCommunity: (id: number, data: {
    generation_tag_id: number | null;
    extra_enabled: boolean;
    posts_enabled: boolean;
    post_effects_enabled: boolean;
    post_max_images: number;
    post_cooldown_minutes: number;
  }) => api.patch(`/manager/technicians/${id}/community`, data),
  technicianPosts: () => api.get('/manager/technician-posts'),
  setTechnicianPostVisibility: (id: number, is_hidden: boolean) =>
    api.patch(`/manager/technician-posts/${id}/visibility`, { is_hidden }),
  deleteTechnicianPost: (id: number) => api.delete(`/manager/technician-posts/${id}`),
  packages: () => api.get('/manager/packages'),
  uploadPackageImage: (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post('/manager/packages/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  createPackage: (data: {
    name: string;
    name_en?: string;
    description?: string;
    description_en?: string;
    price: number;
    duration_minutes?: number;
    features?: string;
    features_en?: string;
    image?: string | null;
    is_active?: boolean | number;
  }) => api.post('/manager/packages', data),
  updatePackage: (id: number, data: Partial<{
    name: string;
    name_en: string;
    description: string;
    description_en: string;
    price: number;
    duration_minutes: number;
    features: string;
    features_en: string;
    image: string | null;
    is_active: boolean | number;
  }>) => api.patch(`/manager/packages/${id}`, data),
  deletePackage: (id: number) => api.delete(`/manager/packages/${id}`),
  settlements: (params?: { limit?: number; offset?: number }) => api.get('/manager/settlements', { params }),
  createSettlement: (technicianId: number, notes?: string) =>
    api.post('/manager/settlements', { technician_id: technicianId, notes }),
  updateSettlementPayoutStatus: (id: number, payout_status: 'PENDING' | 'TRANSFERRED') =>
    api.patch(`/manager/settlements/${id}/payout-status`, { payout_status }),
  auditLogs: (params?: { page?: number; limit?: number; action?: string; target_type?: string; search?: string }) =>
    api.get('/manager/audit-logs', { params }),
  reviews: () => api.get('/manager/reviews'),
  deleteReview: (id: number) => api.delete(`/manager/reviews/${id}`),
  settings: () => api.get('/manager/settings'),
  updateSettings: (data: any) => api.put('/manager/settings', data),
  testTelegram: (chatId?: string) => api.post('/manager/telegram/test', { chatId }),
  detectTelegramChatId: () => api.post('/manager/telegram/detect-chat-id'),
  exportReport: (params: { type: 'orders' | 'settlements' | 'financial'; format: 'xlsx' | 'csv'; from?: string; to?: string; status?: string; technician_id?: number }) =>
    api.get('/manager/export', { params, responseType: 'blob' }),
  finance: {
    listSettlements: (params?: { limit?: number; offset?: number }) => api.get('/finance/settlements', { params }),
    getRevenueSummary: (from: string, to: string) => api.get('/finance/revenue-summary', { params: { from, to } }),
  },
};

export const voucherApi = {
  validate: (code: string, orderId?: number) => api.post('/vouchers/validate', { code, orderId }),
  redeem: (code: string, orderId: number) => api.post('/vouchers/redeem', { code, orderId }),
  myVouchers: () => api.get('/vouchers/my'),
  technicianVouchers: () => api.get('/vouchers/technician'),
  programs: () => api.get('/vouchers/programs'),
  createProgram: (data: {
    code: string;
    name: string;
    name_en?: string;
    description?: string;
    description_en?: string;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    max_usage?: number;
    valid_from?: string;
    valid_to?: string;
  }) => api.post('/vouchers/programs', data),
  updateProgram: (id: number, data: Partial<{
    name: string;
    name_en: string;
    description: string;
    description_en: string;
    is_active: number;
    valid_to: string;
  }>) =>
    api.patch(`/vouchers/programs/${id}`, data),
  deleteProgram: (id: number) => api.delete(`/vouchers/programs/${id}`),
  generateCodes: (programId: number, count: number, customerId?: number) =>
    api.post(`/vouchers/programs/${programId}/generate`, { count, customerId }),
  programVouchers: (programId: number) => api.get(`/vouchers/programs/${programId}/vouchers`),
  voidVoucher: (id: number) => api.post(`/vouchers/${id}/void`),
};

export const adminApi = {
  users: (params?: { role?: string; status?: string; q?: string }) => api.get('/admin/users', { params }),
  updateUserStatus: (id: number, status: 'ACTIVE' | 'DISABLED') =>
    api.patch(`/admin/users/${id}/status`, { status }),
  updateUserRole: (id: number, role: 'GUEST' | 'TECHNICIAN' | 'MANAGER' | 'ADMIN') =>
    api.patch(`/admin/users/${id}/role`, { role }),
  resetPassword: (id: number, newPassword?: string) =>
    api.post(`/admin/users/${id}/reset-password`, { newPassword }),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
  stats: () => api.get('/admin/stats'),
  settings: () => api.get('/admin/settings'),
  updateSettings: (data: Record<string, string | number>) => api.patch('/admin/settings', data),
  testTelegram: (chatId?: string) => api.post('/admin/telegram/test', { chatId }),
  detectTelegramChatId: () => api.post('/admin/telegram/detect-chat-id'),
  resetUserTotp: (id: number, type: '2FA' | 'RECOVERY' | 'ALL') =>
    api.post(`/admin/users/${id}/reset-totp`, { type }),
  resetUser2FA: (id: number) => api.post(`/admin/users/${id}/reset-2fa`),
  resetUserRecovery: (id: number) => api.post(`/admin/users/${id}/reset-recovery`),
  recoveryRequests: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get('/admin/recovery-requests', { params }),
  approveRecoveryRequest: (id: number, adminNotes?: string) =>
    api.post(`/admin/recovery-requests/${id}/approve`, { adminNotes }),
  rejectRecoveryRequest: (id: number, adminNotes?: string) =>
    api.post(`/admin/recovery-requests/${id}/reject`, { adminNotes }),
  uploadMarkdownImage: (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post('/admin/uploads/markdown-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  qr: {
    upload: (file: File) => {
      const formData = new FormData();
      formData.append('qr', file);
      return api.post('/admin/qr', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    decode: (file: File) => {
      const formData = new FormData();
      formData.append('qr', file);
      return api.post<{ data: VietQrParseResult }>('/admin/qr/decode', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    get: () => api.get('/admin/qr'),
    getActive: () => api.get('/admin/qr/active'),
    delete: (id: number) => api.delete(`/admin/qr/${id}`),
    test: (data: {
      bankBin: string;
      accountNumber: string;
      accountName: string;
      amount: number;
      transferContent: string;
      turnstileToken?: string;
    }) => api.post('/admin/qr/test', data),
  },
};

export const publicApi = {
  info: () => api.get('/public/info'),
  packages: (params?: { limit?: number; offset?: number }) =>
    api.get('/public/packages', params ? { params } : undefined),
  slots: (date: string) => api.get('/public/slots', { params: { date } }),
  technicians: (date: string, start?: string) =>
    api.get('/public/technicians', { params: { date, ...(start ? { start } : {}) } }),
  technicianProfile: (aliasOrId: string) => api.get(`/public/technicians/profile/${aliasOrId}`),
  orders: (params?: { limit?: number; offset?: number }) => api.get('/public/orders', { params }),
  reviews: (params?: { limit?: number; offset?: number }) => api.get('/public/reviews', { params }),
  submitRecoveryRequest: (data: {
    usernameOrEmail: string;
    fullName: string;
    contactPhone: string;
    contactEmail?: string;
    reason: string;
    turnstileToken?: string;
    'cf-turnstile-response'?: string;
  }) => api.post('/public/recovery-requests', data),
  health: () => api.get('/health'),
  activeQr: () => api.get('/admin/qr/active'),
};

export default api;
