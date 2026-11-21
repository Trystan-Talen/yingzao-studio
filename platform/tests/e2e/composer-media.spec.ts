import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Page } from '@playwright/test';
import { test, expect, type Studio } from './fixtures';

test.use({ recoveryEnabled: false });

async function register(page: Page, studio: Studio) {
  await page.goto(studio.origin);
  await page.getByLabel('你的称呼', { exact: true }).fill('Composer media owner');
  await page.getByLabel('邮箱', { exact: true }).fill('composer-media@example.test');
  await page.getByLabel(/^密码/).fill('ComposerMediaPassword2026!');
  await page.getByRole('button', { name: '创建并开始创作' }).click();
  await expect(page.getByRole('heading', { name: '今天想映造什么？', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '欢迎来到映造' })).toHaveCount(0);
  const response = await page.request.get(`${studio.origin}/api/v1/auth/me`);
  expect(response.status()).toBe(200);
  return {
    origin: studio.origin,
    'x-workspace-id': (await response.json()).data.activeWorkspaceId as string,
  };
}

test('returns an actual local output to the project composer without replacing the current prompt or submitting a second job', async ({
  page,
  studio,
}) => {
  const headers = await register(page, studio);
  await page.goto(`${studio.origin}/workbench`);
  const composer = page.locator('.composer');
  const prompt = composer.getByRole('textbox', { name: '创作需求', exact: true });
  const text = '保留当前未提交需求，并将刚完成的本机输出加入参考。';
  await prompt.fill(text);
  await composer.getByRole('button', { name: '保存草稿', exact: true }).click();
  await expect(page).toHaveURL(/\/workbench\/[0-9a-f-]{36}$/);
  const projectId = new URL(page.url()).pathname.split('/').at(-1)!;
  const source = await sharp({
    create: { width: 120, height: 80, channels: 4, background: '#2846a5' },
  })
    .png()
    .toBuffer();
  const upload = await page.request.post(`${studio.origin}/api/v1/assets/upload`, {
    headers,
    multipart: {
      projectId,
      file: { name: 'local-result-input.png', mimeType: 'image/png', buffer: source },
    },
  });
  expect(upload.status()).toBe(201);
  const asset = (await upload.json()).data;
  const input = {
    operation: 'local.resize',
    providerId: 'local',
    projectId,
    assetIds: [asset.id],
    options: { width: 48, height: 32 },
  };
  const quote = await page.request.post(`${studio.origin}/api/v1/quotes`, { headers, data: input });
  expect(quote.status()).toBe(200);
  const submit = await page.request.post(`${studio.origin}/api/v1/jobs`, {
    headers,
    data: { input, quoteId: (await quote.json()).data.id, clientRequestId: randomUUID() },
  });
  expect(submit.status()).toBe(202);
  const jobId = (await submit.json()).data.id;
  await expect
    .poll(
      async () =>
        (
          await (
            await page.request.get(`${studio.origin}/api/v1/jobs/${jobId}`, { headers })
          ).json()
        ).data.status,
    )
    .toBe('succeeded');
  const job = (
    await (await page.request.get(`${studio.origin}/api/v1/jobs/${jobId}`, { headers })).json()
  ).data;
  expect(job.outputAssets).toHaveLength(1);
  const result = job.outputAssets[0];
  expect({ width: result.width, height: result.height }).toEqual({ width: 48, height: 32 });
  await page.reload();
  await expect(prompt).toHaveValue(text);
  await page.locator('.job-card').getByRole('button', { name: '参数与详情', exact: true }).click();
  await page.getByRole('button', { name: '作为参考继续创作', exact: true }).click();
  await expect(prompt).toHaveValue(text);
  const reference = composer
    .locator('.composer-materials .asset-chip')
    .filter({ hasText: result.name });
  await expect(reference).toHaveCount(1);
  await expect(reference.locator('img')).toBeVisible();
  await expect
    .poll(() =>
      reference
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
    )
    .toBe(true);
  await page.reload();
  await expect(prompt).toHaveValue(text);
  await expect(reference).toHaveCount(1);
  expect(studio.services.db.sqlite.prepare('SELECT count(*) n FROM jobs').get()).toEqual({ n: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.screenshot({ path: join(studio.folder, 'local-output-returned.png'), fullPage: true });
});
