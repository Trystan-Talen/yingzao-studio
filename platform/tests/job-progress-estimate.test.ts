import { describe, expect, it } from 'vitest';
import {
  estimateJobSeconds,
  estimatedProgress,
  progressFloor,
  progressLabel,
} from '../src/web/lib/job-progress';
import type { Job } from '../src/web/lib/tasks';

function job(overrides: Partial<Job> = {}): Job {
  return {
    operation: 'video.generate',
    status: 'running',
    items: [{ phase: 'submitting' }],
    input: { options: { resolution: '720p', duration: 5, ratio: '16:9' } },
    ...overrides,
  } as unknown as Job;
}

describe('estimated waiting progress', () => {
  it('only rises, stays below the plan before the estimate and never passes 99', () => {
    let previous = -1;
    for (let second = 0; second <= 2000; second += 3) {
      const value = estimatedProgress(second, 240, 'fixture-job');
      expect(value).toBeGreaterThanOrEqual(previous);
      expect(value).toBeLessThanOrEqual(99);
      previous = value;
    }
    expect(estimatedProgress(239, 240, 'fixture-job')).toBeLessThanOrEqual(90);
    expect(estimatedProgress(5000, 240, 'fixture-job')).toBeGreaterThan(98);
  });
  it('is irregular between tasks but repeatable for the same task', () => {
    expect(estimatedProgress(60, 240, 'task-a')).toBe(estimatedProgress(60, 240, 'task-a'));
    expect(estimatedProgress(60, 240, 'task-a')).not.toBe(estimatedProgress(60, 240, 'task-b'));
  });
  it('raises the floor at real milestones and names the current step', () => {
    expect(progressFloor(job({ items: [{ phase: 'polling' }] } as Partial<Job>))).toBe(35);
    expect(progressFloor(job({ items: [{ phase: 'downloading' }] } as Partial<Job>))).toBe(93);
    expect(progressLabel(job({ items: [{ phase: 'polling' }] } as Partial<Job>))).toBe(
      '正在生成视频',
    );
    expect(progressLabel(job({ status: 'queued' }))).toBe('排队中，即将开始');
  });
  it('estimates longer waits for longer and sharper videos than for images', () => {
    const short = estimateJobSeconds(job());
    const long = estimateJobSeconds(
      job({ input: { options: { resolution: '1080p', duration: 10 } } } as Partial<Job>),
    );
    const image = estimateJobSeconds(
      job({
        operation: 'image.generate',
        input: { options: { resolution: '2K' } },
      } as Partial<Job>),
    );
    expect(long).toBeGreaterThan(short);
    expect(image).toBeLessThan(short);
  });
});
