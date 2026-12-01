/**
 * Checks for `nav.ts`: the sidebar's sections and which one a URL belongs to.
 * `apps/web` has no test runner, so this runs with nothing but node.
 *
 *     npm run test:logic -w @chumbaq/web
 */
import { createJiti } from 'jiti';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const jiti = createJiti(import.meta.url, { interopDefault: true });
const { NAV_GROUPS, sectionFor } = await jiti.import(path.join(here, 'nav.ts'));

let passed = 0;
const failures = [];

function check(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok    ${label}`);
  } else {
    failures.push(label);
    console.log(`  FAIL  ${label}${detail ? `\n          ${detail}` : ''}`);
  }
}

const titleOf = (p) => sectionFor(p)?.title ?? null;

check('project root is Dashboard', titleOf('/projects/p1') === 'Dashboard');
check('trailing slash on the root is Dashboard', titleOf('/projects/p1/') === 'Dashboard');
check('push-notifications/new is Push notifications', titleOf('/projects/p1/push-notifications/new') === 'Push notifications');
check('widgets/swipe-strips/abc/edit is Swipe strips', titleOf('/projects/p1/widgets/swipe-strips/abc/edit') === 'Swipe strips');
check('users/123 is People', titleOf('/projects/p1/users/123') === 'People');
check('team is Members', titleOf('/projects/p1/team') === 'Members');
check('mixpanel/cohorts/9 is Mixpanel cohorts', titleOf('/projects/p1/mixpanel/cohorts/9') === 'Mixpanel cohorts');
check('mixpanel (setup) is Mixpanel cohorts', titleOf('/projects/p1/mixpanel') === 'Mixpanel cohorts');
check('unknown page is null', sectionFor('/projects/p1/nope') === null);
check('a prefix that is not a whole segment does not match', sectionFor('/projects/p1/usersx') === null);

// Fail closed: every route declared under the project in router.tsx belongs to a section.
const router = readFileSync(path.join(here, '..', 'router.tsx'), 'utf8');
const start = router.indexOf("path: '/projects/:projectId'");
const end = router.indexOf("path: '/:shortCode'");
const routePaths = [...router.slice(start, end).matchAll(/path: '([^']+)'/g)]
  .map((m) => m[1])
  .slice(1) // the project route itself
  .filter((p) => p !== '*');
check('router sweep found the project routes', routePaths.length > 30, `found ${routePaths.length}`);
for (const p of routePaths) {
  const url = '/projects/p1/' + p.replace(':type', 'banners').replace(/:\w+/g, 'x');
  check(`route ${p} has a section`, sectionFor(url) !== null, url);
}

const items = NAV_GROUPS.flatMap((g) => g.items);
const paths = items.map((i) => i.path);
check('no two items share a path', new Set(paths).size === paths.length);
check('exactly one item is exact', items.filter((i) => i.exact).length === 1);
check("Mixpanel's link goes to the cohorts list", sectionFor('/projects/p1/mixpanel')?.href === 'mixpanel/cohorts');
check('every href starts inside its own section', items.every((i) => !i.href || sectionFor('/projects/p1/' + i.href) === i));

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
