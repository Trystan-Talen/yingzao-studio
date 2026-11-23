import { describe, expect, it } from 'vitest';
import { jobInputSchema } from '../src/contracts/jobs';
import { nativeVideoModel, validateNativeVideoArtifact } from '../src/server/providers/native';

function input(ratio = '1:1', resolution = '720p') {
  return jobInputSchema.parse({
    providerId: 'native',
    operation: 'video.generate',
    prompt: '保持首帧完整构图。',
    options: { model: 'doubao-seedance-2.0', ratio, resolution, duration: 5, needText: false },
  });
}

// Independently transcribed from the official Seedance 2.0 720p output table, not derived
// from the implementation's mapping or an assumed fixed short edge.
// https://docs.volcengine.com/docs/ark/create-video-generation-task-api?lang=zh
const documented = [
  ['16:9', 1280, 720],
  ['9:16', 720, 1280],
  ['1:1', 960, 960],
  ['4:3', 1112, 834],
  ['3:4', 834, 1112],
  ['21:9', 1470, 630],
] as const;

describe('native video measured dimensions', () => {
  it.each([
    'doubao-seedance-2.0',
    'doubao-seedance-2.0-fast',
    'doubao-seedance-2.0-mini',
    'doubao-seedance-2-0-260128',
    'DOUBAO-SEEDANCE-2.0-FAST',
  ])('recognizes the verified Seedance 2.0 family alias %s', (model) => {
    const value = input();
    value.options.model = model;
    expect(() =>
      validateNativeVideoArtifact(value, { width: 960, height: 960, durationMs: 5042 }),
    ).not.toThrow();
  });
  it('does not silently assign Seedance 2.0 output sizes to an unknown gateway alias', () => {
    const value = input();
    value.options.model = 'custom-relay-model';
    expect(() =>
      validateNativeVideoArtifact(value, { width: 960, height: 960, durationMs: 5042 }),
    ).toThrow();
    expect(() =>
      validateNativeVideoArtifact(value, { width: 720, height: 720, durationMs: 5042 }),
    ).not.toThrow();
  });
  it.each(documented)('accepts documented 720p %s as %s by %s', (ratio, width, height) => {
    expect(() =>
      validateNativeVideoArtifact(input(ratio), { width, height, durationMs: 5042 }),
    ).not.toThrow();
  });
  it('has a verified size for every offered ratio', () => {
    expect(nativeVideoModel('doubao-seedance-2.0').ratios).toEqual(
      documented.map(([ratio]) => ratio),
    );
  });
  it.each([
    ['1:1', 720, 720],
    ['4:3', 960, 720],
    ['3:4', 720, 960],
    ['21:9', 1680, 720],
  ] as const)(
    'rejects the old fixed-short-edge assumption for %s (%s by %s)',
    (ratio, width, height) => {
      expect(() =>
        validateNativeVideoArtifact(input(ratio), { width, height, durationMs: 5042 }),
      ).toThrow('实际规格与已确认参数不符');
    },
  );
  it('does not accept a different pixel area just because the aspect ratio is correct', () => {
    expect(() =>
      validateNativeVideoArtifact(input(), { width: 1024, height: 1024, durationMs: 5042 }),
    ).toThrow('应为960×960');
  });
  it.each([
    { width: 958, height: 962, durationMs: 4500 },
    { width: 962, height: 958, durationMs: 5500 },
  ])('keeps the existing bounded encoder tolerance: %o', (artifact) => {
    expect(() => validateNativeVideoArtifact(input(), artifact)).not.toThrow();
  });
  it.each([
    { width: 957, height: 960, durationMs: 5000 },
    { width: 960, height: 963, durationMs: 5000 },
    { width: 960, height: 960, durationMs: 4499 },
    { width: 960, height: 960, durationMs: 5501 },
    { width: Number.NaN, height: 960, durationMs: 5000 },
    { width: 960, height: Number.POSITIVE_INFINITY, durationMs: 5000 },
    { width: 960, height: 960, durationMs: Number.NaN },
    { width: null, height: 960, durationMs: 5000 },
  ])('rejects out-of-bound or unavailable measured metadata: %o', (artifact) => {
    expect(() => validateNativeVideoArtifact(input(), artifact)).toThrow(
      '实际规格与已确认参数不符',
    );
  });
  it.each([
    ['2:1', '720p'],
    ['constructor', '720p'],
    ['1:1', '4k'],
  ])('rejects an unverified requested configuration %s / %s', (ratio, resolution) => {
    expect(() =>
      validateNativeVideoArtifact(input(ratio, resolution), {
        width: 960,
        height: 960,
        durationMs: 5000,
      }),
    ).toThrow('缺少已核实的像素规格');
  });

  // Transcribed from the official Seedance 2.0 1080p output table.
  const documented1080p = [
    ['16:9', 1920, 1080],
    ['9:16', 1080, 1920],
    ['1:1', 1440, 1440],
    ['4:3', 1664, 1248],
    ['3:4', 1248, 1664],
    ['21:9', 2206, 946],
  ] as const;
  it.each(documented1080p)('accepts documented 1080p %s as %s by %s', (ratio, width, height) => {
    expect(() =>
      validateNativeVideoArtifact(input(ratio, '1080p'), { width, height, durationMs: 5042 }),
    ).not.toThrow();
  });
  it('does not accept 720p pixels for a confirmed 1080p request', () => {
    expect(() =>
      validateNativeVideoArtifact(input('16:9', '1080p'), {
        width: 1280,
        height: 720,
        durationMs: 5000,
      }),
    ).toThrow('应为1920×1080');
  });
  it('offers every tier the configured model can actually deliver', () => {
    expect(nativeVideoModel('doubao-seedance-2.0').resolutions).toEqual(['480p', '720p', '1080p']);
    expect(nativeVideoModel('doubao-seedance-2-0-260128').resolutions).toEqual([
      '480p',
      '720p',
      '1080p',
    ]);
    expect(nativeVideoModel('doubao-seedance-2.0-fast').resolutions).toEqual(['480p', '720p']);
    expect(nativeVideoModel('doubao-seedance-2.0-mini').resolutions).toEqual(['480p', '720p']);
  });
  it('treats Seedance 2.5 as a verified family with 1080p', () => {
    expect(nativeVideoModel('doubao-seedance-2.5').resolutions).toEqual(['480p', '720p', '1080p']);
    expect(nativeVideoModel('doubao-seedance-2-5-260628').resolutions).toEqual([
      '480p',
      '720p',
      '1080p',
    ]);
    expect(nativeVideoModel('doubao-seedance-2-5-flash-261115').resolutions).toEqual([
      '480p',
      '720p',
    ]);
    const value = input('16:9', '1080p');
    value.options.model = 'doubao-seedance-2.5';
    expect(() =>
      validateNativeVideoArtifact(value, { width: 1920, height: 1080, durationMs: 5042 }),
    ).not.toThrow();
  });
  // The official table prints a different 480p column per family: 2.0 uses 864x496 for
  // 16:9, 2.5 uses 854x480. A single shared table would block one of them.
  it('uses the 2.0 480p column for the 2.0 family', () => {
    expect(() =>
      validateNativeVideoArtifact(input('16:9', '480p'), {
        width: 864,
        height: 496,
        durationMs: 5042,
      }),
    ).not.toThrow();
    expect(() =>
      validateNativeVideoArtifact(input('16:9', '480p'), {
        width: 854,
        height: 480,
        durationMs: 5042,
      }),
    ).toThrow('应为864×496');
  });
  it('uses the 2.5 480p column for the 2.5 family', () => {
    const value = input('9:16', '480p');
    value.options.model = 'doubao-seedance-2.5';
    expect(() =>
      validateNativeVideoArtifact(value, { width: 480, height: 854, durationMs: 5042 }),
    ).not.toThrow();
    expect(() =>
      validateNativeVideoArtifact(value, { width: 496, height: 864, durationMs: 5042 }),
    ).toThrow('应为480×854');
  });
  it('does not offer 1080p on the flash variants that cap at 720p', () => {
    const value = input('16:9', '1080p');
    value.options.model = 'doubao-seedance-2-5-flash-261115';
    expect(() =>
      validateNativeVideoArtifact(value, { width: 1920, height: 1080, durationMs: 5042 }),
    ).toThrow('缺少已核实的像素规格');
  });
  it('keeps the conservative single tier for an unrecognized alias', () => {
    expect(nativeVideoModel('custom-relay-model').resolutions).toEqual(['720p']);
    expect(nativeVideoModel('custom-relay-model').durations).toEqual([5, 10]);
  });
});
