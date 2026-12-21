import React from 'react';

/** Zusatzzeile unter einem Titel: nur Text, mit Abstand statt Trennpunkten. */
export function MetaRow({ children, className = '' }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return (
    <div className={`mt-0.5 flex flex-wrap items-baseline gap-x-3 text-sm leading-snug tabular-nums text-secondary ${className}`}>
      {items}
    </div>
  );
}

export function MetaItem({ strong = false, children, className = '' }) {
  return <span className={`min-w-0 break-words ${strong ? 'font-semibold text-primary' : ''} ${className}`}>{children}</span>;
}
