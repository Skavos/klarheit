import React, { useId } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { formatDate, quickDates, toISODate } from '../../utils/dates';

/**
 * Ruhige Datumsauswahl:
 * - EIN neutrales Feld zeigt das gewählte Datum auf Deutsch („Morgen, Mo., 21. Dez.“) —
 *   kein englischer Platzhalter, keine Signalfarbe.
 * - Darunter dezente 1-Tap-Abkürzungen (Heute / Morgen / Nächste Woche) ohne Aktiv-Hervorhebung.
 * - Der native Picker liegt unsichtbar über dem Feld.
 * mode="pick": Feld entfällt, die Abkürzungen lösen sofort aus (z. B. „Planen“ bei Überfälligem).
 */
export default function DateField({
  label,
  value = '',
  onChange,
  clearable = true,
  placeholder = 'Kein Datum',
  mode = 'field',
  className = ''
}) {
  const id = useId();
  const today = toISODate();
  const quick = quickDates(today);

  const relative = value ? formatDate(value, { relative: true }) : '';
  const full = value ? formatDate(value, { weekday: true }) : '';
  const display = !value ? placeholder : relative !== full && !/^\d/.test(relative) ? `${relative}, ${full}` : full;

  const picker = (
    <input
      type="date"
      aria-label={label ? `${label}: Datum im Kalender wählen` : 'Datum im Kalender wählen'}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker?.();
        } catch {
          /* Browser ohne showPicker → nativer Fokus genügt */
        }
      }}
      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
    />
  );

  const shortcut = (q) => (
    <button
      key={q.id}
      type="button"
      onClick={() => onChange(q.value)}
      className="tap inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs text-secondary transition-colors hover:bg-elevated hover:text-primary"
    >
      {q.label}
    </button>
  );

  return (
    <div className={className} role="group" aria-labelledby={label ? `${id}-label` : undefined}>
      {label && (
        <span id={`${id}-label`} className="field-label">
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
              className="absolute right-0 top-0 z-10 flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:text-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.8} />
            </button>
          )}
        </div>
      )}

      <div className={`flex flex-wrap items-center gap-x-1 gap-y-2 ${mode === 'field' ? '-ml-2.5 mt-1' : '-ml-2.5'}`}>
        {quick.map(shortcut)}
        {mode === 'pick' && (
          <span className="tap relative inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs text-secondary hover:bg-elevated hover:text-primary">
            <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            Anderes Datum
            {picker}
          </span>
        )}
      </div>
    </div>
  );
}
