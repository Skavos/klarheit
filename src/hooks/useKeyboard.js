import { useEffect, useState } from 'react';

const isEditable = (el) =>
  Boolean(
    el &&
      (el.tagName === 'TEXTAREA' ||
        el.isContentEditable ||
        (el.tagName === 'INPUT' &&
          !['checkbox', 'radio', 'button', 'submit', 'file', 'range', 'color', 'date', 'time'].includes(el.type)))
  );

const coarsePointer = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * Virtuelle Tastatur erkennen (visualViewport + Fokus-Zustand).
 * inset   = Pixel, die die Tastatur unten verdeckt (iOS / Android „resizes-visual“)
 * open    = Tastatur sichtbar → Bottom-Nav & FAB ausblenden
 */
export function useKeyboard() {
  const [state, setState] = useState({ inset: 0, open: false, focusedEl: null });

  useEffect(() => {
    const vv = window.visualViewport;
    let maxHeight = window.innerHeight;

    const update = () => {
      const vvHeight = vv ? vv.height : window.innerHeight;
      maxHeight = Math.max(maxHeight, window.innerHeight, vvHeight);
      const inset = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      const shrunk = maxHeight - vvHeight > 150;
      const active = document.activeElement;
      const focusedEditable = isEditable(active) && coarsePointer();
      setState((prev) => {
        const next = { inset, open: shrunk || focusedEditable, focusedEl: focusedEditable ? active : null };
        return prev.inset === next.inset && prev.open === next.open && prev.focusedEl === next.focusedEl
          ? prev
          : next;
      });
    };

    const onOrientation = () => {
      maxHeight = 0;
      setTimeout(update, 300);
    };
    // focusout feuert vor dem neuen focusin → kurz warten, sonst flackert die Navigation
    const onFocusChange = () => setTimeout(update, 50);

    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', onOrientation);
    document.addEventListener('focusin', onFocusChange);
    document.addEventListener('focusout', onFocusChange);
    update();
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', onOrientation);
      document.removeEventListener('focusin', onFocusChange);
      document.removeEventListener('focusout', onFocusChange);
    };
  }, []);

  return state;
}
