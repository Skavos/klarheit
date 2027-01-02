import { useEffect, useRef } from 'react';
import { isSheetOpen } from '../components/ui/Sheet';

const FAR = 70; // quer, in Punkten
const DOWN = 45; // längs
const EDGE = 24; // vom Rand her wischt das Handy selbst zurück

/**
 * Wischen auf der Tagesseite. Hört nur zu und hält nichts auf: Scrollen bleibt, wie es ist.
 * onSwipe(direction, inHead)   direction: 'left' | 'right' | 'up' | 'down', `inHead`: im Kopf mit der Woche begonnen
 * Ist inzwischen ein Fenster offen (langer Druck), zählt es nicht. Längs zählt nur im Kopf und nur, wenn sich dabei die Seite nicht bewegt hat.
 */
export function useSwipe(ref, active, onSwipe) {
  const fn = useRef(onSwipe);
  fn.current = onSwipe;
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return undefined;
    let from = null;
    const start = (e) => {
      const t = e.touches[0];
      const edge = t.clientX < EDGE || t.clientX > window.innerWidth - EDGE;
      from = e.touches.length === 1 && !edge && !e.target.closest('input, textarea, select') ? { x: t.clientX, y: t.clientY, top: window.scrollY, head: Boolean(e.target.closest('.when')) } : null;
    };
    const end = (e) => {
      if (!from || e.touches.length > 0 || isSheetOpen()) return;
      const { x, y, top, head } = from;
      from = null;
      const dx = e.changedTouches[0].clientX - x;
      const dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) >= FAR && Math.abs(dy) <= DOWN) fn.current(dx < 0 ? 'left' : 'right', head);
      else if (head && Math.abs(dy) >= DOWN && Math.abs(dx) < FAR && window.scrollY === top) fn.current(dy < 0 ? 'up' : 'down', head);
    };
    const cancel = () => (from = null);
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', cancel);
    };
  }, [ref, active]);
}
