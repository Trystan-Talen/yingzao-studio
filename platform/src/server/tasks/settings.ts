import { PROVIDERS, TOOLS, type ProviderId } from '../../contracts/catalog';
import type { CapabilitiesDto, OperationCapability, JobInput } from '../../contracts/jobs';
import type { AppConfig } from '../config';
import type { DatabaseContext } from '../db/connection';
import type { Actor } from '../../contracts/core';
import { AppError } from '../errors';
import { hasFfmpeg, hasFfprobe } from '../providers/local';
import { ProviderError } from './types';
import { createModelCapabilityService } from './model-capabilities';
import { createModelConnectionsService, type RuntimeModelConnection } from './model-connections';
import { nativeImageModel, nativeVideoModel, validateNativeInput } from '../providers/native';
import { frozenCreativeContext, frozenNativeImageEdit } from './creative-briefs';
/** Stand-in model identities shown in demo mode; generation uses the demo provider. */
const DEMO_CONNECTIONS = {
  text: { model: 'demo-text', protocol: 'openai-chat', visionModel: 'demo-vision' },
  image: { model: 'demo-image', protocol: 'openai-images', visionModel: '' },
  video: { model: 'demo-video', protocol: 'seedance-native', visionModel: '' },
} as const;
/** Runtime stand-ins for input validation in demo mode; never used for network calls. */
export function demoRuntimeConnection(kind: 'text' | 'image' | 'video'): RuntimeModelConnection {
  return {
    id: kind,
    kind,
    baseUrl: 'https://demo.invalid/v1',
    secret: 'demo',
    revision: 'demo',
    ...DEMO_CONNECTIONS[kind],
  };
}
export function createSettingsService(db: DatabaseContext, config: AppConfig) {
  const connections = createModelConnectionsService(db, config);
  const ffmpeg = hasFfmpeg();
  const ffprobe = hasFfprobe();
  /** Former per-vendor keys are retired; platform models use the operator configuration. */
  function secret(_wid: string, _id: ProviderId): string | undefined {
    return undefined;
  }
  function capabilities(wid: string): CapabilitiesDto {
    // Capability discovery uses metadata, never decrypts unrelated planner credentials.
    const configuredConnection = (kind: 'text' | 'image' | 'video') => {
      const connection = connections.get(wid, kind);
      if (connection.configured && connection.enabled) return connection;
      // Demo mode renders labelled local samples; no model credentials are involved.
      return config.demoMode ? { ...connection, ...DEMO_CONNECTIONS[kind] } : undefined;
    };
    const image = configuredConnection('image');
    const video = configuredConnection('video');
    const text = configuredConnection('text');
    const providers = PROVIDERS.map((p) => ({
      ...p,
      name: p.name,
      configured: p.id === 'local' || ((p.id === 'native' || p.id === 'studio') && Boolean(image)),
    }));
    const operations: OperationCapability[] = [];
    const add = (
      id: string,
      providerId: ProviderId,
      models: OperationCapability['models'],
      price = 8,
      unit: OperationCapability['unit'] = 'image',
      reason: string | null = null,
    ) => {
      const connected = providers.find((p) => p.id === providerId)!.configured;
      operations.push({
        id,
        providerId,
        name:
          TOOLS.find((t) => t.id === id)?.name ||
          {
            'image.generate': '图片创作',
            'media.import': '分享链接导入视频',
            'video.generate': '视频创作',
            'text.assist': 'AI 帮写',
            'image.ocr': '文字识别',
            'image.text-edit': '图片改字',
            'image.layers': '图片分层',
            'video.edit': '视频编辑',
            'video.extend': '视频延长',
            'video.upscale': '视频超清',
            'video.translate': '视频口播翻译',
            'video.erase-subtitles': '视频去字幕',
            'local.resize': '调整尺寸',
            'local.convert': '格式转换',
            'local.stitch': '长图拼接',
            'local.video-trim': '视频裁剪',
          }[id] ||
          id,
        available: connected && !reason,
        reason: reason || (!connected ? '请在设置中连接服务' : null),
        models,
        priceCredits: price,
        unit,
        liveVerified: providerId === 'local',
      });
    };
    add(
      'image.generate',
      'native',
      image ? [nativeImageModel(image.model, image.protocol)] : [],
      8,
      'image',
      image ? null : '平台图片模型暂未开放，请联系平台管理员',
    );
    add(
      'video.generate',
      'native',
      video ? [nativeVideoModel(video.model)] : [],
      5,
      'second',
      !ffmpeg || !ffprobe
        ? '服务器缺少 FFmpeg 与 ffprobe，暂时无法生成视频'
        : image && video
          ? null
          : '平台视频模型暂未开放，请联系平台管理员',
    );
    for (const operation of operations) {
      if (operation.providerId === 'native') {
        operation.planningAvailable = Boolean(text);
        operation.planningReason = text ? null : '思考模式需要文本服务；可关闭思考模式直接生成。';
        operation.maxCount = 1;
        operation.replicaReason = !operation.available
          ? operation.reason
          : !text?.visionModel
            ? '请在文本服务中配置视觉分析模型后使用爆款复刻'
            : operation.id === 'video.generate' && (!ffmpeg || !ffprobe)
              ? '视频参考分析需要本机媒体处理工具'
              : null;
        operation.replicaAvailable = operation.available && !operation.replicaReason;
        if (operation.id === 'video.generate') operation.fixedCredits = 8;
      }
    }
    // Platform model: AI writing, detail-page planning/screens and the image tools.
    const studioImageReason = image ? null : '平台图片模型暂未开放，请联系平台管理员';
    const studioImageModel = image ? [nativeImageModel(image.model, image.protocol)] : [];
    add(
      'text.assist',
      'studio',
      text
        ? [{ id: text.model, name: '平台文本模型', ratios: [], resolutions: [], durations: [] }]
        : [],
      2,
      'request',
      text ? null : '平台文本模型暂未开放，请联系平台管理员',
    );
    add('image.generate', 'studio', studioImageModel, 8, 'image', studioImageReason);
    const toolPrices: Record<string, number> = {
      'image-cutout': 4,
      'image-erase': 6,
      'scene-replace': 8,
      'image-extend': 8,
      'image-upscale': 4,
      'product-recolor': 6,
      'image-translate': 8,
      'model-replace': 8,
    };
    for (const tool of TOOLS)
      add(
        tool.id,
        'studio',
        // Tools keep each source's own framing and pick the size per request.
        [
          {
            id: image?.model ?? 'platform',
            name: '平台图片模型',
            ratios: [],
            resolutions: [],
            durations: [],
          },
        ],
        toolPrices[tool.id] ?? 8,
        'image',
        studioImageReason,
      );
    for (const id of ['local.resize', 'local.convert', 'local.stitch'])
      add(
        id,
        'local',
        [{ id: 'sharp', name: '本机处理', ratios: [], resolutions: [], durations: [] }],
        0,
        'request',
      );
    add(
      'local.video-trim',
      'local',
      [{ id: 'ffmpeg', name: 'FFmpeg', ratios: [], resolutions: [], durations: [] }],
      0,
      'request',
      ffmpeg ? null : '本机未检测到 FFmpeg',
    );
    return { providers, operations };
  }
  function validateCapability(
    wid: string,
    input: JobInput,
    actor?: Actor,
    trustedSnapshot = false,
  ): OperationCapability {
    // Only an owned immutable preparation can opt out of external model requirements.
    // Client-supplied imageEdit is not evidence that this is a local operation.
    if (
      actor &&
      (input.creativeBriefId || trustedSnapshot) &&
      input.providerId === 'native' &&
      input.operation === 'image.generate'
    ) {
      // This flag is supplied only by service code after resolving an owned preparation,
      // a persisted execution snapshot, or an owned quote. It is never parsed from JSON.
      const edit = input.creativeBriefId
        ? frozenNativeImageEdit(db, actor, wid, input)
        : input.imageEdit;
      if (edit?.mask.mode === 'asset') {
        try {
          // The original can come from the confirmed library materials, before the
          // execution snapshot expands those IDs. Do not consult the current library.
          const references = input.creativeBriefId
            ? (frozenCreativeContext(db, actor, wid, input)
                ?.materials.filter(
                  (material) =>
                    material.kind === 'image' &&
                    (material.role === 'input' || material.role === 'reference'),
                )
                .map((material) => material.id) ?? [])
            : [];
          validateNativeInput(
            {
              ...input,
              referenceAssetIds: [...new Set([...input.referenceAssetIds, ...references])],
              imageEdit: edit,
            },
            {},
          );
        } catch (error) {
          if (error instanceof ProviderError)
            throw new AppError(400, 'MODEL_INPUT_INVALID', error.message);
          throw error;
        }
        return {
          id: 'image.generate',
          name: '背景区域本机合成',
          providerId: 'native',
          available: true,
          reason: null,
          models: [],
          priceCredits: 0,
          unit: 'request',
          liveVerified: false,
        };
      }
    }
    const c = capabilities(wid).operations.find(
      (v) => v.id === input.operation && v.providerId === input.providerId,
    );
    if (!c || !c.available)
      throw new AppError(503, 'CAPABILITY_UNAVAILABLE', c?.reason || '此服务不支持所选操作');
    try {
      if (input.providerId === 'native') {
        if (input.planningMode !== 'direct' && !c.planningAvailable)
          throw new AppError(503, 'CREATIVE_PLANNER_UNAVAILABLE', c.planningReason!);
        const runtime = (kind: 'image' | 'video') =>
          connections.runtime(wid, kind) ??
          (config.demoMode ? demoRuntimeConnection(kind) : undefined);
        validateNativeInput(input, {
          image: runtime('image'),
          video: input.operation === 'video.generate' ? runtime('video') : undefined,
        });
        if (
          input.nativeRevision &&
          input.nativeRevision !== connections.revision(wid, input.operation, input.planningMode)
        )
          throw new AppError(
            409,
            'MODEL_CONNECTION_CHANGED',
            '模型配置已改变，请重新规划并获取报价。',
          );
      }
    } catch (error) {
      if (error instanceof ProviderError)
        throw new AppError(400, 'MODEL_INPUT_INVALID', error.message);
      throw error;
    }
    if (input.options.model && !c.models.some((m) => m.id === input.options.model))
      throw new AppError(400, 'MODEL_UNSUPPORTED', '所选模型不支持此操作');
    const model = c.models.find((m) => m.id === input.options.model) || c.models[0];
    if (model?.ratios.length && !model.ratios.includes(input.options.ratio))
      throw new AppError(400, 'RATIO_UNSUPPORTED', '所选模型不支持此画面比例');
    if (
      model?.resolutions.length &&
      !model.resolutions.some((v) => v.toLowerCase() === input.options.resolution.toLowerCase())
    )
      throw new AppError(400, 'RESOLUTION_UNSUPPORTED', '所选模型不支持此清晰度');
    if (model?.durations.length && !model.durations.includes(input.options.duration))
      throw new AppError(400, 'DURATION_UNSUPPORTED', '所选模型不支持此时长');
    modelCapabilities.validate(wid, input);
    return c;
  }
  const modelCapabilities = createModelCapabilityService(config, {
    secret,
    capabilities,
    configurationRevision: (wid, provider, operation) =>
      provider === 'native' ? connections.revision(wid, operation, 'direct') : '',
  });
  /** The configured model slot, or its labelled stand-in on a demo installation. */
  function effectiveRuntime(wid: string, kind: 'text' | 'image' | 'video') {
    return (
      connections.runtime(wid, kind) ?? (config.demoMode ? demoRuntimeConnection(kind) : undefined)
    );
  }
  return {
    secret,
    capabilities,
    effectiveRuntime,
    validateCapability,
    modelCapabilities,
    connections,
    ffmpeg,
  };
}
export type SettingsService = ReturnType<typeof createSettingsService>;
