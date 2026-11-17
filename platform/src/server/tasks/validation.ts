import { isKnownSeedreamModel } from '../../contracts/model-connections';
import { createHash } from 'node:crypto';
import type { Actor } from '../../contracts/core';
import { jobInputSchema, type JobInput } from '../../contracts/jobs';
import { TOOLS } from '../../contracts/catalog';
import type { CoreServices } from '../core';
import { AppError } from '../errors';
import type { SettingsService } from './settings';
import { parseSocialVideoLink } from '../../contracts/social-import';
import { validateCreativeKnowledgeInput } from './creative-knowledge';
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}
export const inputHash = (value: unknown) =>
  createHash('sha256').update(canonical(value)).digest('hex');
export function checkScope(actor: Actor, scope: string) {
  if (actor.authType === 'apiKey' && !actor.scopes.includes(scope))
    throw new AppError(403, 'API_SCOPE_REQUIRED', `此 API 密钥缺少 ${scope} 权限`);
}
export function validateInput(
  core: CoreServices,
  settings: SettingsService,
  actor: Actor,
  wid: string,
  raw: unknown,
  trustedSnapshot = false,
): JobInput {
  core.requireAccess(actor, wid, 'write');
  checkScope(actor, 'jobs:write');
  const i = jobInputSchema.parse(raw);
  const o = i.options;
  validateCreativeKnowledgeInput(actor, i);
  if (i.replica) {
    const intent = i.replica;
    if (
      i.providerId !== 'native' ||
      !['image.generate', 'video.generate'].includes(i.operation) ||
      i.assetIds.length !== 1 ||
      i.assetIds[0] !== intent.subjectAssetId ||
      i.referenceAssetIds.length !== 1 ||
      i.referenceAssetIds[0] !== intent.referenceAssetId ||
      i.includeProductImages ||
      i.characterId ||
      i.maskAssetId ||
      i.backgroundAssetId ||
      i.backgroundAudioAssetId ||
      i.documentId ||
      i.targetLayerId ||
      o.designs?.length ||
      o.count !== 1
    )
      throw new AppError(
        400,
        'REPLICA_INPUT_INVALID',
        '复刻需要一份参考作品与一张自己的主体图，请使用独立素材槽位。',
      );
    const subject = core.assets.get(actor, wid, intent.subjectAssetId);
    const reference = core.assets.get(actor, wid, intent.referenceAssetId);
    const kind = i.operation === 'video.generate' ? 'video' : 'image';
    if (subject.kind !== 'image' || reference.kind !== kind)
      throw new AppError(
        400,
        'REPLICA_REFERENCE_INVALID',
        '自己的主体须为图片；参考作品类型须与当前创作入口相同。',
      );
    if (
      [subject, ...(kind === 'image' ? [reference] : [])].some(
        (asset) =>
          !['image/png', 'image/jpeg', 'image/webp'].includes(asset.mimeType) ||
          asset.byteSize > 10 * 1024 * 1024 ||
          !asset.width ||
          !asset.height ||
          asset.width * asset.height > 36_000_000,
      )
    )
      throw new AppError(
        400,
        'REPLICA_IMAGE_LIMIT',
        '复刻图片须为PNG/JPEG/WebP（图片格式），不超过10MiB（兆字节）和3600万像素。',
      );
    if (
      kind === 'image' &&
      (intent.trimStart !== 0 ||
        intent.trimDuration !== undefined ||
        intent.aspects.some((v) => v === 'camera' || v === 'pacing'))
    )
      throw new AppError(
        400,
        'REPLICA_ASPECT_INVALID',
        '图片复刻仅支持构图、布光和配色，不接受视频选段或运镜设置。',
      );
    if (
      trustedSnapshot &&
      (!i.nativeReplica || JSON.stringify(i.nativeReplica.intent) !== JSON.stringify(intent))
    )
      throw new AppError(409, 'REPLICA_PLAN_REQUIRED', '复刻缺少匹配的已确认参考分析。');
  }
  if (i.operation === 'media.import') {
    checkScope(actor, 'assets:write');
    if (!o.referenceAuthorized || !o.externalCostAccepted)
      throw new AppError(400, 'IMPORT_CONSENT_REQUIRED', '请确认素材使用权与外部解析费用。');
    if (
      o.count !== 1 ||
      i.assetIds.length ||
      i.referenceAssetIds.length ||
      i.maskAssetId ||
      i.backgroundAssetId ||
      i.brandId ||
      i.characterId ||
      i.documentId ||
      i.prompt.trim() ||
      i.referenceText ||
      i.conversationContext ||
      i.options.designs?.length
    )
      throw new AppError(
        400,
        'IMPORT_INPUT_INVALID',
        '链接导入每次处理一个公开视频，不接受生成、画布或附加参考参数。',
      );
    try {
      parseSocialVideoLink(i.linkUrl ?? '');
    } catch (error) {
      throw new AppError(
        400,
        'SHARE_LINK_INVALID',
        error instanceof Error ? error.message : '分享链接无效。',
      );
    }
  } else if (i.linkUrl) {
    throw new AppError(400, 'SHARE_LINK_UNSUPPORTED', '请先导入分享链接，再选择保存的视频素材。');
  }
  settings.validateCapability(wid, i, actor, trustedSnapshot);
  if (i.projectId) core.projects.get(actor, wid, i.projectId);
  if (i.documentId) {
    const doc = core.documents.get(actor, wid, i.documentId);
    if (i.projectId && doc.projectId !== i.projectId)
      throw new AppError(400, 'DOCUMENT_MISMATCH', '画布不属于当前项目');
    if (i.baseRevision === undefined)
      throw new AppError(400, 'REVISION_REQUIRED', '画布操作需要当前版本号');
  }
  const assets = [
    ...i.assetIds,
    ...i.referenceAssetIds,
    ...(i.options.designs?.flatMap((design) => design.assetIds) || []),
    ...(i.maskAssetId ? [i.maskAssetId] : []),
    ...(i.backgroundAssetId ? [i.backgroundAssetId] : []),
  ].map((id) => core.assets.get(actor, wid, id));
  if (i.brandId && !i.creativeBriefId) {
    const brand = core.brands.get(actor, wid, i.brandId);
    for (const id of brand.referenceAssetIds) core.assets.get(actor, wid, id);
  }
  if (i.backgroundAudioAssetId && !settings.ffmpeg)
    throw new AppError(
      503,
      'AUDIO_PROCESSOR_UNAVAILABLE',
      '背景音乐预检需要本机FFmpeg/ffprobe，请先配置媒体处理工具',
    );
  const tool = TOOLS.find((t) => t.id === i.operation);
  if (i.backgroundAssetId && i.operation !== 'model-replace')
    throw new AppError(400, 'BACKGROUND_UNSUPPORTED', '只有模特替换支持独立背景参考');
  if (['image-erase', 'model-replace'].includes(i.operation)) {
    if (i.assetIds.length !== 1 || o.count !== 1)
      throw new AppError(400, 'INPUT_COUNT', '此工具每次使用一张原图并产生一个结果');
    for (const asset of assets.filter((asset) => asset.id !== i.maskAssetId)) {
      const width = asset.width || 0,
        height = asset.height || 0;
      if (
        asset.kind !== 'image' ||
        !['image/png', 'image/jpeg', 'image/webp'].includes(asset.mimeType) ||
        !width ||
        !height ||
        width > 8192 ||
        height > 8192 ||
        asset.byteSize > 10 * 1024 * 1024 ||
        Math.max(width / height, height / width) > 5
      )
        throw new AppError(
          400,
          'IMAGE_LIMIT',
          '图片须为PNG/JPEG/WebP、最多10MiB，宽高不超过8192且长短边比不超过5',
        );
    }
    if (i.operation === 'image-erase') {
      if (!i.maskAssetId) throw new AppError(400, 'MASK_REQUIRED', '请先涂画并保存需要消除的区域');
      if (i.referenceAssetIds.length || i.brandId || i.characterId)
        throw new AppError(
          400,
          'REFERENCE_UNSUPPORTED',
          '消除仅移除蒙版内物体，不接受替换或品牌参考',
        );
      const source = core.assets.get(actor, wid, i.assetIds[0]!);
      const mask = core.assets.get(actor, wid, i.maskAssetId);
      if (
        mask.kind !== 'image' ||
        mask.mimeType !== 'image/png' ||
        mask.width !== source.width ||
        mask.height !== source.height
      )
        throw new AppError(400, 'MASK_SIZE', '消除蒙版须为与原图显示尺寸一致的PNG');
    } else {
      if (
        i.referenceAssetIds.length > 1 ||
        (i.providerId !== 'studio' && i.referenceAssetIds.length !== 1)
      )
        throw new AppError(400, 'PERSON_REQUIRED', '模特换装最多选择一张目标模特图');
      if (i.maskAssetId || i.brandId || i.characterId)
        throw new AppError(
          400,
          'REFERENCE_UNSUPPORTED',
          '请使用独立服装、目标模特与背景槽位，不接受额外参考或蒙版',
        );
    }
  }
  if (i.options.designs?.length && i.operation !== 'image.generate')
    throw new AppError(400, 'DESIGNS_UNSUPPORTED', '分模块设计只适用于图片创作');
  if (i.options.designs?.length)
    for (const part of splitItems(i))
      settings.validateCapability(wid, part, actor, trustedSnapshot);
  if (tool && (i.assetIds.length < tool.minInputs || i.assetIds.length > tool.maxInputs))
    throw new AppError(
      400,
      'INPUT_COUNT',
      `${tool.name}需要 ${tool.minInputs}–${tool.maxInputs} 份输入素材`,
    );
  if (i.operation.startsWith('local.') && !i.assetIds.length)
    throw new AppError(400, 'INPUT_REQUIRED', '请先选择输入素材');
  if (['image.ocr', 'image.text-edit', 'image.layers'].includes(i.operation) && !i.assetIds.length)
    throw new AppError(400, 'INPUT_REQUIRED', '请先选择输入图片');
  if (i.operation === 'local.stitch' && i.assetIds.length < 2)
    throw new AppError(400, 'INPUT_COUNT', '长图拼接至少需要两张图片');
  if (['image.generate', 'video.generate', 'text.assist'].includes(i.operation) && !i.prompt.trim())
    throw new AppError(400, 'PROMPT_REQUIRED', '请填写创作需求');
  if (i.providerId === 'studio' && i.operation === 'image.generate') {
    // Seedream edits accept at most four images; OpenAI-compatible edits accept sixteen.
    const limit = isKnownSeedreamModel(o.model ?? '') ? 4 : 16;
    if (i.assetIds.length + i.referenceAssetIds.length > limit)
      throw new AppError(400, 'INPUT_COUNT', `当前图片模型最多接受${limit}张参考图`);
  }
  if (i.operation === 'image-upscale') {
    for (const id of i.assetIds) {
      const source = core.assets.get(actor, wid, id);
      const width = source.width || 0;
      const height = source.height || 0;
      if (!width || !height || width * height * o.scale ** 2 > 64_000_000)
        throw new AppError(
          400,
          'OUTPUT_PIXEL_LIMIT',
          `放大后的图片不能超过6400万像素；当前原图${width}×${height}、${o.scale}倍，请降低倍数或先缩小原图。`,
        );
    }
  }
  if (
    ['product-replace', 'scene-replace'].includes(i.operation) &&
    !i.referenceAssetIds.length &&
    !i.prompt.trim()
  )
    throw new AppError(400, 'REPLACEMENT_REQUIRED', '请选择替换参考图或填写替换描述');
  if (i.operation === 'image-inpaint' && !i.maskAssetId)
    throw new AppError(400, 'MASK_REQUIRED', '请先绘制重绘遮罩');
  if (i.operation === 'image-translate' && !o.languages?.length)
    throw new AppError(400, 'LANGUAGE_REQUIRED', '请选择目标语言');
  if (i.operation === 'product-recolor' && !o.colors?.length)
    throw new AppError(400, 'COLOR_REQUIRED', '请添加目标颜色');
  if (i.operation === 'product-tagging' && !o.price?.trim())
    throw new AppError(400, 'PRICE_REQUIRED', '请填写商品价格');
  if (i.operation === 'local.resize' && !o.width && !o.height)
    throw new AppError(400, 'SIZE_REQUIRED', '请输入目标宽度或高度');
  if (i.operation === 'local.video-trim') {
    const video = assets[0];
    if (video?.kind !== 'video') throw new AppError(400, 'VIDEO_REQUIRED', '请选择视频素材');
    const end = o.trimEnd || o.duration;
    if (end <= o.trimStart || end * 1000 > (video.durationMs || 0) + 100)
      throw new AppError(400, 'TRIM_RANGE', '裁剪时间必须在视频时长范围内');
  }
  if (
    !i.operation.startsWith('video.') &&
    i.operation !== 'video-replica' &&
    i.operation !== 'local.video-trim' &&
    i.operation !== 'text.assist' &&
    assets.some(
      (a) =>
        a.kind !== 'image' &&
        // Documents are fact sources for platform creation; only images reach the image model.
        !(
          ['studio', 'native'].includes(i.providerId) &&
          i.operation === 'image.generate' &&
          a.kind === 'document'
        ),
    )
  )
    throw new AppError(400, 'IMAGE_REQUIRED', '这个工具只支持图片素材');
  if (i.operation === 'text.assist' && assets.some((a) => !['image', 'document'].includes(a.kind)))
    throw new AppError(400, 'REFERENCE_TYPE', 'AI帮写支持图片与已提取文字的文档');
  if (['image.generate', 'text.assist'].includes(i.operation))
    for (const asset of assets.filter((a) => a.kind === 'document')) {
      if (!['studio', 'native'].includes(i.providerId))
        throw new AppError(400, 'DOCUMENT_UNSUPPORTED', '当前仅平台文本创作与帮写支持文档事实引用');
      if (asset.extractionStatus !== 'ready')
        throw new AppError(
          409,
          'DOCUMENT_NOT_READY',
          '参考文档尚未完成文字提取，请在素材详情检查状态',
        );
    }
  if (!splitItems(i).length || splitItems(i).length > 20)
    throw new AppError(
      400,
      'TOO_MANY_OUTPUTS',
      `单次最多20个结果，当前组合为${splitItems(i).length}项；商品替换按原图×商品参考图组合，请分批提交。`,
    );
  return i;
}
export function splitItems(input: JobInput): JobInput[] {
  if (input.operation === 'product-replace' && input.referenceAssetIds.length) {
    return [...new Set(input.assetIds)].flatMap((source) =>
      [...new Set(input.referenceAssetIds)].map((reference) => ({
        ...input,
        assetIds: [source],
        referenceAssetIds: [reference],
        options: { ...input.options, count: 1 },
      })),
    );
  }
  if (input.operation === 'image.generate' && input.options.designs?.length) {
    const { designs, ...options } = input.options;
    return designs.flatMap((design, index) =>
      Array.from({ length: input.options.count }, () => ({
        ...input,
        prompt: `${input.prompt}\n本张物料：${design.name}。${design.prompt}`,
        assetIds: design.assetIds.length ? design.assetIds : input.assetIds,
        options: {
          ...options,
          kind: design.kind,
          ratio: design.ratio,
          count: 1,
          ...(input.options.detailPagePlan
            ? { detailPageScreenId: input.options.detailPagePlan.screens[index]?.id }
            : {}),
        },
      })),
    );
  }
  const single = [
    'media.import',
    'image.generate',
    'video.generate',
    'image-replica',
    'video-replica',
    'video.motion-replica',
    'image-fusion',
    'local.stitch',
    'text.assist',
    'image-inpaint',
  ];
  let items: JobInput[];
  if (single.includes(input.operation))
    items = Array.from(
      {
        length:
          input.operation.endsWith('.generate') || input.operation === 'image-replica'
            ? input.options.count
            : 1,
      },
      () => ({ ...input, options: { ...input.options, count: 1 } }),
    );
  else
    items = input.assetIds.map((id) => ({
      ...input,
      assetIds: [id],
      options: { ...input.options, count: 1 },
    }));
  if (input.operation === 'image-translate')
    items = items.flatMap((i) =>
      (i.options.languages || []).map((language) => ({
        ...i,
        options: { ...i.options, language, languages: [language] },
      })),
    );
  if (input.operation === 'product-recolor')
    items = items.flatMap((i) =>
      (i.options.colors || []).map((color) => ({
        ...i,
        options: { ...i.options, colors: [color] },
      })),
    );
  return items;
}
