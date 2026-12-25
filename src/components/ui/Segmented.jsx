import React from 'react';

/** Segmented Control (Aufgabe | Termin, Automatisch | Hell | Dunkel). */
export default function Segmented({ options, value, onChange, label, className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex flex-wrap gap-x-6 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`tap min-h-[44px] min-w-[44px] text-left text-base ${
              active
                ? 'thumb'
                : 'text-secondary hover:text-primary'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
