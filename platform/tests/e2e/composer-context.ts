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
