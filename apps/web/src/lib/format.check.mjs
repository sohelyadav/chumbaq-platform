/**
 * Checks for `format.ts`, `labels.ts` and `status.ts`: the one way dates, numbers,
 * money, raw values and statuses are written in the dashboard.
 *
 *     npm run test:logic -w @chumbaq/web
 */
process.env.TZ = 'Asia/Kolkata';
import { createJiti } from 'jiti';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const jiti = createJiti(import.meta.url, { interopDefault: true });
const { formatDate, formatDateTime, formatTime, formatDay, formatRelative, formatPercent, formatMoney, formatNumber } =
  await jiti.import(path.join(here, 'format.ts'));
const { humanise } = await jiti.import(path.join(here, 'labels.ts'));
const { statusOf } = await jiti.import(path.join(here, 'status.ts'));

let passed = 0;
const failures = [];
function check(label, actual, expected) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
  else failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function checkTrue(label, condition, detail = '') {
  if (condition) passed += 1;
  else failures.push(`${label} ${detail}`);
}

const T = '2026-11-27T03:46:00Z';
check('formatDate', formatDate(T), '27 Nov 2026');
check('formatDateTime', formatDateTime(T), '27 Nov 2026, 09:16');
check('formatDay', formatDay(T), '27 Nov');
check('formatDate Date input', formatDate(new Date(T)), '27 Nov 2026');
check('formatDate null', formatDate(null), '—');
check('formatDate undefined', formatDate(undefined), '—');
check('formatDate invalid', formatDate('not a date'), '—');
check('formatDateTime invalid', formatDateTime('nope'), '—');
check('september', formatDate('2026-09-05T03:46:00Z'), '5 Sep 2026');
check('september day', formatDay('2026-09-05T03:46:00Z'), '5 Sep');
check('formatDay null', formatDay(null), '—');

const now = new Date(T);
check('relative 5 min', formatRelative('2026-11-27T03:41:00Z', now), '5 minutes ago');
check('relative 1 min', formatRelative('2026-11-27T03:45:00Z', now), '1 minute ago');
check('relative 20 s', formatRelative('2026-11-27T03:45:40Z', now), 'just now');
check('relative 3 h', formatRelative('2026-11-27T00:46:00Z', now), '3 hours ago');
check('relative 1 h', formatRelative('2026-11-27T02:46:00Z', now), '1 hour ago');
check('relative 2 d', formatRelative('2026-11-25T03:46:00Z', now), '2 days ago');
check('relative 1 d', formatRelative('2026-11-26T03:46:00Z', now), '1 day ago');
check('relative 8 d', formatRelative('2026-11-19T03:46:00Z', now), formatDate('2026-11-19T03:46:00Z'));
check('relative future', formatRelative('2026-11-27T03:48:00Z', now), 'just now');
check('relative null', formatRelative(null, now), '—');

check('percent', formatPercent(543, 1287), '42.2%');
check('percent zero whole', formatPercent(1, 0), '—');
check('percent over 100', formatPercent(15, 5), '300.0%');
check('percent digits', formatPercent(1, 3, 0), '33%');

const money = formatMoney(480.83, 'INR');
checkTrue('money amount', money.includes('480.83'), money);
checkTrue('money symbol', money.includes('₹'), money);
check('money null', formatMoney(null, 'INR'), '—');
check('money bad code', formatMoney(12, 'Rs'), 'Rs 12.00');
check('money symbol as code', formatMoney(12.5, '$'), '$ 12.50');
check('money empty code', formatMoney(12, ''), '12.00');
check('time 24 hour', formatTime(new Date(2026, 10, 26, 7, 5)), '07:05');
check('time evening', formatTime(new Date(2026, 10, 26, 19, 56)), '19:56');
check('time missing', formatTime(null), '—');
check('number null', formatNumber(null), '—');
check('number fixed digits', formatNumber(3.4, 2), '3.40');
check('number fixed digits whole', formatNumber(3, 2), '3.00');
check('number fixed digits rounds', formatNumber(0.333, 2), '0.33');
check('number fixed digits null', formatNumber(undefined, 2), '—');
check('number grouping', formatNumber(1234567), new Intl.NumberFormat().format(1234567));

check('humanise snake', humanise('social_media'), 'Social media');
check('humanise ios', humanise('ios'), 'iOS');
check('humanise push', humanise('push_notification'), 'Push notification');
check('humanise empty', humanise(''), '');
check('humanise whatsapp', humanise('whatsapp'), 'WhatsApp');
check('humanise API_KEY', humanise('API_KEY'), 'API key');
check('humanise IOS_APP', humanise('IOS_APP'), 'iOS app');
check('humanise mid word', humanise('send_sms_now'), 'Send SMS now');

check('status partial', statusOf('campaign', 'partial'), { label: 'Partial', tone: 'warning' });
check('status expanded', statusOf('campaign', 'expanded'), { label: 'By timezone', tone: 'info' });
check('status unknown', statusOf('inApp', 'something_new'), { label: 'Something new', tone: 'neutral' });
check('status link expired', statusOf('link', 'expired'), { label: 'Expired', tone: 'warning' });
check('status cohort failed', statusOf('cohort', 'failed'), { label: 'Failed', tone: 'danger' });
check('status cohort error', statusOf('cohort', 'error'), { label: 'Failed', tone: 'danger' });
check('status widget item live', statusOf('widgetItem', 'live'), { label: 'Live', tone: 'success' });
check('status widget item expired', statusOf('widgetItem', 'expired'), { label: 'Expired', tone: 'warning' });
check('status cohort member', statusOf('cohortMember', 'unresolved'), { label: 'Unresolved', tone: 'neutral' });
check('status prototype key', statusOf('link', 'constructor'), { label: 'Constructor', tone: 'neutral' });
check('status audience error', statusOf('audience', 'error'), { label: 'Error', tone: 'danger' });

if (failures.length) {
  console.error(`format.check: ${failures.length} failed, ${passed} passed`);
  failures.forEach((f) => console.error(`  FAIL ${f}`));
  process.exit(1);
}
console.log(`format.check: ${passed} passed`);
