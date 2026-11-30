import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSEO } from '../../hooks/useSEO';
import { publicApi } from '../../api/client';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';

export function TermsPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [termsContent, setTermsContent] = useState<{ vi: string; en: string }>({ vi: '', en: '' });
  const [loading, setLoading] = useState(true);

  useSEO({
    title: t('termsPage.seoTitle'),
    description: t('termsPage.seoDesc'),
    keywords: t('termsPage.seoKeywords'),
    canonical: 'https://itsupporter.io.vn/terms',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': 'https://itsupporter.io.vn/terms#webpage',
      url: 'https://itsupporter.io.vn/terms',
      name: 'Quy định & Cam kết dịch vụ - IT Supporter HaUI',
      isPartOf: {
        '@type': 'WebSite',
        '@id': 'https://itsupporter.io.vn/#website',
        name: 'IT Supporter Service HaUI',
        url: 'https://itsupporter.io.vn/'
      },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Trang chủ',
            item: 'https://itsupporter.io.vn/'
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Điều khoản dịch vụ',
            item: 'https://itsupporter.io.vn/terms'
          }
        ]
      }
    }
  });

  useEffect(() => {
    publicApi.info().then((res) => {
      const info = res.data?.data;
      if (!info) return;
      setTermsContent({
        vi: info.terms_markdown || '',
        en: info.terms_markdown_en || info.terms_markdown || '',
      });
    }).catch((err) => {
      console.error('Failed to load terms:', err);
    }).finally(() => setLoading(false));
  }, []);

  const termsMarkdown = isEn ? termsContent.en || termsContent.vi : termsContent.vi;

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
      {termsMarkdown ? (
        <article className="mx-auto max-w-6xl">
          <MarkdownRenderer content={termsMarkdown} variant="document" />
        </article>
      ) : (
        <>
          <div className="mb-10 text-center sm:text-left">
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">{t('termsPage.title')}</h1>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              {t('termsPage.subtitle')}
            </p>
          </div>

          <div className="space-y-8">
            <div>
              <h2 className="text-xl font-semibold text-text mb-4">{t('termsPage.forCustomers')}</h2>
              <ul className="space-y-2 text-text-secondary">
                <li>• {t('termsPage.bookingRules')}</li>
                <li>• {t('termsPage.rescheduleRules')}</li>
                <li>• {t('termsPage.cancelRules')}</li>
                <li>• <strong>{t('termsPage.punctualityCommitment')}</strong>
                  <ul className="pl-6 mt-1 space-y-1 list-disc text-sm">
                    <li>{t('termsPage.late10to29')}</li>
                    <li>{t('termsPage.lateOver30')}</li>
                  </ul>
                </li>
                <li>• <strong>{t('termsPage.voucherRules')}</strong>
                  <ul className="pl-6 mt-1 space-y-1 list-disc text-sm">
                    <li>{t('termsPage.voucherSaleEvent')}</li>
                    <li>{t('termsPage.voucherGift')}</li>
                  </ul>
                </li>
                <li>• {t('termsPage.paymentRules')}</li>
                <li>• {t('termsPage.usageRules')}</li>
                <li>• {t('termsPage.reviewRules')}</li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl font-semibold text-text mb-4">{t('termsPage.forTechnicians')}</h2>
              <ul className="space-y-2 text-text-secondary">
                <li>• {t('termsPage.techAcceptOrder')}</li>
                <li>• {t('termsPage.techPunctuality')}</li>
                <li>• {t('termsPage.techExecution')}</li>
                <li>• {t('termsPage.techVouchers')}</li>
                <li>• {t('termsPage.techPayment')}</li>
                <li>• {t('termsPage.techResponsibility')}</li>
              </ul>
            </div>
          </div>
        </>
      )}

      <section className="border-t border-slate-200 pt-8">
        <h2 className="mb-4 text-2xl font-bold tracking-tight text-slate-900">{t('termsPage.complaints')}</h2>
        <p className="mb-4 text-text-secondary">{t('termsPage.complaintsNotice')}</p>
        <ul className="space-y-2 text-text-secondary">
          <li>
            {t('termsPage.fanpage')}{' '}
            <a
              href="https://www.facebook.com/itsupporter.haui/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700"
            >
              IT Supporter HaUI
            </a>
          </li>
        </ul>
      </section>
    </main>
  );
}