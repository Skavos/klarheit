import React, { useRef, useState } from 'react';
import { ArrowUp, MoreHorizontal } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import DateField from './ui/DateField';
import LinkText from './ui/LinkText';
import { useKeyboard } from '../hooks/useKeyboard';
import { formatDate, toISODate } from '../utils/dates';

/**
 * Inbox: eine Entscheidung zur Zeit. Vier häufige Antworten mit je einem Tipp (Heute, Zu tun, Datum, Später),
 * Seltenes hinter „Mehr“. Jede Entscheidung lässt sich zurücknehmen.
 */
export default function InboxView({ tasks, inputRef, onAddTask, onMove, onMakeImportant, onToggleDone, onSelectTask, onDeleteTask }) {
  const [text, setText] = useState('');
  const [chosenId, setChosenId] = useState(null);
  const [panel, setPanel] = useState(''); // '' | 'date' | 'more' | 'waiting'
  const [waitingFor, setWaitingFor] = useState('');
  const ownRef = useRef(null);
  const captureRef = inputRef || ownRef;
  const keyboard = useKeyboard();
  const today = toISODate();

  const inboxTasks = tasks.filter((t) => t.status === 'inbox');
  // Aktiv ist der angetippte Streifen, sonst der oberste; nach jeder Entscheidung rückt der nächste nach
  const activeId = inboxTasks.some((t) => t.id === chosenId) ? chosenId : inboxTasks[0]?.id;

  const captureFocused = Boolean(keyboard.focusedEl) && keyboard.focusedEl === captureRef.current;
  const hideCapture = keyboard.open && !captureFocused;

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAddTask({ title: text, status: 'inbox' });
    setText('');
  };

  const decide = (task, patch, message) => {
    setPanel('');
    setWaitingFor('');
    onMove(task, patch, message);
  };

  const moreItem = 'flex min-h-[48px] w-full items-center text-left text-[0.9375rem] hover:bg-elevated';

  return (
    <div className="space-y-6 pb-20 sm:pb-4">
      {inboxTasks.length === 0 ? (
        <p className="text-[0.9375rem] text-secondary">Hier ist nichts. Schreib unten auf, was dir einfällt.</p>
      ) : (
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
                    aria-label={isActive ? `${task.title} bearbeiten` : `${task.title} einsortieren`}
                    className="absolute inset-0"
                  />
                  <p className="pointer-events-none flex min-h-[48px] min-w-0 flex-1 items-center py-2.5 pr-3 text-base leading-snug text-primary">
                    <span className="min-w-0 break-words">
                      <LinkText text={task.title} />
                    </span>
                  </p>
                </div>

                {isActive && (
                  <div className="border-t border-subtle">
                    <div className="flex flex-wrap text-sm font-semibold text-accent [&>button]:min-h-[48px] [&>button]:grow [&>button]:px-2 [&>button:hover]:bg-elevated [&>button+button]:border-l [&>button+button]:border-subtle">
                      <button type="button" onClick={() => onMakeImportant(task)}>
                        Heute
                      </button>
                      <button type="button" onClick={() => decide(task, { status: 'next' }, 'In „Zu tun“')}>
                        Zu tun
                      </button>
                      <button type="button" aria-expanded={panel === 'date'} onClick={() => setPanel(panel === 'date' ? '' : 'date')}>
                        Datum
                      </button>
                      <button type="button" onClick={() => decide(task, { status: 'someday' }, 'In „Später“')}>
                        Später
                      </button>
                      <button
                        type="button"
                        aria-label="Mehr"
                        aria-expanded={panel === 'more'}
                        onClick={() => setPanel(panel === 'more' ? '' : 'more')}
                        className="flex min-w-[48px] items-center justify-center text-secondary"
                      >
                        <MoreHorizontal className="h-5 w-5" strokeWidth={2} />
                      </button>
                    </div>

                    {panel === 'date' && (
                      <div className="space-y-2 border-t border-subtle py-3.5">
                        <p className="text-sm text-secondary">Taucht erst an diesem Tag auf:</p>
                        <DateField
                          mode="pick"
                          skipToday
                          onChange={(d) => {
                            if (d)
                              decide(
                                task,
                                { status: 'next', startDate: d > today ? d : '' },
                                d > today ? `Kommt ${formatDate(d, { relative: true, weekday: true }).replace('Morgen', 'morgen')}` : 'In „Zu tun“'
                              );
                          }}
                        />
                      </div>
                    )}

                    {panel === 'more' && (
                      <div className="divide-y divide-subtle border-t border-subtle">
                        <button type="button" className={moreItem} onClick={() => setPanel('waiting')}>
                          Ich warte auf jemanden
                        </button>
                        <button type="button" className={moreItem} onClick={() => decide(task, { status: 'projects' }, 'Projekt angelegt')}>
                          Braucht mehrere Schritte (Projekt)
                        </button>
                        <button type="button" className={`${moreItem} text-danger`} onClick={() => onDeleteTask(task)}>
                          Löschen
                        </button>
                      </div>
                    )}

                    {panel === 'waiting' && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          decide(task, { status: 'waiting', waitingFor: waitingFor.trim() }, 'In „Warten“');
                        }}
                        className="flex items-center gap-2 border-t border-subtle py-3.5"
                      >
                        <input
                          type="text"
                          value={waitingFor}
                          onChange={(e) => setWaitingFor(e.target.value)}
                          placeholder="Auf wen oder was?"
                          aria-label="Auf wen oder was wartest du?"
                          enterKeyHint="done"
                          autoFocus
                          className="input"
                        />
                        <button type="submit" className="btn btn-primary shrink-0">
                          Ablegen
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
              placeholder="Was hast du im Kopf?"
              aria-label="Neuer Eintrag für die Inbox"
              enterKeyHint="send"
              className="input"
            />
            <button type="submit" disabled={!text.trim()} aria-label="In die Inbox" className="btn btn-primary w-[48px] shrink-0 px-0">
              <ArrowUp className="h-5 w-5" strokeWidth={2.2} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
