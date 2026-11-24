import type { Job } from './tasks';

/**
 * Estimated progress for the waiting state. This is a comfort indicator, not a measurement:
 * it advances irregularly over the expected duration, never passes 99% until the task is
 * really done, and only ever moves forward. Real milestones (video accepted, result saving)
 * raise its floor so it cannot lag far behind what the server reports.
 */

/** Typical wall-clock seconds, calibrated on real runs (video ≈ 200–330s, image ≈ 35–160s). */
export function estimateJobSeconds(job: Pick<Job, 'operation' | 'input'>): number {
  const options = job.input.options;
  if (job.operation === 'video.generate') {
    const duration = typeof options.duration === 'number' ? options.duration : 5;
    const tier = String(options.resolution ?? '').toLowerCase();
    const factor = tier === '1080p' ? 1.15 : tier === '480p' ? 0.95 : 1;
    const plan = job.input.nativePlan;
    // A missing mode is the legacy first-frame path.
    const frame = plan && (!plan.firstFrame || plan.firstFrame.mode === 'generate') ? 45 : 0;
    return Math.round((190 + Math.max(0, duration - 5) * 15) * factor + frame);
  }
  if (job.operation.startsWith('video.')) return 300;
  if (job.operation === 'image.generate') {
    const tier = String(options.resolution ?? '').toUpperCase();
    return tier === '3K' || tier === '4K' ? 90 : tier === '1K' ? 45 : 60;
  }
  return 60;
}

/** Deterministic per task, so a reload shows the same curve. */
function random(seed: string) {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const PLANNED = 90;
const CEILING = 99;

export function estimatedProgress(elapsedSeconds: number, estimateSeconds: number, seed: string) {
  const elapsed = Math.max(0, elapsedSeconds);
  const total = Math.max(10, estimateSeconds);
  if (elapsed >= total) {
    // Overdue: creep towards 99% and stay there until the task is really finished.
    const overdue = (elapsed - total) / (total * 0.6);
    return Math.min(CEILING, PLANNED + (CEILING - PLANNED) * (1 - Math.exp(-overdue)));
  }
  // Irregular segments: some fast, some nearly flat, front-loaded so the start feels alive.
  const next = random(seed);
  const segments = Array.from({ length: 9 }, (_, index) => ({
    time: 0.5 + next(),
    gain: (index < 3 ? 1.4 : 0.6) * (0.25 + next() * 1.5),
  }));
  const time = segments.reduce((sum, item) => sum + item.time, 0);
  const gain = segments.reduce((sum, item) => sum + item.gain, 0);
  let clock = 0;
  let progress = 0;
  for (const segment of segments) {
    const span = (segment.time / time) * total;
    const rise = (segment.gain / gain) * PLANNED;
    if (elapsed <= clock + span) return progress + rise * ((elapsed - clock) / span);
    clock += span;
    progress += rise;
  }
  return PLANNED;
}

/** Floors from real milestones; the estimate may run ahead of them but never behind. */
export function progressFloor(job: Pick<Job, 'operation' | 'items' | 'status'>): number {
  const phases = job.items.map((item) => item.phase ?? '');
  if (phases.includes('downloading') || phases.includes('processing')) return 93;
  if (job.operation === 'video.generate' && phases.includes('polling')) return 35;
  if (job.status === 'running') return 3;
  return 0;
}

/** Short, friendly label for the current step. */
export function progressLabel(job: Pick<Job, 'operation' | 'items' | 'status'>): string {
  const phases = job.items.map((item) => item.phase ?? '');
  const video = job.operation.startsWith('video.');
  if (job.status === 'queued') return '排队中，即将开始';
  if (phases.includes('downloading') || phases.includes('processing'))
    return '作品已生成，正在保存';
  if (video && phases.includes('polling')) return '正在生成视频';
  if (video) return '正在准备画面';
  return job.operation.startsWith('image.') ? '正在生成图片' : '正在处理';
}
