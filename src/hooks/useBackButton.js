import { useEffect, useRef } from 'react';

/**
 * Zurück-Taste (Android) wie erwartet: schließt erst das oberste Fenster, führt dann zu „Heute“
 * und verlässt die App erst danach. Dafür liegt genau ein Hilfseintrag im Verlauf, solange `active`.
 */
export function useBackButton(active, onBack) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const activeRef = useRef(active);
  activeRef.current = active;
  const armedRef = useRef(false);
  const ignoreRef = useRef(false);

  useEffect(() => {
    // Der Hilfseintrag ist kein Seitenwechsel: Sonst setzte der Browser beim Zurückgehen seine eigene Scrollstelle
    window.history.scrollRestoration = 'manual';
    const onPop = () => {
      if (ignoreRef.current) {
        ignoreRef.current = false;
        return;
      }
      armedRef.current = false;
      if (!activeRef.current) return;
      onBackRef.current();
      // Ist danach noch etwas offen, muss der nächste Druck wieder hier landen
      setTimeout(() => {
        if (activeRef.current && !armedRef.current) {
          window.history.pushState({ klarheit: true }, '');
          armedRef.current = true;
        }
      }, 0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    // Kurz warten: beim Wechsel von einem Fenster zum nächsten soll nichts flackern
    const id = setTimeout(() => {
      if (active && !armedRef.current) {
        window.history.pushState({ klarheit: true }, '');
        armedRef.current = true;
      } else if (!active && armedRef.current) {
        armedRef.current = false;
        ignoreRef.current = true;
        window.history.back();
      }
    }, 0);
    return () => clearTimeout(id);
  }, [active]);
}
