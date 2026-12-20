import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, CalendarClock, Clock, FolderKanban, Archive, Trash2 } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Field from './ui/Field';
import LinkText from './ui/LinkText';
import Chip, { ChipRow } from './ui/Chip';
import { useKeyboard } from '../hooks/useKeyboard';
import { addDays, toISODate } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const COMMIT_LABEL = {
  next: 'In „Nächste“',
  planned: 'Planen',
  waiting: 'Auf „Warten“ setzen'
};

export default function InboxView({ tasks, onAddTask, onUpdateTask, onToggleDone, onSelectTask, onDeleteTask }) {
  const [quickTitle, setQuickTitle] = useState('');
  const [clarifyingId, setClarifyingId] = useState(null);
  const [clarifyMode, setClarifyMode] = useState('next');
  const [stepTitle, setStepTitle] = useState('');
  const [selectedContexts, setSelectedContexts] = useState([]);
  const [waitingPerson, setWaitingPerson] = useState('');
  const [startDate, setStartDate] = useState('');
  const captureRef = useRef(null);
  const triageRef = useRef(null);
  const keyboard = useKeyboard();

  const inboxTasks = tasks.filter((t) => t.status === 'inbox');
  const [chosenId, setActiveId] = useState(null);
  // Aktive Karte: die angetippte, sonst die oberste — nach jeder Entscheidung rückt die nächste nach
  const activeId = inboxTasks.some((t) => t.id === chosenId) ? chosenId : inboxTasks[0]?.id;
  const hasText = Boolean(quickTitle.trim());

  // Eingabeleiste nur dann zeigen, wenn sie selbst fokussiert ist oder keine Triage/Tastatur aktiv ist
  const captureFocused = keyboard.focusedEl && keyboard.focusedEl === captureRef.current;
  const hideCaptureBar = Boolean(clarifyingId) || (keyboard.open && !captureFocused);

  // Triage-Karte bei offener Tastatur sichtbar halten
  useEffect(() => {
    if (clarifyingId && keyboard.open && triageRef.current) {
      triageRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [clarifyingId, keyboard.open, keyboard.inset]);

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    if (!hasText) return;
    onAddTask({ title: quickTitle, status: 'inbox' });
    setQuickTitle('');
  };

  const openClarify = (task, mode) => {
    setClarifyingId(task.id);
    setClarifyMode(mode);
    setStepTitle(task.title);
    setSelectedContexts(task.contexts || []);
    setWaitingPerson(task.waitingFor || '');
    setStartDate(task.startDate || addDays(toISODate(), 1));
  };

  const toggleCtx = (ctxId) =>
    setSelectedContexts((prev) => (prev.includes(ctxId) ? prev.filter((c) => c !== ctxId) : [...prev, ctxId]));

  const commitClarify = (task) => {
    const title = stepTitle.trim() || task.title;
    if (clarifyMode === 'next') {
      onUpdateTask(task.id, { title, status: 'next', startDate: '', contexts: selectedContexts });
    } else if (clarifyMode === 'waiting') {
      onUpdateTask(task.id, { title, status: 'waiting', waitingFor: waitingPerson.trim() });
    } else {
      onUpdateTask(task.id, { title, status: 'next', startDate: startDate || addDays(toISODate(), 1) });
    }
    setClarifyingId(null);
  };

  const captureForm = (mobile) => (
    <form
      onSubmit={handleQuickSubmit}
      className={`flex items-center gap-2 rounded-xl border border-strong bg-surface p-1.5 pl-4 transition-colors focus-within:border-focus ${
        mobile ? 'shadow-md' : ''
      }`}
    >
      <input
        ref={mobile ? captureRef : undefined}
        type="text"
        value={quickTitle}
        onChange={(e) => setQuickTitle(e.target.value)}
        placeholder="Gedanken festhalten …"
        aria-label="Gedanken festhalten"
        enterKeyHint="send"
        className="min-h-[44px] min-w-0 flex-1 bg-transparent py-2 text-[15px] text-primary placeholder:text-muted focus:outline-none"
      />
      <button
        type="submit"
        disabled={!hasText}
        aria-label="In Inbox erfassen"
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors ${
          hasText ? 'bg-focus text-on-accent' : 'cursor-default bg-elevated text-secondary'
        }`}
      >
        <ArrowUp className="h-4 w-4" strokeWidth={2} />
      </button>
    </form>
  );

  const triageButtons = (task) => [
    { mode: 'next', label: 'Nächster Schritt', icon: ArrowRight, primary: true },
    { mode: 'planned', label: 'Planen', icon: CalendarClock },
    { mode: 'waiting', label: 'Warten', icon: Clock }
  ].map(({ mode, label, icon: Icon, primary }) => (
    <button
      key={mode}
      type="button"
      onClick={() => openClarify(task, mode)}
      className={`btn btn-sm ${primary ? 'btn-secondary' : 'border border-subtle bg-canvas text-secondary hover:text-primary'}`}
    >
      <Icon className={`h-3.5 w-3.5 ${primary ? 'text-accent' : ''}`} strokeWidth={1.8} />
      {label}
    </button>
  ));

  return (
    <div className="space-y-6 pb-24 sm:pb-4">
      <div className="hidden sm:block">{captureForm(false)}</div>

      {inboxTasks.length === 0 ? (
        <div className="space-y-2 py-24 text-center sm:py-20">
          <p className="font-serif text-xl text-secondary">Inbox ist leer. Kopf frei.</p>
          <p className="text-xs text-secondary">Alles Neue landet unten mit einem Tippen hier.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {inboxTasks.map((task) => {
            const isEditing = clarifyingId === task.id;
            const isActive = task.id === activeId;

            // Kompakte Karte: nur Titel — Antippen holt sie nach vorn (eine Entscheidung zur Zeit)
            if (!isActive) {
              return (
                <div key={task.id} className="card relative flex items-start px-1.5 py-0.5">
                  <TaskCheck done={false} onToggle={() => onToggleDone(task)} label={`„${task.title}“ sofort erledigt`} />
                  <button
                    type="button"
                    onClick={() => {
                      setClarifyingId(null);
                      setActiveId(task.id);
                    }}
                    className="min-h-[44px] min-w-0 flex-1 break-words py-2.5 pr-3 text-left text-[15px] leading-snug text-secondary"
                  >
                    {task.title}
                  </button>
                </div>
              );
            }

            return (
              <div key={task.id} ref={isEditing ? triageRef : undefined} className="card px-1.5 pb-3 pt-1.5">
                <div className="relative flex items-start">
                  <TaskCheck
                    done={false}
                    onToggle={() => onToggleDone(task)}
                    label={`„${task.title}“ sofort erledigt`}
                  />
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    aria-label={`${task.title} bearbeiten`}
                    className="absolute inset-0 rounded-lg"
                  />
                  <p className="pointer-events-none min-w-0 flex-1 break-words py-2.5 pr-1 text-[15px] leading-snug text-primary">
                    <LinkText text={task.title} />
                  </p>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    aria-label={`„${task.title}“ löschen`}
                    className="icon-btn relative z-10 text-muted hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                </div>

                {!isEditing ? (
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 px-2 pt-1">
                    {triageButtons(task)}
                    <button
                      type="button"
                      onClick={() => onUpdateTask(task.id, { status: 'projects' })}
                      className="btn btn-sm border border-subtle bg-canvas text-secondary hover:text-primary"
                    >
                      <FolderKanban className="h-3.5 w-3.5" strokeWidth={1.7} />
                      Projekt
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(task.id, { status: 'someday' })}
                      className="btn btn-sm border border-subtle bg-canvas text-secondary hover:text-primary"
                    >
                      <Archive className="h-3.5 w-3.5" strokeWidth={1.7} />
                      Später
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitClarify(task);
                    }}
                    className="mx-2 mt-1 space-y-4 rounded-lg border border-subtle bg-canvas p-3.5"
                  >
                    {clarifyMode === 'next' && (
                      <>
                        <Field label="Kleinster konkreter erster Schritt">
                          {(id) => (
                            <AutoTextarea
                              id={id}
                              singleLine
                              value={stepTitle}
                              onChange={setStepTitle}
                              onEnter={() => commitClarify(task)}
                              autoFocus
                              className="input"
                            />
                          )}
                        </Field>
                        <div>
                          <span className="field-label">Modus (optional)</span>
                          <ChipRow>
                            {CONTEXT_TAGS.map((ctx) => (
                              <Chip
                                key={ctx.id}
                                active={selectedContexts.includes(ctx.id)}
                                onClick={() => toggleCtx(ctx.id)}
                              >
                                {ctx.label}
                              </Chip>
                            ))}
                          </ChipRow>
                        </div>
                      </>
                    )}

                    {clarifyMode === 'planned' && (
                      <DateField
                        label="Ab wann soll die Aufgabe wieder auftauchen?"
                        value={startDate}
                        onChange={setStartDate}
                        clearable={false}
                      />
                    )}

                    {clarifyMode === 'waiting' && (
                      <Field label="Auf wen oder was wartest du?">
                        {(id) => (
                          <input
                            id={id}
                            type="text"
                            value={waitingPerson}
                            onChange={(e) => setWaitingPerson(e.target.value)}
                            placeholder="Name oder Rückmeldung"
                            enterKeyHint="done"
                            autoFocus
                            className="input"
                          />
                        )}
                      </Field>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button type="button" onClick={() => setClarifyingId(null)} className="btn btn-ghost">
                        Abbrechen
                      </button>
                      <button type="submit" className="btn btn-primary">
                        {COMMIT_LABEL[clarifyMode]}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile: Eingabeleiste in der Daumenzone — weicht Triage & fremder Tastatur aus */}
      {!hideCaptureBar && (
        <div
          className="fixed inset-x-0 z-20 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-3 pt-3 sm:hidden"
          style={{
            bottom: captureFocused ? keyboard.inset : 'calc(3.5rem + env(safe-area-inset-bottom))'
          }}
        >
          {captureForm(true)}
        </div>
      )}
    </div>
  );
}
