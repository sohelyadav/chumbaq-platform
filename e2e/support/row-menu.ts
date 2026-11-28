import { expect, type Locator, type Page } from '@playwright/test';

/** The ⋮ button of a table row: its label starts "Actions for". */
export function rowActions(row: Locator): Locator {
  return row.getByRole('button', { name: /^Actions for / });
}

/** Opens a row's ⋮ menu and returns the menu item called `name`, without clicking it. */
export async function rowMenuEntry(row: Locator, name: string): Promise<Locator> {
  await rowActions(row).click();
  return row.page().getByRole('menuitem', { name, exact: true });
}

/** Opens a row's ⋮ menu and chooses `name`. */
export async function pickRowAction(row: Locator, name: string): Promise<void> {
  await (await rowMenuEntry(row, name)).click();
}

/** The confirm dialog (`useConfirm`), found by its title. */
export function confirmDialog(page: Page, title?: string | RegExp): Locator {
  return page.getByRole('alertdialog', title ? { name: title } : undefined);
}

/** Opens a row's ⋮ menu, runs `check` on it, and closes it again. */
export async function withRowMenu(row: Locator, check: (menu: Locator) => Promise<void>): Promise<void> {
  await rowActions(row).click();
  const menu = row.page().getByRole('menu');
  await check(menu);
  await row.page().keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
}

/** The ⋮ button of a page header ("Actions for <name>"): the first on the page, ahead of any row's. */
export function headerActions(page: Page): Locator {
  return page.getByRole('button', { name: /^Actions for / }).first();
}

/** Opens the header's ⋮ menu and returns the menu item called `name`, without clicking it. */
export async function headerMenuEntry(page: Page, name: string): Promise<Locator> {
  await headerActions(page).click();
  return page.getByRole('menuitem', { name, exact: true });
}

/** Opens the header's ⋮ menu and chooses `name`. */
export async function pickHeaderAction(page: Page, name: string): Promise<void> {
  await (await headerMenuEntry(page, name)).click();
}

/** The names of the header's menu items, in order; the menu is closed again afterwards. */
export async function headerMenuNames(page: Page): Promise<string[]> {
  await headerActions(page).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  const names = (await menu.getByRole('menuitem').allTextContents()).map((t) => t.trim());
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  return names;
}
