import React, { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import DateWords from './ui/DateWords';
import LinkText from './ui/LinkText';
import { useKeyboard } from '../hooks/useKeyboard';
import { useDraft } from '../hooks/useDraft';
import TaskMeta, { LIST_NAMES } from './TaskMeta';
import { dayInWords, parkPatch, projectPatch, projectText, startPatch, toISODate } from '../utils/dates';

/**
 * Dieselbe Liste im Eingang und beim Aufräumen.
 * Einträge einsortieren, einer nach dem anderen: häufige Antworten mit je einem Tipp
 * (Heute wichtig, Zu tun, Datum, Irgendwann), Seltenes hinter „Mehr“. Jede Entscheidung lässt sich zurücknehmen.
 */
export function InboxList({ tasks, onMove, onMakeImportant, onToggleDone, onSelectTask, onDeleteTask }) {
  const [chosenId, setChosenId] = useState(null);
  const [panel, setPanel] = useState(''); // '' | 'date' | 'more'
  const today = toISODate();

  const inboxTasks = tasks.filter((t) => t.status === 'inbox');
  // Aktiv ist die angetippte Zeile, sonst die oberste; nach jeder Entscheidung rückt die nächste nach
  const activeId = inboxTasks.some((t) => t.id === chosenId) ? chosenId : inboxTasks[0]?.id;

  const decide = (task, patch, message) => {
    setPanel('');
    onMove(task, patch, message);
  };

  return (
    <div className="rack">
      {inboxTasks.map((task) => {
        const isActive = task.id === activeId;
        return (
          <div key={task.id} className={`strip ${isActive ? 'strip-open' : ''}`}>
            <div className="relative flex items-stretch">
              <TaskCheck onToggle={() => onToggleDone(task)} label={`„${task.title}“ schon erledigt`} />
              <button
                type="button"
                onClick={() => {
                  if (isActive) onSelectTask(task);
                  else {
                    setPanel('');
                    setChosenId(task.id);
                  }
                }}
                aria-label={isActive ? `${task.title} öffnen` : `${task.title} einsortieren`}
                className="absolute inset-0"
              />
              <p className="strike pointer-events-none min-w-0 flex-1 break-words py-[11px] text-[1.0625rem] leading-snug text-primary">
                <LinkText text={task.title} />
                <TaskMeta task={task} />
              </p>
            </div>

            {isActive && (
              <div className="pb-1.5 pl-[44px]">
                <div className="words -mt-1.5">
                  <button
                    type="button"
                    className="word"
                    onClick={() => {
                      setPanel('');
                      onMakeImportant(task, { status: 'next' });
                    }}
                  >
                    Heute wichtig
                  </button>
                  <button type="button" className="word" onClick={() => decide(task, { status: 'next' }, 'In „Zu tun“')}>
                    Zu tun
                  </button>
                  <button type="button" className="word" aria-expanded={panel === 'date'} onClick={() => setPanel(panel === 'date' ? '' : 'date')}>
                    Tag oder Frist
                  </button>
                  <button type="button" className="word" onClick={() => decide(task, parkPatch(), `In „${LIST_NAMES.someday}“`)}>
                    {LIST_NAMES.someday}
                  </button>
                  <button type="button" className="word" aria-expanded={panel === 'more'} onClick={() => setPanel(panel === 'more' ? '' : 'more')}>
                    Mehr
                  </button>
                </div>

                {panel === 'date' &&
                  [
                    { label: 'Tag', key: 'startDate', patch: (d) => startPatch(task, d, today), text: (d) => `für ${dayInWords(d, today)}` },
                    { label: 'Frist', key: 'dueDate', patch: (d) => ({ dueDate: d }), text: (d) => `Frist ${dayInWords(d, today)}` }
                  ].map(({ label, key, patch, text }) => (
                    <div key={key} role="group" aria-label={label}>
                      <p className="mt-1 text-sm text-muted">{label}</p>
                      <div className="words -mt-1">
                        <DateWords label={label} value={task[key]} onChange={(d) => decide(task, { ...patch(d), status: 'next' }, `In „Zu tun“, ${text(d)}`)} />
                      </div>
                    </div>
                  ))}

                {panel === 'more' && (
                  <div className="words -mt-1">
                    <button type="button" className="word" onClick={() => onSelectTask(task)}>
                      Bearbeiten
                    </button>
                    <button type="button" className="word" onClick={() => decide(task, { status: 'waiting' }, 'In „Warten“')}>
                      Warten
                    </button>
                    <button type="button" className="word" onClick={() => decide(task, projectPatch(), projectText(task))}>
                      Projekt
                    </button>
                    <button type="button" className="word !text-danger" onClick={() => onDeleteTask(task)}>
                      Löschen
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function InboxView({ tasks, inputRef, onAddTask, ...listProps }) {
  const [text, setText] = useDraft('eingang');
  const ownRef = useRef(null);
  const captureRef = inputRef || ownRef;
  const keyboard = useKeyboard();

  const captureFocused = Boolean(keyboard.focusedEl) && keyboard.focusedEl === captureRef.current;
  const hideCapture = keyboard.open && !captureFocused;

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAddTask({ title: text, status: 'inbox' });
    setText('');
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-4">
      {tasks.some((t) => t.status === 'inbox') ? (
        <InboxList tasks={tasks} {...listProps} />
      ) : (
        <p className="text-[0.9375rem] text-secondary">Hier ist nichts. Schreib unten auf, was dir einfällt.</p>
      )}

      {/* Eingabe in der Daumenzone; mehrere Gedanken nacheinander, ohne dass etwas zugeht */}
      {!hideCapture && (
        <div
          className="fixed inset-x-0 z-20 bg-surface px-[20px] pb-2.5 pt-2.5 sm:static sm:px-0"
          style={{ bottom: captureFocused ? keyboard.inset : 'calc(4rem + env(safe-area-inset-bottom))' }}
        >
          <form onSubmit={submit} className="flex items-center gap-2">
            <input
              ref={captureRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Was ist zu tun?"
              aria-label="Neuer Eintrag für den Eingang"
              enterKeyHint="send"
              className="input"
            />
            <button type="submit" disabled={!text.trim()} aria-label="In den Eingang" className="btn btn-primary w-[48px] shrink-0 px-0">
              <ArrowUp className="h-5 w-5" strokeWidth={2.2} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
