import React from 'react';

/** Segmented Control (Aufgabe | Termin, Automatisch | Hell | Dunkel). */
export default function Segmented({ options, value, onChange, label, className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-[3px] rounded-[4px] bg-elevated p-[3px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`tap inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[2px] text-[0.9375rem] transition-colors ${
              active
                ? 'bg-surface font-semibold text-primary'
                : 'text-secondary hover:text-primary'
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={1.7} />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
