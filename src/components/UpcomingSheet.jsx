import React, { useMemo } from 'react';
import Sheet from './ui/Sheet';
import { DayList } from './ui/Calendar';
import { toISODate, addDays, buildDays, tasksOnDay } from '../utils/dates';

/** „Nächste Tage“: ab morgen eine Woche, Termine und Aufgaben zusammen. */
export default function UpcomingSheet({ open, onClose, tasks, events, nextcloud, onSelectEvent, onSelectTask }) {
  const today = toISODate();
  const days = useMemo(() => {
    if (!open) return [];
    const hidden = nextcloud?.hiddenCalendars || [];
    const visible = events.filter((e) => !hidden.includes(e.calendarHref));
    return buildDays(visible, addDays(today, 1), 7).map((d) => ({ ...d, tasks: tasksOnDay(tasks, d.date) }));
  }, [open, events, tasks, nextcloud?.hiddenCalendars, today]);

  return (
    <Sheet open={open} onClose={onClose} title="Nächste Tage" size="lg">
      <DayList
        days={days}
        onSelectEvent={onSelectEvent}
        onSelectTask={onSelectTask}
        showCalendarName={(nextcloud?.calendars || []).length > 1}
      />
    </Sheet>
  );
}
