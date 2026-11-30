import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  CheckCircle2,
  Clock3,
  Crown,
  Loader2,
  Palette,
  Pencil,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { technicianApi } from '../../api/client';
import { ZoomableImage } from '../../components/ImageModal';
import { TechnicianTextStyleEditor } from '../../components/TechnicianTextStyleEditor';
import { TechnicianTypewriterText } from '../../components/TechnicianTypewriterText';
import {
  defaultTechnicianNameColor,
  technicianNameInlineColor,
  technicianNameStyleClass,
  technicianTextAnimationClass,
  technicianTextCustomizationClass,
  technicianTextCustomizationStyle,
  type TechnicianTextAnimation,
  type TechnicianTextFontFamily,
} from '../../utils/technicianNameStyle';

type PostEffect = 'plain' | 'polaroid' | 'glow' | 'film';
type NameStyle = 'classic' | 'sunset' | 'ocean' | 'neon' | 'royal';

interface TechnicianPost {
  id: number;
  title: string;
  description: string | null;
  effect: PostEffect;
  title_color: string | null;
  title_animation: TechnicianTextAnimation;
  title_font_family: TechnicianTextFontFamily;
  title_outline_color: string;
  title_outline_width: number;
  title_brightness: number;
  title_soft_shadow: number;
  title_typing: number;
  title_glow_blur: number;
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
  display_name_color: string | null;
  display_name_animation: TechnicianTextAnimation;
  display_name_font_family: TechnicianTextFontFamily;
  display_name_outline_color: string;
  display_name_outline_width: number;
  display_name_brightness: number;
  display_name_soft_shadow: number;
  display_name_typing: number;
  display_name_glow_blur: number;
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
  const isEn = Boolean(i18n.language?.startsWith('en'));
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
  const [titleColor, setTitleColor] = useState('');
  const [titleAnimation, setTitleAnimation] = useState<TechnicianTextAnimation>('none');
  const [titleFontFamily, setTitleFontFamily] = useState<TechnicianTextFontFamily>('default');
  const [titleOutlineColor, setTitleOutlineColor] = useState('#ffffff');
  const [titleOutlineWidth, setTitleOutlineWidth] = useState(0);
  const [titleBrightness, setTitleBrightness] = useState(100);
  const [titleSoftShadow, setTitleSoftShadow] = useState(false);
  const [titleTyping, setTitleTyping] = useState(false);
  const [titleGlowBlur, setTitleGlowBlur] = useState(12);
  const [nameColor, setNameColor] = useState('');
  const [nameAnimation, setNameAnimation] = useState<TechnicianTextAnimation>('none');
  const [nameFontFamily, setNameFontFamily] = useState<TechnicianTextFontFamily>('default');
  const [nameOutlineColor, setNameOutlineColor] = useState('#ffffff');
  const [nameOutlineWidth, setNameOutlineWidth] = useState(0);
  const [nameBrightness, setNameBrightness] = useState(100);
  const [nameSoftShadow, setNameSoftShadow] = useState(false);
  const [nameTyping, setNameTyping] = useState(false);
  const [nameGlowBlur, setNameGlowBlur] = useState(12);
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [editingPost, setEditingPost] = useState<TechnicianPost | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editEffect, setEditEffect] = useState<PostEffect>('plain');
  const [editTitleColor, setEditTitleColor] = useState('');
  const [editTitleAnimation, setEditTitleAnimation] = useState<TechnicianTextAnimation>('none');
  const [editTitleFontFamily, setEditTitleFontFamily] = useState<TechnicianTextFontFamily>('default');
  const [editTitleOutlineColor, setEditTitleOutlineColor] = useState('#ffffff');
  const [editTitleOutlineWidth, setEditTitleOutlineWidth] = useState(0);
  const [editTitleBrightness, setEditTitleBrightness] = useState(100);
  const [editTitleSoftShadow, setEditTitleSoftShadow] = useState(false);
  const [editTitleTyping, setEditTitleTyping] = useState(false);
  const [editTitleGlowBlur, setEditTitleGlowBlur] = useState(12);
  const [editFiles, setEditFiles] = useState<File[]>([]);
  const [editPreviewUrls, setEditPreviewUrls] = useState<string[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [updatingPostId, setUpdatingPostId] = useState<number | null>(null);

  useEffect(() => {
    loadCommunity();
  }, []);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => {
    const urls = editFiles.map((file) => URL.createObjectURL(file));
    setEditPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [editFiles]);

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
      setNameColor(data.display_name_color || '');
      setNameAnimation(data.display_name_animation || 'none');
      setNameFontFamily(data.display_name_font_family || 'default');
      setNameOutlineColor(data.display_name_outline_color || '#ffffff');
      setNameOutlineWidth(Number(data.display_name_outline_width || 0));
      setNameBrightness(Number(data.display_name_brightness || 100));
      setNameSoftShadow(Boolean(data.display_name_soft_shadow));
      setNameTyping(Boolean(data.display_name_typing));
      setNameGlowBlur(Number(data.display_name_glow_blur ?? 12));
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
    if (!selected.length) return;

    const maxImages = community?.post_max_images ?? 1;
    const combined = [...files, ...selected];
    if (combined.length > maxImages) {
      setError(
        isEn
          ? `This post allows up to ${maxImages} photos. The selection has been limited to ${maxImages}.`
          : `Mỗi bài tối đa ${maxImages} ảnh. Danh sách đã được giới hạn ở ${maxImages} ảnh.`,
      );
      setFiles(combined.slice(0, maxImages));
      return;
    }
    setFiles(combined);
  };

  const handleDropFiles = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDraggingFiles(false);
    handleFiles(event.dataTransfer.files);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLLabelElement>) => {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setIsDraggingFiles(false);
    }
  };

  const handleNameStyle = async (
    style: NameStyle,
    changes: {
      color?: string | null;
      animation?: TechnicianTextAnimation;
      fontFamily?: TechnicianTextFontFamily;
      outlineColor?: string;
      outlineWidth?: number;
      brightness?: number;
      softShadow?: boolean;
      typing?: boolean;
      glowBlur?: number;
    } = {},
  ) => {
    if (!community) return;
    const nextColor = changes.color === undefined ? community.display_name_color : changes.color;
    const nextAnimation = changes.animation ?? community.display_name_animation;
    const nextFontFamily = changes.fontFamily ?? community.display_name_font_family;
    const nextOutlineColor = changes.outlineColor ?? community.display_name_outline_color;
    const nextOutlineWidth = changes.outlineWidth ?? community.display_name_outline_width;
    const nextBrightness = changes.brightness ?? community.display_name_brightness;
    const nextSoftShadow = changes.softShadow ?? Boolean(community.display_name_soft_shadow);
    const nextTyping = changes.typing ?? Boolean(community.display_name_typing);
    const nextGlowBlur = changes.glowBlur ?? community.display_name_glow_blur;
    setSavingStyle(true);
    setError('');
    try {
      await technicianApi.updateNameStyle(style, {
        color: nextColor,
        animation: nextAnimation,
        font_family: nextFontFamily,
        outline_color: nextOutlineColor,
        outline_width: nextOutlineWidth,
        brightness: nextBrightness,
        soft_shadow: nextSoftShadow,
        typing: nextTyping,
        glow_blur: nextGlowBlur,
      });
      setCommunity({
        ...community,
        display_name_style: style,
        display_name_color: nextColor,
        display_name_animation: nextAnimation,
        display_name_font_family: nextFontFamily,
        display_name_outline_color: nextOutlineColor,
        display_name_outline_width: nextOutlineWidth,
        display_name_brightness: nextBrightness,
        display_name_soft_shadow: Number(nextSoftShadow),
        display_name_typing: Number(nextTyping),
        display_name_glow_blur: nextGlowBlur,
      });
      setNameColor(nextColor || '');
      setNameAnimation(nextAnimation);
      setNameFontFamily(nextFontFamily);
      setNameOutlineColor(nextOutlineColor);
      setNameOutlineWidth(nextOutlineWidth);
      setNameBrightness(nextBrightness);
      setNameSoftShadow(nextSoftShadow);
      setNameTyping(nextTyping);
      setNameGlowBlur(nextGlowBlur);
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
    formData.append('title_color', community?.post_effects_enabled ? titleColor : '');
    formData.append('title_animation', community?.post_effects_enabled ? titleAnimation : 'none');
    if (community?.post_effects_enabled) {
      formData.append('title_font_family', titleFontFamily);
      formData.append('title_outline_color', titleOutlineColor);
      formData.append('title_outline_width', String(titleOutlineWidth));
      formData.append('title_brightness', String(titleBrightness));
      formData.append('title_soft_shadow', String(titleSoftShadow));
      formData.append('title_typing', String(titleTyping));
      formData.append('title_glow_blur', String(titleGlowBlur));
    }
    files.forEach((file) => formData.append('images', file));

    setSubmitting(true);
    try {
      await technicianApi.createPost(formData);
      setTitle('');
      setDescription('');
      setEffect('plain');
      setTitleColor('');
      setTitleAnimation('none');
      setTitleFontFamily('default');
      setTitleOutlineColor('#ffffff');
      setTitleOutlineWidth(0);
      setTitleBrightness(100);
      setTitleSoftShadow(false);
      setTitleTyping(false);
      setTitleGlowBlur(12);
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

  const handleStartEdit = (post: TechnicianPost) => {
    setError('');
    setEditingPost(post);
    setEditTitle(post.title);
    setEditDescription(post.description || '');
    setEditEffect(post.effect);
    setEditTitleColor(post.title_color || '');
    setEditTitleAnimation(post.title_animation || 'none');
    setEditTitleFontFamily(post.title_font_family || 'default');
    setEditTitleOutlineColor(post.title_outline_color || '#ffffff');
    setEditTitleOutlineWidth(Number(post.title_outline_width || 0));
    setEditTitleBrightness(Number(post.title_brightness || 100));
    setEditTitleSoftShadow(Boolean(post.title_soft_shadow));
    setEditTitleTyping(Boolean(post.title_typing));
    setEditTitleGlowBlur(Number(post.title_glow_blur ?? 12));
    setEditFiles([]);
  };

  const handleEditFiles = (selectedFiles: FileList | null) => {
    setError('');
    const selected = Array.from(selectedFiles || []);
    const maxImages = community?.post_max_images || 1;
    if (selected.length > maxImages) {
      setError(isEn ? `Your current limit is ${maxImages} image(s) per post.` : `Giới hạn hiện tại là ${maxImages} ảnh mỗi bài.`);
      setEditFiles(selected.slice(0, maxImages));
      return;
    }
    setEditFiles(selected);
  };

  const handleUpdatePost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingPost) return;
    setUpdatingPostId(editingPost.id);
    setError('');
    setSuccess('');

    const formData = new FormData();
    formData.append('title', editTitle);
    formData.append('description', editDescription);
    if (community?.post_effects_enabled) {
      formData.append('effect', editEffect);
      formData.append('title_color', editTitleColor);
      formData.append('title_animation', editTitleAnimation);
      formData.append('title_font_family', editTitleFontFamily);
      formData.append('title_outline_color', editTitleOutlineColor);
      formData.append('title_outline_width', String(editTitleOutlineWidth));
      formData.append('title_brightness', String(editTitleBrightness));
      formData.append('title_soft_shadow', String(editTitleSoftShadow));
      formData.append('title_typing', String(editTitleTyping));
      formData.append('title_glow_blur', String(editTitleGlowBlur));
    }
    editFiles.forEach((file) => formData.append('images', file));

    try {
      const response = await technicianApi.updatePost(editingPost.id, formData);
      const updatedPost = response.data?.data as TechnicianPost | undefined;
      if (!updatedPost || !Array.isArray(updatedPost.images)) {
        throw new Error('The server returned an invalid updated post.');
      }
      setCommunity((current) => current
        ? { ...current, posts: current.posts.map((post) => post.id === updatedPost.id ? updatedPost : post) }
        : current);
      setEditingPost(null);
      setEditFiles([]);
      setSuccess(isEn ? 'Post updated.' : 'Đã cập nhật bài đăng.');
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || (isEn ? 'Unable to update the post.' : 'Không thể cập nhật bài đăng.'));
    } finally {
      setUpdatingPostId(null);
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
          <div className="min-w-0">
            <div className="flex flex-col items-center gap-2 text-center">
              <Crown className="h-6 w-6 text-amber-600" aria-hidden="true" />
              <h2 className="font-bold text-slate-900">{isEn ? 'Extra name style' : 'Phong cách tên Extra'}</h2>
              <p className="mt-1 max-w-2xl text-xs text-slate-600">{isEn ? 'Adjust your public name with restrained color, type, outline, brightness and effects.' : 'Tùy chỉnh màu, kiểu chữ, viền, độ sáng và hiệu ứng cho tên hiển thị.'}</p>
            </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {NAME_STYLES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    disabled={savingStyle}
                    onClick={() => handleNameStyle(item.value, {
                      color: nameColor || null,
                      animation: nameAnimation,
                      fontFamily: nameFontFamily,
                      outlineColor: nameOutlineColor,
                      outlineWidth: nameOutlineWidth,
                      brightness: nameBrightness,
                      softShadow: nameSoftShadow,
                      typing: nameTyping,
                      glowBlur: nameGlowBlur,
                    })}
                    className={`rounded-xl border px-3 py-3 text-center transition hover:border-orange-300 hover:bg-white disabled:opacity-60 ${community.display_name_style === item.value ? 'border-orange-400 bg-white shadow-sm ring-2 ring-orange-100' : 'border-slate-200 bg-white/70'}`}
                  >
                    <span
                      className={`block truncate text-sm font-extrabold ${technicianNameStyleClass(item.value, nameColor || null, nameAnimation, nameSoftShadow, nameTyping)} ${technicianTextCustomizationClass(nameSoftShadow, nameAnimation)}`}
                      style={{
                        color: technicianNameInlineColor(item.value, nameColor || null, nameAnimation),
                        ...technicianTextCustomizationStyle({
                          fontFamily: nameFontFamily,
                          outlineColor: nameOutlineColor,
                          outlineWidth: nameOutlineWidth,
                          brightness: nameBrightness,
                          glowBlur: nameGlowBlur,
                        }),
                      }}
                    >
                      {nameTyping ? <TechnicianTypewriterText text="Nguyễn KTV" /> : 'Nguyễn KTV'}
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">{isEn ? item.english : item.label}</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4">
                <TechnicianTextStyleEditor
                  idPrefix="display-name"
                  isEn={isEn}
                  disabled={savingStyle}
                  color={nameColor}
                  defaultColor={defaultTechnicianNameColor(community.display_name_style)}
                  animation={nameAnimation}
                  typing={nameTyping}
                  glowBlur={nameGlowBlur}
                  fontFamily={nameFontFamily}
                  outlineColor={nameOutlineColor}
                  outlineWidth={nameOutlineWidth}
                  brightness={nameBrightness}
                  softShadow={nameSoftShadow}
                  onColorChange={(value) => setNameColor(value || '')}
                  onEffectChange={(value) => {
                    if (value === 'typing') {
                      setNameTyping(true);
                      setNameAnimation('none');
                    } else {
                      setNameTyping(false);
                      setNameAnimation(value);
                    }
                  }}
                  onGlowBlurChange={setNameGlowBlur}
                  onFontFamilyChange={setNameFontFamily}
                  onOutlineColorChange={setNameOutlineColor}
                  onOutlineWidthChange={setNameOutlineWidth}
                  onBrightnessChange={setNameBrightness}
                  onSoftShadowChange={setNameSoftShadow}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={savingStyle}
                  onClick={() => handleNameStyle(community.display_name_style, {
                    color: null,
                    animation: 'none',
                    fontFamily: 'default',
                    outlineColor: '#ffffff',
                    outlineWidth: 0,
                    brightness: 100,
                    softShadow: false,
                    typing: false,
                    glowBlur: 12,
                  })}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-orange-300 hover:text-orange-700 disabled:opacity-50"
                >
                  {isEn ? 'Reset adjustments' : 'Đặt lại tùy chỉnh'}
                </button>
                <button
                  type="button"
                  onClick={() => handleNameStyle(community.display_name_style, {
                    color: nameColor || null,
                    animation: nameAnimation,
                    fontFamily: nameFontFamily,
                    outlineColor: nameOutlineColor,
                    outlineWidth: nameOutlineWidth,
                    brightness: nameBrightness,
                    softShadow: nameSoftShadow,
                    typing: nameTyping,
                    glowBlur: nameGlowBlur,
                  })}
                  disabled={savingStyle}
                  className="btn btn-primary min-h-10 w-full justify-center py-2 text-xs"
                >
                  {savingStyle ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {isEn ? 'Save name style' : 'Lưu kiểu chữ'}
                </button>
              </div>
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
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span role="status" aria-live="polite" className="font-semibold text-slate-600">
                    {isEn
                      ? `${files.length}/${community.post_max_images} photos selected`
                      : `Đã chọn ${files.length}/${community.post_max_images} ảnh`}
                  </span>
                  {files.length === community.post_max_images && (
                    <span className="text-orange-700">{isEn ? 'Limit reached' : 'Đã đạt giới hạn'}</span>
                  )}
                </div>
                <label
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDropFiles}
                  className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
                    isDraggingFiles
                      ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-100'
                      : 'border-slate-300 bg-slate-50 hover:border-orange-300 hover:bg-orange-50/40'
                  }`}
                >
                  <Upload className="h-6 w-6 text-orange-500" />
                  <span className="mt-2 text-sm font-semibold text-slate-700">{isEn ? 'Drop photos here or choose files' : 'Thả ảnh vào đây hoặc chọn ảnh tải lên'}</span>
                  <span className="mt-1 text-[11px] text-slate-500">{isEn ? 'PNG, JPG, WEBP or GIF' : 'PNG, JPG, WEBP hoặc GIF'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      handleFiles(event.target.files);
                      event.currentTarget.value = '';
                    }}
                    disabled={submitting}
                  />
                </label>
                {files.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {previewUrls.map((url, index) => {
                      const file = files[index];
                      return (
                        <div key={url} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                          <div className="relative aspect-square">
                            <img src={url} alt={file?.name || ''} className="h-full w-full object-cover" />
                            <button
                              type="button"
                              aria-label={isEn ? `Remove ${file?.name || 'photo'}` : `Bỏ ${file?.name || 'ảnh'}`}
                              onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                              className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white hover:bg-red-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <p title={file?.name} className="truncate px-2 py-1.5 text-[10px] text-slate-600">
                            {file?.name}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {canUseEffects && (
                <div className="space-y-3 rounded-xl border border-orange-100 bg-orange-50/40 p-3">
                  <label htmlFor="post-effect" className="label flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-orange-500" />{isEn ? 'Photo style' : 'Hiệu ứng bài đăng'}</label>
                  <select id="post-effect" className="input bg-white" value={effect} onChange={(event) => setEffect(event.target.value as PostEffect)}>
                    {POST_EFFECTS.map((item) => <option key={item.value} value={item.value}>{isEn ? item.english : item.label}</option>)}
                  </select>
                  <TechnicianTextStyleEditor
                    idPrefix="post-title"
                    isEn={isEn}
                    color={titleColor}
                    defaultColor="#0f172a"
                    animation={titleAnimation}
                    typing={titleTyping}
                    glowBlur={titleGlowBlur}
                    fontFamily={titleFontFamily}
                    outlineColor={titleOutlineColor}
                    outlineWidth={titleOutlineWidth}
                    brightness={titleBrightness}
                    softShadow={titleSoftShadow}
                    onColorChange={(value) => setTitleColor(value || '')}
                    onEffectChange={(value) => {
                      if (value === 'typing') {
                        setTitleTyping(true);
                        setTitleAnimation('none');
                      } else {
                        setTitleTyping(false);
                        setTitleAnimation(value);
                      }
                    }}
                    onGlowBlurChange={setTitleGlowBlur}
                    onFontFamilyChange={setTitleFontFamily}
                    onOutlineColorChange={setTitleOutlineColor}
                    onOutlineWidthChange={setTitleOutlineWidth}
                    onBrightnessChange={setTitleBrightness}
                    onSoftShadowChange={setTitleSoftShadow}
                  />
                  <p
                    className={`truncate text-base font-bold ${technicianTextAnimationClass(titleAnimation, titleSoftShadow, titleTyping)} ${technicianTextCustomizationClass(titleSoftShadow, titleAnimation)}`}
                    style={{
                      color: titleColor || undefined,
                      ...technicianTextCustomizationStyle({
                        fontFamily: titleFontFamily,
                        outlineColor: titleOutlineColor,
                        outlineWidth: titleOutlineWidth,
                        brightness: titleBrightness,
                        glowBlur: titleGlowBlur,
                      }),
                    }}
                  >
                    {titleTyping
                      ? <TechnicianTypewriterText text={title || (isEn ? 'Title preview' : 'Xem trước tiêu đề')} />
                      : title || (isEn ? 'Title preview' : 'Xem trước tiêu đề')}
                  </p>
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
            <p className="mt-1 text-xs text-slate-500">{isEn ? 'Edit, replace photos or remove posts from your public profile.' : 'Chỉnh sửa nội dung, thay ảnh hoặc xóa bài trên hồ sơ công khai.'}</p>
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
                        <h3
                          className={`truncate font-bold ${technicianTextAnimationClass(post.title_animation, post.title_soft_shadow, post.title_typing)} ${technicianTextCustomizationClass(post.title_soft_shadow, post.title_animation)}`}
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
                        {post.is_hidden ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{isEn ? 'Hidden' : 'Đang ẩn'}</span> : null}
                      </div>
                      {post.description && <p className="mt-1 line-clamp-2 text-xs opacity-80">{post.description}</p>}
                      <time className="mt-2 block text-[10px] opacity-60">{new Date(post.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')}</time>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={updatingPostId === post.id || deletingId === post.id}
                        onClick={() => handleStartEdit(post)}
                        title={isEn ? 'Edit post' : 'Sửa bài đăng'}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50"
                      >
                        {updatingPostId === post.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === post.id || updatingPostId === post.id}
                        onClick={() => handleDelete(post)}
                        title={isEn ? 'Delete post' : 'Xóa bài đăng'}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        {deletingId === post.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {editingPost && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-post-dialog-title"
            className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur">
              <div>
                <h2 id="edit-post-dialog-title" className="text-lg font-bold text-slate-900">
                  {isEn ? 'Edit post' : 'Sửa bài đăng'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isEn ? 'Without new photos, the current photo set stays unchanged.' : 'Không chọn ảnh mới thì bộ ảnh hiện tại được giữ nguyên.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                disabled={updatingPostId === editingPost.id}
                aria-label={isEn ? 'Close edit dialog' : 'Đóng cửa sổ sửa bài'}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <form onSubmit={handleUpdatePost} className="space-y-4 p-5">
              <div>
                <label htmlFor="edit-post-title" className="label">{isEn ? 'Title' : 'Tiêu đề'}</label>
                <input
                  id="edit-post-title"
                  className="input"
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  maxLength={80}
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-post-description" className="label">{isEn ? 'Short description (optional)' : 'Mô tả ngắn (không bắt buộc)'}</label>
                <textarea
                  id="edit-post-description"
                  className="input min-h-20 resize-y"
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                  maxLength={240}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 p-3">
                <label htmlFor="edit-post-images" className="label">
                  {isEn ? 'Replace photos (optional)' : 'Thay bộ ảnh (không bắt buộc)'}
                  <span className="ml-1 font-normal text-slate-500">
                    {isEn ? `up to ${community.post_max_images}` : `tối đa ${community.post_max_images} ảnh`}
                  </span>
                </label>
                <input
                  id="edit-post-images"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  onChange={(event) => {
                    handleEditFiles(event.target.files);
                    event.currentTarget.value = '';
                  }}
                  disabled={updatingPostId === editingPost.id}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-orange-700 hover:file:bg-orange-100"
                />
                <p className="text-[11px] text-slate-500">
                  {isEn
                    ? 'Selecting photos replaces the entire current set; leave empty to keep it.'
                    : 'Chọn ảnh mới sẽ thay toàn bộ ảnh cũ; để trống nếu muốn giữ nguyên.'}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {(editFiles.length ? editPreviewUrls : editingPost.images).map((image, index) => (
                    <div key={`${image}-${index}`} className="relative aspect-square overflow-hidden rounded-lg border border-slate-200">
                      <img src={image} alt={isEn ? `Post photo ${index + 1}` : `Ảnh bài đăng ${index + 1}`} className="h-full w-full object-cover" />
                      {editFiles.length > 0 && (
                        <button
                          type="button"
                          aria-label={isEn ? 'Remove replacement photo' : 'Bỏ ảnh thay thế'}
                          onClick={() => setEditFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                          className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white hover:bg-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {canUseEffects && (
                <div className="space-y-3 rounded-xl border border-orange-100 bg-orange-50/40 p-3">
                  <label htmlFor="edit-post-effect" className="label flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-orange-500" />
                    {isEn ? 'Photo style' : 'Hiệu ứng bài đăng'}
                  </label>
                  <select
                    id="edit-post-effect"
                    className="input bg-white"
                    value={editEffect}
                    onChange={(event) => setEditEffect(event.target.value as PostEffect)}
                    disabled={updatingPostId === editingPost.id}
                  >
                    {POST_EFFECTS.map((item) => <option key={item.value} value={item.value}>{isEn ? item.english : item.label}</option>)}
                  </select>
                  <TechnicianTextStyleEditor
                    idPrefix="edit-post-title"
                    isEn={isEn}
                    disabled={updatingPostId === editingPost.id}
                    color={editTitleColor}
                    defaultColor="#0f172a"
                    animation={editTitleAnimation}
                    typing={editTitleTyping}
                    glowBlur={editTitleGlowBlur}
                    fontFamily={editTitleFontFamily}
                    outlineColor={editTitleOutlineColor}
                    outlineWidth={editTitleOutlineWidth}
                    brightness={editTitleBrightness}
                    softShadow={editTitleSoftShadow}
                    onColorChange={(value) => setEditTitleColor(value || '')}
                    onEffectChange={(value) => {
                      if (value === 'typing') {
                        setEditTitleTyping(true);
                        setEditTitleAnimation('none');
                      } else {
                        setEditTitleTyping(false);
                        setEditTitleAnimation(value);
                      }
                    }}
                    onGlowBlurChange={setEditTitleGlowBlur}
                    onFontFamilyChange={setEditTitleFontFamily}
                    onOutlineColorChange={setEditTitleOutlineColor}
                    onOutlineWidthChange={setEditTitleOutlineWidth}
                    onBrightnessChange={setEditTitleBrightness}
                    onSoftShadowChange={setEditTitleSoftShadow}
                  />
                  <p
                    className={`truncate text-base font-bold ${technicianTextAnimationClass(editTitleAnimation, editTitleSoftShadow, editTitleTyping)} ${technicianTextCustomizationClass(editTitleSoftShadow, editTitleAnimation)}`}
                    style={{
                      color: editTitleColor || undefined,
                      ...technicianTextCustomizationStyle({
                        fontFamily: editTitleFontFamily,
                        outlineColor: editTitleOutlineColor,
                        outlineWidth: editTitleOutlineWidth,
                        brightness: editTitleBrightness,
                        glowBlur: editTitleGlowBlur,
                      }),
                    }}
                  >
                    {editTitleTyping
                      ? <TechnicianTypewriterText text={editTitle || (isEn ? 'Title preview' : 'Xem trước tiêu đề')} />
                      : editTitle || (isEn ? 'Title preview' : 'Xem trước tiêu đề')}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  disabled={updatingPostId === editingPost.id}
                  className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  {isEn ? 'Cancel' : 'Hủy'}
                </button>
                <button type="submit" disabled={updatingPostId === editingPost.id} className="btn btn-primary min-h-11 w-full justify-center">
                  {updatingPostId === editingPost.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {updatingPostId === editingPost.id ? (isEn ? 'Saving...' : 'Đang lưu...') : (isEn ? 'Save changes' : 'Lưu thay đổi')}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
