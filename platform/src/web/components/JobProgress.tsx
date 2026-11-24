import { useEffect, useState, type CSSProperties } from 'react';
import { AlertCircle, Check, CheckCircle2, Clock3, Image, LoaderCircle, Video } from 'lucide-react';
import type { Job } from '../lib/tasks';
import { elapsedJobSeconds, elapsedLabel, presentJob } from '../lib/job-presentation';
import { t } from '../lib/i18n';
import {
  estimateJobSeconds,
  estimatedProgress,
  progressFloor,
  progressLabel,
} from '../lib/job-progress';
import '../styles/result-studio.css';

export function JobProgress({ job }: { job: Job }) {
  const presentation = presentJob(job);
  const [now, setNow] = useState(() => Date.now());
  const waiting = ['queued', 'running', 'reconciliation_required'].includes(job.status);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  const elapsed = elapsedJobSeconds(job.createdAt, now);
  const delayedQueue = job.status === 'queued' && elapsed !== null && elapsed >= 120;
  const Icon = delayedQueue
    ? Clock3
    : presentation.animated
      ? LoaderCircle
      : presentation.tone === 'success'
        ? CheckCircle2
        : AlertCircle;
  const steps = [
    '任务已提交',
    job.providerId === 'local' ? '处理素材' : '模型处理',
    '保存结果',
    '完成',
  ];
  return (
    <div
      className={`result-progress tone-${delayedQueue ? 'warning' : presentation.tone}`}
      data-job-phase={job.items.find((item) => item.phase)?.phase ?? job.status}
    >
      <div className="result-progress-heading">
        <span
          className={`result-progress-icon${presentation.animated && !delayedQueue ? ' is-working' : ''}`}
          aria-hidden="true"
        >
          <Icon size={21} />
        </span>
        <div className="result-progress-copy" role="status" aria-live="polite">
          <strong>{t(delayedQueue ? '任务仍在排队，等待执行器' : presentation.title)}</strong>
          {job.status !== 'succeeded' && (
            <p>
              {t(
                delayedQueue
                  ? '已等待较长时间，尚未开始处理。请管理员查看执行日志及执行器状态；不要重复提交。'
                  : presentation.description,
              )}
            </p>
          )}
        </div>
        {waiting && elapsed !== null && (
          <span className="result-elapsed" aria-label={`${t('提交至今')} ${elapsedLabel(elapsed)}`}>
            <Clock3 size={13} aria-hidden="true" />
            <span>
              {t('提交至今')}
              <b>{elapsedLabel(elapsed)}</b>
            </span>
          </span>
        )}
      </div>
      {waiting && (presentation.step !== null || job.stage) && (
        <details className="result-progress-details">
          <summary>{t('查看处理阶段')}</summary>
          {presentation.step !== null && (
            <ol className="result-steps" aria-label={t('任务处理阶段')}>
              {steps.map((label, index) => (
                <li
                  key={index}
                  className={
                    index < presentation.step!
                      ? 'is-done'
                      : index === presentation.step
                        ? 'is-current'
                        : ''
                  }
                  aria-current={index === presentation.step ? 'step' : undefined}
                >
                  <span aria-hidden="true">
                    {index < presentation.step! || job.status === 'succeeded' ? (
                      <Check size={11} />
                    ) : (
                      index + 1
                    )}
                  </span>
                  {t(label)}
                </li>
              ))}
            </ol>
          )}
          {job.stage && (
            <p className="result-server-stage">
              {t('最新状态')}：{t(job.stage)}
            </p>
          )}
        </details>
      )}
    </div>
  );
}

export function CreationPlaceholder({ video = false }: { video?: boolean }) {
  const Icon = video ? Video : Image;
  return (
    <div className="result-placeholder" aria-hidden="true">
      <span className="result-placeholder-frame">
        <Icon size={32} strokeWidth={1.2} />
      </span>
    </div>
  );
}

function ratioValue(ratio: string | undefined, video: boolean): number {
  const [width, height] = String(ratio ?? '')
    .split(':')
    .map(Number);
  return width && height ? width / height : video ? 16 / 9 : 1;
}

/**
 * The waiting state lives where the work will appear: same frame and aspect ratio as the
 * result, with the step, an estimated progress bar and the elapsed time. When the task
 * finishes the bar runs to 100% and the media replaces this frame.
 */
export function CreationProgressStage({
  job,
  finished = false,
  compact = false,
}: {
  job: Job;
  finished?: boolean;
  /** Fills a task tile instead of matching the result's aspect ratio. */
  compact?: boolean;
}) {
  const video = job.operation.startsWith('video.');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [finished]);
  const elapsed = elapsedJobSeconds(job.createdAt, now) ?? 0;
  const estimate = estimateJobSeconds(job);
  // Both the curve and the milestone floors only rise with time, so the bar never goes back.
  const progress = finished
    ? 100
    : Math.min(99, Math.max(progressFloor(job), estimatedProgress(elapsed, estimate, job.id)));
  const delayedQueue = job.status === 'queued' && elapsed >= 120;
  const Icon = video ? Video : Image;
  const minutes = Math.max(1, Math.round(estimate / 60));
  const ratio = ratioValue(job.input.options.ratio, video);
  return (
    <div
      className={`creation-stage${finished ? ' is-finished' : ''}${delayedQueue ? ' is-delayed' : ''}${compact ? ' is-compact' : ''}`}
      style={{ '--stage-ratio': ratio } as CSSProperties}
      data-job-phase={job.items.find((item) => item.phase)?.phase ?? job.status}
    >
      <span className="creation-stage-sheen" aria-hidden="true" />
      <div className="creation-stage-body" role="status" aria-live="polite">
        <span className="creation-stage-icon" aria-hidden="true">
          <Icon size={22} strokeWidth={1.4} />
        </span>
        <strong>
          {t(
            finished
              ? '完成，正在展示作品'
              : delayedQueue
                ? '任务仍在排队，等待执行器'
                : progressLabel(job),
          )}
        </strong>
        <div
          className="creation-stage-bar"
          role="progressbar"
          aria-label={t('预计进度')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.floor(progress)}
        >
          <span style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <div className="creation-stage-meta">
          <b>{Math.floor(progress)}%</b>
          <span>
            {t('已用时')} {elapsedLabel(elapsed)}
            {!finished && !delayedQueue && (
              <>
                {' · '}
                {elapsed > estimate
                  ? t('比预计稍慢，仍在继续')
                  : t('预计约 {minutes} 分钟').replace('{minutes}', String(minutes))}
              </>
            )}
          </span>
        </div>
        {!compact && delayedQueue && (
          <p className="creation-stage-note">
            {t('已等待较长时间，尚未开始处理。请管理员查看执行日志及执行器状态；不要重复提交。')}
          </p>
        )}
        {!compact && !finished && !delayedQueue && job.stage && (
          <p className="creation-stage-note">{t(job.stage)}</p>
        )}
      </div>
    </div>
  );
}
