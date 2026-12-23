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

const KEYBOARD_HEIGHT = 150; // so viel höher wird das Bild mindestens, wenn die Tastatur zugeht

/**
 * Rechnet aus Textfeld und Bildhöhe, ob die Tastatur offen ist. Ohne aktives Textfeld ist sie es nie: Eine
 * gemerkte Höchsthöhe blendete die Navigation nach einer einzigen falschen Messung aus, bis zum nächsten Start.
 * Ist das Bild wieder gewachsen, ist sie zu, auch wenn das Feld aktiv bleibt (Zurück-Geste).
 */
export function trackKeyboard() {
  let lowest = Infinity; // kleinste Höhe, seit ein Textfeld aktiv ist
  return ({ field, height, innerHeight = height, offsetTop = 0 }) => {
    lowest = field ? Math.min(lowest, height) : Infinity;
    const open = Boolean(field) && height - lowest < KEYBOARD_HEIGHT;
    return {
      inset: open ? Math.max(0, Math.round(innerHeight - height - offsetTop)) : 0,
      open,
      focusedEl: open ? field : null
    };
  };
}

/**
 * Virtuelle Tastatur erkennen (Fokus-Zustand + visualViewport).
 * inset   = Pixel, die die Tastatur unten verdeckt (iOS / Android „resizes-visual“)
 * open    = Tastatur sichtbar → Bottom-Nav & FAB ausblenden
 */
export function useKeyboard() {
  const [state, setState] = useState({ inset: 0, open: false, focusedEl: null });

  useEffect(() => {
    const vv = window.visualViewport;
    const track = trackKeyboard();

    const update = () => {
      const active = document.activeElement;
      const next = track({
        field: isEditable(active) && coarsePointer() ? active : null,
        // mal scale: Vergrößern mit zwei Fingern ist keine Tastatur
        height: vv ? vv.height * vv.scale : window.innerHeight,
        innerHeight: window.innerHeight,
        offsetTop: vv?.offsetTop
      });
      setState((prev) =>
        prev.inset === next.inset && prev.open === next.open && prev.focusedEl === next.focusedEl ? prev : next
      );
    };

    // Warten, bis die Tastatur zu oder das nächste Feld aktiv ist, sonst flackert die Navigation
    let timer;
    const onFocusOut = () => {
      clearTimeout(timer);
      timer = setTimeout(update, 250);
    };

    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', onFocusOut);
    update();
    return () => {
      clearTimeout(timer);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return state;
}
