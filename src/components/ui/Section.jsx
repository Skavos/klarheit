import React from 'react';

/** Abschnitt, überall gleich: links die Überschrift, rechts höchstens eine Auskunft und eine Aktion in Worten. */
export default function Section({ title, as: Heading = 'h2', aside, action, onAction, actionProps, className = 'mt-5', children, ...rest }) {
  return (
    <section className={className} {...rest}>
      <div className="flex min-h-[44px] flex-wrap items-center gap-x-3">
        <Heading className="section-title min-w-0 max-w-full flex-auto">{title}</Heading>
        {aside && <span className="text-[0.9375rem] tabular-nums text-muted">{aside}</span>}
        {action && (
          <button type="button" onClick={onAction} className="word" {...actionProps}>
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
