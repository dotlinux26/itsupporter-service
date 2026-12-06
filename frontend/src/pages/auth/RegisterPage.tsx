import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';
import { getSafeReturnPath } from '../../utils/authRedirect';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { LegalConsent } from '../../components/auth/LegalConsent';

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  useSEO({
    title: t('auth.registerTitle'),
    description: t('auth.registerDesc'),
    canonical: 'https://itsupporter.io.vn/register',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { register } = useAuth();
  const returnTo =
    getSafeReturnPath(searchParams.get('redirect'), searchParams) ||
    getSafeReturnPath((location.state as { from?: unknown } | null)?.from);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const fieldsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) fieldsRef.current?.scrollTo({ top: 0 });
  }, [error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!termsAccepted) {
      setError(t('auth.termsRequired'));
      return;
    }

    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }

    if (password.length < 8) {
      setError(t('auth.passwordMinLength'));
      return;
    }

    if (phone && !/^(0|\+84)[35789][0-9]{8}$/.test(phone.replace(/\s+/g, ''))) {
      setError(isEn ? 'Invalid Vietnamese phone number (10 digits).' : 'Số điện thoại không đúng định dạng (10 chữ số).');
      return;
    }

    setLoading(true);

    try {
      await register(name, email, password, phone.trim() || undefined, termsAccepted);
      navigate(returnTo || '/orders', { replace: true });
    } catch (err: any) {
      const msg = err.response?.data?.error?.message 
        || err.response?.data?.message 
        || (typeof err.response?.data?.error === 'string' ? err.response?.data?.error : null)
        || t('auth.registerFailed');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      mode="register"
      returnTo={returnTo}
      title={t('auth.register')}
    >
        <form className="auth-access-form" onSubmit={handleSubmit}>
          <div ref={fieldsRef} className="auth-fields-scroll space-y-4">
          {error && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="label">{t('auth.name')}</label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="input"
                placeholder={isEn ? "John Doe" : "Nguyễn Văn A"}
              />
            </div>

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

            <div className="sm:col-span-2">
              <label htmlFor="phone" className="label">
                {isEn ? 'Phone number' : 'Số điện thoại liên hệ'}
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="input"
                placeholder="0912345678"
              />
            </div>

            <div>
              <label htmlFor="password" className="label">{t('auth.password')}</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="input pr-12"
                  minLength={8}
                  placeholder={t('auth.min8Chars')}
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

            <div>
              <label htmlFor="confirmPassword" className="label">{t('auth.confirmPassword')}</label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="input pr-12"
                  placeholder={t('auth.retypePassword')}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(value => !value)}
                  aria-label={t(showConfirmPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                  aria-pressed={showConfirmPassword}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <LegalConsent accepted={termsAccepted} onChange={setTermsAccepted} />
          </div>

          <button
            type="submit"
            disabled={loading || !termsAccepted}
            className="btn btn-primary w-full py-3"
          >
            {loading ? t('common.loading') : t('auth.registerButton')}
          </button>
        </form>

    </AuthLayout>
  );
}
