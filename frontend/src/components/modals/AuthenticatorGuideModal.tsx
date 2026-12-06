import React, { useState, useEffect, useRef, useId } from 'react';
import { publicApi } from '../../api/client';
import { formatYouTubeEmbedUrl } from '../../utils/youtube';
import {
  X,
  Smartphone,
  ShieldAlert,
  Clock,
  Play,
  CheckCircle2,
  ExternalLink,
  Info,
} from 'lucide-react';

interface AuthenticatorGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl?: string;
}

let securityModalLocks = 0;
let previousPageOverflow = '';

/** Keep the top security popup in control when the guide opens over another popup. */
export function useSecurityModalFocus(isOpen: boolean, onClose: () => void, suspended = false) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const suspendedRef = useRef(suspended);
  closeRef.current = onClose;
  suspendedRef.current = suspended;

  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = suspended;
  }, [isOpen, suspended]);

  useEffect(() => {
    if (!isOpen) return;
    const panel = panelRef.current;
    if (!panel) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    if (securityModalLocks === 0) previousPageOverflow = document.body.style.overflow;
    securityModalLocks += 1;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => { if (!suspendedRef.current) panel.focus(); });
    const handleKey = (event: KeyboardEvent) => {
      if (suspendedRef.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'
        )).filter((item) => item.getClientRects().length > 0);
        const first = items[0];
        const last = items[items.length - 1];
        if (!first) { event.preventDefault(); panel.focus(); }
        else if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement) || document.activeElement === panel)) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement) || document.activeElement === panel)) {
          event.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey, true);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKey, true);
      securityModalLocks = Math.max(0, securityModalLocks - 1);
      if (securityModalLocks === 0) document.body.style.overflow = previousPageOverflow;
      requestAnimationFrame(() => { if (previousFocus?.isConnected) previousFocus.focus(); });
    };
  }, [isOpen]);

  return panelRef;
}

export const AuthenticatorGuideModal: React.FC<AuthenticatorGuideModalProps> = ({
  isOpen,
  onClose,
  videoUrl,
}) => {
  const [activeTab, setActiveTab] = useState<'android' | 'ios' | 'sync'>('android');
  const [showVideo, setShowVideo] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string>(() => formatYouTubeEmbedUrl(videoUrl));
  const titleId = useId();
  const panelRef = useSecurityModalFocus(isOpen, onClose);

  useEffect(() => {
    if (videoUrl) {
      setVideoSrc(formatYouTubeEmbedUrl(videoUrl));
      return;
    }
    publicApi
      .info()
      .then((res) => {
        const url = res.data?.data?.totpGuideVideoUrl || res.data?.data?.totp_guide_video_url;
        if (url) {
          setVideoSrc(formatYouTubeEmbedUrl(url));
        }
      })
      .catch(() => {});
  }, [videoUrl]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90svh] focus:outline-none">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id={titleId} className="text-sm sm:text-lg font-bold text-slate-900">Hướng dẫn cài đặt Google Authenticator</h3>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hướng dẫn Google Authenticator"
            onClick={onClose}
            className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video demonstration embed / popup if activated */}
        {showVideo && (
          <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 animate-slide-down">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-orange-700 flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5 fill-current" /> Video hướng dẫn
              </span>
              <button
                onClick={() => setShowVideo(false)}
                className="text-xs text-slate-600 hover:text-slate-900 underline"
              >
                Đóng video
              </button>
            </div>
            <div className="relative aspect-video rounded-xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center">
              <iframe
                title="Google Authenticator Tutorial"
                src={videoSrc || 'https://www.youtube-nocookie.com/embed/n4sM0fK6n8A?autoplay=1'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-3 sm:px-6 pt-2.5 sm:pt-3 gap-1 sm:gap-2 overflow-x-auto no-scrollbar scroll-smooth whitespace-nowrap">
          <button
            aria-pressed={activeTab === 'android'}
            onClick={() => setActiveTab('android')}
            className={`pb-2.5 sm:pb-3 px-2.5 sm:px-3 text-xs sm:text-sm font-medium border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === 'android'
                ? 'border-orange-500 text-orange-700 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4" /> Android
          </button>
          <button
            aria-pressed={activeTab === 'ios'}
            onClick={() => setActiveTab('ios')}
            className={`pb-2.5 sm:pb-3 px-2.5 sm:px-3 text-xs sm:text-sm font-medium border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === 'ios'
                ? 'border-orange-500 text-orange-700 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4" /> iPhone / iPad
          </button>
          <button
            aria-pressed={activeTab === 'sync'}
            onClick={() => setActiveTab('sync')}
            className={`pb-2.5 sm:pb-3 px-2.5 sm:px-3 text-xs sm:text-sm font-medium border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === 'sync'
                ? 'border-orange-500 text-orange-700 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4" /> Sửa lỗi lệch giờ
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4 sm:space-y-5 text-sm text-slate-700">
          {activeTab === 'android' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-700 font-bold flex items-center justify-center shrink-0 text-xs">
                  1
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Tải ứng dụng</h4>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Mở <b>Google Play Store</b>, tìm kiếm <b>Google Authenticator</b> và bấm Cài đặt.
                  </p>
                  <a
                    href="https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-orange-700 hover:text-orange-800 mt-2 font-medium"
                  >
                    Mở Google Play Store <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-700 font-bold flex items-center justify-center shrink-0 text-xs">
                  2
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Quét mã QR hoặc Nhập khóa bí mật</h4>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Mở ứng dụng, bấm dấu <b>(+)</b> ở góc dưới bên phải màn hình:
                  </p>
                  <ul className="list-disc list-inside text-xs text-slate-700 mt-1.5 space-y-1">
                    <li>Chọn <b>Quét mã QR</b> và hướng camera vào mã QR trên màn hình máy tính.</li>
                    <li>Hoặc chọn <b>Nhập khóa thiết lập</b> nếu camera không nhận diện được.</li>
                  </ul>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-700 font-bold flex items-center justify-center shrink-0 text-xs">
                  3
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Lưu mã dự phòng & Xác minh</h4>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Lưu trữ 8 mã dự phòng (Backup Codes) vào nơi an toàn. Sau đó nhập 6 chữ số đang hiển thị trên điện thoại để hoàn tất kích hoạt.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ios' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-700 font-bold flex items-center justify-center shrink-0 text-xs">
                  1
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Tải ứng dụng trên App Store</h4>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Mở <b>App Store</b> trên iPhone/iPad, tìm và cài đặt <b>Google Authenticator</b>.
                  </p>
                  <a
                    href="https://apps.apple.com/us/app/google-authenticator/id388497605"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-orange-700 hover:text-orange-800 mt-2 font-medium"
                  >
                    Mở Apple App Store <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-700 font-bold flex items-center justify-center shrink-0 text-xs">
                  2
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Thêm tài khoản</h4>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Bấm dấu <b>(+)</b> → <b>Quét mã QR</b>. Cấp quyền truy cập Camera cho ứng dụng khi được hỏi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-700 font-bold flex items-center justify-center shrink-0 text-xs">
                  3
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Hoàn tất thiết lập</h4>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Tải file mã dự phòng về máy và nhập 6 số trên màn hình iPhone vào để xác nhận.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <b className="font-semibold text-amber-800">Tại sao nhập đúng 6 số nhưng hệ thống báo sai?</b>
                  <p className="mt-1 text-amber-700 leading-relaxed">
                    Mã TOTP được sinh ra dựa trên đồng hồ thời gian chuẩn (30 giây/mã). Nếu giờ trên điện thoại của bạn chạy nhanh hoặc chậm hơn thời gian thực dù chỉ vài giây, mã sinh ra sẽ không khớp với máy chủ!
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">Cách khắc phục nhanh:</h4>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="font-medium text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Cách 1: Bật "Đặt giờ tự động" trên điện thoại
                  </p>
                  <p className="text-xs text-slate-600 pl-6">
                    Vào <b>Cài đặt (Settings)</b> → <b>Ngày & Giờ (Date & Time)</b> → Bật công tắc <b>"Đặt tự động" (Set Automatically)</b>.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="font-medium text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Cách 2: Đồng bộ giờ trong Google Authenticator (Android)
                  </p>
                  <p className="text-xs text-slate-600 pl-6">
                    Mở Google Authenticator → bấm menu <b>3 chấm</b> ở góc trên → <b>Cài đặt (Settings)</b> → <b>Khắc phục sự cố về thời gian cho các mã</b> → <b>Đồng bộ hóa ngay (Sync now)</b>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50">
          {!showVideo ? (
            <button
              onClick={() => setShowVideo(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-orange-700 text-xs font-semibold border border-slate-200 transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Xem Video hướng dẫn
            </button>
          ) : (
            <div className="text-xs text-slate-600 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" /> Video đang mở ở phía trên
            </div>
          )}

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold shadow-lg shadow-orange-600/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
          >
            Đã hiểu, quay lại
          </button>
        </div>
      </div>
    </div>
  );
};
