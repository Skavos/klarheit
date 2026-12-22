import { useEffect, useState } from 'react';

/**
 * Lässt die Seite jede Minute und beim Zurückkommen neu zeichnen. Ohne das zeigt die App am Morgen
 * noch den gestrigen Tag, wenn sie über Nacht nur im Hintergrund lag.
 */
export function useNow() {
  const [, tick] = useState(0);
  useEffect(() => {
    let timer;
    const next = () => {
      clearTimeout(timer);
      timer = setTimeout(update, 60_000 - (Date.now() % 60_000) + 50);
    };
    const update = () => {
      if (document.visibilityState === 'visible') tick((n) => n + 1);
      next();
    };
    next();
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
}
