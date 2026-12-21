import React from 'react';
import { Check } from 'lucide-react';

/** Einheitliche Custom-Checkbox (Dark + Light): Rahmen ≥ 3:1, aktiv gefüllt mit Haken. */
export default function Checkbox({ checked, onChange, label, className = '' }) {
  return (
    <label className={`inline-flex min-h-[44px] cursor-pointer select-none items-center gap-3 ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border-2 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent-text)] ${
          checked ? 'border-focus bg-focus text-on-accent' : 'border-strong bg-surface'
        }`}
      >
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span className="text-[0.9375rem] text-primary">{label}</span>
    </label>
  );
}
