import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/client';
import type { ServicePackage } from '../../types';
import { useSEO } from '../../hooks/useSEO';
import { ServicePackageCard } from '../../components/ServicePackageCard';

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
    <div className="container py-5 sm:py-8 md:py-12 max-w-6xl mx-auto">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          {t('nav.services')}
        </h1>
        <p className="text-sm sm:text-base text-slate-500 mt-2">
          {t('packages.servicesSubtitle')}
        </p>
      </div>

      {loading ? (
        <div className="grid auto-rows-fr grid-cols-1 justify-center gap-8 min-[850px]:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-[500px] w-full max-w-[390px] justify-self-center animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="grid auto-rows-fr grid-cols-1 justify-center gap-8 min-[850px]:grid-cols-2">
          {packages.map((pkg, index) => (
            <div
              key={pkg.id}
              className={`h-full w-full max-w-[390px] justify-self-center ${
                packages.length % 2 === 1 && index === packages.length - 1
                  ? 'min-[850px]:col-span-2'
                  : ''
              }`}
            >
              <ServicePackageCard
                pkg={pkg}
                bookingLabel={t('home.bookNow')}
                inclusiveLabel={t('packages.allInclusiveAtWorkshop')}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}