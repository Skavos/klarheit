import React, { useId } from 'react';
import { CalendarDays, X } from 'lucide-react';
import Chip, { ChipRow } from './Chip';
import { formatDate, quickDates, toISODate } from '../../utils/dates';

/**
 * Datumsauswahl ohne englischen Platzhalter („dd . mm . yyyy“):
 * 1-Tap-Chips (Heute / Morgen / Nächste Woche) + deutsch beschrifteter Kalender-Chip.
 * Der native Picker liegt unsichtbar über dem Kalender-Chip.
 */
export default function DateField({
  label,
  value = '',
  onChange,
  clearable = true,
  pickLabel = 'Datum wählen',
  className = ''
}) {
  const id = useId();
  const today = toISODate();
  const quick = quickDates(today);
  const isQuick = quick.some((q) => q.value === value);
  const showCustom = Boolean(value) && !isQuick;

  return (
    <div className={className} role="group" aria-labelledby={label ? `${id}-label` : undefined}>
      {label && (
        <span id={`${id}-label`} className="field-label">
          {label}
        </span>
      )}
      <ChipRow>
        {quick.map((q) => (
          <Chip key={q.id} active={value === q.value} onClick={() => onChange(value === q.value && clearable ? '' : q.value)}>
            {q.label}
          </Chip>
        ))}
        <span className={`chip ${showCustom ? 'chip-active' : ''} relative overflow-hidden`}>
          <CalendarDays className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} aria-hidden="true" />
          <span>{showCustom ? formatDate(value, { weekday: true }) : pickLabel}</span>
          <input
            type="date"
            aria-label={label ? `${label}: ${pickLabel}` : pickLabel}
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
        </span>
        {clearable && value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={label ? `${label} entfernen` : 'Datum entfernen'}
            className="tap inline-flex min-h-[36px] w-9 items-center justify-center rounded-lg text-secondary hover:bg-elevated hover:text-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        )}
      </ChipRow>
    </div>
  );
}
