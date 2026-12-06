import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Loader2, Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/client';

export function DeleteAccountSection() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') || false;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const phraseRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmation, setConfirmation] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const phrase = isEn ? 'I agree' : 'tôi đồng ý';
  const copy = (vi: string, en: string) => isEn ? en : vi;

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  useEffect(() => {
    setConfirmation('');
    setError('');
  }, [isEn]);

  useEffect(() => {
    if (open && step === 2) phraseRef.current?.focus();
  }, [open, step]);

  const start = () => {
    setStep(1);
    setConfirmation('');
    setPassword('');
    setTwoFactorCode('');
    setError('');
    setOpen(true);
  };

  const removeAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || step !== 2 || confirmation !== phrase || !password || (user?.is_2fa_enabled && !twoFactorCode.trim())) return;
    setSubmitting(true);
    setError('');
    try {
      await authApi.deleteAccount({
        locale: isEn ? 'en' : 'vi', confirmation, currentPassword: password,
        twoFactorCode: user?.is_2fa_enabled ? twoFactorCode.trim() : undefined,
      });
      try { if (user) sessionStorage.removeItem(`recovery_prompt_dismissed_${user.id}`); } catch { /* Storage can be unavailable in private contexts. */ }
      setOpen(false);
      queryClient.clear();
      window.dispatchEvent(new Event('auth:session-expired'));
      navigate('/login', { replace: true, state: { accountDeleted: true } });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || copy('Chưa thể xóa tài khoản. Vui lòng thử lại.', 'Unable to delete your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-rose-50 p-2.5 text-rose-600"><Trash2 className="h-6 w-6" aria-hidden="true" /></span>
            <div>
              <h3 className="font-bold text-slate-900">{copy('Xóa tài khoản', 'Delete account')}</h3>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
                {user?.role === 'GUEST'
                  ? copy('Xóa hồ sơ cá nhân và thu hồi quyền truy cập. Thao tác này không thể hoàn tác.', 'Remove your personal profile and revoke access. This cannot be undone.')
                  : copy('Tài khoản nhân sự cần liên hệ quản trị viên để bàn giao công việc, đối soát và xử lý yêu cầu xóa.', 'Staff accounts must contact an administrator for handover, settlement and deletion.')}
              </p>
            </div>
          </div>
          {user?.role === 'GUEST' && (
            <button type="button" onClick={start} className="btn btn-danger self-start text-sm sm:shrink-0">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> {copy('Xóa tài khoản', 'Delete account')}
            </button>
          )}
        </div>
      </section>

      {open && (
        <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={descriptionId}
          onCancel={(event) => { event.preventDefault(); if (!submitting) setOpen(false); }}
          className="fixed inset-0 m-auto max-h-[90svh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-3xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-600">{copy(`Bước ${step} / 2`, `Step ${step} / 2`)}</span>
            <button type="button" disabled={submitting} onClick={() => setOpen(false)} aria-label={copy('Đóng', 'Close')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-5 sm:p-6">
            <span className="mb-4 inline-flex rounded-2xl bg-rose-50 p-3 text-rose-600"><AlertTriangle className="h-7 w-7" aria-hidden="true" /></span>
            <h2 id={titleId} className="text-2xl font-bold tracking-tight">{copy('Xác nhận xóa tài khoản', 'Confirm account deletion')}</h2>
            <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-slate-600">
              {copy('Tài khoản sẽ bị xóa thông tin nhận diện và đăng xuất trên mọi phiên. Bạn không thể khôi phục hồ sơ bằng mật khẩu hoặc mã dự phòng cũ.', 'Your identifying profile will be removed and all sessions will lose access. Your old password and backup codes cannot restore it.')}
            </p>
            {step === 1 ? (
              <>
                <ul className="my-5 list-disc space-y-3 pl-5 text-sm leading-relaxed text-slate-600">
                  <li>{copy('Thông tin hồ sơ, mã bảo mật, thông báo, đánh giá và hội thoại gắn với các đơn của bạn sẽ được gỡ bỏ.', 'Profile details, security codes, notifications, reviews and conversations attached to your orders will be removed.')}</li>
                  <li>{copy('Lịch sử dịch vụ, thanh toán và nhật ký cần cho đối soát vẫn được giữ với tài khoản đã ẩn danh. Bản sao lưu và thông báo đã gửi ra bên ngoài không được xóa tự động.', 'Service, payment and necessary audit records remain linked to an anonymized account. Backups and previously sent external notifications are not automatically erased.')}</li>
                  <li>{copy('Bạn phải hoàn tất hoặc hủy hợp lệ các đơn đang xử lý và thanh toán khoản còn thiếu trước khi xóa.', 'You must complete or cancel active orders where permitted and settle unpaid charges before deletion.')}</li>
                </ul>
                <div className="flex flex-wrap justify-end gap-3">
                  <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">{copy('Giữ tài khoản', 'Keep account')}</button>
                  <button type="button" onClick={() => setStep(2)} className="btn btn-danger">{copy('Tiếp tục xác nhận', 'Continue')}</button>
                </div>
              </>
            ) : (
              <form onSubmit={removeAccount} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="delete-confirmation" className="label">{copy('Nhập chính xác câu sau để xác nhận:', 'Type this exact phrase to confirm:')} <strong className="select-all text-rose-600">{phrase}</strong></label>
                  <input ref={phraseRef} id="delete-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required className="input" disabled={submitting} />
                </div>
                <div>
                  <label htmlFor="delete-password" className="label">{copy('Mật khẩu hiện tại', 'Current password')}</label>
                  <input id="delete-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required maxLength={128} className="input" disabled={submitting} />
                </div>
                {user?.is_2fa_enabled && (
                  <div>
                    <label htmlFor="delete-2fa" className="label">{copy('Mã 2FA đăng nhập hoặc mã dự phòng', 'Sign-in 2FA or backup code')}</label>
                    <input id="delete-2fa" value={twoFactorCode} onChange={(event) => setTwoFactorCode(event.target.value)} autoComplete="one-time-code" required maxLength={64} className="input font-mono" disabled={submitting} />
                  </div>
                )}
                {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
                <div className="flex flex-wrap justify-between gap-3 pt-2">
                  <button type="button" disabled={submitting} onClick={() => { setStep(1); setPassword(''); setTwoFactorCode(''); setError(''); }} className="btn btn-secondary"><ArrowLeft className="h-4 w-4" />{copy('Quay lại', 'Back')}</button>
                  <button type="submit" disabled={submitting || confirmation !== phrase || !password || Boolean(user?.is_2fa_enabled && !twoFactorCode.trim())} className="btn btn-danger">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    {copy('Xóa vĩnh viễn', 'Delete permanently')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
