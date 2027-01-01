import React from 'react';
import { splitLinks } from '../../utils/links';

/**
 * Freitext mit klickbaren, gekürzten Links („13munich.de“, unterstrichen).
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
            className="pointer-events-auto relative z-10 mx-0.5 inline-block max-w-full truncate align-bottom text-accent underline decoration-1 underline-offset-[3px]"
          >
            {p.label}
          </a>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        )
      )}
    </span>
  );
}
