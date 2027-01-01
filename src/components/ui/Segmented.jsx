import React from 'react';

/** Umschalter: eine von wenigen Möglichkeiten (Aufgabe oder Termin, Automatisch, Hell oder Dunkel). */
export default function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="segments">
      {options.map((opt) => (
        <button key={opt.value} type="button" role="radio" aria-checked={opt.value === value} onClick={() => onChange(opt.value)} className={opt.value === value ? 'segment segment-on' : 'segment'}>
          {opt.label}
        </button>
      ))}
    </div>
  );
}
