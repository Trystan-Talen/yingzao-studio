/**
 * Calls the platform-configured OpenAI-compatible models (text chat, image generation and
 * editing). One request per call; fallback resources are tried only on a definite rejection.
 */
import sharp from 'sharp';
import { z } from 'zod';
import type { RuntimeModelConnection } from '../tasks/model-connections';
import { ProviderError, type ProviderOutput } from '../tasks/types';
import { isKnownSeedreamModel } from '../../contracts/model-connections';
import { nativeProviderJson } from './native-http';
import { nativeEndpoint } from './native-planner';
import { withModelFallback } from './native-fallback';
import { imageSize, seedreamSize } from './documented-models';
import { canonicalImage } from './image-input';

const chatResponse = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({ content: z.string().nullish() }),
      }),
    )
    .min(1),
});

export interface ChatOptions {
  maxTokens?: number;
  json?: boolean;
  timeoutMs?: number;
  beforeFallback?: () => void;
}

/** One chat completion; returns the assistant text. A truncated answer is never accepted. */
export async function chatText(
  connection: RuntimeModelConnection,
  system: string,
  user: string,
  options: ChatOptions = {},
): Promise<string> {
  if (connection.protocol !== 'openai-chat')
    throw new ProviderError('平台文本模型未配置为对话协议，请联系平台管理员。');
  const raw = await withModelFallback(
    connection,
    (resource) =>
      nativeProviderJson(nativeEndpoint(resource.baseUrl, '/chat/completions'), {
        headers: { Authorization: `Bearer ${resource.secret}` },
        body: {
          model: resource.model,
          stream: false,
          ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
          ...(options.json ? { response_format: { type: 'json_object' } } : {}),
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        },
        submission: true,
        timeoutMs: options.timeoutMs ?? 180000,
      }),
    {
      compatible: (resource) => resource.protocol === 'openai-chat',
      beforeFallback: options.beforeFallback,
    },
  );
  const parsed = chatResponse.safeParse(raw);
  const choice = parsed.success ? parsed.data.choices[0] : undefined;
  if (!choice) throw new ProviderError('文本模型返回格式无法识别，请稍后重试。', true);
  if (choice.finish_reason && choice.finish_reason !== 'stop')
    throw new ProviderError('文本模型的回答被截断，请精简需求后重试。', true, 'TEXT_TRUNCATED');
  const content = choice.message.content?.trim();
  if (!content) throw new ProviderError('文本模型没有返回内容，请稍后重试。', true);
  return content;
}

/**
 * Asks the text slot's vision model whether an image shows any readable text.
 * Returns undefined when no vision model is configured, so callers fall back to translating.
 */
export async function detectVisibleText(
  connection: RuntimeModelConnection,
  image: { buffer: Buffer; mimeType: string },
  beforeFallback?: () => void,
): Promise<boolean | undefined> {
  if (connection.protocol !== 'openai-chat' || !connection.visionModel) return undefined;
  const raw = await withModelFallback(
    connection,
    (resource) =>
      nativeProviderJson(nativeEndpoint(resource.baseUrl, '/chat/completions'), {
        headers: { Authorization: `Bearer ${resource.secret}` },
        body: {
          model: resource.visionModel,
          stream: false,
          max_tokens: 50,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You check product images for readable text. Reply with JSON {"hasText": true|false} only. Brand logos made only of shapes do not count; any letters, numbers or characters do.',
            },
            {
              role: 'user',
              content: [
                { type: 'text', text: 'Does this image contain any readable text?' },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:${image.mimeType};base64,${image.buffer.toString('base64')}`,
                  },
                },
              ],
            },
          ],
        },
        submission: true,
        timeoutMs: 60000,
      }),
    {
      compatible: (resource) => resource.protocol === 'openai-chat' && !!resource.visionModel,
      beforeFallback,
    },
  );
  const parsed = chatResponse.safeParse(raw);
  const content = parsed.success ? parsed.data.choices[0]?.message.content : undefined;
  const answer = z
    .object({ hasText: z.boolean() })
    .safeParse(content ? parseModelJson(content) : undefined);
  // An unreadable verdict never waives billing; translate as requested.
  return answer.success ? answer.data.hasText : true;
}

/** Parses one JSON object, optionally wrapped in a single ```json fence. */
export function parseModelJson(content: string): unknown {
  let body = content.trim();
  if (body.startsWith('```')) {
    const match = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(body);
    if (!match) throw new ProviderError('文本模型返回的结构化内容不完整。', true, 'TEXT_JSON');
    body = match[1]!;
  }
  try {
    const value: unknown = JSON.parse(body);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('NOT_OBJECT');
    return value;
  } catch {
    throw new ProviderError('文本模型返回的结构化内容无法解析。', true, 'TEXT_JSON');
  }
}

export async function chatJson(
  connection: RuntimeModelConnection,
  system: string,
  user: unknown,
  options: ChatOptions = {},
): Promise<unknown> {
  return parseModelJson(
    await chatText(connection, system, JSON.stringify(user), { ...options, json: true }),
  );
}

const SUPPORTED_RATIOS = ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9'];

/** The supported ratio closest to an image's own proportions (tools keep the source framing). */
export function nearestRatio(width: number, height: number, allowed = SUPPORTED_RATIOS): string {
  const target = Math.log(width / height);
  let best = allowed[0]!;
  let distance = Infinity;
  for (const ratio of allowed) {
    const [a, b] = ratio.split(':').map(Number);
    const value = Math.abs(Math.log(a! / b!) - target);
    if (value < distance) {
      distance = value;
      best = ratio;
    }
  }
  return best;
}

export function isSeedreamConnection(connection: RuntimeModelConnection): boolean {
  return connection.protocol === 'seedream-images' || isKnownSeedreamModel(connection.model);
}

/** Wire size for one image request; Seedream supports 2K–4K, OpenAI-compatible 1K–2K. */
export function studioImageSize(
  connection: RuntimeModelConnection,
  ratio: string,
  resolution: string,
): { size: string; width: number; height: number } {
  const seedream = connection.protocol === 'seedream-images';
  const tier = seedream
    ? ['2K', '3K', '4K'].includes(resolution)
      ? resolution
      : '2K'
    : ['1K', '2K'].includes(resolution)
      ? resolution
      : '1K';
  const size = seedream ? seedreamSize(ratio, tier) : imageSize(ratio, tier);
  if (!size || !/^\d+x\d+$/.test(size))
    throw new ProviderError('当前图片模型不支持所选画幅或清晰度，请重新选择。');
  const [width, height] = size.split('x').map(Number) as [number, number];
  return { size, width, height };
}

const imageResponse = z.object({
  data: z
    .array(
      z
        .object({ b64_json: z.string().min(16).optional(), url: z.string().url().optional() })
        .refine((value) => Boolean(value.b64_json) !== Boolean(value.url)),
    )
    .min(1),
});

export interface ImageRequest {
  prompt: string;
  images: Buffer[];
  ratio: string;
  resolution: string;
  beforeFallback?: () => void;
}

async function toDataUrl(buffer: Buffer): Promise<string> {
  const image = await canonicalImage({ buffer, mimeType: 'image/png' });
  if (image.buffer.length > 10 * 1024 * 1024 || image.width * image.height > 36_000_000)
    throw new ProviderError('参考图片须小于10MB且不超过3600万像素。');
  return `data:${image.mimeType};base64,${image.buffer.toString('base64')}`;
}

/**
 * Generates one image, editing from the given input images when present. Returns either the
 * decoded bytes or a provider URL that the worker downloads through its media safeguards.
 */
export async function generateStudioImage(
  connection: RuntimeModelConnection,
  request: ImageRequest,
  name: string,
): Promise<ProviderOutput> {
  if (!['openai-images', 'seedream-images'].includes(connection.protocol))
    throw new ProviderError('平台图片模型未配置，请联系平台管理员。');
  const references = await Promise.all(request.images.map(toDataUrl));
  const raw = await withModelFallback(
    connection,
    (resource) => {
      const seedream = resource.protocol === 'seedream-images';
      const { size } = studioImageSize(resource, request.ratio, request.resolution);
      const body = {
        model: resource.model,
        prompt: request.prompt,
        size,
        ...(seedream
          ? {
              sequential_image_generation: 'disabled',
              response_format: 'url',
              output_format: 'png',
              watermark: false,
              stream: false,
              ...(references.length ? { image: references } : {}),
            }
          : {
              n: 1,
              quality: 'high',
              output_format: 'png',
              ...(references.length
                ? { images: references.map((image_url) => ({ image_url })) }
                : {}),
            }),
      };
      return nativeProviderJson(
        nativeEndpoint(
          resource.baseUrl,
          !seedream && references.length ? '/images/edits' : '/images/generations',
        ),
        {
          headers: { Authorization: `Bearer ${resource.secret}` },
          body,
          submission: true,
          timeoutMs: 900000,
        },
      );
    },
    {
      compatible: (resource) => ['openai-images', 'seedream-images'].includes(resource.protocol),
      beforeFallback: request.beforeFallback,
    },
  );
  const parsed = imageResponse.safeParse(raw);
  if (!parsed.success) throw new ProviderError('图片模型没有返回有效图片，请核对本次生成。', true);
  const data = parsed.data.data[0]!;
  if (data.b64_json) {
    const buffer = Buffer.from(data.b64_json, 'base64');
    if (!buffer.length) throw new ProviderError('图片编码无法校验，请核对本次生成。', true);
    return { buffer, mimeType: 'image/png', name };
  }
  const url = new URL(data.url!);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash)
    throw new ProviderError('图片模型返回的地址无效，请核对本次生成。', true);
  return { url: url.href, mimeType: 'image/png', name };
}

/** Bytes for a model output, downloading a returned URL with the media safeguards. */
export async function outputBytes(
  output: ProviderOutput,
  download: (url: string) => Promise<Buffer>,
): Promise<Buffer> {
  if (output.buffer) return output.buffer;
  if (output.url) return download(output.url);
  throw new ProviderError('图片模型没有返回图片内容。', true);
}

/** Editable region (white) from an editor mask whose painted area is transparent. */
export async function maskWeights(mask: Buffer, width: number, height: number): Promise<Buffer> {
  const meta = await sharp(mask).metadata();
  if (!meta.hasAlpha) throw new ProviderError('遮罩必须包含涂画区域。');
  return sharp(mask)
    .extractChannel('alpha')
    .negate()
    .resize(width, height, { fit: 'fill' })
    .blur(1.2)
    .toColourspace('b-w')
    .png()
    .toBuffer();
}

/** Keeps every unpainted pixel of the source; only the painted region comes from the model. */
export async function compositeMasked(
  source: Buffer,
  edited: Buffer,
  weights: Buffer,
): Promise<Buffer> {
  const { width, height } = await sharp(source).metadata();
  if (!width || !height) throw new ProviderError('原图尺寸无法读取。');
  // Separate pipelines: sharp applies removeAlpha after joinChannel within one chain,
  // which would strip the mask and let the model output replace the whole image.
  const rgb = await sharp(edited)
    .resize(width, height, { fit: 'fill' })
    .removeAlpha()
    .png()
    .toBuffer();
  const alpha = await sharp(weights)
    .resize(width, height, { fit: 'fill' })
    .extractChannel(0)
    .png()
    .toBuffer();
  const layer = await sharp(rgb).joinChannel(alpha).png().toBuffer();
  return sharp(source)
    .composite([{ input: layer }])
    .png()
    .toBuffer();
}
