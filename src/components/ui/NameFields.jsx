import React from 'react';
import AutoTextarea from './AutoTextarea';
import LinkText from './LinkText';
import { splitLinks } from '../../utils/links';

/** Links lassen sich in einem Textfeld nicht antippen, darum stehen sie noch einmal darunter */
function Links({ text }) {
  const links = splitLinks(text || '').filter((p) => p.type === 'link');
  if (links.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-4 pt-1">
      {links.map((l, i) => (
        <LinkText key={i} text={l.href} className="inline-flex min-h-[44px] min-w-0 max-w-full items-center" />
      ))}
    </div>
  );
}

/** Oben auf jeder Seite zum Bearbeiten: groß der Titel, darunter leise die Notiz. `lead` steht links vom Titel (Kreis zum Abhaken). */
export default function NameFields({ title, onTitle, onTitleBlur, details, onDetails, onEnter, placeholder, autoFocus = false, lead = null }) {
  return (
    <div className="mb-5 flex items-start">
      {lead}
      <div className="min-w-0 flex-1">
        <AutoTextarea
          singleLine
          value={title}
          onChange={onTitle}
          onBlur={onTitleBlur}
          onEnter={onEnter}
          placeholder={placeholder}
          aria-label="Titel"
          autoFocus={autoFocus}
          className="big-title min-h-[44px] w-full bg-transparent py-1.5"
        />
        <AutoTextarea value={details} onChange={onDetails} placeholder="Notiz" aria-label="Notiz" className="min-h-[44px] w-full bg-transparent py-2 leading-[1.4] text-secondary" />
        <Links text={`${title}\n${details}`} />
      </div>
    </div>
  );
}
