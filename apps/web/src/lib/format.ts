// The one way dates, numbers and money are written. Every function gives '—' for
// null, undefined or a value that is not a date or number.
const NONE = '—';

function toDate(value: string | Date | null | undefined): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Month names are fixed: en-GB spells September "Sept" in newer ICU data.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

export function formatDay(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return NONE;
  return `${formatDate(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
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

export function formatNumber(value: number | null | undefined, digits?: number): string {
  if (value == null || !Number.isFinite(value)) return NONE;
  if (digits === undefined) return new Intl.NumberFormat().format(value);
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

// Does not clamp: a ratio over 100% is a sign of a wrong count and should stay visible.
export function formatPercent(part: number, whole: number, digits = 1): string {
  if (!whole || !Number.isFinite(part) || !Number.isFinite(whole)) return NONE;
  return `${((part / whole) * 100).toFixed(digits)}%`;
}

export function formatMoney(amount: number | null | undefined, currency: string): string {
  if (amount == null || !Number.isFinite(amount)) return NONE;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    // A code Intl does not know ("Rs", "$") throws RangeError: keep the amount, with the code as written.
    const plain = amount.toFixed(2);
    return currency ? `${currency} ${plain}` : plain;
  }
}
