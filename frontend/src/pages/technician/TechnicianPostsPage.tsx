import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  CheckCircle2,
  Clock3,
  Crown,
  Loader2,
  Palette,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { technicianApi } from '../../api/client';
import { ZoomableImage } from '../../components/ImageModal';
import { technicianNameStyleClass } from '../../utils/technicianNameStyle';

type PostEffect = 'plain' | 'polaroid' | 'glow' | 'film';
type NameStyle = 'classic' | 'sunset' | 'ocean' | 'neon' | 'royal';

interface TechnicianPost {
  id: number;
  title: string;
  description: string | null;
  effect: PostEffect;
  is_hidden?: number;
  created_at: string;
  images: string[];
}

interface CommunityData {
  extra_enabled: number;
  posts_enabled: number;
  post_effects_enabled: number;
  post_max_images: number;
  post_cooldown_minutes: number;
  display_name_style: NameStyle;
  seconds_until_next_post: number;
  posts: TechnicianPost[];
}

const NAME_STYLES: Array<{ value: NameStyle; label: string; english: string }> = [
  { value: 'classic', label: 'Thanh lịch', english: 'Classic' },
  { value: 'sunset', label: 'Hoàng hôn', english: 'Sunset' },
  { value: 'ocean', label: 'Đại dương', english: 'Ocean' },
  { value: 'neon', label: 'Neon', english: 'Neon' },
  { value: 'royal', label: 'Hoàng gia', english: 'Royal' },
];

const POST_EFFECTS: Array<{ value: PostEffect; label: string; english: string; className: string }> = [
  { value: 'plain', label: 'Tối giản', english: 'Minimal', className: 'border-slate-200 bg-white' },
  { value: 'polaroid', label: 'Khung ảnh', english: 'Polaroid', className: 'border-white bg-white shadow-lg ring-1 ring-slate-200' },
  { value: 'glow', label: 'Ánh sáng', english: 'Glow', className: 'border-orange-200 bg-gradient-to-br from-orange-50 to-fuchsia-50 shadow-md shadow-orange-200/50' },
  { value: 'film', label: 'Cuộn phim', english: 'Film', className: 'border-slate-700 bg-slate-900 text-white' },
];

export function TechnicianPostsPage() {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [community, setCommunity] = useState<CommunityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingStyle, setSavingStyle] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [effect, setEffect] = useState<PostEffect>('plain');
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  useEffect(() => {
    loadCommunity();
  }, []);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsRemaining]);

  const loadCommunity = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await technicianApi.community();
      const data = response.data?.data as CommunityData;
      setCommunity(data);
      setSecondsRemaining(Number(data.seconds_until_next_post || 0));
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || (isEn ? 'Unable to load your photo wall.' : 'Không thể tải góc ảnh của bạn.'));
    } finally {
      setLoading(false);
    }
  };

  const handleFiles = (selectedFiles: FileList | null) => {
    setError('');
    const selected = Array.from(selectedFiles || []);
    const maxImages = community?.post_max_images || 1;
    if (selected.length > maxImages) {
      setError(isEn ? `Your current limit is ${maxImages} image(s) per post.` : `Giới hạn hiện tại là ${maxImages} ảnh mỗi bài.`);
      setFiles(selected.slice(0, maxImages));
      return;
    }
    setFiles(selected);
  };

  const handleNameStyle = async (style: NameStyle) => {
    if (!community) return;
    setSavingStyle(true);
    setError('');
    try {
      await technicianApi.updateNameStyle(style);
      setCommunity({ ...community, display_name_style: style });
      setSuccess(isEn ? 'Display name style updated.' : 'Đã cập nhật kiểu tên hiển thị.');
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || (isEn ? 'Unable to update the style.' : 'Không thể cập nhật kiểu chữ.'));
    } finally {
      setSavingStyle(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!files.length) {
      setError(isEn ? 'Choose at least one image.' : 'Vui lòng chọn ít nhất một ảnh.');
      return;
    }
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('effect', effect);
    files.forEach((file) => formData.append('images', file));

    setSubmitting(true);
    try {
      await technicianApi.createPost(formData);
      setTitle('');
      setDescription('');
      setEffect('plain');
      setFiles([]);
      setSuccess(isEn ? 'Your post is now on your public profile.' : 'Bài đăng đã xuất hiện trên hồ sơ công khai.');
      await loadCommunity();
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || (isEn ? 'Unable to publish this post.' : 'Không thể đăng bài. Vui lòng thử lại.'));
      const retryAfter = Number(requestError.response?.data?.error?.details?.seconds_remaining || 0);
      if (retryAfter > 0) setSecondsRemaining(retryAfter);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (post: TechnicianPost) => {
    const confirmed = window.confirm(isEn ? 'Delete this post and its images?' : 'Xóa bài đăng này cùng toàn bộ ảnh?');
    if (!confirmed) return;
    setDeletingId(post.id);
    setError('');
    try {
      await technicianApi.deletePost(post.id);
      setCommunity((current) => current ? { ...current, posts: current.posts.filter((item) => item.id !== post.id) } : current);
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || (isEn ? 'Unable to delete the post.' : 'Không thể xóa bài đăng.'));
    } finally {
      setDeletingId(null);
    }
  };

  const formatCooldown = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return minutes > 0 ? `${minutes}m ${String(remainingSeconds).padStart(2, '0')}s` : `${remainingSeconds}s`;
  };

  if (loading) {
    return (
      <div className="container max-w-5xl py-10">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-64 rounded bg-gray-200" />
          <div className="h-48 rounded-2xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (!community) {
    return <div className="container max-w-5xl py-10"><p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p></div>;
  }

  const canPost = Boolean(community.posts_enabled);
  const canUseEffects = Boolean(community.post_effects_enabled);
  return (
    <div className="container max-w-5xl space-y-8 py-6 sm:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800">
            <Camera className="h-4 w-4" /> {isEn ? 'TECHNICIAN PHOTO WALL' : 'GÓC ẢNH KỸ THUẬT VIÊN'}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {isEn ? 'Share your moments' : 'Chia sẻ khoảnh khắc của bạn'}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {isEn ? 'A simple photo wall for your work and interests. No comments, just your photos.' : 'Một góc ảnh nhỏ về công việc và sở thích. Không bình luận, chỉ có hình ảnh của bạn.'}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 shadow-sm sm:self-auto">
          <Clock3 className="h-4 w-4 text-orange-500" />
          {isEn ? 'Cooldown:' : 'Thời gian chờ:'} {community.post_cooldown_minutes} {isEn ? 'min' : 'phút'}
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />{success}</div>}

      {community.extra_enabled ? (
        <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-amber-100 p-2 text-amber-700"><Crown className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold text-slate-900">{isEn ? 'Extra name style' : 'Phong cách tên Extra'}</h2>
              <p className="mt-1 text-xs text-slate-600">{isEn ? 'Pick a preset; your name will use it on your public profile.' : 'Chọn một phong cách có sẵn để tên của bạn nổi bật trên hồ sơ công khai.'}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {NAME_STYLES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    disabled={savingStyle}
                    onClick={() => handleNameStyle(item.value)}
                    className={`rounded-xl border px-3 py-3 text-left transition hover:border-orange-300 hover:bg-white disabled:opacity-60 ${community.display_name_style === item.value ? 'border-orange-400 bg-white shadow-sm ring-2 ring-orange-100' : 'border-slate-200 bg-white/70'}`}
                  >
                    <span className={`block truncate text-sm font-extrabold ${technicianNameStyleClass(item.value)}`}>Nguyễn KTV</span>
                    <span className="mt-1 block text-[11px] text-slate-500">{isEn ? item.english : item.label}</span>
                  </button>
                ))}
              </div>
            </div>
            {savingStyle && <Loader2 className="h-4 w-4 animate-spin text-orange-600" />}
          </div>
        </section>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
          <Palette className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
          <p>{isEn ? 'Extra is not active. Your display name uses the classic style.' : 'Gói Extra chưa được bật. Tên hiển thị đang dùng kiểu mặc định.'}</p>
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <Plus className="h-5 w-5 text-orange-600" />
            <h2 className="text-lg font-bold text-slate-900">{isEn ? 'Create a post' : 'Tạo bài đăng'}</h2>
          </div>
          {!canPost ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {isEn ? 'Posting is currently disabled. Ask management to enable it for your account.' : 'Quyền đăng bài đang tắt. Hãy liên hệ quản lý để được bật tính năng này.'}
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="post-title" className="label">{isEn ? 'Title' : 'Tiêu đề'}</label>
                <input id="post-title" className="input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required placeholder={isEn ? 'A quick look at my setup' : 'Một góc nhỏ trong ngày'} />
                <p className="mt-1 text-right text-[11px] text-slate-400">{title.length}/80</p>
              </div>
              <div>
                <label htmlFor="post-description" className="label">{isEn ? 'Short description (optional)' : 'Mô tả ngắn (không bắt buộc)'}</label>
                <textarea id="post-description" className="input min-h-20 resize-y" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={240} placeholder={isEn ? 'Add a little context...' : 'Thêm một chút mô tả...'} />
                <p className="mt-1 text-right text-[11px] text-slate-400">{description.length}/240</p>
              </div>
              <div>
                <label className="label">{isEn ? 'Photos' : 'Ảnh'} <span className="font-normal text-slate-500">({isEn ? `up to ${community.post_max_images}` : `tối đa ${community.post_max_images} ảnh`})</span></label>
                <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-orange-300 hover:bg-orange-50/40">
                  <Upload className="h-6 w-6 text-orange-500" />
                  <span className="mt-2 text-sm font-semibold text-slate-700">{isEn ? 'Choose photos' : 'Chọn ảnh tải lên'}</span>
                  <span className="mt-1 text-[11px] text-slate-500">{isEn ? 'PNG, JPG, WEBP or GIF' : 'PNG, JPG, WEBP hoặc GIF'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" onChange={(event) => handleFiles(event.target.files)} disabled={submitting} />
                </label>
                {files.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {previewUrls.map((url, index) => (
                      <div key={url} className="relative aspect-square overflow-hidden rounded-lg border border-slate-200">
                        <img src={url} alt={files[index]?.name || ''} className="h-full w-full object-cover" />
                        <button type="button" aria-label={isEn ? 'Remove photo' : 'Bỏ ảnh'} onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))} className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white hover:bg-red-600">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {canUseEffects && (
                <div>
                  <label htmlFor="post-effect" className="label flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-orange-500" />{isEn ? 'Photo style' : 'Hiệu ứng bài đăng'}</label>
                  <select id="post-effect" className="input" value={effect} onChange={(event) => setEffect(event.target.value as PostEffect)}>
                    {POST_EFFECTS.map((item) => <option key={item.value} value={item.value}>{isEn ? item.english : item.label}</option>)}
                  </select>
                </div>
              )}
              {secondsRemaining > 0 && (
                <p className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  <Clock3 className="h-4 w-4 text-orange-500" />
                  {isEn ? `You can post again in ${formatCooldown(secondsRemaining)}.` : `Bạn có thể đăng bài tiếp sau ${formatCooldown(secondsRemaining)}.`}
                </p>
              )}
              <button type="submit" disabled={submitting || secondsRemaining > 0} className="btn btn-primary w-full py-3">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {submitting ? (isEn ? 'Publishing...' : 'Đang đăng...') : (isEn ? 'Publish post' : 'Đăng bài')}
              </button>
            </>
          )}
        </form>

        <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Camera className="h-5 w-5 text-orange-600" />{isEn ? 'Posting rules' : 'Quy định đăng bài'}</h2>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{isEn ? 'Images with an optional title and short description.' : 'Ảnh kèm tiêu đề và mô tả ngắn tùy chọn.'}</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{isEn ? `Up to ${community.post_max_images} photo(s) per post.` : `Tối đa ${community.post_max_images} ảnh trong một bài.`}</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{isEn ? `A ${community.post_cooldown_minutes}-minute gap between posts.` : `Mỗi bài đăng cách nhau ít nhất ${community.post_cooldown_minutes} phút.`}</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{isEn ? 'Posts are visible on your public technician profile. Comments are not available.' : 'Bài đăng hiển thị trên hồ sơ KTV công khai; không có bình luận.'}</li>
          </ul>
        </aside>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{isEn ? 'Your posts' : 'Bài đăng của bạn'}</h2>
            <p className="mt-1 text-xs text-slate-500">{isEn ? 'Manage or remove photos from your public profile.' : 'Quản lý hoặc xóa ảnh trên hồ sơ công khai của bạn.'}</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{community.posts.length}</span>
        </div>
        {community.posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            <Camera className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            {isEn ? 'No posts yet. Your photo wall is ready when you are.' : 'Chưa có bài đăng. Góc ảnh đang chờ bạn chia sẻ.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {community.posts.map((post) => {
              const style = POST_EFFECTS.find((item) => item.value === post.effect) || POST_EFFECTS[0];
              return (
                <article key={post.id} className={`overflow-hidden rounded-2xl border ${style.className}`}>
                  <div className={`grid ${post.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-0.5 bg-slate-200`}>
                    {post.images.map((image) => (
                      <div key={image} className="aspect-square min-w-0 overflow-hidden">
                        <ZoomableImage src={image} alt={post.title} className="h-full w-full object-cover" containerClassName="h-full w-full" title={post.title} caption={post.description || undefined} />
                      </div>
                    ))}
                  </div>
                  <div className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-bold">{post.title}</h3>
                        {post.is_hidden ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{isEn ? 'Hidden' : 'Đang ẩn'}</span> : null}
                      </div>
                      {post.description && <p className="mt-1 line-clamp-2 text-xs opacity-80">{post.description}</p>}
                      <time className="mt-2 block text-[10px] opacity-60">{new Date(post.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')}</time>
                    </div>
                    <button type="button" disabled={deletingId === post.id} onClick={() => handleDelete(post)} title={isEn ? 'Delete post' : 'Xóa bài đăng'} className="shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50">
                      {deletingId === post.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
