import type { ProjectPermission } from '@chumbaq/shared';

/**
 * `path` is relative to `/projects/:projectId`; '' is the dashboard. Every page under `path` belongs to the item;
 * `href` is where its link goes when that is not `path` itself.
 */
export type NavItem = { title: string; path: string; href?: string; exact?: boolean; permission?: ProjectPermission };
export type NavGroup = { label?: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  { items: [{ title: 'Dashboard', path: '', exact: true }] },
  {
    label: 'Engage',
    items: [
      { title: 'Push notifications', path: 'push-notifications' },
      { title: 'In-app messages', path: 'in-app-messages' },
      { title: 'Email', path: 'email' },
      { title: 'SMS', path: 'sms' },
      { title: 'WhatsApp', path: 'whatsapp' },
      { title: 'Journeys', path: 'journeys' },
      // The route is `segments` because that is the API's word for it.
      { title: 'Audiences', path: 'segments' },
    ],
  },
  {
    label: 'People and data',
    items: [
      { title: 'People', path: 'users' },
      { title: 'Events', path: 'events' },
      { title: 'Analytics', path: 'analytics' },
    ],
  },
  {
    label: 'Widgets',
    items: [
      { title: 'Banners', path: 'widgets/banners' },
      { title: 'Carousels', path: 'widgets/carousels' },
      { title: 'Stories', path: 'widgets/stories' },
      { title: 'Grids', path: 'widgets/grids' },
      { title: 'Swipe strips', path: 'widgets/swipe-strips' },
    ],
  },
  {
    label: 'Links',
    items: [
      { title: 'Links', path: 'links' },
      { title: 'Attribution', path: 'attribution' },
      { title: 'Touchpoints', path: 'touchpoints' },
    ],
  },
  {
    label: 'Project',
    items: [
      // The cohorts list is the front page; the setup page at `mixpanel` belongs to it too.
      { title: 'Mixpanel cohorts', path: 'mixpanel', href: 'mixpanel/cohorts' },
      { title: 'API keys', path: 'api-keys' },
      { title: 'Webhooks', path: 'webhooks' },
      { title: 'Members', path: 'team' },
      // Owners and admins only; the API refuses members anyway.
      { title: 'Activity', path: 'activity', permission: 'activity.view' },
      { title: 'Project settings', path: 'settings' },
    ],
  },
];

const ITEMS = NAV_GROUPS.flatMap((g) => g.items);

/** The item whose path is the longest prefix of the part after `/projects/<id>/`. */
export function sectionFor(pathname: string): NavItem | null {
  const m = pathname.match(/^\/projects\/[^/]+(?:\/(.*))?$/);
  if (!m) return null;
  const rest = (m[1] ?? '').replace(/\/+$/, '');
  if (rest === '') return ITEMS.find((i) => i.exact) ?? null;
  let best: NavItem | null = null;
  for (const i of ITEMS) {
    if (i.path === '' || !(rest === i.path || rest.startsWith(i.path + '/'))) continue;
    if (!best || i.path.length > best.path.length) best = i;
  }
  return best;
}
