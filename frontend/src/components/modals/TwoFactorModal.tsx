import React, { useState, useEffect, useId } from 'react';
import {
  X,
  ShieldCheck,
  ShieldOff,
  QrCode,
  Key,
  Copy,
  Check,
  Download,
  AlertTriangle,
  Loader2,
  Lock,
} from 'lucide-react';
import { authApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AuthenticatorGuideModal, useSecurityModalFocus } from './AuthenticatorGuideModal';

interface TwoFactorModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'ENABLE' | 'DISABLE';
  onSuccess?: () => void;
}

export const TwoFactorModal: React.FC<TwoFactorModalProps> = ({
  isOpen,
  onClose,
  mode,
  onSuccess,
}) => {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const titleId = useId();
  const tokenId = useId();
  const passwordId = useId();

  // Enable flow states
  const [setupData, setSetupData] = useState<{
    secret: string;
    qrCodeDataUrl: string;
    backupCodes: string[];
  } | null>(null);
  const [tokenInput, setTokenInput] = useState('');

  // Disable flow states
  const [disableSecretOrPass, setDisableSecretOrPass] = useState('');

  useEffect(() => {
    if (!isOpen) { setShowGuideModal(false); return; }
    setErrorMsg('');
    setTokenInput('');
    setDisableSecretOrPass('');

    if (mode === 'ENABLE') {
      load2FASetup();
    }
  }, [isOpen, mode]);

  const load2FASetup = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await authApi.setup2FA();
      const data = res.data?.data || res.data;
      setSetupData(data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể tạo khóa 2FA.');
    } finally {
      setLoading(false);
    }
  };

  const downloadBackupCodes = (codes: string[]) => {
    const text = [
      `=============================================================`,
      `IT SUPPORTER HaUI - MÃ DỰ PHÒNG 2FA ĐĂNG NHẬP (BACKUP CODES)`,
      `=============================================================`,
      `Tài khoản: ${user?.email || 'N/A'} (Họ tên: ${user?.name || 'N/A'})`,
      `Ngày cấp: ${new Date().toLocaleString('vi-VN')}`,
      ``,
      `HƯỚNG DẪN:`,
      `Mỗi mã dưới đây dùng được 1 lần thay cho mã 6 số khi đăng nhập.`,
      ``,
      `DANH SÁCH 8 MÃ DỰ PHÒNG:`,
      ...codes.map((c, i) => `  [${i + 1}]  ${c}`),
      `=============================================================`,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `itsupporter-2fa-backup-codes-${user?.email || 'user'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyKey = () => {
    if (!setupData?.secret) return;
    navigator.clipboard.writeText(setupData.secret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleEnableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData || tokenInput.length !== 6) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      await authApi.confirm2FA(tokenInput, setupData.secret, setupData.backupCodes);
      if (refreshUser) await refreshUser();
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message || 'Mã xác thực không hợp lệ. Vui lòng kiểm tra lại giờ thiết bị.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disableSecretOrPass.trim()) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      await authApi.disable2FA(disableSecretOrPass.trim());
      if (refreshUser) await refreshUser();
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Mật khẩu hoặc mã 2FA không chính xác.');
    } finally {
      setSubmitting(false);
    }
  };

  const panelRef = useSecurityModalFocus(isOpen, onClose, showGuideModal);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div ref={panelRef} role="dialog" aria-modal={!showGuideModal} aria-hidden={showGuideModal || undefined} aria-labelledby={titleId} tabIndex={-1} className="relative w-full max-w-xl bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90svh] focus:outline-none">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`p-2 rounded-xl ${
                  mode === 'ENABLE'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {mode === 'ENABLE' ? <ShieldCheck className="w-5 h-5" /> : <ShieldOff className="w-5 h-5" />}
              </div>
              <div>
                <h3 id={titleId} className="text-base font-bold text-slate-900">
                  {mode === 'ENABLE' ? 'Bật xác thực 2 bước (2FA)' : 'Tắt xác thực 2 bước (2FA)'}
                </h3>
                <p className="text-xs text-slate-600">
                  {mode === 'ENABLE'
                    ? 'Yêu cầu mã 6 số mỗi khi đăng nhập tài khoản'
                    : 'Hạ cấp bảo mật, chỉ cần mật khẩu để đăng nhập'}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng thiết lập xác thực hai bước"
              onClick={onClose}
              className="shrink-0 p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm text-slate-700">
            {mode === 'ENABLE' ? (
              loading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                  <p className="text-xs">Đang tạo mã thiết lập...</p>
                </div>
              ) : setupData ? (
                <form onSubmit={handleEnableSubmit} className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                        <QrCode className="w-4 h-4" /> Thêm vào Google Authenticator
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowGuideModal(true)}
                        className="text-xs text-emerald-700 hover:text-emerald-800 underline font-medium"
                      >
                        Xem hướng dẫn
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3.5 rounded-xl border border-slate-200">
                      {setupData.qrCodeDataUrl && (
                        <div className="p-2 bg-white rounded-xl shrink-0">
                          <img
                            src={setupData.qrCodeDataUrl}
                            alt="2FA QR"
                            className="w-32 h-32 block"
                          />
                        </div>
                      )}
                      <div className="flex-1 space-y-2 text-xs w-full">
                        <p className="text-slate-600 leading-relaxed">
                          Tên khóa sẽ hiển thị trên app là: <code className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-mono">2FA_DangNhap</code>
                        </p>
                        <div>
                          <span className="text-[11px] text-slate-500 block mb-1">Khóa nhập tay:</span>
                          <div className="flex min-w-0 items-center gap-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200">
                            <code className="text-[11px] font-mono text-emerald-700 tracking-wider break-all flex-1 select-all">
                              {setupData.secret}
                            </code>
                            <button
                              type="button"
                              aria-label="Sao chép khóa thiết lập 2FA"
                              onClick={handleCopyKey}
                              className="p-1 rounded bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900"
                            >
                              {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Backup codes */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                        <Key className="w-4 h-4" /> Mã dự phòng
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadBackupCodes(setupData.backupCodes)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Tải về (.txt)
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">Lưu mã ở nơi an toàn. Mỗi mã thay thế mã 2FA một lần khi bạn không có điện thoại.</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                      {setupData.backupCodes.map((code, idx) => (
                        <div key={idx} className="p-1 text-center font-mono text-xs font-bold text-amber-700 bg-white rounded">
                          {code}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Verification input */}
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                    <label htmlFor={tokenId} className="text-xs font-bold text-emerald-700 block">
                      Nhập mã 6 số từ Google Authenticator để xác nhận:
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        id={tokenId}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="000000"
                        className="min-w-0 w-full sm:flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-center text-xl font-mono tracking-[0.4em] font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={submitting || tokenInput.length !== 6}
                        className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                      >
                        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        Bật 2FA
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </form>
              ) : null
            ) : (
              // DISABLE FLOW
              <form onSubmit={handleDisableSubmit} className="space-y-4">
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-800 leading-relaxed">
                    <b>Cảnh báo:</b> Khi tắt xác thực 2 bước, tài khoản của bạn sẽ chỉ được bảo vệ bằng mật khẩu. Bất kỳ ai có mật khẩu đều có thể đăng nhập mà không cần xác nhận điện thoại.
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={passwordId} className="text-xs font-semibold text-slate-700 block">
                    Nhập Mật khẩu hiện tại HOẶC Mã 2FA 6 số để xác nhận:
                  </label>
                  <div className="relative">
                    <input
                      id={passwordId}
                      type="password"
                      value={disableSecretOrPass}
                      onChange={(e) => setDisableSecretOrPass(e.target.value)}
                      placeholder="Mật khẩu hoặc mã 6 số..."
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 pl-10 text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                      autoFocus
                    />
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !disableSecretOrPass.trim()}
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-600/20"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Xác nhận tắt 2FA
                  </button>
                </div>
              </form>
            )}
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
