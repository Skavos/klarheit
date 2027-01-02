import { useEffect, useRef } from 'react';

const HOLD_MS = 450;
const SLOP = 10; // so weit darf der Finger wackeln

/** Der Klick, der beim Loslassen noch käme, träfe das Fenster, das gerade aufgegangen ist */
function swallowClick() {
  const stop = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const done = () => setTimeout(() => window.removeEventListener('click', stop, true), 80);
  window.addEventListener('click', stop, true);
  window.addEventListener('pointerup', done, { once: true });
  window.addEventListener('pointercancel', done, { once: true });
}

/**
 * Langer Druck auf eine Zeile, am Rechner die rechte Maustaste. Scrollen und Wischen brechen ihn ab.
 * Das Menü des Browsers kommt dann nicht, außer auf einem Link.
 */
export function useHold(onHold) {
  const at = useRef({ timer: 0, x: 0, y: 0 });
  const clear = () => {
    clearTimeout(at.current.timer);
    at.current.timer = 0;
  };
  useEffect(() => clear, []);
  if (!onHold) return {};
  return {
    onPointerDown: (e) => {
      clear();
      if (e.button !== 0 || !e.isPrimary || e.pointerType === 'mouse' || e.target.closest('a')) return;
      at.current.x = e.clientX;
      at.current.y = e.clientY;
      at.current.timer = setTimeout(() => {
        at.current.timer = 0;
        swallowClick();
        onHold();
      }, HOLD_MS);
    },
    onPointerMove: (e) => {
      if (at.current.timer && Math.hypot(e.clientX - at.current.x, e.clientY - at.current.y) > SLOP) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onContextMenu: (e) => {
      if (e.target.closest('a')) return;
      e.preventDefault();
      // Am Handy kommt das Menü des Browsers etwas später als unseres, am Rechner ist es die rechte Taste
      if (at.current.timer) {
        clear();
        swallowClick();
        onHold();
      } else if (e.nativeEvent.pointerType !== 'touch' && e.button === 2) onHold();
    }
  };
}
