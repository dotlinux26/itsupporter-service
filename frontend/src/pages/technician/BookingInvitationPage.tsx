import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Link2, Loader2, Send } from 'lucide-react';
import { publicApi, orderApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface ServicePackage {
  id: number;
  name: string;
  name_en?: string;
  price: number;
  duration_minutes: number;
}

interface Slot {
  start: string;
  end: string;
  available: boolean;
  technicians: Array<{ id: number }>;
}

function getHanoiDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function BookingInvitationPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const { user } = useAuth();
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [packageId, setPackageId] = useState('');
  const [date, setDate] = useState(getHanoiDate);
  const [start, setStart] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const technicianId = user?.id;

  useEffect(() => {
    Promise.all([publicApi.packages(), publicApi.info()])
      .then(([packagesResponse, infoResponse]) => {
        const packageList = (packagesResponse.data?.data || []) as ServicePackage[];
        setPackages(packageList);
        if (packageList.length) setPackageId(String(packageList[0].id));
        const address = infoResponse.data?.data?.workshop_address;
        if (address) setLocation(address);
      })
      .catch((requestError) => {
        setError(requestError.response?.data?.error?.message || 'Không thể tải gói dịch vụ (Unable to load service packages).');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!date || !technicianId) return;
    let active = true;
    setLoadingSlots(true);
    setError('');
    setStart('');
    publicApi.slots(date)
      .then((response) => {
        if (!active) return;
        const allSlots = (response.data?.data || []) as Slot[];
        setSlots(allSlots.filter((slot) => slot.available && slot.technicians.some((technician) => technician.id === technicianId)));
      })
      .catch((requestError) => {
        if (!active) return;
        setSlots([]);
        setError(requestError.response?.data?.error?.message || 'Không thể tải ca làm còn trống (Unable to load available shifts).');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => { active = false; };
  }, [date, technicianId]);

  const handleCreateInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setInviteUrl('');
    setCopied(false);
    if (!packageId || !start || !note.trim()) {
      setError(isEn ? 'Choose a service and time, and describe the issue.' : 'Chọn gói, giờ hẹn và nhập mô tả tình trạng máy.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await orderApi.createInvitation({
        packageId: Number(packageId),
        scheduledDate: date,
        scheduledStart: start,
        location,
        note: note.trim(),
      });
      const token = response.data?.data?.token;
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
        throw new Error('The server returned an invalid invitation link.');
      }
      setInviteUrl(`${window.location.origin}/booking/invite#${token}`);
    } catch (requestError: any) {
      setError(requestError.response?.data?.error?.message || requestError.message || (isEn ? 'Unable to create the invitation.' : 'Không thể tạo link mời.'));
    } finally {
      setSubmitting(false);
    }
  };

  const copyInvitation = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setError(isEn ? 'Unable to copy the invitation link. Please copy it from the field above.' : 'Không sao chép được link. Anh hãy copy trực tiếp trong ô phía trên.');
    }
  };

  if (loading) {
    return <div className="container mx-auto max-w-3xl py-12 text-center text-sm text-slate-500">{t('common.loading')}</div>;
  }

  return (
    <div className="container mx-auto max-w-3xl space-y-6 py-8">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Send className="h-6 w-6 text-primary" />
          {isEn ? 'Invite a customer to book' : 'Mời khách đặt lịch'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {isEn
            ? 'Create an urgent appointment invitation for one of your available shifts. The customer reviews and confirms it before an order is created.'
            : 'Tạo lời mời lịch gấp trong ca bạn còn trống. Khách sẽ đăng nhập, xem lại và xác nhận trước khi hệ thống tạo đơn.'}
        </p>
      </header>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        {isEn
          ? 'This invite can be used for appointments within the standard 4-hour window. It does not reserve the shift; availability is checked again when the customer confirms. The link expires at the appointment start.'
          : 'Link mời cho phép đặt lịch trong khoảng dưới 4 giờ. Link chưa giữ chỗ; hệ thống kiểm tra ca lần nữa khi khách xác nhận. Link hết hạn lúc ca bắt đầu.'}
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleCreateInvitation} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div>
          <label htmlFor="invite-package" className="label">{isEn ? 'Service package' : 'Gói dịch vụ'}</label>
          <select id="invite-package" className="input" value={packageId} onChange={(event) => setPackageId(event.target.value)} required>
            {packages.map((item) => (
              <option key={item.id} value={item.id}>
                {(isEn && item.name_en) || item.name} · {Number(item.price).toLocaleString(isEn ? 'en-US' : 'vi-VN')} {isEn ? 'VND' : 'đ'}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="invite-date" className="label">{isEn ? 'Appointment date' : 'Ngày hẹn'}</label>
            <input id="invite-date" type="date" min={getHanoiDate()} className="input" value={date} onChange={(event) => setDate(event.target.value)} required />
          </div>
          <div>
            <label htmlFor="invite-time" className="label">{isEn ? 'Available start time' : 'Giờ bắt đầu còn trống'}</label>
            <select id="invite-time" className="input" value={start} onChange={(event) => setStart(event.target.value)} required disabled={loadingSlots}>
              <option value="">{loadingSlots ? (isEn ? 'Loading shifts...' : 'Đang tải ca...') : (isEn ? 'Select a shift' : 'Chọn ca')}</option>
              {slots.map((slot) => <option key={slot.start} value={slot.start}>{slot.start} – {slot.end}</option>)}
            </select>
            {!loadingSlots && slots.length === 0 && (
              <p className="mt-1 text-xs text-slate-500">{isEn ? 'No available shifts for this date.' : 'Ngày này không có ca trống của bạn.'}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="invite-location" className="label">{isEn ? 'Service location' : 'Địa điểm'}</label>
          <input id="invite-location" className="input" value={location} onChange={(event) => setLocation(event.target.value)} maxLength={500} required />
        </div>

        <div>
          <label htmlFor="invite-note" className="label">{isEn ? 'Device issue / customer request' : 'Tình trạng máy / yêu cầu của khách'}</label>
          <textarea id="invite-note" className="input min-h-24 resize-y" value={note} onChange={(event) => setNote(event.target.value)} minLength={5} maxLength={1000} required />
        </div>

        <button type="submit" className="btn btn-primary w-full py-3" disabled={submitting || loadingSlots || !slots.length}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          {submitting ? (isEn ? 'Creating invite...' : 'Đang tạo link...') : (isEn ? 'Create invitation link' : 'Tạo link mời khách')}
        </button>
      </form>

      {inviteUrl && (
        <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5" aria-live="polite">
          <h2 className="font-bold text-emerald-900">{isEn ? 'Invitation link is ready' : 'Đã tạo link mời'}</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input readOnly value={inviteUrl} className="input min-w-0 bg-white text-xs" aria-label={isEn ? 'Invitation link' : 'Link mời'} />
            <button type="button" onClick={copyInvitation} className="btn btn-primary shrink-0">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? (isEn ? 'Copied' : 'Đã sao chép') : (isEn ? 'Copy link' : 'Sao chép link')}
            </button>
          </div>
          <p className="text-xs text-emerald-800">{isEn ? 'Share this link with the customer. It can only create one order.' : 'Gửi link này cho khách. Mỗi link chỉ xác nhận tạo được một đơn.'}</p>
        </section>
      )}
    </div>
  );
}
