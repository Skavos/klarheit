import React, { useEffect, useMemo } from 'react';
import Sheet from './ui/Sheet';
import { DayList } from './ui/Calendar';
import { toISODate, addDays, buildDays, DAYS_AHEAD } from '../utils/dates';
import { tasksOnDay } from '../utils/today';

/** „Nächste Tage“: ab morgen knapp zwei Wochen, so weit wie Termine geladen sind, Termine und Aufgaben zusammen, aufgeschlagen beim angetippten Tag. */
export default function UpcomingSheet({ open, day, onClose, tasks, events, nextcloud, onSelectEvent, onSelectTask, onAdd }) {
  const today = toISODate();
  const days = useMemo(() => {
    if (!open) return [];
    return buildDays(events, addDays(today, 1), DAYS_AHEAD).map((d) => ({ ...d, tasks: tasksOnDay(tasks, d.date, today) }));
  }, [open, events, tasks, today]);

  useEffect(() => {
    if (open && day) document.getElementById(`tag-${day}`)?.scrollIntoView({ block: 'start' });
  }, [open, day]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Nächste Tage"
      size="lg"
    >
      <DayList
        days={days}
        onSelectEvent={onSelectEvent}
        onSelectTask={onSelectTask}
        onAdd={onAdd}
        showCalendarName={(nextcloud?.calendars || []).length > 1}
      />
      <p className="border-t border-subtle pt-3 text-sm text-secondary">Spätere Termine erscheinen, sobald sie näher rücken.</p>
    </Sheet>
  );
}
