// The one way dates, numbers and money are written. Every function gives '—' for
// null, undefined or a value that is not a date or number.
const NONE = '—';

function toDate(value: string | Date | null | undefined): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Parts are joined by hand so the order and the comma do not depend on the browser's locale data.
function parts(date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat('en-GB', options).formatToParts(date)) out[p.type] = p.value;
  return out;
}

export function formatDay(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  const p = parts(date, { day: 'numeric', month: 'short' });
  return `${p.day} ${p.month}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  const p = parts(date, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${p.day} ${p.month} ${p.year}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  const p = parts(date, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function ago(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

export function formatRelative(value: string | Date | null | undefined, now: Date = new Date()): string {
  const date = toDate(value);
  if (!date) return NONE;
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < 45_000) return 'just now'; // includes any time in the future
  if (elapsed < HOUR) return ago(Math.max(1, Math.floor(elapsed / MINUTE)), 'minute');
  if (elapsed < DAY) return ago(Math.floor(elapsed / HOUR), 'hour');
  if (elapsed < 7 * DAY) return ago(Math.floor(elapsed / DAY), 'day');
  return formatDate(date);
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return NONE;
  return new Intl.NumberFormat().format(value);
}

// Does not clamp: a ratio over 100% is a sign of a wrong count and should stay visible.
export function formatPercent(part: number, whole: number, digits = 1): string {
  if (!whole || !Number.isFinite(part) || !Number.isFinite(whole)) return NONE;
  return `${((part / whole) * 100).toFixed(digits)}%`;
}

export function formatMoney(amount: number | null | undefined, currency: string): string {
  if (amount == null || !Number.isFinite(amount)) return NONE;
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
}
