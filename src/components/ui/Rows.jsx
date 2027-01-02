import React, { useId, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import AutoTextarea from './AutoTextarea';
import DatePage from './DatePage';
import { Flag, STROKE } from './Icons';
import { dayLabel, dayWords, toISODate } from '../../utils/dates';
import { LIST_NAMES } from '../../utils/today';

/*
 * Angaben als Zeilen in einer Gruppe: links Zeichen und Name, rechts der Wert, ein Tipp ändert ihn.
 * Aufgabe, Projekt und Termin benutzen dieselben Zeilen, beim Anlegen wie beim Bearbeiten.
 */
export function Box({ className = '', children, ...rest }) {
  return (
    <div className={`box ${className}`} {...rest}>
      {children}
    </div>
  );
}

/** Zeichen links: eines von Lucide oder 'flag', die orange Fahne für die Frist */
function Lead({ icon: Icon }) {
  if (!Icon) return null;
  return <span className="lead">{Icon === 'flag' ? <Flag size={20} /> : <Icon size={20} strokeWidth={STROKE} aria-hidden="true" />}</span>;
}

const Hint = ({ children }) => (children ? <p className="note -mt-1.5 pb-3 pl-[var(--lead)]">{children}</p> : null);

/**
 * Ein Datum.  someday   nur bei „Wann“: ob sie in „Irgendwann“ liegt
 *             gone      Vergangenes heißt „War Samstag“, sonst läse es sich wie der nächste
 */
export function DateRow({ icon, label, value, onChange, clearable = true, empty, none, hint = '', min, someday, gone = false }) {
  const [open, setOpen] = useState(false);
  const today = toISODate();
  const past = gone && value && value < today;
  const text = someday ? LIST_NAMES.someday : value ? (past ? `War ${dayWords(value, today)}` : dayLabel(value, today)) : empty;
  const look = icon === 'flag' && value && value <= today ? 'hot' : someday || (value && !past) ? 'value-set' : '';
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)} className="field press">
        <Lead icon={icon} />
        <span className="shrink-0">{label}</span>
        <span className={`value ${look}`}>{text}</span>
        <ChevronRight size={16} strokeWidth={2} className="ml-1.5 shrink-0 text-muted" aria-hidden="true" />
      </button>
      <Hint>{hint}</Hint>
      <DatePage open={open} onClose={() => setOpen(false)} title={label} value={someday ? '' : value} someday={someday} min={min} none={clearable ? none : ''} onChange={onChange} />
    </div>
  );
}

export function SelectRow({ icon, label, value, options, onChange, hint = '' }) {
  const id = useId();
  return (
    <div>
      <div className="field">
        <Lead icon={icon} />
        <label htmlFor={id} className="shrink-0">
          {label}
        </label>
        <span className={`value ${value ? 'value-set' : ''}`} aria-hidden="true">
          {options.find((o) => o.value === value)?.label}
        </span>
        <ChevronDown size={16} strokeWidth={2} className="ml-1.5 shrink-0 text-muted" aria-hidden="true" />
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&>option]:bg-surface [&>option]:text-primary">
          {options.map((o) => (
            <option key={o.value || 'none'} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <Hint>{hint}</Hint>
    </div>
  );
}

/** Kurzer Text: steht direkt in der Zeile und bricht bei Bedarf um */
export function TextRow({ icon, label, value, placeholder, onChange }) {
  const id = useId();
  return (
    <div className="field">
      <Lead icon={icon} />
      <label htmlFor={id} className="shrink-0">
        {label}
      </label>
      <AutoTextarea
        id={id}
        singleLine
        value={value}
        onChange={onChange}
        onEnter={(e) => e.currentTarget.blur()}
        placeholder={placeholder}
        className={`value resize-none bg-transparent py-2 ${value ? 'value-set' : ''}`}
      />
    </div>
  );
}

export function TimeRow({ icon, label, value, onChange }) {
  const id = useId();
  return (
    <div className="field">
      <Lead icon={icon} />
      <label htmlFor={id} className="shrink-0">
        {label}
      </label>
      <input id={id} type="time" required value={value} onChange={(e) => onChange(e.target.value)} className="-my-[5px] ml-auto h-[50px] shrink-0 border-0 bg-transparent p-0 text-right font-[550] tabular-nums text-primary" />
    </div>
  );
}

/** Nur zum Lesen */
export function InfoRow({ icon, label, value, children }) {
  return (
    <div className="field">
      <Lead icon={icon} />
      <span className="shrink-0">{label}</span>
      <span className="value value-set break-words tabular-nums">{children || value}</span>
    </div>
  );
}

export function SwitchRow({ icon, label, checked, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="field press">
      <Lead icon={icon} />
      <span className="min-w-0 flex-1">{label}</span>
      <span aria-hidden="true" className="switch">
        <span />
      </span>
    </button>
  );
}

/** Eine Zeile, die etwas tut, in einer Gruppe */
export function ActRow({ icon, label, onClick, danger = false, disabled = false, children }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`field press font-semibold disabled:text-muted ${danger ? 'text-danger [&>.lead]:text-danger' : 'text-accent [&>.lead]:text-inherit'}`}>
      <Lead icon={icon} />
      <span className="min-w-0 flex-1">{label}</span>
      {children}
    </button>
  );
}
