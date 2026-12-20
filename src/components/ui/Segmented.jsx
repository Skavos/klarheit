import React from 'react';

/** Segmented Control (Aufgabe | Termin, Heute | Morgen | 7 Tage, Hell | Dunkel). */
export default function Segmented({ options, value, onChange, label, className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-1 rounded-xl border border-subtle bg-canvas p-1 ${className}`}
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
            className={`tap inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-[13px] transition-colors ${
              active
                ? 'bg-elevated font-medium text-primary ring-1 ring-strong'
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
