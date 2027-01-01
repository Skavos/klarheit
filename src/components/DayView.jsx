import React, { useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronRight, ListChecks, Moon, Plus, X } from 'lucide-react';
import TaskRow from './TaskRow';
import EventRow from './ui/EventRow';
import PickRow from './ui/PickRow';
import AddRow from './ui/AddRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { Flag, STROKE } from './ui/Icons';
import { useDraft } from '../hooks/useDraft';
import { useGlide } from '../hooks/useGlide';
import { toISODate, addDays, calcBookedMinutes, dayInWords, dayShort, eventTimeState, isActiveFocusToday, minutesNow, pickPrompt, sortEvents } from '../utils/dates';
import { MAX_PICKED, SUGGESTED, anyDue, nextUp, overdue, pageTasks, plannedLater, suggestions, tasksOnDay } from '../utils/today';

const HEAVY_DAY_MINUTES = 300;

/** Eine Zeile, die etwas tut: links das Zeichen, daneben das Wort */
function Act({ icon: Icon, label, sub, onClick, more = false }) {
  return (
    <button type="button" onClick={onClick} className="row press act">
      <span className="lead">
        <Icon size={21} strokeWidth={STROKE} aria-hidden="true" />
      </span>
      <span className={`min-w-0 flex-1 ${sub ? 'py-2' : ''}`}>
        <span className="block">{label}</span>
        {sub && <span className="sub !mt-0 font-normal">{sub}</span>}
      </span>
      {more && <ChevronRight size={17} strokeWidth={STROKE} className="shrink-0 text-muted" aria-hidden="true" />}
    </button>
  );
}

/** „Danach“: schmal der Tag, daneben, was ansteht */
function Ahead({ row: { date, event, task, reason }, today, onSelectEvent, onSelectTask }) {
  return (
    <button type="button" onClick={() => (event ? onSelectEvent(event) : onSelectTask(task))} className="row press py-[13px]">
      <span className="rail rail-quiet">{dayShort(date, today)}</span>
      <span className="min-w-0 flex-1">
        <span className="title">{event ? event.title : task.title}</span>
        <span className="sub">
          <span>
            {event ? (
              !event.allDay && event.startTime ? event.startTime : 'Ganztägig'
            ) : reason === 'due' ? (
              <>
                <Flag /> Frist
              </>
            ) : (
              <>
                <Calendar size={14} strokeWidth={STROKE} className="shrink-0" aria-hidden="true" /> {reason === 'important' ? 'Ausgesucht' : 'Aufgabe'}
              </>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}

/** Aussuchen: Jeder Tipp gilt sofort. Fünf Vorschläge, dann alle weiteren, am Ende was schon einen Tag hat. */
function Choose({ tasks, today, day, since, have, heavyDay, projectNames, onPick, onAdd, onFinish }) {
  const [count, setCount] = useState(SUGGESTED);
  const [text, setText] = useDraft('tagesabschluss');
  const all = useMemo(() => [...suggestions(tasks, day, since), ...plannedLater(tasks, day, since)], [tasks, day, since]);
  const free = MAX_PICKED - have;

  const add = () => {
    const title = text.trim();
    setText('');
    if (title) onAdd(title);
  };

  return (
    <Section
      title="Vorschläge"
      aside={`${have} von ${MAX_PICKED}`}
      action={have > 0 ? 'Fertig' : 'Überspringen'}
      // Getippt, aber nicht hinzugefügt: gehört trotzdem dazu
      onAction={() => {
        add();
        onFinish();
      }}
    >
      {heavyDay && have === 0 && <p className="note -mt-1 pb-1">Viele Termine, eine reicht.</p>}
      <div className="rows">
        {all.slice(0, count).map(({ task, left }) => (
          <PickRow key={task.id} task={task} today={today} day={day} left={left} projectName={projectNames[task.projectId]} disabled={free <= 0} onToggle={() => onPick(task)} />
        ))}
        {all.length > count && (
          <button type="button" onClick={() => setCount((n) => n + SUGGESTED)} className="row press act [--cut:0px]">
            <span className="flex-1">Weitere zeigen</span>
            <span className="grid w-[30px] place-items-center">
              <ChevronDown size={19} strokeWidth={STROKE} aria-hidden="true" />
            </span>
          </button>
        )}
        <AddRow value={text} onChange={setText} onAdd={add} placeholder="Etwas Neues" label={`Etwas Neues für ${dayInWords(day, today)}`} />
      </div>
    </Section>
  );
}

/** Der eine Hinweis: graue Gruppe, rechts wegtippen. Mit Aktion ist der ganze Text antippbar. */
function Notice({ text, action, onAction, onDismiss, dismissLabel }) {
  return (
    <section className="notice mt-3">
      {action ? (
        <button type="button" onClick={onAction} className="min-w-0 flex-1 py-3 text-left">
          <span className="block font-semibold text-accent">{action}</span>
          <span className="note block">{text}</span>
        </button>
      ) : (
        <p className="note min-w-0 flex-1 py-3 !text-primary">{text}</p>
      )}
      <button type="button" onClick={onDismiss} aria-label={dismissLabel} className="grid min-h-[48px] w-[48px] shrink-0 place-items-center text-muted">
        <X size={19} strokeWidth={STROKE} aria-hidden="true" />
      </button>
    </section>
  );
}

/**
 * Ein Tag. Der erste (`base`) ist heute, nach „Tag abschließen“ morgen: Nur dort wird ausgesucht, und nur dort steht, was
 * vorbei ist und was danach kommt. Jeder andere Tag zeigt einfach, was an ihm eingetragen ist.
 */
export default function DayView({
  tasks,
  events,
  nextcloud,
  projectNames,
  day,
  base,
  since, // Tag, an dem die App zuletzt offen war: Was seitdem offen blieb, wird einmal vorgeschlagen
  choosing = false, // das Aussuchen ist für diesen Tag offen
  importantDone = 0,
  asked = false, // heute schon ausgesucht oder weggelegt: nicht noch einmal fragen
  dayClosed = false,
  news = '', // '' | 'days' | 'moved': was sich durch eine neue Fassung geändert hat
  backupDue = false,
  cloudTrouble = '', // Sicherung in Nextcloud klappt nicht: der Grund
  savedBefore = false,
  onChoose,
  onPick,
  onUnpick,
  onAddPicked,
  onFinishChoosing,
  onCloseDay,
  onPlanWeek,
  onAdd,
  onOpenDay,
  onOpenSettings,
  onOpenSyncSettings,
  onDismissNews,
  onSnoozeBackup,
  onSelectEvent,
  onSelectTask,
  onToggleDone
}) {
  const [showDone, setShowDone] = useState(false);
  const boxRef = useRef(null);
  useGlide(boxRef, day);

  const today = toISODate();
  const now = minutesNow();
  const first = day === base;
  const isToday = day === today;
  const word = dayInWords(day, today); // 'heute' | 'morgen' | …

  const dayEvents = useMemo(() => events.filter((e) => e.date === day).sort(sortEvents), [events, day]);
  // Vorbei ist vorbei: Vergangene Termine wandern zu den erledigten Aufgaben
  const pastEvents = dayEvents.filter((e) => eventTimeState(e, today, now) === 'past');
  const openEvents = dayEvents.filter((e) => !pastEvents.includes(e));
  // An späteren Tagen steht eine Wiederholung nur beim nächsten Mal da, wie im Kalender darüber
  const here = useMemo(() => pageTasks(first ? tasks : tasksOnDay(tasks, day, today).map((x) => x.task), day), [tasks, day, first, today]);
  const picked = here.filter((t) => isActiveFocusToday(t, day));
  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);
  const due = useMemo(() => anyDue(tasks, day), [tasks, day]);

  // Gefragt wird morgens einmal. Ab 18 Uhr nicht mehr, dann geht es mit „Tag abschließen“ um morgen
  const hour = new Date().getHours();
  const list = useMemo(() => (first ? suggestions(tasks, day, since) : []), [tasks, day, since, first]);
  const ask = first && (choosing || (!dayClosed && picked.length === 0 && importantDone === 0 && !asked && hour < 18 && list.length > 0));

  // Solange heute Abend noch ein Termin kommt, ist der Tag nicht vorbei (spätestens ab 21 Uhr doch)
  const prompt = first && pickPrompt({ evening: hour >= 21 || (hour >= 18 && openEvents.every((e) => e.allDay)), dayClosed, hasTasks: tasks.length > 0, news, backupDue });

  const late = useMemo(() => {
    if (!first) return [];
    const offered = ask ? list.slice(0, SUGGESTED).map(({ task }) => task.id) : [];
    return overdue(tasks, day).filter((t) => !offered.includes(t.id));
  }, [first, ask, list, tasks, day]);
  const ahead = useMemo(() => (first ? nextUp(events, tasks, day, today) : { rows: [], more: 0 }), [first, events, tasks, day, today]);

  // „Erledigt, was heute zählt“ wird nur scharf, wenn eben noch etwas offen war, nicht bei jedem Öffnen
  const wasOpen = useRef(false);
  if (isToday && here.length > 0) wasOpen.current = true;

  const calendarNames = (nextcloud?.calendars || []).length > 1;
  const event = (ev) => <EventRow key={ev.id} ev={ev} today={today} now={now} showCalendarName={calendarNames} onSelect={onSelectEvent} />;
  const row = (task, extra) => <TaskRow key={task.id} task={task} day={day} projectName={projectNames[task.projectId] || ''} showList onSelect={onSelectTask} onToggleDone={onToggleDone} {...extra} />;

  // Ist noch eine Frist offen, wären „Erledigt, was heute zählt“ und „Heute steht nichts an“ falsch
  const quiet = () => {
    if (here.length > 0) return null;
    if (isToday && importantDone > 0)
      return (
        <p key={due ? 'offen' : 'fertig'} className={`empty !text-primary ${wasOpen.current ? 'sharpen' : ''}`}>
          {due ? 'Ausgesuchtes erledigt' : 'Erledigt, was heute zählt'}
        </p>
      );
    if (openEvents.length > 0 || ask) return null;
    if (!first) return <p className="empty">Nichts eingetragen</p>;
    if (due) return <p className="empty">{`Für ${word} nichts ausgesucht`}</p>;
    return <p className="empty">{`${isToday ? 'Heute' : 'Morgen'} steht nichts ${isToday && pastEvents.length + done.length > 0 ? 'mehr ' : ''}an`}</p>;
  };

  const doneRows = (
    <div className="rows">
      {done.map((t) => row(t))}
      {isToday && pastEvents.map(event)}
    </div>
  );
  const doneText = [done.length > 0 && `${done.length} ${isToday ? '' : 'heute '}erledigt`, isToday && pastEvents.length > 0 && (pastEvents.length === 1 ? '1 Termin vorbei' : `${pastEvents.length} Termine vorbei`)].filter(Boolean).join(', ');

  return (
    <div ref={boxRef} className="flex flex-1 flex-col">
      {prompt === 'close' && (
        <div className="rows mb-2">
          <Act icon={Moon} label="Tag abschließen" sub={done.length > 0 ? `${done.length} erledigt` : ''} onClick={onCloseDay} more />
        </div>
      )}
      {prompt === 'news' && (
        <Notice
          text={
            news === 'days'
              ? 'Neu: Jeder Tag fängt frisch an. Was offen bleibt, liegt in der Liste und wird am nächsten Tag vorgeschlagen.'
              : '„Wartet auf“ und „Falls etwas dazwischenkommt“ stehen jetzt in der Notiz.'
          }
          onDismiss={onDismissNews}
          dismissLabel="Hinweis schließen"
        />
      )}

      {openEvents.length > 0 && (
        <section aria-label="Termine" className="rows mb-2.5">
          {openEvents.map(event)}
        </section>
      )}

      {quiet()}
      <section aria-label="Aufgaben" className="rows">
        {here.map((t) => row(t, { onUnpick: ask ? onUnpick : undefined }))}
        {first && !ask && <Act icon={picked.length > 0 ? ListChecks : Plus} label={picked.length > 0 ? 'Auswahl ändern' : 'Aussuchen'} onClick={onChoose} />}
        {!first && <Act icon={Plus} label="Neu für diesen Tag" onClick={() => onAdd(day)} />}
      </section>

      {ask && (
        <Choose
          key={day}
          tasks={tasks}
          today={today}
          day={day}
          since={since}
          have={picked.length}
          heavyDay={calcBookedMinutes(dayEvents) >= HEAVY_DAY_MINUTES}
          projectNames={projectNames}
          onPick={onPick}
          onAdd={onAddPicked}
          onFinish={onFinishChoosing}
        />
      )}

      {late.length > 0 && (
        <Section title={late.some((t) => t.dueDate >= today) ? 'Offene Fristen' : 'Frist vorbei'}>
          <div className="rows">{late.map((t) => row(t))}</div>
        </Section>
      )}

      {/* Abends gehört zum Abschließen, was geschafft ist. Später steht es eingeklappt darunter */}
      {first && dayClosed && ask && done.length > 0 && (
        <Section title="Heute erledigt">
          <div className="rows">{done.map((t) => row(t))}</div>
        </Section>
      )}

      {first && (ahead.rows.length > 0 || tasks.length > 0) && (
        <Section title="Danach">
          <div className="rows">
            {ahead.rows.map((r) => (
              <Ahead key={r.key} row={r} today={today} onSelectEvent={onSelectEvent} onSelectTask={onSelectTask} />
            ))}
            {ahead.more > 0 && (
              <button type="button" onClick={() => onOpenDay(addDays(day, 1))} className="row press more">
                <span className="rail rail-quiet">{dayShort(addDays(day, 1), today)}</span>
                <span className="flex-1">{ahead.more === 1 ? '1 weiteres' : `${ahead.more} weitere`}</span>
              </button>
            )}
            <Act icon={Calendar} label="Woche planen" onClick={onPlanWeek} />
          </div>
        </Section>
      )}

      {/* Eilt nie: steht deshalb unten und nicht vor den Aufgaben */}
      {prompt === 'backup' && (
        <Notice
          action="Sicherung ansehen"
          text={cloudTrouble || (savedBefore ? 'Letzte Sicherung vor über einem Monat' : 'Deine Aufgaben liegen nur auf diesem Handy')}
          onAction={onOpenSettings}
          onDismiss={onSnoozeBackup}
          dismissLabel="Später sichern"
        />
      )}

      {first && doneText && !(dayClosed && ask) && (
        <Disclosure className="mt-3" open={showDone} onToggle={() => setShowDone((v) => !v)} label={doneText}>
          {doneRows}
        </Disclosure>
      )}

      {/* Nur solange die App leer ist; danach steht es in den Einstellungen */}
      {first && !nextcloud?.enabled && tasks.length === 0 && events.length === 0 && (
        <button type="button" onClick={onOpenSyncSettings} className="btn btn-secondary mt-3">
          Nextcloud verbinden
        </button>
      )}
    </div>
  );
}
