import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Laptop, LifeBuoy } from 'lucide-react';

type AuthMode = 'login' | 'register' | 'forgot' | 'recovery';

interface AuthLayoutProps {
  mode: AuthMode;
  title: string;
  description?: string;
  children: ReactNode;
  returnTo?: string | null;
}

export function AuthLayout({ mode, title, description, children, returnTo }: AuthLayoutProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const isAccess = mode === 'login' || mode === 'register';
  const signIn = isEn ? 'Sign in' : 'Đăng nhập';
  const signUp = isEn ? 'Create account' : 'Đăng ký';
  const back = isEn ? 'Back to home' : 'Về trang chủ';

  return (
    <section className="auth-page">
      <div className="auth-shell">
        <div className="auth-content">
          <Link to={isAccess ? '/' : '/login'} className="auth-back">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isAccess ? back : signIn}
          </Link>

          <div className="auth-form-content">
            <Link to="/" className="auth-brand" aria-label={back}>
              <img src="/logo_bo3goc.png" alt="" className="h-11 w-11 object-contain" />
              <span className="text-sm font-extrabold text-slate-900">IT Supporter HaUI</span>
            </Link>

            {isAccess && (
              <nav className="auth-tabs" aria-label={isEn ? 'Account access' : 'Truy cập tài khoản'}>
                <Link to="/login" state={returnTo ? { from: returnTo } : undefined} aria-current={mode === 'login' ? 'page' : undefined}>{signIn}</Link>
                <Link to="/register" state={returnTo ? { from: returnTo } : undefined} aria-current={mode === 'register' ? 'page' : undefined}>{signUp}</Link>
              </nav>
            )}

            <header className="mb-6">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
              {description && <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>}
            </header>
            <div className="auth-form">{children}</div>
          </div>

          <Link to={mode === 'recovery' ? '/forgot-password' : '/account-recovery'} className="auth-help">
            <LifeBuoy className="h-4 w-4 shrink-0" aria-hidden="true" />
            {mode === 'recovery' ? (isEn ? 'Reset with a recovery code' : 'Khôi phục bằng mã bảo mật') : (isEn ? 'Account recovery' : 'Cứu trợ tài khoản')}
          </Link>
        </div>

        <aside className="auth-story" aria-label="IT Supporter HaUI">
          <div className="auth-story-pattern" aria-hidden="true" />
          <img src="/cog-orange.svg" alt="" className="auth-story-cog" aria-hidden="true" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-10">
            <div className="pt-4">
              <h2 className="text-3xl font-bold leading-snug tracking-tight text-white">{isAccess ? (isEn ? 'PC & laptop service' : 'Chăm sóc PC & laptop') : (isEn ? 'Recover account access' : 'Khôi phục tài khoản')}</h2>
              <p className="mt-4 max-w-xs text-sm leading-7 text-slate-300">{isAccess ? (isEn ? 'Book a visit and follow your service with IT Supporter HaUI.' : 'Đặt lịch và theo dõi dịch vụ của bạn cùng IT Supporter HaUI.') : (isEn ? 'Use your security codes or contact the team for help.' : 'Sử dụng mã bảo mật hoặc liên hệ đội ngũ hỗ trợ.')}</p>
            </div>
            <div className="auth-device" aria-hidden="true">
              <span className="auth-device-orbit" />
              <span className="auth-device-orbit auth-device-orbit-inner" />
              <div className="auth-device-icon"><Laptop strokeWidth={1} className="h-28 w-28 text-orange-300" /></div>
              <img src="/cog-orange.svg" alt="" className="absolute -bottom-3 right-3 h-20 w-20 opacity-60" />
            </div>
            <p className="border-t border-white/10 pt-5 text-xs text-slate-400">IT Supporter HaUI · {isEn ? 'Hanoi University of Industry' : 'Đại học Công nghiệp Hà Nội'}</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
