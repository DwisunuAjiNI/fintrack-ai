import React from 'react';
import { t } from '../utils/i18n.js';

const PERIODS = [
  { id: 'day', key: 'period_day' },
  { id: 'week', key: 'period_week' },
  { id: 'month', key: 'period_month' },
  { id: 'year', key: 'period_year' },
];

/**
 * Smooth spring-sliding segmented control inspired by the reference video.
 */
export default function PeriodSegmentedControl({ value, onChange, language = 'id', className = '' }) {
  const activeIndex = Math.max(
    0,
    PERIODS.findIndex((p) => p.id === value)
  );

  return (
    <div
      className={`relative ios-segmented grid grid-cols-4 p-1 select-none ${className}`}
      role="tablist"
    >
      {/* Gliding Liquid Glass Pill Indicator */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full ios-segmented-active"
        style={{
          width: 'calc((100% - 8px) / 4)',
          transform: `translateX(${activeIndex * 100}%)`,
          transition: 'transform 360ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      />

      {PERIODS.map((p) => {
        const active = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(p.id)}
            className={`relative z-10 py-2 px-2 rounded-full text-[12.5px] font-bold transition-colors duration-200 ${
              active ? 'text-white' : 'opacity-70 hover:opacity-100'
            }`}
          >
            {t(language, p.key)}
          </button>
        );
      })}
    </div>
  );
}
