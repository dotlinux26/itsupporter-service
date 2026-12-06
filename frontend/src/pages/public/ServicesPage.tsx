import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/client';
import type { ServicePackage } from '../../types';
import { useSEO } from '../../hooks/useSEO';
import { ServicePackages } from '../../components/ServicePackages';
import { cleanSeoText } from '../../utils/seo';

export function ServicesPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [loading, setLoading] = useState(true);

  useSEO({
    title: t('packages.servicesTitle'),
    description: t('packages.servicesDesc'),
    keywords: t('packages.servicesKeywords'),
    canonical: 'https://itsupporter.io.vn/services',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': 'https://itsupporter.io.vn/services#webpage',
      url: 'https://itsupporter.io.vn/services',
      name: t('packages.servicesTitle'),
      description: t('packages.servicesDesc'),
      inLanguage: isEn ? 'en' : 'vi',
      isPartOf: { '@id': 'https://itsupporter.io.vn/#website' },
      mainEntity: !loading && packages.length > 0 ? {
        '@type': 'ItemList',
        itemListElement: packages.map((pkg, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: cleanSeoText(isEn ? pkg.name_en || pkg.name : pkg.name),
          url: `https://itsupporter.io.vn/services/${encodeURIComponent(String(pkg.id))}`,
        })),
      } : undefined,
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
            name: isEn ? 'Services' : 'Dịch vụ',
            item: 'https://itsupporter.io.vn/services'
          }
        ]
      }
    }
  });

  useEffect(() => {
    const loadPackages = async () => {
      try {
        const response = await publicApi.packages();
        const list = Array.isArray(response.data?.data) ? response.data.data : response.data || [];
        setPackages(list.filter((p: any) => p.is_active === undefined || p.is_active === 1));
      } catch (error) {
        console.error('Failed to load packages:', error);
      } finally {
        setLoading(false);
      }
    };
    loadPackages();
  }, []);

  return (
    <section className="border-t border-slate-200 bg-white pb-16 pt-8 md:pb-24 md:pt-12">
      <div className="container">
        <ServicePackages packages={packages} loading={loading} />
      </div>
    </section>
  );
}
