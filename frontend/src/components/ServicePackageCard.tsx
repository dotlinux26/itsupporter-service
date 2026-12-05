import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2, Clock3, Image as ImageIcon } from 'lucide-react';
import type { ServicePackage } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useAuth } from '../context/AuthContext';

interface ServicePackageCardProps {
  pkg: ServicePackage;
  bookingLabel: string;
  inclusiveLabel: string;
  dragEnabled?: boolean;
}

export function getServicePackageFeatures(features?: string | string[] | null): string[] {
  if (!features) return [];
  if (Array.isArray(features)) return features.map((feature) => String(feature).trim()).filter(Boolean);

  try {
    const parsed: unknown = JSON.parse(features);
    if (Array.isArray(parsed)) return parsed.map((feature) => String(feature).trim()).filter(Boolean);
  } catch {
    // Plain-text feature lists are supported for older packages.
  }

  return features.split('\n').map((feature) => feature.trim()).filter(Boolean);
}

export function ServicePackageCard({
  pkg,
  bookingLabel,
  inclusiveLabel,
  dragEnabled = false,
}: ServicePackageCardProps) {
  const { i18n, t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const isEn = i18n.language?.startsWith('en');
  const packageName = isEn ? pkg.name_en || pkg.name : pkg.name;
  const packageDescription = isEn ? pkg.description_en || pkg.description : pkg.description;
  const packageFeatures = getServicePackageFeatures(isEn ? pkg.features_en || pkg.features : pkg.features);
  const bookingUrl = isAuthenticated
    ? `/booking?packageId=${pkg.id}`
    : `/login?redirect=/booking&packageId=${pkg.id}`;

  return (
    <article className={`group relative flex h-[500px] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md ${dragEnabled ? 'cursor-ew-resize active:cursor-grabbing' : ''}`}>
      <div className="relative block aspect-[2/1] w-full shrink-0 overflow-hidden bg-gradient-to-br from-orange-50 to-slate-100">
        {pkg.image ? (
          <img
            src={pkg.image}
            alt=""
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-orange-300">
            <ImageIcon className="h-10 w-10" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-5">
        <div className="mb-2 flex min-h-12 items-start justify-between gap-3">
          <h3 className="line-clamp-2 min-w-0 text-lg font-bold leading-6 text-slate-900">{packageName}</h3>
          <div className="shrink-0 text-right">
            <span className="block whitespace-nowrap text-lg font-extrabold text-orange-600">
              {pkg.price.toLocaleString(isEn ? 'en-US' : 'vi-VN')} {isEn ? 'VND' : 'đ'}
            </span>
            <span className="text-[10px] font-medium text-slate-400">{inclusiveLabel}</span>
          </div>
        </div>

        <div className="line-clamp-2 h-10 overflow-hidden text-xs leading-5 text-slate-600">
          <MarkdownRenderer content={packageDescription || ''} />
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-hidden border-t border-slate-100 pt-3">
          <ul className="space-y-2">
            {packageFeatures.slice(0, 4).map((feature, index) => (
              <li key={`${pkg.id}-${index}`} className="flex items-start gap-2 text-xs leading-4 text-slate-700">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                <span className="line-clamp-1">{feature}</span>
              </li>
            ))}
          </ul>
          {packageFeatures.length > 4 && (
            <p className="mt-2 pl-[1.375rem] text-[11px] font-medium text-slate-500">
              {isEn ? `+${packageFeatures.length - 4} more` : `+${packageFeatures.length - 4} tiện ích`}
            </p>
          )}
        </div>
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3">
        <div className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
          <Clock3 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>{t('packages.duration', { minutes: pkg.duration_minutes || 60 })}</span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={bookingUrl}
            className="relative z-20 inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-orange-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-500"
          >
            <span>{bookingLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </footer>
      <Link
        to={`/services/${pkg.id}`}
        className={`absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500 ${dragEnabled ? 'cursor-ew-resize active:cursor-grabbing' : ''}`}
        aria-label={isEn ? `View ${packageName} details` : `Xem chi tiết ${packageName}`}
      />
    </article>
  );
}
