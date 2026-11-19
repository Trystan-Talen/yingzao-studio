import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import type { JobInput } from '../../src/contracts/jobs';
import { test, expect, type Studio } from './fixtures';

test.use({ experienceProviders: true, recoveryEnabled: false, smsEnabled: false });

const capabilityPath = '/api/v1/capabilities/model';

async function open(page: Page, studio: Studio) {
  const account = await studio.experienceSession();
  await page.context().addCookies([
    {
      name: 'studio_session',
      value: account.sessionToken,
      url: studio.origin,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
  await page.goto(studio.origin);
  await expect(page.getByRole('heading', { name: '今天想映造什么？', exact: true })).toBeVisible();
  return account;
}

function noGeneration(studio: Studio) {
  expect(studio.services.db.sqlite.prepare('SELECT count(*) n FROM jobs').get()).toEqual({ n: 0 });
  expect(
    studio.services.db.sqlite
      .prepare("SELECT count(*) n FROM credit_ledger WHERE kind='settle'")
      .get(),
  ).toEqual({ n: 0 });
}

const settingsFor = (composer: Locator) =>
  composer.page().getByRole('dialog', { name: '创作设置', exact: true });

async function closeSettings(composer: Locator) {
  await settingsFor(composer).getByRole('button', { name: '完成', exact: true }).click();
}

async function openSettings(composer: Locator) {
  await composer.getByRole('button', { name: '更多创作设置', exact: true }).click();
  await expect(settingsFor(composer)).toBeVisible();
}

test('blocks generation while model information is loading or failed and explicitly retries without losing the brief', async ({
  page,
  studio,
}) => {
  let release!: () => void;
  const delayed = new Promise<void>((done) => {
    release = done;
  });
  let first = true;
  await page.route(`**${capabilityPath}?**`, async (route) => {
    if (!first) return route.continue();
    first = false;
    await delayed;
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'FIXTURE_UNAVAILABLE', message: '本机能力查询故障夹具' },
      }),
    });
  });
  try {
    await open(page, studio);
    const composer = page.locator('.composer[data-presentation="quick"]');
    const brief = composer.getByRole('textbox', { name: '创作需求', exact: true });
    const generate = composer.getByRole('button', { name: '生成图片', exact: true });
    await brief.fill('保留这段尚未提交的植物精华创意。');
    await expect(generate).toBeDisabled();
    await openSettings(composer);
    await expect(settingsFor(composer).locator('.model-capability-status summary')).toHaveText(
      '正在核查当前模型…',
    );
    noGeneration(studio);
    release();
    await expect(settingsFor(composer).locator('.model-capability-status summary')).toHaveText(
      '模型信息未能更新，请重试后再生成。',
    );
    await closeSettings(composer);
    await expect(generate).toBeDisabled();
    await openSettings(composer);
    await settingsFor(composer).getByRole('button', { name: '重试核查', exact: true }).click();
    await closeSettings(composer);
    await expect(generate).toBeEnabled();
    await expect(brief).toHaveValue('保留这段尚未提交的植物精华创意。');
    noGeneration(studio);
  } finally {
    release();
  }
});

test('disables an already open quote when its model information expires instead of submitting stale settings', async ({
  page,
  studio,
}) => {
  await page.route(`**${capabilityPath}?**`, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.expiresAt = new Date(Date.now() + 5000).toISOString();
    await route.fulfill({ response, json: body });
  });
  await open(page, studio);
  const composer = page.locator('.composer[data-presentation="quick"]');
  await composer
    .getByRole('textbox', { name: '创作需求', exact: true })
    .fill('临时报价不能在能力信息过期后继续提交。');
  await composer.getByRole('button', { name: '生成图片', exact: true }).click();
  const quote = page.getByRole('dialog', { name: '确认创作', exact: true });
  const confirm = quote.getByRole('button', { name: '确认并提交', exact: true });
  await expect(confirm).toBeEnabled();
  await expect(confirm).toBeDisabled({ timeout: 10000 });
  await expect(quote).toContainText('设置或模型信息已改变，请返回编辑并重新确认报价。');
  noGeneration(studio);
  await quote.getByRole('button', { name: '继续编辑', exact: true }).click();
  await expect(composer.getByRole('textbox', { name: '创作需求', exact: true })).toHaveValue(
    '临时报价不能在能力信息过期后继续提交。',
  );
});

test('platform image size choices survive reload and reach the quote with their capability proof', async ({
  page,
  studio,
}) => {
  await open(page, studio);
  const composer = page.locator('.composer[data-presentation="quick"]');
  await composer
    .getByRole('textbox', { name: '创作需求', exact: true })
    .fill('横版一千像素档位的产品创意。');
  await openSettings(composer);
  await settingsFor(composer)
    .getByRole('combobox', { name: '清晰度', exact: true })
    .selectOption('1K');
  await settingsFor(composer)
    .getByRole('combobox', { name: '比例', exact: true })
    .selectOption('16:9');
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage)
          .filter((key) => key.startsWith('yingzao:creation:'))
          .map((key) => JSON.parse(localStorage.getItem(key) || '{}').input?.options)
          .some((o) => o?.resolution === '1K' && o?.ratio === '16:9'),
      ),
    )
    .toBe(true);
  await page.reload();
  await openSettings(composer);
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '清晰度', exact: true }),
  ).toHaveValue('1K');
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '比例', exact: true }),
  ).toHaveValue('16:9');
  await closeSettings(composer);
  const quoting = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/quotes' &&
      response.request().method() === 'POST',
  );
  await composer.getByRole('button', { name: '生成图片', exact: true }).click();
  const response = await quoting;
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON()).toMatchObject({
    capabilityRevision: expect.any(String),
    options: { ratio: '16:9', resolution: '1K' },
  });
  noGeneration(studio);
  await page.screenshot({
    path: join(studio.folder, 'documented-image-quote.png'),
    fullPage: true,
  });
});

test('home starts with ready defaults and an actionable empty prompt without creating a quote or job', async ({
  page,
  studio,
}) => {
  await open(page, studio);
  const composer = page.locator('.composer[data-presentation="quick"]');
  const prompt = composer.getByRole('textbox', { name: '创作需求', exact: true });
  const generate = composer.getByRole('button', { name: '生成图片', exact: true });
  await expect(generate).toBeEnabled();
  await expect(composer.locator('.credit-estimate-value')).toHaveText(/预计 \d+ 积分/);
  await expect(settingsFor(composer)).toHaveCount(0);
  const viewport = page.viewportSize()!;
  for (const control of [prompt, composer.locator('.credit-estimate'), generate]) {
    const box = await control.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  }
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(viewport.width);
  await page.screenshot({ path: join(studio.folder, 'gradient-home-ready.png') });
  let quoteRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/quotes') quoteRequests++;
  });
  await generate.click();
  await expect(prompt).toBeFocused();
  await expect(prompt).toHaveAttribute('aria-invalid', 'true');
  await expect(composer.locator('.quick-prompt-guidance')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(quoteRequests).toBe(0);
  noGeneration(studio);
  await openSettings(composer);
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '比例', exact: true }),
  ).toHaveValue('1:1');
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '清晰度', exact: true }),
  ).toHaveValue('2K');
  await closeSettings(composer);
  await prompt.fill('一座漂浮在云端的花园，柔和的电影光线。');
  await expect(composer.locator('.quick-prompt-guidance')).toHaveCount(0);
  const quoted = page.waitForRequest(
    (request) => new URL(request.url()).pathname === '/api/v1/quotes',
  );
  await generate.click();
  const body = (await quoted).postDataJSON() as JobInput;
  expect(body.options).toMatchObject({
    model: 'demo-image',
    ratio: '1:1',
    resolution: '2K',
    count: 1,
  });
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(quoteRequests).toBe(1);
  noGeneration(studio);
});

test('home restores text entered before metadata is ready and finishes defaults without replacing an explicit saved choice', async ({
  page,
  studio,
}) => {
  let unavailable = true;
  await page.route(`**${capabilityPath}*`, async (route) => {
    if (unavailable)
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: { code: 'UPSTREAM_UNAVAILABLE', message: 'isolated metadata unavailable' },
        }),
      });
    else await route.continue();
  });
  const account = await open(page, studio);
  const composer = page.locator('.composer[data-presentation="quick"]');
  const prompt = composer.getByRole('textbox', { name: '创作需求', exact: true });
  await prompt.fill('模型读取期间写下的想法，刷新后也应保留。');
  await expect(composer.getByRole('button', { name: '生成图片', exact: true })).toBeDisabled();
  await expect
    .poll(async () =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) || '{}').modelDefaultsPending?.image,
        `yingzao:creation:v1:${account.user.id}:${account.workspace.id}:new`,
      ),
    )
    .toBe(true);
  unavailable = false;
  await page.reload();
  await expect(prompt).toHaveValue('模型读取期间写下的想法，刷新后也应保留。');
  await openSettings(composer);
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '清晰度', exact: true }),
  ).toHaveValue('2K');
  await settingsFor(composer)
    .getByRole('combobox', { name: '清晰度', exact: true })
    .selectOption('1K');
  await closeSettings(composer);
  await expect(composer.getByRole('button', { name: '生成图片', exact: true })).toBeEnabled();
  await page.reload();
  await openSettings(composer);
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '清晰度', exact: true }),
  ).toHaveValue('1K');
  await closeSettings(composer);
  await composer.getByRole('button', { name: '视频创作', exact: true }).click();
  await openSettings(composer);
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '比例', exact: true }),
  ).toHaveValue('16:9');
  // The platform video model has a single resolution, shown as fixed information.
  await expect(settingsFor(composer)).toContainText('720p · 固定');
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '时长', exact: true }),
  ).toHaveValue('5');
  await closeSettings(composer);
  await expect(composer.getByRole('button', { name: '生成视频', exact: true })).toBeEnabled();
  await composer.getByRole('button', { name: '图片创作', exact: true }).click();
  await expect(prompt).toHaveValue('模型读取期间写下的想法，刷新后也应保留。');
  await openSettings(composer);
  await expect(
    settingsFor(composer).getByRole('combobox', { name: '清晰度', exact: true }),
  ).toHaveValue('1K');
  noGeneration(studio);
});
