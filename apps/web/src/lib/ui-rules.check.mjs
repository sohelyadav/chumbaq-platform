/**
 * Counts banned UI patterns per file and fails when a file has any, or a number other than its pin in EXEMPT.
 *
 *     node src/lib/ui-rules.check.mjs
 *
 * A true false positive is waved through on its own line: `// ui-rules-ok: <rule> <reason>` (or the same text in a
 * JSX comment) on the line of the hit or the line above it. Line rules read one line at a time.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..');

const COLOURS =
  'red|green|blue|yellow|amber|emerald|orange|purple|pink|gray|slate|zinc|neutral|indigo|violet|sky|teal|rose|cyan|lime|fuchsia|stone';
const HEX = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/;
const HEX_ATTR = /\b(?:className|stroke|fill|color)=(?:"[^"]*"|\{[^}]*\}|'[^']*')/g;
const H1_ALLOWED = ['components/page.tsx', 'components/account-page-shell.tsx', 'components/route-error.tsx'];
const OK_HOOKS = 'use-auth|use-theme|use-breadcrumb|use-mobile|use-token-from-url|use-passkey-autofill|use-document-title';

// Whole-file exemptions, pinned: each names how many hits of each rule the file has today, and any other number
// fails, so a new hit elsewhere in the file is still caught (and a pin is lowered when its hits go).
const PREVIEW = 'device preview imitates a phone';
const EXEMPT = {
  'components/push-preview.tsx': { counts: { 'tiny-text': 3, uppercase: 2 }, reason: PREVIEW },
  // The story phone preview in the item dialog.
  'pages/in-app-banners/banner-detail.tsx': { counts: { palette: 10, 'tiny-text': 2 }, reason: PREVIEW },
  // The phone preview pane of the banner editor.
  'pages/in-app-banners/banner-editor.tsx': { counts: { palette: 1, 'tiny-text': 2 }, reason: PREVIEW },
  // The preview iframe renders the author's email on white, as a mail client does; the starter HTML's <h1> is the email's content, not a page heading.
  'pages/projects/email-campaign-composer.tsx': { counts: { palette: 1, 'raw-h1': 1 }, reason: 'email preview on white; starter HTML content' },
  // The preview bubble imitates WhatsApp's own colours.
  'pages/projects/whatsapp-campaign-composer.tsx': { counts: { palette: 1, hex: 1 }, reason: "preview bubble imitates WhatsApp's colours" },
  // Only creates a link: it loads nothing, so there is no query to fail.
  'pages/links/link-create.tsx': { counts: { 'no-error-state': 1 }, reason: 'writes only, no query' },
};

// Line rules: test(line) true means one hit.
const LINE_RULES = {
  palette: (l) =>
    new RegExp(`\\b(?:text|bg|border|ring|fill|stroke|from|to|via|divide|outline)-(?:${COLOURS})-\\d{2,3}`).test(l) ||
    /\b(?:bg|text|border)-(?:white|black)\b/.test(l),
  hex: (l) => (l.match(HEX_ATTR) ?? []).some((m) => HEX.test(m)),
  'tiny-text': (l) => /text-\[[0-9.]+(?:px|rem)\]/.test(l),
  uppercase: (l) => /\buppercase\b/.test(l),
  // useConfirm's `await confirm({...})` is the replacement, and the browser's confirm is never awaited;
  // a method of something else (`handoff.confirm(…)`) is not the browser's
  'browser-confirm': (l) => /(?<!await\s)(?<![.\w])(?:window\.)?(?:confirm|alert)\(/.test(l),
  'hand-skeleton': (l) => /animate-pulse/.test(l),
  // format( not preceded by "." so Intl formatters (count.format(n)) are left alone
  'raw-date': (l) => /toLocale(?:Date|Time)?String\(|(?<![.\w])format\(|\bformatDistanceToNow\(/.test(l),
  emoji: (l) => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(l),
  'raw-table': (l) => /<table\b/.test(l),
  'raw-control': (l) => /type="(?:checkbox|date|datetime-local)"/.test(l),
  'card-padding': (l) => /<CardContent className="[^"]*\bp[tby]?-\d/.test(l),
  'title-tooltip': (l) => /\btitle="[^"]+"/.test(l) && /<(?:[a-z]|Button\b)/.test(l),
};
const RAW_H1 = (l) => /<h1/.test(l);

// Sentence case: "Save changes", not "Save Changes". After the first word only proper nouns, acronyms and
// whole phrases from PHRASES keep a capital; a word that starts a new sentence is left alone. Read in the children
// of TITLE_TAGS, in the string values of TITLE_PROPS, and in `title:` and `confirmLabel:` strings (toasts, confirms).
const TITLE_TAGS = [
  'Button', 'Label', 'TableHead', 'CardTitle', 'TabsTrigger', 'DropdownMenuItem', 'DialogTitle', 'AlertDialogTitle', 'SelectItem',
];
const TITLE_PROPS = /(?<![\w-])(?:title|label|description|confirmLabel)=(?:"([^"]*)"|\{'([^']*)'\}|\{"([^"]*)"\}|\{`([^`]*)`\})/g;
const TITLE_KEY = /(?<![\w-])(?:title|confirmLabel):\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/g;
const PROPER = new Set(
  'Chumbaq Firebase WhatsApp Mixpanel Twilio Resend Brevo Interakt Gupshup Razorpay Android iOS TestFlight Xcode APNs FCM Free Google Meta'.split(' '),
);
const PHRASES = /\b(?:Mi|Apple|Huawei|Vivo|Honor|OPPO) Push(?: Kit)?\b|\b(?:Play|App) Store\b|\bAmazon SES\b|\bMeta Cloud API\b/g;
function titleCased(text) {
  const words = text.replace(/\$\{[^}]*\}/g, 'x').replace(PHRASES, 'x').replace(/^[^A-Za-z]+/, '').trim().split(/\s+/);
  if (words.length < 2) return false;
  return words.slice(1).some((w, i) => {
    const bare = w.replace(/^[("'“]+|[)"'”,;:.!?…]+$/g, '');
    if (!/^[A-Z]/.test(bare) || bare.length < 2) return false; // lower case, or a lone "I"
    if (/^[A-Z0-9/-]+$/.test(bare) || PROPER.has(bare)) return false; // acronym, proper noun
    return !/[.!?:·]$/.test(words[i]); // a capital after a sentence end is fine
  });
}
const stringsOf = (l, re) => [...l.matchAll(re)].map((m) => m.slice(1).find((g) => g !== undefined) ?? '');
function titleCaseLines(text) {
  const hits = [];
  let open = null;
  text.split('\n').forEach((l, i) => {
    const props = [...stringsOf(l, TITLE_PROPS), ...stringsOf(l, TITLE_KEY)];
    const chunks = [...l.matchAll(/>([^<>{}]+)(?=<|$)/g)].map((m) => m[1]);
    const tag = TITLE_TAGS.find((t) => new RegExp(`<${t}\\b`).test(l));
    if (tag && !l.includes(`</${tag}>`) && !/\/>\s*$/.test(l)) open = tag;
    // text on the line that opens the tag, or bare text lines inside a tag opened earlier
    const inside = tag || (open && !/^\s*(?:<\/|\{|[a-zA-Z-]+=)/.test(l));
    const bare = inside && open && !tag && !/^\s*\/\//.test(l) && /^\s*[^<>{}=]+$/.test(l) ? [l.trim()] : [];
    if ([...props, ...(inside ? chunks : []), ...bare].some((c) => titleCased(c))) hits.push(i + 1);
    if (open && (l.includes(`</${open}>`) || /\/>\s*$/.test(l))) open = null;
  });
  return hits;
}

// A QueryError shown under a bare error test replaces data already on screen when a background refetch fails.
// The test is the nearest conditional at or above the QueryError (up to five lines); it must also say there is
// nothing to show (`error && !data`), unless the conditional right above it already does (`!data ? (error ? (`).
const CONDITIONAL = /\?\s*\(?\s*$|\?\s*<QueryError|&&\s*\(?\s*$|&&\s*<QueryError|\bif\s*\(/;
const ERROR_TEST = /(?<![\w<])\w*(?:error|Error)\b/;
const NEGATES = (l) => /!(?!=)/.test(l.replace(/'[^']*'|"[^"]*"/g, ''));
function errorWithoutDataLines(lines) {
  const hits = [];
  lines.forEach((l, i) => {
    if (!/<QueryError\b/.test(l)) return;
    for (let j = i; j >= Math.max(0, i - 5); j--) {
      const test = lines[j].replace(/<QueryError.*$/, '');
      if (!CONDITIONAL.test(lines[j])) continue;
      if (ERROR_TEST.test(test) && !NEGATES(test) && !(j > 0 && CONDITIONAL.test(lines[j - 1]) && NEGATES(lines[j - 1]))) {
        hits.push(j + 1);
      }
      return;
    }
  });
  return hits;
}

// `// ui-rules-ok: <rule> <reason>` on the hit's line or the line above.
const waived = (lines, line, rule) =>
  [lines[line - 1], lines[line - 2]].some((l) => l !== undefined && new RegExp(`ui-rules-ok: ${rule}\\s+[^\\s*/]`).test(l));

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p !== path.join(src, 'components', 'ui')) walk(p, out);
    } else if (e.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const RULES = [...Object.keys(LINE_RULES), 'raw-h1', 'title-case', 'error-without-data', 'no-error-state'];

// counts[file][rule] = line numbers of the hits (0 for a whole-file rule)
const counts = {};
const files = [...walk(path.join(src, 'pages')), ...walk(path.join(src, 'components'))].sort();
for (const abs of files) {
  const file = path.relative(src, abs).split(path.sep).join('/');
  const text = fs.readFileSync(abs, 'utf8');
  const lines = text.split('\n');
  const add = (rule, line) => {
    if (line && waived(lines, line, rule)) return;
    ((counts[file] ??= {})[rule] ??= []).push(line);
  };
  lines.forEach((l, i) => {
    for (const [rule, test] of Object.entries(LINE_RULES)) if (test(l)) add(rule, i + 1);
    if (!H1_ALLOWED.includes(file) && RAW_H1(l)) add('raw-h1', i + 1);
  });
  for (const line of titleCaseLines(text)) add('title-case', line);
  for (const line of errorWithoutDataLines(lines)) add('error-without-data', line);
  if (file.startsWith('pages/')) {
    const loads =
      /\buseQuery(?:<[^(]*>)?\(/.test(text) ||
      new RegExp(`from ['"]@/hooks/use-(?!(?:${OK_HOOKS.replace(/use-/g, '')})['"])`).test(text);
    if (loads && !/QueryError|isError/.test(text)) add('no-error-state', 0);
  }
}

// A file fails a rule when its hits differ from its pin (none, unless EXEMPT pins a number).
const failures = [];
for (const file of new Set([...Object.keys(counts), ...Object.keys(EXEMPT)])) {
  for (const rule of RULES) {
    const lines = counts[file]?.[rule] ?? [];
    const pinned = EXEMPT[file]?.counts[rule] ?? 0;
    if (lines.length !== pinned) failures.push({ file, rule, n: lines.length, pinned, lines });
  }
}
for (const [file, { counts: pins }] of Object.entries(EXEMPT)) {
  for (const rule of Object.keys(pins)) if (!RULES.includes(rule)) failures.push({ file, rule, n: 0, pinned: pins[rule], lines: [] });
}

for (const rule of RULES) {
  const all = Object.values(counts).reduce((sum, r) => sum + (r[rule]?.length ?? 0), 0);
  const pinned = Object.values(EXEMPT).reduce((sum, e) => sum + (e.counts[rule] ?? 0), 0);
  const off = failures.filter((f) => f.rule === rule).reduce((sum, f) => sum + Math.abs(f.n - f.pinned), 0);
  console.log(`  ${off ? 'FAIL' : 'ok  '}  ${rule}: ${off ? all - pinned : 0}${pinned ? ` (${pinned} pinned)` : ''}`);
}
for (const f of failures) {
  const lines = f.lines.filter(Boolean);
  const pin = f.pinned ? ` (pinned at ${f.pinned})` : '';
  console.log(`  FAIL  ${f.file} ${f.rule} ${f.n}${pin}${lines.length ? `\n          lines ${lines.join(', ')}` : ''}`);
}
console.log(failures.length ? `\n${failures.length} failing` : `\n${RULES.length} rules, every count as pinned`);
process.exit(failures.length ? 1 : 0);
