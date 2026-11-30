import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/client';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';
import { useSEO } from '../../hooks/useSEO';

export function PrivacyPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [content, setContent] = useState<{ vi: string; en: string }>({ vi: '', en: '' });
  const [loading, setLoading] = useState(true);

  useSEO({
    title: `${t('termsPage.dataUseTitle')} | IT Supporter HaUI`,
    description: t('termsPage.dataUseIntro'),
    canonical: 'https://itsupporter.io.vn/privacy',
  });

  useEffect(() => {
    publicApi.info().then((res) => {
      const info = res.data?.data;
      if (!info) return;
      setContent({
        vi: info.privacy_markdown || '',
        en: info.privacy_markdown_en || info.privacy_markdown || '',
      });
    }).catch((err) => {
      console.error('Failed to load privacy policy:', err);
    }).finally(() => setLoading(false));
  }, []);

  const localizedContent = isEn ? content.en || content.vi : content.vi;

  if (loading) {
    return (
      <main className="container mx-auto max-w-6xl space-y-8 py-8 sm:py-12" aria-busy="true">
        <div className="animate-pulse space-y-8">
          <div className="space-y-3">
            <div className="h-10 w-2/3 rounded-lg bg-slate-200" />
            <div className="h-5 w-4/5 rounded bg-slate-100" />
          </div>
          {[0, 1, 2, 3, 4].map((section) => (
            <div key={section} className="space-y-3">
              <div className="h-7 w-1/3 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-11/12 rounded bg-slate-100" />
              <div className="h-4 w-4/5 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="container mx-auto max-w-6xl space-y-8 py-8 sm:py-12">
      {localizedContent ? (
        <article className="mx-auto max-w-6xl">
          <MarkdownRenderer content={localizedContent} variant="document" />
        </article>
      ) : (
        <article className="space-y-4">
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{t('termsPage.dataUseTitle')}</h1>
          <p className="text-base leading-8 text-slate-600 sm:text-lg">{t('termsPage.dataUseIntro')}</p>
          <ul className="list-disc space-y-3 pl-6 text-base leading-7 text-slate-600 sm:text-lg">
            <li>{t('termsPage.dataUseAccount')}</li>
            <li>{t('termsPage.dataUseOrder')}</li>
            <li>{t('termsPage.dataUseRecovery')}</li>
            <li>{t('termsPage.dataUseTurnstile')}</li>
          </ul>
        </article>
      )}
    </main>
  );
}
