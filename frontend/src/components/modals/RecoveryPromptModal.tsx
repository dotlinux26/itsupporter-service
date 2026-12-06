import React, { useState, useEffect, useCallback, useId } from 'react';
import {
  ShieldAlert,
  QrCode,
  Download,
  Copy,
  Check,
  AlertTriangle,
  HelpCircle,
  Clock,
  Key,
  ShieldCheck,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { authApi } from '../../api/client';
import { AuthenticatorGuideModal, useSecurityModalFocus } from './AuthenticatorGuideModal';
import { useAuth } from '../../context/AuthContext';

interface RecoveryPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const RecoveryPromptModal: React.FC<RecoveryPromptModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState<boolean>(true);
  const [setupData, setSetupData] = useState<{
    secret: string;
    qrCodeDataUrl: string;
    backupCodes: string[];
  } | null>(null);

  const [verifyCode, setVerifyCode] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [hasDownloadedCodes, setHasDownloadedCodes] = useState<boolean>(false);
  const titleId = useId();
  const codeId = useId();

  const loadSetupData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await authApi.setupRecovery();
      const data = res.data?.data || res.data;
      setSetupData(data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Không thể tạo khóa TOTP');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) { setShowGuideModal(false); return; }

    setErrorMsg('');
    setVerifyCode('');
    setHasDownloadedCodes(false);
    loadSetupData();
  }, [isOpen, loadSetupData]);

  const handleClose = () => {
    try {
      if (user?.id) {
        sessionStorage.setItem(`recovery_prompt_dismissed_${user.id}`, 'true');
      }
    } catch (error) {
      console.error('Failed to save recovery prompt dismissal for this session:', error);
    }
    onClose();
  };

  const triggerDownload = (codes: string[]) => {
    try {
      const fileContent = [
        `=============================================================`,
        `IT SUPPORTER HaUI - MÃ DỰ PHÒNG KHÔI PHỤC TÀI KHOẢN (BACKUP CODES)`,
        `=============================================================`,
        `Tài khoản: ${user?.email || 'N/A'} (Họ tên: ${user?.name || 'N/A'})`,
        `Thời gian cấp: ${new Date().toLocaleString('vi-VN')}`,
        ``,
        `HƯỚNG DẪN SỬ DỤNG:`,
        `1. Các mã dưới đây dùng để ĐẶT LẠI MẬT KHẨU khi bạn không có điện thoại hoặc app Authenticator.`,
        `2. Mỗi mã chỉ dùng được DUY NHẤT 1 LẦN. Hệ thống sẽ tự động vô hiệu hóa mã sau khi dùng.`,
        `3. Vui lòng cất giữ file này ở nơi an toàn, không chia sẻ cho bất kỳ ai.`,
        ``,
        `DANH SÁCH 8 MÃ DỰ PHÒNG:`,
        ...codes.map((c, i) => `  [${i + 1}]  ${c}`),
        ``,
        `=============================================================`,
      ].join('\n');

      const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `itsupporter-recovery-codes-${user?.email || 'user'}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setHasDownloadedCodes(true);
    } catch (e) {
      console.warn('Failed to download recovery codes:', e);
    }
  };

  const handleCopyKey = () => {
    if (!setupData?.secret) return;
    navigator.clipboard.writeText(setupData.secret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    if (!verifyCode || verifyCode.trim().length !== 6) {
      setErrorMsg('Vui lòng nhập đúng 6 chữ số hiển thị trên Google Authenticator.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await authApi.confirmRecovery(
        verifyCode.trim(),
        setupData.secret,
        setupData.backupCodes
      );
      if (refreshUser) {
        await refreshUser();
      }
      if (onSuccess) onSuccess();
      handleClose();
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message ||
          'Mã xác thực không hợp lệ. Vui lòng kiểm tra lại giờ trên điện thoại và thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const panelRef = useSecurityModalFocus(isOpen, handleClose, showGuideModal);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div ref={panelRef} role="dialog" aria-modal={!showGuideModal} aria-hidden={showGuideModal || undefined} aria-labelledby={titleId} tabIndex={-1} className="relative w-full max-w-xl bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95svh] focus:outline-none">
          {/* Header */}
          <div className="bg-orange-50 border-b border-orange-100 px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-orange-100 text-orange-700 shrink-0">
                <ShieldAlert className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h3 id={titleId} className="text-sm sm:text-base font-bold text-slate-900">
                    Thiết lập khôi phục mật khẩu (TOTP)
                  </h3>
                </div>
              </div>
            </div>
            <button type="button" onClick={handleClose} aria-label="Đóng thiết lập khôi phục mật khẩu" className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-orange-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"><X className="h-5 w-5" /></button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4 sm:space-y-5 text-sm text-slate-700">
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600">
                <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
                <p className="text-xs font-medium">Đang tạo mã khôi phục...</p>
              </div>
            ) : setupData ? (
              <div className="space-y-4 sm:space-y-5">
                {/* Step 1: Scan QR */}
                <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-orange-700 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 shrink-0" /> Thêm vào Google Authenticator
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowGuideModal(true)}
                      className="text-xs text-orange-700 hover:text-orange-800 underline font-medium flex items-center gap-1 shrink-0"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Hướng dẫn
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200">
                    {setupData.qrCodeDataUrl ? (
                      <div className="p-2 bg-white rounded-xl shrink-0 shadow-md">
                        <img
                          src={setupData.qrCodeDataUrl}
                          alt="Recovery QR"
                          className="w-28 h-28 sm:w-32 sm:h-32 block"
                        />
                      </div>
                    ) : (
                      <div className="w-28 h-28 sm:w-32 sm:h-32 bg-slate-50 flex items-center justify-center rounded-xl text-xs text-slate-500">
                        Lỗi tải QR
                      </div>
                    )}

                    <div className="flex-1 space-y-2 text-xs w-full min-w-0">
                      <p className="text-slate-600 leading-relaxed">
                        Mở Google Authenticator → bấm <b>(+)</b> → <b>Quét mã QR</b>.
                        Dòng mã hiển thị sẽ có tên: <code className="text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded font-mono break-all">KhoiPhuc_MatKhau</code>
                      </p>
                      <div className="min-w-0">
                        <span className="text-[11px] text-slate-500 block mb-1">
                          Hoặc nhập khóa bí mật (nếu không quét được):
                        </span>
                        <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200 min-w-0">
                          <code className="text-[11px] font-mono text-emerald-700 tracking-wider break-all flex-1 select-all min-w-0">
                            {setupData.secret}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyKey}
                            className="p-1 rounded bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 shrink-0"
                            title="Sao chép khóa"
                          >
                            {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Backup codes */}
                <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-bold text-orange-700 flex items-center gap-1.5">
                      <Key className="w-4 h-4 shrink-0" /> Lưu mã dự phòng
                    </span>
                    <button
                      type="button"
                      onClick={() => triggerDownload(setupData.backupCodes)}
                      className="self-start sm:self-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-semibold transition-colors shrink-0"
                    >
                      {hasDownloadedCodes ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Download className="w-3.5 h-3.5" />}
                      <span>{hasDownloadedCodes ? 'Tải lại (.txt)' : 'Tải mã (.txt)'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-600">
                    Lưu file ở nơi an toàn. Mỗi mã dùng một lần để khôi phục khi mất điện thoại; không chia sẻ các mã này.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 bg-slate-50 p-2 sm:p-3 rounded-xl border border-slate-200">
                    {setupData.backupCodes.map((code, idx) => (
                      <div
                        key={idx}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-center font-mono text-[11px] sm:text-xs font-bold text-amber-700 tracking-wider truncate"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Step 3: Trial verification */}
                <form onSubmit={handleVerify} className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-orange-50 border border-orange-200 space-y-3">
                  <span className="text-xs font-bold text-orange-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" /> Xác nhận thiết lập
                  </span>
                  <p id={codeId} className="text-xs text-slate-600">
                    Nhập 6 chữ số đang hiển thị trên dòng <b className="text-slate-900">KhoiPhuc_MatKhau</b> để hoàn tất:
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      aria-labelledby={codeId}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full min-w-0 sm:flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-center text-xl font-mono tracking-[0.25em] sm:tracking-[0.4em] font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={submitting || verifyCode.length !== 6}
                      className="w-full sm:w-auto px-6 py-2.5 sm:py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs shadow-lg shadow-orange-500/20 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                    >
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      <span>Kích hoạt ngay</span>
                    </button>
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
                    <Clock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    <span>Lưu ý: Nếu mã luôn báo sai, vui lòng kiểm tra tính năng "Đặt giờ tự động" trên điện thoại.</span>
                  </div>
                </form>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-600 text-xs">
                Không thể tải thông tin. Bấm nút thử lại bên dưới.
                <div className="mt-3">
                  <button
                    onClick={loadSetupData}
                    className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-900 font-medium inline-flex items-center gap-2"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Thử lại
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold transition-all text-center whitespace-nowrap shrink-0 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200"
            >
              Bỏ qua, cài đặt sau
            </button>
          </div>
        </div>
      </div>

      <AuthenticatorGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
      />
    </>
  );
};
