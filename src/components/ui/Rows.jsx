import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import DateField from './DateField';
import AutoTextarea from './AutoTextarea';
import { useReveal } from '../../hooks/useReveal';
import { formatDate } from '../../utils/dates';

/*
 * Angaben einer Aufgabe als Zeilen: links der Name, rechts der Wert, Tippen ändert ihn.
 * Erfassen, Aufgabe und Projekt benutzen dieselben Zeilen in derselben Reihenfolge.
 */
const row = 'flex min-h-[48px] w-full items-center justify-between gap-4 text-left';
const name = 'shrink-0 text-[0.9375rem] text-secondary';

export function Rows({ children }) {
  return <div className="rack">{children}</div>;
}

/** 'Morgen, Mi., 23. Dez.' · 'Fr., 8. Jan.' */
export function dateLabel(value) {
  if (!value) return '';
  const full = formatDate(value, { weekday: true });
  const relative = formatDate(value, { relative: true });
  return /^\d/.test(relative) ? full : `${relative}, ${full}`;
}

export function DateRow({ label, value, onChange, clearable = true, empty = 'Kein Datum', hint = '' }) {
  const [open, setOpen] = useState(false);
  const panelRef = useReveal(open);
  return (
    <div className="strip" role="group" aria-label={label}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`${row} hover:bg-elevated`}>
        <span className={name}>{label}</span>
        <span className={`flex min-w-0 items-center gap-2 text-right text-base tabular-nums ${value ? 'font-semibold text-primary' : 'text-muted'}`}>
          <span className="min-w-0 break-words">{value ? dateLabel(value) : empty}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={2} aria-hidden="true" />
        </span>
      </button>
      {hint && <p className="pb-2.5 text-sm leading-snug text-secondary">{hint}</p>}
      {open && (
        <div ref={panelRef} className="pb-3.5 pt-1">
          <DateField
            mode="pick"
            label={label}
            hideLabel
            value={value}
            onChange={(d) => {
              if (!d) return;
              setOpen(false);
              onChange(d);
            }}
            onClear={
              clearable && value
                ? () => {
                    setOpen(false);
                    onChange('');
                  }
                : undefined
            }
          />
        </div>
      )}
    </div>
  );
}

export function SelectRow({ label, value, options, onChange, hint = '' }) {
  const id = useId();
  return (
    <div className="strip">
      <div className={`${row} relative hover:bg-elevated`}>
        <label htmlFor={id} className={name}>
          {label}
        </label>
        <span className={`flex min-w-0 items-center gap-2 text-right text-base ${value ? 'font-semibold text-primary' : 'text-muted'}`} aria-hidden="true">
          <span className="min-w-0 break-words">{options.find((o) => o.value === value)?.label}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
        </span>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&>option]:bg-surface [&>option]:text-primary">
          {options.map((o) => (
            <option key={o.value || 'none'} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {hint && <p className="pb-2.5 text-sm leading-snug text-secondary">{hint}</p>}
    </div>
  );
}

/** Kurzer Text: steht direkt in der Zeile, bricht bei Bedarf um. Linksbündig mit Luft, sonst schneidet der Rahmen beim Schreiben Buchstaben ab. */
export function TextRow({ label, value, placeholder, onChange }) {
  const id = useId();
  return (
    <div className="strip">
      <div className={`${row} hover:bg-elevated`}>
        <label htmlFor={id} className={name}>
          {label}
        </label>
        <AutoTextarea
          id={id}
          singleLine
          value={value}
          onChange={onChange}
          onEnter={(e) => e.currentTarget.blur()}
          placeholder={placeholder}
          className="min-w-0 flex-1 resize-none bg-transparent px-2.5 py-3 text-base font-semibold leading-snug text-primary placeholder:font-normal placeholder:text-muted"
        />
      </div>
    </div>
  );
}

export function SwitchRow({ label, checked, onChange }) {
  return (
    <div className="strip">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={`${row} hover:bg-elevated`}>
        <span className={`min-w-0 flex-1 !shrink text-left ${checked ? 'text-[0.9375rem] font-semibold text-primary' : name}`}>{label}</span>
        <span
          aria-hidden="true"
          className={`flex h-7 w-12 shrink-0 items-center rounded-full border-2 p-[3px] ${checked ? 'justify-end border-focus bg-focus' : 'justify-start border-strong'}`}
        >
          <span className={`h-full w-[18px] rounded-full ${checked ? 'bg-surface' : 'bg-[var(--border-strong)]'}`} />
        </span>
      </button>
    </div>
  );
}
