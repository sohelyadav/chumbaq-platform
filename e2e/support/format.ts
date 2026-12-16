import type { Page } from '@playwright/test';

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

/** "27 Nov 2026, 09:16" as it reads on a given zone's clock (for a page opened with a fixed `timezoneId`). */
export function shownDateTimeIn(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${Number(parts.day)} ${MONTHS[Number(parts.month) - 1]} ${parts.year}, ${parts.hour}:${parts.minute}`;
}

/** A date and time in the house format ("1 Dec 2026, 01:35"), written by the page's own time zone. */
export function formatInPage(page: Page, iso: string): Promise<string> {
  return page.evaluate((value) => {
    const d = new Date(value);
    const pad = (n: number) => String(n).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, iso);
}
