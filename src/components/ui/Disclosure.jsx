import React from 'react';
import { ChevronDown } from 'lucide-react';

/** Aufklappen, überall gleich: ganze Zeile antippbar, Pfeil rechts. `summary` zeigt zugeklappt, was darin gesetzt ist. */
export default function Disclosure({ open, onToggle, label, summary, className = '', children }) {
  return (
    <div className={`border-t border-subtle ${className}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left hover:bg-elevated"
      >
        <span className="min-w-0">
          <span className="block text-[0.9375rem] font-medium text-primary">{label}</span>
          {!open && summary && <span className="block truncate text-sm text-secondary">{summary}</span>}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={2} />
      </button>
      {open && children}
    </div>
  );
}
