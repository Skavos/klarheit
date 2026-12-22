import React from 'react';

/**
 * Abschnitt, überall gleich: kräftige Linie, links die Überschrift, rechts höchstens EINE Aktion in Worten.
 * Feine Linien trennen dagegen nur Zeilen. So sieht man auf einen Blick, was zusammengehört.
 */
export default function Section({ title, as: Heading = 'h2', aside, action, onAction, actionProps, className = '', children, ...rest }) {
  return (
    <section className={`section ${className}`} {...rest}>
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3">
        <Heading className="section-title">{title}</Heading>
        {aside && <span className={`text-sm tabular-nums text-secondary ${action ? 'ml-auto' : ''}`}>{aside}</span>}
        {action && (
          <button type="button" onClick={onAction} className="btn btn-sm btn-ghost -mx-3" {...actionProps}>
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
