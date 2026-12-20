import React from 'react';

/**
 * Metadaten-Zeile: Flexbox mit gap statt getippter Middots —
 * verwaiste Zeilenanfänge („· Abend“) sind damit unmöglich.
 */
export function MetaRow({ children, className = '' }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return (
    <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-secondary ${className}`}>
      {items}
    </div>
  );
}

const TONES = {
  default: 'text-secondary',
  accent: 'text-accent font-medium',
  warning: 'text-warning font-medium',
  muted: 'text-muted'
};

export function MetaItem({ icon: Icon, tone = 'default', children, className = '' }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 ${TONES[tone]} ${className}`}>
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" strokeWidth={1.7} aria-hidden="true" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Sehr dezenter Modus-Chip */
export function MetaChip({ children }) {
  return (
    <span className="inline-flex items-center rounded-md border border-subtle bg-canvas px-1.5 py-px text-[11px] text-secondary">
      {children}
    </span>
  );
}
