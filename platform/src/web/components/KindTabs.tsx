import type { ComponentType, KeyboardEvent } from 'react';
import '../styles/kind-tabs.css';

export interface KindTab<T extends string> {
  value: T;
  label: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' }>;
  count?: number;
}

/**
 * Media-type tabs (全部 / 图片 / 视频 …) shared by the inspiration gallery and the asset
 * library. Arrow keys, Home and End move between tabs; the active tab is the only
 * tab stop. `controls` names the region the tabs filter.
 */
export function KindTabs<T extends string>({
  label,
  value,
  tabs,
  onChange,
  controls,
  className,
}: {
  label: string;
  value: T;
  tabs: readonly KindTab<T>[];
  onChange: (value: T) => void;
  controls?: string;
  className?: string;
}) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = Math.max(
      0,
      tabs.findIndex((tab) => tab.value === value),
    );
    const rtl = document.documentElement.dir === 'rtl';
    const step = (event.key === 'ArrowRight') !== rtl ? 1 : -1;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (index + step + tabs.length) % tabs.length;
    onChange(tabs[next]!.value);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
  return (
    <div
      className={`kind-tabs${className ? ` ${className}` : ''}`}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {tabs.map((tab) => (
        <button
          key={tab.value || 'all'}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          aria-controls={controls}
          tabIndex={value === tab.value ? 0 : -1}
          className={value === tab.value ? 'active' : ''}
          onClick={() => onChange(tab.value)}
        >
          <tab.icon size={15} aria-hidden="true" />
          {tab.label}
          {tab.count !== undefined && <span className="kind-tabs-count">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}
