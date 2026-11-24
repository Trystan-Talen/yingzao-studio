import { useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpToLine,
  Check,
  Eye,
  EyeOff,
  Image,
  KeyRound,
  LoaderCircle,
  Plus,
  RefreshCw,
  Save,
  Text,
  Trash2,
  Video,
} from 'lucide-react';
import type {
  ModelConnectionDto,
  ModelConnectionKind,
  ModelConnectionProtocol,
  ModelFallbackResourceDto,
} from '../../contracts/model-connections';
import { isKnownSeedreamModel } from '../../contracts/model-connections';
import { useStudio } from '../context';
import { api, apiQueryKey, errorMessage, useApi, useRefresh, type Page } from '../lib/api';
import { t } from '../lib/i18n';
import { useModelDirectory } from '../lib/use-model-directory';
import { DemoModeGenerationNotice } from './DemoModeGenerationNotice';
import { ModelPicker } from './ModelPicker';
import { Badge, Button, Empty, ErrorState, Field, IconButton, Loading } from './ui';
import '../styles/model-connections.css';

const stages = [
  { kind: 'text', title: '文本规划', description: '理解需求，整理画面与镜头提示词。', icon: Text },
  { kind: 'image', title: '图片生成', description: '生成图片，也为视频准备首帧。', icon: Image },
  { kind: 'video', title: '视频生成', description: '结合首帧与运动描述生成视频。', icon: Video },
] as const;

const protocolNames = {
  'openai-chat': 'OpenAI（开放人工智能）兼容文本接口',
  'openai-images': 'OpenAI（开放人工智能）兼容图片接口',
  'seedream-images': 'Seedream（豆包图像模型）图片接口',
  'seedance-native': 'Seedance（即梦视频模型）原生任务接口',
} as const;

type Draft = {
  name: string;
  baseUrl: string;
  modelsUrl: string;
  protocol: ModelConnectionProtocol;
  model: string;
  visionModel: string;
  enabled: boolean;
  secret: string;
  removeSecret: boolean;
};

function makeDraft(connection: ModelConnectionDto): Draft {
  return {
    name: 'name' in connection ? String(connection.name) : '首选资源',
    baseUrl: connection.baseUrl,
    modelsUrl: connection.modelsUrl,
    protocol: connection.protocol,
    model: connection.model,
    visionModel: connection.visionModel ?? '',
    enabled: connection.enabled,
    secret: '',
    removeSecret: false,
  };
}

export function ModelConnections() {
  const { session, workspace } = useStudio();
  const isAdmin = !!session?.platformAdmin;
  const connections = useApi<Page<ModelConnectionDto>>('/model-connections', isAdmin);
  if (!isAdmin)
    return (
      <Empty
        icon={<KeyRound size={32} />}
        title={t('模型服务由平台统一提供')}
        description={t('创作时直接使用平台模型，按积分计费，无需自行配置。')}
      />
    );
  if (connections.isLoading) return <Loading />;
  if (connections.error && !connections.data)
    return <ErrorState error={connections.error} retry={connections.refetch} />;
  if (!connections.data || !workspace) return null;
  return (
    <>
      {connections.error && <ErrorState error={connections.error} retry={connections.refetch} />}
      <DemoModeGenerationNotice />
      <ModelConnectionEditor
        key={workspace.id}
        workspaceId={workspace.id}
        connections={connections.data.items}
      />
    </>
  );
}

function ModelConnectionEditor({
  workspaceId,
  connections,
}: {
  workspaceId: string;
  connections: ModelConnectionDto[];
}) {
  const { session } = useStudio();
  const [kind, setKind] = useState<ModelConnectionKind>('text');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [selectedResourceId, setResourceId] = useState('primary');
  const [resourceDrafts, setResourceDrafts] = useState<
    Partial<Record<ModelConnectionKind, ModelFallbackResourceDto[]>>
  >({});
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const requestActive = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  const inputId = useId();
  const primary = connections.find((item) => item.kind === kind);
  const resources = resourceDrafts[kind] ?? primary?.fallbackResources ?? [];
  const resourceId =
    selectedResourceId === 'primary' || resources.some((item) => item.id === selectedResourceId)
      ? selectedResourceId
      : 'primary';
  const connection =
    resourceId === 'primary' ? primary : resources.find((item) => item.id === resourceId);
  const draftKey = `${kind}:${resourceId}`;
  const preview = useModelDirectory(workspaceId, connection, drafts[draftKey], busy, resourceId);
  if (!connection || !primary)
    return <ErrorState error={new Error(t('模型配置不完整，请刷新页面。'))} />;
  const draft = drafts[draftKey] ?? makeDraft(connection);
  const stage = stages.find((item) => item.kind === kind)!;
  const directory = preview.isDraft
    ? (preview.result ?? {
        models: [],
        modelsCheckedAt: null,
        discoveryStatus: 'never',
        discoveryMessage: '填写服务地址与密钥后将自动获取模型列表。',
      })
    : connection;
  const models = directory.models;
  const directoryLoading = preview.loading || discoveryBusy;
  const directoryError =
    preview.error ||
    (directory.discoveryStatus !== 'never' && directory.discoveryStatus !== 'connected'
      ? directory.discoveryMessage
      : null);
  const canDiscover = preview.isDraft
    ? preview.canDiscover
    : connection.configured && !!connection.baseUrl;
  const kindHasChanges = (value: ModelConnectionKind) =>
    !!resourceDrafts[value] || Object.keys(drafts).some((key) => key.startsWith(`${value}:`));
  const hasChanges = kindHasChanges(kind);
  const savedBackup = primary.fallbackResources?.find((item) => item.id === resourceId);
  const canPromote =
    resourceId !== 'primary' && !!savedBackup?.configured && !!savedBackup.model && !hasChanges;

  function acceptConnection(value: ModelConnectionDto) {
    // The mutation response is authoritative even when the following refresh fails.
    // Cache only the redacted DTO, scoped to the workspace that initiated this save.
    queryClient.setQueryData<Page<ModelConnectionDto>>(
      apiQueryKey('/model-connections', workspaceId, session?.user.id ?? null),
      (current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) => (item.kind === value.kind ? value : item)),
            }
          : current,
    );
  }
  function clearKindDrafts(value: ModelConnectionKind) {
    setDrafts((old) => {
      const next = { ...old };
      for (const key of Object.keys(next)) if (key.startsWith(`${value}:`)) delete next[key];
      return next;
    });
    setResourceDrafts((old) => {
      const next = { ...old };
      delete next[value];
      return next;
    });
  }
  function update(change: Partial<Draft>) {
    setDrafts((old) => ({ ...old, [draftKey]: { ...draft, ...change } }));
    setError(null);
    setMessage(null);
  }
  function chooseResource(id: string) {
    setResourceId(id);
    setShowSecret(false);
    setError(null);
    setMessage(null);
  }
  function chooseKind(value: ModelConnectionKind) {
    setKind(value);
    setResourceId('primary');
    setShowSecret(false);
    setError(null);
    setMessage(null);
  }
  function addResource() {
    if (!primary || resources.length >= 2) return;
    const resource: ModelFallbackResourceDto = {
      id: crypto.randomUUID(),
      name: `备用资源 ${resources.length + 1}`,
      kind,
      protocol: primary.protocol,
      baseUrl: '',
      modelsUrl: '',
      model: '',
      enabled: true,
      configured: false,
      keyHint: null,
      revision: null,
      updatedAt: null,
      models: [],
      modelsCheckedAt: null,
      discoveryStatus: 'never',
      discoveryMessage: '',
    };
    setResourceDrafts((old) => ({ ...old, [kind]: [...resources, resource] }));
    chooseResource(resource.id);
  }
  function removeResource() {
    setResourceDrafts((old) => ({
      ...old,
      [kind]: resources.filter((item) => item.id !== resourceId),
    }));
    setDrafts((old) => {
      const next = { ...old };
      delete next[draftKey];
      return next;
    });
    chooseResource('primary');
  }
  function resourceInput(value: ModelConnectionDto, id: string) {
    const current = drafts[`${kind}:${id}`] ?? makeDraft(value);
    return {
      protocol: current.protocol,
      baseUrl: current.baseUrl.trim(),
      modelsUrl: current.modelsUrl.trim(),
      model: current.model.trim(),
      ...(kind === 'text' ? { visionModel: current.visionModel.trim() } : {}),
      enabled: current.enabled,
      ...(current.secret.trim() ? { secret: current.secret.trim() } : {}),
      ...(current.removeSecret ? { removeSecret: true } : {}),
    };
  }
  function selectModel(model: string) {
    update({
      model,
      ...(kind === 'image' && isKnownSeedreamModel(model) ? { protocol: 'seedream-images' } : {}),
      ...(kind === 'image' && /^gpt-image(?:[-_.]|$)/i.test(model.trim())
        ? { protocol: 'openai-images' }
        : {}),
    });
  }

  async function guarded(task: () => Promise<void>) {
    if (requestActive.current) return;
    requestActive.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await task();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      await refresh();
      requestActive.current = false;
      setBusy(false);
      setDiscoveryBusy(false);
    }
  }

  /** Refresh one saved resource's directory; failures stay in the model step. */
  async function refreshDirectory(id = resourceId) {
    setDiscoveryBusy(true);
    const result = await api<ModelConnectionDto>(
      `/model-connections/${kind}/models`,
      {
        method: 'POST',
        ...(id !== 'primary' ? { body: JSON.stringify({ resourceId: id }) } : {}),
      },
      workspaceId,
    );
    acceptConnection(result);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!primary) return;
    // A saved directory belongs to its site and key; reload it for every resource whose
    // address, directory or key changed, and for any that was never queried.
    const changed = new Set(
      [
        { id: 'primary', value: primary as ModelConnectionDto },
        ...resources.map((item) => ({ id: item.id, value: item as ModelConnectionDto })),
      ]
        .filter(({ id, value }) => {
          const current = drafts[`${kind}:${id}`];
          return (
            !!current &&
            !current.removeSecret &&
            (!!current.secret.trim() ||
              current.baseUrl.trim() !== value.baseUrl ||
              current.modelsUrl.trim() !== value.modelsUrl)
          );
        })
        .map(({ id }) => id),
    );
    await guarded(async () => {
      const result = await api<ModelConnectionDto>(
        '/model-connections',
        {
          method: 'PUT',
          body: JSON.stringify({
            kind,
            ...resourceInput(primary, 'primary'),
            fallbackResources: resources.map((item) => ({
              id: item.id,
              name: (drafts[`${kind}:${item.id}`]?.name ?? item.name).trim(),
              ...resourceInput(item, item.id),
            })),
          }),
        },
        workspaceId,
      );
      acceptConnection(result);
      clearKindDrafts(kind);
      setShowSecret(false);
      setMessage(t('模型配置已保存。'));
      const saved = [
        { id: 'primary', value: result as ModelConnectionDto },
        ...(result.fallbackResources ?? []).map((item) => ({ id: item.id, value: item })),
      ].filter(
        ({ id, value }) =>
          value.configured &&
          !!value.baseUrl &&
          (changed.has(id) || value.discoveryStatus === 'never'),
      );
      for (const { id } of saved) await refreshDirectory(id).catch(() => undefined);
    });
  }

  async function promote() {
    const name = drafts[draftKey]?.name ?? savedBackup?.name ?? '';
    await guarded(async () => {
      const result = await api<ModelConnectionDto>(
        `/model-connections/${kind}/promote`,
        { method: 'POST', body: JSON.stringify({ resourceId }) },
        workspaceId,
      );
      acceptConnection(result);
      clearKindDrafts(kind);
      setResourceId('primary');
      setMessage(t('已将「{name}」设为首选资源，原首选资源已转为备用。').replace('{name}', name));
    });
  }

  const resourceLabel = (item: ModelFallbackResourceDto, index: number) =>
    drafts[`${kind}:${item.id}`]?.name ?? item.name ?? `${t('备用')} ${index + 1}`;

  return (
    <div className="model-connections section-spaced">
      <div className="model-connections-intro">
        <h2>{t('连接创作模型')}</h2>
        <p>
          {t(
            '填写服务地址与密钥即可自动获取模型列表；可为每种用途添加备用资源，首选不可用时自动切换。',
          )}
        </p>
      </div>
      <div className="model-config-layout">
        <nav className="model-kind-nav" aria-label={t('模型用途')}>
          {stages.map(({ kind: value, title, icon: Icon }) => {
            const item = connections.find((entry) => entry.kind === value);
            const ready = !!item?.configured && !!item.enabled;
            return (
              <button
                key={value}
                type="button"
                className={kind === value ? 'active' : ''}
                aria-pressed={kind === value}
                disabled={busy}
                onClick={() => chooseKind(value)}
              >
                <span className="model-stage-icon">
                  <Icon size={18} />
                </span>
                <span className="model-stage-copy">
                  <strong>{t(title)}</strong>
                  <small className={ready ? 'is-ready' : ''}>
                    {ready ? item.model || t('已配置') : t('未启用')}
                  </small>
                </span>
                {kindHasChanges(value) && (
                  <span className="model-draft-dot" title={t('尚未保存')} />
                )}
              </button>
            );
          })}
        </nav>

        <section className="panel model-config-panel" aria-label={t(stage.title)}>
          <div className="model-connection-heading">
            <div>
              <h3>{t(stage.title)}</h3>
              <p>{t(stage.description)}</p>
            </div>
            <Badge tone={connection.configured && connection.enabled ? 'green' : 'neutral'}>
              {t(connection.configured && connection.enabled ? '已启用' : '未启用')}
            </Badge>
          </div>

          <div className="model-resource-selector" role="group" aria-label={t('接口资源')}>
            <button
              type="button"
              aria-pressed={resourceId === 'primary'}
              disabled={busy}
              onClick={() => chooseResource('primary')}
            >
              {t('首选资源')}
            </button>
            {resources.map((item, index) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={resourceId === item.id}
                disabled={busy}
                onClick={() => chooseResource(item.id)}
              >
                <span>{t('备用 {index}').replace('{index}', String(index + 1))}</span>
                {resourceLabel(item, index)}
              </button>
            ))}
            {resources.length < 2 && (
              <Button
                variant="ghost"
                disabled={busy || !primary.configured}
                title={primary.configured ? undefined : t('先保存首选资源，再添加备用资源。')}
                onClick={addResource}
              >
                <Plus size={14} />
                {t('添加备用资源')}
              </Button>
            )}
          </div>

          <form onSubmit={(event) => void save(event)}>
            <fieldset disabled={busy} className="model-connection-fields">
              {resourceId !== 'primary' && (
                <div className="model-resource-heading">
                  <Field label={t('资源名称')}>
                    <input
                      required
                      maxLength={80}
                      value={draft.name}
                      onChange={(event) => update({ name: event.target.value })}
                    />
                  </Field>
                  <div className="model-resource-actions">
                    <Button
                      variant="secondary"
                      disabled={!canPromote}
                      title={
                        canPromote
                          ? undefined
                          : t('先保存此备用资源的地址、密钥和模型，再设为首选。')
                      }
                      onClick={() => void promote()}
                    >
                      <ArrowUpToLine size={14} />
                      {t('设为首选')}
                    </Button>
                    <Button variant="ghost" onClick={removeResource}>
                      <Trash2 size={14} />
                      {t('移除备用资源')}
                    </Button>
                  </div>
                </div>
              )}

              <div className="model-config-step">
                <h4>
                  <span>1</span>
                  {t('连接服务')}
                </h4>
                <Field
                  label={t('服务地址')}
                  hint={t(
                    kind === 'video'
                      ? '填写完整视频任务地址，例如 https://站点/api/v3/contents/generations/tasks。'
                      : '填写接口基础地址，例如 https://站点/v1；保留中转站要求的路径。',
                  )}
                >
                  <input
                    type="url"
                    required
                    maxLength={1000}
                    value={draft.baseUrl}
                    onChange={(event) => update({ baseUrl: event.target.value })}
                    placeholder={
                      kind === 'video'
                        ? 'https://example.com/api/v3/contents/generations/tasks'
                        : 'https://example.com/v1'
                    }
                    autoComplete="off"
                    spellCheck={false}
                    dir="ltr"
                  />
                </Field>
                <div className="field">
                  <label className="field-label" htmlFor={`${inputId}-secret`}>
                    {t('API Key（接口密钥）')}
                  </label>
                  <div className="model-secret-input">
                    <input
                      id={`${inputId}-secret`}
                      type={showSecret ? 'text' : 'password'}
                      maxLength={4096}
                      value={draft.secret}
                      onChange={(event) => update({ secret: event.target.value })}
                      autoComplete="new-password"
                      spellCheck={false}
                      disabled={draft.removeSecret}
                      placeholder={
                        connection.configured
                          ? t('已保存 {hint}，留空则保留').replace(
                              '{hint}',
                              connection.keyHint ?? '',
                            )
                          : t('填写服务商提供的密钥')
                      }
                      aria-describedby={`${inputId}-secret-hint`}
                      dir="ltr"
                    />
                    <IconButton
                      label={t(showSecret ? '隐藏新输入的密钥' : '显示新输入的密钥')}
                      onClick={() => setShowSecret((old) => !old)}
                      disabled={!draft.secret || draft.removeSecret}
                      aria-pressed={showSecret}
                    >
                      {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
                    </IconButton>
                  </div>
                  <span className="field-hint" id={`${inputId}-secret-hint`}>
                    {t('密钥加密保存在服务端，保存后不回显。')}
                  </span>
                  {connection.configured && (
                    <label className="checkbox model-remove-secret">
                      <input
                        type="checkbox"
                        checked={draft.removeSecret}
                        onChange={(event) =>
                          update({ removeSecret: event.target.checked, secret: '' })
                        }
                      />
                      {t('保存时移除此密钥')}
                    </label>
                  )}
                </div>
              </div>

              <div className="model-config-step">
                <h4>
                  <span>2</span>
                  {t('选择模型')}
                </h4>
                <div
                  className={`model-discovery-feedback ${directoryLoading ? 'is-loading' : directoryError ? 'is-error' : directory.discoveryStatus === 'connected' ? 'is-ready' : 'is-idle'}`}
                  role={directoryError && !directoryLoading ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {directoryLoading ? (
                    <LoaderCircle size={16} className="model-discovery-spinner" />
                  ) : directoryError ? (
                    <AlertCircle size={16} />
                  ) : directory.discoveryStatus === 'connected' ? (
                    <Check size={16} />
                  ) : (
                    <KeyRound size={16} />
                  )}
                  <div>
                    <strong>
                      {directoryLoading
                        ? t('正在获取模型列表…')
                        : directoryError
                          ? t('模型列表获取失败')
                          : directory.discoveryStatus === 'connected'
                            ? t('已获取 {count} 个模型').replace('{count}', String(models.length))
                            : t('尚未获取模型列表')}
                    </strong>
                    {!directoryLoading && (
                      <span>
                        {directoryError
                          ? t(directoryError)
                          : directory.discoveryStatus === 'connected'
                            ? t(
                                models.length
                                  ? '在下方下拉框中选择。'
                                  : '服务商返回了空目录，可手动填写模型标识。',
                              )
                            : t('填写服务地址与密钥后将自动获取模型列表。')}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    type="button"
                    disabled={!canDiscover || busy || directoryLoading}
                    onClick={() =>
                      preview.isDraft
                        ? preview.retry()
                        : void guarded(async () => {
                            await refreshDirectory();
                          })
                    }
                  >
                    <RefreshCw size={14} />
                    {t('刷新模型列表')}
                  </Button>
                </div>
                <div className={kind === 'image' ? 'form-grid' : undefined}>
                  <ModelPicker
                    key={draftKey}
                    label={t('模型标识')}
                    hint={t('从下拉列表选择，也可以直接输入服务商提供的准确标识。')}
                    required={draft.enabled}
                    value={draft.model}
                    onChange={selectModel}
                    models={models}
                    loading={directoryLoading}
                    connected={directory.discoveryStatus === 'connected'}
                  />
                  {kind === 'image' && (
                    <Field label={t('接口协议')} hint={t('选择模型后自动识别，一般无需修改。')}>
                      <select
                        value={draft.protocol}
                        onChange={(event) =>
                          update({ protocol: event.target.value as ModelConnectionProtocol })
                        }
                      >
                        <option value="openai-images">{t(protocolNames['openai-images'])}</option>
                        <option value="seedream-images">
                          {t(protocolNames['seedream-images'])}
                        </option>
                      </select>
                    </Field>
                  )}
                </div>
                {kind === 'text' && (
                  <ModelPicker
                    label={t('视觉分析模型（可选）')}
                    hint={t('参考复刻需要能读取图片的视觉模型，可从同一列表选择。')}
                    value={draft.visionModel}
                    onChange={(visionModel) => update({ visionModel })}
                    models={models}
                    loading={directoryLoading}
                    connected={directory.discoveryStatus === 'connected'}
                    vision
                  />
                )}
                {kind === 'video' && (
                  <details className="model-advanced" open={!!draft.modelsUrl}>
                    <summary>{t('高级：模型目录地址')}</summary>
                    <Field
                      label={t('模型目录地址（可选）')}
                      hint={t('留空时自动尝试同站点的 /v1/models；需与服务地址同一站点。')}
                    >
                      <input
                        type="url"
                        maxLength={1000}
                        value={draft.modelsUrl}
                        onChange={(event) => update({ modelsUrl: event.target.value })}
                        placeholder="https://api.example.com/v1/models"
                        autoComplete="off"
                        spellCheck={false}
                        dir="ltr"
                      />
                    </Field>
                  </details>
                )}
              </div>

              <div className="model-config-step model-config-finish">
                <h4>
                  <span>3</span>
                  {t('启用并保存')}
                </h4>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(event) => update({ enabled: event.target.checked })}
                  />
                  {t(resourceId === 'primary' ? '将此模型用于创作' : '启用此备用资源')}
                </label>
                <div className="model-connection-actions">
                  <Button type="submit" busy={busy}>
                    <Save size={15} />
                    {t('保存配置')}
                  </Button>
                  {hasChanges && <span className="field-hint">{t('尚未保存')}</span>}
                </div>
                <p className="model-resource-policy">
                  {t(
                    '首选资源明确拒绝请求时，按顺序尝试已启用的备用资源。超时、结果未知或已受理的任务不会自动重复提交。',
                  )}
                </p>
              </div>
            </fieldset>
          </form>
          {message && (
            <p className="model-connection-message" role="status">
              <Check size={16} />
              {message}
            </p>
          )}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
      <p className="model-connections-note">
        {t('保存与刷新模型列表不会提交生成任务。实际模型费用由服务商收取。')}
      </p>
    </div>
  );
}
