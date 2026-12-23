import React, { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import DateField from './ui/DateField';
import LinkText from './ui/LinkText';
import { useKeyboard } from '../hooks/useKeyboard';
import { useDraft } from '../hooks/useDraft';
import TaskMeta from './TaskMeta';
import { dayInWords, parkPatch, projectPatch, projectText, startPatch, toISODate } from '../utils/dates';

/**
 * Dieselbe Liste im Eingang und beim Aufräumen.
 * Einträge einsortieren, einer nach dem anderen: häufige Antworten mit je einem Tipp
 * (Heute, Zu tun, Datum, Später), Seltenes hinter „Mehr“. Jede Entscheidung lässt sich zurücknehmen.
 */
export function InboxList({ tasks, onMove, onMakeImportant, onToggleDone, onSelectTask, onDeleteTask }) {
  const [chosenId, setChosenId] = useState(null);
  const [panel, setPanel] = useState(''); // '' | 'date' | 'more'
  const today = toISODate();

  const inboxTasks = tasks.filter((t) => t.status === 'inbox');
  // Aktiv ist der angetippte Streifen, sonst der oberste; nach jeder Entscheidung rückt der nächste nach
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
          <div key={task.id} className="strip">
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
              <p className="pointer-events-none flex min-h-[48px] min-w-0 flex-1 items-center py-2.5 pr-3 text-base leading-snug text-primary">
                <span className="min-w-0 break-words">
                  <LinkText text={task.title} />
                  <TaskMeta task={task} />
                </span>
              </p>
            </div>

            {isActive && (
              <div className="border-t border-subtle">
                <div className="flex flex-wrap text-sm font-semibold text-accent [&>button]:min-h-[48px] [&>button]:grow [&>button]:px-2 [&>button:hover]:bg-elevated [&>button+button]:border-l [&>button+button]:border-subtle">
                  <button
                    type="button"
                    onClick={() => {
                      setPanel('');
                      onMakeImportant(task, { status: 'next' });
                    }}
                  >
                    Heute
                  </button>
                  <button type="button" onClick={() => decide(task, { status: 'next' }, 'In „Zu tun“')}>
                    Zu tun
                  </button>
                  <button type="button" aria-expanded={panel === 'date'} onClick={() => setPanel(panel === 'date' ? '' : 'date')}>
                    Datum
                  </button>
                  <button type="button" onClick={() => decide(task, parkPatch(), 'In „Später“')}>
                    Später
                  </button>
                  <button
                    type="button"
                    aria-expanded={panel === 'more'}
                    onClick={() => setPanel(panel === 'more' ? '' : 'more')}
                  >
                    Mehr
                  </button>
                </div>

                {panel === 'date' && (
                  <div className="space-y-3.5 border-t border-subtle py-3.5">
                    <DateField
                      mode="pick"
                      label="Start"
                      value={task.startDate}
                      onChange={(d) => d && decide(task, { ...startPatch(task, d, today), status: 'next' }, `In „Zu tun“, Start ${dayInWords(d, today)}`)}
                    />
                    <DateField
                      mode="pick"
                      label="Fällig"
                      value={task.dueDate}
                      onChange={(d) => d && decide(task, { dueDate: d, status: 'next' }, `In „Zu tun“, fällig ${dayInWords(d, today)}`)}
                    />
                  </div>
                )}

                {panel === 'more' && (
                  <div className="flex flex-wrap border-t border-subtle text-sm font-semibold text-accent [&>button]:min-h-[48px] [&>button]:grow [&>button]:px-2 [&>button:hover]:bg-elevated [&>button+button]:border-l [&>button+button]:border-subtle">
                    <button type="button" onClick={() => decide(task, { status: 'waiting' }, 'In „Warten“')}>
                      Warten
                    </button>
                    <button type="button" onClick={() => decide(task, projectPatch(), projectText(task))}>
                      Projekt
                    </button>
                    <button type="button" onClick={() => onDeleteTask(task)} className="!text-danger">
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
          className="fixed inset-x-0 z-20 bg-canvas px-3 pb-3 pt-3 sm:static sm:bg-transparent sm:px-0"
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
