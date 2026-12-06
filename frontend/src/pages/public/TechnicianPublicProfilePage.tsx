import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';
import { GenerationBadge } from '../../components/GenerationBadge';
import { ZoomableImage } from '../../components/ImageModal';
import { TechnicianTypewriterText } from '../../components/TechnicianTypewriterText';
import {
  technicianNameInlineColor,
  technicianNameStyleClass,
  technicianTextAnimationClass,
  technicianTextCustomizationClass,
  technicianTextCustomizationStyle,
} from '../../utils/technicianNameStyle';
import { useSEO } from '../../hooks/useSEO';
import { cleanSeoText, getCanonicalUrl, getSeoImageUrl, SEO_ORIGIN } from '../../utils/seo';
import {
  Star,
  Check,
  CheckCircle2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Share2,
  Wrench,
  Award,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Pause,
  Play,
} from 'lucide-react';

const POSTS_PER_PAGE = 3;

interface PhotoWallImageCarouselProps {
  images: string[];
  title: string;
  caption?: string;
  activeIndex: number;
  isEn: boolean;
  onActiveIndexChange: (index: number) => void;
  onImageModalChange: (isOpen: boolean) => void;
}

function PhotoWallImageCarousel({
  images,
  title,
  caption,
  activeIndex,
  isEn,
  onActiveIndexChange,
  onImageModalChange,
}: PhotoWallImageCarouselProps) {
  const [direction, setDirection] = useState<'next' | 'previous'>('next');
  const [hasNavigated, setHasNavigated] = useState(false);
  const safeIndex = images.length > 0 ? activeIndex % images.length : 0;

  const changeImage = (step: -1 | 1) => {
    setDirection(step > 0 ? 'next' : 'previous');
    onActiveIndexChange((safeIndex + step + images.length) % images.length);
    setHasNavigated(true);
  };

  if (images.length === 0) {
    return <div className="flex aspect-square items-center justify-center bg-slate-100 text-xs text-slate-500">—</div>;
  }

  return (
    <div className="relative aspect-square overflow-hidden bg-slate-200">
      <div
        key={safeIndex}
        className={`absolute inset-0 ${
          hasNavigated ? `photo-gallery-image-${direction}` : ''
        }`}
      >
        <ZoomableImage
          src={images[safeIndex]}
          alt={title}
          className="h-full w-full object-cover"
          containerClassName="h-full w-full"
          title={title}
          caption={caption}
          onModalOpenChange={onImageModalChange}
        />
      </div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => changeImage(-1)}
            aria-label={isEn ? 'Previous photo' : 'Ảnh trước'}
            className="absolute left-2 top-1/2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-slate-950/65 text-white shadow-lg transition hover:bg-slate-950/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => changeImage(1)}
            aria-label={isEn ? 'Next photo' : 'Ảnh tiếp'}
            className="absolute right-2 top-1/2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-slate-950/65 text-white shadow-lg transition hover:bg-slate-950/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span
            className="absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-full bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white"
            aria-live="polite"
          >
            {safeIndex + 1} / {images.length}
          </span>
        </>
      )}
    </div>
  );
}

export function TechnicianPublicProfilePage() {
  const { alias } = useParams<{ alias: string }>();
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const navigate = useNavigate();

  const [tech, setTech] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seoLoadedAlias, setSeoLoadedAlias] = useState('');
  const profileRequestId = useRef(0);
  const [copied, setCopied] = useState(false);
  const [postsPage, setPostsPage] = useState(0);
  const [postsPageDirection, setPostsPageDirection] = useState<'next' | 'previous'>('next');
  const [photoWallPaused, setPhotoWallPaused] = useState(false);
  const photoWallPausedBeforeModal = useRef(false);
  const photoWallDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPage: number;
    wasPaused: boolean;
    isDragging: boolean;
  } | null>(null);
  const suppressPhotoWallClickRef = useRef(false);
  const [photoWallDragging, setPhotoWallDragging] = useState(false);
  const [postImageIndices, setPostImageIndices] = useState<Record<number, number>>({});

  const cleanAlias = alias ? alias.replace(/[./]+$/, '').trim() : '';

  useEffect(() => {
    if (!cleanAlias) return;
    setPostsPage(0);
    setPhotoWallPaused(false);
    setPostImageIndices({});
    loadProfile();
    return () => { profileRequestId.current += 1; };
  }, [cleanAlias]);

  const loadProfile = async () => {
    const requestId = ++profileRequestId.current;
    setLoading(true);
    setError('');
    try {
      const res = await publicApi.technicianProfile(cleanAlias);
      if (requestId !== profileRequestId.current) return;
      setTech(res.data?.data);
    } catch (err: any) {
      if (requestId !== profileRequestId.current) return;
      setError(
        err.response?.data?.error?.message ||
        (isEn ? 'Technician profile not found or inactive.' : 'Không tìm thấy hồ sơ kỹ thuật viên hoặc tài khoản tạm dừng.')
      );
    } finally {
      if (requestId === profileRequestId.current) {
        setLoading(false);
        setSeoLoadedAlias(cleanAlias);
      }
    }
  };

  const seoResolved = !loading && seoLoadedAlias === cleanAlias;
  const seoTech = seoResolved && !error ? tech : null;
  const seoName = cleanSeoText(seoTech?.name);
  const seoDescription = cleanSeoText(seoTech?.bio, 160)
    || (isEn
      ? 'View the technician profile, service posts and customer reviews at IT Supporter HaUI.'
      : 'Xem hồ sơ kỹ thuật viên, bài đăng dịch vụ và đánh giá khách hàng tại IT Supporter HaUI.');
  const seoSlug = encodeURIComponent(String(seoTech?.alias || seoTech?.id || cleanAlias));
  const canonical = getCanonicalUrl(`/ktv/${seoSlug}`);
  const ogImageUrl = seoTech
    ? `${SEO_ORIGIN}/api/public/ktv/${seoSlug}/og-image`
    : getSeoImageUrl('/logo_bo3goc.png');

  useSEO({
    title: seoTech
      ? `${seoName} | ${isEn ? 'Technician' : 'Kỹ thuật viên'} IT Supporter HaUI`
      : `${isEn ? 'Technician profile' : 'Hồ sơ kỹ thuật viên'} | IT Supporter HaUI`,
    description: seoDescription,
    canonical,
    ogImage: ogImageUrl,
    ogImageAlt: seoTech
      ? `${seoName} | ${isEn ? 'Technician' : 'Kỹ thuật viên'} IT Supporter HaUI`
      : 'IT Supporter HaUI',
    ogImageWidth: seoTech ? 1200 : undefined,
    ogImageHeight: seoTech ? 630 : undefined,
    ogType: seoTech ? 'profile' : 'website',
    noIndex: seoResolved && (Boolean(error) || !tech),
    jsonLd: seoTech ? {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: seoName,
      description: seoDescription,
      inLanguage: isEn ? 'en' : 'vi',
      isPartOf: { '@id': 'https://itsupporter.io.vn/#website' },
      mainEntity: {
        '@type': 'Person',
        '@id': `${canonical}#person`,
        name: seoName,
        url: canonical,
        description: seoDescription,
        image: seoTech.avatar_url ? getSeoImageUrl(seoTech.avatar_url) : undefined,
        jobTitle: isEn ? 'Technician' : 'Kỹ thuật viên',
        affiliation: { '@id': 'https://itsupporter.io.vn/#organization' },
      },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isEn ? 'Home' : 'Trang chủ', item: 'https://itsupporter.io.vn/' },
          { '@type': 'ListItem', position: 2, name: seoName, item: canonical },
        ],
      },
    } : undefined,
  });

  const publicPosts = Array.isArray(tech?.posts) ? tech.posts : [];
  const postsPageCount = Math.ceil(publicPosts.length / POSTS_PER_PAGE);
  const visiblePosts = publicPosts.slice(
    postsPage * POSTS_PER_PAGE,
    (postsPage + 1) * POSTS_PER_PAGE,
  );

  const changePostsPage = (nextPage: number) => {
    if (nextPage < 0 || nextPage >= postsPageCount) return;
    setPostsPageDirection(nextPage > postsPage ? 'next' : 'previous');
    setPhotoWallPaused(true);
    setPostsPage(nextPage);
  };

  const handlePhotoWallPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      postsPageCount < 2 ||
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      (event.target instanceof Element && event.target.closest('button, a, input, textarea, select, [role="button"]'))
    ) return;

    photoWallDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPage: postsPage,
      wasPaused: photoWallPaused,
      isDragging: false,
    };
  };

  const handlePhotoWallPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = photoWallDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.isDragging) {
      if (Math.abs(deltaX) < 8 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      drag.isDragging = true;
      setPhotoWallDragging(true);
      setPhotoWallPaused(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    event.preventDefault();
  };

  const finishPhotoWallDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    shouldChangePage: boolean,
  ) => {
    const drag = photoWallDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    photoWallDragRef.current = null;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    const nextPage = drag.startPage + (deltaX < 0 ? 1 : -1);
    const shouldNavigate =
      shouldChangePage &&
      Math.abs(deltaX) >= 56 &&
      Math.abs(deltaX) > Math.abs(deltaY) * 1.25 &&
      nextPage >= 0 &&
      nextPage < postsPageCount;
    if (!drag.isDragging && !shouldNavigate) return;

    setPhotoWallDragging(false);
    suppressPhotoWallClickRef.current = true;
    window.setTimeout(() => {
      suppressPhotoWallClickRef.current = false;
    }, 0);

    if (shouldNavigate) {
      changePostsPage(nextPage);
    } else {
      setPhotoWallPaused(drag.wasPaused);
    }
  };

  const handlePhotoWallPointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = photoWallDragRef.current;
    if (drag && drag.pointerId === event.pointerId && !drag.isDragging) {
      photoWallDragRef.current = null;
    }
  };

  const handlePhotoModalChange = (isOpen: boolean) => {
    if (isOpen) {
      photoWallPausedBeforeModal.current = photoWallPaused;
      setPhotoWallPaused(true);
    } else {
      setPhotoWallPaused(photoWallPausedBeforeModal.current);
    }
  };

  const renderPostCard = (post: any, index: number, postCount: number) => {
    const postEffectClasses: Record<string, string> = {
      plain: 'border-slate-200 bg-slate-50',
      polaroid: 'border-white bg-white shadow-md ring-1 ring-slate-200',
      glow: 'border-orange-200 bg-gradient-to-br from-orange-50 to-fuchsia-50 shadow-md shadow-orange-200/50',
      film: 'border-slate-700 bg-slate-900 text-white',
    };
    const postImages: string[] = Array.isArray(post.images) ? post.images : [];

    return (
      <article
        key={post.id}
        style={{
          animationDuration: `${postCount * 5}s`,
          animationDelay: `${-index * 5}s`,
        }}
        className={`photo-wall-card overflow-hidden rounded-2xl border ${postEffectClasses[post.effect] || postEffectClasses.plain}`}
      >
        <PhotoWallImageCarousel
          images={postImages}
          title={post.title}
          caption={post.description || undefined}
          activeIndex={postImageIndices[post.id] || 0}
          isEn={Boolean(isEn)}
          onActiveIndexChange={(index) => setPostImageIndices((current) => ({ ...current, [post.id]: index }))}
          onImageModalChange={handlePhotoModalChange}
        />
        <div className="flex h-24 flex-col p-3">
          <h3
            className={`line-clamp-1 text-sm font-bold ${technicianTextAnimationClass(post.title_animation, post.title_soft_shadow, post.title_typing)} ${technicianTextCustomizationClass(post.title_soft_shadow, post.title_animation)}`}
            style={{
              color: post.title_color || undefined,
              ...technicianTextCustomizationStyle({
                fontFamily: post.title_font_family,
                outlineColor: post.title_outline_color,
                outlineWidth: post.title_outline_width,
                brightness: post.title_brightness,
                glowBlur: post.title_glow_blur,
              }),
            }}
          >
            {post.title_typing ? <TechnicianTypewriterText text={post.title} /> : post.title}
          </h3>
          {post.description && <p className="mt-1 line-clamp-2 text-xs text-current opacity-80">{post.description}</p>}
          <time className="mt-auto block text-[10px] opacity-60">
            {new Date(post.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')}
          </time>
        </div>
      </article>
    );
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Parse public profile skills and article if JSON
  let skills: string[] = [];
  let articleMarkdown = '';

  if (tech?.public_profile) {
    try {
      const parsed = JSON.parse(tech.public_profile);
      if (parsed && typeof parsed === 'object') {
        skills = Array.isArray(parsed.skills) ? parsed.skills : [];
        articleMarkdown = parsed.article || parsed.markdown || parsed.content || '';
      } else {
        articleMarkdown = String(parsed);
      }
    } catch {
      articleMarkdown = tech.public_profile;
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 py-16 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500 font-medium">
            {isEn ? 'Loading technician profile...' : 'Đang tải thông tin kỹ thuật viên...'}
          </p>
        </div>
      </div>
    );
  }

  if (error || !tech) {
    return (
      <div className="min-h-screen bg-slate-50 py-16 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto border border-rose-100">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">
            {isEn ? 'Profile Not Found' : 'Không tìm thấy Kỹ thuật viên'}
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {error || (isEn ? 'The requested technician profile does not exist.' : 'Đường dẫn kỹ thuật viên không chính xác hoặc đã thay đổi.')}
          </p>
          <div className="pt-2">
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              <span>{isEn ? 'Browse Services' : 'Xem các dịch vụ IT'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 sm:py-12">
      <div className="container max-w-4xl mx-auto px-4 space-y-6">
        {/* Profile Header Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs relative overflow-hidden">
          {/* Subtle decorative background gradient */}
          <div className="absolute top-0 right-0 w-80 h-40 bg-gradient-to-bl from-orange-100/60 via-amber-50/30 to-transparent rounded-bl-full pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
            <div className="relative">
              <Avatar
                src={tech.avatar_url}
                name={tech.name}
                size={96}
                className="ring-4 ring-orange-100 shadow-md"
              />
              <div
                className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-500 border-2 border-white rounded-full flex items-center justify-center text-white"
                title={isEn ? 'Verified Technician' : 'Kỹ thuật viên chính thức'}
              >
                <Check className="h-5 w-5" strokeWidth={3} />
              </div>
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="space-y-2">
                <h1
                  className={`overflow-visible py-1 text-2xl leading-[1.35] font-black tracking-tight sm:text-3xl ${technicianNameStyleClass(tech.display_name_style, tech.display_name_color, tech.display_name_animation, tech.display_name_soft_shadow, tech.display_name_typing)} ${technicianTextCustomizationClass(tech.display_name_soft_shadow, tech.display_name_animation)}`}
                  style={{
                    color: technicianNameInlineColor(tech.display_name_style, tech.display_name_color, tech.display_name_animation),
                    ...technicianTextCustomizationStyle({
                      fontFamily: tech.display_name_font_family,
                      outlineColor: tech.display_name_outline_color,
                      outlineWidth: tech.display_name_outline_width,
                      brightness: tech.display_name_brightness,
                      glowBlur: tech.display_name_glow_blur,
                    }),
                  }}
                >
                  {tech.display_name_typing ? <TechnicianTypewriterText text={tech.name} /> : tech.name}
                </h1>
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                  <GenerationBadge name={tech.generation_tag_name} />
                  {tech.alias && (
                    <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-2 text-[9px] font-mono font-semibold text-orange-700">
                      @{tech.alias}
                    </span>
                  )}
                  <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 text-[9px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    {isEn ? 'Certified Tech · IT Supporter' : 'KTV Chính thức · IT Supporter'}
                  </span>
                </div>
              </div>

              {tech.bio && (
                <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                  {tech.bio}
                </p>
              )}

              {/* Stats Bar */}
              <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-4 sm:gap-6 text-xs text-slate-600">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <div className="flex text-amber-500">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(Number(tech.rating || 5))
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-amber-600 font-extrabold">{Number(tech.rating || 5).toFixed(1)}</span>
                  <span className="text-slate-400 font-normal">({tech.rating_count || 0} {isEn ? 'reviews' : 'đánh giá'})</span>
                </div>

                <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                  <Wrench className="w-4 h-4 text-orange-600" />
                  <span>{tech.completed_orders_count || 0} {isEn ? 'completed jobs' : 'ca hoàn thành'}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-col sm:flex-col gap-2.5 w-full sm:w-auto mt-2 sm:mt-0">
              <button
                type="button"
                onClick={() => navigate(`/booking?techId=${tech.id}`)}
                className="w-full sm:w-auto px-5 py-3 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md shadow-orange-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>{isEn ? 'Book With This Tech' : 'Đặt lịch với KTV này'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4 text-slate-600" />}
                <span>{copied ? (isEn ? 'Link Copied!' : 'Đã sao chép link!') : (isEn ? 'Share Profile' : 'Chia sẻ trang')}</span>
              </button>
            </div>
          </div>

          {/* Skills / Specializations tags */}
          {skills.length > 0 && (
            <div className="mt-6 pt-6 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-primary" />
                <span>{isEn ? 'Specializations & Skills' : 'Chuyên môn & Kỹ năng nổi bật'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold border border-slate-200"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Detailed Article / Introduction if available */}
        {articleMarkdown && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              <span>{isEn ? 'About the Technician' : 'Giới thiệu chi tiết & Kinh nghiệm'}</span>
            </h2>
            <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed">
              <MarkdownRenderer content={articleMarkdown} />
            </div>
          </div>
        )}

        {publicPosts.length > 0 && (
          <section className="photo-wall-section space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isEn ? 'Photo Wall' : 'Góc ảnh của kỹ thuật viên'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEn ? 'Moments and projects shared by the technician.' : 'Khoảnh khắc và hình ảnh được chia sẻ bởi kỹ thuật viên.'}
                </p>
              </div>
              <div className="inline-flex items-center gap-2">
                {visiblePosts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPhotoWallPaused((paused) => !paused)}
                    aria-label={photoWallPaused
                      ? (isEn ? 'Resume photo wall' : 'Tiếp tục chạy góc ảnh')
                      : (isEn ? 'Pause photo wall' : 'Dừng góc ảnh')}
                    aria-pressed={photoWallPaused}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-orange-300 hover:text-orange-600"
                  >
                    {photoWallPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  </button>
                )}
                {postsPageCount > 1 && (
                  <div
                    className="inline-flex items-center gap-2"
                    role="group"
                    aria-label={isEn ? 'Photo wall pages' : 'Các trang góc ảnh'}
                  >
                    <button
                      type="button"
                      onClick={() => changePostsPage(postsPage - 1)}
                      disabled={postsPage === 0}
                      aria-label={isEn ? 'Previous posts' : 'Bài đăng trước'}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-orange-300 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-12 text-center text-xs font-semibold tabular-nums text-slate-500" aria-live="polite">
                      {postsPage + 1} / {postsPageCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => changePostsPage(postsPage + 1)}
                      disabled={postsPage >= postsPageCount - 1}
                      aria-label={isEn ? 'Next posts' : 'Bài đăng tiếp'}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-orange-300 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div
              key={postsPage}
              className={`photo-wall-viewport photo-wall-viewport-count-${visiblePosts.length} ${
                postsPageCount > 1
                  ? photoWallDragging
                    ? 'cursor-grabbing select-none'
                    : 'cursor-grab'
                  : ''
              } ${
                postsPageDirection === 'next' ? 'photo-gallery-page-next' : 'photo-gallery-page-previous'
              }`}
              onPointerDown={handlePhotoWallPointerDown}
              onPointerMove={handlePhotoWallPointerMove}
              onPointerUp={(event) => finishPhotoWallDrag(event, true)}
              onPointerCancel={(event) => finishPhotoWallDrag(event, false)}
              onPointerLeave={handlePhotoWallPointerLeave}
              onClickCapture={(event) => {
                if (!suppressPhotoWallClickRef.current) return;
                event.preventDefault();
                event.stopPropagation();
                suppressPhotoWallClickRef.current = false;
              }}
              onDragStartCapture={(event) => {
                if (postsPageCount > 1) event.preventDefault();
              }}
            >
              <div
                className={`photo-wall-track ${photoWallPaused ? 'photo-wall-track-paused' : ''}`}
              >
                <div className={`photo-wall-sequence photo-wall-sequence-count-${visiblePosts.length}`}>
                  {visiblePosts.map((post: any, index: number) => renderPostCard(post, index, visiblePosts.length))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Customer Reviews Section */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                <span>{isEn ? 'Customer Reviews' : 'Đánh giá từ khách hàng thực tế'}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn ? 'Genuine feedback from completed service appointments' : 'Phản hồi thực tế từ các ca sửa chữa đã hoàn thành'}
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 bg-amber-50 text-amber-800 rounded-xl border border-amber-200">
              {tech.reviews?.length || 0} {isEn ? 'Reviews' : 'Nhận xét'}
            </span>
          </div>

          {!tech.reviews || tech.reviews.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200/60 text-slate-400 space-y-2">
              <Star className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-medium">
                {isEn ? 'No customer reviews yet for this technician.' : 'Chưa có lượt đánh giá nào cho kỹ thuật viên này.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {tech.reviews.map((rev: any) => (
                <div
                  key={rev.id}
                  className="p-4 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/70 transition space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-orange-100 text-orange-700 font-bold text-xs flex items-center justify-center">
                        {rev.customer_name ? rev.customer_name[0] : 'K'}
                      </div>
                      <div>
                        <span className="font-bold text-xs text-slate-800 block">
                          {rev.customer_name}
                        </span>
                        <span className="text-[10px] text-slate-400 block font-mono">
                          {rev.package_name}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= rev.rating
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-slate-400 font-mono">
                        {rev.created_at ? new Date(rev.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN') : ''}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap pl-9">
                    {rev.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
