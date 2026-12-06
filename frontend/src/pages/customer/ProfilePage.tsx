import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/client';
import {
  User,
  KeyRound,
  Save,
  Check,
  Eye,
  EyeOff,
  CheckCircle2,
  Camera,
  FileCode2,
  Sparkles,
  Tag,
  Award,
  AlertCircle,
  X,
  Trash2,
  Phone,
  Star,
  Copy,
  ExternalLink,
  CreditCard,
  Upload,
  Link as LinkIcon,
  ShieldCheck,
  ShieldOff,
  ShieldAlert,
  HelpCircle,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { AvatarUploadModal } from '../../components/AvatarUploadModal';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';
import { TwoFactorModal } from '../../components/modals/TwoFactorModal';
import { RecoveryPromptModal } from '../../components/modals/RecoveryPromptModal';
import { AuthenticatorGuideModal } from '../../components/modals/AuthenticatorGuideModal';
import { DeleteAccountSection } from '../../components/modals/DeleteAccountSection';
import { useHorizontalDragScroll } from '../../hooks/useHorizontalDragScroll';

type Tab = 'profile' | 'technician_profile' | 'password' | 'security';

const PRESET_SKILLS = [
  { vi: 'Vệ sinh Laptop Văn Phòng', en: 'Office Laptop Cleaning' },
  { vi: 'Vệ sinh Laptop Gaming', en: 'Gaming Laptop Cleaning' },
  { vi: 'Tra keo tản nhiệt chất lượng cao', en: 'High Quality Thermal Paste' },
  { vi: 'Tra keo hiệu năng cao chuyên dụng', en: 'Pro Thermal Paste Application' },
  { vi: 'Bảo dưỡng PC Desktop', en: 'PC Desktop Maintenance' },
  { vi: 'Cài đặt Windows 10/11 & macOS', en: 'Windows 10/11 & macOS Setup' },
  { vi: 'Nâng cấp RAM & SSD NVMe', en: 'RAM & NVMe SSD Upgrade' },
  { vi: 'Xử lý kẹt quạt & tra dầu', en: 'Fan Cleaning & Lubrication' },
  { vi: 'Tối ưu hóa nhiệt độ CPU/GPU', en: 'CPU/GPU Thermal Optimization' },
  { vi: 'Khắc phục lỗi màn hình xanh (BSOD)', en: 'BSOD Troubleshooting' },
];

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<Tab>('profile');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const {
    setScrollRef: setProfileTabsRef,
    hasOverflow: profileTabsHaveOverflow,
    isDragging: profileTabsDragging,
    ...profileTabsScrollHandlers
  } = useHorizontalDragScroll<HTMLDivElement>({ preventPageScrollAtEdges: true });

  // --- Profile form state ---
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [contactInfo, setContactInfo] = useState('');

  // --- Technician specific state ---
  const [bio, setBio] = useState('');
  const [publicProfile, setPublicProfile] = useState('');
  const [alias, setAlias] = useState('');
  const [bankInfo, setBankInfo] = useState('');
  const [bankQrPath, setBankQrPath] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrUploading, setQrUploading] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [markdownPreview, setMarkdownPreview] = useState(false);

  // Feedback states
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // --- Password form state ---
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // --- Security & TOTP state ---
  const [twoFactorModalOpen, setTwoFactorModalOpen] = useState(false);
  const [twoFactorModalMode, setTwoFactorModalMode] = useState<'ENABLE' | 'DISABLE'>('ENABLE');
  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const isTechnician = user?.role === 'TECHNICIAN';

  useEffect(() => {
    if (user) {
      setName(user.name ?? '');
      setPhone(user.phone ?? '');
      setContactInfo(user.contact_info ?? '');
      setBio(user.bio ?? '');
      setAlias(user.alias ?? '');
      setBankInfo(user.bank_info ?? '');
      setBankQrPath(user.bank_qr_path ?? '');

      if (user.public_profile) {
        try {
          const parsed = JSON.parse(user.public_profile);
          if (parsed && typeof parsed === 'object') {
            if (Array.isArray(parsed.skills)) {
              setSelectedTags(parsed.skills);
            } else {
              setSelectedTags([]);
            }
            const md = parsed.article || parsed.markdown || parsed.content || '';
            setPublicProfile(md);
          } else {
            setSelectedTags([]);
            setPublicProfile(String(parsed));
          }
        } catch {
          setSelectedTags([]);
          setPublicProfile(user.public_profile);
        }
      } else {
        setSelectedTags([]);
        setPublicProfile('');
      }
    }
  }, [user]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    setProfileSaving(true);
    try {
      let profilePayload: string | null = null;
      if (isTechnician) {
        profilePayload = JSON.stringify({
          skills: selectedTags,
          article: publicProfile.trim(),
        });
      }

      await authApi.updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        contactInfo: contactInfo.trim() || null,
        bio: isTechnician ? bio.trim() || null : undefined,
        publicProfile: profilePayload,
        alias: isTechnician ? (alias.trim().toLowerCase() || null) : undefined,
        bankInfo: isTechnician ? (bankInfo.trim() || null) : undefined,
        bankQrPath: isTechnician ? (bankQrPath || null) : undefined,
      });
      setProfileSuccess(t('profile.profileUpdated'));
      refreshUser();
    } catch (err: any) {
      setProfileError(
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        t('profile.profileUpdateFailed')
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCopyProfileLink = () => {
    const base = window.location.origin;
    const shareUrl = `${base}/ktv/${alias.trim() || user?.id}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrUploading(true);
    setProfileError('');
    try {
      const res = await authApi.uploadBankQr(file);
      const newPath = res.data?.data?.bankQrPath || res.data?.bankQrPath;
      if (newPath) {
        setBankQrPath(newPath);
      }
      refreshUser();
      setProfileSuccess(isEn ? 'Bank QR uploaded successfully.' : 'Tải lên ảnh mã QR nhận tiền thành công.');
    } catch (err: any) {
      setProfileError(
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        (isEn ? 'Failed to upload QR image.' : 'Tải lên ảnh QR thất bại.')
      );
    } finally {
      setQrUploading(false);
    }
  };

  const handleAddTag = (tagToAdd: string) => {
    const trimmed = tagToAdd.trim();
    if (!trimmed || selectedTags.includes(trimmed)) return;
    if (selectedTags.length >= 8) {
      alert(t('profile.maxSkillsAlert'));
      return;
    }
    const updated = [...selectedTags, trimmed];
    setSelectedTags(updated);
    setCustomTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setSelectedTags(selectedTags.filter((t) => t !== tagToRemove));
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (newPassword !== confirmPassword) {
      setPwError(t('profile.passwordMismatch'));
      return;
    }
    if (newPassword.length < 8) {
      setPwError(t('profile.passwordMinLength'));
      return;
    }
    setPwSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setPwSuccess(t('profile.passwordChanged'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwError(
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        t('profile.passwordChangeFailed')
      );
    } finally {
      setPwSaving(false);
    }
  };

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = isTechnician
    ? [
        { key: 'profile', label: t('profile.tabContact'), icon: <User className="w-4 h-4" /> },
        {
          key: 'technician_profile',
          label: t('profile.tabTechnician'),
          icon: <Award className="w-4 h-4 text-amber-600" />,
        },
        { key: 'password', label: t('profile.tabPassword'), icon: <KeyRound className="w-4 h-4" /> },
        { key: 'security', label: isEn ? 'Security (2FA & TOTP)' : 'Bảo mật (2FA & TOTP)', icon: <ShieldCheck className="w-4 h-4 text-emerald-600" /> },
      ]
    : [
        { key: 'profile', label: t('profile.tabAccount'), icon: <User className="w-4 h-4" /> },
        { key: 'password', label: t('profile.tabPassword'), icon: <KeyRound className="w-4 h-4" /> },
        { key: 'security', label: isEn ? 'Security (2FA & TOTP)' : 'Bảo mật (2FA & TOTP)', icon: <ShieldCheck className="w-4 h-4 text-emerald-600" /> },
      ];

  const getRoleBadge = () => {
    switch (user?.role) {
      case 'ADMIN':
        return <span className="px-2.5 py-0.5 text-xs font-bold bg-purple-100 text-purple-700 rounded-full border border-purple-200">{t('profile.roleAdmin')}</span>;
      case 'MANAGER':
        return <span className="px-2.5 py-0.5 text-xs font-bold bg-blue-100 text-blue-700 rounded-full border border-blue-200">{t('profile.roleManager')}</span>;
      case 'TECHNICIAN':
        return <span className="px-2.5 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full border border-amber-200">{t('profile.roleTechnician')}</span>;
      default:
        return <span className="px-2.5 py-0.5 text-xs font-semibold bg-gray-100 text-gray-700 rounded-full border border-gray-200">{t('profile.roleGuest')}</span>;
    }
  };

  return (
    <div className="container py-5 sm:py-8 md:py-12 max-w-4xl mx-auto space-y-6 sm:space-y-8">
      {/* PROFILE BANNER CARD */}
      <div className="bg-white rounded-2xl border border-border shadow-sm p-4 sm:p-6 md:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-orange-50 rounded-full pointer-events-none -z-0 opacity-60" />

        {/* Avatar with upload trigger */}
        <div className="relative group flex-shrink-0 z-10">
          <Avatar
            src={user?.avatar_url}
            name={user?.name}
            email={user?.email}
            size={88}
          />
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            className="absolute -bottom-1 -right-1 p-2 bg-primary text-white rounded-full shadow-md hover:bg-primary-hover hover:scale-105 transition-all"
            title={t('profile.changeAvatarTitle')}
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

        {/* Basic user info */}
        <div className="flex-1 text-center sm:text-left space-y-2 z-10">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{user?.name}</h1>
            {getRoleBadge()}
          </div>
          <p className="text-sm text-gray-500 font-mono">{user?.email}</p>
          {user?.phone && (
            <p className="text-xs text-gray-600 flex items-center justify-center sm:justify-start gap-1">
              <Phone className="w-3.5 h-3.5 text-gray-500" />
              <span>{t('profile.hotline')}: <strong className="text-gray-800">{user.phone}</strong></span>
            </p>
          )}
          {isTechnician && (
            <p className="text-xs text-amber-700 font-medium bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{t('profile.techTeamBadge')}</span>
            </p>
          )}
        </div>

        {/* Change avatar button */}
        <div className="z-10 sm:self-center">
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 transition"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{t('profile.changeAvatar')}</span>
          </button>
        </div>
      </div>

      {/* TABS NAVIGATION */}
      <div
        ref={setProfileTabsRef}
        className={`no-scrollbar -mx-4 flex touch-pan-x overscroll-contain gap-1 overflow-x-auto border-b border-border px-4 scroll-smooth sm:mx-0 sm:gap-2 sm:px-0 ${
          profileTabsHaveOverflow
            ? profileTabsDragging
              ? 'cursor-grabbing select-none'
              : 'cursor-grab active:cursor-grabbing'
            : ''
        }`}
        {...profileTabsScrollHandlers}
      >
        {tabs.map((tItem) => (
          <button
            key={tItem.key}
            data-profile-tab={tItem.key}
            onClick={() => {
              setTab(tItem.key);
              setProfileError('');
              setProfileSuccess('');
              setPwError('');
              setPwSuccess('');
            }}
            className={`flex items-center gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-all flex-shrink-0 ${
              tab === tItem.key
                ? 'border-primary text-primary bg-orange-50/50 rounded-t-lg font-bold'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50/50 rounded-t-lg'
            }`}
          >
            {tItem.icon}
            <span>{tItem.label}</span>
          </button>
        ))}
      </div>

      {/* TAB CONTENT: THÔNG TIN CÁ NHÂN / LIÊN HỆ */}
      {tab === 'profile' && (
        <form onSubmit={handleProfileSubmit} className="card p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-lg font-bold text-gray-900">
              {isTechnician ? t('profile.techContactTitle') : t('profile.tabAccount')}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {t('profile.accountInfoSubtitle')}
            </p>
          </div>

          {profileSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 flex items-center gap-2.5 animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('profile.name')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={100}
                className="input text-sm"
                placeholder={isEn ? "John Doe" : "Nguyễn Văn A"}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('profile.email')}
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="input bg-gray-100 text-gray-500 cursor-not-allowed text-sm"
              />
              <span className="text-[11px] text-gray-400 mt-1 block">{t('profile.emailImmutableNote')}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              {t('profile.phone')}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={20}
              className="input text-sm"
              placeholder="0912.345.678"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              {isTechnician ? t('profile.techAddressLabel') : t('profile.customerContactLabel')}
            </label>
            <textarea
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              maxLength={300}
              rows={3}
              className="input text-sm resize-none"
              placeholder={
                isTechnician
                  ? t('profile.techAddressPlaceholder')
                  : t('profile.customerContactPlaceholder')
              }
            />
            <div className="flex justify-between text-[11px] text-gray-400 mt-1">
              <span>{t('profile.max300Chars')}</span>
              <span>{contactInfo.length}/300</span>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-primary hover:bg-primary-hover rounded-xl shadow-md transition disabled:opacity-50"
            >
              {profileSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{t('profile.saving')}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{t('profile.saveChanges')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* TAB CONTENT: HỒ SƠ KỸ THUẬT VIÊN & MARKDOWN (CHỈ KTV) */}
      {isTechnician && tab === 'technician_profile' && (
        <form onSubmit={handleProfileSubmit} className="space-y-6">
          <div className="card p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
            <div className="border-b border-gray-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  {t('profile.techProfileTitle')}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {t('profile.techProfileSubtitle')}
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-orange-50 text-orange-700 rounded-lg border border-orange-200 self-start sm:self-auto">
                {t('profile.markdownSupport')}
              </span>
            </div>

            {profileSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {/* Alias cá nhân hóa cho KTV */}
            <div className="p-4 bg-orange-50/50 rounded-xl border border-orange-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                  <LinkIcon className="w-4 h-4 text-orange-600" />
                  <span>{isEn ? 'Custom Public Profile Alias / Handle' : 'Alias đường dẫn trang cá nhân công khai'}</span>
                </label>
                {alias && (
                  <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-mono font-semibold">
                    @{alias}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-600">
                {isEn
                  ? 'Set your unique URL handle to share your technician profile (like Facebook username):'
                  : 'Đặt định danh duy nhất để chia sẻ trang hồ sơ kỹ thuật viên với khách hàng (giống username Facebook):'}
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex items-center bg-white border border-gray-300 rounded-xl px-3 py-2 flex-1 focus-within:ring-2 focus-within:ring-orange-500">
                  <span className="text-xs text-gray-400 font-mono select-none">.../ktv/</span>
                  <input
                    type="text"
                    value={alias}
                    onChange={(e) => setAlias(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    placeholder="alex-tech"
                    className="text-xs font-mono font-bold text-gray-800 bg-transparent outline-none flex-1 ml-1"
                    maxLength={30}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyProfileLink}
                    className="px-3 py-2 bg-white hover:bg-gray-50 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 flex items-center justify-center gap-1.5 transition cursor-pointer"
                    title={isEn ? 'Copy profile link' : 'Sao chép liên kết'}
                  >
                    {copiedLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-600" />}
                    <span>{copiedLink ? (isEn ? 'Copied!' : 'Đã chép') : (isEn ? 'Copy' : 'Sao chép')}</span>
                  </button>
                  <a
                    href={`/ktv/${alias || user?.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isEn ? 'View Profile' : 'Xem trang'}</span>
                  </a>
                </div>
              </div>
              <span className="text-[11px] text-gray-500 block">
                {isEn ? 'Only lowercase letters, numbers, and hyphens (3-30 chars).' : 'Chỉ bao gồm chữ thường a-z, số 0-9 và dấu gạch ngang (3-30 ký tự).'}
              </span>
            </div>

            {/* Thông tin nhận thanh toán hoa hồng */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <label className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                <span>{isEn ? 'Commission Payout Account (Bank & QR)' : 'Thông tin nhận thanh toán hoa hồng (STK & QR)'}</span>
              </label>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {isEn ? 'Bank details (Text format)' : 'Số tài khoản ngân hàng (Mô tả chi tiết)'}
                </label>
                <textarea
                  rows={2}
                  value={bankInfo}
                  onChange={(e) => setBankInfo(e.target.value)}
                  placeholder={isEn ? 'E.g.: MB Bank - 0988123456 - NGUYEN VAN A' : 'VD: MB Bank - 0988123456 - NGUYEN VAN A'}
                  className="input text-xs w-full resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {isEn ? 'Personal Payment QR Code' : 'Ảnh mã QR thanh toán cá nhân'}
                </label>
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer px-3.5 py-2 bg-white hover:bg-gray-100 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 flex items-center gap-1.5 transition">
                    <Upload className="w-3.5 h-3.5 text-gray-600" />
                    <span>{qrUploading ? (isEn ? 'Uploading...' : 'Đang tải...') : (isEn ? 'Upload QR image' : 'Tải ảnh QR lên')}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleQrUpload}
                      disabled={qrUploading}
                      className="hidden"
                    />
                  </label>
                  {bankQrPath && (
                    <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isEn ? 'QR configured' : 'Đã có mã QR'}
                    </span>
                  )}
                </div>
                {bankQrPath && (
                  <div className="mt-2 p-1.5 bg-white border border-gray-200 rounded-xl inline-block max-w-[130px]">
                    <img src={bankQrPath} alt="Bank QR" className="w-full h-auto rounded-lg object-contain" />
                  </div>
                )}
              </div>
            </div>

            {/* Giới thiệu ngắn Bio */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('profile.bioLabel')}
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={300}
                rows={2}
                className="input text-sm resize-none"
                placeholder={t('profile.bioPlaceholder')}
              />
              <div className="flex justify-between text-[11px] text-gray-400 mt-1">
                <span>{t('profile.bioHoverTip')}</span>
                <span>{bio.length}/300</span>
              </div>
            </div>

            {/* Gợi ý thẻ kỹ năng / tags */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-primary" />
                  {t('profile.skillsLabel')} ({selectedTags.length}/8)
                </label>
                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t('profile.clearAllTags')}</span>
                  </button>
                )}
              </div>

              {/* Danh sách thẻ đang chọn */}
              <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-200 min-h-[48px] flex items-center">
                {selectedTags.length > 0 ? (
                  <div className="flex flex-wrap gap-2 w-full">
                    {selectedTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-600 text-white rounded-lg text-xs font-semibold shadow-xs"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:bg-orange-700 rounded-full p-0.5 transition cursor-pointer"
                          title={t('profile.removeTagTitle', { tag })}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic">
                    {t('profile.noSkillsSelected')}
                  </p>
                )}
              </div>

              {/* Gợi ý mẫu */}
              <div>
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-2">
                  {t('profile.quickSkillSuggestions')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {PRESET_SKILLS.map((item) => {
                    const tagValue = isEn ? item.en : item.vi;
                    const isSelected = selectedTags.includes(item.vi) || selectedTags.includes(item.en);
                    return (
                      <button
                        type="button"
                        key={item.vi}
                        onClick={() => {
                          if (isSelected) {
                            handleRemoveTag(item.vi);
                            handleRemoveTag(item.en);
                          } else {
                            handleAddTag(tagValue);
                          }
                        }}
                        className={`inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border transition font-medium cursor-pointer ${
                          isSelected
                            ? 'bg-orange-100 text-orange-800 border-orange-300 font-semibold'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        {isSelected ? <><Check className="h-3.5 w-3.5" aria-hidden="true" />{tagValue}</> : `+ ${tagValue}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Thêm thẻ tùy chỉnh */}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag(customTagInput);
                    }
                  }}
                  placeholder={t('profile.customSkillPlaceholder')}
                  className="input text-xs flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleAddTag(customTagInput)}
                  className="btn btn-outline text-xs px-4 cursor-pointer"
                >
                  {t('profile.addSkillBtn')}
                </button>
              </div>
            </div>

            {/* Public Profile 5000 ký tự Markdown */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FileCode2 className="w-4 h-4 text-purple-600" />
                  {t('profile.articleLabel')}
                </label>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setMarkdownPreview(false)}
                    className={`px-3 py-1 font-medium transition ${
                      !markdownPreview ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t('profile.editorTab')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarkdownPreview(true)}
                    className={`px-3 py-1 font-medium transition ${
                      markdownPreview ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t('profile.previewTab')}
                  </button>
                </div>
              </div>

              {!markdownPreview ? (
                <textarea
                  value={publicProfile}
                  onChange={(e) => setPublicProfile(e.target.value)}
                  maxLength={5000}
                  rows={10}
                  className="input font-mono text-xs leading-relaxed"
                  placeholder={isEn
                    ? `### Hello! I am an IT Supporter HaUI Technician\n\n- **Specialty**: Laptop deep cleaning, thermal repasting, PC maintenance.\n- **Commitment**: Careful handling, high-performance thermal paste.\n- **Experience**: Handled 100+ computers for students & staff.\n\n*See you at Room 1603 Building A1!*`
                    : `### Xin chào! Mình là KTV IT Supporter HaUI\n\n- **Chuyên môn**: Vệ sinh laptop nhiệt độ cao, bảo dưỡng PC phòng máy.\n- **Cam kết**: Thao tác cẩn thận, không làm gãy ngàm máy, keo tản nhiệt chất lượng cao.\n- **Kinh nghiệm**: Đã xử lý hơn 100+ máy tính cho sinh viên & cán bộ trường.\n\n*Hẹn gặp các bạn tại phòng 1603 Tòa A1 nhé!*`}
                />
              ) : (
                <div className="min-h-[220px] p-4 bg-gray-50/70 border border-gray-200 rounded-xl max-w-none text-xs leading-relaxed text-gray-800">
                  {publicProfile.trim() ? (
                    <MarkdownRenderer content={publicProfile} />
                  ) : (
                    <p className="text-gray-400 italic">{t('profile.noPreviewContent')}</p>
                  )}
                </div>
              )}

              <div className="flex justify-between text-[11px] text-gray-400 mt-1">
                <span>{t('profile.markdownSyntaxTip')}</span>
                <span className={publicProfile.length > 4500 ? 'text-orange-600 font-bold' : ''}>
                  {publicProfile.length}/5000
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="submit"
                disabled={profileSaving}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-primary hover:bg-primary-hover rounded-xl shadow-md transition disabled:opacity-50"
              >
                {profileSaving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{t('profile.saving')}</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t('profile.saveTechProfile')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* LIVE PREVIEW CARD (Mô phỏng hiển thị trên Website) */}
          <div className="card p-6 bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <span className="text-xs font-bold text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                {t('profile.livePreviewTitle')}
              </span>
              <span className="text-[11px] text-slate-500">{t('profile.livePreviewBadge')}</span>
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-4">
              <Avatar
                src={user?.avatar_url}
                name={user?.name || name}
                email={user?.email}
                size={64}
              />
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-white">{name || user?.name}</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md">
                    KTV HaUI
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {bio || t('profile.livePreviewBioFallback')}
                </p>

                {selectedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedTags.map((tItem) => (
                      <span key={tItem} className="text-[10px] px-2 py-0.5 bg-slate-800 text-slate-300 rounded border border-slate-700">
                        {tItem}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB CONTENT: ĐỔI MẬT KHẨU */}
      {tab === 'password' && (
        <form onSubmit={handlePasswordSubmit} className="card p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-lg font-bold text-gray-900">{t('profile.passwordTitle')}</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {t('profile.passwordSubtitle')}
            </p>
          </div>

          {pwSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 flex items-center gap-2.5 animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>{pwSuccess}</span>
            </div>
          )}

          {pwError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <span>{pwError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              {t('profile.currentPassword')} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="input pr-10 text-sm"
                placeholder={t('profile.currentPasswordPlaceholder')}
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('profile.newPassword')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  className="input pr-10 text-sm"
                  placeholder={t('profile.newPasswordPlaceholder')}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('profile.confirmNewPassword')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="input pr-10 text-sm"
                  placeholder={t('profile.confirmNewPasswordPlaceholder')}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(value => !value)}
                  aria-label={showConfirm ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                  aria-pressed={showConfirm}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-primary hover:bg-primary-hover rounded-xl shadow-md transition disabled:opacity-50"
            >
              {pwSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{t('profile.updatingPassword')}</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>{t('profile.updatePasswordBtn')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* TAB CONTENT: BẢO MẬT (2FA & TOTP) */}
      {tab === 'security' && (
        <div className="space-y-6">
          {/* Card 1: 2FA Login */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div className="flex items-start gap-3">
                <div className={`p-2.5 rounded-xl ${user?.is_2fa_enabled ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>
                  {user?.is_2fa_enabled ? <ShieldCheck className="w-6 h-6" /> : <ShieldOff className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                    Xác thực 2 yếu tố khi đăng nhập (2FA)
                    {user?.is_2fa_enabled ? (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-700 rounded-full">Đang Bật</span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-gray-100 text-gray-500 rounded-full">Đang Tắt</span>
                    )}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Yêu cầu mã 6 số từ Google Authenticator mỗi khi đăng nhập tài khoản.
                  </p>
                </div>
              </div>

              <div>
                {user?.is_2fa_enabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorModalMode('DISABLE');
                      setTwoFactorModalOpen(true);
                    }}
                    className="btn btn-outline border-rose-200 text-rose-600 hover:bg-rose-50 text-xs px-4 py-2"
                  >
                    Hủy kích hoạt 2FA
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorModalMode('ENABLE');
                      setTwoFactorModalOpen(true);
                    }}
                    className="btn btn-primary text-xs px-4 py-2"
                  >
                    Kích hoạt 2FA ngay
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Khi bật 2FA, kẻ xấu cho dù đánh cắp được mật khẩu của bạn cũng không thể đăng nhập nếu không có thiết bị điện thoại chứa mã xác thực một lần (mã thay đổi mỗi 30 giây).
            </p>
          </div>

          {/* Card 2: Password Recovery TOTP */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className={`p-2.5 rounded-xl ${user?.is_recovery_enabled ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                  {user?.is_recovery_enabled ? <ShieldCheck className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                    Khôi phục mật khẩu qua TOTP (Không cần Email)
                    {user?.is_recovery_enabled ? (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-amber-100 text-amber-700 rounded-full">Đã kích hoạt</span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-rose-100 text-rose-700 rounded-full">Chưa thiết lập</span>
                    )}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Sử dụng khóa bí mật độc lập lưu trong Google Authenticator để tự khôi phục tài khoản khi quên mật khẩu.
                  </p>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setRecoveryModalOpen(true)}
                  className={`btn text-xs px-4 py-2 ${
                    user?.is_recovery_enabled
                      ? 'btn-outline border-amber-200 text-amber-700 hover:bg-amber-50'
                      : 'btn-primary'
                  }`}
                >
                  {user?.is_recovery_enabled ? 'Cài đặt lại / Xem mã' : 'Thiết lập ngay'}
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: Guide & Help */}
          <div className="bg-orange-50/50 border border-orange-200/60 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-orange-100 text-orange-600 shrink-0">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-gray-900">Chưa biết cách dùng Google Authenticator?</h4>
                <p className="text-xs text-gray-600 mt-0.5">
                  Xem video hướng dẫn, cách đồng bộ lại đồng hồ chuẩn nếu mã liên tục báo không hợp lệ.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGuideModalOpen(true)}
              className="btn btn-outline border-orange-300 text-orange-700 hover:bg-orange-100/60 text-xs px-4 py-2 whitespace-nowrap self-start sm:self-center"
            >
              Xem hướng dẫn chi tiết
            </button>
          </div>
          <DeleteAccountSection />
        </div>
      )}

      {/* AVATAR UPLOAD & CROP MODAL */}
      <AvatarUploadModal
        isOpen={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        currentAvatarUrl={user?.avatar_url || null}
        userName={user?.name || ''}
        userEmail={user?.email || ''}
        onSuccess={() => {
          refreshUser();
          setProfileSuccess(t('profile.avatarModal.success'));
        }}
      />

      {/* TWO FACTOR AUTH MODAL */}
      <TwoFactorModal
        isOpen={twoFactorModalOpen}
        onClose={() => setTwoFactorModalOpen(false)}
        mode={twoFactorModalMode}
        onSuccess={() => {
          refreshUser();
          setProfileSuccess(twoFactorModalMode === 'ENABLE' ? 'Đã kích hoạt 2FA thành công!' : 'Đã hủy kích hoạt 2FA!');
        }}
      />

      {/* RECOVERY PROMPT MODAL */}
      <RecoveryPromptModal
        isOpen={recoveryModalOpen}
        onClose={() => setRecoveryModalOpen(false)}
        onSuccess={() => {
          refreshUser();
          setProfileSuccess('Đã thiết lập TOTP khôi phục mật khẩu thành công!');
        }}
      />

      {/* AUTHENTICATOR GUIDE MODAL */}
      <AuthenticatorGuideModal
        isOpen={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
      />
    </div>
  );
}
