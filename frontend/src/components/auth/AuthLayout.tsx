import { useEffect, useRef, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, LifeBuoy } from 'lucide-react';
import { publicApi } from '../../api/client';
import { AuthArtwork } from './AuthArtwork';

type AuthMode = 'login' | 'register' | 'forgot' | 'recovery';

interface AuthLayoutProps {
  mode: AuthMode;
  title: string;
  description?: string;
  children: ReactNode;
  returnTo?: string | null;
  fixedHeight?: boolean;
}

export function AuthLayout({ mode, title, description, children, returnTo, fixedHeight = false }: AuthLayoutProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const isAccess = mode === 'login' || mode === 'register';
  const location = useLocation();
  const isTabSwitch = isAccess && (location.state as { authTabSwitch?: boolean } | null)?.authTabSwitch === true;
  const tabState = { ...(returnTo ? { from: returnTo } : {}), authTabSwitch: true };
  const signIn = isEn ? 'Sign in' : 'Đăng nhập';
  const signUp = isEn ? 'Create account' : 'Đăng ký';
  const back = isEn ? 'Back to home' : 'Về trang chủ';
  const shellRef = useRef<HTMLDivElement>(null);
  const formContentRef = useRef<HTMLDivElement>(null);
  const { data: backgroundImage = '' } = useQuery({
    queryKey: ['public', 'auth-background'],
    queryFn: async () => {
      const response = await publicApi.info();
      const info = response.data?.data;
      const image: unknown = info?.authBackgroundImage ?? info?.auth_background_image;
      return typeof image === 'string' && image === image.trim() && /^\/uploads\/[a-f0-9]{32}\.(?:png|jpe?g|webp|gif)$/i.test(image) ? image : '';
    },
    staleTime: 60_000,
    retry: 1,
  });
  useEffect(() => {
    if (isTabSwitch) return;
    // Run after the route's ScrollToTop, once per page; never chase focus or keyboard resizing.
    const frame = requestAnimationFrame(() => {
      const shell = shellRef.current;
      const form = formContentRef.current;
      if (!shell || !form || form.contains(document.activeElement) && document.activeElement?.matches('input, textarea, select')) return;
      const headerHeight = document.querySelector('header.sticky')?.getBoundingClientRect().height || 0;
      const topInset = headerHeight + 12;
      const availableHeight = Math.max(0, window.innerHeight - topInset - 12);
      const shellBounds = shell.getBoundingClientRect();
      const bounds = shellBounds.height <= availableHeight ? shellBounds : form.getBoundingClientRect();
      const gap = Math.max(0, (availableHeight - bounds.height) / 2);
      const target = Math.max(0, window.scrollY + bounds.top - topInset - gap);
      if (Math.abs(target - window.scrollY) > 12) window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [mode, isTabSwitch]);

  return (
    <section className="auth-page">
      <div ref={shellRef} className={`auth-shell${isAccess || fixedHeight ? ' auth-shell-access' : ''}`}>
        <div className="auth-content">
          <Link to={isAccess ? '/' : '/login'} className="auth-back">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isAccess ? back : signIn}
          </Link>

          <div ref={formContentRef} className="auth-form-content">
            <Link to="/" className="auth-brand" aria-label={back}>
              <img src="/logo_bo3goc.png" alt="IT Supporter HaUI" className="h-20 w-20 object-contain" />
            </Link>

            {isAccess && (
              <nav className="auth-tabs" aria-label={isEn ? 'Account access' : 'Truy cập tài khoản'}>
                <Link to="/login" state={tabState} aria-current={mode === 'login' ? 'page' : undefined}>{signIn}</Link>
                <Link to="/register" state={tabState} aria-current={mode === 'register' ? 'page' : undefined}>{signUp}</Link>
              </nav>
            )}

            <header className="mb-5">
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

        <AuthArtwork imageUrl={backgroundImage} isEn={Boolean(isEn)} isAccess={isAccess} />
      </div>
    </section>
  );
}
