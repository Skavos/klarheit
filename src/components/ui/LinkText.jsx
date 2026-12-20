import React from 'react';
import { splitLinks } from '../../utils/links';

/**
 * Freitext mit klickbaren, gekürzten Link-Chips („13munich.de ↗“).
 * Links liegen per z-10 über einem eventuellen Stretched-Button der Zeile.
 */
export default function LinkText({ text, className = '' }) {
  const parts = splitLinks(text || '');
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.type === 'link' ? (
          <a
            key={i}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto relative z-10 mx-0.5 inline-flex max-w-full items-center gap-0.5 rounded-md border border-subtle bg-elevated px-1.5 align-baseline text-[0.9em] text-accent underline-offset-2 hover:underline"
          >
            <span className="truncate">{p.label}</span>
            <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        )
      )}
    </span>
  );
}
