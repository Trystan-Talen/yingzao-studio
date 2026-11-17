import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OperationCapability } from '../src/contracts/jobs';
import { setLocale, t } from '../src/web/lib/i18n';
import {
  AIWriter,
  AIWriterModeControls,
  writerModeAvailability,
  writerRequestLimit,
} from '../src/web/components/AIWriter';

const fixture = vi.hoisted(() => ({
  operations: [] as OperationCapability[],
  loading: false,
  error: null as Error | null,
}));
vi.mock('../src/web/lib/api', async (original) => ({
  ...(await original<typeof import('../src/web/lib/api')>()),
  useApi: (path: string) => ({
    data: path === '/capabilities' ? { operations: fixture.operations } : undefined,
    isLoading: path === '/capabilities' && fixture.loading,
    error: path === '/capabilities' ? fixture.error : null,
    refetch: vi.fn(),
  }),
}));
vi.mock('../src/web/components/ui', async (original) => ({
  ...(await original<typeof import('../src/web/components/ui')>()),
  // Portals are browser infrastructure; keep the assistant content visible to SSR tests.
  Modal: ({ children }: { children: ReactNode }) => createElement('section', null, children),
}));
vi.mock('../src/web/components/JobSubmit', () => ({
  JobSubmit: ({ valid, operation }: { valid: boolean; operation?: OperationCapability }) =>
    createElement('button', {
      'data-submit': true,
      'data-provider': operation?.providerId,
      disabled: !valid || !operation?.available,
    }),
}));
vi.mock('../src/web/lib/use-model-capability', () => ({
  useModelCapability: () => ({
    canGenerate: true,
    canRefresh: true,
    revision: 'checked',
    parameters: [],
    fixedOptions: {},
    refresh: vi.fn(),
  }),
  capabilityParameterLabels: {},
}));

const operation = (overrides: Partial<OperationCapability> = {}): OperationCapability => ({
  id: 'text.assist',
  providerId: 'studio',
  name: '创作建议',
  available: true,
  reason: null,
  models: [{ id: 'kimi-k3', name: 'Kimi · 创作策划', ratios: [], resolutions: [], durations: [] }],
  priceCredits: 2,
  unit: 'request',
  liveVerified: false,
  ...overrides,
});
const render = (node: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, node));
const writer = (prompt = '保留已有商品需求') =>
  render(
    createElement(AIWriter, {
      open: true,
      prompt,
      assets: [],
      onClose: vi.fn(),
      onAccept: vi.fn(),
      onAcceptPlan: vi.fn(),
    }),
  );
const controls = (mode: 'ideas' | 'design-plan', operations = fixture.operations, ready = true) =>
  render(createElement(AIWriterModeControls, { mode, operations, ready, onChange: vi.fn() }));

beforeEach(() => {
  fixture.operations = [operation()];
  fixture.loading = false;
  fixture.error = null;
});
afterEach(() => setLocale('zh-CN'));

describe('assistant modes follow actual text capabilities', () => {
  it('does not mistake a connected image model for text assistance', () => {
    const capabilities = [operation({ id: 'image.generate' })];
    expect(writerModeAvailability(capabilities, 'ideas').available).toBe(false);
    expect(writerModeAvailability(capabilities, 'design-plan')).toMatchObject({
      available: false,
      operations: [],
      reason: expect.stringContaining('图片生成服务不能用于生成设计方案'),
    });
    const html = controls('ideas', capabilities);
    expect(html.match(/disabled=""/g)).toHaveLength(2);
    expect(html).toContain('创作建议暂不可用');
  });

  it('uses only the platform text model for both modes', () => {
    const capabilities = [operation({ providerId: 'native' }), operation()];
    expect(writerModeAvailability(capabilities, 'design-plan').operations).toHaveLength(1);
    expect(writerModeAvailability(capabilities, 'ideas').operations).toEqual([
      expect.objectContaining({ providerId: 'studio' }),
    ]);
  });

  it('enables both modes when the platform text model is available', () => {
    expect(writerModeAvailability([operation()], 'design-plan').available).toBe(true);
    expect(controls('design-plan')).not.toContain('disabled=""');
    expect(controls('design-plan')).not.toContain('暂不可用');
  });

  it('shows the capability reason and links only the operator to model setup', () => {
    fixture.operations = [operation({ available: false, reason: '平台文本模型暂未开放' })];
    const merchant = controls('design-plan');
    expect(merchant).toContain('平台文本模型暂未开放');
    expect(merchant).toContain('已有需求与历史结果仍保留');
    expect(merchant).not.toContain('切换到创作建议');
    expect(merchant).not.toContain('href="/admin');
    const operator = render(
      createElement(AIWriterModeControls, {
        mode: 'design-plan',
        operations: fixture.operations,
        ready: true,
        onChange: vi.fn(),
        platformAdmin: true,
      }),
    );
    expect(operator).toContain('href="/admin?tab=models"');
  });

  it('keeps the request and blocks submission when no text model is available', () => {
    const html = controls('design-plan', []);
    expect(html.match(/disabled=""/g)).toHaveLength(2);
    expect(html).not.toContain('切换到创作建议');
    fixture.operations = [];
    const assistant = writer();
    expect(assistant).toMatch(/data-submit="true"[^>]*disabled=""/);
    expect(assistant).toContain('保留已有商品需求');
  });

  it('submits suggestions through the platform text model', () => {
    expect(writer()).toMatch(/data-submit="true" data-provider="studio"(?![^>]*disabled)/);
  });

  it('does not submit against stale capabilities while the current read is loading or failed', () => {
    fixture.loading = true;
    expect(writer()).toMatch(/data-submit="true"[^>]*disabled=""/);
    fixture.loading = false;
    fixture.error = new Error('能力读取失败');
    expect(writer()).toMatch(/data-submit="true"[^>]*disabled=""/);
    expect(writer()).toContain('能力读取失败');
  });

  it('shows the request limit and blocks only input above its boundary', () => {
    const limit = writerRequestLimit(fixture.operations[0]);
    expect(limit).toBe(12000);
    const accepted = writer('文'.repeat(limit));
    expect(accepted).toContain(`${limit} / ${limit} 字符`);
    const submitButton = accepted.match(/<button data-submit="true"[^>]*>/)?.[0];
    expect(submitButton).toBeTruthy();
    expect(submitButton).not.toContain('disabled');
    expect(accepted).not.toContain('aria-invalid="true"');
    const request = '文'.repeat(limit + 1);
    const blocked = writer(request);
    expect(blocked).toContain(request);
    expect(blocked).toContain('aria-invalid="true"');
    expect(blocked).toContain('已超出 1 个');
    expect(blocked).toMatch(/data-submit="true"[^>]*disabled=""/);
    expect(blocked).not.toContain('maxLength=');
    expect(blocked).not.toContain('maxlength=');
  });

  it.each(['en', 'ar'] as const)(
    'localizes unavailable modes and recovery actions in %s',
    (locale) => {
      setLocale(locale);
      expect(controls('design-plan')).not.toMatch(/[\u3400-\u9fff]/);
      expect(controls('ideas', [])).not.toMatch(/[\u3400-\u9fff]/);
      for (const message of [
        '正在读取可用的创作服务…',
        '当前模式没有可用的文案服务',
        '请在设置中连接服务',
        '当前创作策划仅处理文字，请先在创作框移除附件后生成。',
        '{count} / {limit} 字符',
        '当前服务最多支持 {limit} 个字符，已超出 {excess} 个。请缩短需求后再生成；现有内容已完整保留。',
      ]) {
        expect(t(message)).not.toBe(message);
        expect(t(message)).not.toMatch(/[\u3400-\u9fff]/);
      }
    },
  );
});
