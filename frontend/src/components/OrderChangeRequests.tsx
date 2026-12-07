import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Check, CheckCircle2, Clock3, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import { orderApi } from '../api/client';
import { parseServerDate } from '../utils/date';
import type { OrderChangeDecision, OrderChangeRequest, OrderChangeRequestsData, OrderChangeSlot, OrderChangeType } from '../types/orderChangeRequests';

interface ChangeableOrder {
  id: number;
  status: string;
  scheduled_date: string;
  scheduled_start: string;
  scheduled_end: string;
  started_at?: string | null;
  payment_status?: string;
  technician_id?: number | null;
  updated_at?: string;
}

interface OrderChangeRequestsProps {
  order: ChangeableOrder;
  onChanged: () => void | Promise<void>;
}

type RequestAction = { type: OrderChangeType } | { type: 'REVIEW'; request: OrderChangeRequest; decision: OrderChangeDecision };

function errorMessage(error: any, fallback: string): string {
  const message: unknown = error.response?.data?.error?.message || error.response?.data?.message;
  return typeof message === 'string' ? message : fallback;
}

function vietnamToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function scheduledTime(date: string | null | undefined, start?: string | null, end?: string | null): string {
  if (!date) return '—';
  const day = date.slice(0, 10).split('-');
  const formatted = day.length === 3 ? `${day[2]}/${day[1]}/${day[0]}` : date;
  return `${formatted}${start ? ` · ${start.slice(0, 5)}${end ? `–${end.slice(0, 5)}` : ''}` : ''}`;
}

export function OrderChangeRequests({ order, onChanged }: OrderChangeRequestsProps) {
  const { i18n } = useTranslation();
  const isEn = Boolean(i18n.language?.startsWith('en'));
  const copy = (vi: string, en: string) => isEn ? en : vi;
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const changedRef = useRef(onChanged);
  changedRef.current = onChanged;
  const currentOrderId = useRef(order.id);
  currentOrderId.current = order.id;
  const requestGeneration = useRef(0);
  const [data, setData] = useState<OrderChangeRequestsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [action, setAction] = useState<RequestAction | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  const [slots, setSlots] = useState<OrderChangeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const modalOpen = action !== null;

  const reload = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setLoadError('');
    try {
      const response = await orderApi.changeRequests(order.id);
      if (generation === requestGeneration.current) setData(response.data.data);
    } catch (error) {
      if (generation === requestGeneration.current) setLoadError(errorMessage(error, isEn ? 'Unable to load change requests.' : 'Không tải được yêu cầu thay đổi đơn.'));
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }, [order.id, isEn]);

  useEffect(() => {
    setData(null);
    setAction(null);
    setFeedback('');
    setSaving(false);
    setSubmitError('');
  }, [order.id]);

  useEffect(() => {
    void reload();
    return () => { requestGeneration.current++; };
  }, [reload, order.status, order.scheduled_date, order.scheduled_start, order.scheduled_end, order.technician_id, order.updated_at]);

  useEffect(() => {
    if (!modalOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    headingRef.current?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [modalOpen]);

  useEffect(() => {
    if (action?.type !== 'RESCHEDULE') return;
    let active = true;
    setSlots([]);
    setStart('');
    setSlotsError('');
    if (!date) { setSlotsLoading(false); return; }
    setSlotsLoading(true);
    orderApi.changeSlots(order.id, date).then((response) => {
      if (active) setSlots(response.data.data.slots || []);
    }).catch((error) => {
      if (active) setSlotsError(errorMessage(error, isEn ? 'Unable to load available times.' : 'Không tải được khung giờ trống.'));
    }).finally(() => {
      if (active) setSlotsLoading(false);
    });
    return () => { active = false; };
  }, [action?.type, date, order.id, slotsVersion, isEn]);

  const ready = Boolean(data) && !loading && !loadError;
  const pending = data?.requests.find((request) => request.status === 'PENDING');
  const mutable = ['PENDING', 'CONFIRMED'].includes(order.status) && !order.started_at && order.payment_status !== 'PAID';
  const canRequest = ready && mutable && data?.can_request && !pending;
  const canReschedule = Boolean(canRequest && data?.can_reschedule);
  const canCancel = Boolean(canRequest && data?.can_cancel);
  const canReview = Boolean(ready && data?.can_review);
  const availableSlots = slots.filter((slot) => slot.available);
  const sameTime = date === order.scheduled_date.slice(0, 10) && start === order.scheduled_start.slice(0, 5);
  const validSlot = /^\d{4}-\d{2}-\d{2}$/.test(date) && !slotsLoading && !slotsError && availableSlots.some((slot) => slot.start === start);
  const validReview = action?.type === 'REVIEW' && canReview && data?.requests.some((request) => request.id === action.request.id && request.status === 'PENDING');
  const canSubmit = Boolean(action && (action.type === 'REVIEW' ? validReview : note.trim() && (action.type === 'CANCEL' ? canCancel : canReschedule && validSlot && !sameTime)));
  const isReview = action?.type === 'REVIEW';
  const actionType = action?.type === 'REVIEW' ? action.request.type : action?.type;

  const openRequest = (type: OrderChangeType) => {
    setNote('');
    setSubmitError('');
    setFeedback('');
    setStart('');
    setDate(order.scheduled_date.slice(0, 10) >= vietnamToday() ? order.scheduled_date.slice(0, 10) : vietnamToday());
    setAction({ type });
  };

  const openReview = (request: OrderChangeRequest, decision: OrderChangeDecision) => {
    setNote('');
    setSubmitError('');
    setFeedback('');
    setAction({ type: 'REVIEW', request, decision });
  };

  const refreshAll = async () => {
    const results = await Promise.allSettled([reload(), Promise.resolve().then(() => changedRef.current())]);
    if (results[1].status === 'rejected') setLoadError(copy('Chưa tải lại được đơn hàng. Vui lòng bấm tải lại.', 'Unable to refresh the order. Use the refresh button to retry.'));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!action || !canSubmit || saving) return;
    const targetId = order.id;
    setSaving(true);
    setSubmitError('');
    try {
      const response = action.type === 'REVIEW'
        ? await orderApi.reviewChangeRequest(targetId, action.request.id, { decision: action.decision, note: note.trim() || undefined })
        : await orderApi.createChangeRequest(targetId, { type: action.type, note: note.trim(), ...(action.type === 'RESCHEDULE' ? { requestedDate: date, requestedStart: start } : {}) });
      if (currentOrderId.current !== targetId) return;
      const updated = response.data.data;
      setData((current) => current ? { ...current, requests: [updated, ...current.requests.filter((request) => request.id !== updated.id)], can_request: false, can_reschedule: false, can_cancel: false, can_review: false } : current);
      setAction(null);
      setFeedback(action.type === 'REVIEW'
        ? (action.decision === 'ACCEPTED' ? copy('Đã chấp thuận yêu cầu.', 'Request accepted.') : copy('Đã từ chối yêu cầu.', 'Request declined.'))
        : copy('Đã gửi yêu cầu và đang chờ duyệt. Việc gửi yêu cầu không tự thay đổi đơn hàng.', 'Request sent for approval. Sending a request does not change the order.'));
      await refreshAll();
    } catch (error) {
      if (currentOrderId.current !== targetId) return;
      setSubmitError(errorMessage(error, copy('Không thể xử lý yêu cầu. Vui lòng thử lại.', 'Unable to process the request. Please try again.')));
      void reload();
      if (action.type === 'RESCHEDULE') setSlotsVersion((value) => value + 1);
    } finally {
      if (currentOrderId.current === targetId) setSaving(false);
    }
  };

  const timestamp = (value: string) => {
    const parsed = parseServerDate(value);
    return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(isEn ? 'en-GB' : 'vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(parsed);
  };
  const requestLabel = (type: OrderChangeType) => type === 'CANCEL' ? copy('Yêu cầu hủy đơn', 'Cancellation request') : copy('Yêu cầu đổi lịch', 'Reschedule request');
  const statusLabel = (status: OrderChangeRequest['status']) => status === 'PENDING' ? copy('Chờ duyệt', 'Pending') : status === 'ACCEPTED' ? copy('Đã chấp thuận', 'Accepted') : copy('Đã từ chối', 'Declined');

  if (!modalOpen && !loading && !loadError && !data?.can_request && !data?.requests.length) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><CalendarClock className="h-4 w-4 text-orange-600" aria-hidden="true" />{copy('Đổi lịch và hủy đơn', 'Reschedule and cancellation')}</h3>
        <button type="button" onClick={() => { void refreshAll(); }} disabled={loading || saving} aria-label={copy('Tải lại yêu cầu và đơn hàng', 'Refresh requests and order')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" /></button>
      </div>
      {loading && !data && <p role="status" className="mt-3 text-xs text-slate-500">{copy('Đang tải yêu cầu…', 'Loading requests…')}</p>}
      {loadError && <div role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-xs leading-6 text-rose-700">{loadError} <button type="button" onClick={() => { void reload(); }} className="font-semibold underline">{copy('Thử lại', 'Retry')}</button></div>}
      {feedback && <p role="status" className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs leading-6 text-emerald-800"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />{feedback}</p>}
      {pending && <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs leading-6 text-amber-900"><Clock3 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />{copy('Có yêu cầu đang chờ duyệt. Việc gửi yêu cầu không tự đổi lịch hoặc hủy đơn.', 'A request is pending. Sending a request does not reschedule or cancel the order.')}</p>}
      {canRequest && (
        <div className="mt-3 space-y-3">
          <p className="text-xs leading-6 text-slate-500">{copy(`Đổi lịch cần gửi trước giờ hẹn ít nhất ${data?.policy.reschedule_notice_hours ?? 2} tiếng. Phí hủy đơn: 0% (0 đ).`, `Reschedule requests need at least ${data?.policy.reschedule_notice_hours ?? 2} hours’ notice. Cancellation fee: 0% (VND 0).`)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => openRequest('RESCHEDULE')} disabled={!canReschedule || saving} className="btn btn-secondary text-xs"><CalendarClock className="h-4 w-4" aria-hidden="true" />{copy('Yêu cầu đổi lịch', 'Request reschedule')}</button>
            <button type="button" onClick={() => openRequest('CANCEL')} disabled={!canCancel || saving} className="btn btn-secondary text-xs text-rose-700"><XCircle className="h-4 w-4" aria-hidden="true" />{copy('Yêu cầu hủy đơn', 'Request cancellation')}</button>
          </div>
        </div>
      )}

      {Boolean(data?.requests.length) && (
        <div className="mt-4 space-y-3">
          {data!.requests.map((request) => (
            <article key={request.id} className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold text-slate-800">{requestLabel(request.type)}</h4><span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${request.status === 'PENDING' ? 'bg-amber-50 text-amber-800' : request.status === 'ACCEPTED' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{statusLabel(request.status)}</span></div>
              <p className="text-[11px] text-slate-400">{timestamp(request.created_at)} · UTC+7</p>
              <dl className="space-y-1.5 leading-6 text-slate-600">
                <div><dt className="inline font-medium">{copy('Lịch gốc: ', 'Original appointment: ')}</dt><dd className="inline">{scheduledTime(request.original_scheduled_date, request.original_scheduled_start, request.original_scheduled_end)}</dd></div>
                {request.type === 'RESCHEDULE' ? <div className="text-orange-800"><dt className="inline font-medium">{copy('Đề xuất: ', 'Proposed: ')}</dt><dd className="inline">{scheduledTime(request.requested_date, request.requested_start, request.requested_end)}</dd></div> : <div><dt className="inline font-medium">{copy('Phí hủy: ', 'Cancellation fee: ')}</dt><dd className="inline">0% (0 {isEn ? 'VND' : 'đ'}){request.is_near_time ? copy(' · Gửi sát giờ hẹn', ' · Short-notice request') : ''}</dd></div>}
              </dl>
              <p className="whitespace-pre-wrap break-words leading-6 text-slate-600">{request.customer_note}</p>
              {request.review_note && <p className="whitespace-pre-wrap break-words border-t border-slate-100 pt-2 leading-6 text-slate-600"><strong className="font-semibold">{copy('Phản hồi: ', 'Response: ')}</strong>{request.review_note}</p>}
              {request.reviewed_at && <p className="text-[11px] text-slate-400">{copy('Đã xử lý: ', 'Reviewed: ')}{timestamp(request.reviewed_at)} · UTC+7</p>}
              {request.status === 'PENDING' && canReview && <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2"><button type="button" onClick={() => openReview(request, 'ACCEPTED')} disabled={saving} className="btn btn-primary text-xs"><Check className="h-4 w-4" aria-hidden="true" />{copy('Chấp thuận', 'Accept')}</button><button type="button" onClick={() => openReview(request, 'REJECTED')} disabled={saving} className="btn btn-secondary text-xs">{copy('Từ chối', 'Decline')}</button></div>}
            </article>
          ))}
        </div>
      )}

      {action && createPortal(
        <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} onCancel={(event) => { event.preventDefault(); if (!saving) setAction(null); }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
            <div><h2 ref={headingRef} tabIndex={-1} id={`${id}-title`} className="text-lg font-bold outline-none">{isReview ? copy('Duyệt yêu cầu thay đổi', 'Review change request') : requestLabel(action.type as OrderChangeType)}</h2><p id={`${id}-description`} className="mt-2 text-xs leading-6 text-slate-500">{isReview ? copy('Xem kỹ lịch hẹn và nội dung trước khi xác nhận.', 'Check the appointment and request before confirming.') : copy('Yêu cầu cần được kỹ thuật viên hoặc quản lý chấp thuận. Đơn hiện tại chưa thay đổi khi gửi.', 'Your technician or a manager must approve this request. Sending it does not change the current order.')}</p></div>
            <button type="button" onClick={() => setAction(null)} disabled={saving} aria-label={copy('Đóng', 'Close')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40"><X className="h-5 w-5" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-6 text-slate-600"><strong className="block font-semibold text-slate-800">{copy('Lịch hiện tại (UTC+7)', 'Current appointment (UTC+7)')}</strong>{scheduledTime(order.scheduled_date, order.scheduled_start, order.scheduled_end)}</div>
            {action.type === 'RESCHEDULE' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><label htmlFor={`${id}-date`} className="label">{copy('Ngày đề xuất', 'Proposed date')}</label><input id={`${id}-date`} type="date" value={date} min={vietnamToday()} onChange={(event) => setDate(event.target.value)} required disabled={saving} className="input" /></div>
              <div><label htmlFor={`${id}-time`} className="label">{copy('Khung giờ (UTC+7)', 'Time (UTC+7)')}</label><select id={`${id}-time`} value={start} onChange={(event) => setStart(event.target.value)} required disabled={saving || slotsLoading || !availableSlots.length} className="input"><option value="">{slotsLoading ? copy('Đang tải…', 'Loading…') : copy('Chọn khung giờ', 'Choose a time')}</option>{availableSlots.map((slot) => <option key={slot.start} value={slot.start}>{slot.start}–{slot.end}</option>)}</select></div>
              {slotsError && <p role="alert" className="text-xs leading-6 text-rose-700 sm:col-span-2">{slotsError} <button type="button" onClick={() => setSlotsVersion((value) => value + 1)} disabled={saving} className="font-semibold underline">{copy('Thử lại', 'Retry')}</button></p>}
              {!slotsLoading && !slotsError && !availableSlots.length && <p className="text-xs leading-6 text-slate-500 sm:col-span-2">{copy('Chưa có khung giờ phù hợp trong ngày này. Vui lòng chọn ngày khác.', 'No suitable times are available on this date. Choose another date.')}</p>}
              {sameTime && start && <p className="text-xs leading-6 text-amber-700 sm:col-span-2">{copy('Vui lòng chọn thời gian khác lịch hiện tại.', 'Choose a different time from the current appointment.')}</p>}
            </div>}
            {action.type === 'REVIEW' && action.request.type === 'RESCHEDULE' && <p className="rounded-xl border border-orange-100 bg-orange-50 p-3 text-xs leading-6 text-orange-900"><strong className="block">{copy('Lịch đề xuất (UTC+7)', 'Proposed appointment (UTC+7)')}</strong>{scheduledTime(action.request.requested_date, action.request.requested_start, action.request.requested_end)}</p>}
            {actionType === 'CANCEL' && <p className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-6 text-rose-800">{copy('Phí hủy: 0% (0 đ). Đơn chỉ bị hủy khi yêu cầu được chấp thuận.', 'Cancellation fee: 0% (VND 0). The order is cancelled only when the request is accepted.')}</p>}
            {action.type === 'REVIEW' && <p className="whitespace-pre-wrap break-words text-xs leading-6 text-slate-600"><strong>{copy('Khách hàng: ', 'Customer: ')}</strong>{action.request.customer_note}</p>}
            <div><label htmlFor={`${id}-note`} className="label">{isReview ? copy('Phản hồi (không bắt buộc)', 'Response (optional)') : copy('Lý do yêu cầu', 'Reason for your request')}</label><textarea id={`${id}-note`} rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} required={!isReview} disabled={saving} className="input resize-y" /><p className="mt-1 text-right text-[11px] text-slate-400">{note.length}/1000</p></div>
            {submitError && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-6 text-rose-700">{submitError}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setAction(null)} disabled={saving} className="btn btn-secondary text-sm">{copy('Đóng', 'Close')}</button><button type="submit" disabled={saving || !canSubmit} className="btn btn-primary text-sm">{saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{action.type === 'REVIEW' ? (action.decision === 'ACCEPTED' ? copy('Xác nhận chấp thuận', 'Confirm acceptance') : copy('Xác nhận từ chối', 'Confirm decline')) : (action.type === 'CANCEL' ? copy('Gửi yêu cầu hủy', 'Send cancellation request') : copy('Gửi yêu cầu đổi lịch', 'Send reschedule request'))}</button></div>
          </form>
        </dialog>, document.body,
      )}
    </section>
  );
}
