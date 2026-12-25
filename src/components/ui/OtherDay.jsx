import React from 'react';

/** „Anderer Tag“: ein Wort, das gleich den Kalender des Handys öffnet. */
export default function OtherDay({ task, onChange }) {
  return (
    <span className="word relative">
      Anderer Tag
      <input
        type="date"
        aria-label={`Anderer Tag für „${task.title}“`}
        value={task.startDate || ''}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.();
          } catch {
            /* Browser ohne showPicker: der Fokus genügt */
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </span>
  );
}
