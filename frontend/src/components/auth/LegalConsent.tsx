import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowRight, Check, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { publicApi } from '../../api/client';
import { MarkdownRenderer } from '../MarkdownRenderer';

type Policy = 'terms' | 'privacy';
type Documents = Record<Policy, string>;
const EMPTY_REVIEW = { terms: false, privacy: false };

interface LegalConsentProps {
  accepted: boolean;
  onChange: (accepted: boolean) => void;
}

export function LegalConsent({ accepted, onChange }: LegalConsentProps) {
  const { i18n } = useTranslation();
  const isEn = Boolean(i18n.language?.startsWith('en'));
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Policy>('terms');
  const [documents, setDocuments] = useState<Documents>({ terms: '', privacy: '' });
  const [viewed, setViewed] = useState(EMPTY_REVIEW);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const changeRef = useRef(onChange);
  const versionRef = useRef('');
  changeRef.current = onChange;

  const labels: Record<Policy, string> = {
    terms: isEn ? 'Terms of service' : 'Điều khoản dịch vụ',
    privacy: isEn ? 'Privacy policy' : 'Chính sách quyền riêng tư',
  };
  const ready = !loading && !failed && Boolean(documents.terms && documents.privacy);
  const bothViewed = ready && viewed.terms && viewed.privacy;

  const showReview = (policy: Policy) => {
    setActive(policy);
    setLoading(true);
    setOpen(true);
  };

  // A language change requires a fresh review, including when the dialog is closed.
  useEffect(() => {
    setViewed(EMPTY_REVIEW);
    changeRef.current(false);
  }, [isEn]);

  // Fetch on every opening so the review uses the content currently published in Admin.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);

    publicApi.info().then((response) => {
      if (cancelled) return;
      const info = response.data?.data;
      const asText = (value: unknown) => typeof value === 'string' ? value.trim() : '';
      const termsVi = asText(info?.terms_markdown || info?.termsMarkdown);
      const privacyVi = asText(info?.privacy_markdown || info?.privacyMarkdown);
      const next: Documents = {
        terms: isEn ? asText(info?.terms_markdown_en || info?.termsMarkdownEn) || termsVi : termsVi,
        privacy: isEn ? asText(info?.privacy_markdown_en || info?.privacyMarkdownEn) || privacyVi : privacyVi,
      };

      if (!next.terms || !next.privacy) throw new Error('Legal documents are unavailable');
      const version = JSON.stringify([isEn, next.terms, next.privacy]);
      if (versionRef.current !== version) {
        versionRef.current = version;
        setViewed(EMPTY_REVIEW);
        changeRef.current(false);
      }
      setDocuments(next);
    }).catch(() => {
      if (cancelled) return;
      setFailed(true);
      setViewed(EMPTY_REVIEW);
      changeRef.current(false);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, [open, isEn, retry]);

  // Native modal dialogs provide focus containment, background inertness and Escape support.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    titleRef.current?.focus();

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !ready) return;
    const viewport = scrollRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    viewport.scrollTop = 0;
    let previousHeight = content.getBoundingClientRect().height;

    const measure = () => {
      const height = content.getBoundingClientRect().height;
      const atEnd = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= 4;
      if (atEnd) {
        setViewed((current) => current[active] ? current : { ...current, [active]: true });
      } else if (height > previousHeight + 2) {
        // Images or font changes can reveal more content after an earlier end position.
        setViewed((current) => current[active] ? { ...current, [active]: false } : current);
      }
      previousHeight = height;
    };

    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    viewport.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', measure);
    };
  }, [open, ready, active, documents]);

  const nextPolicy: Policy = active === 'terms' ? 'privacy' : 'terms';

  return (
    <>
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
        <div className="flex items-start gap-3">
          <input
            id={`${id}-consent`}
            type="checkbox"
            checked={accepted}
            onChange={() => accepted ? onChange(false) : showReview('terms')}
            aria-label={isEn ? 'Agree to the terms of service and acknowledge the privacy policy' : 'Đồng ý điều khoản dịch vụ và xác nhận đã xem chính sách quyền riêng tư'}
            aria-haspopup="dialog"
            aria-controls={open ? `${id}-dialog` : undefined}
            aria-describedby={`${id}-hint`}
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            required
          />
          <div className="min-w-0 text-xs leading-6 text-slate-600">
            <label htmlFor={`${id}-consent`} className="cursor-pointer">
              {isEn ? 'I agree to the ' : 'Tôi đồng ý với '}
            </label>
            <button type="button" onClick={() => showReview('terms')} className="font-semibold text-orange-700 underline decoration-orange-200 underline-offset-2 hover:text-orange-800">
              {labels.terms}
            </button>
            {isEn ? ' and have reviewed the ' : ' và đã xem '}
            <button type="button" onClick={() => showReview('privacy')} className="font-semibold text-orange-700 underline decoration-orange-200 underline-offset-2 hover:text-orange-800">
              {labels.privacy}
            </button>.
          </div>
        </div>
        <p id={`${id}-hint`} className="mt-1 pl-8 text-[11px] leading-5 text-slate-500">
          {accepted
            ? (isEn ? 'Your confirmation applies to this registration.' : 'Xác nhận của bạn áp dụng cho lần đăng ký này.')
            : (isEn ? 'Open both documents and scroll to the end before confirming.' : 'Mở cả hai nội dung và xem đến cuối trước khi xác nhận.')}
        </p>
      </div>

      {open && createPortal(
        <dialog
          id={`${id}-dialog`}
          ref={dialogRef}
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-description`}
          onCancel={(event) => { event.preventDefault(); setOpen(false); }}
          className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-3xl overflow-hidden rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm sm:rounded-3xl"
        >
          <div className="flex max-h-[calc(100dvh_-_2rem)] flex-col">
            <div className="shrink-0 border-b border-slate-100 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 ref={titleRef} tabIndex={-1} id={`${id}-title`} className="text-xl font-bold tracking-tight outline-none sm:text-2xl">
                    {isEn ? 'Terms and privacy' : 'Điều khoản và quyền riêng tư'}
                  </h2>
                </div>
                <button type="button" onClick={() => setOpen(false)} aria-label={isEn ? 'Close without accepting' : 'Đóng, chưa đồng ý'} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p id={`${id}-description`} className="mt-2 text-xs leading-6 text-slate-500 sm:text-sm">
                {isEn ? 'Scroll to the end of each document before confirming.' : 'Xem đến cuối mỗi nội dung trước khi xác nhận.'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2" aria-label={isEn ? 'Choose a document' : 'Chọn nội dung'}>
                {(['terms', 'privacy'] as const).map((policy, index) => (
                  <button
                    key={policy}
                    type="button"
                    aria-pressed={active === policy}
                    aria-controls={`${id}-document`}
                    onClick={() => setActive(policy)}
                    className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition sm:text-sm ${active === policy ? 'border-orange-200 bg-orange-50 text-orange-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${viewed[policy] ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-slate-500'}`}>
                      {viewed[policy] ? <Check className="h-3.5 w-3.5" aria-label={isEn ? 'Viewed to the end' : 'Đã xem đến cuối'} /> : index + 1}
                    </span>
                    {labels[policy]}
                  </button>
                ))}
              </div>
            </div>

            <div ref={scrollRef} id={`${id}-document`} role="region" aria-label={labels[active]} tabIndex={0} aria-busy={loading} className="h-[min(48dvh,26rem)] min-h-0 overflow-y-auto overscroll-contain px-5 py-5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-7">
              {loading ? (
                <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  {isEn ? 'Loading the published policies…' : 'Đang tải nội dung chính sách…'}
                </div>
              ) : failed ? (
                <div role="alert" className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-7 text-amber-950">
                  <p>{isEn ? 'We could not load both policies. Please retry before accepting. Your form entries are preserved.' : 'Chưa tải được đầy đủ hai chính sách. Vui lòng thử lại trước khi đồng ý. Thông tin bạn đã nhập vẫn được giữ nguyên.'}</p>
                  <button type="button" onClick={() => setRetry((value) => value + 1)} className="btn btn-primary">
                    {isEn ? 'Try again' : 'Thử tải lại'}
                  </button>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {(['terms', 'privacy'] as const).map((policy) => (
                      <a key={policy} href={`/${policy}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-orange-800 underline">
                        {labels[policy]} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : (
                <div ref={contentRef} className="break-words [overflow-wrap:anywhere] [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto">
                  <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold"><FileText className="h-4 w-4 text-orange-600" aria-hidden="true" />{labels[active]}</h3>
                    <a href={`/${active}`} target="_blank" rel="noopener noreferrer" aria-label={isEn ? 'Open full page in a new tab' : 'Mở trang đầy đủ trong thẻ mới'} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                  <MarkdownRenderer content={documents[active]} openLinksInNewTab className="[&_p]:leading-7 [&_li]:leading-7" />
                  <p className="mt-6 border-t border-slate-100 pt-3 text-center text-xs text-slate-400">
                    {isEn ? 'End of document' : 'Hết nội dung'}
                  </p>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:px-7">
              <p aria-live="polite" className="mb-3 flex items-start gap-2 text-xs leading-5 text-slate-500">
                {viewed[active] ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> : <ArrowDown className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
                {bothViewed
                  ? (isEn ? 'Confirm that you agree to the terms and have reviewed the privacy policy.' : 'Xác nhận bạn đồng ý với điều khoản và đã xem chính sách quyền riêng tư.')
                  : (isEn ? 'Scroll to the end of both documents to enable confirmation.' : 'Xem đến cuối cả hai nội dung để mở nút xác nhận.')}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-xl px-3 text-sm font-medium text-slate-600 hover:bg-slate-200/60">
                  {isEn ? 'Not now' : 'Để sau'}
                </button>
                {bothViewed ? (
                  <button type="button" onClick={() => { onChange(true); setOpen(false); }} className="btn btn-primary min-h-11 gap-2 rounded-xl px-4 text-sm">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {isEn ? 'Agree and continue' : 'Đồng ý và tiếp tục'}
                  </button>
                ) : (
                  <button type="button" disabled={!ready || !viewed[active]} onClick={() => setActive(nextPolicy)} className="btn btn-primary min-h-11 gap-2 rounded-xl px-4 text-xs sm:text-sm">
                    {isEn ? `Next: ${labels[nextPolicy]}` : `Tiếp: ${labels[nextPolicy]}`}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
