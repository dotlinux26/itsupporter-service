import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock3, MapPin, ShieldCheck, Wrench, Loader2 } from 'lucide-react';
import { orderApi, publicApi } from '../../api/client';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { useAuth } from '../../context/AuthContext';

interface BookingInvitation {
  technician_name: string;
  package_name: string;
  price: number;
  duration_minutes: number;
  scheduled_date: string;
  scheduled_start: string;
  scheduled_end: string;
  location: string;
  note: string | null;
  expires_at: string;
}

export function BookingInvitationPage() {
  const location = useLocation();
  const token = location.hash.startsWith('#') ? location.hash.slice(1) : '';
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState<BookingInvitation | null>(null);
  const [turnstileEnabled, setTurnstileEnabled] = useState(true);
  const [turnstileConfigLoaded, setTurnstileConfigLoaded] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('0x4AAAAAAFD6cbdGSfQ4qeog');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const invitePath = `/booking/invite#${encodeURIComponent(token)}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setInvitation(null);
    setError('');
    setTurnstileConfigLoaded(false);
    setTurnstileToken('');
    setTurnstileResetKey((current) => current + 1);
    if (!token) {
      setError('Link mời không hợp lệ / This invitation link is invalid.');
      setLoading(false);
      return () => { active = false; };
    }

    Promise.allSettled([orderApi.getInvitation(token), publicApi.info()])
      .then(([invitationResult, infoResult]) => {
        if (!active) return;
        if (invitationResult.status === 'fulfilled') {
          setInvitation(invitationResult.value.data?.data as BookingInvitation);
        } else {
          setError(invitationResult.reason?.response?.data?.error?.message || 'Link mời không khả dụng hoặc đã hết hạn / This invitation is unavailable or has expired.');
        }

        if (infoResult.status === 'fulfilled') {
          const info = infoResult.value.data?.data;
          if (info?.turnstile_site_key || info?.turnstileSiteKey) {
            setTurnstileSiteKey(info.turnstile_site_key || info.turnstileSiteKey);
          }
          if (info?.turnstile_enabled !== undefined) {
            setTurnstileEnabled(Boolean(info.turnstile_enabled));
          } else if (info?.turnstileEnabled !== undefined) {
            setTurnstileEnabled(Boolean(info.turnstileEnabled));
          }
          setTurnstileConfigLoaded(true);
        } else {
          setError('Không tải được cấu hình xác minh Cloudflare. Vui lòng tải lại link mời / Unable to load Cloudflare verification settings. Please reload this invitation.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  const handleAccept = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!turnstileConfigLoaded) {
      setError(isEn ? 'Cloudflare verification is not ready.' : 'Xác minh Cloudflare chưa sẵn sàng.');
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      setError(isEn ? 'Complete the Cloudflare verification first.' : 'Vui lòng hoàn tất xác minh Cloudflare trước.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const response = await orderApi.acceptInvitation(token, turnstileToken);
      const orderId = Number(response.data?.data?.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        throw new Error('The server returned an invalid order.');
      }
      navigate(`/orders/${orderId}`, { replace: true });
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || (isEn ? 'Unable to confirm this appointment.' : 'Không thể xác nhận lịch hẹn.'));
      setTurnstileToken('');
      setTurnstileResetKey((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || authLoading) {
    return <div className="container mx-auto max-w-3xl py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>;
  }

  return (
    <div className="container mx-auto max-w-3xl space-y-6 py-8">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">{isEn ? 'Appointment invitation' : 'Lời mời đặt lịch dịch vụ'}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {isEn
            ? 'Review the appointment details. No order or shift reservation is made until you confirm.'
            : 'Anh/chị vui lòng kiểm tra thông tin. Hệ thống chưa tạo đơn hoặc giữ ca cho đến khi anh/chị xác nhận.'}
        </p>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {invitation && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{isEn ? 'Technician' : 'Kỹ thuật viên'}</p>
              <p className="mt-1 flex items-center gap-2 font-bold text-slate-900"><Wrench className="h-4 w-4 text-orange-600" />{invitation.technician_name}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{isEn ? 'Service' : 'Dịch vụ'}</p>
              <p className="mt-1 font-bold text-slate-900">{invitation.package_name}</p>
              <p className="mt-1 text-sm text-slate-600">{Number(invitation.price).toLocaleString(isEn ? 'en-US' : 'vi-VN')} {isEn ? 'VND' : 'đ'} · {invitation.duration_minutes} {isEn ? 'minutes' : 'phút'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{isEn ? 'Appointment time' : 'Thời gian hẹn'}</p>
              <p className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                <CalendarDays className="h-4 w-4 text-orange-600" />
                {new Date(`${invitation.scheduled_date}T00:00:00+07:00`).toLocaleDateString(isEn ? 'en-US' : 'vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-600"><Clock3 className="h-4 w-4" />{invitation.scheduled_start} – {invitation.scheduled_end}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{isEn ? 'Location' : 'Địa điểm'}</p>
              <p className="mt-1 flex items-start gap-2 text-sm text-slate-700"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />{invitation.location}</p>
            </div>
          </div>

          {invitation.note && (
            <div>
              <h2 className="text-sm font-bold text-slate-800">{isEn ? 'Issue / request' : 'Tình trạng máy / yêu cầu'}</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{invitation.note}</p>
            </div>
          )}

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {isEn
              ? 'This is an urgent invitation from the technician. Please confirm only if you agree to the service, time and location. The shift is rechecked when you submit and is not held before confirmation.'
              : 'Đây là lời mời lịch gấp từ kỹ thuật viên. Chỉ xác nhận nếu anh/chị đồng ý dịch vụ, giờ và địa điểm. Ca sẽ được kiểm tra lại lúc gửi xác nhận và chưa được giữ trước đó.'}
          </div>

          {!isAuthenticated ? (
            <div className="space-y-3 rounded-xl border border-orange-200 bg-orange-50/50 p-4">
              <p className="text-sm font-medium text-slate-800">{isEn ? 'Sign in or create a customer account to continue. You will return to this invitation afterward.' : 'Đăng nhập hoặc tạo tài khoản khách hàng để tiếp tục. Sau đó hệ thống sẽ quay lại đúng lời mời này.'}</p>
              <div className="flex flex-wrap gap-3">
                <Link to="/login" state={{ from: invitePath }} className="btn btn-primary">{isEn ? 'Sign in and continue' : 'Đăng nhập và tiếp tục'}</Link>
                <Link to="/register" state={{ from: invitePath }} className="btn btn-outline">{isEn ? 'Create account' : 'Tạo tài khoản'}</Link>
              </div>
            </div>
          ) : user?.role !== 'GUEST' ? (
            <div role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {isEn ? 'This invitation can only be accepted by a customer account. Your current session is preserved; switch to a customer account and reopen this link.' : 'Chỉ tài khoản khách hàng mới xác nhận được lời mời. Phiên hiện tại được giữ nguyên; hãy đăng nhập tài khoản khách hàng rồi mở lại link này.'}
            </div>
          ) : !user.phone?.trim() ? (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p>{isEn ? 'Add a contact phone number to your account, then reload this tab to continue. The invitation link will remain here.' : 'Anh/chị cần thêm số điện thoại vào hồ sơ, sau đó tải lại tab này để tiếp tục. Link mời vẫn được giữ tại đây.'}</p>
              <Link to="/profile" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex font-semibold underline">
                {isEn ? 'Open profile in a new tab' : 'Mở hồ sơ ở tab mới'}
              </Link>
            </div>
          ) : !turnstileConfigLoaded ? (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {isEn ? 'Cloudflare verification is not ready. Reload this page before confirming.' : 'Xác minh Cloudflare chưa sẵn sàng. Vui lòng tải lại trang trước khi xác nhận.'}
            </div>
          ) : (
            <form onSubmit={handleAccept} className="space-y-3 border-t border-slate-100 pt-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                {isEn ? 'Cloudflare verification protects this confirmation.' : 'Cloudflare xác minh bảo vệ bước xác nhận này.'}
              </p>
              {turnstileEnabled && (
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  action="booking-invite"
                  resetKey={turnstileResetKey}
                  onVerify={setTurnstileToken}
                  onError={() => setTurnstileToken('')}
                  onExpire={() => setTurnstileToken('')}
                />
              )}
              <button type="submit" className="btn btn-primary w-full py-3" disabled={submitting || (turnstileEnabled && !turnstileToken)}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
                {submitting ? (isEn ? 'Confirming...' : 'Đang xác nhận...') : (isEn ? 'Confirm appointment and create order' : 'Xác nhận lịch và tạo đơn')}
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
