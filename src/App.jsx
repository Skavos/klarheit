import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { List, ListChecks, Plus, RefreshCw, Search, X } from 'lucide-react';
import { useLocalStore } from './hooks/useLocalStore';
import { useKeyboard } from './hooks/useKeyboard';
import { useBackButton } from './hooks/useBackButton';
import { useNow } from './hooks/useNow';
import { useSwipe } from './hooks/useSwipe';
import { PlanProvider } from './hooks/usePlan';
import { readDraft, writeDraft } from './hooks/useDraft';
import { refocus } from './utils/refocus';
import { syncLine } from './utils/syncLine';
import { useCloudBackup } from './hooks/useCloudBackup';
import { backupTrouble } from './utils/cloudBackup';
import { formatDate, toISODate, addDays, movePatch, parkPatch, isActiveFocusToday, isBackupDue, withGoalDates, importantText, planPatch, importantDay, importantDoneCount, DAYS_AHEAD } from './utils/dates';
import { MAX_PICKED, addSkip, calendarEnd, fixedOn, inList, withSkips } from './utils/today';
import { addedText, movedText } from './utils/why';
import { computeNextRecurrence, getWritableCalendars } from './utils/caldav';
import { eventsByDay } from './utils/events';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import Sheet, { closeTopSheet } from './components/ui/Sheet';
import { Box } from './components/ui/Rows';
import { DaySign, STROKE } from './components/ui/Icons';
import DayHead, { Gear } from './components/DayHead';
import DayView from './components/DayView';
import ListView from './components/ListView';
import TaskSheet from './components/TaskSheet';
import ProjectSheet from './components/ProjectSheet';
import CaptureSheet from './components/CaptureSheet';
import EventSheet from './components/EventSheet';
import WeekPlanSheet from './components/WeekPlanSheet';
import TidySheet from './components/TidySheet';
import SettingsSheet from './components/SettingsSheet';

export default function App() {
  return (
    <ConfirmProvider>
      <AppShell />
    </ConfirmProvider>
  );
}

function AppShell() {
  const store = useLocalStore();
  const { data, syncStatus } = store;
  const cloudBackup = useCloudBackup(store);
  const working = syncStatus.syncing || cloudBackup.running;
  const keyboard = useKeyboard();
  useNow();

  const [view, setView] = useState('today');
  const [sel, setSel] = useState(''); // Tag, der im Kalender angetippt ist; '' = der erste (heute, abends morgen)
  const [wide, setWide] = useState(false); // vier Wochen statt einer
  const [query, setQuery] = useState(''); // was im Suchfeld der Liste steht
  const [choosing, setChoosingState] = useState(() => readDraft('aussuchen') || ''); // Tag, für den gerade ausgesucht wird
  const setChoosing = useCallback((day) => {
    setChoosingState(day);
    writeDraft('aussuchen', day);
  }, []);
  const beforePick = useRef(new Map()); // wie eine Aufgabe war, bevor sie ausgesucht wurde: Der Haken stellt das wieder her
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [eventRestored, setEventRestored] = useState(null); // nicht gespeicherte Änderung, die weitergeschrieben wird
  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState(null);
  const [weekPlanOpen, setWeekPlanOpen] = useState(false); // 'resume': da weiter, wo man aufgehört hat
  const [tidyOpen, setTidyOpen] = useState(false);
  const [peekToday, setPeekToday] = useState(false); // nach dem Abschließen doch noch einmal auf heute schauen
  const pageRef = useRef(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusNudge, setFocusNudge] = useState(null); // { task, day }: Für den Tag sind schon drei andere ausgesucht
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const today = toISODate();
  // Mehrtägiges steht an jedem Tag; ausgeblendete Kalender nirgends
  const hiddenCalendars = data.settings.nextcloud?.hiddenCalendars || [];
  const events = useMemo(
    () => eventsByDay(data.events.filter((e) => !hiddenCalendars.includes(e.calendarHref))),
    [data.events, data.settings.nextcloud?.hiddenCalendars]
  );
  // Nur für die Anzeige: die Frist des Projekts und „Heute nicht“
  const tasks = useMemo(() => withSkips(withGoalDates(data.tasks), data.settings.notOn), [data.tasks, data.settings.notOn]);
  const plan = useMemo(() => ({ events, tasks }), [events, tasks]);
  const projectNames = useMemo(() => Object.fromEntries(data.tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])), [data.tasks]);
  const selectEvent = useCallback((ev) => {
    setEventRestored(null);
    setSelectedEvent(ev.source || ev);
  }, []);
  // Ein neuer Termin in einem ausgeblendeten Kalender wäre sofort unsichtbar
  const calendarsForNew = useMemo(() => {
    const all = data.settings.nextcloud?.calendars || [];
    const visible = all.filter((c) => !hiddenCalendars.includes(c.href));
    return getWritableCalendars(visible).length > 0 ? visible : all;
  }, [data.settings.nextcloud?.calendars, data.settings.nextcloud?.hiddenCalendars]);

  // Der letzte Tag, an dem die App offen war: Was seitdem liegen blieb, wird einmal vorgeschlagen
  const { lastSeenDate, seenBefore } = data.settings;
  const since = (lastSeenDate === today ? seenBefore : lastSeenDate) || addDays(today, -1);
  useEffect(() => {
    if (lastSeenDate !== today) store.updateSettings({ lastSeenDate: today, seenBefore: lastSeenDate });
  }, [lastSeenDate, today, store.updateSettings]);

  const showToast = useCallback((message, { undoAction = null, undoLabel = 'Rückgängig', secondaryAction = null } = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoAction, undoLabel, secondaryAction, key: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 7000);
  }, []);

  useEffect(() => () => toastTimerRef.current && clearTimeout(toastTimerRef.current), []);

  const closed = data.settings.dayClosedAt === today;
  const dayClosed = closed && !peekToday;
  const base = dayClosed ? addDays(today, 1) : today; // der Tag, um den es geht: Nur für ihn wird ausgesucht
  const day = sel > base ? sel : base; // der Tag, den die Seite zeigt

  const goHome = useCallback(() => {
    setView('today');
    setSel('');
    setWide(false);
    setQuery('');
    window.scrollTo(0, 0);
  }, []);
  const goList = useCallback(() => {
    setView('list');
    setQuery('');
    window.scrollTo(0, 0);
  }, []);
  // Ein Tag aus dem Kalender. Nach dem Abschließen geht es mit „heute“ zurück und mit „morgen“ wieder vor
  const goDay = (date) => {
    if (closed && date <= addDays(today, 1)) {
      setPeekToday(date <= today);
      setSel('');
    } else setSel(date > today ? date : '');
    window.scrollTo(0, 0);
  };
  // Am nächsten Morgen steht wieder heute da, auch wenn die App über Nacht offen blieb
  useEffect(() => {
    setSel('');
    setWide(false);
    setPeekToday(false);
  }, [today]);

  const pickedFor = (day) => data.tasks.filter((t) => isActiveFocusToday(t, day));
  const importantDone = importantDoneCount(tasks, data.settings.focusDoneToday?.date === today ? data.settings.focusDoneToday.ids || [] : [], today);
  const openProjects = useMemo(() => data.tasks.filter((t) => t.status === 'projects'), [data.tasks]);
  const selectedTask = useMemo(() => tasks.find((t) => t.id === selectedTaskId) || null, [tasks, selectedTaskId]);
  const selectedProject = useMemo(
    () => data.tasks.find((t) => t.id === selectedProjectId && t.status === 'projects') || null,
    [data.tasks, selectedProjectId]
  );

  // Wird eine Aufgabe im Editor zum Projekt, wechselt die Ansicht nahtlos zur Projekt-Detailansicht
  useEffect(() => {
    if (selectedTask?.status === 'projects') {
      setSelectedProjectId(selectedTask.id);
      setSelectedTaskId(null);
    }
  }, [selectedTask]);

  // Gelöschte / abgeschlossene Elemente schließen ihr Sheet
  useEffect(() => {
    if (selectedTaskId && !selectedTask) setSelectedTaskId(null);
    if (selectedProjectId && !selectedProject) setSelectedProjectId(null);
  }, [selectedTaskId, selectedTask, selectedProjectId, selectedProject]);

  const backupDue = isBackupDue(
    {
      savedAt: data.settings.lastBackupAt,
      snoozedAt: data.settings.backupSnoozedAt,
      nextcloud: data.settings.nextcloud?.enabled,
      taskCount: data.tasks.length
    },
    today
  );
  const snoozed = data.settings.backupSnoozedAt;
  const cloudTrouble = data.settings.nextcloud?.enabled && !(snoozed && snoozed > addDays(today, -7)) ? backupTrouble(cloudBackup) : '';
  const anySheetOpen = Boolean(
    selectedTaskId ||
      selectedProjectId ||
      selectedEvent ||
      captureOpen ||
      weekPlanOpen ||
      tidyOpen ||
      settingsOpen ||
      focusNudge
  );

  useBackButton(anySheetOpen || view !== 'today' || wide || Boolean(sel), () => {
    if (closeTopSheet()) return;
    if (view === 'list' && query) setQuery('');
    else if (view === 'today' && wide) setWide(false);
    else goHome();
  });

  // Quer: der nächste oder der vorige Tag, in der Woche oben gleich eine Woche weiter. Längs im Kopf: vier Wochen auf und zu
  useSwipe(pageRef, view === 'today', (direction, inHead) => {
    if (direction === 'down' || direction === 'up') return setWide(direction === 'down');
    const step = (inHead && !wide ? 7 : 1) * (direction === 'left' ? 1 : -1);
    const last = calendarEnd(base);
    const to = addDays(day, step);
    return goDay(to < today ? today : to > last ? last : to);
  });

  const openCapture = useCallback((preset = null) => {
    setCapturePreset(preset ? { ...preset } : null);
    setCaptureOpen(true);
  }, []);

  // App-Verknüpfungen & Android-Teilen: ?capture=1 · ?view=list (früher inbox) · ?title=…&text=…&url=…
  const [leftover] = useState(() => {
    // Die App ging zu, bevor es gespeichert war. Auch, was früher noch im Eingabefeld des Eingangs stand
    const typed = readDraft('eingang');
    writeDraft('eingang', null);
    return readDraft('neu') || (typed ? { title: typed } : null);
  });
  const launchHandledRef = useRef(false);
  useEffect(() => {
    if (launchHandledRef.current) return;
    launchHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (leftover && !['title', 'text', 'url'].some((k) => params.get(k))) openCapture(leftover);
    if ([...params.keys()].length === 0) return;
    const shared = [params.get('title'), params.get('text'), params.get('url')]
      .map((v) => (v || '').trim())
      .filter(Boolean)
      .filter((v, i, all) => all.findIndex((o) => o.includes(v)) === i)
      .join(' ');
    if (['list', 'inbox'].includes(params.get('view'))) goList();
    if (shared) {
      openCapture({ title: shared });
      if (leftover) showToast('Nicht gespeichert', { undoLabel: 'Weiterschreiben', undoAction: () => openCapture(leftover) });
    } else if (params.get('capture') && !leftover) openCapture(null);
    window.history.replaceState(null, '', window.location.pathname);
  }, [openCapture, leftover, showToast, goList]);

  const selectItem = useCallback((t) => {
    if (t.status === 'projects') setSelectedProjectId(t.id);
    else setSelectedTaskId(t.id);
  }, []);

  // Desktop-Shortcuts (Esc übernimmt das Sheet-Primitive)
  useEffect(() => {
    const onKeyDown = (e) => {
      const el = document.activeElement;
      const isTyping = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || anySheetOpen) return;
      if (e.key === 'n') {
        e.preventDefault();
        openCapture(null);
      } else if (e.key === 'e') {
        e.preventDefault();
        openCapture({ mode: 'event' });
      } else if (e.key === 'r' && syncStatus.connected && !syncStatus.offline) {
        e.preventDefault();
        store.syncNow();
      } else if (e.key === '1') goHome();
      else if (e.key === '2') goList();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anySheetOpen, openCapture, goHome, goList, syncStatus.connected, syncStatus.offline, store]);

  // --- Aufgaben ---

  const handleToggleDone = (task) => {
    const wasDone = task.status === 'done';

    if (!wasDone && task.hasRecurrence) {
      const nextRec = computeNextRecurrence(task, today);
      if (nextRec && !nextRec.donePermanently) {
        const wasFocusTask = Boolean(task.isFocus);
        const res = store.updateTask(task.id, {
          status: task.originList || 'next',
          startDate: nextRec.startDate,
          dueDate: nextRec.dueDate,
          rrule: nextRec.rrule,
          series: nextRec.series,
          isFocus: false,
          focusDate: ''
        });
        if (wasFocusTask) store.recordFocusDoneToday(task.id, true);
        if (res) {
          showToast(`Erledigt. Wieder dran: ${formatDate(nextRec.nextDate, { relative: true, weekday: true })}`, {
            undoAction: () => {
              if (wasFocusTask) store.recordFocusDoneToday(task.id, false);
              store.restoreTask(res.previous);
            }
          });
        }
        return;
      }
    }

    const nextStatus = wasDone ? task.originList || 'next' : 'done';
    const restoreAsFocus = wasDone && task.focusDate === today;
    const res = store.updateTask(task.id, {
      status: nextStatus,
      isFocus: restoreAsFocus,
      ...(restoreAsFocus ? { focusDate: today } : {})
    });
    if (!res || wasDone) return;

    const isProject = task.status === 'projects';
    const parentProject = !isProject && task.projectId ? openProjects.find((p) => p.id === task.projectId) : null;

    const left = isProject ? data.tasks.filter((t) => t.projectId === task.id && t.status !== 'done').length : 0;
    let toastText = !isProject ? 'Erledigt' : left > 0 ? `Projekt abgeschlossen, ${left} ${left === 1 ? 'Aufgabe bleibt' : 'Aufgaben bleiben'} offen` : 'Projekt abgeschlossen';
    const wasLast = parentProject && !data.tasks.some((t) => t.projectId === parentProject.id && t.id !== task.id && t.status !== 'done');
    if (wasLast) toastText = `Erledigt. In „${parentProject.title}“ ist nichts mehr offen.`;

    showToast(toastText, {
      undoAction: () => store.restoreTask(res.previous),
      secondaryAction: wasLast ? { label: 'Neue Aufgabe', onClick: () => handleAddToProject(parentProject) } : null
    });
  };

  const handleDeleteTask = (task) => {
    const deleted = store.deleteTask(task.id);
    if (deleted) showToast('Aufgabe gelöscht', { undoAction: () => store.restoreTask(deleted) });
  };

  // Jede Änderung mit Rückmeldung und Rückweg
  const handleMove = (task, patch, message) => {
    const res = store.updateTask(task.id, patch);
    if (res) showToast(message, { undoAction: () => store.restoreTask(res.previous) });
  };

  // Aus „Irgendwann“ heraus: Mit einem Tag gehört sie wieder in die Liste, sonst käme sie nie auf „Heute“
  const wake = (task) => (task.status === 'someday' ? { status: 'next' } : {});
  const handleWake = (task) => handleMove(task, { status: 'next' }, addedText({ ...task, status: 'next' }, today, base));
  const handlePark = (task) => handleMove(task, parkPatch(), inList('someday'));

  // Ausgesucht wird für den Tag, den die erste Seite zeigt. Sonst läge es nach dem Abschließen auf einer Seite, die man nicht mehr sieht
  const pick = (task, day) => handleMove(task, planPatch(task, day, today), importantText(task, today, day));
  const askToSwap = (task, day) => {
    setToast(null); // läge sonst über den drei Zeilen zum Tauschen
    setFocusNudge({ task, day });
  };
  const handlePick = (task, day = base) => {
    if (isActiveFocusToday(task, day)) return;
    if (pickedFor(day).length >= MAX_PICKED) askToSwap(task, day);
    else pick(task, day);
  };

  // Weg von dem Tag, den die Seite zeigt. Steht sie dort sonst von selbst (Frist, Wiederholung), ist der Tag für sie übersprungen
  const takeOff = (task, day, patch, message) => {
    const { notOn, askedAt } = data.settings;
    const wasPicked = task.isFocus && task.focusDate === day;
    const res = patch ? store.updateTask(task.id, patch) : null;
    const after = { ...task, ...patch };
    const skip = Boolean(fixedOn(after, day)) || (day === today && wasPicked);
    if (skip) after.skipped = [...(task.skipped || []), day];
    // Wer Ausgesuchtes weglegt, hat heute schon ausgesucht: nicht noch einmal fragen
    store.updateSettings({ ...(skip ? { notOn: addSkip(notOn, task.id, day, today) } : {}), ...(day === today && wasPicked ? { askedAt: today } : {}) });
    showToast(message || addedText(after, today, base), {
      undoAction: () => {
        store.updateSettings({ notOn, askedAt });
        if (res) store.restoreTask(res.previous);
      }
    });
  };

  const handleMoveTask = (task, date) => {
    if (date <= today) handlePick(task, today);
    else takeOff(task, date === base ? today : base, { ...movePatch(task, date), ...wake(task) }, movedText(task, date, today));
  };

  // „Heute nicht“: ein Tipp, keine Frage nach einem Tag. Morgen steht sie einmal bei den Vorschlägen, sonst liegt sie in der Liste
  const handleNotOn = (task, day) => takeOff(task, day, task.isFocus && task.focusDate === day ? { isFocus: false, focusDate: '' } : null);

  // --- Aussuchen: Jeder Tipp gilt sofort ---

  const finishChoosing = () => {
    setChoosing('');
    // Gefragt wird nur einmal am Tag. Was abends ausgelassen wird, kommt am Morgen noch einmal
    if (base === today) store.updateSettings({ askedAt: today });
  };
  const choose = (task) => {
    const have = pickedFor(base).length;
    if (have >= MAX_PICKED) return;
    const res = store.updateTask(task.id, planPatch(task, base, today));
    if (!res) return;
    beforePick.current.set(task.id, res.previous);
    if (have + 1 >= MAX_PICKED) finishChoosing();
    else setChoosing(base);
  };
  const unchoose = (task) => {
    const { isFocus = false, focusDate = '', status = task.status } = beforePick.current.get(task.id) || {};
    beforePick.current.delete(task.id);
    setChoosing(base);
    store.updateTask(task.id, isFocus && focusDate >= base ? { isFocus: false, focusDate: '' } : { isFocus, focusDate, status });
  };
  const chooseNew = (title) => {
    const have = pickedFor(base).length;
    const free = have < MAX_PICKED;
    const created = store.addTask({ title, status: 'next', ...(free ? { isFocus: true, focusDate: base } : {}) });
    if (!free) showToast(addedText(created, today, base), { undoAction: () => store.deleteTask(created.id) });
    else if (have + 1 >= MAX_PICKED) finishChoosing();
    else setChoosing(base);
  };
  const endChoosing = () => {
    const skipped = pickedFor(base).length === 0;
    const { askedAt } = data.settings;
    finishChoosing();
    if (!skipped) return;
    showToast(`Für ${base === today ? 'heute' : 'morgen'} nichts ausgesucht`, {
      undoAction: () => {
        store.updateSettings({ askedAt });
        setChoosing(base);
      }
    });
  };

  // Tag abschließen: Heute verschwimmt, morgen wird klar, und darunter stehen gleich die Vorschläge. Was offen bleibt, liegt in der Liste
  const handleCloseDay = () => {
    const closedBefore = data.settings.dayClosedAt;
    const tomorrow = addDays(today, 1);
    window.scrollTo(0, 0);
    refocus(pageRef.current);
    store.updateSettings({ dayClosedAt: today });
    setPeekToday(false);
    setSel('');
    setWide(false);
    beforePick.current.clear();
    const have = pickedFor(tomorrow).length;
    setChoosing(have < MAX_PICKED ? tomorrow : '');
    showToast('Tag abgeschlossen', {
      undoAction: () => {
        store.updateSettings({ dayClosedAt: closedBefore });
        setChoosing('');
        // Auch, was seitdem für morgen ausgesucht wurde
        beforePick.current.forEach((task) => store.restoreTask(task));
        beforePick.current.clear();
      }
    });
  };

  // Woche planen: Ausgesuchtes steht am gewählten Tag auf „Heute“. Was vorher für diese Tage ausgesucht war und es nicht mehr ist, liegt in der Liste.
  const handlePlanWeek = (plans, dropped) => {
    const changes = [
      ...dropped.map((id) => [id, { isFocus: false, focusDate: '' }]),
      ...plans.map(({ id, date, whenWhere }) => {
        const task = data.tasks.find((t) => t.id === id);
        return [id, task && { ...(importantDay(task, today) === date ? {} : planPatch(task, date, today)), whenWhere: whenWhere.trim() }];
      })
    ].filter(([id, patch]) => {
      const task = data.tasks.find((t) => t.id === id);
      return task && Object.entries(patch).some(([key, value]) => (task[key] || '') !== (value || ''));
    });
    const previous = changes.map(([id, patch]) => store.updateTask(id, patch)).filter(Boolean).map((r) => r.previous);
    setWeekPlanOpen(false);
    const text = [plans.length > 0 ? `Woche geplant, ${plans.length} ${plans.length === 1 ? 'Aufgabe' : 'Aufgaben'}` : 'Nichts eingeplant', dropped.length > 0 && `${dropped.length} nicht mehr eingeplant`];
    showToast(text.filter(Boolean).join(', '), {
      undoAction: previous.length > 0 ? () => previous.forEach((t) => store.restoreTask(t)) : null
    });
  };

  const handleAddToProject = (project) => openCapture({ heading: `Neue Aufgabe in „${project.title}“`, status: 'next', projectId: project.id });

  // --- Projekte ---

  const handleDeleteProject = (project, linked) => {
    const relinked = linked.map((t) => store.updateTask(t.id, { projectId: '' })).filter(Boolean);
    const deleted = store.deleteTask(project.id);
    if (!deleted) return;
    showToast('Projekt gelöscht, Aufgaben bleiben erhalten', {
      undoAction: () => {
        store.restoreTask(deleted);
        relinked.forEach((r) => store.restoreTask(r.previous));
      }
    });
  };

  const handleCompleteProject = (project) => {
    setSelectedProjectId(null);
    handleToggleDone(project);
  };

  // --- Termine ---

  const handleToggleCalendarVisibility = (calHref) => {
    const cur = data.settings.nextcloud?.hiddenCalendars || [];
    store.updateNextcloudSettings({
      hiddenCalendars: cur.includes(calHref) ? cur.filter((h) => h !== calHref) : [...cur, calHref]
    });
    // Ausgeblendetes wird nicht geladen: beim Einblenden gleich holen
    if (cur.includes(calHref)) store.syncNow();
  };

  /** Weiter weg, als Termine geladen werden: sagen, ab wann er hier steht */
  const shownLater = (ev) => {
    const from = addDays(ev.date, -DAYS_AHEAD);
    return from > today ? `, hier zu sehen ab ${formatDate(from)}` : '';
  };

  const handleDeleteEvent = (ev) => {
    const deleted = store.deleteEvent(ev);
    if (deleted) showToast('Termin gelöscht', { undoAction: () => store.restoreEvent(deleted) });
  };

  const handleUpdateEvent = (id, patch) => {
    const res = store.updateEvent(id, patch);
    if (res) showToast(`Termin aktualisiert${shownLater(res.updated)}`, { undoAction: () => store.restoreEvent(res.previous) });
  };

  const handleAddTask = (partial) => {
    // Sind für den Tag schon drei ausgesucht, liegt sie erst einmal in der Liste, und die App fragt nach
    const full = partial.isFocus && pickedFor(base).length >= MAX_PICKED;
    const created = store.addTask({ ...partial, isFocus: partial.isFocus && !full });
    if (full) askToSwap(created, base);
    else showToast(addedText(created, today, base), { undoAction: () => store.deleteTask(created.id) });
    return created;
  };

  const hideBottomChrome = keyboard.open;

  const synced = syncLine(syncStatus, data.settings.nextcloud?.lastSyncAt);
  const openSettings = () => setSettingsOpen(true);
  const gear = <Gear working={working} failed={Boolean(syncStatus.error)} onClick={openSettings} />;
  const home = view === 'today' && day === base;
  const word = base === today ? 'Heute' : 'Morgen';
  // „Neu“ auf einem späteren Tag meint diesen Tag
  const addNew = () => openCapture(view === 'today' && day !== base ? { startDate: day, eventDate: day } : null);
  const navItem = 'flex min-h-[48px] w-full items-center gap-3 rounded-[13px] px-3 text-left';

  const notice = 'mt-3 px-4 py-3 rounded-[18px] bg-elevated text-danger leading-snug';

  return (
    <PlanProvider value={plan}>
    <div className="min-h-screen bg-page text-primary sm:flex">
      {/* Desktop: Seitenleiste */}
      <aside className="sticky top-0 hidden h-screen shrink-0 flex-col justify-between p-5 sm:flex sm:w-60">
        <div>
          <p className="mini-title flex items-center justify-between px-3 pb-4 pt-2">
            Klarheit
            {working && <RefreshCw size={17} className="animate-spin" strokeWidth={STROKE} aria-label="Gleicht ab" />}
          </p>
          <nav>
            <button type="button" onClick={goHome} aria-current={home ? 'page' : undefined} className={`${navItem} tab !justify-start ${home ? 'tab-on' : ''}`}>
              <DaySign day={base} />
              {word}
            </button>
            <button type="button" onClick={goList} aria-current={view === 'list' ? 'page' : undefined} className={`${navItem} tab !justify-start ${view === 'list' ? 'tab-on' : ''}`}>
              <List size={25} strokeWidth={STROKE} aria-hidden="true" />
              Liste
            </button>
          </nav>
          <button type="button" onClick={addNew} className="btn btn-primary mt-4 w-full">
            <Plus size={20} strokeWidth={2.2} aria-hidden="true" />
            Neu
          </button>
        </div>
        <button type="button" onClick={openSettings} className={`${navItem} text-muted`}>
          Einstellungen
        </button>
      </aside>

      <main className="min-w-0 flex-1">
        <div ref={pageRef} className="page">
          <div className={`when ${view === 'today' && wide ? 'when-wide' : ''}`}>
            {view === 'today' ? (
              <DayHead events={events} tasks={tasks} day={day} base={base} today={today} wide={wide} onDay={goDay} onToggleWide={() => setWide((v) => !v)}>
                {gear}
              </DayHead>
            ) : (
              <>
                <header className="top">
                  <h1 className="page-title min-w-0 flex-1">Liste</h1>
                  <button type="button" onClick={() => setTidyOpen(true)} aria-label="Aufräumen" className="round">
                    <ListChecks size={21} strokeWidth={STROKE} aria-hidden="true" />
                  </button>
                  {gear}
                </header>
                <div className="search mb-4 mt-3">
                  <Search size={19} strokeWidth={STROKE} className="shrink-0" aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    placeholder="Suchen"
                    aria-label="Suchen"
                    autoComplete="off"
                    enterKeyHint="search"
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery('')} aria-label="Suche leeren" className="round">
                      <X size={19} strokeWidth={STROKE} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="what">
            {syncStatus.storageFull && (
              <p className={notice}>Der Speicher ist voll. Neue Änderungen gehen beim Schließen verloren. Speichere in den Einstellungen eine Sicherung und lösche dann alte erledigte Aufgaben.</p>
            )}
            {syncStatus.unreadable && (
              <p className={notice}>Die gespeicherten Daten waren nicht lesbar. Eine Kopie bleibt auf diesem Gerät. Lade in den Einstellungen deine letzte Sicherung und verbinde Nextcloud neu.</p>
            )}
            {!syncStatus.offline && syncStatus.error && (
              <div className={`${notice} !pb-0`}>
                <p className="break-words">{syncStatus.error}</p>
                <button type="button" onClick={() => (syncStatus.errorSetup ? setSettingsOpen('connection') : store.syncNow())} className="word">
                  {syncStatus.errorSetup ? 'Einstellungen' : 'Noch einmal'}
                </button>
              </div>
            )}

            {view === 'today' ? (
              <DayView
                tasks={tasks}
                events={events}
                nextcloud={data.settings.nextcloud}
                projectNames={projectNames}
                day={day}
                base={base}
                since={since}
                choosing={choosing === base}
                importantDone={importantDone}
                asked={data.settings.askedAt === today}
                dayClosed={dayClosed}
                news={data.settings.daysChanged ? 'days' : data.settings.fieldsMoved ? 'moved' : ''}
                backupDue={backupDue || Boolean(cloudTrouble)}
                cloudTrouble={cloudTrouble}
                savedBefore={Boolean(data.settings.lastBackupAt)}
                onChoose={() => setChoosing(base)}
                onPick={choose}
                onUnpick={unchoose}
                onAddPicked={chooseNew}
                onFinishChoosing={endChoosing}
                onCloseDay={handleCloseDay}
                onPlanWeek={() => setWeekPlanOpen(true)}
                onAdd={(date) => openCapture({ startDate: date, eventDate: date })}
                onOpenDay={goDay}
                onOpenSettings={openSettings}
                onOpenSyncSettings={() => setSettingsOpen('connection')}
                onDismissNews={() => store.updateSettings(data.settings.daysChanged ? { daysChanged: false } : { fieldsMoved: false })}
                onSnoozeBackup={() => store.updateSettings({ backupSnoozedAt: today })}
                onSelectEvent={selectEvent}
                onSelectTask={selectItem}
                onToggleDone={handleToggleDone}
              />
            ) : (
              <ListView
                tasks={tasks}
                projectNames={projectNames}
                query={query}
                day={base}
                onSelectTask={selectItem}
                onToggleDone={handleToggleDone}
                onAddToProject={handleAddToProject}
                onNewProject={() => openCapture({ status: 'projects' })}
              />
            )}

            <footer className="mt-auto pt-6 text-center">
              {closed && home && (
                <button type="button" onClick={() => goDay(dayClosed ? today : addDays(today, 1))} className="word">
                  {dayClosed ? 'Zurück zu heute' : 'Weiter zu morgen'}
                </button>
              )}
              <p role="status" className="note tabular-nums">
                {synced}
              </p>
            </footer>
          </div>
        </div>
      </main>

      {/* Rückmeldung mit Rückweg */}
      {toast && (
        <div
          className="toast pointer-events-none fixed inset-x-3 z-[90] flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end"
          style={
            hideBottomChrome && anySheetOpen
              ? // Beim Tippen im Fenster nie über „Speichern“: ein Fehltipp auf „Rückgängig“ löschte das zuletzt Eingetragene
                { top: 'max(0.75rem, env(safe-area-inset-top))' }
              : {
                  bottom: hideBottomChrome
                    ? keyboard.inset + 12
                    : 'calc(5.5rem + env(safe-area-inset-bottom))'
                }
          }
          role="status"
          aria-live="polite"
        >
          <div
            key={toast.key}
            className="sheet-in pointer-events-auto flex w-full max-w-md flex-wrap items-center gap-x-1 rounded-2xl bg-[var(--bg-toast)] py-0.5 pl-[18px] pr-1.5 text-[var(--text-toast)]"
          >
            <span className="min-w-0 flex-[1_1_10rem] break-words py-2 text-base leading-snug">{toast.message}</span>
            <span className="ml-auto flex shrink-0 items-center">
              {[toast.secondaryAction, toast.undoAction && { label: toast.undoLabel, onClick: toast.undoAction }].filter(Boolean).map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => {
                    setToast(null);
                    a.onClick();
                  }}
                  className="min-h-[46px] px-3 text-base font-semibold"
                >
                  {a.label}
                </button>
              ))}
            </span>
          </div>
        </div>
      )}

      {/* Handy: Navigation mit „Neu“ an festem Platz, damit nichts über den Zeilen schwebt */}
      {!hideBottomChrome && (
        <nav className="tabs sm:hidden">
          <button type="button" onClick={goHome} aria-current={home ? 'page' : undefined} className={`tab ${home ? 'tab-on' : ''}`}>
            <DaySign day={base} />
            {word}
          </button>
          <button type="button" onClick={addNew} aria-label="Neu" className="plus">
            <Plus size={27} strokeWidth={2.1} aria-hidden="true" />
          </button>
          <button type="button" onClick={goList} aria-current={view === 'list' ? 'page' : undefined} className={`tab ${view === 'list' ? 'tab-on' : ''}`}>
            <List size={25} strokeWidth={STROKE} aria-hidden="true" />
            Liste
          </button>
        </nav>
      )}

      {/* Sheets */}
      <CaptureSheet
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onDiscard={(draft) => showToast('Nicht gespeichert', { undoLabel: 'Weiterschreiben', undoAction: () => openCapture(draft) })}
        preset={capturePreset}
        projects={openProjects}
        calendars={calendarsForNew}
        nextcloudConnected={syncStatus.connected}
        day={base}
        onAddTask={handleAddTask}
        onAddEvent={(ev) => {
          const created = store.addEvent(ev);
          showToast(`Termin gespeichert: ${formatDate(ev.date, { relative: true, weekday: true })}${shownLater(ev)}`, { undoAction: () => store.deleteEvent(created) });
        }}
      />

      <WeekPlanSheet
        open={Boolean(weekPlanOpen)}
        resume={weekPlanOpen === 'resume'}
        onClose={() => setWeekPlanOpen(false)}
        onDiscard={() => showToast('Woche noch nicht geplant', { undoLabel: 'Weiterplanen', undoAction: () => setWeekPlanOpen('resume') })}
        // Abends beginnt die Planung morgen
        from={closed || new Date().getHours() >= 18 ? addDays(today, 1) : today}
        tasks={tasks}
        events={events}
        projectNames={projectNames}
        onAddTask={store.addTask}
        onPlan={handlePlanWeek}
      />

      <TidySheet
        open={tidyOpen}
        onClose={() => setTidyOpen(false)}
        tasks={tasks}
        onAddTask={handleAddTask}
        onMove={handleMove}
        onMoveTask={handleMoveTask}
        onPark={handlePark}
        onWake={handleWake}
        onToggleDone={handleToggleDone}
        onDeleteTask={handleDeleteTask}
        onSelectTask={selectItem}
      />

      <EventSheet
        open={Boolean(selectedEvent)}
        event={selectedEvent}
        restored={eventRestored}
        onClose={() => setSelectedEvent(null)}
        onDiscard={(ev, draft) =>
          showToast('Nicht gespeichert', {
            undoLabel: 'Weiterschreiben',
            undoAction: () => {
              setEventRestored(draft);
              setSelectedEvent(ev);
            }
          })
        }
        onUpdateEvent={handleUpdateEvent}
        onDeleteEvent={handleDeleteEvent}
        calendars={data.settings.nextcloud?.calendars || []}
        nextcloudConnected={syncStatus.connected}
      />

      {selectedProject && (
        <ProjectSheet
          project={selectedProject}
          tasks={data.tasks}
          onClose={() => setSelectedProjectId(null)}
          onUpdate={store.updateTask}
          onAddTask={store.addTask}
          onAddTyped={handleAddTask}
          onToggleDone={handleToggleDone}
          onSelectTask={selectItem}
          onDeleteProject={handleDeleteProject}
          onCompleteProject={handleCompleteProject}
          onMakeTask={(p) => handleMove(p, { status: 'next' }, 'Aufgabe in der Liste')}
        />
      )}

      {selectedTask && selectedTask.status !== 'projects' && (
        <TaskSheet
          task={selectedTask}
          projects={openProjects}
          onClose={() => setSelectedTaskId(null)}
          onUpdate={store.updateTask}
          onDelete={handleDeleteTask}
          onMove={handleMove}
          onMoveTask={handleMoveTask}
          onNotOn={handleNotOn}
          onToggleDone={(t) => {
            setSelectedTaskId(null);
            handleToggleDone(t);
          }}
          onPick={(t) => handlePick(t)}
          day={base}
        />
      )}

      {/* Höchstens drei: als Fenster, damit es auch über der Aufgabe sichtbar ist */}
      <Sheet
        open={Boolean(focusNudge)}
        onClose={() => setFocusNudge(null)}
        title={`Für ${focusNudge?.day > today ? 'morgen' : 'heute'} sind schon drei ausgesucht`}
        subtitle="Welche soll dafür in die Liste?"
        size="sm"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => setFocusNudge(null)} className="btn btn-secondary !px-3">
              So lassen
            </button>
            <button
              type="button"
              onClick={() => {
                pick(focusNudge.task, focusNudge.day);
                setFocusNudge(null);
              }}
              className="btn btn-secondary !px-3"
            >
              Trotzdem dazu
            </button>
          </div>
        }
      >
        <Box className="plain-box">
          {focusNudge &&
            pickedFor(focusNudge.day).map((ft) => (
              <button
                key={ft.id}
                type="button"
                onClick={() => {
                  const swapped = [store.updateTask(ft.id, { isFocus: false, focusDate: '' }), store.updateTask(focusNudge.task.id, planPatch(focusNudge.task, focusNudge.day, today))];
                  setFocusNudge(null);
                  showToast('Getauscht', { undoAction: () => swapped.forEach((x) => x && store.restoreTask(x.previous)) });
                }}
                className="field press gap-3"
              >
                <span className="min-w-0 flex-[1_1_9rem] break-words">{ft.title}</span>
                <span className="shrink-0 font-semibold">Tauschen</span>
              </button>
            ))}
        </Box>
      </Sheet>

      <SettingsSheet
        open={Boolean(settingsOpen)}
        toConnection={settingsOpen === 'connection'}
        onClose={() => setSettingsOpen(false)}
        theme={data.settings.theme}
        onChangeTheme={(theme) => store.updateSettings({ theme })}
        nextcloud={data.settings.nextcloud}
        syncStatus={syncStatus}
        lastBackupAt={data.settings.lastBackupAt}
        cloudBackup={cloudBackup}
        onSaveNextcloud={store.updateNextcloudSettings}
        onToggleCalendarVisibility={handleToggleCalendarVisibility}
        onSyncNow={store.syncNow}
        onDiscardStuck={store.discardStuck}
        onExport={store.exportBackup}
        onImport={store.importBackup}
        onResetEmpty={store.resetToEmpty}
        onResetSample={store.resetToSample}
      />
    </div>
    </PlanProvider>
  );
}
