import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import Sheet from './ui/Sheet';
import TaskCheck from './ui/TaskCheck';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskMeta from './TaskMeta';
import {
  toISODate,
  daysBetween,
  isStaleTask,
  taskAgeDays,
  formatDate,
  formatSince,
  quickDates
} from '../utils/dates';
import { findProjectSteps } from '../utils/caldav';

const STEPS = ['Inbox leeren', 'Liegengebliebenes', 'Projekte', 'Warten'];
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

const itemButton = 'block min-h-[48px] w-full break-words py-2.5 text-left text-base leading-snug text-primary';

/** Listen aufräumen: Inbox, Liegengebliebenes, Projekte, Warten. Freiwillig, leere Schritte entfallen. */
export default function TidySheet({
  open,
  onClose,
  tasks,
  onAddTask,
  onUpdateTask,
  onMove,
  onToggleDone,
  onDeleteTask,
  onSelectTask,
  onFollowUp
}) {
  const [step, setStep] = useState(0);
  const [projectDraftId, setProjectDraftId] = useState(null);
  const [nextStepText, setNextStepText] = useState('');
  const [showHealthy, setShowHealthy] = useState(false);
  const [showSomeday, setShowSomeday] = useState(false);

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

  const isEmptyStep = (i) =>
    (i === 0 && inbox.length === 0) ||
    (i === 1 && staleOrOverdue.length === 0) ||
    (i === 2 && projectAnalysis.total === 0) ||
    (i === 3 && waiting.length === 0);

  // Beim Öffnen: leere Schritte überspringen
  useEffect(() => {
    if (!open) return;
    setShowHealthy(false);
    setShowSomeday(false);
    setProjectDraftId(null);
    setStep([0, 1, 2, 3].find((i) => !isEmptyStep(i)) ?? -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  // Gezählt werden Schritte mit Inhalt; der aktuelle bleibt dabei, auch wenn er gerade leer wurde
  const filled = [0, 1, 2, 3].filter((i) => i === step || !isEmptyStep(i));
  // Nächster bzw. vorheriger Schritt mit Inhalt, sonst -1
  const nextStep = [0, 1, 2, 3].find((i) => i > step && !isEmptyStep(i)) ?? -1;
  const prevStep = [3, 2, 1, 0].find((i) => i < step && !isEmptyStep(i)) ?? -1;

  const addProjectStep = (e, project) => {
    e.preventDefault();
    if (!nextStepText.trim()) return;
    onAddTask({ title: nextStepText.trim(), status: 'next', projectId: project.id });
    setProjectDraftId(null);
    setNextStepText('');
  };

  if (step === -1) {
    return (
      <Sheet
        open
        onClose={onClose}
        title="Listen aufräumen"
        footer={
          <button type="button" onClick={onClose} className="btn btn-primary w-full">
            Schließen
          </button>
        }
      >
        <p className="text-base text-primary">Alles ist sortiert.</p>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      fixedHeight
      size="lg"
      eyebrow={<p className="text-sm text-secondary">Listen aufräumen, Schritt {filled.indexOf(step) + 1} von {filled.length}</p>}
      title={STEPS[step]}
      bodyClassName="space-y-3"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep(prevStep)}
            className={`btn btn-ghost -ml-3 ${prevStep === -1 ? 'invisible' : ''}`}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            Zurück
          </button>
          <button type="button" onClick={() => (nextStep === -1 ? onClose() : setStep(nextStep))} className="btn btn-primary min-w-[120px]">
            {nextStep === -1 ? 'Fertig' : 'Weiter'}
          </button>
        </div>
      }
    >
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
                    <button type="button" onClick={() => onDeleteTask(t)} className="!text-danger">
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
                      <button type="button" onClick={() => onDeleteTask(t)} className="!text-danger">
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
                                Abschließen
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
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 py-3 text-left hover:bg-elevated"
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
                className="flex min-h-[48px] w-full items-center justify-between gap-2 py-3 text-left hover:bg-elevated"
              >
                <span className="text-[0.9375rem] text-primary">„Später“ durchsehen</span>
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

    </Sheet>
  );
}
