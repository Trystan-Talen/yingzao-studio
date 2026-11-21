import sharp from 'sharp';
import { test, expect } from './fixtures';

test.use({ recoveryEnabled: false, smsEnabled: false });

test('splits the asset library into image, video and document tabs with live counts', async ({
  page,
  studio,
}) => {
  const owner = await studio.existingIdentitySession();
  await page.context().addCookies([
    {
      name: 'studio_session',
      value: owner.sessionToken,
      url: studio.origin,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
  await page.goto(`${studio.origin}/assets`);
  const tabs = page.getByRole('tablist', { name: '素材类型', exact: true });
  const tab = (label: string) => tabs.getByRole('tab', { name: new RegExp(`^${label}`) });
  await expect(tab('全部')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('图片')).toBeVisible();
  await expect(tab('视频')).toBeVisible();
  await expect(tab('文档')).toBeVisible();
  // Audio is no longer a creation input; its tab appears only when a space has some.
  await expect(tab('音频')).toHaveCount(0);
  const image = await sharp({
    create: { width: 96, height: 64, channels: 3, background: '#24704b' },
  })
    .png()
    .toBuffer();
  await page
    .locator('.page > input[type=file]')
    .setInputFiles([{ name: '分类图片.png', mimeType: 'image/png', buffer: image }]);
  await expect(tab('图片')).toContainText('1');
  await expect(tab('视频')).toContainText('0');
  await tab('视频').click();
  await expect(tab('视频')).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(`${studio.origin}/assets?kind=video`);
  await expect(page.getByText('分类图片.png')).toHaveCount(0);
  await page.reload();
  await expect(tab('视频')).toHaveAttribute('aria-selected', 'true');
  // Arrow keys move between tabs like the inspiration gallery.
  await tab('视频').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tab('图片')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('图片')).toBeFocused();
  await expect(page.getByText('分类图片.png').first()).toBeVisible();
  await expect(page).toHaveURL(`${studio.origin}/assets?kind=image`);
});
