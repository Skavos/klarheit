import React, { useEffect, useMemo } from 'react';
import Sheet from './ui/Sheet';
import { DayList } from './ui/Calendar';
import { toISODate, addDays, buildDays, tasksOnDay } from '../utils/dates';

/** „Nächste Tage“: ab morgen eine Woche, Termine und Aufgaben zusammen, aufgeschlagen beim angetippten Tag. */
export default function UpcomingSheet({ open, day, onClose, tasks, events, nextcloud, onSelectEvent, onSelectTask, onPlanWeek }) {
  const today = toISODate();
  const days = useMemo(() => {
    if (!open) return [];
    return buildDays(events, addDays(today, 1), 7).map((d) => ({ ...d, tasks: tasksOnDay(tasks, d.date) }));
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
      footer={
        <button type="button" onClick={onPlanWeek} className="btn btn-secondary w-full">
          Woche planen
        </button>
      }
    >
      <DayList
        days={days}
        activeDate={day}
        onSelectEvent={onSelectEvent}
        onSelectTask={onSelectTask}
        showCalendarName={(nextcloud?.calendars || []).length > 1}
      />
    </Sheet>
  );
}
