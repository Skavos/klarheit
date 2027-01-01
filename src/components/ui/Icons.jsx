import React from 'react';

/** Strichstärke der Lucide-Zeichen, überall gleich */
export const STROKE = 1.9;

/** Die Fahne heißt Frist und sonst nichts. Das Einzige in Orange. */
export function Flag({ size = 14 }) {
  return (
    <svg className="flag shrink-0" width={size} height={size} viewBox="0 0 24 24" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 22V3.5h13.2c.6 0 .9.7.6 1.2L16 9l2.8 4.3c.3.5 0 1.2-.6 1.2H5" />
    </svg>
  );
}

/** Kalenderblatt mit der Zahl des Tages, den die erste Seite zeigt */
export function DaySign({ day, size = 25 }) {
  return (
    <svg className="day-sign shrink-0" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3.5" width="18" height="18" rx="5" />
      <text x="12" y="16.4" textAnchor="middle">
        {Number(day.slice(8))}
      </text>
    </svg>
  );
}

/** Kreis eines Projekts: wie viel davon schon fertig ist. Zum Abhaken ist er nicht, darum ohne Haken. */
export function Pie({ part = 0 }) {
  const p = Math.min(0.999, Math.max(0, part));
  const x = (12 + 6.5 * Math.sin(2 * Math.PI * p)).toFixed(2);
  const y = (12 - 6.5 * Math.cos(2 * Math.PI * p)).toFixed(2);
  return (
    <svg className="pie shrink-0" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle className="pie-rest" cx="12" cy="12" r="6.5" />
      {p > 0 && <path d={`M12 12V5.5A6.5 6.5 0 ${p > 0.5 ? 1 : 0} 1 ${x} ${y}Z`} />}
    </svg>
  );
}
