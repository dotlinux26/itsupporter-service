import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Image as ImageIcon } from 'lucide-react';
import { publicApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';
import { getServicePackageFeatures } from '../../components/ServicePackageCard';
import type { ServicePackage } from '../../types';
import { useSEO } from '../../hooks/useSEO';
import { cleanSeoText, getCanonicalUrl, getSeoImageUrl } from '../../utils/seo';

export function ServicePackageDetailPage() {
  const { packageId } = useParams<{ packageId: string }>();
  const { i18n, t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const isEn = i18n.language?.startsWith('en');
  const [pkg, setPkg] = useState<ServicePackage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [seoLoadedPackageId, setSeoLoadedPackageId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadPackage = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const response = await publicApi.packages();
        const packageList: ServicePackage[] = Array.isArray(response.data?.data)
          ? response.data.data
          : Array.isArray(response.data)
            ? response.data
            : [];
        const foundPackage = packageList.find((item) => String(item.id) === packageId) || null;
        if (active) setPkg(foundPackage);
      } catch (error) {
        console.error('Failed to load service package:', error);
        if (active) setLoadError(true);
      } finally {
        if (active) {
          setLoading(false);
          setSeoLoadedPackageId(packageId || null);
        }
      }
    };

    if (packageId) void loadPackage();
    return () => {
      active = false;
    };
  }, [packageId]);

  const packageName = pkg ? (isEn ? pkg.name_en || pkg.name : pkg.name) : t('packages.servicesTitle');
  const packageDescription = pkg
    ? (isEn ? pkg.description_en || pkg.description : pkg.description)
    : '';

  const seoResolved = !loading && seoLoadedPackageId === packageId;
  const seoPackage = seoResolved && !loadError && pkg?.is_active !== 0 ? pkg : null;
  const seoName = seoPackage
    ? cleanSeoText(isEn ? seoPackage.name_en || seoPackage.name : seoPackage.name)
    : (isEn ? 'Service package' : 'Gói dịch vụ');
  const seoDescription = cleanSeoText(seoPackage
    ? (isEn ? seoPackage.description_en || seoPackage.description : seoPackage.description)
    : '', 160) || t('packages.servicesDesc');
  const canonical = getCanonicalUrl(`/services/${encodeURIComponent(String(seoPackage?.id ?? packageId ?? ''))}`);

  useSEO({
    title: `${seoName} | IT Supporter HaUI`,
    description: seoDescription,
    canonical,
    ogImage: getSeoImageUrl(seoPackage?.image || '/logo_bo3goc.png'),
    ogImageAlt: seoPackage?.image
      ? (isEn ? `${seoName} service package at IT Supporter HaUI` : `Gói dịch vụ ${seoName} tại IT Supporter HaUI`)
      : 'IT Supporter HaUI',
    noIndex: seoResolved && (loadError || !pkg || pkg.is_active === 0),
    jsonLd: seoPackage ? {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${canonical}#service`,
      name: seoName,
      description: seoDescription,
      url: canonical,
      image: seoPackage.image ? getSeoImageUrl(seoPackage.image) : undefined,
      provider: { '@id': 'https://itsupporter.io.vn/#organization' },
      offers: Number.isFinite(Number(seoPackage.price)) && Number(seoPackage.price) >= 0 ? {
        '@type': 'Offer',
        url: canonical,
        price: Number(seoPackage.price),
        priceCurrency: 'VND',
      } : undefined,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        inLanguage: isEn ? 'en' : 'vi',
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isEn ? 'Home' : 'Trang chủ', item: 'https://itsupporter.io.vn/' },
            { '@type': 'ListItem', position: 2, name: isEn ? 'Services' : 'Dịch vụ', item: 'https://itsupporter.io.vn/services' },
            { '@type': 'ListItem', position: 3, name: seoName, item: canonical },
          ],
        },
      },
    } : undefined,
  });

  if (loading) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (loadError || !pkg) {
    return (
      <div className="container flex min-h-[50vh] flex-col items-center justify-center gap-4 py-12 text-center">
        <h1 className="text-xl font-bold text-slate-900">
          {loadError
            ? (isEn ? 'Unable to load this service package.' : 'Không thể tải gói dịch vụ này.')
            : (isEn ? 'Service package not found.' : 'Không tìm thấy gói dịch vụ.')}
        </h1>
        <Link to="/services" className="font-semibold text-primary hover:underline">
          {isEn ? 'Back to services' : 'Quay lại danh sách dịch vụ'}
        </Link>
      </div>
    );
  }

  const features = getServicePackageFeatures(isEn ? pkg.features_en || pkg.features : pkg.features);
  const bookingUrl = isAuthenticated
    ? `/booking?packageId=${pkg.id}`
    : `/login?redirect=/booking&packageId=${pkg.id}`;

  return (
    <div className="container max-w-5xl py-6 sm:py-10">
      <Link
        to="/services"
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {isEn ? 'All services' : 'Tất cả dịch vụ'}
      </Link>

      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative aspect-[2/1] overflow-hidden bg-gradient-to-br from-orange-50 to-slate-100">
          {pkg.image ? (
            <img src={pkg.image} alt={packageName} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-orange-300">
              <ImageIcon className="h-16 w-16" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="grid gap-8 p-5 sm:p-8 md:grid-cols-[1fr_auto] md:p-10">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{packageName}</h1>
            {packageDescription && (
              <div className="prose prose-sm mt-4 max-w-none text-slate-600 sm:prose-base">
                <MarkdownRenderer content={packageDescription} />
              </div>
            )}

            {features.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-4 text-lg font-bold text-slate-900">
                  {isEn ? 'Included in this package' : 'Nội dung dịch vụ'}
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {features.map((feature, index) => (
                    <li key={`${pkg.id}-${index}`} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="h-fit rounded-2xl border border-orange-100 bg-orange-50/60 p-5 md:min-w-64">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isEn ? 'Package price' : 'Giá gói dịch vụ'}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-orange-600">
              {pkg.price.toLocaleString(isEn ? 'en-US' : 'vi-VN')} {isEn ? 'VND' : 'đ'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isEn ? 'All-inclusive at workshop' : 'Đã bao gồm chi phí tại cửa hàng'}
            </p>
            <div className="mt-5 flex items-center gap-2 border-t border-orange-100 pt-4 text-sm text-slate-600">
              <Clock3 className="h-4 w-4 text-slate-400" aria-hidden="true" />
              {t('packages.duration', { minutes: pkg.duration_minutes || 60 })}
            </div>
            <Link
              to={bookingUrl}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-500"
            >
              {t('packages.bookThisPackage')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </article>
    </div>
  );
}
