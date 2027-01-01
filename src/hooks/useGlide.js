import { useLayoutEffect, useRef } from 'react';

/**
 * Was seinen Platz wechselt, gleitet dorthin: Ein Vorschlag rückt sichtbar nach oben zu dem, was heute zählt.
 * Gilt für Zeilen mit `data-row`, solange `page` gleich bleibt. Beim Wechsel der Seite steht alles sofort.
 */
export function useGlide(ref, page) {
  const before = useRef({ page, tops: new Map() });
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const top = box.getBoundingClientRect().top;
    const tops = new Map();
    const same = before.current.page === page && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const el of box.querySelectorAll('[data-row]')) {
      const now = el.getBoundingClientRect().top - top;
      tops.set(el.dataset.row, now);
      const was = before.current.tops.get(el.dataset.row);
      if (same && was !== undefined && Math.abs(was - now) > 1 && el.animate) {
        el.animate([{ transform: `translateY(${was - now}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }
    before.current = { page, tops };
  });
}
