import type { Locator } from '@playwright/test';
import { expect } from './fixtures';

/**
 * Brand and product links live in the composer's "关联配置" popover, which renders as a
 * modal dialog outside the composer. Open it, act inside it, then close it before
 * touching the composer again.
 */
export async function openCreationContext(composer: Locator, label = '关联配置') {
  const dialog = composer.page().getByRole('dialog', { name: label, exact: true });
  if (!(await dialog.isVisible()))
    // A stale-context notice repeats the label as a shortcut; use the toolbar toggle.
    await composer.locator('button.composer-context-toggle').click();
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function closeCreationContext(composer: Locator, label = '关联配置') {
  const dialog = composer.page().getByRole('dialog', { name: label, exact: true });
  if (await dialog.isVisible()) await composer.page().keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
}

/**
 * The composer's publishing platform is a pill button that opens a menu of
 * platforms (styled like the other composer popovers, not an OS list). The button
 * carries the current platform in `data-value`.
 */
export async function choosePlatform(picker: Locator, platform: string) {
  await picker.click();
  const menu = picker.page().getByRole('menu');
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitemradio', { name: platform, exact: true }).click();
  await expect(menu).toHaveCount(0);
  await expect(picker).toHaveAttribute('data-value', platform);
}

/** Open the platform menu, read its option labels and close it again. */
export async function platformOptions(picker: Locator) {
  await picker.click();
  const menu = picker.page().getByRole('menu');
  await expect(menu).toBeVisible();
  const labels = await menu.getByRole('menuitemradio').allTextContents();
  await picker.page().keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  return labels;
}
