/** Deterministic local media fixtures shared by the preview and browser acceptance tests. */
import type { ProviderId } from '../../src/contracts/catalog';
import type { ProviderAdapter } from '../../src/server/tasks/types';
import { createDemoProvider } from '../../src/server/providers/demo';

export function createLoopbackFetch(
  fetchImplementation: typeof fetch = globalThis.fetch,
): typeof fetch {
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
      return Promise.reject(new Error('隔离体验禁止外网调用；请勿配置真实凭据。'));
    return fetchImplementation(input, { ...init, redirect: 'error' });
  };
}

/** In-memory metadata protocol fixtures; no request reaches an external socket. */
export type ExperienceMetadataTransform = (url: string, body: unknown) => unknown;
export function createExperienceFetch(
  fetchImplementation: typeof fetch = globalThis.fetch,
  onMetadata?: (url: string) => void,
  transform?: ExperienceMetadataTransform,
): typeof fetch {
  const loopback = createLoopbackFetch(fetchImplementation);
  const modelListUrls = new Set([
    'https://api.openai.com/v1/models',
    'https://preview.invalid/v1/models',
    'https://xingyunyinli.com/v1/models',
  ]);
  const models = [
    'gpt-image-2.5-flare',
    'gpt-image-2.5-sunburst',
    'gpt-image-2',
    'gpt-4.1-mini',
    'doubao-seedream-5.0-lite',
    'doubao-seedance-2.0',
  ];
  const falEndpoints = new Set([
    'wan/v2.6/text-to-video',
    'wan/v2.6/image-to-video',
    'fal-ai/kling-video/o1/image-to-video',
    'fal-ai/kling-video/o1/reference-to-video',
    'fal-ai/kling-video/o3/4k/reference-to-video',
    'fal-ai/kling-video/v2.6/standard/motion-control',
    'fal-ai/kling-video/v2.6/pro/motion-control',
    'fal-ai/kling-video/o1/video-to-video/edit',
    'fal-ai/qwen-image-layered',
    'fal-ai/ltx-2.3-22b/extend-video',
    'fal-ai/video-upscaler',
    'fal-ai/heygen/v2/translate/precision',
    'bria/video/erase/prompt',
    'fal-ai/birefnet',
    'fal-ai/bria/eraser',
    'fal-ai/image-apps-v2/virtual-try-on',
    'fal-ai/aura-sr',
  ]);
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    if (signal?.aborted) return Promise.reject(signal.reason);
    const response = (body: unknown) => {
      onMetadata?.(url.href);
      return Promise.resolve(
        Response.json(transform ? transform(url.href, body) : body, {
          headers: { 'x-experience-fixture': 'local-metadata-simulation' },
        }),
      );
    };
    if (method === 'GET' && modelListUrls.has(url.href))
      return response({ data: models.map((id) => ({ id })) });
    if (method === 'GET' && url.href === 'https://xingyunyinli.com/api/pricing')
      return response({ success: true, data: models.map((model_name) => ({ model_name })) });
    const endpoint = url.searchParams.get('endpoint_id');
    if (
      method === 'GET' &&
      url.origin === 'https://api.fal.ai' &&
      url.pathname === '/v1/models' &&
      url.searchParams.size === 2 &&
      url.searchParams.get('expand') === 'openapi-3.0' &&
      endpoint &&
      falEndpoints.has(endpoint)
    ) {
      // A small explicit schema exercises real intersection logic for Wan. Other
      // endpoints intentionally expose only membership, preserving limited status.
      const openapi = endpoint.startsWith('wan/v2.6/')
        ? {
            paths: {
              '/submit': {
                post: {
                  requestBody: {
                    content: {
                      'application/json': { schema: { $ref: '#/components/schemas/Input' } },
                    },
                  },
                },
              },
            },
            components: {
              schemas: {
                Input: {
                  type: 'object',
                  properties: {
                    aspect_ratio: { type: 'string', enum: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
                    resolution: { type: 'string', enum: ['720p', '1080p'] },
                    duration: { type: 'string', enum: ['5', '10', '15'] },
                  },
                },
              },
            },
          }
        : undefined;
      return response({
        models: [{ endpoint_id: endpoint, metadata: { status: 'active' }, openapi }],
      });
    }
    return loopback(input, init);
  };
}

export async function createExperienceProviders({
  folder,
  delayMs = 2400,
}: {
  folder: string;
  delayMs?: number;
}) {
  const demo = await createDemoProvider({ folder, delayMs });
  const overrides: Partial<Record<ProviderId, ProviderAdapter>> = {};
  for (const id of ['native', 'studio'] as const) overrides[id] = { ...demo, id };
  return overrides;
}
