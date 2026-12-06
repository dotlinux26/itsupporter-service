import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { CalendarWidget } from '../../components/CalendarWidget';
import { ServicePackages } from '../../components/ServicePackages';
import { ReviewSection } from '../../components/ReviewSection';
import { TechnicianGrid } from '../../components/TechnicianGrid';
import { publicApi } from '../../api/client';
import type { ServicePackage, TechnicianBrief } from '../../types';
import { 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  Cpu, 
  Gift
} from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';
import { cleanSeoText, getSeoImageUrl } from '../../utils/seo';

function HomeGearBackground({ variant = 'hero' }: { variant?: 'hero' | 'packages' }) {
  const isPackages = variant === 'packages';

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
      aria-hidden="true"
    >
      <div
        className={`absolute w-96 h-96 bg-orange-400/10 rounded-full blur-3xl ${isPackages ? '-bottom-24 -right-24' : '-top-24 right-1/4'}`}
      />
      <div className="absolute top-1/2 -left-20 w-80 h-80 bg-amber-400/10 rounded-full blur-3xl" />

      <div className={`absolute -top-12 md:top-6 w-56 h-56 md:w-72 md:h-72 opacity-[0.14] motion-safe:animate-[spin_40s_linear_infinite] ${isPackages ? '-right-20' : '-right-12 md:right-10'}`}>
        <img src="/cog-orange.svg" alt="" className="w-full h-full object-contain" />
      </div>
      {!isPackages && (
        <div className="absolute top-44 md:top-40 -right-8 md:right-64 w-36 h-36 md:w-44 md:h-44 opacity-[0.10] motion-safe:animate-[spin_24s_linear_infinite_reverse]">
          <img src="/cog-orange.svg" alt="" className="w-full h-full object-contain" />
        </div>
      )}
      <div className="absolute top-28 -left-8 md:left-12 w-28 h-28 md:w-36 md:h-36 opacity-[0.09] motion-safe:animate-[spin_32s_linear_infinite]">
        <img src="/cog-orange.svg" alt="" className="w-full h-full object-contain" />
      </div>
      {isPackages && (
        <>
          <div className="absolute -bottom-8 -left-8 md:left-8 w-40 h-40 md:w-56 md:h-56 opacity-[0.10] motion-safe:animate-[spin_44s_linear_infinite_reverse]">
            <img src="/cog-orange.svg" alt="" className="w-full h-full object-contain" />
          </div>
          <div className="absolute bottom-2 left-1/3 w-16 h-16 md:w-24 md:h-24 opacity-[0.08] motion-safe:animate-[spin_28s_linear_infinite]">
            <img src="/cog-orange.svg" alt="" className="w-full h-full object-contain" />
          </div>
          <div className="absolute -bottom-10 -right-6 md:right-16 w-32 h-32 md:w-44 md:h-44 opacity-[0.11] motion-safe:animate-[spin_36s_linear_infinite]">
            <img src="/cog-orange.svg" alt="" className="w-full h-full object-contain" />
          </div>
        </>
      )}
    </div>
  );
}

export function HomePage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');

  const location = useLocation();
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [packagesHasMore, setPackagesHasMore] = useState(false);
  const [loadingMorePackages, setLoadingMorePackages] = useState(false);
  const [packagesLoadMoreError, setPackagesLoadMoreError] = useState(false);
  const [packagesOffset, setPackagesOffset] = useState(0);
  const packagesRequestInFlight = useRef(false);
  const [technicians, setTechnicians] = useState<TechnicianBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [seoSiteInfoLoaded, setSeoSiteInfoLoaded] = useState(false);
  const [siteInfo, setSiteInfo] = useState<{
    workshop_address: string;
    workshop_address_en?: string;
    team_name: string;
    team_name_en?: string;
    contact_phone: string;
    email?: string;
    booking_notice: string;
    booking_notice_en?: string;
    warranty_policy_enabled?: boolean | string;
    warranty_policy_days?: string;
    warranty_policy_days_en?: string;
    warranty_policy_title?: string;
    warranty_policy_title_en?: string;
    stats?: {
      completed_orders_count?: number;
      total_orders_count?: number;
      total_reviews?: number;
      avg_rating?: number;
      satisfaction_percent?: number;
      active_technicians_count?: number;
    };
  }>({
    workshop_address: 'Phòng 1603, Tòa A1, Cơ sở 1 - Đại học Công nghiệp Hà Nội',
    team_name: 'IT Supporter HaUI',
    contact_phone: '0337.616.423',
    booking_notice: 'Khách hàng đặt lịch trước tối thiểu 4 tiếng, sau đó mang máy tới phòng làm việc để kỹ thuật viên kiểm tra & bảo dưỡng trực tiếp.',
    warranty_policy_enabled: false,
    warranty_policy_days: '30 Ngày',
    warranty_policy_title: 'Bảo hành hỗ trợ kỹ thuật',
  });

  useSEO({
    title: t('home.seoTitle'),
    description: t('home.seoDesc'),
    keywords: t('home.seoKeywords'),
    canonical: 'https://itsupporter.io.vn/',
    jsonLd: seoSiteInfoLoaded ? [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': 'https://itsupporter.io.vn/#organization',
        name: cleanSeoText(isEn ? siteInfo.team_name_en || siteInfo.team_name : siteInfo.team_name),
        url: 'https://itsupporter.io.vn/',
        logo: getSeoImageUrl('/logo_bo3goc.png'),
        address: {
          '@type': 'PostalAddress',
          streetAddress: cleanSeoText(isEn ? siteInfo.workshop_address_en || siteInfo.workshop_address : siteInfo.workshop_address),
        },
        telephone: siteInfo.contact_phone || undefined,
        email: siteInfo.email || undefined,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': 'https://itsupporter.io.vn/#website',
        url: 'https://itsupporter.io.vn/',
        name: cleanSeoText(isEn ? siteInfo.team_name_en || siteInfo.team_name : siteInfo.team_name),
        description: t('home.seoDesc'),
        inLanguage: isEn ? 'en' : 'vi',
        publisher: { '@id': 'https://itsupporter.io.vn/#organization' },
      },
    ] : undefined,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [pkgsRes, techsRes, infoRes] = await Promise.all([
          publicApi.packages({ limit: 50, offset: 0 }),
          publicApi.technicians(new Date().toISOString().slice(0, 10)),
          publicApi.info().catch(() => null),
        ]);
        const pkgsList = Array.isArray(pkgsRes.data?.data)
          ? pkgsRes.data.data
          : Array.isArray(pkgsRes.data)
          ? pkgsRes.data
          : [];
        const techsList = Array.isArray(techsRes.data?.data)
          ? techsRes.data.data
          : Array.isArray(techsRes.data)
          ? techsRes.data
          : [];
        setPackages(pkgsList.filter((p: any) => p.is_active === undefined || p.is_active === 1));
        setPackagesOffset(pkgsList.length);
        setPackagesHasMore(Boolean(pkgsRes.data?.hasMore));
        setTechnicians(techsList);
        if (infoRes?.data?.data) {
          const d = infoRes.data.data;
          setSeoSiteInfoLoaded(true);
          setSiteInfo(prev => ({
            ...prev,
            ...d,
            workshop_address: d.workshop_address || d.workshopAddress || prev.workshop_address,
            team_name: d.team_name || d.teamName || prev.team_name,
            booking_notice: d.booking_notice || d.bookingNotice || prev.booking_notice,
            warranty_policy_enabled: d.warranty_policy_enabled ?? d.warrantyPolicyEnabled ?? false,
            warranty_policy_days: d.warranty_policy_days || d.warrantyPolicyDays || '30 Ngày',
            warranty_policy_title: d.warranty_policy_title || d.warrantyPolicyTitle || 'Bảo hành hỗ trợ kỹ thuật',
          }));
        }
      } catch (error) {
        console.error('Failed to load home data:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleLoadMorePackages = async () => {
    if (packagesRequestInFlight.current || !packagesHasMore) return;
    packagesRequestInFlight.current = true;
    setLoadingMorePackages(true);
    setPackagesLoadMoreError(false);
    try {
      const response = await publicApi.packages({ limit: 50, offset: packagesOffset });
      const fetched = Array.isArray(response.data?.data) ? response.data.data : [];
      const activePackages = fetched.filter((pkg: any) => pkg.is_active === undefined || pkg.is_active === 1);
      setPackages((current) => [...current, ...activePackages]);
      setPackagesOffset((current) => current + fetched.length);
      setPackagesHasMore(Boolean(response.data?.hasMore));
    } catch (error) {
      console.error('Failed to load more service packages:', error);
      setPackagesLoadMoreError(true);
    } finally {
      packagesRequestInFlight.current = false;
      setLoadingMorePackages(false);
    }
  };

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const timer = setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [location.hash, loading]);

  const scrollToCalendar = () => {
    const el = document.getElementById('booking-calendar');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const isWarrantyActive = siteInfo.warranty_policy_enabled === true || siteInfo.warranty_policy_enabled === 'true' || siteInfo.warranty_policy_enabled === '1';
  const teamName = isEn ? siteInfo.team_name_en || siteInfo.team_name : siteInfo.team_name;
  const workshopAddress = isEn ? siteInfo.workshop_address_en || siteInfo.workshop_address : siteInfo.workshop_address;
  const warrantyDays = isEn ? siteInfo.warranty_policy_days_en || siteInfo.warranty_policy_days : siteInfo.warranty_policy_days;
  const warrantyTitle = isEn ? siteInfo.warranty_policy_title_en || siteInfo.warranty_policy_title : siteInfo.warranty_policy_title;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-orange-500 selection:text-white">
      {/* 1. HERO SECTION WITH DYNAMIC ANIMATED COG BACKGROUND */}
      <section className="relative pt-10 pb-16 md:pt-14 md:pb-20 overflow-hidden bg-gradient-to-b from-orange-50/60 via-white to-slate-50">
        <HomeGearBackground />

        <div className="container relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            {/* Main Headline - Bold, Thick typography */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-950 tracking-tight leading-[1.12] mb-6">
              {t('home.heroCooling')}{' '}
              <span className="text-[#ff6b35] block sm:inline font-black">
                {t('home.heroIntakeAt')} {teamName}.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg md:text-xl text-slate-600 mb-8 max-w-2xl mx-auto leading-relaxed">
              {t('home.heroDescription', { teamName, address: workshopAddress })}
            </p>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
              <button
                onClick={scrollToCalendar}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[#ff6b35] hover:bg-[#e85d2d] text-white font-bold text-base rounded-xl shadow-lg shadow-orange-500/25 transition cursor-pointer"
              >
                <span>{t('home.viewSlotsAndBook')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/services"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-white hover:bg-slate-50 text-slate-800 font-bold text-base rounded-xl border border-slate-200 shadow-2xs transition"
              >
                {t('home.viewPackageDetails')}
              </Link>
            </div>

            {/* Guarantee Pills */}
            <div className="flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm font-semibold text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{t('home.bookMinHours')}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-orange-600" />
                <span>{t('home.latePenaltyCommitment')}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-600" />
                <span>{workshopAddress}</span>
              </div>
            </div>
          </div>

          {/* Interactive Calendar Widget (Primary Hero Conversion Asset) */}
          <div id="booking-calendar" className="mt-14 scroll-mt-24">
            <CalendarWidget />
          </div>
        </div>
      </section>

      {/* 2. STATS & PROOF SECTION (Dynamic real stats from database; warranty shown dynamically if enabled by Admin) */}
      <section className="py-12 bg-white border-y border-slate-200">
        <div className="container">
          <div className={`grid gap-8 text-center ${isWarrantyActive ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
            <div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 font-mono">
                {siteInfo.stats?.completed_orders_count !== undefined
                  ? `${siteInfo.stats.completed_orders_count}`
                  : `${siteInfo.stats?.total_orders_count || 0}`}
              </div>
              <div className="text-xs sm:text-sm text-slate-500 font-medium mt-1">{t('home.computersSafelyCleaned')}</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-black text-orange-600 font-mono">
                {siteInfo.stats?.satisfaction_percent !== undefined
                  ? `${siteInfo.stats.satisfaction_percent}%`
                  : '100%'}
              </div>
              <div className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                {t('home.satisfiedCustomers', { count: siteInfo.stats?.total_reviews || 0 })}
              </div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 font-mono">&lt; 30p</div>
              <div className="text-xs sm:text-sm text-slate-500 font-medium mt-1">{t('home.punctualityCommitment')}</div>
            </div>
            {isWarrantyActive && (
              <div>
                <div className="text-3xl sm:text-4xl font-black text-emerald-600 font-mono">{warrantyDays || t('home.defaultWarrantyDays')}</div>
                <div className="text-xs sm:text-sm text-slate-500 font-medium mt-1">{warrantyTitle || t('home.defaultWarrantyTitle')}</div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS (4 STEPS - Sharp high-contrast numbers 01, 02, 03, 04, removed 'Quy trình phục vụ' badge) */}
      <section className="py-16 md:py-24 bg-slate-50">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {t('home.stepsTitle')}
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              {t('home.stepsSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <div className="relative z-10 h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition-all duration-300 hover:border-orange-200 hover:shadow-md">
                <span className="text-lg font-black text-orange-600 bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-200/80 absolute top-5 right-5">
                  01
                </span>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-1">{t('home.step1Title')}</h3>
                <p className="text-xs text-slate-500 leading-relaxed text-justify">
                  {t('home.step1Desc')}
                </p>
              </div>
              <span className="service-step-connector absolute -right-6 top-1/2 z-20 hidden h-0.5 w-6 -translate-y-1/2 lg:block" aria-hidden="true" />
            </div>

            <div className="relative">
              <div className="relative z-10 h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition-all duration-300 hover:border-blue-200 hover:shadow-md">
                <span className="text-lg font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200/80 absolute top-5 right-5">
                  02
                </span>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-1">{t('home.step2Title')}</h3>
                <p className="text-xs text-slate-500 leading-relaxed text-justify">
                  {t('home.step2Desc', { address: workshopAddress })}
                </p>
              </div>
              <span
                className="service-step-connector absolute -right-6 top-1/2 z-20 hidden h-0.5 w-6 -translate-y-1/2 lg:block"
                style={{ animationDelay: '180ms' }}
                aria-hidden="true"
              />
            </div>

            <div className="relative">
              <div className="relative z-10 h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition-all duration-300 hover:border-emerald-200 hover:shadow-md">
                <span className="text-lg font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/80 absolute top-5 right-5">
                  03
                </span>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                  <Cpu className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-1">{t('home.step3Title')}</h3>
                <p className="text-xs text-slate-500 leading-relaxed text-justify">
                  {t('home.step3Desc')}
                </p>
              </div>
              <span
                className="service-step-connector absolute -right-6 top-1/2 z-20 hidden h-0.5 w-6 -translate-y-1/2 lg:block"
                style={{ animationDelay: '360ms' }}
                aria-hidden="true"
              />
            </div>

            <div className="relative">
              <div className="relative z-10 h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition-all duration-300 hover:border-amber-200 hover:shadow-md">
                <span className="text-lg font-black text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200/80 absolute top-5 right-5">
                  04
                </span>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                  <Gift className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-1">{t('home.step4Title')}</h3>
                <p className="text-xs text-slate-500 leading-relaxed text-justify">
                  {t('home.step4Desc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SERVICE PACKAGES */}
      <section className="relative border-t border-slate-200 bg-white py-16 md:py-24">
        <HomeGearBackground variant="packages" />
        <div className="container relative z-10">
          <ServicePackages
            packages={packages}
            loading={loading}
            hasMore={packagesHasMore}
            loadingMore={loadingMorePackages}
            loadMoreError={packagesLoadMoreError}
            onLoadMore={handleLoadMorePackages}
          />
        </div>
      </section>

      {/* 5. CUSTOMER REVIEWS */}
      <section className="py-16 md:py-24 bg-slate-50 border-t border-slate-200">
        <div className="container">
          <ReviewSection />
        </div>
      </section>

      {/* 6. TECHNICIAN TEAM */}
      <section className="py-16 md:py-24 bg-white border-t border-slate-200">
        <div className="container">
          <TechnicianGrid technicians={technicians} loading={loading} />
        </div>
      </section>
    </div>
  );
}
