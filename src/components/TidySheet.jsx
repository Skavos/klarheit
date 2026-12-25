import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import Sheet from './ui/Sheet';
import TaskCheck from './ui/TaskCheck';
import DateWords from './ui/DateWords';
import { InboxList } from './InboxView';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskMeta, { LIST_NAMES } from './TaskMeta';
import { useReveal } from '../hooks/useReveal';
import { toISODate, formatDate, restingDays, tidyGroups } from '../utils/dates';

const STEPS = [
  { id: 'inbox', title: 'Eingang' },
  { id: 'lying', title: 'Liegen geblieben' },
  { id: 'projects', title: 'Projekte' },
  { id: 'waiting', title: 'Warten' },
  { id: 'someday', title: 'Irgendwann' }
];

const unchanged = (days) => `seit ${days} Tagen unverändert`;

/** Wie im Eingang: Nur die aktive Zeile zeigt ihre Antworten, noch ein Tipp öffnet die Aufgabe. `panel` klappt darunter auf. */
function Row({ item, active, onActivate, meta, checkLabel, onToggleDone, onSelect, actions, panel }) {
  const panelRef = useReveal(Boolean(panel));
  return (
    <div className={`strip ${active ? 'strip-open' : ''}`}>
      <div className="relative flex items-stretch">
        <TaskCheck onToggle={() => onToggleDone(item)} label={checkLabel || `„${item.title}“ abhaken`} />
        <button type="button" onClick={() => (active ? onSelect(item) : onActivate())} aria-label={active ? `${item.title} öffnen` : `${item.title} aufräumen`} className="absolute inset-0" />
        <div className="pointer-events-none min-w-0 flex-1 py-[11px]">
          <p className="strike break-words text-[1.0625rem] leading-snug text-primary">{item.title}</p>
          {meta}
        </div>
      </div>
      {active && <div className="words -mt-1.5 pl-[44px]">{actions}</div>}
      {active && panel && (
        <div ref={panelRef} className="pb-2 pl-[44px]">
          {panel}
        </div>
      )}
    </div>
  );
}

/**
 * Aufräumen: alle Listen einmal durchgehen, aber nur, was eine Entscheidung braucht (`tidyGroups`).
 * Leere Schritte entfallen. Jede Antwort gilt sofort und lässt sich zurücknehmen, aufhören geht jederzeit.
 */
export default function TidySheet({ open, onClose, tasks, onAddTask, onMove, onMoveTask, onPark, onMakeImportant, onToggleDone, onDeleteTask, onSelectTask }) {
  const [step, setStep] = useState('');
  const [chosenId, setChosenId] = useState('');
  const [openId, setOpenId] = useState(''); // Zeile mit aufgeklapptem Datum oder Eingabefeld
  const [text, setText] = useState('');

  const today = toISODate();
  const groups = useMemo(() => tidyGroups(tasks, today), [tasks, today]);

  useEffect(() => {
    if (!open) return;
    setOpenId('');
    setStep(STEPS.find((s) => groups[s.id].length > 0)?.id || '');
    // Nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const at = STEPS.findIndex((s) => s.id === step);
  const next = STEPS.find((s, i) => i > at && groups[s.id].length > 0);
  const prev = STEPS.findLast((s, i) => i < at && groups[s.id].length > 0);
  const go = (s) => {
    setOpenId('');
    setStep(s.id);
  };
  const toggleOpen = (id) => {
    setText('');
    setOpenId(openId === id ? '' : id);
  };

  const addToProject = (e, project) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAddTask({ title: text, status: 'next', projectId: project.id });
    setOpenId('');
  };

  const keep = (task) => (
    // Ändert nichts außer dem Tag der letzten Änderung: gefragt wird erst nach einer Weile wieder
    <button key="keep" type="button" className="word" onClick={() => onMove(task, {}, `Bleibt in „${LIST_NAMES[task.status]}“`)}>
      Behalten
    </button>
  );
  const move = (task) => (
    <button key="move" type="button" className="word" aria-expanded={openId === task.id} onClick={() => toggleOpen(task.id)}>
      Verschieben
    </button>
  );
  const todo = (task) => (
    <button key="todo" type="button" className="word" onClick={() => onMove(task, { status: 'next' }, 'In „Zu tun“')}>
      Zu tun
    </button>
  );
  const park = (task) => (
    <button key="park" type="button" className="word" onClick={() => onPark(task)}>
      Irgendwann
    </button>
  );
  const remove = (task) => (
    <button key="delete" type="button" onClick={() => onDeleteTask(task)} className="word !text-danger">
      Löschen
    </button>
  );

  const taskActions = {
    lying: (t) => [!(t.dueDate && t.dueDate < today) && keep(t), move(t), park(t), remove(t)],
    waiting: (t) => [keep(t), move(t), todo(t), remove(t)],
    someday: (t) => [keep(t), todo(t), remove(t)]
  };

  const items = step ? groups[step] : [];
  // Aktiv ist die angetippte Zeile, sonst die oberste; nach jeder Antwort rückt die nächste nach
  const ids = items.map((x) => (x.project || x).id);
  const activeId = ids.includes(chosenId) ? chosenId : ids[0];
  const rowState = (id) => ({
    active: id === activeId,
    onActivate: () => {
      setOpenId('');
      setChosenId(id);
    }
  });

  return (
    <Sheet
      key={step}
      open
      onClose={onClose}
      fixedHeight={Boolean(step)}
      size="lg"
      eyebrow={step && <p className="text-sm text-secondary">Aufräumen</p>}
      title={step ? STEPS[at].title : 'Aufräumen'}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          {prev ? (
            <button type="button" onClick={() => go(prev)} className="btn btn-ghost -ml-4">
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
              Zurück
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => (next ? go(next) : onClose())} className="btn btn-primary min-w-[120px]">
            {next ? `Weiter: ${next.title}` : 'Fertig'}
          </button>
        </div>
      }
    >
      {items.length === 0 && <p className="text-base text-primary">{step ? 'Hier ist nichts mehr offen.' : 'Es gibt gerade nichts aufzuräumen.'}</p>}

      {step === 'inbox' && (
        <InboxList tasks={tasks} onMove={onMove} onMakeImportant={onMakeImportant} onToggleDone={onToggleDone} onSelectTask={onSelectTask} onDeleteTask={onDeleteTask} />
      )}

      {taskActions[step] && (
        <div className="rack">
          {items.map((t) => (
            <Row
              key={t.id}
              {...rowState(t.id)}
              item={t}
              meta={
                t.dueDate ? (
                  <TaskMeta task={t} showList />
                ) : (
                  <MetaRow>
                    <MetaItem strong>{unchanged(restingDays(t, today))}</MetaItem>
                    {t.details.trim() && <MetaItem>{t.details.trim().split('\n')[0]}</MetaItem>}
                  </MetaRow>
                )
              }
              onToggleDone={onToggleDone}
              onSelect={onSelectTask}
              actions={taskActions[step](t).filter(Boolean)}
              panel={
                openId === t.id && (
                  <>
                    <p className="text-sm text-muted">{t.hasRecurrence ? 'Verschieben auf, nur dieses Mal' : 'Verschieben auf'}</p>
                    <div className="words -mt-1">
                      <DateWords
                        skipToday
                        label="Tag"
                        value={t.startDate}
                        onChange={(d) => {
                          setOpenId('');
                          onMoveTask(t, d);
                        }}
                      />
                    </div>
                  </>
                )
              }
            />
          ))}
        </div>
      )}

      {step === 'projects' && (
        <div className="rack">
          {items.map(({ project: p, open: count, rest }) => {
            const late = Boolean(p.dueDate && p.dueDate < today);
            return (
              <Row
                key={p.id}
                {...rowState(p.id)}
                item={p}
                checkLabel={`Projekt „${p.title}“ abschließen`}
                meta={
                  <MetaRow>
                    {late && <MetaItem strong>Frist war {formatDate(p.dueDate)}</MetaItem>}
                    <MetaItem strong={!late}>{count === 0 ? 'Keine offenen Aufgaben' : count === 1 ? '1 Aufgabe offen' : `${count} Aufgaben offen`}</MetaItem>
                    {count > 0 && !late && <MetaItem>{unchanged(rest)}</MetaItem>}
                  </MetaRow>
                }
                onToggleDone={onToggleDone}
                onSelect={onSelectTask}
                actions={[
                  count > 0 && !late && keep(p),
                  <button key="add" type="button" className="word" aria-expanded={openId === p.id} onClick={() => toggleOpen(p.id)}>
                    Neue Aufgabe
                  </button>,
                  <button key="done" type="button" className="word" onClick={() => onToggleDone(p)}>
                    Abschließen
                  </button>
                ].filter(Boolean)}
                panel={
                  openId === p.id && (
                    <form onSubmit={(e) => addToProject(e, p)} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Was ist als Nächstes zu tun?"
                        aria-label={`Neue Aufgabe in „${p.title}“`}
                        enterKeyHint="done"
                        autoFocus
                        className="input"
                      />
                      <button type="submit" disabled={!text.trim()} className="btn btn-primary shrink-0">
                        Anlegen
                      </button>
                    </form>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
