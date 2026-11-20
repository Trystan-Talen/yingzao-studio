/** The platform-model provider behind the eight AI tools, with the model HTTP layer mocked. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { jobInputSchema, type JobInput } from '../src/contracts/jobs';
import type { RuntimeModelConnection } from '../src/server/tasks/model-connections';
import type { ExecutionContext, ProviderOutput } from '../src/server/tasks/types';

const calls: { url: string; body: Record<string, unknown> }[] = [];
let hasText = true;
vi.mock('../src/server/providers/native-http', () => ({
  nativeProviderJson: vi.fn(async (url: string, options: { body: Record<string, unknown> }) => {
    calls.push({ url, body: options.body });
    if (url.endsWith('/chat/completions')) {
      const content =
        options.body.model === 'fixture-vision' ? JSON.stringify({ hasText }) : '方向一：晨光窗边';
      return { choices: [{ finish_reason: 'stop', message: { content } }] };
    }
    const png = await sharp({
      create: { width: 128, height: 128, channels: 3, background: '#3a7' },
    })
      .png()
      .toBuffer();
    return { data: [{ b64_json: png.toString('base64') }] };
  }),
}));

const { createStudioProvider, STUDIO_IMAGE_TOOLS } = await import('../src/server/providers/studio');

const image: RuntimeModelConnection = {
  id: 'image',
  kind: 'image',
  protocol: 'openai-images',
  baseUrl: 'https://images.fixture.example/v1',
  model: 'gpt-image-2',
  secret: 'fixture-image-key',
  revision: 'r1',
};
const text: RuntimeModelConnection = {
  id: 'text',
  kind: 'text',
  protocol: 'openai-chat',
  baseUrl: 'https://text.fixture.example/v1',
  model: 'fixture-text',
  visionModel: 'fixture-vision',
  secret: 'fixture-text-key',
  revision: 'r1',
};

const sourceId = randomUUID();
const maskId = randomUUID();
let assets: Record<string, Buffer>;
beforeEach(async () => {
  calls.length = 0;
  hasText = true;
  const source = await sharp({
    create: { width: 300, height: 200, channels: 3, background: '#ffffff' },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 100, height: 100, channels: 3, background: '#c33' },
        })
          .png()
          .toBuffer(),
        left: 100,
        top: 50,
      },
    ])
    .png()
    .toBuffer();
  // Editor masks are transparent where the user painted (a 60px square at 10,10).
  const pixels = Buffer.alloc(300 * 200 * 4);
  for (let y = 0; y < 200; y++)
    for (let x = 0; x < 300; x++)
      pixels[(y * 300 + x) * 4 + 3] = x >= 10 && x < 70 && y >= 10 && y < 70 ? 0 : 255;
  const mask = await sharp(pixels, { raw: { width: 300, height: 200, channels: 4 } })
    .png()
    .toBuffer();
  assets = { [sourceId]: source, [maskId]: mask };
});

function context(
  operation: JobInput['operation'],
  extra: Partial<JobInput> = {},
  options: Record<string, unknown> = {},
  presence?: ExecutionContext['textPresence'],
): ExecutionContext {
  const input = jobInputSchema.parse({
    operation,
    providerId: 'studio',
    prompt: '',
    assetIds: [sourceId],
    ...extra,
    options: { ratio: '1:1', resolution: '1K', ...options },
  });
  return {
    actor: {
      userId: randomUUID(),
      authType: 'session',
      apiKeyId: null,
      workspaceId: null,
      scopes: [],
    },
    workspaceId: randomUUID(),
    input,
    readAsset: async (id) => ({ buffer: assets[id]!, mimeType: 'image/png', name: `${id}.png` }),
    textPresence: presence ?? (async (_id, _detector, compute) => compute()),
  };
}

async function size(output: ProviderOutput) {
  const meta = await sharp(output.buffer!).metadata();
  return { width: meta.width, height: meta.height, alpha: meta.hasAlpha };
}

describe('platform image tools', () => {
  const provider = createStudioProvider({ image, text });

  it('covers the eight curated tools', () => {
    expect([...STUDIO_IMAGE_TOOLS].sort()).toEqual(
      [
        'image-cutout',
        'image-erase',
        'image-extend',
        'image-translate',
        'image-upscale',
        'model-replace',
        'product-recolor',
        'scene-replace',
      ].sort(),
    );
  });

  it('cutout keeps the source size and can return a transparent background', async () => {
    const white = await provider.execute(context('image-cutout'));
    expect(white.state).toBe('complete');
    if (white.state !== 'complete') return;
    expect(await size(white.outputs[0]!)).toMatchObject({ width: 300, height: 200 });
    const transparent = await provider.execute(
      context('image-cutout', {}, { background: 'transparent' }),
    );
    if (transparent.state !== 'complete') throw new Error('expected a result');
    expect(await size(transparent.outputs[0]!)).toMatchObject({ width: 300, alpha: true });
    expect(calls.every((call) => call.url.endsWith('/images/edits'))).toBe(true);
  });

  it('erase composites the model edit back into the untouched source', async () => {
    await expect(provider.execute(context('image-erase'))).rejects.toThrow('涂画');
    const result = await provider.execute(context('image-erase', { maskAssetId: maskId }));
    if (result.state !== 'complete') throw new Error('expected a result');
    const output = result.outputs[0]!;
    expect(await size(output)).toMatchObject({ width: 300, height: 200 });
    // A pixel far from the painted square keeps the source colour.
    const { data } = await sharp(output.buffer!)
      .extract({ left: 150, top: 100, width: 1, height: 1 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect([data[0], data[1], data[2]]).toEqual([204, 51, 51]);
    // Inside the painted square the model's result is used.
    const inside = await sharp(output.buffer!)
      .extract({ left: 40, top: 40, width: 1, height: 1 })
      .raw()
      .toBuffer();
    expect([inside[0], inside[1], inside[2]]).toEqual([51, 170, 119]);
  });

  it('scene replacement needs a description or a scene reference', async () => {
    await expect(provider.execute(context('scene-replace'))).rejects.toThrow('场景');
    const result = await provider.execute(context('scene-replace', { prompt: '木质桌面，晨光' }));
    expect(result.state).toBe('complete');
    expect(String(calls.at(-1)!.body.prompt)).toContain('木质桌面，晨光');
  });

  it('extend keeps the original pixels centred on the wider canvas', async () => {
    const result = await provider.execute(context('image-extend', {}, { ratio: '16:9' }));
    if (result.state !== 'complete') throw new Error('expected a result');
    const { width, height } = await size(result.outputs[0]!);
    expect(Math.round((width! / height!) * 9)).toBe(16);
  });

  it('upscale on an OpenAI-compatible slot runs locally without a model call', async () => {
    const result = await provider.execute(context('image-upscale', {}, { scale: 2 }));
    if (result.state !== 'complete') throw new Error('expected a result');
    expect(await size(result.outputs[0]!)).toMatchObject({ width: 600, height: 400 });
    expect(calls).toHaveLength(0);
  });

  it('recolor requires a colour and names it to the model', async () => {
    await expect(provider.execute(context('product-recolor'))).rejects.toThrow('颜色');
    await provider.execute(context('product-recolor', {}, { colors: ['墨绿'] }));
    expect(String(calls.at(-1)!.body.prompt)).toContain('墨绿');
  });

  it('model replacement uses the garment and an optional model reference', async () => {
    const result = await provider.execute(context('model-replace'));
    expect(result.state).toBe('complete');
    expect(String(calls.at(-1)!.body.prompt)).toContain('professional fashion model');
  });

  it('translation returns the original free of charge when no text is found', async () => {
    hasText = false;
    const result = await provider.execute(context('image-translate', {}, { language: 'en' }));
    if (result.state !== 'complete') throw new Error('expected a result');
    expect(result.billingDisposition).toBe('no-visible-text');
    expect(calls.map((call) => call.body.model)).toEqual(['fixture-vision']);
  });

  it('"translate anyway" skips the text check and is billed normally', async () => {
    hasText = false;
    const presence = vi.fn(async () => false);
    const result = await provider.execute(
      context('image-translate', {}, { language: 'en', forceTranslation: true }, presence),
    );
    if (result.state !== 'complete') throw new Error('expected a result');
    expect(result.billingDisposition).toBeUndefined();
    expect(presence).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
    expect(String(calls[0]!.body.prompt)).toContain('English');
  });

  it('text assist answers from the platform text model', async () => {
    const result = await provider.execute(
      context('text.assist', { assetIds: [], prompt: '香氛新品主图' }),
    );
    if (result.state !== 'complete') throw new Error('expected a result');
    expect(result.outputs[0]!.text).toContain('方向一');
  });

  it('refuses clearly when the platform image model is not configured', async () => {
    await expect(createStudioProvider({ text }).execute(context('image-cutout'))).rejects.toThrow(
      '平台',
    );
  });
});
