import { Temporal } from '@js-temporal/polyfill';

export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
export function epoch(day: string, clock: string, zone: string) {
  const requested = Temporal.PlainDate.from(day).toPlainDateTime(Temporal.PlainTime.from(clock));
  const resolved = requested.toZonedDateTime(zone, { disambiguation: 'compatible' });
  if (resolved.toPlainDateTime().equals(requested)) return resolved.epochMilliseconds;
  // On a spring-forward gap, use the first valid instant after the gap.
  const transition = requested.toZonedDateTime(zone, { disambiguation: 'earlier' }).getTimeZoneTransition('next');
  return (transition ?? resolved).epochMilliseconds;
}

export function local(timestamp = Date.now(), zone = deviceZone()) {
  return Temporal.Instant.fromEpochMilliseconds(timestamp).toZonedDateTimeISO(zone);
}

export const dayOf = (timestamp = Date.now(), zone = deviceZone()) => local(timestamp, zone).toPlainDate().toString();
export const timeOf = (timestamp = Date.now(), zone = deviceZone()) => local(timestamp, zone).toPlainTime().toString({ smallestUnit: 'minute' });
export const addDays = (day: string, days: number) => Temporal.PlainDate.from(day).add({ days }).toString();
export const dayOfWeek = (day: string) => Temporal.PlainDate.from(day).dayOfWeek;
export const shiftMonth = (month: string, months: number) => Temporal.PlainYearMonth.from(month).add({ months }).toString();

export function dayRange(day: string, zone = deviceZone()) {
  return [epoch(day, '00:00', zone), epoch(addDays(day, 1), '00:00', zone)] as const;
}

export function monthRange(month: string, zone = deviceZone()) {
  return [epoch(month + '-01', '00:00', zone), epoch(shiftMonth(month, 1) + '-01', '00:00', zone)] as const;
}

export function validDay(value: string) {
  try { return /^\d{4}-\d{2}-\d{2}$/.test(value) && Temporal.PlainDate.from(value).toString() === value; }
  catch { return false; }
}

export const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export function parseLocal(day: string, time: string, zone = deviceZone()) {
  if (!validDay(day) || !validTime(time)) throw new Error('Enter a real date (YYYY-MM-DD) and time (HH:MM).');
  return epoch(day, time, zone);
}

export const describeTime = (timestamp: number) => new Date(timestamp).toLocaleString('en-IN', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
export function duration(milliseconds: number) {
  const minutes = Math.round(milliseconds / 60000);
  return Math.trunc(minutes / 60) + 'h ' + minutes % 60 + 'm';
}
