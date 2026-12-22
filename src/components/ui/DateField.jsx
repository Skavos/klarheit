import React, { useId } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { formatDate, quickDates, toISODate } from '../../utils/dates';

/**
 * Ruhige Datumsauswahl:
 * - EIN neutrales Feld zeigt das gewählte Datum auf Deutsch („Morgen, Mo., 21. Dez.“) —
 *   kein englischer Platzhalter, keine Signalfarbe.
 * - Darunter 1-Tap-Abkürzungen (Heute / Morgen / Montag).
 * - Der native Picker liegt unsichtbar über dem Feld.
 * mode="pick": Feld entfällt, die Abkürzungen lösen sofort aus (Verschieben, Start und Fällig als Zeile).
 */
export default function DateField({
  label,
  value = '',
  onChange,
  clearable = true,
  placeholder = 'Kein Datum',
  mode = 'field',
  skipToday = false,
  min,
  shortcuts = true,
  hideLabel = false,
  onClear,
  className = ''
}) {
  const id = useId();
  const today = toISODate();
  const quick = quickDates(today).filter((q) => !(skipToday && q.id === 'today'));

  const relative = value ? formatDate(value, { relative: true }) : '';
  const full = value ? formatDate(value, { weekday: true }) : '';
  const display = !value ? placeholder : relative !== full && !/^\d/.test(relative) ? `${relative}, ${full}` : full;

  const picker = (
    <input
      type="date"
      aria-label={label ? `${label}: Datum im Kalender wählen` : 'Datum im Kalender wählen'}
      value={value || ''}
      min={min}
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker?.();
        } catch {
          /* Browser ohne showPicker → nativer Fokus genügt */
        }
      }}
      className={`absolute left-0 w-full cursor-pointer opacity-0 ${mode === 'pick' ? '-top-[5px] z-10 h-12' : 'top-0 h-full'}`}
    />
  );

  const shortcut = (q) => (
    <button
      key={q.id}
      type="button"
      onClick={() => onChange(q.value)}
      aria-pressed={value ? value === q.value : undefined}
      className={`chip ${mode === 'pick' ? '!px-2.5' : ''} ${value === q.value ? 'chip-active' : ''}`}
    >
      {q.label}
    </button>
  );

  return (
    <div className={className} role="group" aria-labelledby={label ? `${id}-label` : undefined}>
      {label && (
        <span id={`${id}-label`} className={hideLabel ? 'sr-only' : 'field-label'}>
          {label}
        </span>
      )}

      {mode === 'field' && (
        <div className="relative">
          <div className="input flex items-center gap-2.5 pr-12">
            <CalendarDays className="h-4 w-4 shrink-0 text-secondary" strokeWidth={1.7} aria-hidden="true" />
            <span className={`truncate tabular-nums ${value ? 'text-primary' : 'text-muted'}`}>{display}</span>
          </div>
          {picker}
          {clearable && value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label={label ? `${label} entfernen` : 'Datum entfernen'}
              className="absolute right-0 top-0 z-10 flex h-12 w-[48px] items-center justify-center rounded-lg text-secondary hover:text-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.8} />
            </button>
          )}
        </div>
      )}

      {shortcuts && <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-2 ${mode === 'field' ? 'mt-2' : ''}`}>
        {quick.map(shortcut)}
        {mode === 'pick' && (
          <span className="chip relative !px-2.5">
            Datum
            {picker}
          </span>
        )}
        {onClear && (
          <button type="button" onClick={onClear} className="btn btn-sm btn-ghost">
            Entfernen
          </button>
        )}
      </div>}
    </div>
  );
}
