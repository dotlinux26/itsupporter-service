import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  CheckCircle2,
  AlertTriangle,
  User,
  Phone,
  Mail,
  Loader2,
  Lock,
} from 'lucide-react';
import { publicApi } from '../../api/client';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { useTranslation } from 'react-i18next';
import { useSEO } from '../../hooks/useSEO';

export const AccountRecoveryPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  useSEO({
    title: isEn ? 'Account Recovery Support | IT Supporter HaUI' : 'Cứu trợ tài khoản | IT Supporter HaUI',
    description: isEn
      ? 'Request IT Supporter HaUI account assistance if you have lost your authenticator device and backup codes. Ownership verification is required.'
      : 'Gửi yêu cầu cứu trợ IT Supporter HaUI khi mất thiết bị xác thực và mã dự phòng. Đội hỗ trợ xác minh quyền sở hữu trước khi khôi phục.',
    canonical: 'https://itsupporter.io.vn/account-recovery',
  });
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [turnstileEnabled, setTurnstileEnabled] = useState(true);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('0x4AAAAAAFD6cbdGSfQ4qeog');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const fieldsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errorMsg) fieldsRef.current?.scrollTo({ top: 0 });
  }, [errorMsg]);

  useEffect(() => {
    publicApi.info().then((res) => {
      const info = res.data?.data;
      if (!info) return;
      if (info.turnstile_site_key || info.turnstileSiteKey) {
        setTurnstileSiteKey(info.turnstile_site_key || info.turnstileSiteKey);
      }
      if (info.turnstile_enabled !== undefined) {
        setTurnstileEnabled(Boolean(info.turnstile_enabled));
      } else if (info.turnstileEnabled !== undefined) {
        setTurnstileEnabled(Boolean(info.turnstileEnabled));
      }
    }).catch((err) => {
      console.error('Failed to load Turnstile settings:', err);
    });
  }, []);

  // Client-side link and HTML detector to protect against spam and XSS
  const containsUrlOrLink = (str: string) => {
    // Loại bỏ định dạng email trước để không báo nhầm đuôi tên miền email (@gmail.com, ...)
    const withoutEmail = str.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '');
    const urlPattern = /(https?:\/\/|ftp:\/\/|www\.[a-zA-Z0-9-]+\.[a-zA-Z]{2,})/i;
    return urlPattern.test(withoutEmail);
  };

  const containsHtml = (str: string) => {
    return /<[^>]*>/i.test(str);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    // Security check: no HTML tags and no web links in text fields
    if (containsHtml(usernameOrEmail) || containsHtml(fullName) || containsHtml(contactPhone) || containsHtml(contactEmail) || containsHtml(reason)) {
      setErrorMsg(isEn ? 'Use plain text without HTML code.' : 'Vui lòng nhập văn bản thuần túy, không chứa mã HTML.');
      return;
    }

    if (containsUrlOrLink(fullName)) {
      setErrorMsg(isEn ? 'Do not include links in your name.' : 'Vui lòng không nhập đường link trong họ và tên.');
      return;
    }

    if (containsUrlOrLink(reason)) {
      setErrorMsg(isEn ? 'For your security, remove any links from the explanation.' : 'Để bảo đảm an toàn, vui lòng xóa đường link trong phần lý do.');
      return;
    }

    if (!usernameOrEmail.trim() || !fullName.trim() || !contactPhone.trim() || !reason.trim()) {
      setErrorMsg(isEn ? 'Complete all required fields.' : 'Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      setErrorMsg(isEn ? 'Complete the Cloudflare Turnstile security check.' : 'Vui lòng hoàn thành xác thực Cloudflare Turnstile.');
      return;
    }

    if (reason.trim().length > 1000) {
      setErrorMsg(isEn ? 'Keep your explanation within 1,000 characters.' : 'Mô tả lý do không được vượt quá 1000 ký tự.');
      return;
    }

    setSubmitting(true);
    try {
      await publicApi.submitRecoveryRequest({
        usernameOrEmail: usernameOrEmail.trim(),
        fullName: fullName.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim() || undefined,
        reason: reason.trim(),
        'cf-turnstile-response': turnstileToken,
        turnstileToken,
      });
      setIsSuccess(true);
    } catch (err: any) {
      setTurnstileResetKey((prev) => prev + 1);
      setTurnstileToken('');
      const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message;
      setErrorMsg(msg || (isEn ? 'Unable to submit your request. Please try again later.' : 'Lỗi khi gửi yêu cầu. Vui lòng thử lại sau.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="recovery"
      fixedHeight
      title={isEn ? 'We’re here to help.' : 'Cứu trợ tài khoản.'}
      description={isEn ? 'Lost your authenticator and backup codes? Send a request so the team can verify your account.' : 'Mất thiết bị xác thực và mã dự phòng? Gửi thông tin để đội ngũ hỗ trợ xác minh tài khoản.'}
    >
          {isSuccess ? (
            <div className="auth-access-form">
              <div className="auth-fields-scroll flex flex-col text-center">
                <div className="my-auto space-y-4 py-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-text">{isEn ? 'Request received!' : 'Đã nhận yêu cầu cứu trợ!'}</h3>
                <p className="text-xs text-text-secondary mt-2 leading-relaxed">
                  {isEn ? 'The IT Supporter team will review your request and contact you using the details provided. Access is restored only after ownership is verified.' : 'Đội IT Supporter sẽ kiểm tra và liên hệ theo thông tin bạn cung cấp. Quyền truy cập chỉ được khôi phục sau khi xác minh chủ tài khoản.'}
                </p>
              </div>
                </div>
              </div>
                <Link
                  to="/"
                  className="btn btn-primary w-full py-3"
                >
                  {isEn ? 'Back to home' : 'Về trang chủ'}
                </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="auth-access-form">
              <div ref={fieldsRef} className="auth-fields-scroll space-y-4">
              {/* Error Alert */}
              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">{errorMsg}</div>
                </div>
              )}
              {/* Username / Email */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="usernameOrEmail" className="label">
                  {isEn ? 'Account or email' : 'Tài khoản cần cứu trợ'} <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <input
                    id="usernameOrEmail"
                    type="text"
                    autoComplete="username"
                    value={usernameOrEmail}
                    onChange={(e) => setUsernameOrEmail(e.target.value)}
                    placeholder={isEn ? 'Email or username' : 'Email hoặc tên tài khoản'}
                    className="input pl-10"
                    required
                  />
                  <User className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                </div>
              </div>

              {/* Full Name */}
              <div className="space-y-1">
                <label htmlFor="fullName" className="label">
                  {isEn ? 'Account holder’s name' : 'Họ tên chủ tài khoản'} <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isEn ? 'Your full name' : 'Nguyễn Văn A'}
                    className="input pl-10"
                    required
                  />
                  <User className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                </div>
              </div>
              </div>

              {/* Contact Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="contactPhone" className="label">
                    {isEn ? 'Contact phone' : 'Điện thoại liên hệ'} <span className="text-primary">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="contactPhone"
                      type="tel"
                      autoComplete="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="0981234567"
                      className="input pl-10"
                      required
                    />
                    <Phone className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="contactEmail" className="label">
                    {isEn ? 'Contact email (optional)' : 'Email liên hệ (nếu có)'}
                  </label>
                  <div className="relative">
                    <input
                      id="contactEmail"
                      type="email"
                      autoComplete="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="email@example.com"
                      className="input pl-10"
                    />
                    <Mail className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                  </div>
                </div>
              </div>

              {/* Reason / Details */}
              <div className="space-y-1">
                <div className="flex flex-col items-start gap-1">
                  <label htmlFor="reason" className="label mb-0">
                    {isEn ? 'Why did you lose access?' : 'Lý do mất quyền truy cập'} <span className="text-primary">*</span>
                  </label>
                  <div className="flex w-full items-center justify-between gap-2.5">
                    <span className="text-[11px] text-gray-500 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> {isEn ? 'No links or HTML' : 'Không nhập link hoặc HTML'}
                    </span>
                    <span className={`text-[11px] font-mono ${reason.length >= 1000 ? 'text-red-600 font-bold' : reason.length > 900 ? 'text-amber-600' : 'text-gray-500'}`}>
                      {reason.length}/1000
                    </span>
                  </div>
                </div>
                <textarea
                  id="reason"
                  rows={3}
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={isEn ? 'Briefly describe what happened and when you lost access.' : 'Mô tả ngắn gọn sự cố và thời điểm bạn mất quyền truy cập.'}
                  className="input resize-none leading-relaxed"
                  required
                />
              </div>

              <p className="rounded-xl border border-orange-100 bg-orange-50/60 px-3 py-2.5 text-xs leading-6 text-slate-600">
                {isEn ? 'Do not send passwords, OTPs, backup codes or identity document numbers. See our ' : 'Không gửi mật khẩu, OTP, mã dự phòng hoặc số giấy tờ tùy thân. Xem '}
                <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline">{isEn ? 'privacy policy' : 'chính sách quyền riêng tư'}</Link>.
              </p>

              {turnstileEnabled && (
                <TurnstileWidget
                  responsive
                  siteKey={turnstileSiteKey}
                  action="booking"
                  theme="light"
                  resetKey={turnstileResetKey}
                  onVerify={setTurnstileToken}
                  onError={() => setTurnstileToken('')}
                  onExpire={() => setTurnstileToken('')}
                />
              )}

              {turnstileEnabled && !turnstileToken && (
                <p className="text-center text-xs text-text-secondary">
                  {isEn ? 'Complete the security check above to send your request.' : 'Hoàn thành xác thực phía trên để gửi yêu cầu.'}
                </p>
              )}
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={submitting || (turnstileEnabled && !turnstileToken)}
                className="btn btn-primary w-full py-3"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {isEn ? 'Send recovery request' : 'Gửi yêu cầu cứu trợ'}
              </button>

            </form>
          )}
    </AuthLayout>
  );
};
