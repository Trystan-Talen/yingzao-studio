/**
 * Demo-mode generation: deterministic local samples, clearly labelled as not model output.
 * Used only when DEMO_MODE=true (refused in production) so the whole creation flow
 * — quote, queue, results, canvas and export — can be experienced without model keys.
 */
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { originalInspirations } from '../../contracts/inspirations';
import { designPlanSchema, formatDesignPlan } from '../../contracts/design-plan';
import { detailPagePlanSchema, formatDetailPagePlan } from '../../contracts/detail-page';
import type { ExecutionContext, ProviderAdapter, ProviderResult } from '../tasks/types';
import { expectedNativeVideoSize } from './native-video-spec';

export async function createDemoProvider({
  folder,
  delayMs = 2400,
}: {
  folder: string;
  delayMs?: number;
}): Promise<ProviderAdapter> {
  await mkdir(folder, { recursive: true });
  const samples = new Map<string, Buffer>();
  for (const sample of originalInspirations)
    samples.set(sample.id, await readFile(resolve('public/gallery', `${sample.id}.webp`)));
  const delay = (milliseconds: number) => new Promise((done) => setTimeout(done, milliseconds));
  function sampleFor(prompt: string) {
    if (/香水|香氛|琥珀/.test(prompt)) return 'image-01-pear-veil-perfume';
    if (/音箱|音响/.test(prompt)) return 'image-14-blue-studio-speaker';
    if (/耳机|数码|科技/.test(prompt)) return 'image-13-midnight-earbuds';
    if (/鞋|跑/.test(prompt)) return 'image-02-ember-runner';
    if (/户外|徒步|冰湖/.test(prompt)) return 'image-07-glacial-morning';
    if (/咖啡/.test(prompt)) return 'image-05-first-espresso';
    if (/茶|饮/.test(prompt)) return 'image-03-amber-tea';
    if (/灯|家居/.test(prompt)) return 'image-15-yellow-lamp-home';
    if (/外套|服饰|穿搭/.test(prompt)) return 'image-04-red-coat-after-rain';
    if (/精华|护肤/.test(prompt)) return 'image-16-violet-serum';
    return 'image-01-pear-veil-perfume';
  }
  async function renderImage(context: ExecutionContext) {
    const { input } = context;
    const [rw, rh] = input.options.ratio.split(':').map(Number);
    const width = 960;
    const height = Math.round(width * ((rh || 1) / (rw || 1)));
    let source = samples.get(sampleFor(input.prompt))!;
    const referenceId = input.referenceAssetIds[0] ?? input.assetIds[0];
    if (referenceId) {
      const reference = await context.readAsset(referenceId);
      if (reference.mimeType.startsWith('image/')) source = reference.buffer;
    }
    const screenIndex = input.options.detailPagePlan?.screens.findIndex(
      (screen) => screen.id === input.options.detailPageScreenId,
    );
    const label = `演示样例 · 非模型生成${screenIndex !== undefined && screenIndex >= 0 ? ` · 第 ${screenIndex + 1} 屏` : ''}`;
    const mark = Buffer.from(
      `<svg width="${width}" height="${height}"><rect x="20" y="20" width="410" height="48" rx="24" fill="#1b302d" fill-opacity=".88"/><text x="42" y="51" font-family="Arial, sans-serif" font-size="20" fill="white">${label}</text></svg>`,
    );
    return sharp(source)
      .resize(width, height, { fit: 'cover' })
      .composite([{ input: mark }])
      .png()
      .toBuffer();
  }
  const videos = new Map<string, Buffer>();
  async function renderVideo(context: ExecutionContext) {
    const key = JSON.stringify({
      // Resolution and model change the delivered pixels, so they must not share a clip.
      model: context.input.options.model,
      ratio: context.input.options.ratio,
      resolution: context.input.options.resolution,
      duration: context.input.options.duration,
      sample: sampleFor(context.input.prompt),
      references: context.input.referenceAssetIds,
      assets: context.input.assetIds,
    });
    const cached = videos.get(key);
    if (cached) return cached;
    const fileId = randomUUID();
    const picture = join(folder, `${fileId}-video-source.png`);
    const output = join(folder, `${fileId}-video.mp4`);
    const [rw, rh] = context.input.options.ratio.split(':').map(Number);
    // Demo clips must land on the same verified pixels as a real delivery, otherwise the
    // artifact check rejects the sample and a local run cannot prove the real chain.
    const verified = expectedNativeVideoSize(context.input);
    const width = verified?.[0] ?? 720;
    const height = verified?.[1] ?? (rw && rh ? Math.round((720 * (rh / rw)) / 2) * 2 : 720);
    await writeFile(picture, await renderImage(context));
    await new Promise<void>((done, reject) => {
      const child = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-loop',
          '1',
          '-i',
          picture,
          '-t',
          String(context.input.options.duration),
          '-vf',
          `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},format=yuv420p`,
          '-r',
          '24',
          '-c:v',
          'libx264',
          '-movflags',
          '+faststart',
          output,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
      let error = '';
      child.stderr.on('data', (chunk: Buffer) => (error += chunk.toString()));
      child.once('error', reject);
      child.once('exit', (code) =>
        code === 0 ? done() : reject(new Error(`本机模拟视频生成失败：${error}`)),
      );
    });
    const video = await readFile(output);
    videos.set(key, video);
    return video;
  }
  const failedPrompts = new Set<string>();
  async function simulate(context: ExecutionContext): Promise<ProviderResult> {
    const { input } = context;
    await delay(input.operation === 'text.assist' ? Math.round(delayMs * 0.75) : delayMs);
    if (/模拟首次失败/.test(input.prompt) && !failedPrompts.has(input.prompt)) {
      failedPrompts.add(input.prompt);
      return { state: 'failed', message: '本机模拟首次失败：请重新估价并确认重试。' };
    }
    if (/模拟持续失败/.test(input.prompt))
      return { state: 'failed', message: '本机模拟持续失败：用于检查失败提示与记录保留。' };
    if (input.operation === 'text.assist') {
      if (input.options.assistantMode === 'design-plan') {
        const plan = designPlanSchema.parse({
          analysis: '本机固定模拟，供方案展示与采用流程验收，不是模型分析结果。',
          objective: input.prompt.slice(0, 1800),
          style: '简洁自然的商品摄影',
          palette: ['浅绿', '暖白', '墨绿'],
          composition: '突出商品，保留标题与正文的留白空间',
          copy: ['让细节，表达质感'],
          scene: '自然晨光中的商品静物',
          technical: { ratio: input.options.ratio, resolution: '2K', language: '简体中文' },
          directions: ['自然晨光', '质感特写', '日常场景'].map((title) => ({
            title,
            prompt: `为商品创作${title}画面，保持主体一致，使用浅绿背景与简洁构图。`,
          })),
        });
        return {
          state: 'complete',
          outputs: [
            {
              mimeType: 'text/plain',
              name: '本机模拟设计方案.txt',
              text: formatDesignPlan(plan),
              resultData: { type: 'design-plan', version: 1, plan },
            },
          ],
        };
      }
      if (input.options.assistantMode === 'detail-page') {
        const names = ['商品首屏', '核心卖点', '质感细节', '使用场景', '商品信息', '品牌收尾'];
        const plan = detailPagePlanSchema.parse({
          productName: '植物精华 · 模拟方案',
          productFacts: ['本机体验示例，不代表真实商品功效。', input.prompt.slice(0, 480)],
          audience: '正在测试商品详情页创作流程的用户',
          visualStyle: '自然光、低饱和浅绿背景与干净留白',
          palette: ['浅绿', '暖白', '深墨绿'],
          consistencyNotes: '参考图中的瓶型、瓶盖和标签保持一致。此方案为本机固定模拟。',
          unknowns: ['容量、功效与使用方法需由商品资料确认。'],
          screens: Array.from({ length: input.options.detailPageScreenCount ?? 6 }, (_, index) => ({
            id: `screen_${index + 1}`,
            title: names[index] ?? `延展画面 ${index + 1}`,
            purpose: `呈现${names[index] ?? '商品细节'}，供逐屏编辑和确认流程体验。`,
            copy: [index === 0 ? '把清晨，装进一滴精华' : '让细节，表达质感'],
            prompt: '使用同一植物精华参考商品，自然柔光与浅绿背景，保留上方文案空间。',
            ratio: input.options.ratio,
          })),
        });
        return {
          state: 'complete',
          outputs: [
            {
              mimeType: 'text/plain',
              name: '本机模拟方案.txt',
              text: formatDetailPagePlan(plan),
              resultData: { type: 'detail-page-plan', version: 1, plan },
            },
          ],
        };
      }
      return {
        state: 'complete',
        outputs: [
          {
            mimeType: 'text/plain',
            name: '本机模拟文案.txt',
            text: `本机模拟建议：${input.prompt}\n以商品为主体，明确光线、背景、构图与使用场景，保留适当排版留白。`,
          },
        ],
      };
    }
    if (input.operation.startsWith('video'))
      return {
        state: 'complete',
        outputs: [
          { buffer: await renderVideo(context), mimeType: 'video/mp4', name: '本机模拟视频.mp4' },
        ],
      };
    return {
      state: 'complete',
      outputs: [
        {
          buffer: await renderImage(context),
          mimeType: 'image/png',
          name: '本机模拟作品.png',
          simulated: true,
        },
      ],
    };
  }
  return { id: 'demo', execute: simulate };
}
