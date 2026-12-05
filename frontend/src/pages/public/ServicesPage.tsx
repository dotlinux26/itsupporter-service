import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/client';
import type { ServicePackage } from '../../types';
import { useSEO } from '../../hooks/useSEO';
import { ServicePackages } from '../../components/ServicePackages';

export function ServicesPage() {
  const { t } = useTranslation();

  useSEO({
    title: t('packages.servicesTitle'),
    description: t('packages.servicesDesc'),
    keywords: t('packages.servicesKeywords'),
    canonical: 'https://itsupporter.io.vn/services',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ItemPage',
      '@id': 'https://itsupporter.io.vn/services#webpage',
      url: 'https://itsupporter.io.vn/services',
      name: 'Dịch vụ bảo dưỡng & vệ sinh máy tính HaUI',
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
            name: 'Dịch vụ',
            item: 'https://itsupporter.io.vn/services'
          }
        ]
      }
    }
  });

  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [loading, setLoading] = useState(true);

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