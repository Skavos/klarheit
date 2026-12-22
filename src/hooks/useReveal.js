import { useEffect, useRef } from 'react';

/** Was gerade aufgeklappt wurde, ganz ins Bild holen: Es soll nicht unter der Navigation liegen. */
export function useReveal(open) {
  const ref = useRef(null);
  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  return ref;
}
