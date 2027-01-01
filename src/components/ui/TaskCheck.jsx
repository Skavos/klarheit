import React, { useRef, useState } from 'react';

const SETTLE_MS = 340;
const LEAVE_MS = 200;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Der Kreis selbst: offen leer, erledigt gefüllt mit Haken. Auch beim Aussuchen (PickRow). */
export function Ring({ done = false, size = 22, className = '' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`tick shrink-0 overflow-visible ${done ? 'tick-done' : ''} ${className}`}>
      <circle className="fill" cx="12" cy="12" r="11" />
      <circle cx="12" cy="12" r="10.4" strokeWidth={size > 24 ? 1.5 : 1.7} />
      <path d="M7.4 12.5l3.2 3.2 6-6.7" />
    </svg>
  );
}

/**
 * Abhaken (48 px Trefferfläche, Umriss ≥ 3:1).
 * Der Kreis füllt sich sofort und der Titel wird durchgestrichen; erst danach klappt die Zeile zu.
 * Man sieht, dass es geklappt hat und was es war. Bei „Bewegung reduzieren“ ohne Verzögerung.
 */
export default function TaskCheck({ done = false, onToggle, label, big = false, className = '' }) {
  const [settling, setSettling] = useState(false);
  const ref = useRef(null);
  const shownDone = done || settling;

  const handleClick = () => {
    if (settling) return;
    if (done || reducedMotion()) {
      onToggle();
      return;
    }
    const row = ref.current?.closest('.strip');
    setSettling(true);
    row?.classList.add('settling');
    // Timer laufen bewusst auch weiter, falls die Zeile vorher verschwindet: ein Tipp geht nie verloren
    setTimeout(() => {
      if (row?.isConnected) {
        row.style.height = `${row.offsetHeight}px`;
        row.classList.add('row-out');
        void row.offsetHeight;
        row.style.height = '0px';
        row.style.opacity = '0';
      }
      setTimeout(
        () => {
          onToggle();
          // Bleibt die Zeile stehen (Serie in der Suche), sieht sie danach wieder normal aus
          setTimeout(() => {
            setSettling(false);
            if (!row) return;
            row.classList.remove('settling', 'row-out');
            row.style.height = '';
            row.style.opacity = '';
          }, 60);
        },
        row ? LEAVE_MS : 0
      );
    }, SETTLE_MS);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={handleClick}
      aria-label={label || (done ? 'Als offen markieren' : 'Abhaken')}
      aria-pressed={shownDone}
      className={`check relative z-10 flex min-h-[48px] w-[44px] shrink-0 items-start justify-start self-stretch ${big ? 'pt-[9px]' : 'pl-[2px] pt-[12px]'} ${className}`}
    >
      <Ring done={shownDone} size={big ? 26 : 22} />
    </button>
  );
}
