import type { Locator, Page } from '@playwright/test';

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The stat tile (`StatCard`) under `scope` whose label is exactly `label`. */
export function statTile(scope: Page | Locator, label: string | RegExp): Locator {
  const page = 'page' in scope && typeof scope.page === 'function' ? scope.page() : (scope as Page);
  const text = typeof label === 'string' ? new RegExp(`^\\s*${escape(label)}\\s*$`) : label;
  return scope.locator('[data-stat]').filter({ has: page.locator('[data-slot="stat-label"]', { hasText: text }) });
}

/** The figure of the stat tile under `scope` labelled `label`. */
export function statValue(scope: Page | Locator, label: string | RegExp): Locator {
  return statTile(scope, label).locator('[data-slot="stat-value"]');
}
