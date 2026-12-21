import React, { useState } from 'react';
import { Check } from 'lucide-react';

const SETTLE_MS = 280;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Abhak-Kasten (48 px Trefferfläche, Rahmen ≥ 3:1).
 * Beim Abhaken füllt sich der Kasten sofort sichtbar mit Haken; erst danach verschwindet die Zeile —
 * man sieht, dass es geklappt hat. Bei „Bewegung reduzieren“ ohne Verzögerung.
 */
export default function TaskCheck({ done = false, onToggle, label, className = '' }) {
  const [settling, setSettling] = useState(false);
  const shownDone = done || settling;

  const handleClick = () => {
    if (settling) return;
    if (done || reducedMotion()) {
      onToggle();
      return;
    }
    setSettling(true);
    // Timer läuft bewusst auch weiter, falls die Zeile vorher verschwindet: ein Tipp geht nie verloren
    setTimeout(() => {
      setSettling(false);
      onToggle();
    }, SETTLE_MS);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label || (done ? 'Als offen markieren' : 'Abhaken')}
      aria-pressed={shownDone}
      className={`group relative z-10 flex min-h-[48px] w-[48px] shrink-0 items-center justify-center self-stretch ${className}`}
    >
      <span
        className={`flex h-[22px] w-[22px] items-center justify-center rounded-[3px] border-2 transition-colors ${
          shownDone ? 'border-focus bg-focus text-on-accent' : 'border-strong group-hover:border-primary'
        } ${settling ? 'check-pop' : ''}`}
      >
        {shownDone && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
  );
}
