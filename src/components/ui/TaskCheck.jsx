import React from 'react';
import { Check } from 'lucide-react';

/** Runder Abhak-Kreis (44 px Trefferfläche, Rahmen ≥ 3:1). */
export default function TaskCheck({ done = false, onToggle, label, className = '' }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label || (done ? 'Als offen markieren' : 'Abhaken')}
      aria-pressed={done}
      className={`group relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${className}`}
    >
      <span
        className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 transition-colors ${
          done ? 'border-focus bg-focus text-on-accent' : 'border-strong group-hover:border-primary'
        }`}
      >
        {done && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </button>
  );
}
