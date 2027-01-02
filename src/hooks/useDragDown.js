import { useEffect, useRef } from 'react';

const FAR = 110; // so weit gezogen geht es zu
const FAST = 0.5; // oder so schnell, in Punkten je Millisekunde
const OUT_MS = 180;

/** Ist zwischen Finger und Fenster etwas gescrollt, scrollt der Finger dort zurück, statt das Fenster zu ziehen */
const atTop = (from, el) => {
  for (let node = from; node && node !== el.parentElement; node = node.parentElement) if (node.scrollTop > 0) return false;
  return true;
};

/** Ein Fenster von unten folgt dem Finger nach unten. Weit oder schnell genug gezogen geht es zu, sonst gleitet es zurück. */
export function useDragDown(ref, active, onClose) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return undefined;
    let from = null;
    let dragging = false;
    let last = { y: 0, t: 0, speed: 0 };
    let timer = 0;
    const place = (y, transition = 'none') => {
      el.style.animation = 'none';
      el.style.transition = transition;
      el.style.transform = y ? `translateY(${y}px)` : '';
    };
    const start = (e) => {
      const t = e.touches[0];
      dragging = false;
      from = e.touches.length === 1 && !timer && !e.target.closest('input, textarea, select') && atTop(e.target, el) ? { x: t.clientX, y: t.clientY } : null;
    };
    const move = (e) => {
      if (!from) return;
      const t = e.touches[0];
      const dy = t.clientY - from.y;
      if (!dragging) {
        // Die erste Bewegung entscheidet: nach unten zieht, alles andere gehört dem Inhalt
        if (e.touches.length > 1 || dy <= 0 || Math.abs(t.clientX - from.x) > dy || !e.cancelable) {
          from = null;
          return;
        }
        dragging = true;
        document.dispatchEvent(new Event('pointercancel')); // gezogen ist nicht getippt: der Druck auf die Zeile geht weg
        from.y = t.clientY;
        last = { y: t.clientY, t: e.timeStamp, speed: 0 };
        e.preventDefault();
        return;
      }
      e.preventDefault();
      const passed = e.timeStamp - last.t;
      if (passed > 0) last = { y: t.clientY, t: e.timeStamp, speed: (t.clientY - last.y) / passed };
      place(Math.max(0, dy));
    };
    const end = (e) => {
      if (!dragging) return;
      const dy = last.y - from.y;
      const speed = e.type === 'touchcancel' || e.timeStamp - last.t > 90 ? 0 : last.speed;
      from = null;
      dragging = false;
      if (e.type !== 'touchcancel' && (dy > FAR || (dy > 20 && speed > FAST))) {
        place(el.offsetHeight, `transform ${OUT_MS}ms ease-in`);
        timer = setTimeout(() => {
          timer = 0;
          close.current?.();
          // Bleibt es offen (etwa nach einer Rückfrage), steht es wieder da
          requestAnimationFrame(() => el.isConnected && place(0));
        }, OUT_MS);
      } else place(0, 'transform 260ms cubic-bezier(.2,.8,.2,1)');
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      clearTimeout(timer);
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [ref, active]);
}
