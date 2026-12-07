export const ORDER_CHANGE_POLICY = { reschedule_notice_hours: 2, cancellation_fee_percent: 0 } as const;
export const RESCHEDULE_NOTICE_MS = 2 * 60 * 60 * 1000;

export function validChangeDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value.length === 10 &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
export function changeTimeMinutes(value: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || value.length !== 5) return NaN;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}
export function changeAppointmentTime(date: string, time: string): number {
  return validChangeDate(date) && Number.isFinite(changeTimeMinutes(time)) ? Date.parse(`${date}T${time}:00+07:00`) : NaN;
}
export function vietnamDayOffset(date: string, now: number): number {
  if (!validChangeDate(date)) return NaN;
  const today = new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000;
}
export function canSubmitReschedule(originalDate: string, originalStart: string, now: number): boolean {
  return changeAppointmentTime(originalDate, originalStart) - now >= RESCHEDULE_NOTICE_MS;
}
export function isFutureChangeSlot(date: string, start: string, now: number): boolean {
  const days = vietnamDayOffset(date, now);
  return days >= 0 && days <= 30 && changeAppointmentTime(date, start) - now >= RESCHEDULE_NOTICE_MS;
}
export interface ChangeWorkingSettings { workingStart: string; workingEnd: string; slotDurationMinutes: number }
export function buildChangeSlots(settings: ChangeWorkingSettings, durationMinutes: number): Array<{ start: string; end: string }> {
  const begin = changeTimeMinutes(settings.workingStart), end = changeTimeMinutes(settings.workingEnd);
  const step = Number(settings.slotDurationMinutes);
  if (!Number.isFinite(begin) || !Number.isFinite(end) || end <= begin || !Number.isSafeInteger(step) || step <= 0 || step > 1440 ||
    !Number.isSafeInteger(durationMinutes) || durationMinutes <= 0 || durationMinutes > 1440) return [];
  const format = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const slots: Array<{ start: string; end: string }> = [];
  for (let cursor = begin; cursor + durationMinutes <= end; cursor += step) slots.push({ start: format(cursor), end: format(cursor + durationMinutes) });
  return slots;
}
export function intervalsOverlap(start: string, end: string, otherStart: string, otherEnd: string): boolean {
  return changeTimeMinutes(start) < changeTimeMinutes(otherEnd) && changeTimeMinutes(end) > changeTimeMinutes(otherStart);
}
