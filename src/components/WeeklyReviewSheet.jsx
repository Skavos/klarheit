import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import Sheet from './ui/Sheet';
import TaskCheck from './ui/TaskCheck';
import { DayList } from './ui/Calendar';
import { MetaRow, MetaItem } from './ui/Meta';
import PickRow from './ui/PickRow';
import TaskMeta from './TaskMeta';
import {
  toISODate,
  addDays,
  daysBetween,
  isStaleTask,
  isDeferred,
  isActiveFocusToday,
  isUpcomingFocus,
  tasksOnDay,
  taskAgeDays,
  formatDate,
  formatSince,
  buildDays,
  quickDates
} from '../utils/dates';
import { findProjectSteps } from '../utils/caldav';

const STEPS = ['Inbox leeren', 'Liegengebliebenes', 'Projekte', 'Warten', 'Die nächsten 7 Tage'];
const RESTING_DAYS = 14;

function ReviewItem({ children, actions }) {
  return (
    <div className="strip">
      {children}
      {actions && (
        <div className="flex flex-wrap border-t border-subtle text-sm font-semibold text-accent [&>button]:min-h-[48px] [&>button]:px-3.5 [&>button:hover]:bg-elevated [&>button+button]:border-l [&>button+button]:border-subtle">
          {actions}
        </div>
      )}
    </div>
  );
}

const itemButton = 'block min-h-[48px] w-full break-words px-3.5 py-2.5 text-left text-base leading-snug text-primary';

export default function WeeklyReviewSheet({
  open,
  onClose,
  tasks,
  events,
  hiddenCalendars = [],
  lastReviewAt,
  onAddTask,
  onUpdateTask,
  onMove,
  onToggleDone,
  onDeleteTask,
  onSelectTask,
  onFollowUp,
  onApplyWeekFocus,
  onFinishReview
}) {
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(null);
  const [projectDraftId, setProjectDraftId] = useState(null);
  const [nextStepText, setNextStepText] = useState('');
  const [showHealthy, setShowHealthy] = useState(false);
  const [showSomeday, setShowSomeday] = useState(false);
  const [focusPicks, setFocusPicks] = useState([]);

  const today = toISODate();

  const inbox = useMemo(() => tasks.filter((t) => t.status === 'inbox'), [tasks]);
  const staleOrOverdue = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status !== 'done' &&
          t.status !== 'projects' &&
          ((t.dueDate && t.dueDate < today) || isStaleTask(t, today))
      ),
    [tasks, today]
  );

  const projectAnalysis = useMemo(() => {
    const open = tasks.filter((t) => t.status === 'projects');
    const missing = [];
    const healthy = [];
    for (const p of open) {
      const info = findProjectSteps(p, tasks, today);
      const linked = tasks.filter((t) => t.projectId === p.id);
      const lastActivity = [p, ...linked]
        .map((t) => (t.completedAt || t.updatedAt || t.createdAt || '').slice(0, 10))
        .filter(Boolean)
        .sort()
        .pop();
      const restingDays = lastActivity ? daysBetween(lastActivity, today) : 0;
      const entry = { project: p, info, restingDays, resting: restingDays > RESTING_DAYS };
      if (!info.hasAnyStep) missing.push(entry);
      else healthy.push(entry);
    }
    return { total: open.length, missing, healthy, resting: healthy.filter((e) => e.resting) };
  }, [tasks, today]);

  const somedayTasks = useMemo(() => tasks.filter((t) => t.status === 'someday'), [tasks]);

  const waiting = useMemo(
    () => tasks.filter((t) => t.status === 'waiting').sort((a, b) => taskAgeDays(b, today) - taskAgeDays(a, today)),
    [tasks, today]
  );

  const weekDays = useMemo(
    () =>
      buildDays(
        events.filter((e) => !hiddenCalendars.includes(e.calendarHref)),
        today,
        7
      ).map((d) => ({ ...d, tasks: tasksOnDay(tasks, d.date) })),
    [events, hiddenCalendars, tasks, today]
  );
  const focusCandidates = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'next' && !isDeferred(t, today))
        .sort((a, b) => {
          const fa = a.isFocus ? 0 : 1;
          const fb = b.isFocus ? 0 : 1;
          if (fa !== fb) return fa - fb;
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
        })
        .slice(0, 12),
    [tasks, today]
  );

  const isEmptyStep = (i) =>
    (i === 0 && inbox.length === 0) ||
    (i === 1 && staleOrOverdue.length === 0) ||
    (i === 2 && projectAnalysis.total === 0) ||
    (i === 3 && waiting.length === 0);

  // Beim Öffnen: leere Schritte überspringen
  useEffect(() => {
    if (!open) return;
    setFinished(null);
    setShowHealthy(false);
    setShowSomeday(false);
    setProjectDraftId(null);
    setStep([0, 1, 2, 3].find((i) => !isEmptyStep(i)) ?? 4);
    setFocusPicks(tasks.filter((t) => isActiveFocusToday(t, today) || isUpcomingFocus(t, today)).slice(0, 3).map((t) => t.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const daysSinceLastReview = lastReviewAt ? daysBetween(lastReviewAt, today) : null;
  const goNext = () => {
    let n = step + 1;
    while (n < STEPS.length - 1 && isEmptyStep(n)) n += 1;
    setStep(n);
  };

  const addProjectStep = (e, project) => {
    e.preventDefault();
    if (!nextStepText.trim()) return;
    onAddTask({ title: nextStepText.trim(), status: 'next', projectId: project.id });
    setProjectDraftId(null);
    setNextStepText('');
  };

  const toggleFocusPick = (id) =>
    setFocusPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id]));

  const finish = () => {
    onApplyWeekFocus(focusPicks);
    onFinishReview();
    const weekAgo = addDays(today, -6);
    const doneCount = tasks.filter((t) => t.status === 'done' && t.completedAt && t.completedAt >= weekAgo).length;
    setFinished({ doneCount });
  };

  const close = () => {
    setStep(0);
    setFinished(null);
    onClose();
  };

  const eyebrow = (
    <p className="text-sm tabular-nums text-secondary">
      Wochencheck, Schritt {step + 1} von {STEPS.length}
    </p>
  );

  if (finished) {
    return (
      <Sheet
        open
        onClose={close}
        title="Wochencheck fertig"
        footer={
          <button type="button" onClick={close} className="btn btn-primary w-full">
            Schließen
          </button>
        }
      >
        <p className="text-base leading-relaxed text-primary">
          {finished.doneCount === 0
            ? 'Alles durchgesehen.'
            : `${finished.doneCount === 1 ? '1 Aufgabe' : `${finished.doneCount} Aufgaben`} in den letzten sieben Tagen erledigt.`}
        </p>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={close}
      fixedHeight
      size="lg"
      eyebrow={eyebrow}
      title={STEPS[step]}
      bodyClassName="space-y-3"
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              let n = step - 1;
              while (n > 0 && isEmptyStep(n)) n -= 1;
              setStep(Math.max(0, n));
            }}
            className={`btn btn-ghost -ml-3 ${step === 0 ? 'invisible' : ''}`}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            Zurück
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={goNext} className="btn btn-primary min-w-[120px]">
              Weiter
            </button>
          ) : (
            <button type="button" onClick={finish} className="btn btn-primary">
              Abschließen
            </button>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-5 gap-[3px]" aria-hidden="true">
        {STEPS.map((label, idx) => (
          <span key={label} className={`h-[6px] rounded-[1px] ${idx <= step ? 'bg-focus' : 'bg-elevated'}`} />
        ))}
      </div>

      {/* 1 · Inbox */}
      {step === 0 &&
        (inbox.length === 0 ? (
          <p className="text-base text-primary">Die Inbox ist leer.</p>
        ) : (
          <div className="rack">
            {inbox.map((t) => (
              <ReviewItem
                key={t.id}
                actions={
                  <>
                    <button type="button" onClick={() => onMove(t, { status: 'next' }, 'In „Zu tun“')}>
                      Zu tun
                    </button>
                    <button type="button" onClick={() => onMove(t, { status: 'someday' }, 'In „Später“')}>
                      Später
                    </button>
                    <button type="button" onClick={() => onDeleteTask(t)}>
                      Löschen
                    </button>
                  </>
                }
              >
                <div className="flex items-stretch">
                  <TaskCheck onToggle={() => onToggleDone(t)} label={`„${t.title}“ schon erledigt`} />
                  <button type="button" onClick={() => onSelectTask(t)} className="min-h-[48px] min-w-0 flex-1 break-words py-2.5 pr-3 text-left text-base leading-snug text-primary">
                    {t.title}
                  </button>
                </div>
              </ReviewItem>
            ))}
          </div>
        ))}

      {/* 2 · Liegengebliebenes: ohne Datum heißt „Behalten“, nicht künstlich ein Datum bekommen */}
      {step === 1 &&
        (staleOrOverdue.length === 0 ? (
          <p className="text-base text-primary">Nichts liegen geblieben.</p>
        ) : (
          <div className="rack">
            {staleOrOverdue.map((t) => {
              const isOverdue = Boolean(t.dueDate && t.dueDate < today);
              const move = (q) =>
                onMove(t, { dueDate: q.value, deferCount: (t.deferCount || 0) + 1 }, `Verschoben: ${q.label}`);
              const [, tomorrowQ, thirdQ] = quickDates(today);
              return (
                <ReviewItem
                  key={t.id}
                  actions={
                    <>
                      {isOverdue ? (
                        <>
                          <button type="button" onClick={() => move(tomorrowQ)}>
                            {tomorrowQ.label}
                          </button>
                          <button type="button" onClick={() => move(thirdQ)}>
                            {thirdQ.label}
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => onMove(t, {}, 'Bleibt in „Zu tun“')}>
                          Behalten
                        </button>
                      )}
                      <button type="button" onClick={() => onMove(t, { status: 'someday', isFocus: false, dueDate: '', deferCount: 0 }, 'In „Später“')}>
                        Später
                      </button>
                      <button type="button" onClick={() => onDeleteTask(t)}>
                        Löschen
                      </button>
                    </>
                  }
                >
                  <button type="button" onClick={() => onSelectTask(t)} className={itemButton}>
                    {t.title}
                    <MetaRow>
                      <MetaItem>
                        {isOverdue
                          ? `Fällig seit ${formatDate(t.dueDate, { weekday: true })}`
                          : `${formatSince(taskAgeDays(t, today))} unverändert`}
                      </MetaItem>
                      {(t.deferCount || 0) >= 2 && <MetaItem>{t.deferCount}-mal verschoben</MetaItem>}
                    </MetaRow>
                  </button>
                </ReviewItem>
              );
            })}
          </div>
        ))}

      {/* 3 · Aktive Projekte */}
      {step === 2 && (
        <div className="space-y-3">
          {projectAnalysis.total === 0 ? (
            <p className="text-base text-primary">Keine offenen Projekte.</p>
          ) : (
            <>
              {projectAnalysis.missing.length > 0 && (
                <div className="rack">
                  <p className="pb-1 text-sm text-secondary">
                    {projectAnalysis.missing.length === 1
                      ? 'Dieses Projekt hat noch keinen nächsten Schritt:'
                      : `Diese ${projectAnalysis.missing.length} Projekte brauchen einen nächsten Schritt:`}
                  </p>
                  {projectAnalysis.missing.map(({ project: p, restingDays, resting }) => {
                    const drafting = projectDraftId === p.id;
                    return (
                      <ReviewItem
                        key={p.id}
                        actions={
                          !drafting && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setProjectDraftId(p.id);
                                  setNextStepText('');
                                }}
                              >
                                Schritt anlegen
                              </button>
                              <button type="button" onClick={() => onToggleDone(p)}>
                                Ist fertig
                              </button>
                            </>
                          )
                        }
                      >
                        <button type="button" onClick={() => onSelectTask(p)} className={itemButton}>
                          {p.title}
                          <MetaRow>
                            {resting && <MetaItem>{formatSince(restingDays)} nichts passiert</MetaItem>}
                            {p.dueDate && <MetaItem>Ziel {formatDate(p.dueDate)}</MetaItem>}
                          </MetaRow>
                        </button>
                        {drafting && (
                          <form onSubmit={(e) => addProjectStep(e, p)} className="flex gap-2 px-3 pb-3">
                            <input
                              type="text"
                              value={nextStepText}
                              onChange={(e) => setNextStepText(e.target.value)}
                              placeholder="Was wäre der erste kleine Schritt?"
                              aria-label={`Nächster Schritt für ${p.title}`}
                              enterKeyHint="done"
                              autoFocus
                              className="input"
                            />
                            <button type="submit" disabled={!nextStepText.trim()} className="btn btn-primary shrink-0">
                              Anlegen
                            </button>
                          </form>
                        )}
                      </ReviewItem>
                    );
                  })}
                </div>
              )}

              {projectAnalysis.resting.length > 0 && (
                <div className="rack">
                  <p className="pb-1 text-sm text-secondary">Hier ist seit über {RESTING_DAYS} Tagen nichts passiert. Noch aktuell?</p>
                  {projectAnalysis.resting.map(({ project: p, restingDays }) => (
                    <ReviewItem
                      key={p.id}
                      actions={
                        <>
                          <button type="button" onClick={() => onSelectTask(p)}>
                            Öffnen
                          </button>
                          <button type="button" onClick={() => onMove(p, { status: 'someday' }, 'In „Später“')}>
                            Später
                          </button>
                        </>
                      }
                    >
                      <div className={itemButton}>
                        {p.title}
                        <MetaRow>
                          <MetaItem>{formatSince(restingDays)}</MetaItem>
                        </MetaRow>
                      </div>
                    </ReviewItem>
                  ))}
                </div>
              )}

              {projectAnalysis.healthy.length > 0 && (
                <div className="strip">
                  <button
                    type="button"
                    onClick={() => setShowHealthy((v) => !v)}
                    aria-expanded={showHealthy}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-3 text-left hover:bg-elevated"
                  >
                    <span className="text-[0.9375rem] text-primary">
                      {projectAnalysis.missing.length === 0
                        ? projectAnalysis.healthy.length === 1
                          ? 'Dein Projekt hat einen nächsten Schritt'
                          : `Alle ${projectAnalysis.healthy.length} Projekte haben einen nächsten Schritt`
                        : `${projectAnalysis.healthy.length} weitere mit nächstem Schritt`}
                    </span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${showHealthy ? 'rotate-180' : ''}`} />
                  </button>
                  {showHealthy && (
                    <div className="space-y-2 border-t border-subtle px-3 pb-3 pt-2">
                      {projectAnalysis.healthy.map(({ project: p, info }) => (
                        <div key={p.id} className="space-y-1 py-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="break-words text-base leading-snug text-primary">{p.title}</p>
                            {p.dueDate && <span className="shrink-0 text-sm tabular-nums text-secondary">{formatDate(p.dueDate)}</span>}
                          </div>
                          {info.all.slice(0, 3).map(({ task: st, explicit }) => (
                            <div key={st.id} className="flex items-center justify-between gap-2 text-sm text-secondary">
                              <span className="min-w-0 break-words">{st.title}</span>
                              {!explicit && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTask(st.id, { projectId: p.id })}
                                  className="btn btn-sm btn-ghost shrink-0"
                                >
                                  Gehört dazu
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {somedayTasks.length > 0 && (
            <div className="strip">
              <button
                type="button"
                onClick={() => setShowSomeday((v) => !v)}
                aria-expanded={showSomeday}
                className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-3 text-left hover:bg-elevated"
              >
                <span className="text-[0.9375rem] text-primary">Kurz durch „Später“ schauen</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${showSomeday ? 'rotate-180' : ''}`} />
              </button>
              {showSomeday && (
                <div className="divide-y divide-subtle border-t border-subtle">
                  {somedayTasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 py-1 pl-3.5 pr-1.5">
                      <span className="min-w-0 break-words py-2 text-base leading-snug text-primary">{t.title}</span>
                      <button type="button" onClick={() => onMove(t, { status: 'next' }, 'In „Zu tun“')} className="btn btn-sm btn-ghost shrink-0 text-accent">
                        Zu tun
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4 · Warten */}
      {step === 3 &&
        (waiting.length === 0 ? (
          <p className="text-base text-primary">Du wartest gerade auf niemanden.</p>
        ) : (
          <div className="rack">
            {waiting.map((t) => (
              <ReviewItem
                key={t.id}
                actions={
                  <>
                    <button type="button" onClick={() => onFollowUp(t)}>
                      Nachfragen
                    </button>
                    <button type="button" onClick={() => onToggleDone(t)}>
                      Ist da
                    </button>
                  </>
                }
              >
                <button type="button" onClick={() => onSelectTask(t)} className={itemButton}>
                  {t.title}
                  <TaskMeta task={t} variant="waiting" />
                </button>
              </ReviewItem>
            ))}
          </div>
        ))}

      {/* 5 · Nächste 7 Tage, dann auswählen, womit die Woche anfängt */}
      {step === 4 && (
        <div className="space-y-7">
          <DayList days={weekDays} onSelectTask={onSelectTask} />

          {focusCandidates.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="section-title">Womit fängst du {[0, 6].includes(new Date().getDay()) ? 'am Montag' : 'heute'} an?</h3>
                <span className="text-sm tabular-nums text-secondary">{focusPicks.length} von 3</span>
              </div>
              <div className="rack">
                {focusCandidates.map((t) => (
                  <PickRow
                    key={t.id}
                    task={t}
                    picked={focusPicks.includes(t.id)}
                    disabled={!focusPicks.includes(t.id) && focusPicks.length >= 3}
                    onToggle={() => toggleFocusPick(t.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
}
