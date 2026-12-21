import React, { useId } from 'react';

/** Permanentes Label über jedem Feld. children: (id) => Element oder Element. */
export default function Field({ label, hint, children, className = '' }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {typeof children === 'function' ? children(id) : children}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}
