import React from 'react';

/** Einziges Chip-/Toggle-Primitive (Modus, Zeitfenster, Quick-Dates, Filter). */
export default function Chip({ active = false, onClick, icon: Icon, children, className = '', ...rest }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`chip ${active ? 'chip-active' : ''} ${className}`}
      {...rest}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />}
      {children}
    </button>
  );
}

export function ChipRow({ children, className = '' }) {
  return <div className={`flex flex-wrap gap-x-1.5 gap-y-2 ${className}`}>{children}</div>;
}
