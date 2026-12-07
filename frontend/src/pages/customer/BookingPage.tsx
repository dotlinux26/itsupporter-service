import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { orderApi, publicApi } from '../../api/client';
import { MarkdownRenderer } from '../../components/MarkdownRenderer';
import { Avatar } from '../../components/Avatar';
import { GenerationBadge } from '../../components/GenerationBadge';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { TechnicianTypewriterText } from '../../components/TechnicianTypewriterText';
import {
  technicianNameInlineColor,
  technicianNameStyleClass,
  technicianTextCustomizationClass,
  technicianTextCustomizationStyle,
} from '../../utils/technicianNameStyle';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  FileText, 
  AlertCircle, 
  AlertTriangle,
  Globe,
  ShieldCheck, 
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Check,
} from 'lucide-react';
import type { ServicePackage, TechnicianBrief } from '../../types';
import { useSEO } from '../../hooks/useSEO';

const SLOTS = [
  '07:00', '08:00', '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'
];

export function isSlotTooSoon(dateStr: string, timeStr: string, serverTimeOffset = 0): boolean {
  if (!dateStr || !timeStr) return false;
  try {
    const scheduled = new Date(`${dateStr}T${timeStr}:00+07:00`);
    const now = Date.now() + serverTimeOffset;
    const diffHours = (scheduled.getTime() - now) / (1000 * 60 * 60);
    return diffHours < 4;
  } catch {
    return false;
  }
}

export function BookingPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  useSEO({
    title: t('booking.seoTitle'),
    description: t('booking.seoDesc'),
    keywords: t('booking.seoKeywords'),
    canonical: 'https://itsupporter.io.vn/booking',
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTechs, setLoadingTechs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Anti-race condition refs
  const activeSlotReqRef = useRef<number>(0);
  const submittingRef = useRef<boolean>(false);

  // Turnstile protection states
  const [turnstileEnabled, setTurnstileEnabled] = useState<boolean>(true);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string>('0x4AAAAAAFD6cbdGSfQ4qeog');
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileResetKey, setTurnstileResetKey] = useState<number>(0);

  // Form states
  const initialPackageId = searchParams.get('packageId') ? Number(searchParams.get('packageId')) : 0;
  const initialDate = searchParams.get('date') || new Date().toISOString().slice(0, 10);
  const initialTime = searchParams.get('time') || '09:00';
  const initialTechId = searchParams.get('technicianId') || searchParams.get('techId') ? Number(searchParams.get('technicianId') || searchParams.get('techId')) : null;

  const [selectedPackageId, setSelectedPackageId] = useState<number>(initialPackageId);
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [selectedTime, setSelectedTime] = useState<string>(initialTime);
  const [selectedTechId, setSelectedTechId] = useState<number | null>(initialTechId);
  const [workshopAddressVi, setWorkshopAddressVi] = useState<string>('Phòng 1603, Tòa A1, Cơ sở 1 - Đại học Công nghiệp Hà Nội');
  const [workshopAddressEn, setWorkshopAddressEn] = useState<string>('');
  const workshopAddress = isEn ? workshopAddressEn || workshopAddressVi : workshopAddressVi;
  const [warrantyStatus, setWarrantyStatus] = useState<'EXPIRED' | 'UNDER_WARRANTY' | 'UNKNOWN'>('EXPIRED');
  const [note, setNote] = useState<string>('');

  // Server Time & Clock Skew Synchronization
  const [serverToday, setServerToday] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [serverTimeOffset, setServerTimeOffset] = useState<number>(0);
  const [currentHanoiTime, setCurrentHanoiTime] = useState<string>('');
  const [slotStatuses, setSlotStatuses] = useState<Record<string, { available: boolean; bookable: boolean; is_too_soon: boolean; reason?: string | null }>>({});

  const clientTimezone = typeof Intl !== 'undefined' ? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh') : 'Asia/Ho_Chi_Minh';
  const isDifferentTimezone = Boolean(clientTimezone && !['Asia/Ho_Chi_Minh', 'Asia/Saigon', 'Asia/Bangkok'].includes(clientTimezone));
  const clockSkewMinutes = Math.round(serverTimeOffset / 60000);
  const isClockSkewed = Math.abs(clockSkewMinutes) >= 5;

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedDate) {
      loadDateSlots(selectedDate);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (selectedDate && selectedTime) {
      loadTechniciansForSlot(selectedDate, selectedTime);
    }
  }, [selectedDate, selectedTime]);

  useEffect(() => {
    const updateTicker = () => {
      const hanoiDate = new Date(Date.now() + serverTimeOffset);
      const timeStr = hanoiDate.toLocaleTimeString(isEn ? 'en-US' : 'vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      setCurrentHanoiTime(timeStr);
    };
    updateTicker();
    const interval = setInterval(updateTicker, 1000);
    return () => clearInterval(interval);
  }, [serverTimeOffset, isEn]);

  const loadDateSlots = async (date: string) => {
    try {
      const res = await publicApi.slots(date);
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      const map: Record<string, any> = {};
      list.forEach((s: any) => {
        map[s.start] = s;
      });
      setSlotStatuses(map);
      if (res.data?.server_timestamp) {
        setServerTimeOffset(res.data.server_timestamp - Date.now());
      }
      if (res.data?.server_today) {
        setServerToday(res.data.server_today);
      }
    } catch (err) {
      console.error('Failed to load slots for date:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, infoRes] = await Promise.all([
        publicApi.packages(),
        publicApi.info().catch(() => null),
      ]);
      const pkgList = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];
      const activePkgs = pkgList.filter((p: any) => p.is_active === undefined || p.is_active === 1);
      setPackages(activePkgs);
      if (!selectedPackageId && activePkgs.length > 0) {
        setSelectedPackageId(activePkgs[0].id);
      }
      if (infoRes?.data?.data) {
        const info = infoRes.data.data;
        if (info.workshop_address) {
          setWorkshopAddressVi(info.workshop_address);
        }
        if (info.workshop_address_en) {
          setWorkshopAddressEn(info.workshop_address_en);
        }
        if (info.server_today) {
          setServerToday(info.server_today);
        }
        if (info.server_timestamp) {
          setServerTimeOffset(info.server_timestamp - Date.now());
        }
        if (info.turnstile_site_key || info.turnstileSiteKey) {
          setTurnstileSiteKey(info.turnstile_site_key || info.turnstileSiteKey);
        }
        if (info.turnstile_enabled !== undefined) {
          setTurnstileEnabled(Boolean(info.turnstile_enabled));
        } else if (info.turnstileEnabled !== undefined) {
          setTurnstileEnabled(Boolean(info.turnstileEnabled));
        }
      }
    } catch (err) {
      console.error('Failed to load packages:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadTechniciansForSlot = async (date: string, time: string) => {
    const reqId = ++activeSlotReqRef.current;
    setLoadingTechs(true);
    try {
      const res = await publicApi.technicians(date, time);
      // Chống Race: Bỏ qua response nếu user đã chuyển sang slot khác
      if (reqId !== activeSlotReqRef.current) return;

      const techList = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];
      setTechnicians(techList);
      if (techList.length > 0) {
        setSelectedTechId((prev) => {
          if (prev && techList.some((t: any) => t.id === prev)) return prev;
          return null; // default to auto-dispatch
        });
      } else {
        setSelectedTechId(null);
      }
    } catch (err) {
      if (reqId === activeSlotReqRef.current) {
        console.error('Failed to load slot technicians:', err);
        setTechnicians([]);
        setSelectedTechId(null);
      }
    } finally {
      if (reqId === activeSlotReqRef.current) {
        setLoadingTechs(false);
      }
    }
  };

  const handlePickRandomTech = () => {
    if (technicians.length === 0) return;
    const others = technicians.filter((t) => t.id !== selectedTechId);
    if (others.length > 0) {
      const randomTech = others[Math.floor(Math.random() * others.length)];
      setSelectedTechId(randomTech.id);
    } else {
      setSelectedTechId(technicians[0].id);
    }
  };

  const selectedPackage = packages.find((p) => p.id === selectedPackageId);
  const currentSlotInfo = slotStatuses[selectedTime];
  const isTooSoon = currentSlotInfo?.is_too_soon !== undefined
    ? currentSlotInfo.is_too_soon
    : isSlotTooSoon(selectedDate, selectedTime, serverTimeOffset);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;
    setErrorMessage(null);

    if (!selectedPackageId) {
      setErrorMessage(t('booking.errSelectPackage'));
      return;
    }
    if (isTooSoon) {
      setErrorMessage(t('booking.errTooSoon'));
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      setErrorMessage(t('booking.errTurnstile'));
      return;
    }

    if (!note.trim() || note.trim().length < 5) {
      setErrorMessage(
        isEn
          ? 'Please enter device condition notes (minimum 5 characters).'
          : 'Vui lòng cung cấp ghi chú mô tả tình trạng máy và các dấu hiệu lỗi (tối thiểu 5 ký tự).'
      );
      return;
    }

    const warrantyLabel =
      warrantyStatus === 'EXPIRED'
        ? 'Đã hết bảo hành (Đồng ý để KTV kiểm tra tháo máy)'
        : warrantyStatus === 'UNDER_WARRANTY'
        ? 'Còn bảo hành chính hãng (Lưu ý giữ tem niêm phong)'
        : 'Không rõ / Máy cũ (Ủy quyền KTV kiểm tra)';

    const finalNote = `[Tình trạng bảo hành: ${warrantyLabel}] - ${note.trim()}`;

    try {
      submittingRef.current = true;
      setSubmitting(true);
      const res = await orderApi.create({
        packageId: selectedPackageId,
        scheduledDate: selectedDate,
        scheduledStart: selectedTime,
        requestedTechnicianId: selectedTechId || null,
        location: workshopAddress,
        note: finalNote,
        'cf-turnstile-response': turnstileToken,
        turnstileToken: turnstileToken,
      });

      const orderId = res.data.data.id;
      navigate(`/orders/${orderId}`);
    } catch (err: any) {
      console.error('Booking failed:', err);
      setTurnstileResetKey((prev) => prev + 1);
      setTurnstileToken('');
      const msg = err.response?.data?.error?.message || err.response?.data?.message || t('booking.errBookingFailed');
      setErrorMessage(msg);
      // Nếu KTV bị xung đột (409 Conflict - đã có người nhận trước), tự động làm mới danh sách KTV khả dụng
      if (err.response?.status === 409 && selectedDate && selectedTime) {
        loadTechniciansForSlot(selectedDate, selectedTime);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 sm:py-8 md:py-12 max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-40 bg-gray-100 rounded-xl" />
          <div className="h-60 bg-gray-100 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-5 sm:py-8 md:py-12">
      <div className="container max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 sm:mb-8 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" /> {t('booking.badgeTitle')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {t('booking.mainTitle')}
          </h1>
          <p className="text-slate-600 mt-1 text-sm">
            {t('booking.mainSubtitle')}
          </p>
        </div>

        {/* Advance 4h Rule Alert Banner */}
        <div className="mb-6 p-4 rounded-xl border border-blue-200 bg-blue-50/80 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 leading-relaxed">
            <span className="font-bold">{t('booking.ruleStandard')}</span> {t('booking.ruleNoticePart1')}{' '}
            <strong className="text-blue-950 font-bold underline">{t('booking.min4Hours')}</strong> {t('booking.ruleNoticePart2')}{' '}
            <span className="font-bold text-orange-700">{workshopAddress}</span>.{' '}
            {t('booking.ruleNoticePart3')}{' '}
            <span className="font-bold text-orange-600">{t('booking.free100Percent')}</span> {t('booking.ruleNoticePart4')}
          </div>
        </div>

        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 flex items-center gap-3 text-red-700 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
          {/* Step 1: Choose Package */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-8 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center justify-center">1</span>
              <h2 className="text-lg font-bold text-slate-800">{t('booking.step1Title')}</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map((pkg) => {
                const isSelected = pkg.id === selectedPackageId;
                const packageName = isEn ? pkg.name_en || pkg.name : pkg.name;
                const packageDescription = isEn ? pkg.description_en || pkg.description : pkg.description;
                return (
                  <div
                    key={pkg.id}
                    onClick={() => setSelectedPackageId(pkg.id)}
                    className={`cursor-pointer rounded-xl p-5 border-2 transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/40 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="font-bold text-slate-900 text-base">{packageName}</h3>
                        <span className="text-lg font-extrabold text-orange-600 whitespace-nowrap">
                          {pkg.price.toLocaleString(isEn ? 'en-US' : 'vi-VN')} {isEn ? 'VND' : 'đ'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 line-clamp-3 mb-3">
                        <MarkdownRenderer content={packageDescription || ''} />
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>{t('packages.duration', { minutes: pkg.duration_minutes || 60 })}</span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${isSelected ? 'text-orange-600' : 'text-slate-400'}`}>
                        {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        {isSelected ? t('booking.selected') : t('booking.selectPackage')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 2: Date & Time Slot */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-8 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center justify-center">2</span>
              <h2 className="text-lg font-bold text-slate-800">{t('booking.step2Title')}</h2>
            </div>

            {/* Live Workshop Intake Time & Skew/Timezone Alerts */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-gradient-to-r from-slate-50 to-orange-50/40 rounded-xl border border-slate-200/80 mb-5">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-orange-600 animate-pulse" />
                <span className="text-xs font-semibold text-slate-700">{t('booking.workshopClockLabel')}</span>
                <span className="font-mono font-bold text-orange-600 bg-white px-2.5 py-0.5 rounded-lg border border-orange-200 shadow-2xs text-sm tracking-wide">
                  {currentHanoiTime || '--:--:--'}
                </span>
                <span className="text-[11px] font-medium text-slate-500">{t('booking.hanoiTzLabel')}</span>
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t('booking.ruleStandard')} {t('booking.min4Hours')}</span>
              </div>
            </div>

            {/* Warning if client machine clock is skewed by >= 5 minutes */}
            {isClockSkewed && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold">{isEn ? 'Device Clock Skew Detected:' : 'Phát hiện lệch đồng hồ thiết bị:'}</span>{' '}
                  {t('booking.clockSkewWarning', { minutes: Math.abs(clockSkewMinutes) })}
                </div>
              </div>
            )}

            {/* Notice if client is outside VN timezone */}
            {isDifferentTimezone && (
              <div className="mb-4 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span>{t('booking.timezoneNotice', { tz: clientTimezone })}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-orange-600" /> {t('booking.workingDate')}
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  min={serverToday || new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-orange-600" /> {t('booking.startTime')}
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {SLOTS.map((slot) => {
                    const slotInfo = slotStatuses[slot];
                    const slotTooSoon = slotInfo?.is_too_soon !== undefined
                      ? slotInfo.is_too_soon
                      : isSlotTooSoon(selectedDate, slot, serverTimeOffset);
                    const slotAvailable = slotInfo?.available !== undefined ? slotInfo.available : true;
                    const slotDisabled = slotTooSoon || !slotAvailable;
                    const isSlotSelected = selectedTime === slot;
                    const tooltipReason = slotTooSoon
                      ? t('booking.slotTooSoonReason')
                      : !slotAvailable
                      ? t('booking.slotNoTechReason')
                      : '';
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={slotDisabled}
                        title={tooltipReason}
                        onClick={() => setSelectedTime(slot)}
                        className={`py-2 px-1 text-center rounded-lg text-xs font-medium border transition-all ${
                          slotDisabled
                            ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed line-through'
                            : isSlotSelected
                            ? 'bg-orange-600 text-white border-orange-600 font-bold shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300 hover:bg-orange-50/50'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {isTooSoon && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />
                <span>{t('booking.tooSoonAlert', { time: selectedTime, date: selectedDate })}</span>
              </div>
            )}
          </div>

          {/* Step 3: Technician Selection */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-8 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center justify-center">3</span>
                <h2 className="text-lg font-bold text-slate-800">{t('booking.step3Title')}</h2>
              </div>

              {technicians.length > 1 && (
                <button
                  type="button"
                  onClick={handlePickRandomTech}
                  className="px-3 py-1.5 text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                  title={t('booking.randomTechTooltip')}
                >
                  <span>{t('booking.randomTechBtn')}</span>
                </button>
              )}
            </div>

            {loadingTechs ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center gap-2.5 animate-pulse">
                <Clock className="w-4 h-4 text-orange-600 animate-spin" />
                <span>{t('booking.loadingTechs', { time: selectedTime, date: selectedDate })}</span>
              </div>
            ) : technicians.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />
                <span>
                  {t('booking.noTechsInSlot', { time: selectedTime, date: selectedDate })}
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  {t('booking.techsAvailableIntro', { count: technicians.length })}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Option: Auto-dispatch */}
                  <label
                    onClick={() => setSelectedTechId(null)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      selectedTechId === null
                        ? 'border-orange-500 bg-orange-50/50 shadow-xs ring-1 ring-orange-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="technician"
                      checked={selectedTechId === null}
                      onChange={() => setSelectedTechId(null)}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <div className="w-9 h-9 rounded-full bg-orange-100 border border-orange-200 flex items-center justify-center text-base flex-shrink-0 text-orange-600">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-slate-800 truncate flex items-center gap-1.5">
                        <span>{t('booking.autoDispatchTitle')}</span>
                        <span className="text-[10px] font-extrabold bg-orange-500 text-white px-1.5 py-0.5 rounded-full">
                          {t('booking.auto')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {t('booking.autoDispatchDesc')}
                      </div>
                    </div>
                  </label>

                  {/* Specific technicians */}
                  {technicians.map((tech) => (
                    <label
                      key={tech.id}
                      onClick={() => setSelectedTechId(tech.id)}
                      className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        selectedTechId === tech.id
                          ? 'border-orange-500 bg-orange-50/50 shadow-xs ring-1 ring-orange-500'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="technician"
                        checked={selectedTechId === tech.id}
                        onChange={() => setSelectedTechId(tech.id)}
                        className="text-orange-600 focus:ring-orange-500"
                      />
                      <Avatar name={tech.name} src={tech.avatar_url} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <div
                            className={`truncate text-sm font-bold ${technicianNameStyleClass(tech.display_name_style, tech.display_name_color, tech.display_name_animation, tech.display_name_soft_shadow, tech.display_name_typing)} ${technicianTextCustomizationClass(tech.display_name_soft_shadow, tech.display_name_animation)}`}
                            style={{
                              color: technicianNameInlineColor(tech.display_name_style, tech.display_name_color, tech.display_name_animation),
                              ...technicianTextCustomizationStyle({
                                fontFamily: tech.display_name_font_family,
                                outlineColor: tech.display_name_outline_color,
                                outlineWidth: tech.display_name_outline_width,
                                brightness: tech.display_name_brightness,
                                glowBlur: tech.display_name_glow_blur,
                              }),
                            }}
                          >
                            {tech.display_name_typing ? <TechnicianTypewriterText text={tech.name} /> : tech.name}
                          </div>
                          <GenerationBadge name={tech.generation_tag_name} />
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {tech.bio || t('home.techRoleBadge')}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Step 4: Workshop Address & Device Notes */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-8 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center justify-center">4</span>
              <h2 className="text-lg font-bold text-slate-800">{t('booking.step4Title')}</h2>
            </div>

            <div className="space-y-4">
              <div className="p-3.5 sm:p-4 rounded-xl bg-orange-50/80 border border-orange-200 flex items-start gap-3">
                <MapPin className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-orange-800 mb-0.5">
                    {t('booking.workshopAddressLabel')}
                  </div>
                  <div className="text-base font-extrabold text-slate-900">
                    {workshopAddress}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {t('booking.workshopAddressNote')}
                  </p>
                </div>
              </div>

              {/* Warranty Status Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-orange-600" />
                  <span>{isEn ? 'Device Warranty Status (Required)' : 'Tình trạng bảo hành thiết bị (Bắt buộc)'}</span>
                  <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label
                    onClick={() => setWarrantyStatus('EXPIRED')}
                    className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                      warrantyStatus === 'EXPIRED'
                        ? 'border-orange-500 bg-orange-50/70 shadow-xs ring-1 ring-orange-500'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="radio"
                      name="warranty"
                      checked={warrantyStatus === 'EXPIRED'}
                      onChange={() => setWarrantyStatus('EXPIRED')}
                      className="mt-0.5 text-orange-600 focus:ring-orange-500"
                    />
                    <div>
                      <div className="font-bold text-xs text-slate-800">
                        {isEn ? 'Out of Warranty' : 'Đã hết bảo hành'}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {isEn ? 'Consents to disassemble machine for hardware inspection' : 'Đồng ý để KTV tháo ốc mở máy kiểm tra phần cứng'}
                      </p>
                    </div>
                  </label>

                  <label
                    onClick={() => setWarrantyStatus('UNDER_WARRANTY')}
                    className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                      warrantyStatus === 'UNDER_WARRANTY'
                        ? 'border-orange-500 bg-orange-50/70 shadow-xs ring-1 ring-orange-500'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="radio"
                      name="warranty"
                      checked={warrantyStatus === 'UNDER_WARRANTY'}
                      onChange={() => setWarrantyStatus('UNDER_WARRANTY')}
                      className="mt-0.5 text-orange-600 focus:ring-orange-500"
                    />
                    <div>
                      <div className="font-bold text-xs text-slate-800">
                        {isEn ? 'Under Warranty' : 'Còn bảo hành hãng'}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {isEn ? 'Keep warranty seals intact, check software/exterior' : 'Lưu ý giữ tem niêm phong, ưu tiên kiểm tra ngoài'}
                      </p>
                    </div>
                  </label>

                  <label
                    onClick={() => setWarrantyStatus('UNKNOWN')}
                    className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                      warrantyStatus === 'UNKNOWN'
                        ? 'border-orange-500 bg-orange-50/70 shadow-xs ring-1 ring-orange-500'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="radio"
                      name="warranty"
                      checked={warrantyStatus === 'UNKNOWN'}
                      onChange={() => setWarrantyStatus('UNKNOWN')}
                      className="mt-0.5 text-orange-600 focus:ring-orange-500"
                    />
                    <div>
                      <div className="font-bold text-xs text-slate-800">
                        {isEn ? 'Unknown / Old Device' : 'Không rõ / Máy cũ'}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {isEn ? 'Authorizes technician diagnostic inspection' : 'Xác nhận ủy quyền kỹ thuật cho KTV kiểm tra'}
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Device Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <span>{isEn ? 'Device condition & Symptoms (Required)' : 'Tình trạng máy & Mô tả hiện trạng (Bắt buộc)'}</span>
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={
                    isEn
                      ? 'E.g.: Dell XPS 13, heating up quickly, fans noisy, warranty seals intact...'
                      : 'VD: Laptop Dell Inspiron 5510, máy nóng quạt kêu to, tem ốc còn nguyên...'
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {isEn
                    ? 'Please specify machine model, error symptoms, and seal condition (min 5 characters).'
                    : 'Vui lòng ghi rõ đời máy/model, dấu hiệu lỗi và tình trạng tem mác dán trên máy (tối thiểu 5 ký tự).'}
                </span>
              </div>
            </div>
          </div>

          {/* Summary & Submit */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-4 sm:p-6 md:p-8 shadow-lg">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <div className="text-xs text-slate-400 uppercase tracking-wider mb-1 font-semibold">{t('booking.paymentSummary')}</div>
                <div className="text-2xl font-black text-orange-400">
                  {selectedPackage ? `${selectedPackage.price.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ${isEn ? 'VND' : 'VNĐ'}` : `0 ${isEn ? 'VND' : 'VNĐ'}`}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  {t('booking.payAfterNotice')}
                </div>
              </div>

              <div className="w-full sm:w-auto flex flex-col items-center sm:items-end gap-3">
                {turnstileEnabled && (
                  <div className="bg-white/5 p-2 rounded-xl backdrop-blur-xs flex flex-col items-center border border-white/10">
                    <TurnstileWidget
                      siteKey={turnstileSiteKey}
                      action="booking"
                      theme="dark"
                      resetKey={turnstileResetKey}
                      onVerify={(token) => setTurnstileToken(token)}
                      onError={() => setTurnstileToken('')}
                      onExpire={() => setTurnstileToken('')}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isTooSoon || (turnstileEnabled && !turnstileToken) || loadingTechs}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-orange-600 hover:bg-orange-500 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-md transition-all ${
                    submitting ? 'opacity-80 pointer-events-none cursor-wait' : 'cursor-pointer'
                  }`}
                >
                  {submitting ? t('booking.submitting') : t('booking.confirmBookingBtn')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="mt-4 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-300">
              {t('booking.changeRequestNotice')}
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
