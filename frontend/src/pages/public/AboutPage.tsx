import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { publicApi } from '../../api/client';
import { useSEO } from '../../hooks/useSEO';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';

export function AboutPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');

  useSEO({
    title: t('about.seoTitle'),
    description: t('about.seoDesc'),
    keywords: t('about.seoKeywords'),
    canonical: 'https://itsupporter.io.vn/about',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      '@id': 'https://itsupporter.io.vn/about#webpage',
      url: 'https://itsupporter.io.vn/about',
      name: t('about.seoTitle'),
      description: t('about.seoDesc'),
      inLanguage: isEn ? 'en' : 'vi',
      about: { '@id': 'https://itsupporter.io.vn/#organization' },
      isPartOf: { '@id': 'https://itsupporter.io.vn/#website' },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: isEn ? 'Home' : 'Trang chủ',
            item: 'https://itsupporter.io.vn/'
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: isEn ? 'About us' : 'Về chúng tôi',
            item: 'https://itsupporter.io.vn/about'
          }
        ]
      }
    }
  });

  const [info, setInfo] = useState<any>({
    team_name: 'IT Supporter HaUI',
    university: 'Đại học Công nghiệp Hà Nội',
    workshop_address: 'Phòng 1603, Tòa A1, Cơ sở 1 - Đại học Công nghiệp Hà Nội',
    contact_phone: '0337.616.423',
    email: 'it.supporter@fit-haui.edu.vn',
    facebook_page: 'https://www.facebook.com/itsupporter.haui/',
    distributor_name: 'dotlinux26',
    distributor_url: 'https://github.com/dotlinux26',
    about_markdown: '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    publicApi.info().then(res => {
      if (res.data?.data) {
        setInfo((prev: any) => ({ ...prev, ...res.data.data }));
      }
    }).catch((error) => {
      console.error('Failed to load about page content:', error);
    }).finally(() => setLoading(false));
  }, []);
  const teamName = isEn ? info.team_name_en || info.team_name : info.team_name;
  const university = isEn ? info.university_en || info.university : info.university;
  const workshopAddress = isEn ? info.workshop_address_en || info.workshop_address : info.workshop_address;
  const aboutMarkdown = isEn ? info.about_markdown_en || info.about_markdown : info.about_markdown;

  if (loading) {
    return (
      <main className="container mx-auto max-w-6xl space-y-8 py-8 sm:py-12" aria-busy="true">
        <div className="animate-pulse space-y-8">
          <div className="space-y-3">
            <div className="h-10 w-2/3 rounded-lg bg-slate-200" />
            <div className="h-5 w-4/5 rounded bg-slate-100" />
          </div>
          {[0, 1, 2, 3].map((section) => (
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
    <main className="container mx-auto max-w-6xl space-y-10 py-8 sm:py-12">
      {aboutMarkdown ? (
        <article className="mx-auto max-w-6xl">
          <MarkdownRenderer content={aboutMarkdown} variant="document" />
        </article>
      ) : (
        <div className="space-y-8">
          <div className="text-center sm:text-left">
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              {t('about.title', { team: teamName })}
            </h1>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              {t('about.subtitle', { university })}
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-4">{t('about.introTitle')}</h2>
            <p className="text-text-secondary leading-relaxed">
              {t('about.introDesc', { team: teamName })}
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-text mb-4">{t('about.teamTitle')}</h2>
            <p className="text-text-secondary leading-relaxed">
              {t('about.teamDesc', { team: teamName, university })}
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-text mb-4">{t('about.purposeTitle')}</h2>
            <p className="text-text-secondary leading-relaxed">
              {t('about.purposeDesc')}
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-text mb-4">{t('about.servicesTitle')}</h2>
            <ul className="space-y-2 text-text-secondary">
              <li>• {t('about.service1')}</li>
              <li>• {t('about.service2')}</li>
              <li>• {t('about.service3')}</li>
              <li>• {t('about.service4')}</li>
              <li>• {t('about.service5')}</li>
            </ul>
          </div>
        </div>
      )}

      {/* Official Contact & Organization info */}
      <section className="border-t border-slate-200 pt-8">
        <h2 className="mb-5 text-2xl font-bold tracking-tight text-slate-900">{t('about.contactTitle')}</h2>
        <ul className="space-y-2 text-sm leading-relaxed text-slate-600 sm:text-base">
          <li>{t('about.hotline')} <a href={`tel:${info.contact_phone?.replace(/\./g, '')}`} className="font-semibold text-orange-600 hover:underline">{info.contact_phone}</a></li>
          <li>{t('about.email')} <a href={`mailto:${info.email}`} className="text-blue-600 hover:underline">{info.email}</a></li>
          <li>
            {t('about.fanpage')}{' '}
            <a
              href={info.facebook_page}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700"
            >
              {teamName}
            </a>
          </li>
          <li>{t('about.workshopAddress')} <strong className="text-slate-800">{workshopAddress}</strong></li>
          <li>{t('about.affiliatedUnit')} {university}</li>
          <li>
            {t('about.officialDistributor')}{' '}
            <a
              href={info.distributor_url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-orange-600 underline decoration-orange-300 underline-offset-2 hover:text-orange-700"
            >
              {info.distributor_name}
            </a>
          </li>
        </ul>
      </section>
    </main>
  );
}
