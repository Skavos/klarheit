import React from 'react';

// Ausgeschrieben: Zusammengesetzte Namen findet der Build nicht und lässt die Klasse weg
export const MARKS = { due: 'mark-due', fixed: 'mark-fixed', event: 'mark-event' };

/**
 * Die drei Zeichen, überall dieselben und immer ganz rechts in der Zeile:
 *   due    volles Kästchen: Frist
 *   fixed  leeres Kästchen: fester Tag
 *   event  Punkt: Termin
 * Die Form unterscheidet sie, nicht die Farbe: Orange heißt „antippen“, Rot „löschen“. Rund ist nur, was man abhakt.
 */
export default function DayMark({ kind }) {
  return (
    <span aria-hidden="true" className="day-mark">
      {kind && <span className={MARKS[kind]} />}
    </span>
  );
}

/** Die eine Angabe rechts: das Wort und, wenn es ein Datum betrifft, sein Zeichen */
export function Note({ note, className = '' }) {
  if (!note.text) return null;
  return (
    <span className={`inline-flex max-w-full items-baseline text-[0.9375rem] tabular-nums ${note.strong ? 'font-semibold text-primary' : 'font-normal text-muted'} ${note.name ? 'max-w-[40%]' : 'shrink-0'} ${className}`}>
      <span className={note.name ? 'truncate' : ''}>{note.text}</span>
      {note.mark && <DayMark kind={note.mark} />}
    </span>
  );
}
