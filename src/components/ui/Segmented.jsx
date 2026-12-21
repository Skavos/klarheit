import React from 'react';

/** Segmented Control (Aufgabe | Termin, Automatisch | Hell | Dunkel). */
export default function Segmented({ options, value, onChange, label, className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`track grid gap-1 ${className}`}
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
            className={`tap inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[5px] text-[0.9375rem] transition-colors ${
              active
                ? 'thumb'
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
