import React, { useRef, useState } from 'react';

const SETTLE_MS = 340;
const LEAVE_MS = 200;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Der Kreis selbst: offen leer, erledigt gefüllt mit Haken */
function Ring({ done = false, size = 24 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`tick shrink-0 overflow-visible ${done ? 'tick-done' : ''}`}>
      <circle className="fill" cx="12" cy="12" r="11.9" />
      <circle cx="12" cy="12" r="11.2" strokeWidth="1.6" />
      <path d="M7.5 12.4l3.1 3.1 6-6.5" />
    </svg>
  );
}

/**
 * Abhaken (48 px Trefferfläche, Umriss ≥ 3:1).
 * Der Kreis füllt sich sofort und der Titel wird durchgestrichen; erst danach klappt die Zeile zu.
 * Man sieht, dass es geklappt hat und was es war. Bei „Bewegung reduzieren“ ohne Verzögerung.
 */
export default function TaskCheck({ done = false, onToggle, label, className = '' }) {
  const [settling, setSettling] = useState(false);
  const ref = useRef(null);
  const shownDone = done || settling;

  const handleClick = () => {
    if (settling) return;
    if (done || reducedMotion()) {
      onToggle();
      return;
    }
    const row = ref.current?.closest('.row');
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
      className={`check relative z-10 flex min-h-[48px] w-[var(--lead)] shrink-0 items-start self-stretch pl-px pt-[12px] ${className}`}
    >
      <Ring done={shownDone} />
    </button>
  );
}
