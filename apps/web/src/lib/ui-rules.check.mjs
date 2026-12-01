/**
 * Counts banned UI patterns per file and compares them with `ui-rules.baseline.json`.
 * A count may fall below its baseline (lower it with --write-baseline) but never rise.
 *
 *     node src/lib/ui-rules.check.mjs                   # check
 *     node src/lib/ui-rules.check.mjs --write-baseline  # record the current, smaller counts
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..');
const baselinePath = path.join(here, 'ui-rules.baseline.json');

const COLOURS =
  'red|green|blue|yellow|amber|emerald|orange|purple|pink|gray|slate|zinc|neutral|indigo|violet|sky|teal|rose|cyan|lime|fuchsia|stone';
const HEX = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/;
const HEX_ATTR = /\b(?:className|stroke|fill|color)=(?:"[^"]*"|\{[^}]*\}|'[^']*')/g;
const H1_ALLOWED = ['components/page.tsx', 'components/account-page-shell.tsx', 'components/route-error.tsx'];
const OK_HOOKS = 'use-auth|use-theme|use-breadcrumb|use-mobile|use-token-from-url|use-passkey-autofill|use-document-title';

// Whole-file exemptions: device previews imitate a phone, so type and colour rules do not apply.
const PREVIEW_RULES = ['palette', 'tiny-text', 'uppercase', 'hex'];
const PREVIEW = 'device preview imitates a phone';
const EXEMPT = {
  'components/push-preview.tsx': { rules: PREVIEW_RULES, reason: PREVIEW },
  // Whole file, for these two rules only, because the story phone preview in the item dialog uses them.
  'pages/in-app-banners/banner-detail.tsx': { rules: ['palette', 'tiny-text'], reason: PREVIEW },
  // Whole file, for these two rules only, because the phone preview pane of the banner editor uses them.
  'pages/in-app-banners/banner-editor.tsx': { rules: ['palette', 'tiny-text'], reason: PREVIEW },
  // The preview iframe renders the author's email on white, as a mail client does; the starter HTML's <h1> is the email's content, not a page heading.
  'pages/projects/email-campaign-composer.tsx': { rules: ['palette', 'raw-h1'], reason: 'email preview on white; starter HTML content' },
  // The preview bubble imitates WhatsApp's own colours.
  'pages/projects/whatsapp-campaign-composer.tsx': { rules: ['palette', 'hex'], reason: "preview bubble imitates WhatsApp's colours" },
  // Only creates a link: it loads nothing, so there is no query to fail.
  'pages/links/link-create.tsx': { rules: ['no-error-state'], reason: 'writes only, no query' },
};

// Line rules: test(line) true means one hit.
const LINE_RULES = {
  palette: (l) =>
    new RegExp(`\\b(?:text|bg|border|ring|fill|stroke|from|to|via|divide|outline)-(?:${COLOURS})-\\d{2,3}`).test(l) ||
    /\b(?:bg|text|border)-(?:white|black)\b/.test(l),
  hex: (l) => (l.match(HEX_ATTR) ?? []).some((m) => HEX.test(m)),
  'tiny-text': (l) => /text-\[[0-9.]+(?:px|rem)\]/.test(l),
  uppercase: (l) => /\buppercase\b/.test(l),
  // useConfirm's `await confirm({...})` is the replacement, and the browser's confirm is never awaited
  'browser-confirm': (l) => /(?<!await\s)\b(?:window\.)?(?:confirm|alert)\(/.test(l),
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
// whole phrases from PHRASES keep a capital; a word that starts a new sentence is left alone.
const TITLE_TAGS = ['Button', 'Label', 'TableHead', 'CardTitle', 'TabsTrigger', 'DropdownMenuItem'];
const PROPER = new Set(
  'Chumbaq Firebase WhatsApp Mixpanel Twilio Resend Brevo Interakt Gupshup Razorpay Android iOS TestFlight Xcode APNs FCM Free'.split(' '),
);
const PHRASES = /\b(?:Mi|Apple|Huawei|Vivo|Honor|OPPO) Push(?: Kit)?\b|\b(?:Play|App) Store\b|\bAmazon SES\b|\bMeta Cloud API\b/g;
function titleCased(text) {
  const words = text.replace(PHRASES, 'x').replace(/^[^A-Za-z]+/, '').trim().split(/\s+/);
  if (words.length < 2) return false;
  return words.slice(1).some((w, i) => {
    const bare = w.replace(/^[("'“]+|[)"'”,;:.!?…]+$/g, '');
    if (!/^[A-Z]/.test(bare) || bare.length < 2) return false; // lower case, or a lone "I"
    if (/^[A-Z0-9/-]+$/.test(bare) || PROPER.has(bare)) return false; // acronym, proper noun
    return !/[.!?:·]$/.test(words[i]); // a capital after a sentence end is fine
  });
}
function titleCaseLines(text) {
  const hits = [];
  let open = null;
  text.split('\n').forEach((l, i) => {
    const chunks = [];
    const re = />([^<>{}]+)(?=<|$)/g;
    for (let m; (m = re.exec(l)); ) chunks.push(m[1]);
    const tag = TITLE_TAGS.find((t) => new RegExp(`<${t}\\b`).test(l));
    if (tag && !l.includes(`</${tag}>`) && !/\/>\s*$/.test(l)) open = tag;
    // text on the line that opens the tag, or bare text lines inside a tag opened earlier
    const inside = tag || (open && !/^\s*(?:<\/|\{|[a-zA-Z-]+=)/.test(l));
    if (inside) {
      const bare = open && !tag && !/^\s*\/\//.test(l) && /^\s*[^<>{}=]+$/.test(l) ? [l.trim()] : [];
      if ([...chunks, ...bare].some((c) => titleCased(c))) hits.push(i + 1);
    }
    if (open && (l.includes(`</${open}>`) || /\/>\s*$/.test(l))) open = null;
  });
  return hits;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p !== path.join(src, 'components', 'ui')) walk(p, out);
    } else if (e.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

// counts[file][rule] = { n, lines }
const counts = {};
const add = (file, rule, line) => {
  const r = ((counts[file] ??= {})[rule] ??= { n: 0, lines: [] });
  r.n += 1;
  if (line) r.lines.push(line);
};

const files = [...walk(path.join(src, 'pages')), ...walk(path.join(src, 'components'))].sort();
for (const abs of files) {
  const file = path.relative(src, abs).split(path.sep).join('/');
  const text = fs.readFileSync(abs, 'utf8');
  const exempt = new Set(EXEMPT[file]?.rules ?? []);
  text.split('\n').forEach((l, i) => {
    for (const [rule, test] of Object.entries(LINE_RULES)) {
      if (!exempt.has(rule) && test(l)) add(file, rule, i + 1);
    }
    if (!H1_ALLOWED.includes(file) && !exempt.has('raw-h1') && RAW_H1(l)) add(file, 'raw-h1', i + 1);
  });
  for (const line of titleCaseLines(text)) add(file, 'title-case', line);
  if (file.startsWith('pages/')) {
    const loads =
      /\buseQuery\(/.test(text) || new RegExp(`from '@/hooks/use-(?!(?:${OK_HOOKS.replace(/use-/g, '')})')`).test(text);
    if (loads && !/QueryError|isError/.test(text) && !EXEMPT[file]?.rules.includes('no-error-state')) {
      add(file, 'no-error-state', 0);
    }
  }
}

const RULES = [...Object.keys(LINE_RULES), 'raw-h1', 'title-case', 'no-error-state'];
const current = {};
for (const file of Object.keys(counts).sort()) {
  for (const rule of RULES) {
    if (counts[file][rule]) (current[file] ??= {})[rule] = counts[file][rule].n;
  }
}

const baselineExists = fs.existsSync(baselinePath);
const baseline = baselineExists ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : {};
const limit = (file, rule) => baseline[file]?.[rule] ?? 0;

if (process.argv.includes('--write-baseline')) {
  const rises = [];
  if (baselineExists) {
    for (const [file, rules] of Object.entries(current)) {
      for (const [rule, n] of Object.entries(rules)) {
        if (n > limit(file, rule)) rises.push(`${file} ${rule} ${n} > ${limit(file, rule)}`);
      }
    }
  }
  if (rises.length) {
    console.log('Refusing to write the baseline: counts would rise.');
    rises.forEach((r) => console.log(`  FAIL  ${r}`));
    process.exit(1);
  }
  fs.writeFileSync(baselinePath, JSON.stringify(current, null, 2) + '\n');
  console.log(`Wrote ${path.relative(process.cwd(), baselinePath)}`);
}

const after = process.argv.includes('--write-baseline') ? current : baseline;
const failures = [];
for (const [file, rules] of Object.entries(current)) {
  for (const [rule, n] of Object.entries(rules)) {
    const max = after[file]?.[rule] ?? 0;
    if (n > max) failures.push({ file, rule, n, max, lines: counts[file][rule].lines });
  }
}
for (const file of Object.keys(after)) {
  if (!fs.existsSync(path.join(src, file))) {
    failures.push({ message: `${file} is in the baseline but no longer exists: run --write-baseline` });
  }
}

let total = 0;
for (const rule of RULES) {
  const n = Object.values(current).reduce((s, r) => s + (r[rule] ?? 0), 0);
  const bad = failures.some((f) => f.rule === rule);
  total += n;
  console.log(`  ${bad ? 'FAIL' : 'ok  '}  ${rule}: ${n}`);
}
for (const f of failures) {
  if (f.message) console.log(`  FAIL  ${f.message}`);
  else console.log(`  FAIL  ${f.file} ${f.rule} ${f.n} > ${f.max}${f.lines.length && f.lines[0] ? `\n          lines ${f.lines.join(', ')}` : ''}`);
}
console.log(failures.length ? `\n${failures.length} failing` : `\n${RULES.length} rules within baseline (${total} counted)`);
process.exit(failures.length ? 1 : 0);
