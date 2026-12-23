import { useCallback, useState } from 'react';

/*
 * Angefangenes überlebt, wenn die Seite neu lädt oder Android die App im Hintergrund beendet.
 * Liegt neben den Daten, nicht darin: Ein Entwurf wird weder abgeglichen noch gesichert.
 */
const key = (name) => `klarheit_entwurf_${name}`;

export function readDraft(name) {
  try {
    return JSON.parse(localStorage.getItem(key(name)));
  } catch {
    return null;
  }
}

export function writeDraft(name, value) {
  try {
    if (value) localStorage.setItem(key(name), JSON.stringify(value));
    else localStorage.removeItem(key(name));
  } catch {
    /* Speicher voll: Das meldet schon das Speichern der Daten */
  }
}

/** Wie useState für einen Text, der auch einen Wechsel der Ansicht überlebt. */
export function useDraft(name) {
  const [text, setText] = useState(() => readDraft(name) || '');
  const set = useCallback(
    (value) => {
      setText(value);
      writeDraft(name, value);
    },
    [name]
  );
  return [text, set];
}
