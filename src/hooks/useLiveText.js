import { useState } from 'react';

/**
 * Text eines Feldes, das sofort speichert. Beim Tippen gilt das Getippte (kein Springen des Cursors);
 * ändert sich der Eintrag von außen (Abgleich, zweites Fenster), zeigt das Feld den neuen Text,
 * statt ihn beim nächsten Buchstaben zu überschreiben.
 *
 * set(text, saved): `saved` ist, was gespeichert wird, wenn es nicht der Text selbst ist.
 * original: der Text beim Öffnen; ein leerer Titel fällt darauf zurück.
 */
export function useLiveText(id, value = '') {
  const [state, setState] = useState({ id, saved: value, text: value, original: value });
  let now = state;
  if (state.id !== id) now = { id, saved: value, text: value, original: value };
  // Ein Leerzeichen am Ende, das unterwegs wegfällt, ist keine Änderung: sonst verschwände es beim Tippen
  else if (state.saved.trim() !== value.trim()) now = { ...state, saved: value, text: value };
  if (now !== state) setState(now);
  const set = (text, saved = text) => setState((prev) => ({ ...prev, text, saved }));
  return [now.text, set, now.original];
}
