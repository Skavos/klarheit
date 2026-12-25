import React from 'react';

/** Abschnitt, überall gleich: links die leise Überschrift, rechts höchstens EINE Aktion in Worten. */
export default function Section({ title, as: Heading = 'h2', aside, action, onAction, actionProps, className = '', children, ...rest }) {
  return (
    <section className={className} {...rest}>
      <div className="flex min-h-[40px] flex-wrap items-center justify-between gap-x-3">
        <Heading className="section-title">{title}</Heading>
        {aside && <span className="ml-auto text-sm tabular-nums text-secondary">{aside}</span>}
        {action && (
          <button type="button" onClick={onAction} className={`word tap -my-1 -mr-2.5 min-h-[44px] ${aside ? '' : 'ml-auto'}`} {...actionProps}>
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
