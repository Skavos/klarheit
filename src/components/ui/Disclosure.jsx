import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/** Aufklappen, überall gleich: leise Zeile mit Pfeil dahinter. */
export default function Disclosure({ open, onToggle, label, className = '', children }) {
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <div className={className}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="more w-full">
        {label}
        <Arrow size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
      </button>
      {open && children}
    </div>
  );
}
