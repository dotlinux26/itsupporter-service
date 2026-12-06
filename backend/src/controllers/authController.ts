import type { Response } from 'express';
import config from '../config/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as authService from '../services/authService.js';
import { validate } from '../utils/validate.js';
import { changePasswordSchema, loginSchema, profileUpdateSchema, registerSchema, technicianProfileUpdateSchema } from '../validators/auth.js';
import {
  ACCESS_TOKEN_NAME,
  REFRESH_TOKEN_NAME,
  type AuthRequest,
} from '../middleware/auth.js';
import { writeAuditLog } from '../services/auditService.js';
import type { LocaleRequest } from '../middleware/locale.js';
import { updateUserProfile, findUserById, updateUserPassword, updateTechnicianProfile, findTechnicianByAlias } from '../repositories/userRepository.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { BadRequestError, NotFoundError, ConflictError } from '../utils/AppError.js';
import { publicFilePath } from '../utils/upload.js';
import { verifyTurnstile } from '../services/turnstileService.js';
import { deleteAccountSchema, deleteOwnAccount } from '../services/accountDeletionService.js';

const isProd = config.isProd;

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  rememberMe = false
): void {
  const common = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
  };

  res.cookie(ACCESS_TOKEN_NAME, accessToken, {
    ...common,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(REFRESH_TOKEN_NAME, refreshToken, {
    ...common,
    maxAge: rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_TOKEN_NAME, { path: '/' });
  res.clearCookie(REFRESH_TOKEN_NAME, { path: '/' });
}

export const deleteAccountController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const input = validate(deleteAccountSchema, req.body);
  await deleteOwnAccount(user.id, input);
  clearAuthCookies(res);
  ok(res, { deleted: true }, input.locale === 'en' ? 'Your account has been deleted.' : 'Tài khoản đã được xóa.');
});

export const registerController = asyncHandler(async (req, res) => {
  const body = validate(registerSchema, req.body);
  const result = await authService.register(body);
  const lang = (req as LocaleRequest).lang ?? 'vi';

  writeAuditLog({
    actorId: result.user.id,
    actorEmail: result.user.email,
    action: 'REGISTER',
    ip: req.ip,
    metadata: { lang, termsAccepted: body.termsAccepted, termsAcceptedAt: new Date().toISOString() },
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);
  ok(res, result.user, 'Đăng ký thành công.');
});

export const loginController = asyncHandler(async (req, res) => {
  const body = validate(loginSchema, req.body);
  const rememberMe = req.body.rememberMe === true || req.body.rememberMe === 'true';

  const result = await authService.login(body);

  if (result.require2FA) {
    ok(
      res,
      {
        require2FA: true,
        tempToken: result.tempToken,
        user: result.user,
      },
      'Vui lòng nhập mã xác thực 2 bước để tiếp tục.'
    );
    return;
  }

  writeAuditLog({
    actorId: result.user.id,
    actorEmail: result.user.email,
    action: 'LOGIN',
    ip: req.ip,
  });

  setAuthCookies(res, result.accessToken!, result.refreshToken!, rememberMe);
  ok(res, result.user, 'Đăng nhập thành công.');
});

export const verifyLogin2FAController = asyncHandler(async (req, res) => {
  const { tempToken, code, rememberMe } = req.body;
  const isRemember = rememberMe === true || rememberMe === 'true';

  const result = await authService.verifyLogin2FA(tempToken, code, req.ip);
  setAuthCookies(res, result.accessToken, result.refreshToken, isRemember);
  ok(res, result.user, 'Đăng nhập thành công.');
});

export const setupRecoveryController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const result = await authService.setupRecoveryTotp(user.id);
  ok(res, result);
});

export const confirmRecoveryController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const { token, secret, backupCodes } = req.body;
  if (!token || !secret || !backupCodes) {
    throw new BadRequestError('Dữ liệu xác nhận không đầy đủ.');
  }
  await authService.confirmRecoveryTotp(user.id, token, secret, backupCodes, req.ip);
  ok(res, { success: true }, 'Kích hoạt phương thức khôi phục mật khẩu thành công.');
});

export const setup2FAController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const result = await authService.setup2FA(user.id);
  ok(res, result);
});

export const confirm2FAController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const { token, secret, backupCodes } = req.body;
  if (!token || !secret || !backupCodes) {
    throw new BadRequestError('Dữ liệu xác nhận 2FA không đầy đủ.');
  }
  await authService.confirm2FA(user.id, token, secret, backupCodes, req.ip);
  ok(res, { success: true }, 'Bật xác thực 2 bước thành công.');
});

export const disable2FAController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const { tokenOrPassword } = req.body;
  if (!tokenOrPassword) {
    throw new BadRequestError('Vui lòng nhập mật khẩu hoặc mã 2FA để xác nhận tắt.');
  }
  await authService.disable2FA(user.id, tokenOrPassword, req.ip);
  ok(res, { success: true }, 'Đã tắt xác thực 2 bước.');
});


export const forgotPasswordTotpController = asyncHandler(async (req, res) => {
  const turnstile = await verifyTurnstile(
    req.body.turnstileToken || req.body['cf-turnstile-response'],
    req.ip,
    'booking'
  );
  if (!turnstile.success) {
    throw new BadRequestError(turnstile.error || 'Xác thực Turnstile không thành công.');
  }

  const { identifier, code, newPassword } = req.body;
  if (!identifier || !code || !newPassword) {
    throw new BadRequestError('Vui lòng điền đầy đủ thông tin: Tài khoản/Email, Mã xác thực và Mật khẩu mới.');
  }
  const result = await authService.resetPasswordViaTotp(identifier, code, newPassword, req.ip);
  ok(res, result, result.message);
});


export const refreshController = asyncHandler(async (req, res) => {
  const refreshToken = (req as AuthRequest & { cookies?: Record<string, string> }).cookies?.[REFRESH_TOKEN_NAME];
  const result = await authService.refreshSession(refreshToken ?? '');
  setAuthCookies(res, result.accessToken, result.refreshToken);
  ok(res, result.user, 'Phiên làm việc đã được làm mới.');
});

export const logoutController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user;
  if (user) {
    writeAuditLog({ actorId: user.id, actorEmail: user.email, action: 'LOGOUT', ip: req.ip });
  }
  clearAuthCookies(res);
  ok(res, null, 'Đã đăng xuất.');
});

export const meController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  ok(res, authService.toPublicUser(user));
});

export const updateProfileController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  
  if (user.role === 'TECHNICIAN') {
    const body = validate(technicianProfileUpdateSchema, req.body);
    if (body.alias) {
      const existing = findTechnicianByAlias(body.alias);
      if (existing && existing.user_id !== user.id) {
        throw new ConflictError('Alias này đã được kỹ thuật viên khác sử dụng. Vui lòng chọn alias khác.');
      }
    }
    updateUserProfile(user.id, {
      name: body.name,
      phone: body.phone,
      contactInfo: body.contactInfo,
      avatarUrl: body.avatarUrl,
    });
    updateTechnicianProfile(user.id, {
      bio: body.bio,
      publicProfile: body.publicProfile,
      alias: body.alias,
      bankInfo: body.bankInfo,
      bankQrPath: body.bankQrPath,
    });
  } else {
    const body = validate(profileUpdateSchema, req.body);
    updateUserProfile(user.id, {
      name: body.name,
      phone: body.phone,
      contactInfo: body.contactInfo,
      avatarUrl: body.avatarUrl,
    });
  }

  const updated = findUserById(user.id);
  ok(res, authService.toPublicUser(updated!), 'Cập nhật hồ sơ thành công.');
});

export const uploadBankQrController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new BadRequestError('Vui lòng chọn file ảnh mã QR hợp lệ (PNG, JPG, WEBP).');
  }
  const user = (req as AuthRequest).user!;
  if (user.role !== 'TECHNICIAN' && user.role !== 'ADMIN') {
    throw new BadRequestError('Chỉ kỹ thuật viên hoặc quản trị viên mới có thể cập nhật QR thanh toán cá nhân.');
  }
  const bankQrPath = publicFilePath(req.file.path);

  updateTechnicianProfile(user.id, { bankQrPath });
  const updated = findUserById(user.id);

  writeAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    action: 'UPLOAD_BANK_QR',
    ip: req.ip,
    metadata: { bankQrPath },
  });

  ok(res, { bankQrPath, user: authService.toPublicUser(updated!) }, 'Tải lên mã QR thanh toán thành công.');
});

export const uploadAvatarController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new BadRequestError('Vui lòng chọn file ảnh hợp lệ (PNG, JPG, WEBP).');
  }
  const user = (req as AuthRequest).user!;
  const avatarUrl = publicFilePath(req.file.path);

  updateUserProfile(user.id, { avatarUrl });
  const updated = findUserById(user.id);

  writeAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    action: 'UPLOAD_AVATAR',
    ip: req.ip,
    metadata: { avatarUrl },
  });

  ok(res, { avatarUrl, user: authService.toPublicUser(updated!) }, 'Tải lên ảnh đại diện thành công.');
});

export const changePasswordController = asyncHandler(async (req, res) => {
  const user = (req as AuthRequest).user!;
  const body = validate(changePasswordSchema, req.body);

  const fullUser = findUserById(user.id);
  if (!fullUser) throw new NotFoundError('Không tìm thấy tài khoản.');

  const valid = await verifyPassword(fullUser.password_hash, body.currentPassword);
  if (!valid) throw new BadRequestError('Mật khẩu hiện tại không đúng.');

  const newHash = await hashPassword(body.newPassword);
  updateUserPassword(user.id, newHash);

  const updatedUser = findUserById(user.id)!;
  const tokens = authService.issueTokens(updatedUser);
  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

  writeAuditLog({ actorId: user.id, actorEmail: user.email, action: 'CHANGE_PASSWORD', ip: req.ip });
  ok(res, { user: authService.toPublicUser(updatedUser) }, 'Đổi mật khẩu thành công.');
});
