import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { managerApi, adminApi } from '../../api/client';
import {
  Wrench,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Phone,
  Mail,
  UserX,
  Calendar,
  ExternalLink,
  Camera,
  Check,
  ChevronDown,
  Dna,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Pencil,
  Save,
  Settings2,
  Crown,
  Trash2,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { GenerationBadge } from '../../components/GenerationBadge';
import { TechnicianTypewriterText } from '../../components/TechnicianTypewriterText';
import {
  technicianTextAnimationClass,
  technicianTextCustomizationClass,
  technicianTextCustomizationStyle,
} from '../../utils/technicianNameStyle';

interface GenerationTag {
  id: number;
  name: string;
}

interface TechnicianCommunitySettings {
  generation_tag_id: number | null;
  generation_tag_name?: string | null;
  extra_enabled: boolean;
  posts_enabled: boolean;
  post_effects_enabled: boolean;
  post_max_images: number;
  post_cooldown_minutes: number;
}

interface TechnicianPostModerationItem {
  id: number;
  technician_id: number;
  technician_name: string;
  alias: string | null;
  title: string;
  description: string | null;
  effect: string;
  title_color: string | null;
  title_animation: 'none' | 'pulse' | 'glow';
  title_font_family: 'default' | 'sans' | 'serif' | 'mono';
  title_outline_color: string;
  title_outline_width: number;
  title_brightness: number;
  title_soft_shadow: number;
  title_typing: number;
  title_glow_blur: number;
  is_hidden: number;
  created_at: string;
  images: string[];
}

export function ManagerTechnicians() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');

  const [technicians, setTechnicians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [generationTags, setGenerationTags] = useState<GenerationTag[]>([]);
  const [newGenerationTag, setNewGenerationTag] = useState('');
  const [editingTag, setEditingTag] = useState<GenerationTag | null>(null);
  const [savingTag, setSavingTag] = useState(false);
  const [editingTechnicianId, setEditingTechnicianId] = useState<number | null>(null);
  const [savingTechnicianId, setSavingTechnicianId] = useState<number | null>(null);
  const [showPosts, setShowPosts] = useState(false);
  const [moderationPosts, setModerationPosts] = useState<TechnicianPostModerationItem[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);

  useEffect(() => {
    loadTechnicians();
    loadGenerationTags();
  }, []);

  const loadTechnicians = async () => {
    setLoading(true);
    try {
      const response = await managerApi.technicians();
      setTechnicians(response.data?.data || []);
    } catch (error) {
      console.error('Failed to load technicians:', error);
      showFeedback('error', isEn ? 'Failed to load technicians list.' : 'Không thể tải danh sách kỹ thuật viên.');
    } finally {
      setLoading(false);
    }
  };

  const loadGenerationTags = async () => {
    try {
      const response = await managerApi.generationTags();
      setGenerationTags(response.data?.data || []);
    } catch (error) {
      console.error('Failed to load technician generation tags:', error);
      showFeedback('error', isEn ? 'Failed to load generation tags.' : 'Không thể tải danh sách thẻ thế hệ.');
    }
  };

  const loadModerationPosts = async () => {
    setLoadingPosts(true);
    try {
      const response = await managerApi.technicianPosts();
      setModerationPosts(response.data?.data || []);
    } catch (error) {
      console.error('Failed to load technician posts:', error);
      showFeedback('error', isEn ? 'Failed to load technician posts.' : 'Không thể tải bài đăng của kỹ thuật viên.');
    } finally {
      setLoadingPosts(false);
    }
  };

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleStatusToggle = async (tech: any) => {
    const nextStatus = tech.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await adminApi.updateUserStatus(tech.id, nextStatus);
      setTechnicians((prev) =>
        prev.map((tItem) => (tItem.id === tech.id ? { ...tItem, status: nextStatus } : tItem))
      );
      showFeedback('success', isEn ? `Updated status of ${tech.name}.` : `Đã cập nhật trạng thái của ${tech.name}.`);
    } catch (err: any) {
      showFeedback('error', isEn ? 'Failed to update technician status.' : 'Cập nhật trạng thái thất bại.');
    }
  };

  const updateCommunitySetting = (technicianId: number, patch: Partial<TechnicianCommunitySettings>) => {
    setTechnicians((current) => current.map((tech) => {
      if (tech.id !== technicianId) return tech;
      const next = { ...tech, ...patch };
      next.extra_enabled = Boolean(next.extra_enabled);
      next.posts_enabled = Boolean(next.posts_enabled);
      next.post_effects_enabled = Boolean(next.post_effects_enabled);
      return next;
    }));
  };

  const handleExtraToggle = (tech: any, enabled: boolean) => {
    updateCommunitySetting(tech.id, {
      extra_enabled: enabled,
      post_max_images: enabled ? 10 : 1,
      post_cooldown_minutes: enabled ? 5 : 30,
    });
  };

  const handleSaveCommunitySettings = async (tech: any) => {
    setSavingTechnicianId(tech.id);
    try {
      await managerApi.updateTechnicianCommunity(tech.id, {
        generation_tag_id: tech.generation_tag_id ? Number(tech.generation_tag_id) : null,
        extra_enabled: Boolean(tech.extra_enabled),
        posts_enabled: Boolean(tech.posts_enabled),
        post_effects_enabled: Boolean(tech.post_effects_enabled),
        post_max_images: Number(tech.post_max_images),
        post_cooldown_minutes: Number(tech.post_cooldown_minutes),
      });
      setTechnicians((current) => current.map((item) => item.id === tech.id
        ? { ...item, generation_tag_name: generationTags.find((tag) => tag.id === Number(item.generation_tag_id))?.name || null }
        : item));
      setEditingTechnicianId(null);
      showFeedback('success', isEn ? `Updated community settings for ${tech.name}.` : `Đã lưu cài đặt cộng đồng cho ${tech.name}.`);
    } catch (error: any) {
      showFeedback('error', error.response?.data?.error?.message || (isEn ? 'Failed to update settings.' : 'Không thể lưu cài đặt.'));
    } finally {
      setSavingTechnicianId(null);
    }
  };

  const handleCreateGenerationTag = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newGenerationTag.trim();
    if (!name) return;
    setSavingTag(true);
    try {
      const response = await managerApi.createGenerationTag(name);
      setGenerationTags((current) => [...current, response.data.data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewGenerationTag('');
      showFeedback('success', isEn ? 'Generation tag created.' : 'Đã tạo thẻ thế hệ.');
    } catch (error: any) {
      showFeedback('error', error.response?.data?.error?.message || (isEn ? 'Failed to create generation tag.' : 'Không thể tạo thẻ thế hệ.'));
    } finally {
      setSavingTag(false);
    }
  };

  const handleSaveGenerationTag = async () => {
    if (!editingTag) return;
    setSavingTag(true);
    try {
      const response = await managerApi.updateGenerationTag(editingTag.id, editingTag.name.trim());
      const updatedTag = response.data.data as GenerationTag;
      setGenerationTags((current) => current.map((tag) => tag.id === updatedTag.id ? updatedTag : tag));
      setTechnicians((current) => current.map((tech) => tech.generation_tag_id === updatedTag.id
        ? { ...tech, generation_tag_name: updatedTag.name }
        : tech));
      setEditingTag(null);
      showFeedback('success', isEn ? 'Generation tag updated.' : 'Đã cập nhật thẻ thế hệ.');
    } catch (error: any) {
      showFeedback('error', error.response?.data?.error?.message || (isEn ? 'Failed to update generation tag.' : 'Không thể cập nhật thẻ thế hệ.'));
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteGenerationTag = async (tag: GenerationTag) => {
    if (!window.confirm(isEn
      ? `Delete "${tag.name}"? It will be unassigned from technicians.`
      : `Xóa thẻ "${tag.name}"? Thẻ sẽ được gỡ khỏi các kỹ thuật viên đang dùng.`)) return;
    try {
      await managerApi.deleteGenerationTag(tag.id);
      setGenerationTags((current) => current.filter((item) => item.id !== tag.id));
      setTechnicians((current) => current.map((tech) => tech.generation_tag_id === tag.id
        ? { ...tech, generation_tag_id: null, generation_tag_name: null }
        : tech));
      showFeedback('success', isEn ? 'Generation tag deleted.' : 'Đã xóa thẻ thế hệ.');
    } catch (error: any) {
      showFeedback('error', error.response?.data?.error?.message || (isEn ? 'Failed to delete generation tag.' : 'Không thể xóa thẻ thế hệ.'));
    }
  };

  const handlePostVisibility = async (post: TechnicianPostModerationItem) => {
    const isHidden = !post.is_hidden;
    try {
      await managerApi.setTechnicianPostVisibility(post.id, Boolean(isHidden));
      setModerationPosts((current) => current.map((item) => item.id === post.id ? { ...item, is_hidden: Number(isHidden) } : item));
    } catch (error: any) {
      showFeedback('error', error.response?.data?.error?.message || (isEn ? 'Failed to update post visibility.' : 'Không thể cập nhật trạng thái bài đăng.'));
    }
  };

  const handleDeletePost = async (post: TechnicianPostModerationItem) => {
    if (!window.confirm(isEn ? 'Permanently delete this post and its images?' : 'Xóa vĩnh viễn bài đăng này và toàn bộ ảnh?')) return;
    try {
      await managerApi.deleteTechnicianPost(post.id);
      setModerationPosts((current) => current.filter((item) => item.id !== post.id));
      showFeedback('success', isEn ? 'Post deleted.' : 'Đã xóa bài đăng.');
    } catch (error: any) {
      showFeedback('error', error.response?.data?.error?.message || (isEn ? 'Failed to delete post.' : 'Không thể xóa bài đăng.'));
    }
  };

  const filteredTechnicians = technicians.filter((tItem) => {
    if (statusFilter && tItem.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        tItem.name?.toLowerCase().includes(q) ||
        tItem.email?.toLowerCase().includes(q) ||
        tItem.phone?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCount = technicians.filter((tItem) => tItem.status === 'ACTIVE').length;

  return (
    <div className="container py-5 sm:py-8 md:py-12 max-w-6xl mx-auto space-y-6 sm:space-y-8">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
            <Wrench className="w-7 h-7 text-primary" />
            {t('manager.techTitle')}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {t('manager.techSubtitle')}
          </p>
        </div>

        <div className="card px-5 py-3 bg-amber-50/60 border-amber-200 flex items-center gap-3 self-start sm:self-auto">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-amber-800 font-semibold block">{t('manager.activeCountLabel')}</span>
            <span className="text-xl font-bold text-amber-900">
              {activeCount} / {technicians.length} {isEn ? 'Techs' : 'KTV'}
            </span>
          </div>
        </div>
      </div>

      {/* FEEDBACK TOAST */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2.5 text-sm font-medium">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <section className="card space-y-4 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700"><Dna className="h-5 w-5" /></div>
            <div>
              <h2 className="font-bold text-slate-900">{isEn ? 'Generation tags' : 'Thẻ thế hệ KTV'}</h2>
              <p className="mt-1 text-xs text-slate-500">{isEn ? 'Create, rename or remove tags, then assign one tag to each technician.' : 'Tạo, sửa, xóa danh mục và gán một thẻ cho từng kỹ thuật viên.'}</p>
            </div>
          </div>
          <form onSubmit={handleCreateGenerationTag} className="flex w-full gap-2 sm:max-w-sm">
            <input
              aria-label={isEn ? 'New generation tag' : 'Tên thẻ thế hệ mới'}
              className="input min-w-0 text-sm"
              maxLength={32}
              value={newGenerationTag}
              onChange={(event) => setNewGenerationTag(event.target.value)}
              placeholder={isEn ? 'e.g. Gen Z' : 'Ví dụ: Gen Z'}
              required
            />
            <button type="submit" className="btn btn-primary shrink-0 px-3" disabled={savingTag}>
              {savingTag ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span className="hidden sm:inline">{isEn ? 'Add' : 'Thêm'}</span>
            </button>
          </form>
        </div>
        {generationTags.length ? (
          <div className="flex flex-wrap gap-2">
            {generationTags.map((tag) => (
              <div key={tag.id} className="flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs">
                <Dna className="h-3.5 w-3.5 text-fuchsia-600" />
                {editingTag?.id === tag.id ? (
                  <>
                    <input
                      autoFocus
                      maxLength={32}
                      value={editingTag.name}
                      onChange={(event) => setEditingTag({ ...editingTag, name: event.target.value })}
                      className="w-24 rounded border border-violet-200 bg-white px-1.5 py-0.5 outline-none focus:border-primary"
                      aria-label={isEn ? 'Edit generation tag' : 'Sửa tên thẻ thế hệ'}
                    />
                    <button type="button" onClick={handleSaveGenerationTag} disabled={savingTag} aria-label={isEn ? 'Save tag' : 'Lưu thẻ'} className="rounded p-1 text-emerald-700 hover:bg-emerald-100"><Check className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => setEditingTag(null)} aria-label={isEn ? 'Cancel editing' : 'Hủy sửa'} className="rounded p-1 text-slate-500 hover:bg-slate-100"><X className="h-3.5 w-3.5" /></button>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-violet-900">{tag.name}</span>
                    <button type="button" onClick={() => setEditingTag({ ...tag })} aria-label={isEn ? `Edit ${tag.name}` : `Sửa ${tag.name}`} className="rounded p-1 text-violet-600 hover:bg-violet-100"><Pencil className="h-3 w-3" /></button>
                    <button type="button" onClick={() => handleDeleteGenerationTag(tag)} aria-label={isEn ? `Delete ${tag.name}` : `Xóa ${tag.name}`} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3 w-3" /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">{isEn ? 'No tags yet. Add one above to get started.' : 'Chưa có thẻ thế hệ. Tạo thẻ đầu tiên ở phía trên.'}</p>
        )}
      </section>

      <section className="card overflow-hidden bg-white">
        <button
          type="button"
          onClick={() => {
            const next = !showPosts;
            setShowPosts(next);
            if (next && moderationPosts.length === 0) loadModerationPosts();
          }}
          aria-expanded={showPosts}
          className="flex w-full items-center justify-between gap-3 p-5 text-left sm:p-6"
        >
          <span className="flex items-start gap-3">
            <span className="rounded-xl bg-orange-50 p-2.5 text-orange-600"><Camera className="h-5 w-5" /></span>
            <span>
              <span className="block font-bold text-slate-900">{isEn ? 'Technician photo posts' : 'Bài đăng ảnh của KTV'}</span>
              <span className="mt-1 block text-xs text-slate-500">{isEn ? 'Review, hide or remove inappropriate posts.' : 'Xem, ẩn hoặc xóa bài đăng không phù hợp.'}</span>
            </span>
          </span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${showPosts ? 'rotate-180' : ''}`} />
        </button>
        {showPosts && (
          <div className="border-t border-slate-100 p-4 sm:p-6">
            {loadingPosts ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : moderationPosts.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">{isEn ? 'No technician posts yet.' : 'Chưa có bài đăng nào.'}</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {moderationPosts.map((post) => (
                  <article key={post.id} className={`overflow-hidden rounded-xl border ${post.is_hidden ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-white'}`}>
                    {post.images?.[0] && <img src={post.images[0]} alt="" className="aspect-video w-full bg-slate-100 object-cover" loading="lazy" />}
                    <div className="space-y-2 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3
                            className={`truncate text-sm font-bold text-slate-900 ${technicianTextAnimationClass(post.title_animation, post.title_soft_shadow, post.title_typing)} ${technicianTextCustomizationClass(post.title_soft_shadow, post.title_animation)}`}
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
                          <p className="text-[11px] text-slate-500">{post.technician_name} · {new Date(post.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${post.is_hidden ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                          {post.is_hidden ? (isEn ? 'Hidden' : 'Đang ẩn') : (isEn ? 'Public' : 'Công khai')}
                        </span>
                      </div>
                      {post.description && <p className="line-clamp-2 text-xs text-slate-600">{post.description}</p>}
                      <div className="flex gap-2 border-t border-slate-100 pt-2">
                        <button type="button" onClick={() => handlePostVisibility(post)} className="btn btn-secondary flex-1 px-2 py-1.5 text-[11px]">
                          {post.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {post.is_hidden ? (isEn ? 'Show' : 'Hiện') : (isEn ? 'Hide' : 'Ẩn')}
                        </button>
                        <button type="button" onClick={() => handleDeletePost(post)} className="btn border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] text-red-700 hover:bg-red-100">
                          <Trash2 className="h-3.5 w-3.5" />{isEn ? 'Delete' : 'Xóa'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* FILTER & SEARCH */}
      <div className="card p-5 bg-white flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEn ? "Search by technician name, email or phone..." : "Tìm kiếm theo tên KTV, email hoặc số điện thoại..."}
            className="input input-search pl-11 pr-4 text-xs font-medium w-full"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input text-xs font-medium w-full sm:w-44"
          >
            <option value="">{t('orders.allStatuses')}</option>
            <option value="ACTIVE">{isEn ? 'Active' : 'Đang hoạt động'}</option>
            <option value="DISABLED">{isEn ? 'Suspended' : 'Tạm ngưng'}</option>
          </select>

          {(statusFilter || searchQuery) && (
            <button
              onClick={() => {
                setStatusFilter('');
                setSearchQuery('');
              }}
              className="btn btn-outline text-xs px-3 whitespace-nowrap"
            >
              {isEn ? 'Clear filters' : 'Xóa lọc'}
            </button>
          )}
        </div>
      </div>

      {/* TECHNICIANS GRID */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-6 h-48 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filteredTechnicians.length === 0 ? (
        <div className="card p-12 text-center space-y-3 bg-white">
          <UserX className="w-12 h-12 text-gray-300 mx-auto" />
          <p className="text-base font-semibold text-gray-700">{isEn ? 'No technicians found' : 'Không tìm thấy kỹ thuật viên nào'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTechnicians.map((tech) => (
            <div
              key={tech.id}
              className={`card p-6 flex flex-col justify-between transition-all bg-white hover:shadow-lg border ${
                tech.status === 'ACTIVE' ? 'border-gray-200' : 'border-gray-200 opacity-60 bg-gray-50'
              }`}
            >
              <div className="space-y-4">
                {/* Header info */}
                <div className="flex items-start gap-4">
                  <Avatar
                    src={tech.avatar_url}
                    name={tech.name}
                    email={tech.email}
                    size={56}
                  />
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-base text-gray-900">{tech.name}</h3>
                      <button
                        type="button"
                        onClick={() => handleStatusToggle(tech)}
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold border transition ${
                          tech.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {tech.status === 'ACTIVE' ? (isEn ? 'Active' : 'Hoạt động') : (isEn ? 'Suspended' : 'Tạm dừng')}
                      </button>
                    </div>
                    <span className="text-xs text-amber-700 font-medium inline-flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-amber-600" />
                      {isEn ? `HaUI Technician #${tech.id}` : `Kỹ thuật viên HaUI #${tech.id}`}
                    </span>
                    <GenerationBadge name={tech.generation_tag_name} />
                  </div>
                </div>

                {/* Contact details */}
                <div className="space-y-2 pt-3 border-t border-gray-100 text-xs text-gray-600">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-gray-400" />
                    <span className="font-mono text-gray-800">{tech.email}</span>
                  </div>
                  <Link
                    to={`/ktv/${tech.alias || tech.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    {isEn ? 'View public profile' : 'Xem hồ sơ cá nhân'}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  {tech.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      <span className="font-mono text-gray-800">{tech.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-gray-400 text-[11px]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Joined: ' : 'Tham gia: '}{new Date(tech.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')}</span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-expanded={editingTechnicianId === tech.id}
                  onClick={() => setEditingTechnicianId((current) => current === tech.id ? null : tech.id)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800"
                >
                  <Settings2 className="h-4 w-4" />
                  {isEn ? 'Community settings' : 'Cài đặt cộng đồng'}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${editingTechnicianId === tech.id ? 'rotate-180' : ''}`} />
                </button>
                {editingTechnicianId === tech.id && (
                  <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                    <div>
                      <label htmlFor={`generation-tag-${tech.id}`} className="label text-xs">
                        <span className="inline-flex items-center gap-1.5"><Dna className="h-3.5 w-3.5 text-fuchsia-600" />{isEn ? 'Generation tag' : 'Thẻ thế hệ'}</span>
                      </label>
                      <select
                        id={`generation-tag-${tech.id}`}
                        value={tech.generation_tag_id || ''}
                        onChange={(event) => {
                          const tagId = event.target.value ? Number(event.target.value) : null;
                          updateCommunitySetting(tech.id, {
                            generation_tag_id: tagId,
                            generation_tag_name: generationTags.find((tag) => tag.id === tagId)?.name || null,
                          });
                        }}
                        className="input bg-white text-xs"
                      >
                        <option value="">{isEn ? 'No tag' : 'Không gán thẻ'}</option>
                        {generationTags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
                      </select>
                      {generationTags.length === 0 && <p className="mt-1 text-[11px] text-slate-500">{isEn ? 'Create a tag above first.' : 'Tạo thẻ thế hệ ở phía trên trước nhé.'}</p>}
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
                      <input
                        type="checkbox"
                        checked={Boolean(tech.posts_enabled)}
                        onChange={(event) => updateCommunitySetting(tech.id, { posts_enabled: event.target.checked })}
                        className="mt-0.5 h-4 w-4 accent-orange-600"
                      />
                      <span>
                        <span className="block text-xs font-bold text-slate-800">{isEn ? 'Allow technician to post' : 'Cho phép KTV đăng bài'}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500">{isEn ? 'Posts appear on the public profile.' : 'Bài đăng sẽ hiện trên hồ sơ KTV công khai.'}</span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                      <input
                        type="checkbox"
                        checked={Boolean(tech.extra_enabled)}
                        onChange={(event) => handleExtraToggle(tech, event.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-amber-600"
                      />
                      <span className="flex items-start gap-2">
                        <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <span>
                          <span className="block text-xs font-bold text-amber-900">{isEn ? 'Extra plan enabled' : 'Đã đăng ký gói Extra'}</span>
                          <span className="mt-0.5 block text-[11px] text-amber-800">{isEn ? 'Unlock up to 10 photos, 5-minute posting cooldown and name styles.' : 'Mở tối đa 10 ảnh/bài, chờ 5 phút và tùy chỉnh style tên.'}</span>
                        </span>
                      </span>
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className={`flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 ${!tech.posts_enabled ? 'opacity-60' : ''}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(tech.post_effects_enabled)}
                          onChange={(event) => updateCommunitySetting(tech.id, { post_effects_enabled: event.target.checked })}
                          disabled={!tech.posts_enabled}
                          className="mt-0.5 h-4 w-4 accent-orange-600"
                        />
                        <span>
                          <span className="block text-xs font-bold text-slate-800">{isEn ? 'Post effects' : 'Hiệu ứng bài đăng'}</span>
                          <span className="mt-0.5 block text-[11px] text-slate-500">{isEn ? 'Allow choosing a photo frame.' : 'Cho phép KTV chọn kiểu khung ảnh.'}</span>
                        </span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] font-semibold text-slate-600">
                          {isEn ? 'Images / post' : 'Ảnh / bài'}
                          <input
                            type="number"
                            min={1}
                            max={tech.extra_enabled ? 10 : 1}
                            value={tech.post_max_images ?? (tech.extra_enabled ? 10 : 1)}
                            onChange={(event) => updateCommunitySetting(tech.id, { post_max_images: Number(event.target.value) })}
                            disabled={!tech.extra_enabled}
                            className="input mt-1 bg-white text-xs disabled:bg-slate-100"
                          />
                        </label>
                        <label className="text-[11px] font-semibold text-slate-600">
                          {isEn ? 'Wait (min)' : 'Chờ (phút)'}
                          <input
                            type="number"
                            min={tech.extra_enabled ? 5 : 30}
                            max={10080}
                            value={tech.post_cooldown_minutes ?? (tech.extra_enabled ? 5 : 30)}
                            onChange={(event) => updateCommunitySetting(tech.id, { post_cooldown_minutes: Number(event.target.value) })}
                            className="input mt-1 bg-white text-xs"
                          />
                        </label>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveCommunitySettings(tech)}
                      disabled={savingTechnicianId === tech.id}
                      className="btn btn-primary w-full py-2 text-xs"
                    >
                      {savingTechnicianId === tech.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {isEn ? 'Save settings' : 'Lưu cài đặt'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}