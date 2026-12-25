import React from 'react';
import { ChevronDown } from 'lucide-react';

/** Aufklappen, überall gleich: ganze Zeile antippbar, Pfeil dahinter. `summary` zeigt zugeklappt, was darin gesetzt ist. */
export default function Disclosure({ open, onToggle, label, summary, className = '', children }) {
  return (
    <div className={className}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-[46px] w-full items-center py-2 text-left hover:bg-elevated">
        <span className="min-w-0">
          <span className="text-[0.9375rem] font-semibold text-accent">
            {label}
            <ChevronDown className={`-mt-0.5 ml-1 inline-block h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={2.2} aria-hidden="true" />
          </span>
          {!open && summary && <span className="block truncate text-sm text-secondary">{summary}</span>}
        </span>
      </button>
      {open && children}
    </div>
  );
}
