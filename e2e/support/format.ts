// The dashboard's own date format (apps/web/src/lib/format.ts), computed in this machine's zone.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "27 Nov" (a chart axis label). */
export function shownDay(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "27 Nov 2026". */
export function shownDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "09:16" (24-hour, a day heading carries the date). */
export function shownTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "27 Nov 2026, 09:16". */
export function shownDateTime(date: Date): string {
  return `${shownDate(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
