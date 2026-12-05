import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../api/client';
import { Avatar } from './Avatar';
import { MarkdownRenderer } from './MarkdownRenderer';
import { Star, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

interface PublicReview {
  id: number;
  order_id: number;
  rating: number;
  content: string;
  created_at: string;
  order_code: string;
  package_name: string;
  customer_name: string;
  technician_name: string | null;
}

export function ReviewSection() {
  const { t, i18n } = useTranslation();
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const {
    scrollRef: reviewsRef,
    setScrollRef: setReviewsRef,
    hasOverflow: reviewsHaveOverflow,
    isDragging: reviewsDragging,
    ...reviewsDragHandlers
  } = useHorizontalDragScroll<HTMLDivElement>({ preventPageScrollAtEdges: true });

  const scrollReviews = (direction: -1 | 1) => {
    const container = reviewsRef.current;
    if (!container) return;
    const cardWidth = container.firstElementChild?.getBoundingClientRect().width || 440;
    container.scrollBy({ left: direction * (cardWidth + 24), behavior: 'smooth' });
  };

  const fetchReviews = async (currentOffset: number, append = false) => {
    try {
      if (append) setLoadingMore(true);
      else setLoading(true);

      const res = await publicApi.reviews({ limit: 10, offset: currentOffset });
      const fetched: PublicReview[] = res.data.data || [];
      const more = res.data.hasMore ?? false;

      if (append) {
        setReviews((prev) => [...prev, ...fetched]);
      } else {
        setReviews(fetched);
      }
      setHasMore(more);
      setOffset(currentOffset + fetched.length);
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchReviews(0, false);
  }, []);

  const handleLoadMore = () => {
    fetchReviews(offset, true);
  };

  return (
    <div>
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-text">{t('home.customerReviews')}</h2>
          <p className="text-sm text-text-secondary mt-1">
            {t('home.reviewsSubtitle')}
          </p>
        </div>
        {!loading && reviewsHaveOverflow && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => scrollReviews(-1)}
              aria-label={t('common.previous')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-300 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollReviews(1)}
              aria-label={t('common.next')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-300 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="no-scrollbar flex gap-6 overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 w-[calc(100vw-3rem)] max-w-[440px] shrink-0 animate-pulse rounded-xl bg-gray-100" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="card p-10 text-center text-text-secondary">
          <p className="text-base font-semibold text-gray-700">{t('home.noReviewsYet')}</p>
          <p className="text-sm text-gray-500 mt-1">{t('home.noReviewsDesc')}</p>
        </div>
      ) : (
        <>
          <div
            ref={setReviewsRef}
            className={`no-scrollbar flex touch-pan-x overscroll-contain gap-6 overflow-x-auto pb-3 ${
              reviewsHaveOverflow
                ? reviewsDragging
                  ? 'cursor-grabbing select-none'
                  : 'cursor-grab active:cursor-grabbing'
                : ''
            }`}
            {...reviewsDragHandlers}
          >
            {reviews.map((review) => (
              <div key={review.id} className="card flex w-[calc(100vw-3rem)] max-w-[440px] shrink-0 flex-col justify-between border border-border p-5 transition-shadow hover:shadow-md">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={review.customer_name} size={34} />
                      <div>
                        <div className="text-sm font-semibold text-text">{review.customer_name}</div>
                        <div className="text-xs text-text-muted">
                          {new Date(review.created_at).toLocaleDateString(i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-4 h-4 ${i < review.rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`}
                        />
                      ))}
                    </div>
                  </div>

                  <MarkdownRenderer content={review.content} className="text-sm line-clamp-4" />
                </div>

                <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
                  <span className="font-medium text-orange-600 bg-orange-50 px-2 py-0.5 rounded">
                    {review.package_name}
                  </span>
                  {review.technician_name && (
                    <span>{t('orders.technician')}: <strong className="text-gray-700">{review.technician_name}</strong></span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {hasMore && (
            <div className="mt-8 text-center">
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="btn btn-outline inline-flex items-center gap-1.5 text-sm"
              >
                {loadingMore ? (
                  <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                {t('pagination.loadMore')} ({t('home.olderReviews')})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}