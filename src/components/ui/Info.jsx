import React from 'react';
import { Calendar, Repeat } from 'lucide-react';
import { Flag, STROKE } from './Icons';

const SIGNS = {
  due: <Flag />,
  day: <Calendar size={14} strokeWidth={STROKE} className="shrink-0" aria-hidden="true" />,
  repeat: <Repeat size={14} strokeWidth={STROKE} className="shrink-0" aria-hidden="true" />
};

/** Zweite Zeile unter einem Titel, aus `rowInfo`: immer in Worten, das Zeichen nur dazu */
export default function Info({ items }) {
  if (items.length === 0) return null;
  return (
    <span className="sub">
      {items.map((x) => (
        <span key={x.text} className={x.hot ? 'hot' : undefined}>
          {SIGNS[x.kind]}
          <span className="min-w-0 break-words">{x.text}</span>
        </span>
      ))}
    </span>
  );
}
