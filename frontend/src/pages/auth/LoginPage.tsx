import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Clock, HelpCircle, Loader2, ArrowRight, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';
import { AuthenticatorGuideModal } from '../../components/modals/AuthenticatorGuideModal';
import { getSafeReturnPath } from '../../utils/authRedirect';
import { AuthLayout } from '../../components/auth/AuthLayout';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  useSEO({
    title: t('auth.loginTitle'),
    description: t('auth.loginDesc'),
    canonical: 'https://itsupporter.io.vn/login',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login, login2FA } = useAuth();
  const returnTo =
    getSafeReturnPath(searchParams.get('redirect'), searchParams) ||
    getSafeReturnPath((location.state as { from?: unknown } | null)?.from);

  const [step, setStep] = useState<'CREDENTIALS' | '2FA'>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const fieldsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) fieldsRef.current?.scrollTo({ top: 0 });
  }, [error]);

  const getRoleDefaultPath = (role?: string) => {
    switch (role) {
      case 'ADMIN': return '/admin';
      case 'MANAGER': return '/manager';
      case 'TECHNICIAN': return '/technician';
      default: return '/orders';
    }
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(email, password, rememberMe);
      if (res?.require2FA) {
        setTempToken(res.tempToken);
        setStep('2FA');
        setLoading(false);
        return;
      }
      const targetUrl = returnTo || getRoleDefaultPath(res?.role);
      navigate(targetUrl, { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || t('auth.invalidCredentials'));
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!twoFactorCode.trim()) {
      setError(isEn ? 'Enter your 6-digit verification code or a backup code.' : 'Vui lòng nhập mã xác thực 6 số hoặc mã dự phòng.');
      return;
    }

    setLoading(true);
    try {
      const loggedUser = await login2FA(tempToken, twoFactorCode.trim(), rememberMe);
      const targetUrl = returnTo || getRoleDefaultPath(loggedUser?.role);
      navigate(targetUrl, { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || (isEn ? 'The verification code is invalid or expired.' : 'Mã xác thực không hợp lệ hoặc đã hết hạn.'));
    } finally {
      setLoading(false);
    }
  };

  const legalNotice = (
        <p className="text-center text-xs text-text-secondary leading-relaxed">
          <Link to="/terms" className="font-medium text-primary hover:underline">
            {t('auth.termsOfService')}
          </Link>
          {' '}{t('auth.and')}{' '}
          <Link to="/privacy" className="font-medium text-primary hover:underline">
            {t('auth.privacyPolicy')}
          </Link>
        </p>
  );

  return (
    <>
      <AuthLayout
        mode="login"
        returnTo={returnTo}
        title={step === 'CREDENTIALS' ? t('auth.login') : (isEn ? 'Two-step verification' : 'Xác thực hai bước')}
      >
        {(location.state as { accountDeleted?: boolean } | null)?.accountDeleted && (
          <div role="status" className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm leading-6 text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Your account has been deleted and access has been revoked.' : 'Tài khoản đã được xóa và quyền truy cập đã được thu hồi.'}</span>
          </div>
        )}
        {step === 'CREDENTIALS' ? (
          <form className="auth-access-form" onSubmit={handleCredentialsSubmit}>
            <div ref={fieldsRef} className="auth-fields-scroll space-y-4">
            {error && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="label">{t('auth.email')}</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="input"
                  placeholder="email@itsupporter.io.vn"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="password" className="label mb-0">{t('auth.password')}</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    {isEn ? 'Forgot password?' : 'Quên mật khẩu?'}
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="input pr-12"
                    placeholder={t('auth.password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label
                  htmlFor="rememberMe"
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 -ml-2 text-sm text-text-secondary transition-colors hover:bg-gray-50"
                >
                  <input
                    id="rememberMe"
                    name="rememberMe"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="h-5 w-5 shrink-0 cursor-pointer rounded border-border text-primary accent-primary focus:ring-2 focus:ring-primary"
                  />
                  <span className="flex flex-col leading-tight">
                    <span className="font-medium text-text">{t('auth.rememberMe')}</span>
                    <span className="mt-1 text-xs text-text-secondary">{t('auth.rememberMeDescription')}</span>
                  </span>
                </label>
              </div>
            </div>

              {legalNotice}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3"
            >
              {loading ? t('common.loading') : t('auth.loginButton')}
            </button>
          </form>
        ) : (
          /* STEP 2: 2FA VERIFICATION */
          <form className="auth-access-form" onSubmit={handle2FASubmit}>
            <div ref={fieldsRef} className="auth-fields-scroll space-y-4">
            {error && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm">
                {error}
              </div>
            )}

            <p className="text-xs leading-6 text-slate-500">
              {isEn ? 'In your authenticator, select ' : 'Trong ứng dụng xác thực, chọn dòng '}
              <b className="font-mono text-slate-700">2FA_DangNhap</b>.
            </p>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="twoFactorCode" className="label mb-0">{isEn ? 'Authenticator or backup code' : 'Mã xác thực hoặc mã dự phòng'}</label>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(true)}
                  className="text-xs text-primary hover:underline font-medium flex items-center gap-1"
                >
                  <HelpCircle className="w-3 h-3" /> {isEn ? 'Help' : 'Hướng dẫn'}
                </button>
              </div>
              <input
                id="twoFactorCode"
                name="twoFactorCode"
                type="text"
                autoFocus
                autoComplete="one-time-code"
                required
                value={twoFactorCode}
                onChange={e => setTwoFactorCode(e.target.value)}
                placeholder={isEn ? "000000 or XXXX-XXXX" : "000000 hoặc XXXX-XXXX"}
                className="input text-center text-xl font-mono tracking-widest font-bold"
              />
            </div>

            {error && (
              <p className="flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {isEn ? 'Check that automatic time is enabled on your phone.' : 'Kiểm tra điện thoại đã bật ngày giờ tự động.'}
              </p>
            )}

              {legalNotice}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setStep('CREDENTIALS');
                  setError('');
                }}
                className="btn btn-secondary flex-1 py-3"
              >
                {isEn ? 'Back' : 'Quay lại'}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary flex-1 py-3 flex items-center justify-center gap-1.5"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                {isEn ? 'Verify and sign in' : 'Xác thực và đăng nhập'}
              </button>
            </div>

            <div className="text-center pt-2">
              <Link
                to="/account-recovery"
                className="text-xs text-text-secondary hover:text-primary transition-colors underline"
              >
                {isEn ? 'Lost your device and backup codes? Recover your account' : 'Mất thiết bị và mã dự phòng? Cứu trợ tài khoản'}
              </Link>
            </div>
          </form>
        )}



      </AuthLayout>

      <AuthenticatorGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
      />
    </>
  );
}
