import React, { useId } from 'react';

/** Name über einem Eingabefeld, für die Zugangsdaten in den Einstellungen. children: (id) => Feld */
export default function Field({ label, children }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label block px-4 pb-1.5">
        {label}
      </label>
      {children(id)}
    </div>
  );
}
