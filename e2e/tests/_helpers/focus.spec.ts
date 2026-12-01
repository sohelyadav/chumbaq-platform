import { expect, signIn, test } from '../../support/fixtures';
import { confirmDialog, pickRowAction, rowActions } from '../../support/row-menu';
import { seedLink } from '../../support/areas/link';
import { campaignRow, createInAppMessage, inAppProject, openInAppList } from '../../support/areas/inapp';

/**
 * Kit behaviour every page relies on: a closed dialog or confirm hands focus back to the
 * control that opened it, and an icon button's tooltip opens for the pointer only.
 */
test('closing a dialog or a confirm returns focus to what opened it; a tooltip opens for the pointer only', async ({ page }) => {
  const p = await inAppProject('focus');
  const message = await createInAppMessage(p.owner, p.project.id, { name: 'Focus probe' });
  await seedLink(p.owner, p.project.id, p.owner.ip, { longUrl: 'https://example.com/focus', title: 'Focus link' });
  await signIn(page, p.owner);

  // A dialog opened from a button, closed with Escape: focus is back on the button.
  const newProject = page.getByRole('button', { name: 'New project' }).first();
  await newProject.click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(newProject).toBeFocused();

  // A confirm opened from a row's menu, cancelled: focus is back on that row's menu button.
  await openInAppList(page, p.project.id);
  const row = campaignRow(page, message.name);
  await pickRowAction(row, 'Delete');
  const confirm = confirmDialog(page);
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(confirm).toHaveCount(0);
  await expect(rowActions(row)).toBeFocused();

  // An icon button: hover shows its tooltip, a press closes it, keyboard focus does not open it.
  await page.goto(`/projects/${p.project.id}/links`);
  const copy = page.getByRole('row').filter({ hasText: 'Focus link' }).getByRole('button', { name: 'Copy short link' });
  const tip = page.getByRole('tooltip').filter({ hasText: 'Copy short link' });
  await copy.hover();
  await expect(tip).toHaveCount(1);
  await copy.click();
  await expect(tip).toHaveCount(0);
  await page.mouse.move(0, 0);
  await page.keyboard.press('Shift+Tab');
  await expect(copy).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(copy).toBeFocused();
  await expect(tip).toHaveCount(0);
});
