import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Automatically scrolls window to top on page / route transition,
 * Preserve the viewport for chat and for switches between the two account tabs.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    const previous = previousPath.current;
    previousPath.current = pathname;
    const isAccessPage = (path: string | null) => path === '/login' || path === '/register';
    if (previous !== pathname && isAccessPage(previous) && isAccessPage(pathname)) return;
    if (!pathname.includes('/chat')) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [pathname]);

  return null;
}
