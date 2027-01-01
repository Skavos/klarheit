import React, { useEffect, useMemo, useState } from 'react';
import Sheet from './ui/Sheet';
import TaskCheck from './ui/TaskCheck';
import Info from './ui/Info';
import LinkText from './ui/LinkText';
import AddRow from './ui/AddRow';
import DatePage from './ui/DatePage';
import { toISODate } from '../utils/dates';
import { LIST_NAMES, restingDays, tidyGroups } from '../utils/today';
import { untilText } from '../utils/why';

const STEPS = [
  { id: 'lying', title: 'Liegen geblieben' },
  { id: 'projects', title: 'Projekte' },
  { id: 'waiting', title: LIST_NAMES.waiting },
  { id: 'someday', title: LIST_NAMES.someday }
];

/** Warum gefragt wird: die Frist oder wie lange sich nichts getan hat */
const reason = (item, days, today) => (item.dueDate && item.dueDate <= today ? { kind: 'due', text: untilText(item.dueDate, today), hot: true } : { kind: '', text: `Seit ${days} Tagen unverändert` });

/** Eine Gruppe je Eintrag: worum es geht, darunter die Antworten in Worten. Ein Tipp auf den Titel öffnet ihn. */
function Item({ item, info, checkLabel, onToggleDone, onSelect, actions, children }) {
  return (
    <div className="box">
      <div className="row [--cut:0px]">
        <TaskCheck onToggle={() => onToggleDone(item)} label={checkLabel || `„${item.title}“ abhaken`} />
        <button type="button" onClick={() => onSelect(item)} aria-label={`${item.title} öffnen`} className="hit" />
        <div className="row-text">
          <span className="title">
            <LinkText text={item.title} />
          </span>
          <Info items={info} />
        </div>
      </div>
      {children}
      <div className="flex flex-wrap items-center gap-x-[18px]">
        {actions.filter(Boolean).map(({ label, danger, onClick }) => (
          <button key={label} type="button" onClick={onClick} className={`word !text-[0.9375rem] ${danger ? '!text-danger' : ''}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Aufräumen: alles einmal durchgehen, aber nur, was eine Entscheidung braucht (`tidyGroups`).
 * Leere Schritte entfallen. Jede Antwort gilt sofort und lässt sich zurücknehmen, aufhören geht jederzeit.
 */
export default function TidySheet({ open, onClose, tasks, onAddTask, onMove, onMoveTask, onPark, onWake, onToggleDone, onDeleteTask, onSelectTask }) {
  const [step, setStep] = useState('');
  const [openId, setOpenId] = useState(''); // Projekt mit aufgeklapptem Eingabefeld
  const [text, setText] = useState('');
  const [moving, setMoving] = useState(null); // Aufgabe, die einen anderen Tag bekommt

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

  const addToProject = (project) => {
    if (!text.trim()) return;
    onAddTask({ title: text, status: 'next', projectId: project.id });
    setOpenId('');
  };

  // Ändert nichts außer dem Tag der letzten Änderung: gefragt wird erst nach einer Weile wieder
  const keep = (task) => ({ label: 'Behalten', onClick: () => onMove(task, {}, 'Bleibt, wo sie ist') });
  const move = (task) => ({ label: 'Anderer Tag', onClick: () => setMoving(task) });
  const todo = (task) => ({ label: 'In die Liste', onClick: () => onWake(task) });
  const park = (task) => ({ label: LIST_NAMES.someday, onClick: () => onPark(task) });
  const remove = (task) => ({ label: 'Löschen', danger: true, onClick: () => onDeleteTask(task) });

  const taskActions = {
    lying: (t) => [!(t.dueDate && t.dueDate < today) && keep(t), move(t), park(t), remove(t)],
    waiting: (t) => [keep(t), move(t), todo(t), remove(t)],
    someday: (t) => [keep(t), todo(t), remove(t)]
  };

  const items = step ? groups[step] : [];

  return (
    <Sheet
      key={step}
      open
      onClose={onClose}
      fixedHeight={Boolean(step)}
      size="lg"
      title={step ? STEPS[at].title : 'Aufräumen'}
      subtitle={step && 'Aufräumen'}
      footer={
        <div className="flex gap-2.5">
          {prev && (
            <button type="button" onClick={() => go(prev)} className="btn btn-secondary">
              Zurück
            </button>
          )}
          <button type="button" onClick={() => (next ? go(next) : onClose())} className="btn btn-primary flex-1">
            {next ? `Weiter: ${next.title}` : 'Fertig'}
          </button>
        </div>
      }
      bodyClassName="flex flex-col gap-2.5"
    >
      {items.length === 0 && <p className="px-4 py-2">{step ? 'Hier ist nichts mehr offen.' : 'Es gibt gerade nichts aufzuräumen.'}</p>}

      {taskActions[step] &&
        items.map((t) => (
          <Item
            key={t.id}
            item={t}
            info={[
              t.dueDate && t.dueDate > today ? { kind: 'due', text: untilText(t.dueDate, today) } : reason(t, restingDays(t, today), today),
              // Auch Wartendes liegt hier, wenn seine Frist vorbei ist
              step === 'lying' && t.status === 'waiting' ? { kind: '', text: LIST_NAMES.waiting } : t.details.trim() && { kind: '', text: t.details.trim().split('\n')[0] }
            ].filter(Boolean)}
            onToggleDone={onToggleDone}
            onSelect={onSelectTask}
            actions={taskActions[step](t)}
          />
        ))}

      {step === 'projects' &&
        items.map(({ project: p, open: count, rest }) => {
          const late = Boolean(p.dueDate && p.dueDate < today);
          return (
            <Item
              key={p.id}
              item={p}
              checkLabel={`Projekt „${p.title}“ abschließen`}
              info={[
                (late || count > 0) && reason(p, rest, today),
                { kind: '', text: count === 0 ? 'Keine offenen Aufgaben' : count === 1 ? '1 Aufgabe offen' : `${count} Aufgaben offen` }
              ].filter(Boolean)}
              onToggleDone={onToggleDone}
              onSelect={onSelectTask}
              actions={[
                count > 0 && !late && keep(p),
                openId !== p.id && {
                  label: 'Neue Aufgabe',
                  onClick: () => {
                    setText('');
                    setOpenId(p.id);
                  }
                },
                { label: 'Abschließen', onClick: () => onToggleDone(p) }
              ]}
            >
              {openId === p.id && (
                <div className="pl-[var(--lead)]">
                  <AddRow value={text} onChange={setText} onAdd={() => addToProject(p)} placeholder="Was ist als Nächstes zu tun?" label={`Neue Aufgabe in „${p.title}“`} autoFocus />
                </div>
              )}
            </Item>
          );
        })}

      <DatePage open={Boolean(moving)} onClose={() => setMoving(null)} title="Machen am" value={moving?.startDate} onChange={(d) => onMoveTask(moving, d)} />
    </Sheet>
  );
}
