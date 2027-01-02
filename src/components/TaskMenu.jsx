import React, { useState } from 'react';
import Sheet from './ui/Sheet';
import DatePage, { Choice, QuickDays } from './ui/DatePage';
import { ActRow, Box } from './ui/Rows';
import { addDays, toISODate } from '../utils/dates';
import { LIST_NAMES, onDay, whenOf } from '../utils/today';

/**
 * Langer Druck auf eine Aufgabe: das Häufige, ohne sie zu öffnen. Dieselben Antworten wie bei „Wann“ in der Aufgabe,
 * jede gilt sofort und lässt sich zurücknehmen. Alles hier geht auch auf der Seite der Aufgabe.
 */
export default function TaskMenu({ task, day, onClose, onWhen, onNotOn, onMoveOnce, onDelete }) {
  const [asking, setAsking] = useState(false);
  if (!task) return null;
  const today = toISODate();
  const here = onDay(task, day);
  const when = whenOf(task, today);
  const word = day === today ? 'Heute' : 'Morgen';
  const act = (fn) => (value) => {
    onClose();
    fn(task, value);
  };
  const repeats = task.hasRecurrence;
  return (
    <>
      <Sheet open onClose={onClose} title={task.title} size="sm">
        <Box className="plain-box">
          {here && <Choice label={`${word} nicht`} onClick={() => act(onNotOn)(day)} />}
          {repeats ? (
            <>
              {!here && <Choice label={word} onClick={() => act(onWhen)(day)} />}
              <Choice label="Nur dieses Mal verschieben" onClick={() => setAsking(true)} />
            </>
          ) : (
            <>
              <QuickDays value={when} from={here ? addDays(day, 1) : day} onChoose={act(onWhen)} />
              <Choice label="Anderes Datum" onClick={() => setAsking(true)} />
              {when !== 'someday' && <Choice label={LIST_NAMES.someday} onClick={() => act(onWhen)('someday')} />}
            </>
          )}
        </Box>
        <Box className="plain-box mb-2 mt-3">
          <ActRow label="Aufgabe löschen" danger onClick={() => act(onDelete)()} />
        </Box>
      </Sheet>
      <DatePage
        open={asking}
        onClose={() => setAsking(false)}
        title={repeats ? 'Dieses Mal am' : 'Wann'}
        value={repeats || when === 'someday' ? '' : when}
        someday={repeats ? undefined : when === 'someday'}
        none={repeats ? '' : 'Kein Tag'}
        onChange={act(repeats ? onMoveOnce : onWhen)}
      />
    </>
  );
}
