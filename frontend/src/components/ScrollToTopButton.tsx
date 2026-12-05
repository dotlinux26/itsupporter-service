import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react';

export function ScrollToTopButton() {
  const { t } = useTranslation();
  const [showScrollToTop, setShowScrollToTop] = useState(() => window.scrollY > 0);

  useEffect(() => {
    const onScroll = () => setShowScrollToTop(window.scrollY > 0);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const scrollToBottom = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });

  return (
    <button
      onClick={showScrollToTop ? scrollToTop : scrollToBottom}
      aria-label={t(showScrollToTop ? 'common.scrollToTop' : 'common.scrollToBottom')}
      title={t(showScrollToTop ? 'common.scrollToTop' : 'common.scrollToBottom')}
      className="fixed bottom-6 right-6 z-50 w-10 h-10 rounded-full bg-[#ff6b35] text-white shadow-lg flex items-center justify-center hover:bg-[#e85d2d] active:scale-95 transition-all duration-200"
    >
      {showScrollToTop ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
    </button>
  );
}
