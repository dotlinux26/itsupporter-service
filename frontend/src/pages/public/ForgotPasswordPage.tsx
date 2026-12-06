import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  KeyRound,
  Shield,
  Lock,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  LifeBuoy,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { authApi } from '../../api/client';
import { publicApi } from '../../api/client';
import { AuthenticatorGuideModal } from '../../components/modals/AuthenticatorGuideModal';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { useTranslation } from 'react-i18next';
import { useSEO } from '../../hooks/useSEO';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  useSEO({ title: isEn ? 'Reset password | IT Supporter' : 'Khôi phục mật khẩu | IT Supporter', canonical: 'https://itsupporter.io.vn/forgot-password' });

  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [turnstileEnabled, setTurnstileEnabled] = useState(true);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('0x4AAAAAAFD6cbdGSfQ4qeog');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    publicApi.info().then((res) => {
      const info = res.data?.data;
      if (!info) return;
      if (info.turnstile_site_key || info.turnstileSiteKey) {
        setTurnstileSiteKey(info.turnstile_site_key || info.turnstileSiteKey);
      }
      if (info.turnstile_enabled !== undefined) {
        setTurnstileEnabled(Boolean(info.turnstile_enabled));
      } else if (info.turnstileEnabled !== undefined) {
        setTurnstileEnabled(Boolean(info.turnstileEnabled));
      }
    }).catch((err) => {
      console.error('Failed to load Turnstile settings:', err);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim()) {
      setErrorMsg(isEn ? 'Enter your email or username.' : 'Vui lòng nhập email hoặc tên tài khoản.');
      return;
    }
    if (!code.trim()) {
      setErrorMsg(isEn ? 'Enter your authenticator code or a backup code.' : 'Vui lòng nhập mã Authenticator hoặc mã dự phòng.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setErrorMsg(isEn ? 'Your new password must contain at least 8 characters.' : 'Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(isEn ? 'The passwords do not match.' : 'Mật khẩu xác nhận không khớp.');
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      setErrorMsg(isEn ? 'Complete the Cloudflare Turnstile security check.' : 'Vui lòng hoàn thành xác thực Cloudflare Turnstile.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.forgotPasswordTotp(identifier.trim(), code.trim(), newPassword, turnstileToken);
      setIsSuccess(true);
    } catch (err: any) {
      setTurnstileResetKey((prev) => prev + 1);
      setTurnstileToken('');
      const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message;
      setErrorMsg(msg || (isEn ? 'The verification code is invalid or has expired.' : 'Mã xác thực không hợp lệ hoặc đã hết hạn.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AuthLayout
        mode="forgot"
        title={isEn ? 'Reset your password.' : 'Lấy lại quyền truy cập.'}
        description={isEn ? 'Use your recovery authenticator code or a backup code to set a new password.' : 'Dùng mã Authenticator khôi phục hoặc mã dự phòng để đặt mật khẩu mới.'}
      >
          {isSuccess ? (
            <div className="text-center space-y-4 py-4 animate-fade-in">
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-text">{isEn ? 'Password updated!' : 'Đổi mật khẩu thành công!'}</h3>
                <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">
                  {isEn ? 'You can now sign in with your new password.' : 'Bạn có thể đăng nhập ngay bằng mật khẩu mới.'}
                </p>
              </div>
              <div className="pt-2">
                <button
                  onClick={() => navigate('/login')}
                  className="btn btn-primary w-full py-3"
                >
                  {isEn ? 'Sign in now' : 'Đăng nhập ngay'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Identifier */}
              <div className="space-y-1">
                <label htmlFor="identifier" className="label">
                  {isEn ? 'Email or username' : 'Email hoặc tên tài khoản'}
                </label>
                <div className="relative">
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={isEn ? 'Email or username' : 'Email hoặc tên tài khoản'}
                    className="input pl-10"
                    required
                  />
                  <Mail className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                </div>
              </div>

              {/* TOTP Code or Backup Code */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="code" className="label mb-0">
                    {isEn ? 'Authenticator or backup code' : 'Mã Authenticator hoặc mã dự phòng'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowGuideModal(true)}
                    className="text-xs text-primary hover:underline flex items-center gap-1"
                  >
                    <HelpCircle className="w-3 h-3" /> {isEn ? 'Help' : 'Hướng dẫn'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="code"
                    type="text"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={isEn ? '123456 or XXXX-XXXX' : '123456 hoặc XXXX-XXXX'}
                    className="input pl-10 font-mono tracking-wider"
                    required
                  />
                  <Shield className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                </div>
                <p className="text-[11px] text-text-secondary">
                  {isEn ? 'In your authenticator, choose ' : 'Trong ứng dụng xác thực, chọn '}<b className="text-primary">KhoiPhuc_MatKhau</b>.
                </p>
              </div>

              {/* New Password */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="newPassword" className="label">
                  {isEn ? 'New password' : 'Mật khẩu mới'}
                </label>
                <div className="relative">
                  <input
                    id="newPassword"
                    minLength={8}
                    maxLength={128}
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={isEn ? '8+ characters' : 'Ít nhất 8 ký tự'}
                    className="input pl-10 pr-12"
                    required
                  />
                  <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(value => !value)}
                    aria-label={showNewPassword ? (isEn ? 'Hide new password' : 'Ẩn mật khẩu mới') : (isEn ? 'Show new password' : 'Hiện mật khẩu mới')}
                    aria-pressed={showNewPassword}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <label htmlFor="confirmPassword" className="label">
                  {isEn ? 'Confirm password' : 'Xác nhận mật khẩu'}
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    minLength={8}
                    maxLength={128}
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input pl-10 pr-12"
                    required
                  />
                  <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(value => !value)}
                    aria-label={showConfirmPassword ? (isEn ? 'Hide confirmation password' : 'Ẩn mật khẩu xác nhận') : (isEn ? 'Show confirmation password' : 'Hiện mật khẩu xác nhận')}
                    aria-pressed={showConfirmPassword}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              </div>

              {/* Error Alert */}
              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">{errorMsg}</div>
                </div>
              )}

              {/* Clock Sync Warning Banner */}
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {isEn ? 'Code not working? Enable automatic date and time on your phone, then try the newest code.' : 'Mã không hợp lệ? Bật ngày giờ tự động trên điện thoại rồi thử lại bằng mã mới nhất.'}
                </span>
              </div>

              {turnstileEnabled && (
                <TurnstileWidget
                  responsive
                  siteKey={turnstileSiteKey}
                  action="booking"
                  resetKey={turnstileResetKey}
                  onVerify={setTurnstileToken}
                  onExpire={() => setTurnstileToken('')}
                  onError={() => setTurnstileToken('')}
                />
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full py-3 flex items-center justify-center gap-2 mt-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                {isEn ? 'Update password' : 'Xác nhận đổi mật khẩu'}
              </button>
            </form>
          )}

          {/* Helpdesk link */}
          <div className="mt-5 pt-4 border-t border-gray-100 text-center">
            <p className="text-xs text-gray-500">
              {isEn ? 'Lost your authenticator and backup codes?' : 'Mất thiết bị xác thực và mã dự phòng?'}
            </p>
            <Link
              to="/account-recovery"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary-hover font-semibold mt-1"
            >
              <LifeBuoy className="w-3.5 h-3.5" /> {isEn ? 'Request account recovery' : 'Gửi yêu cầu cứu trợ tài khoản'}
            </Link>
          </div>
      </AuthLayout>

      <AuthenticatorGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
      />
    </>
  );
};
