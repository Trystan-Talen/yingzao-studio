import { channelForActor, type BillingChannel } from '../../contracts/billing-channel';
import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import type { Actor } from '../../contracts/core';
import {
  jobInputSchema,
  type JobDto,
  type QuoteDto,
  type JobInput,
  type JobStatus,
  type CreditDto,
  type PendingApplyDto,
} from '../../contracts/jobs';
import type { SceneLayer, LayerBase } from '../../contracts/scene';
import { jobResultDataSchema } from '../../contracts/job-result';
import { validateDetailPageInput } from './detail-pages';
import {
  approvedCreativePrompt,
  frozenCreativeContext,
  frozenNativePlan,
  frozenNativeImageEdit,
  frozenNativeReplica,
} from './creative-briefs';
import { creativeQuality } from './creative-quality';
import type { DatabaseContext } from '../db/connection';
import type { CoreServices } from '../core';
import type { AppConfig } from '../config';
import { AppError } from '../errors';
import { extractAssetMentions } from '../../contracts/mentions';
import sharp from 'sharp';
import { canonicalImage } from '../providers/image-input';
import { createCreditService } from './credits';
import { createSettingsService } from './settings';
import { validateInput, splitItems, inputHash, checkScope } from './validation';
import { assertCreativeKnowledgeFresh } from './creative-knowledge';
import { now, type JobRow, type ItemRow, type QuoteRow } from './types';
import { currentJobStage, recoverablePhase } from './progress';
import { hasNativeProcessingCheckpoint } from './native-artifacts';
import { backgroundReviewForItem } from './background-review';
import { textToVideoAlternative } from './native-capture';

/** Fixed SQL predicates over jobs.operation (no user input) for the image/video tabs. */
const VIDEO_OPERATION_SQL = "(operation LIKE 'video.%' OR operation='local.video-trim')";
const IMAGE_OPERATION_SQL =
  "(operation NOT LIKE 'video.%' AND operation NOT IN ('local.video-trim','text.assist','media.import','image.ocr'))";
const PRICING = 'local-budget-v2-exact-processing';
export function createTaskServices(db: DatabaseContext, core: CoreServices, config: AppConfig) {
  const sql = db.sqlite,
    credits = createCreditService(db),
    settings = createSettingsService(db, config);
  const transaction = <T>(fn: () => T): T => sql.transaction(fn).immediate();
  function getRow(actor: Actor, wid: string, id: string) {
    core.requireAccess(actor, wid, 'read');
    checkScope(actor, 'jobs:read');
    const r = sql.prepare('SELECT * FROM jobs WHERE id=? AND workspace_id=?').get(id, wid) as
      JobRow | undefined;
    if (!r) throw new AppError(404, 'JOB_NOT_FOUND', '任务不存在');
    return r;
  }
  function itemAssetIds(item: ItemRow): string[] {
    const rows = sql
      .prepare('SELECT asset_id FROM job_item_assets WHERE item_id=? ORDER BY output_index')
      .all(item.id) as { asset_id: string }[];
    return rows.length ? rows.map((r) => r.asset_id) : item.asset_id ? [item.asset_id] : [];
  }
  function liveRetry(item: ItemRow): { job_id: string } | undefined {
    return sql
      .prepare(
        "SELECT job_id FROM job_items WHERE retry_root_item_id=? AND id<>? AND status IN('queued','running','reconciliation_required','succeeded') ORDER BY created_at DESC LIMIT 1",
      )
      .get(item.retry_root_item_id || item.id, item.id) as { job_id: string } | undefined;
  }
  function recoverableItemPhase(item: ItemRow) {
    const phase = recoverablePhase(item);
    if (phase && phase !== 'processing') return phase;
    try {
      const input = jobInputSchema.parse(JSON.parse(item.input_json));
      return hasNativeProcessingCheckpoint(db, item, input) ? ('processing' as const) : null;
    } catch {
      return null;
    }
  }
  function dto(actor: Actor, row: JobRow): JobDto {
    const items = sql
      .prepare('SELECT * FROM job_items WHERE job_id=? ORDER BY item_index')
      .all(row.id) as ItemRow[];
    const input = jobInputSchema.parse(JSON.parse(row.input_json));
    const outputAssets = [...new Set(items.flatMap(itemAssetIds))].flatMap((id) => {
      try {
        return [core.assets.get(actor, row.workspace_id, id)];
      } catch (error) {
        if (error instanceof AppError && error.statusCode === 404) return [];
        throw error;
      }
    });
    return {
      backgroundReview: items.flatMap((item) => {
        const review = backgroundReviewForItem(db, actor, row.workspace_id, item);
        return review ? [review] : [];
      }),
      creativeReview: creativeQuality(db, row.workspace_id, input, outputAssets),
      id: row.id,
      workspaceId: row.workspace_id,
      billingChannel: row.billing_channel,
      createdBy: row.user_id,
      projectId: row.project_id,
      operation: row.operation,
      providerId: row.provider_id,
      prompt: row.prompt,
      status: row.status,
      stage: currentJobStage(items, row.stage),
      requestedCredits: row.requested_credits,
      settledCredits: row.settled_credits,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      errorMessage: items.find((item) => item.error_message)?.error_message || null,
      isArchived: !!sql
        .prepare('SELECT 1 FROM job_history_archives WHERE user_id=? AND job_id=?')
        .get(actor.userId, row.id),
      downloadedAt:
        (
          sql
            .prepare('SELECT downloaded_at FROM job_downloads WHERE user_id=? AND job_id=?')
            .get(actor.userId, row.id) as { downloaded_at: string } | undefined
        )?.downloaded_at ?? null,
      input,
      items: items.map((i) => {
        const input = jobInputSchema.parse(JSON.parse(i.input_json));
        const retry = liveRetry(i);
        return {
          id: i.id,
          index: i.item_index,
          status: i.status,
          assetId: i.asset_id,
          assetIds: itemAssetIds(i),
          outputKind: i.output_kind,
          remoteId: i.remote_id,
          errorMessage: i.error_message,
          resultText: i.result_text,
          resultData: i.result_data_json
            ? jobResultDataSchema.parse(JSON.parse(i.result_data_json))
            : null,
          detailPageScreenId: input.options.detailPageScreenId,
          sourceAssetIds: input.assetIds,
          referenceAssetIds: input.referenceAssetIds,
          backgroundAssetId: input.backgroundAssetId,
          backgroundAudioAssetId: input.backgroundAudioAssetId,
          retrySourceItemId: i.retry_source_item_id,
          retryRootItemId: i.retry_root_item_id,
          retryable: ['failed', 'cancelled'].includes(i.status) && !retry,
          retryJobId: retry?.job_id ?? null,
          phase: i.phase === 'uncertain' ? recoverableItemPhase(i) || i.phase : i.phase,
          recoveryAttempts: i.recovery_failures,
          nextRetryAt:
            i.status === 'running' && i.recovery_failures > 0 && !i.lease_owner
              ? i.next_attempt_at
              : null,
          canResume: i.status === 'reconciliation_required' && !!recoverableItemPhase(i) && !retry,
          // Stopped before any video was submitted, with a plan that can run as text-to-video.
          ...(i.status === 'failed' &&
          !i.remote_id &&
          !retry &&
          textToVideoAlternative(input) &&
          !sql.prepare('SELECT 1 FROM native_generation_frames WHERE item_id=?').get(i.id)
            ? { textToVideoRetry: true }
            : {}),
        };
      }),
      outputAssets,
    };
  }
  function event(wid: string, jobId: string, type: string, payload: unknown) {
    sql
      .prepare(
        'INSERT INTO job_events(workspace_id,job_id,type,payload,created_at) VALUES(?,?,?,?,?)',
      )
      .run(wid, jobId, type, JSON.stringify(payload), now());
  }
  function validate(actor: Actor, wid: string, raw: unknown, trustedSnapshot = false) {
    const i = validateInput(core, settings, actor, wid, raw, trustedSnapshot);
    approvedCreativePrompt(db, actor, wid, i);
    validateDetailPageInput(
      i,
      i.options.detailPagePlan
        ? i.referenceAssetIds.map((id) => core.assets.get(actor, wid, id))
        : [],
    );
    if (i.characterId) {
      const character = core.identity.assertCanReference(actor, wid, i.characterId);
      if (i.characterRevision && i.characterRevision !== character.referenceRevision)
        throw new AppError(409, 'CHARACTER_REFERENCE_CHANGED', '人物素材版本已变更，请重新选择');
      if (
        character.referenceAssetIds.some((aid) => core.assets.get(actor, wid, aid).kind !== 'image')
      )
        throw new AppError(
          400,
          'CHARACTER_VIDEO_REFERENCE_UNSUPPORTED',
          '人物视频参考尚不能用于当前创作；资料和草稿已保留，请选择仅含图片的人物参考。',
        );
    }
    if (
      ['design-plan', 'detail-page'].includes(i.options.assistantMode) &&
      (i.operation !== 'text.assist' || i.providerId !== 'studio')
    )
      throw new AppError(400, 'PLAN_UNSUPPORTED', '设计方案与详情页策划使用平台文本模型');
    if (
      i.providerId === 'studio' &&
      i.prompt.length + (i.referenceText?.length || 0) + (i.conversationContext?.length || 0) >
        30000
    )
      throw new AppError(
        400,
        'CONTEXT_TOO_LONG',
        '当前需求与文档、会话上下文过长，请精简内容或新建项目',
      );
    const mentionAssets = new Set([
      ...i.assetIds,
      ...i.referenceAssetIds,
      ...(i.options.designs?.flatMap((d) => d.assetIds) || []),
      ...(i.backgroundAssetId ? [i.backgroundAssetId] : []),
      ...(i.backgroundAudioAssetId ? [i.backgroundAudioAssetId] : []),
      ...(i.creativeBriefId
        ? (frozenCreativeContext(db, actor, wid, i)?.materials.map((material) => material.id) ?? [])
        : i.brandId
          ? core.brands.get(actor, wid, i.brandId).referenceAssetIds
          : []),
    ]);
    for (const mention of extractAssetMentions(
      [i.prompt, ...(i.options.designs?.map((d) => d.prompt) || [])].join('\n'),
    )) {
      if (!mentionAssets.has(mention.assetId))
        throw new AppError(
          400,
          'MENTION_NOT_ATTACHED',
          '被 @ 引用的素材已移除，请重新选择素材或移除对应引用',
        );
      core.assets.get(actor, wid, mention.assetId);
    }
    if (
      i.providerId === 'flyelep' &&
      (i.assetIds.length || i.referenceAssetIds.length || i.maskAssetId || i.brandId)
    ) {
      const origin = new URL(config.publicOrigin);
      if (
        origin.protocol !== 'https:' ||
        ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
      )
        throw new AppError(
          409,
          'PUBLIC_MEDIA_REQUIRED',
          'Flyelep 需要可从云端访问的素材地址；本机使用请先连接 OpenAI 或 fal 服务。',
        );
    }
    return i;
  }
  function snapshot(actor: Actor, wid: string, input: JobInput): JobInput[] {
    const frozen = structuredClone(input);
    const creativePrompt = approvedCreativePrompt(db, actor, wid, input);
    if (creativePrompt) frozen.prompt = creativePrompt;
    // Native execution uses only server-stored, confirmed planning output.
    if (input.providerId === 'native') {
      frozen.nativePlan = frozenNativePlan(db, actor, wid, input);
      frozen.imageEdit = frozenNativeImageEdit(db, actor, wid, input);
      frozen.nativeReplica = frozenNativeReplica(db, actor, wid, input);
    } else {
      delete frozen.nativePlan;
      delete frozen.imageEdit;
      delete frozen.nativeReplica;
    }
    const creativeContext = frozenCreativeContext(db, actor, wid, input);
    if ((input.productId || input.useMemory || input.includeProductImages) && !creativeContext)
      throw new AppError(
        409,
        'KNOWLEDGE_PLAN_REQUIRED',
        '关联产品或个人记忆后，请先整理并确认创作方案。',
      );
    if (creativeContext) {
      frozen.referenceAssetIds = [
        ...new Set([
          ...frozen.referenceAssetIds,
          ...creativeContext.materials
            .filter((m) => m.role === 'reference' && m.kind === 'image')
            .map((m) => m.id),
        ]),
      ];
      // All raw prose remains in the auditable request. Only the resolved plan executes,
      // so rejected or corrected claims cannot reappear via a secondary prompt field.
      delete frozen.referenceText;
      delete frozen.brandId;
      delete frozen.productId;
      delete frozen.useMemory;
      delete frozen.includeProductImages;
      delete frozen.characterId;
      delete frozen.characterRevision;
      // These fields were already presented to the planner as explicit user sources.
      // Re-appending stale values after an answer corrected them bypasses the frozen plan.
      delete frozen.options.sellingPoints;
      delete frozen.options.price;
      delete frozen.options.colors;
      delete frozen.options.textReplacements;
    }
    // The item is an immutable compiled snapshot. Retrying it must not re-plan or recompile.
    delete frozen.productId;
    delete frozen.useMemory;
    delete frozen.includeProductImages;
    delete frozen.creativeBriefId;
    delete frozen.conversationContext;
    if (
      input.projectId &&
      !creativePrompt &&
      !input.options.detailPagePlan &&
      input.providerId === 'studio' &&
      ['image.generate', 'text.assist'].includes(input.operation)
    ) {
      const messages = sql
        .prepare(
          "SELECT role,content FROM messages WHERE project_id=? AND workspace_id=? AND role IN('user','assistant') ORDER BY created_at DESC,rowid DESC LIMIT 8",
        )
        .all(input.projectId, wid) as { role: string; content: string }[];
      const context: string[] = [];
      let length = 0;
      for (const msg of messages) {
        const part = `${msg.role === 'user' ? '用户' : '创作助手'}：${msg.content.slice(0, 1500)}`;
        if (length + part.length + 2 > 6000) break;
        context.unshift(part);
        length += part.length + 2;
      }
      if (context.length) frozen.conversationContext = context.join('\n\n');
    }
    if (input.characterId && !creativePrompt) {
      const character = core.identity.assertCanReference(actor, wid, input.characterId);
      frozen.characterRevision = character.referenceRevision;
      frozen.referenceAssetIds = [
        ...new Set([...frozen.referenceAssetIds, ...character.referenceAssetIds]),
      ];
    }
    if (
      (input.providerId === 'studio' &&
        ['image.generate', 'text.assist'].includes(input.operation)) ||
      (input.providerId === 'native' &&
        ['image.generate', 'video.generate'].includes(input.operation))
    ) {
      // Documents are planner evidence; the media model only ever receives images.
      const ids = [
        ...new Set([
          ...input.assetIds,
          ...input.referenceAssetIds,
          ...(input.options.designs?.flatMap((d) => d.assetIds) || []),
        ]),
      ];
      const documents = ids.filter((id) => core.assets.get(actor, wid, id).kind === 'document');
      if (documents.length) {
        const labelDocuments = (text: string) =>
          extractAssetMentions(text).reduce(
            (result, mention) =>
              documents.includes(mention.assetId)
                ? result.replaceAll(
                    mention.token,
                    `【参考文档：${core.assets.get(actor, wid, mention.assetId).name}】`,
                  )
                : result,
            text,
          );
        frozen.prompt = labelDocuments(frozen.prompt);
        if (frozen.options.designs)
          frozen.options.designs = frozen.options.designs.map((d) => ({
            ...d,
            prompt: labelDocuments(d.prompt),
          }));
        if (!creativePrompt) {
          const context = documents
            .map((id) => {
              const asset = core.assets.get(actor, wid, id),
                content = core.assets.text(actor, wid, id);
              if (!content.extractedText || content.extractionStatus !== 'ready')
                throw new AppError(409, 'DOCUMENT_NOT_READY', '文档文字尚未就绪');
              return `文档「${asset.name}」：\n${content.extractedText}`;
            })
            .join('\n\n');
          if (context.length > 20000)
            throw new AppError(
              400,
              'DOCUMENT_TOO_LONG',
              '本次引用文档超过20000字符，请上传精简内容后重试',
            );
          frozen.referenceText = context;
        }
        const imageOnly = (id: string) => !documents.includes(id);
        frozen.assetIds = frozen.assetIds.filter(imageOnly);
        frozen.referenceAssetIds = frozen.referenceAssetIds.filter(imageOnly);
        if (frozen.options.designs)
          frozen.options.designs = frozen.options.designs.map((d) => ({
            ...d,
            assetIds: d.assetIds.filter(imageOnly),
          }));
      }
    }
    if (input.brandId && !creativePrompt) {
      const brand = core.brands.get(actor, wid, input.brandId);
      frozen.referenceAssetIds = [
        ...new Set([...frozen.referenceAssetIds, ...brand.referenceAssetIds]),
      ];
      frozen.prompt += `\n品牌风格：${brand.description}。配色：${brand.colors.join(',')}。字体：${brand.fonts.join(',')}`;
      delete frozen.brandId;
    }
    if (
      frozen.providerId === 'studio' &&
      frozen.operation !== 'product-replace' &&
      frozen.assetIds.length + frozen.referenceAssetIds.length > 16
    )
      throw new AppError(400, 'INPUT_COUNT', '品牌与参考图片合计不能超过16张');
    // Brand references and generated style instructions must satisfy the same provider limits.
    validate(actor, wid, frozen, true);
    return splitItems(frozen).map((part) => {
      for (const mention of extractAssetMentions(part.prompt)) {
        if (
          !part.assetIds.includes(mention.assetId) &&
          !part.referenceAssetIds.includes(mention.assetId) &&
          mention.assetId !== part.backgroundAudioAssetId &&
          mention.assetId !== part.backgroundAssetId
        )
          part.referenceAssetIds.push(mention.assetId);
        const references = [...new Set([...part.assetIds, ...part.referenceAssetIds])];
        const asset = core.assets.get(actor, wid, mention.assetId);
        part.prompt = part.prompt.replaceAll(
          mention.token,
          mention.assetId === part.backgroundAudioAssetId
            ? `【背景音乐：${asset.name}】`
            : mention.assetId === part.backgroundAssetId
              ? `【背景参考：${asset.name}】`
              : `【参考素材：${asset.name}；输入序号 ${references.indexOf(mention.assetId) + 1}】`,
        );
      }
      validate(actor, wid, part, true);
      return part;
    });
  }
  function billableUnits(actor: Actor, wid: string, item: JobInput, unit: string): number {
    if (unit !== 'second') return 1;
    if (
      [
        'video-replica',
        'video.edit',
        'video.upscale',
        'video.translate',
        'video.erase-subtitles',
      ].includes(item.operation)
    ) {
      const asset = core.assets.get(actor, wid, item.assetIds[0]!);
      if (asset.kind !== 'video' || !asset.durationMs)
        throw new AppError(400, 'VIDEO_DURATION_REQUIRED', '源视频缺少有效时长，无法计算积分');
      return Math.ceil(asset.durationMs / 1000);
    }
    return item.options.duration;
  }
  function writeQuote(
    actor: Actor,
    wid: string,
    input: JobInput,
    items: JobInput[],
    retryJobId: string | null = null,
    retryItemIds: string[] | null = null,
  ): QuoteDto {
    if (input.providerId === 'native') {
      const nativeRevision = settings.connections.revision(
        wid,
        input.operation,
        input.planningMode,
      );
      items = items.map((item) => ({
        ...item,
        nativeRevision: item.nativeRevision || nativeRevision,
      }));
    }
    const cap = settings.validateCapability(wid, input, actor);
    for (const item of items) {
      // Validate the exact execution snapshot, including provider prompt budgets and reference
      // limits, before writing a payable quote. The short original request is insufficient.
      if (input.creativeBriefId) validate(actor, wid, item, true);
      else if (input.capabilityRevision) settings.validateCapability(wid, item, actor, true);
    }
    const units = items.reduce(
      (total, item) => total + billableUnits(actor, wid, item, cap.unit),
      0,
    );
    const freeText =
      channelForActor(actor) === 'web' &&
      input.operation === 'text.assist' &&
      core.entitlements.get(actor, wid).freeTextAssist.remaining >= units;
    const fixedCredits = cap.fixedCredits ?? 0;
    if (!Number.isSafeInteger(fixedCredits) || fixedCredits < 0)
      throw new AppError(500, 'PRICING_INVALID', '当前固定积分配置无效。');
    const fixedChargeItems = items.filter((item, index) => {
      if (item.providerId !== 'native' || item.operation !== 'video.generate') return true;
      // These items are server-frozen plans (or persisted retry snapshots), never client plans.
      // An approved original reference does not incur an image-generation submission.
      if (item.nativePlan?.firstFrame?.mode === 'reference') return false;
      // Text-to-video submits no image request at all.
      if (item.nativePlan?.firstFrame?.mode === 'none') return false;
      if (!retryItemIds?.[index]) return true;
      const source = sql
        .prepare(
          'SELECT id,retry_root_item_id FROM job_items WHERE id=? AND workspace_id=? AND job_id=?',
        )
        .get(retryItemIds[index], wid, retryJobId) as
        { id: string; retry_root_item_id: string | null } | undefined;
      if (!source) return true;
      const root = source.retry_root_item_id || source.id;
      // Only server-owned, input-bound frames from this retry lineage waive the first-frame charge.
      const frame = sql
        .prepare(
          `SELECT f.asset_id FROM native_generation_frames f
        JOIN job_items j ON j.id=f.item_id
        JOIN assets a ON a.id=f.asset_id AND a.workspace_id=j.workspace_id AND a.kind='image'
        JOIN asset_variants v ON v.asset_id=a.id AND v.variant='original'
        WHERE j.workspace_id=? AND f.input_fingerprint=? AND (j.id=? OR j.id=? OR j.retry_root_item_id=?) LIMIT 1`,
        )
        .get(wid, inputHash({ ...item, capabilityRevision: undefined }), source.id, root, root);
      return !frame;
    }).length;
    // Only server-frozen plans (including persisted retries) can waive generation cost.
    // An uploaded mask or exact photo pan performs no image/video model submission.
    const chargedUnits = items.reduce((total, item, index) => {
      const retrySource =
        retryItemIds?.[index] && retryJobId
          ? (sql
              .prepare('SELECT * FROM job_items WHERE id=? AND workspace_id=? AND job_id=?')
              .get(retryItemIds[index], wid, retryJobId) as ItemRow | undefined)
          : undefined;
      const localOnly =
        item.providerId === 'native' &&
        ((item.operation === 'video.generate' &&
          item.nativePlan?.motionRenderer === 'exact-pan-v1') ||
          (item.operation === 'image.generate' &&
            (item.imageEdit?.mask.mode === 'asset' ||
              (item.imageEdit &&
                retrySource &&
                hasNativeProcessingCheckpoint(db, retrySource, item)))));
      return total + (localOnly ? 0 : billableUnits(actor, wid, item, cap.unit));
    }, 0);
    const maxCredits = freeText
      ? 0
      : chargedUnits * cap.priceCredits + fixedCredits * fixedChargeItems;
    const capabilityProof = settings.modelCapabilities.validate(wid, input);
    const time = now(),
      id = randomUUID(),
      expiresAt = new Date(
        Math.min(
          Date.now() + 10 * 60 * 1000,
          capabilityProof ? Date.parse(capabilityProof.expiresAt) : Infinity,
        ),
      ).toISOString();
    const hash = inputHash(input);
    sql
      .prepare(
        'INSERT INTO quotes(id,workspace_id,user_id,input_hash,input_json,pricing_version,max_credits,units,expires_at,created_at,items_json,retry_job_id,retry_item_ids_json,billing_channel) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      )
      .run(
        id,
        wid,
        actor.userId,
        hash,
        JSON.stringify(input),
        PRICING,
        maxCredits,
        units,
        expiresAt,
        time,
        JSON.stringify(items),
        retryJobId,
        retryItemIds ? JSON.stringify(retryItemIds) : null,
        channelForActor(actor),
      );
    const creativeReview = creativeQuality(db, wid, input, []);
    return {
      ...(creativeReview
        ? {
            creativeSummary: {
              summary: creativeReview.summary,
              assumptions: creativeReview.assumptions,
            },
          }
        : {}),
      id,
      inputHash: hash,
      pricingVersion: PRICING,
      billingChannel: channelForActor(actor),
      maxCredits,
      expiresAt,
      providerId: input.providerId,
      operation: input.operation,
      units,
      items: items.map((part, index) => ({
        index,
        assetIds: part.assetIds,
        referenceAssetIds: part.referenceAssetIds,
        backgroundAssetId: part.backgroundAssetId,
        backgroundAudioAssetId: part.backgroundAudioAssetId,
        ...(part.operation === 'product-recolor' ? { color: part.options.colors?.[0] } : {}),
        ...(part.operation === 'image-translate' ? { language: part.options.language } : {}),
      })),
    };
  }
  function quote(actor: Actor, wid: string, raw: unknown): QuoteDto {
    const input = validate(actor, wid, raw);
    const context = frozenCreativeContext(db, actor, wid, input);
    if (context) assertCreativeKnowledgeFresh(context);
    return writeQuote(actor, wid, input, snapshot(actor, wid, input));
  }
  function retryQuote(
    actor: Actor,
    wid: string,
    id: string,
    capabilityRevision?: string,
    alternative?: 'text-to-video',
  ): QuoteDto {
    const job = getRow(actor, wid, id);
    if (job.billing_channel !== channelForActor(actor))
      throw new AppError(409, 'BILLING_CHANNEL_CONFLICT', '重试必须使用原任务的计费渠道');
    // jobs.input_json preserves the original request, including ignored client fields.
    // Only job_items.input_json contains the server-compiled execution snapshot.
    const input = validate(actor, wid, {
      ...JSON.parse(job.input_json),
      ...(capabilityRevision ? { capabilityRevision } : {}),
    });
    const rows = sql
      .prepare(
        "SELECT * FROM job_items WHERE job_id=? AND status IN('failed','cancelled') ORDER BY item_index",
      )
      .all(id) as ItemRow[];
    const retryable = rows.filter((row) => !liveRetry(row));
    if (!retryable.length)
      throw new AppError(
        409,
        'NO_RETRYABLE_ITEMS',
        '没有可重试项；已在重试中、已成功重试或待核对的条目不能重复提交',
      );
    const context = frozenCreativeContext(db, actor, wid, input);
    if (context) assertCreativeKnowledgeFresh(context);
    const items = retryable.map((r) =>
      jobInputSchema.parse({
        ...JSON.parse(r.input_json),
        ...(capabilityRevision ? { capabilityRevision } : {}),
      }),
    );
    const quote = writeQuote(
      actor,
      wid,
      input,
      alternative === 'text-to-video'
        ? items.map((item) => {
            const converted = textToVideoAlternative(item);
            if (!converted)
              throw new AppError(
                409,
                'TEXT_TO_VIDEO_UNAVAILABLE',
                '这个任务使用了参考图、复刻或受控运镜，不能改为直接文生视频。',
              );
            return converted;
          })
        : items,
      id,
      retryable.map((r) => r.id),
    );
    return capabilityRevision ? { ...quote, input } : quote;
  }
  function resumeResult(actor: Actor, wid: string, id: string): JobDto {
    const job = getRow(actor, wid, id);
    core.requireAccess(actor, wid, 'write');
    checkScope(actor, 'jobs:write');
    if (job.billing_channel !== channelForActor(actor))
      throw new AppError(409, 'BILLING_CHANNEL_CONFLICT', '恢复结果必须使用原任务的计费渠道');
    return transaction(() => {
      const items = sql.prepare('SELECT * FROM job_items WHERE job_id=?').all(id) as ItemRow[];
      let resumed = false;
      for (const item of items) {
        const phase = recoverableItemPhase(item);
        if (item.status !== 'reconciliation_required' || !phase || liveRetry(item)) continue;
        sql
          .prepare(
            "UPDATE job_items SET status='running',phase=?,recovery_failures=0,error_message=NULL,lease_owner=NULL,lease_until=NULL,next_attempt_at=?,updated_at=? WHERE id=? AND status='reconciliation_required'",
          )
          .run(phase, now(), now(), item.id);
        resumed = true;
      }
      // Duplicate recovery clicks neither create a job nor reset an active attempt's allowance.
      // Terminal failed/cancelled siblings remain unchanged in a partially recovered batch.
      const recoveryInProgress = (item: ItemRow) =>
        item.status === 'running' &&
        ['polling', 'downloading', 'processing'].includes(item.phase) &&
        !!recoverableItemPhase(item);
      if (
        !resumed &&
        !(
          items.some((item) => item.status === 'succeeded' || recoveryInProgress(item)) &&
          items.every(
            (item) =>
              ['succeeded', 'failed', 'cancelled'].includes(item.status) ||
              recoveryInProgress(item),
          )
        )
      )
        throw new AppError(
          409,
          'NO_RECOVERABLE_RESULT',
          '没有可安全恢复的结果或远程任务编号，请先核对服务商记录',
        );
      if (resumed) refresh(id);
      return dto(actor, getRow(actor, wid, id));
    });
  }
  function submit(
    actor: Actor,
    wid: string,
    inputRaw: unknown,
    quoteId: string,
    requestId: string,
  ): JobDto {
    core.requireAccess(actor, wid, 'write');
    checkScope(actor, 'jobs:write');
    const input = jobInputSchema.parse(inputRaw),
      hash = inputHash(input);
    return transaction(() => {
      const previous = sql
        .prepare('SELECT * FROM jobs WHERE workspace_id=? AND user_id=? AND request_id=?')
        .get(wid, actor.userId, requestId) as JobRow | undefined;
      if (previous) {
        let savedHash = previous.input_hash;
        if (savedHash !== hash) {
          try {
            savedHash = inputHash(jobInputSchema.parse(JSON.parse(previous.input_json)));
          } catch {
            /* Corrupt historical input remains an explicit identity conflict. */
          }
        }
        if (savedHash !== hash || previous.billing_channel !== channelForActor(actor))
          throw new AppError(409, 'IDEMPOTENCY_CONFLICT', '同一请求标识不能用于不同参数');
        return dto(actor, previous);
      }
      const q = sql
        .prepare('SELECT * FROM quotes WHERE id=? AND workspace_id=? AND user_id=?')
        .get(quoteId, wid, actor.userId) as QuoteRow | undefined;
      if (
        !q ||
        q.billing_channel !== channelForActor(actor) ||
        q.used_job_id ||
        q.expires_at < now() ||
        q.input_hash !== hash ||
        q.pricing_version !== PRICING
      )
        throw new AppError(409, 'QUOTE_EXPIRED', '参数已变更或报价已过期，请重新确认');
      // The base input remains an original client request, including on retries.
      // Only the quote's server-compiled parts may use snapshot validation below.
      validate(actor, wid, input);
      if (actor.apiKeyId) {
        const key = sql
          .prepare('SELECT credit_limit FROM api_keys WHERE id=?')
          .get(actor.apiKeyId) as { credit_limit: number | null } | undefined;
        const used = sql
          .prepare(
            "SELECT COALESCE(SUM(i.credits),0) AS total FROM job_items i JOIN jobs j ON j.id=i.job_id WHERE j.api_key_id=? AND i.status IN ('queued','running','reconciliation_required','succeeded')",
          )
          .get(actor.apiKeyId) as { total: number };
        if (
          key?.credit_limit !== null &&
          key?.credit_limit !== undefined &&
          used.total + q.max_credits > key.credit_limit
        )
          throw new AppError(409, 'API_BUDGET_EXCEEDED', '本次任务超出密钥积分上限');
      }
      const id = randomUUID(),
        date = now(),
        parts: JobInput[] = q.items_json ? JSON.parse(q.items_json) : snapshot(actor, wid, input);
      let retrySources: ItemRow[] = [];
      if (q.retry_job_id) {
        if (!q.retry_item_ids_json)
          throw new AppError(409, 'QUOTE_EXPIRED', '旧版重试报价需要重新获取');
        const ids = JSON.parse(q.retry_item_ids_json) as string[];
        if (ids.length !== parts.length)
          throw new AppError(409, 'QUOTE_EXPIRED', '重试报价的来源记录不完整，请重新获取');
        retrySources = ids.map((sourceId, index) => {
          const source = sql
            .prepare('SELECT * FROM job_items WHERE id=? AND job_id=? AND workspace_id=?')
            .get(sourceId, q.retry_job_id, wid) as ItemRow | undefined;
          if (
            !source ||
            source.billing_channel !== q.billing_channel ||
            !['failed', 'cancelled'].includes(source.status) ||
            liveRetry(source) ||
            // Capability proofs expire and are refreshed for a retry. Compare the actual
            // frozen generation inputs, while writeQuote/submit validate the new proof.
            inputHash({
              ...jobInputSchema.parse(JSON.parse(source.input_json)),
              capabilityRevision: undefined,
            }) !== inputHash({ ...parts[index], capabilityRevision: undefined })
          )
            throw new AppError(
              409,
              'RETRY_ALREADY_SUBMITTED',
              '来源条目已被重试或状态改变，请刷新任务',
            );
          return source;
        });
      }
      for (const part of parts) validate(actor, wid, part, true);
      sql
        .prepare(
          'INSERT INTO jobs(id,workspace_id,user_id,project_id,api_key_id,operation,provider_id,prompt,input_json,input_hash,request_id,pricing_version,status,stage,requested_credits,created_at,updated_at,billing_channel) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        )
        .run(
          id,
          wid,
          actor.userId,
          input.projectId || null,
          actor.apiKeyId,
          input.operation,
          input.providerId,
          input.prompt,
          JSON.stringify(input),
          hash,
          requestId,
          PRICING,
          'queued',
          '等待处理',
          q.max_credits,
          date,
          date,
          q.billing_channel,
        );
      sql.prepare('UPDATE quotes SET used_job_id=? WHERE id=?').run(id, q.id);
      const unit = settings.validateCapability(wid, input, actor).unit;
      const partUnits = parts.map((part) => billableUnits(actor, wid, part, unit));
      if (partUnits.reduce((sum, value) => sum + value, 0) !== q.units)
        throw new AppError(409, 'QUOTE_EXPIRED', '素材计费参数发生变化，请重新获取报价');
      const freeItemIds: string[] = [];
      for (const [index, part] of parts.entries()) {
        const itemId = randomUUID(),
          amount = (q.max_credits / q.units) * partUnits[index]!;
        sql
          .prepare(
            'INSERT INTO job_items(id,job_id,workspace_id,user_id,item_index,input_json,status,credits,next_attempt_at,created_at,updated_at,retry_source_item_id,retry_root_item_id,billing_channel) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          )
          .run(
            itemId,
            id,
            wid,
            actor.userId,
            index,
            JSON.stringify(part),
            'queued',
            amount,
            date,
            date,
            date,
            retrySources[index]?.id ?? null,
            retrySources[index]
              ? retrySources[index]!.retry_root_item_id || retrySources[index]!.id
              : null,
            q.billing_channel,
          );
        credits.forChannel(q.billing_channel).reserve(wid, actor.userId, amount, id, itemId);
        if (input.operation === 'text.assist' && q.max_credits === 0) freeItemIds.push(itemId);
      }
      if (freeItemIds.length) core.entitlements.claimFreeTextAssist(actor, wid, id, freeItemIds);
      if (input.projectId)
        sql
          .prepare('INSERT INTO messages VALUES(?,?,?,?,?,?,?,?,?)')
          .run(
            randomUUID(),
            wid,
            input.projectId,
            actor.userId,
            'user',
            input.prompt,
            id,
            JSON.stringify(
              input.operation === 'text.assist'
                ? { assistantRequest: input }
                : input.operation === 'media.import'
                  ? { importRequest: input }
                  : { draft: input, creationWarnings: input.creationWarnings },
            ),
            date,
          );
      event(wid, id, 'created', { status: 'queued' });
      return dto(actor, sql.prepare('SELECT * FROM jobs WHERE id=?').get(id) as JobRow);
    });
  }
  function refresh(jobId: string) {
    const rows = sql.prepare('SELECT * FROM job_items WHERE job_id=?').all(jobId) as ItemRow[];
    if (!rows.length) return;
    let status: JobStatus;
    const has = (s: string) => rows.some((r) => r.status === s);
    if (has('reconciliation_required')) status = 'reconciliation_required';
    else if (has('running')) status = 'running';
    else if (has('queued')) status = has('succeeded') ? 'running' : 'queued';
    else if (rows.every((r) => r.status === 'succeeded')) status = 'succeeded';
    else if (has('succeeded')) status = 'partial';
    else if (rows.every((r) => r.status === 'cancelled')) status = 'cancelled';
    else status = 'failed';
    const stages: Record<JobStatus, string> = {
      queued: '等待处理',
      running: '正在处理',
      succeeded: '创作完成',
      partial: '部分完成',
      failed: '处理失败',
      cancelled: '已取消',
      reconciliation_required: '等待平台核对结果',
    };
    const error = rows.find((r) => r.error_message)?.error_message || null;
    const settled = (
      sql
        .prepare(
          "SELECT COALESCE(SUM(amount),0) AS amount FROM credit_ledger WHERE job_id=? AND kind='settle'",
        )
        .get(jobId) as { amount: number }
    ).amount;
    sql
      .prepare(
        'UPDATE jobs SET status=?,stage=?,settled_credits=?,error_message=?,updated_at=? WHERE id=?',
      )
      .run(status, currentJobStage(rows, stages[status]), settled, error, now(), jobId);
    event(rows[0]!.workspace_id, jobId, 'updated', {
      status,
      stage: currentJobStage(rows, stages[status]),
    });
  }
  function cancel(actor: Actor, wid: string, id: string) {
    getRow(actor, wid, id);
    core.requireAccess(actor, wid, 'write');
    checkScope(actor, 'jobs:write');
    return transaction(() => {
      const items = sql.prepare('SELECT * FROM job_items WHERE job_id=?').all(id) as ItemRow[];
      for (const item of items) {
        // A worker lease does not mean a paid request has been sent. This transaction
        // races atomically with the worker's transition from claimed to submitting.
        if (item.status === 'queued' || (item.status === 'running' && item.phase === 'claimed')) {
          sql
            .prepare(
              "UPDATE job_items SET status='cancelled',phase='done',lease_owner=NULL,lease_until=NULL,cancel_requested=0,updated_at=? WHERE id=?",
            )
            .run(now(), item.id);
          credits
            .forChannel(item.billing_channel)
            .finish(wid, item.user_id, item.credits, id, item.id, false);
        } else if (item.status === 'running') {
          sql.prepare('UPDATE job_items SET cancel_requested=1 WHERE id=?').run(item.id);
        }
      }
      refresh(id);
      return dto(actor, getRow(actor, wid, id));
    });
  }
  function removeMember(wid: string, uid: string) {
    const rows = sql
      .prepare("SELECT * FROM job_items WHERE workspace_id=? AND user_id=? AND status='queued'")
      .all(wid, uid) as ItemRow[];
    for (const r of rows) {
      sql
        .prepare("UPDATE job_items SET status='cancelled',phase='done',updated_at=? WHERE id=?")
        .run(now(), r.id);
      credits.forChannel(r.billing_channel).finish(wid, uid, r.credits, r.job_id, r.id, false);
      refresh(r.job_id);
    }
    credits.releaseMemberBudget(wid, uid);
    credits.forChannel('api').releaseMemberBudget(wid, uid);
  }
  function balance(
    actor: Actor,
    wid: string,
    billingChannel: BillingChannel = channelForActor(actor),
  ): CreditDto {
    core.requireAccess(actor, wid, 'read');
    checkScope(actor, 'credits:read');
    if (billingChannel !== channelForActor(actor)) {
      if (actor.authType !== 'session')
        throw new AppError(403, 'SESSION_REQUIRED', '账户管理需要网页登录');
      core.requireAccess(actor, wid, 'manage');
    }
    const a = credits.forChannel(billingChannel).account(wid);
    const spent = sql
      .prepare(
        "SELECT COALESCE(SUM(amount),0) AS total FROM credit_ledger WHERE workspace_id=? AND billing_channel=? AND kind='settle'",
      )
      .get(wid, billingChannel) as { total: number };
    return {
      ...a,
      billingChannel,
      available: a.balance - a.reserved,
      spent: spent.total,
      isDemo: config.demoMode,
      unit: 'credits',
    };
  }
  function list(
    actor: Actor,
    wid: string,
    query: {
      page?: number;
      pageSize?: number;
      status?: string;
      projectId?: string;
      operation?: string;
      from?: string;
      to?: string;
      createdBy?: string;
      downloaded?: 'true' | 'false';
      archived?: 'true' | 'false';
      q?: string;
      media?: 'image' | 'video';
    } = {},
  ) {
    core.requireAccess(actor, wid, 'read');
    checkScope(actor, 'jobs:read');
    const page = Math.max(1, query.page || 1),
      pageSize = Math.min(100, query.pageSize || 24);
    const clauses = ['workspace_id=?'];
    const args: (string | number)[] = [wid];
    clauses.push(
      `${query.archived === 'true' ? '' : 'NOT '}EXISTS(SELECT 1 FROM job_history_archives h WHERE h.job_id=jobs.id AND h.user_id=?)`,
    );
    args.push(actor.userId);
    if (query.downloaded) {
      clauses.push(
        `${query.downloaded === 'true' ? '' : 'NOT '}EXISTS(SELECT 1 FROM job_downloads d WHERE d.job_id=jobs.id AND d.user_id=?)`,
      );
      args.push(actor.userId);
    }
    if (query.from) {
      clauses.push('created_at>=?');
      args.push(query.from);
    }
    if (query.to) {
      clauses.push('created_at<=?');
      args.push(query.to);
    }
    if (query.createdBy) {
      clauses.push('user_id=?');
      args.push(query.createdBy);
    }
    if (query.q) {
      clauses.push('prompt LIKE ?');
      args.push(`%${query.q}%`);
    }
    if (query.status) {
      // A comma-separated list lets one request cover several states (active work).
      const statuses = [...new Set(query.status.split(',').filter(Boolean))].slice(0, 8);
      clauses.push(`status IN (${statuses.map(() => '?').join(',')})`);
      args.push(...statuses);
    }
    if (query.projectId) {
      clauses.push('project_id=?');
      args.push(query.projectId);
    }
    if (query.operation) {
      clauses.push('operation=?');
      args.push(query.operation);
    }
    // Media tabs: counts use every other filter, so each tab shows what it would list.
    const baseWhere = clauses.join(' AND ');
    const counts = sql
      .prepare(
        `SELECT COUNT(*) AS total,COALESCE(SUM(${VIDEO_OPERATION_SQL}),0) AS video,COALESCE(SUM(${IMAGE_OPERATION_SQL}),0) AS image FROM jobs WHERE ${baseWhere}`,
      )
      .get(...args) as { total: number; video: number; image: number };
    if (query.media === 'video') clauses.push(VIDEO_OPERATION_SQL);
    if (query.media === 'image') clauses.push(IMAGE_OPERATION_SQL);
    const where = clauses.join(' AND ');
    const total = (
      sql.prepare(`SELECT COUNT(*) AS n FROM jobs WHERE ${where}`).get(...args) as { n: number }
    ).n;
    const rows = sql
      .prepare(`SELECT * FROM jobs WHERE ${where} ORDER BY created_at DESC,id LIMIT ? OFFSET ?`)
      .all(...args, pageSize, (page - 1) * pageSize) as JobRow[];
    return {
      items: rows.map((r) => dto(actor, r)),
      total,
      page,
      pageSize,
      mediaCounts: { all: counts.total, image: counts.image, video: counts.video },
    };
  }
  function pending(actor: Actor, wid: string, documentId?: string) {
    core.requireAccess(actor, wid, 'read');
    const rows = sql
      .prepare(
        `SELECT * FROM pending_applies WHERE workspace_id=? AND status='pending' ${documentId ? 'AND document_id=?' : ''} ORDER BY created_at`,
      )
      .all(...(documentId ? [wid, documentId] : [wid])) as {
      id: string;
      document_id: string;
      job_id: string;
      asset_id: string;
      asset_ids_json: string | null;
      output_kind: 'single' | 'layers';
      base_revision: number;
      target_layer_id: string | null;
      status: 'pending';
      created_at: string;
    }[];
    return rows.map((r): PendingApplyDto => ({
      id: r.id,
      documentId: r.document_id,
      jobId: r.job_id,
      assetId: r.asset_id,
      assetIds: r.asset_ids_json ? (JSON.parse(r.asset_ids_json) as string[]) : [r.asset_id],
      outputKind: r.output_kind,
      baseRevision: r.base_revision,
      targetLayerId: r.target_layer_id,
      status: r.status,
      createdAt: r.created_at,
    }));
  }
  function apply(
    actor: Actor,
    wid: string,
    id: string,
    expectedRevision: number,
    mode: 'new-layer' | 'replace',
    layerId?: string,
  ) {
    return transaction(() => {
      core.requireAccess(actor, wid, 'write');
      const p = pending(actor, wid).find((v) => v.id === id);
      if (!p) throw new AppError(404, 'RESULT_NOT_FOUND', '待应用结果不存在');
      const doc = core.documents.get(actor, wid, p.documentId),
        assets = p.assetIds.map((id) => core.assets.get(actor, wid, id)),
        asset = assets[0]!;
      if (!asset) throw new AppError(409, 'RESULT_EMPTY', '结果没有可应用的素材');
      if (p.outputKind === 'layers' && assets.some((a) => a.kind !== 'image'))
        throw new AppError(409, 'LAYER_TYPE', '分层结果仅支持图片素材');
      if (doc.revision !== expectedRevision)
        throw new AppError(409, 'REVISION_CONFLICT', '画布已发生变化，请重新加载后应用');
      if (!['image', 'video'].includes(asset.kind))
        throw new AppError(400, 'LAYER_TYPE', '此产物不能直接放入画布');
      const target = layerId || p.targetLayerId;
      const factor = Math.min(
        1,
        Math.max(16, doc.scene.canvas.width - 80) / (asset.width || 512),
        Math.max(16, doc.scene.canvas.height - 80) / (asset.height || 512),
      );
      const base: LayerBase = {
        id: randomUUID(),
        name: asset.name,
        x: Math.min(40, doc.scene.canvas.width / 10),
        y: Math.min(40, doc.scene.canvas.height / 10),
        width: (asset.width || 512) * factor,
        height: (asset.height || 512) * factor,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        locked: false,
      };
      const layer: SceneLayer =
        p.outputKind === 'layers'
          ? {
              ...base,
              name: '图片分层',
              type: 'group',
              children: assets.map((a, index) => ({
                ...base,
                id: randomUUID(),
                name: `图层 ${index + 1}`,
                x: 0,
                y: 0,
                type: 'image',
                assetId: a.id,
                crop: null,
              })),
            }
          : asset.kind === 'video'
            ? {
                ...base,
                type: 'video',
                assetId: asset.id,
                posterAssetId: null,
                durationMs: asset.durationMs || 1000,
                trimStartMs: 0,
                trimEndMs: asset.durationMs || 1000,
                muted: false,
                loop: false,
              }
            : { ...base, type: 'image', assetId: asset.id, crop: null };
      let layers = doc.scene.layers;
      if (mode === 'replace') {
        let found = false;
        const replace = (values: SceneLayer[]): SceneLayer[] =>
          values.map((existing) => {
            if (existing.id !== target)
              return existing.type === 'group'
                ? { ...existing, children: replace(existing.children) }
                : existing;
            found = true;
            const transformed: SceneLayer = {
              ...layer,
              id: existing.id,
              x: existing.x,
              y: existing.y,
              width: existing.width,
              height: existing.height,
              rotation: existing.rotation,
              scaleX: existing.scaleX,
              scaleY: existing.scaleY,
              opacity: existing.opacity,
              visible: existing.visible,
              locked: existing.locked,
              skewX: existing.skewX,
              skewY: existing.skewY,
              flipX: existing.flipX,
              flipY: existing.flipY,
            };
            if (transformed.type === 'group')
              transformed.children = transformed.children.map((child) => ({
                ...child,
                width: existing.width,
                height: existing.height,
              }));
            return transformed;
          });
        layers = replace(layers);
        if (!found) throw new AppError(409, 'LAYER_MISSING', '原图层已删除，请选择新图层应用');
      } else layers = [...layers, layer];
      const saved = core.documents.saveInTransaction(actor, wid, {
        documentId: doc.id,
        expectedRevision,
        scene: { ...doc.scene, layers },
        reason: 'job-apply',
        sourceJobId: p.jobId,
      });
      sql
        .prepare("UPDATE pending_applies SET status='applied',updated_at=? WHERE id=?")
        .run(now(), id);
      return saved;
    });
  }
  function signedAssetUrl(
    wid: string,
    uid: string,
    jobId: string,
    assetId: string,
    variant: 'original' | 'mask-white' = 'original',
  ) {
    const expires = String(Math.floor(Date.now() / 1000) + 3600);
    const payload = `${wid}:${uid}:${jobId}:${assetId}:${expires}:${variant}`;
    const sig = createHmac('sha256', config.sessionSecret).update(payload).digest('hex');
    return `${config.publicOrigin}/api/v1/provider-media/${assetId}?workspace=${wid}&owner=${uid}&job=${jobId}&expires=${expires}&variant=${variant}&signature=${sig}`;
  }
  function verifyMedia(
    wid: string,
    uid: string,
    jobId: string,
    assetId: string,
    expires: string,
    sig: string,
    variant: 'original' | 'mask-white' = 'original',
  ) {
    if (
      !/^\d+$/.test(expires) ||
      Number(expires) < Date.now() / 1000 ||
      Number(expires) > Date.now() / 1000 + 3700
    )
      return false;
    const expected = createHmac('sha256', config.sessionSecret)
      .update(`${wid}:${uid}:${jobId}:${assetId}:${expires}:${variant}`)
      .digest('hex');
    return /^[a-f0-9]{64}$/.test(sig) && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  }
  async function readProviderMedia(
    wid: string,
    uid: string,
    jobId: string,
    assetId: string,
    variant: 'original' | 'mask-white' = 'original',
  ) {
    const job = sql
      .prepare('SELECT * FROM jobs WHERE id=? AND workspace_id=? AND user_id=?')
      .get(jobId, wid, uid) as JobRow | undefined;
    if (!job) throw new AppError(404, 'JOB_NOT_FOUND', '任务不存在');
    const items = sql.prepare('SELECT input_json FROM job_items WHERE job_id=?').all(job.id) as {
      input_json: string;
    }[];
    const allowed = items.some((row) => {
      const input = jobInputSchema.parse(JSON.parse(row.input_json));
      if (variant === 'mask-white')
        return input.providerId === 'flyelep' && input.maskAssetId === assetId;
      return [
        ...input.assetIds,
        ...input.referenceAssetIds,
        ...(input.backgroundAssetId ? [input.backgroundAssetId] : []),
        ...(input.backgroundAudioAssetId ? [input.backgroundAudioAssetId] : []),
        ...(input.maskAssetId ? [input.maskAssetId] : []),
      ].includes(assetId);
    });
    if (!allowed) throw new AppError(403, 'ASSET_REFERENCE', '素材未包含在本次任务快照中');
    const file = await core.assets.readOriginalForJob(
      { workspaceId: wid, createdBy: uid, projectId: job.project_id, jobId },
      assetId,
    );
    if (variant === 'mask-white') {
      const meta = await sharp(file.buffer).metadata();
      if (!meta.hasAlpha) throw new AppError(400, 'INVALID_MASK', '遮罩必须包含透明编辑区域');
      const buffer = await sharp(file.buffer)
        .extractChannel('alpha')
        .negate()
        .toColourspace('srgb')
        .png()
        .toBuffer();
      return { ...file, buffer, mimeType: 'image/png' };
    }
    // Cloud providers receive the same display coordinates used by previews and masks.
    // The separate authenticated original-download endpoint keeps the uploaded bytes.
    if (file.mimeType.startsWith('image/')) {
      const normalized = await canonicalImage(file);
      return { ...file, buffer: normalized.buffer, mimeType: normalized.mimeType };
    }
    return file;
  }
  return {
    db,
    core,
    config,
    credits,
    settings,
    transaction,
    event,
    quote,
    retryQuote,
    resumeResult,
    submit,
    getByRequest: (a: Actor, w: string, requestId: string) => {
      core.requireAccess(a, w, 'read');
      checkScope(a, 'jobs:read');
      const row = sql
        .prepare('SELECT * FROM jobs WHERE workspace_id=? AND user_id=? AND request_id=?')
        .get(w, a.userId, requestId) as JobRow | undefined;
      if (!row) throw new AppError(404, 'JOB_NOT_FOUND', '未找到对应的已提交任务');
      return dto(a, row);
    },
    get: (a: Actor, w: string, id: string) => dto(a, getRow(a, w, id)),
    getRow,
    dto,
    list,
    cancel,
    removeMember,
    balance,
    refresh,
    pending,
    apply,
    signedAssetUrl,
    verifyMedia,
    readProviderMedia,
    validate,
  };
}
export type TaskServices = ReturnType<typeof createTaskServices>;
