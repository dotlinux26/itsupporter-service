import { z } from 'zod';

// Password fields use the same UTF-16 length as existing passwords and HTML maxlength.
// Zod 4.6 string min/max count Unicode code points, which would change these limits.
export function passwordSchema(minimum = 1, minimumMessage?: string) {
  return z.string()
    .refine((value) => value.length >= minimum, {
      message: minimumMessage || `String must contain at least ${minimum} character(s)`,
    })
    .refine((value) => value.length <= 128, { message: 'String must contain at most 128 character(s)' });
}

export const registerSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ.').max(255),
  password: passwordSchema(8, 'Mật khẩu phải có ít nhất 8 ký tự.'),
  name: z.string().trim().min(1, 'Vui lòng nhập họ tên.').max(100),
  phone: z.string().trim().max(20).optional(),
  termsAccepted: z.boolean().refine((accepted) => accepted, 'Vui lòng đồng ý với Điều khoản dịch vụ.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ.').max(255),
  password: passwordSchema(1, 'Vui lòng nhập mật khẩu.'),
});

export const changePasswordSchema = z.object({
  currentPassword: passwordSchema(),
  newPassword: passwordSchema(8, 'Mật khẩu mới phải có ít nhất 8 ký tự.'),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  contactInfo: z.string().trim().max(300).nullable().optional(),
  avatarUrl: z.string().max(500).nullable().optional(),
});

export const RESERVED_ALIASES = new Set([
  'admin', 'api', 'login', 'register', 'dashboard', 'settings',
  'manager', 'technician', 'orders', 'booking', 'services', 'about',
  'terms', 'public-orders', 'my-vouchers', 'profile', 'u', 'ktv',
  'root', 'auth', 'help', 'support', 'home'
]);

export const technicianProfileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  contactInfo: z.string().trim().max(300).nullable().optional(),
  avatarUrl: z.string().max(500).nullable().optional(),
  bio: z.string().trim().max(300).nullable().optional(),
  publicProfile: z.string().trim().max(5000).nullable().optional(),
  alias: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Alias phải có ít nhất 3 ký tự.')
    .max(30, 'Alias tối đa 30 ký tự.')
    .regex(/^[a-z0-9-]+$/, 'Alias chỉ được chứa chữ thường không dấu, số và dấu gạch ngang (-).')
    .refine((val) => !RESERVED_ALIASES.has(val), {
      message: 'Alias này trùng với từ khóa hệ thống. Vui lòng chọn alias khác.',
    })
    .nullable()
    .optional(),
  bankInfo: z.string().trim().max(300).nullable().optional(),
  bankQrPath: z.string().max(500).nullable().optional(),
});
