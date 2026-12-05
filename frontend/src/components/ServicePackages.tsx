import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ServicePackage } from '@/types';
import { ServicePackageCard } from './ServicePackageCard';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

interface ServicePackagesProps {
  packages: ServicePackage[];
  loading: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  loadMoreError?: boolean;
  onLoadMore?: () => void;
}

export function ServicePackages({
  packages,
  loading,
  hasMore = false,
  loadingMore = false,
  loadMoreError = false,
  onLoadMore,
}: ServicePackagesProps) {
  const { t } = useTranslation();
  const {
    scrollRef: carouselRef,
    setScrollRef: setCarouselRef,
    hasOverflow: carouselHasOverflow,
    isDragging: carouselDragging,
    ...carouselDragHandlers
  } = useHorizontalDragScroll<HTMLDivElement>();

  const scrollPackages = (direction: -1 | 1) => {
    const carousel = carouselRef.current;
    if (!carousel) return;
    const cardWidth = carousel.firstElementChild?.getBoundingClientRect().width || 340;
    carousel.scrollBy({ left: direction * (cardWidth + 24), behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-full gap-6 overflow-hidden">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[500px] w-full max-w-[390px] shrink-0 animate-pulse rounded-2xl bg-slate-100 sm:w-[calc(50%_-_0.75rem)] xl:w-[calc(33.333333%_-_1rem)]"
          />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="mx-auto mb-8 max-w-3xl bg-white px-4 py-3 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
          {t('home.selectPackage')}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          {t('packages.subtitle')}
        </p>
      </div>

      <div className="mx-auto w-full max-w-full">
        {carouselHasOverflow && (
          <div className="mb-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => scrollPackages(-1)}
              aria-label={t('common.previous')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-300 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollPackages(1)}
              aria-label={t('common.next')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-300 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div
          ref={setCarouselRef}
          className={`no-scrollbar flex w-full max-w-full overscroll-x-contain gap-6 overflow-x-auto pb-3 ${
            carouselHasOverflow
              ? carouselDragging
                ? 'cursor-grabbing select-none'
                : 'cursor-ew-resize'
              : ''
          }`}
          {...carouselDragHandlers}
        >
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="w-full max-w-[390px] shrink-0 sm:w-[calc(50%_-_0.75rem)] xl:w-[calc(33.333333%_-_1rem)]"
            >
              <ServicePackageCard
                pkg={pkg}
                bookingLabel={t('packages.bookThisPackage')}
                inclusiveLabel={t('packages.allInclusive')}
                dragEnabled={carouselHasOverflow}
              />
            </div>
          ))}
        </div>
        {hasMore && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {loadMoreError && (
              <p role="alert" className="text-sm text-red-600">
                {t('pagination.loadMoreFailed')}
              </p>
            )}
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore || !onLoadMore}
              className="btn btn-outline inline-flex items-center gap-1.5 text-sm"
            >
              {loadingMore ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
              {loadingMore ? t('pagination.loading') : t('pagination.loadMore')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
