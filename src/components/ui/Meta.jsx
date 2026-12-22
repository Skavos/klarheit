import React from 'react';

/** Zusatzzeile unter einem Titel: immer genau eine Zeile, Abstand statt Trennpunkten, am Ende gekürzt. */
export function MetaRow({ children, className = '' }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return <span className={`mt-0.5 block truncate text-sm font-normal leading-snug tabular-nums text-secondary ${className}`}>{items}</span>;
}

export function MetaItem({ strong = false, children, className = '' }) {
  return <span className={`mr-3 last:mr-0 ${strong ? 'text-primary' : ''} ${className}`}>{children} </span>;
}
