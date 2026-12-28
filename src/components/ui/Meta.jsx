import React from 'react';

/** Unter dem Titel eine kurze Zeile. Aufgeklappt steht jede Angabe vollständig für sich. */
export function MetaRow({ children, expanded = false, className = '' }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return <span className={`mt-0.5 ${expanded ? 'flex flex-col' : 'block truncate'} text-sm font-normal leading-snug tabular-nums text-secondary ${className}`}>{items}</span>;
}

export function MetaItem({ strong = false, children, className = '' }) {
  return <span className={`mr-3 last:mr-0 ${strong ? 'text-primary' : ''} ${className}`}>{children} </span>;
}
