import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Inbox, ListTodo, CalendarDays, Plus, RefreshCw, Settings } from 'lucide-react';
import { useLocalStore } from './hooks/useLocalStore';
import { useKeyboard } from './hooks/useKeyboard';
import { useBackButton } from './hooks/useBackButton';
import { useNow } from './hooks/useNow';
import { tearOff } from './utils/tearOff';
import { formatDate, dayParts, toISODate, addDays, daysBetween, movePatch, isActiveFocusToday, isStaleTask, isBackupDue, isWeekPlanDue, withGoalDates, planPatch, importantDoneCount, DAYS_AHEAD } from './utils/dates';
import { computeNextRecurrence, findProjectSteps } from './utils/caldav';
import { eventsByDay } from './utils/events';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import Sheet, { closeTopSheet } from './components/ui/Sheet';
import TodayView, { MAX_IMPORTANT } from './components/TodayView';
import InboxView from './components/InboxView';
import ListsView from './components/ListsView';
import TaskSheet from './components/TaskSheet';
import ProjectSheet from './components/ProjectSheet';
import CaptureSheet from './components/CaptureSheet';
import EventSheet from './components/EventSheet';
import FocusPickerSheet from './components/FocusPickerSheet';
import UpcomingSheet from './components/UpcomingSheet';
import DayCloseSheet from './components/DayCloseSheet';
import WeekPlanSheet from './components/WeekPlanSheet';
import TidySheet from './components/TidySheet';
import SettingsSheet from './components/SettingsSheet';

const NAV_ITEMS = [
  { id: 'today', label: 'Heute', icon: CalendarDays },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'lists', label: 'Listen', icon: ListTodo }
];

const PAGE_TITLE = { today: 'Heute', inbox: 'Inbox', lists: 'Listen' };

// Kontext-abhängige Vorbelegung des Capture-Sheets je Listen-Tab
const LIST_TAB_PRESET = {
  next: { status: 'next' },
  projects: { status: 'projects' },
  waiting: { status: 'waiting' },
  someday: { status: 'someday' }
};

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
  const keyboard = useKeyboard();
  useNow();

  const [view, setView] = useState('today');
  const [listsTab, setListsTab] = useState('next');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState(null);
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const [weekPlanOpen, setWeekPlanOpen] = useState(false);
  const [tidyOpen, setTidyOpen] = useState(false);
  const [upcomingDay, setUpcomingDay] = useState(''); // „Nächste Tage“, aufgeschlagen bei diesem Tag
  const [dayCloseOpen, setDayCloseOpen] = useState(false);
  const [peekToday, setPeekToday] = useState(false); // nach dem Abschließen doch noch einmal auf heute schauen
  const inboxInputRef = useRef(null);
  const pageRef = useRef(null); // das Kalenderblatt
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusNudgeTask, setFocusNudgeTask] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const today = toISODate();
  // Mehrtägiges steht an jedem Tag; ausgeblendete Kalender nirgends
  const hiddenCalendars = data.settings.nextcloud?.hiddenCalendars || [];
  const events = useMemo(
    () => eventsByDay(data.events.filter((e) => !hiddenCalendars.includes(e.calendarHref))),
    [data.events, data.settings.nextcloud?.hiddenCalendars]
  );
  // Schritte ohne eigene Frist zeigen das Zieldatum ihres Projekts
  const tasks = useMemo(() => withGoalDates(data.tasks), [data.tasks]);
  const selectEvent = useCallback((ev) => setSelectedEvent(ev.source || ev), []);

  // Wiedereinstieg: wie lange war die App zu? (einmal beim Start gemessen, danach auf heute gesetzt)
  const [awayDays] = useState(() =>
    data.settings.lastSeenDate ? daysBetween(data.settings.lastSeenDate, today) : 0
  );
  useEffect(() => {
    if (data.settings.lastSeenDate !== today) store.updateSettings({ lastSeenDate: today });
  }, [data.settings.lastSeenDate, today, store.updateSettings]);

  const showToast = useCallback((message, { undoAction = null, undoLabel = 'Rückgängig', secondaryAction = null } = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoAction, undoLabel, secondaryAction, key: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 5500);
  }, []);

  useEffect(() => () => toastTimerRef.current && clearTimeout(toastTimerRef.current), []);

  const inboxCount = useMemo(() => data.tasks.filter((t) => t.status === 'inbox').length, [data.tasks]);
  const activeFocusTasks = useMemo(() => data.tasks.filter((t) => isActiveFocusToday(t, today)), [data.tasks, today]);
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

  const weekPlanDue =
    data.tasks.filter((t) => t.status === 'next').length >= 3 &&
    isWeekPlanDue({ plannedAt: data.settings.lastReviewAt, snoozedAt: data.settings.reviewSnoozedAt }, today);
  const backupDue = isBackupDue(
    {
      savedAt: data.settings.lastBackupAt,
      snoozedAt: data.settings.backupSnoozedAt,
      nextcloud: data.settings.nextcloud?.enabled,
      taskCount: data.tasks.length
    },
    today
  );
  const untidyCount = data.tasks.filter(
    (t) => t.status === 'inbox' || (['next', 'waiting', 'someday'].includes(t.status) && t.dueDate && t.dueDate < today) || isStaleTask(t, today)
  ).length;

  const anySheetOpen = Boolean(
    selectedTaskId ||
      selectedProjectId ||
      selectedEvent ||
      captureOpen ||
      focusPickerOpen ||
      weekPlanOpen ||
      tidyOpen ||
      upcomingDay ||
      dayCloseOpen ||
      settingsOpen ||
      focusNudgeTask
  );

  useBackButton(anySheetOpen || view !== 'today', () => {
    if (!closeTopSheet()) setView('today');
  });

  const dayClosed = data.settings.dayClosedAt === today && !peekToday;

  const openCapture = useCallback((preset = null) => {
    setCapturePreset(preset ? { ...preset } : null);
    setCaptureOpen(true);
  }, []);

  // App-Verknüpfungen & Android-Teilen: ?capture=1 · ?view=inbox · ?title=…&text=…&url=…
  const launchHandledRef = useRef(false);
  useEffect(() => {
    if (launchHandledRef.current) return;
    launchHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if ([...params.keys()].length === 0) return;
    const shared = [params.get('title'), params.get('text'), params.get('url')]
      .map((v) => (v || '').trim())
      .filter(Boolean)
      .filter((v, i, all) => all.findIndex((o) => o.includes(v)) === i)
      .join(' ');
    if (params.get('view') === 'inbox') setView('inbox');
    if (shared) openCapture({ title: shared });
    else if (params.get('capture')) openCapture(null);
    window.history.replaceState(null, '', window.location.pathname);
  }, [openCapture]);

  const openContextCapture = () => {
    // In der Inbox steht das Eingabefeld schon da: dort nur hineinspringen
    if (view === 'inbox' && inboxInputRef.current) inboxInputRef.current.focus();
    else if (view === 'lists') openCapture(LIST_TAB_PRESET[listsTab] || null);
    else openCapture(null);
  };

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
      } else if (e.key === '1') setView('today');
      else if (e.key === '2') setView('inbox');
      else if (e.key === '3') setView('lists');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anySheetOpen, openCapture, syncStatus.connected, syncStatus.offline, store]);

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
          focusDate: '',
          deferCount: 0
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

    let needsNext = false;
    const left = isProject ? data.tasks.filter((t) => t.projectId === task.id && t.status !== 'done').length : 0;
    let toastText = !isProject
      ? 'Erledigt'
      : left > 0
        ? `Projekt abgeschlossen. ${left === 1 ? 'Eine Aufgabe daraus ist' : `${left} Aufgaben daraus sind`} noch offen.`
        : 'Projekt abgeschlossen';
    if (parentProject) {
      const remaining = data.tasks.map((t) => (t.id === task.id ? { ...t, status: 'done' } : t));
      if (!findProjectSteps(parentProject, remaining, today).hasAnyStep) {
        toastText = `Erledigt. „${parentProject.title}“ hat jetzt keinen nächsten Schritt.`;
        needsNext = true;
      }
    }

    showToast(toastText, {
      undoAction: () => store.restoreTask(res.previous),
      // Anschluss nur anbieten, wenn das Projekt sonst stehen bleibt
      secondaryAction: needsNext
        ? {
            label: 'Schritt anlegen',
            onClick: () =>
              openCapture({
                heading: `Nächster Schritt: ${parentProject.title}`,
                status: 'next',
                projectId: parentProject.id
              })
          }
        : null
    });
  };

  const handleDeleteTask = (task) => {
    const deleted = store.deleteTask(task.id);
    if (deleted) showToast('Aufgabe gelöscht', { undoAction: () => store.restoreTask(deleted) });
  };

  const handleDeferTask = (task, newDueDate) => {
    const res = store.updateTask(task.id, movePatch(task, newDueDate, today));
    if (res) {
      showToast(`Verschoben: ${formatDate(newDueDate, { relative: true, weekday: true })}`, {
        undoAction: () => store.restoreTask(res.previous)
      });
    }
  };

  const handleBulkReschedule = (list, newDueDate, label) => {
    const previous = list
      .map((t) => store.updateTask(t.id, movePatch(t, newDueDate, today)))
      .filter(Boolean)
      .map((r) => r.previous);
    if (previous.length > 0) {
      showToast(`${previous.length} Aufgaben verschoben: ${label}`, {
        undoAction: () => previous.forEach((p) => store.restoreTask(p))
      });
    }
  };

  // Einsortieren mit Rückmeldung und Rückweg (Inbox, Aufräumen, „Später“)
  const handleMove = (task, patch, message) => {
    const res = store.updateTask(task.id, patch);
    if (res) showToast(message, { undoAction: () => store.restoreTask(res.previous) });
  };

  const handlePark = (task) => handleMove(task, { status: 'someday', isFocus: false, dueDate: '', deferCount: 0 }, 'In „Später“');

  const setFocus = (task) =>
    store.updateTask(task.id, planPatch(task, today, today));

  const handleMakeImportant = (task) => {
    if (isActiveFocusToday(task, today)) return;
    if (activeFocusTasks.length >= MAX_IMPORTANT) {
      setFocusNudgeTask(task);
      return;
    }
    const res = setFocus(task);
    if (res) showToast('Steht bei „Heute wichtig“', { undoAction: () => store.restoreTask(res.previous) });
  };

  // „Geplant für“ in der Aufgabe: heute geht über die Obergrenze von drei
  const handlePlan = (task, date) => {
    if (date === today) handleMakeImportant(task);
    else store.updateTask(task.id, planPatch(task, date, today));
  };

  const handleApplyFocus = (ids, removedIds) => {
    setFocusPickerOpen(false);
    const previous = [];
    for (const t of data.tasks) {
      let res = null;
      if (removedIds.includes(t.id)) res = store.updateTask(t.id, planPatch(t, '', today));
      else if (ids.includes(t.id) && !isActiveFocusToday(t, today)) res = setFocus(t);
      if (res) previous.push(res.previous);
    }
    if (removedIds.length > 0)
      showToast('„Heute wichtig“ geändert', { undoAction: () => previous.forEach((t) => store.restoreTask(t)) });
  };

  // Tagesabschluss: Ausgesuchtes gilt morgen als wichtig, der Rest von heute geht zurück in „Zu tun“
  const handleCloseDay = (ids) => {
    const tomorrow = addDays(today, 1);
    const picked = new Set(ids);
    const previous = [];
    const closedBefore = data.settings.dayClosedAt;
    for (const t of data.tasks) {
      if (t.status === 'done' || t.status === 'projects') continue;
      const wasPicked = t.isFocus && (t.focusDate || today) <= tomorrow;
      let res = null;
      if (picked.has(t.id)) {
        res = store.updateTask(t.id, planPatch(t, tomorrow, today, true));
      } else if (wasPicked) {
        res = store.updateTask(t.id, { isFocus: false, focusDate: '' });
      }
      if (res) previous.push(res.previous);
    }
    window.scrollTo(0, 0);
    if (view === 'today' && !dayClosed) tearOff(pageRef.current);
    store.updateSettings({ dayClosedAt: today });
    setPeekToday(false);
    setDayCloseOpen(false);
    showToast(dayClosed ? '„Morgen wichtig“ geändert' : 'Tag abgeschlossen. Schönen Abend.', {
      undoAction: () => {
        store.updateSettings({ dayClosedAt: closedBefore });
        previous.forEach((t) => store.restoreTask(t));
      }
    });
  };

  const handleConfirmStaleFocus = (task) => {
    if (activeFocusTasks.length >= MAX_IMPORTANT) {
      setFocusNudgeTask(task);
      return;
    }
    store.updateTask(task.id, { isFocus: true, focusDate: today });
  };

  const handleReleaseStaleFocus = (task) => {
    const res = store.updateTask(task.id, { isFocus: false, focusDate: '' });
    if (res) showToast('Zurück in „Zu tun“', { undoAction: () => store.restoreTask(res.previous) });
  };

  const handleReleaseAllStaleFocus = (staleList) => {
    const previous = staleList.map((t) => store.updateTask(t.id, { isFocus: false, focusDate: '' })).filter(Boolean);
    showToast('Zurück in „Zu tun“', {
      undoAction: () => previous.forEach((r) => store.restoreTask(r.previous))
    });
  };

  const handleSpawnNextAction = (project) =>
    openCapture({ heading: `Nächster Schritt: ${project.title}`, status: 'next', projectId: project.id });

  // Aufräumen: Nachfragen legt eine Aufgabe in „Zu tun“ an
  const handleFollowUp = (task) => {
    const base = task.title.replace(/^(Nachhaken|Nachfragen):\s*/i, '');
    const who = (task.waitingFor || '').trim();
    const created = store.addTask({
      title: `Nachfragen: ${base}${who ? ` (${who})` : ''}`,
      status: 'next',
      projectId: task.projectId || ''
    });
    showToast(`„${created.title}“ steht in „Zu tun“`, {
      undoAction: () => store.deleteTask(created.id)
    });
  };

  // Wochenplan: Ausgesuchtes ist am gewählten Tag wichtig und taucht dort von selbst auf
  const handleApplyWeek = (plans, removedIds) => {
    const previous = [];
    const lastPlanned = data.settings.lastReviewAt;
    const patch = (id, changes) => {
      const res = store.updateTask(id, changes);
      if (res) previous.push(res.previous);
    };
    removedIds.forEach((id) => patch(id, { isFocus: false, focusDate: '' }));
    for (const { id, date, whenWhere = '', planB = '' } of plans) {
      const task = data.tasks.find((t) => t.id === id);
      patch(id, {
        ...planPatch(task || {}, date, today, true),
        whenWhere: whenWhere.trim(),
        planB: planB.trim()
      });
    }
    store.updateSettings({ lastReviewAt: today });
    showToast(plans.length > 0 ? 'Woche geplant' : 'Nichts eingeplant', {
      // Aufräumen ist ein Angebot, kein Pflichtteil der Planung
      secondaryAction: untidyCount > 0 ? { label: 'Aufräumen', onClick: () => setTidyOpen(true) } : null,
      undoAction: () => {
        store.updateSettings({ lastReviewAt: lastPlanned });
        previous.forEach((t) => store.restoreTask(t));
      }
    });
  };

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

  const handleDeleteEvent = (ev) => {
    const deleted = store.deleteEvent(ev);
    if (deleted) showToast('Termin gelöscht', { undoAction: () => store.restoreEvent(deleted) });
  };

  const handleUpdateEvent = (id, patch) => {
    const res = store.updateEvent(id, patch);
    if (res) showToast('Termin aktualisiert', { undoAction: () => store.restoreEvent(res.previous) });
  };

  const handleAddTask = (partial) => {
    // Sind heute schon drei wichtig, steht sie erst einmal unter „Steht auch an“, und die App fragt nach
    if (partial.isFocus && activeFocusTasks.length >= MAX_IMPORTANT) {
      const waitingTask = store.addTask({ ...partial, status: 'next', isFocus: false, startDate: today });
      setFocusNudgeTask(waitingTask);
      return waitingTask;
    }
    const created = store.addTask(partial);
    let where = 'In der Inbox';
    if (created.status === 'projects') where = 'Projekt angelegt';
    else if (created.isFocus) where = 'Steht bei „Heute wichtig“';
    else if (created.status === 'next' && created.startDate > today)
      where = `Geplant für ${formatDate(created.startDate, { relative: true, weekday: true }).replace('Morgen', 'morgen')}`;
    else if (created.status === 'next') where = 'In „Zu tun“';
    else if (created.status === 'waiting') where = 'In „Warten“';
    else if (created.status === 'someday') where = 'In „Später“';
    showToast(where, { undoAction: () => store.deleteTask(created.id) });
    return created;
  };

  const hideBottomChrome = keyboard.open;

  const shown = dayParts(dayClosed ? addDays(today, 1) : today);
  const navItem = 'flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-[0.9375rem]';

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-primary sm:flex-row">
      {/* Desktop: Seitenleiste */}
      <aside className="hidden shrink-0 p-5 sm:flex sm:w-60 sm:flex-col sm:justify-between">
        <div className="space-y-6">
          <p className="flex items-center justify-between page-title px-3 !text-on-canvas">
            Klarheit
            {syncStatus.syncing && <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={2} aria-label="Gleicht ab" />}
          </p>
          <nav className="space-y-[3px]">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-current={view === id ? 'page' : undefined}
                className={`${navItem} ${view === id ? 'bg-surface font-semibold text-primary' : 'text-on-canvas hover:underline'}`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
                {label}
                {id === 'inbox' && inboxCount > 0 && <span className="ml-auto text-sm tabular-nums">{inboxCount}</span>}
              </button>
            ))}
          </nav>
          <button type="button" onClick={() => openCapture(null)} className="btn btn-primary w-full">
            <Plus className="h-5 w-5" strokeWidth={2} />
            Neu
          </button>
        </div>
        <button type="button" onClick={() => setSettingsOpen(true)} className={`${navItem} text-on-canvas hover:underline`}>
          <Settings className="h-5 w-5" strokeWidth={1.8} />
          Einstellungen
        </button>
      </aside>

      <main className="min-w-0 flex-1 px-3 pb-[calc(4.25rem+env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-10 sm:pb-12 sm:pt-8">
        <div
          ref={pageRef}
          className={`sheet mx-auto flex max-w-2xl flex-col px-4 sm:min-h-[calc(100dvh-5.75rem)] sm:px-8 ${view === 'inbox' ? 'pb-8' : 'pb-2'} ${
            view === 'inbox' ? 'min-h-[calc(100dvh-10.5rem)]' : 'page-height'
          }`}
        >
          <header className={view === 'today' ? 'pb-4 pt-4' : 'pb-4 pt-3'}>
            {view === 'today' ? (
              <h1 className="flex flex-wrap items-end gap-x-4 gap-y-2">
                <span className={`day-number ${shown.weekday === 'Sonntag' ? 'text-sunday' : ''}`}>{shown.day}</span>
                <span className="min-w-0">
                  {dayClosed && <span className="block text-[0.9375rem] font-semibold text-secondary">Morgen</span>}
                  <span className="day-name block">{shown.weekday}</span>
                  <span className="block text-[0.9375rem] text-secondary">
                    {shown.month}, Woche {shown.week}
                  </span>
                </span>
              </h1>
            ) : (
              <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-x-3 pr-12 sm:pr-0">
                <h1 className="page-title">{PAGE_TITLE[view]}</h1>
                {/* Gilt für alle Listen, darum neben dem Titel; selten, darum leise */}
                {view === 'lists' && (
                  <button type="button" onClick={() => setTidyOpen(true)} className="btn btn-sm btn-ghost -ml-3">
                    Aufräumen
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={syncStatus.error ? 'Einstellungen, Abgleich fehlgeschlagen' : 'Einstellungen'}
              className={`absolute right-1 ${view === 'today' ? 'top-1' : 'top-3'} flex h-[48px] w-[48px] items-center justify-center hover:bg-elevated sm:hidden ${
                syncStatus.syncing ? 'text-accent' : 'text-secondary'
              }`}
            >
              {syncStatus.syncing ? (
                <RefreshCw className="h-5 w-5 animate-spin" strokeWidth={1.8} />
              ) : (
                <Settings className="h-5 w-5" strokeWidth={1.8} />
              )}
            </button>
            {view === 'today' && data.settings.dayClosedAt === today && (
              <div className="mt-1">
                <button type="button" onClick={() => setPeekToday((v) => !v)} className="btn btn-sm btn-ghost -ml-3">
                  {dayClosed ? 'Zurück zu heute' : 'Weiter zu morgen'}
                </button>
              </div>
            )}
          </header>

          {syncStatus.offline && syncStatus.connected && (
            <p className="mb-5 text-sm text-secondary">
              Offline. {syncStatus.pendingCount === 1 ? '1 Änderung wartet' : syncStatus.pendingCount > 1 ? `${syncStatus.pendingCount} Änderungen warten` : 'Änderungen warten'} auf die nächste Verbindung.
            </p>
          )}

          {syncStatus.storageFull && (
            <p className="mb-5 text-sm text-danger">
              Der Speicher ist voll. Neue Änderungen gehen beim Schließen verloren. Speichere in den Einstellungen eine Sicherung und lösche dann alte erledigte Aufgaben.
            </p>
          )}

          {syncStatus.unreadable && (
            <p className="mb-5 text-sm text-danger">
              Die gespeicherten Daten waren nicht lesbar. Eine Kopie bleibt auf diesem Gerät. Lade in den Einstellungen deine letzte Sicherung und verbinde Nextcloud neu.
            </p>
          )}

          {!syncStatus.offline && syncStatus.error && (
            <div className="strip mb-5 flex items-stretch text-sm">
              <span className="flex min-w-0 flex-1 items-center break-words pr-3 py-2.5 text-danger">{syncStatus.error}</span>
              <button type="button" onClick={() => (syncStatus.errorSetup ? setSettingsOpen(true) : store.syncNow())} className="strip-cell min-h-[48px] shrink-0 px-3.5 font-semibold text-accent hover:bg-elevated">
                {syncStatus.errorSetup ? 'Einstellungen' : 'Noch einmal'}
              </button>
            </div>
          )}

          {view === 'today' && (
            <TodayView
              tasks={tasks}
              events={events}
              nextcloud={data.settings.nextcloud}
              importantDone={importantDone}
              onOpenSyncSettings={() => setSettingsOpen(true)}
              onOpenFocusPicker={() => setFocusPickerOpen(true)}
              onOpenUpcoming={setUpcomingDay}
              onOpenDayClose={() => setDayCloseOpen(true)}
              onPlanWeek={() => setWeekPlanOpen(true)}
              onSnoozeWeekPlan={() => store.updateSettings({ reviewSnoozedAt: today })}
              onSelectEvent={selectEvent}
              onToggleDone={handleToggleDone}
              onConfirmStaleFocus={handleConfirmStaleFocus}
              onReleaseStaleFocus={handleReleaseStaleFocus}
              onReleaseAllStaleFocus={handleReleaseAllStaleFocus}
              onSelectTask={selectItem}
              onDeferTask={handleDeferTask}
              onPark={handlePark}
              onDeleteTask={handleDeleteTask}
              onBulkReschedule={handleBulkReschedule}
              onUpdateTask={store.updateTask}
              welcomeBack={awayDays >= 3}
              dayClosed={dayClosed}
              weekPlanDue={weekPlanDue}
              backupDue={backupDue}
              savedBefore={Boolean(data.settings.lastBackupAt)}
              onSnoozeBackup={() => store.updateSettings({ backupSnoozedAt: today })}
            />
          )}

          {view === 'inbox' && (
            <InboxView
              tasks={tasks}
              inputRef={inboxInputRef}
              onAddTask={store.addTask}
              onMove={handleMove}
              onMakeImportant={handleMakeImportant}
              onToggleDone={handleToggleDone}
              onSelectTask={selectItem}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {view === 'lists' && (
            <ListsView
              tasks={tasks}
              tab={listsTab}
              onTabChange={setListsTab}
              onToggleDone={handleToggleDone}
              canPick={!dayClosed}
              importantDone={importantDone}
              onOpenFocusPicker={() => setFocusPickerOpen(true)}
              onSelectTask={selectItem}
              onSpawnNextAction={handleSpawnNextAction}
              onPlanWeek={() => setWeekPlanOpen(true)}
            />
          )}
          <div className="sheet-rest" aria-hidden="true" />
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
                    : `calc(${view === 'inbox' || anySheetOpen ? '9rem' : '4.75rem'} + env(safe-area-inset-bottom))`
                }
          }
          role="status"
          aria-live="polite"
        >
          <div
            key={toast.key}
            className="pointer-events-auto flex w-full max-w-md flex-wrap items-center gap-x-1 rounded-lg bg-[var(--bg-toast)] py-1 pl-4 pr-1 text-[var(--text-toast)]"
          >
            <span className="min-w-0 flex-[1_1_10rem] break-words py-2 text-[0.9375rem] leading-snug">{toast.message}</span>
            <span className="ml-auto flex shrink-0 items-center">
              {[toast.secondaryAction, toast.undoAction && { label: toast.undoLabel, onClick: toast.undoAction }].filter(Boolean).map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => {
                    setToast(null);
                    a.onClick();
                  }}
                  className="min-h-[48px] px-3 text-[0.9375rem] font-semibold underline underline-offset-4"
                >
                  {a.label}
                </button>
              ))}
            </span>
          </div>
        </div>
      )}

      {/* Handy: Navigation mit „Neu“ an festem Platz, damit nichts über den Streifen schwebt */}
      {!hideBottomChrome && (
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 bg-canvas text-on-canvas sm:hidden">
          <div className="grid h-16 grid-cols-[1fr_1fr_1fr_84px]">
            {NAV_ITEMS.map(({ id, label }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setView(id);
                    window.scrollTo(0, 0);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="flex items-center justify-center text-[min(1rem,4.6vw)]"
                >
                  <span className={`border-b-[3px] pb-0.5 pt-[5px] tabular-nums ${active ? 'border-current font-bold' : 'border-transparent'}`}>
                    {label}
                    {id === 'inbox' && inboxCount > 0 && ` ${inboxCount}`}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={openContextCapture}
              aria-label={view === 'lists' && listsTab === 'projects' ? 'Neues Projekt' : 'Neu'}
              className="flex items-center justify-center bg-focus text-on-accent active:opacity-80"
            >
              <Plus className="h-7 w-7" strokeWidth={2} />
            </button>
          </div>
        </nav>
      )}

      {/* Sheets */}
      <CaptureSheet
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onDiscard={(draft) => showToast('Nicht gespeichert', { undoLabel: 'Weiterschreiben', undoAction: () => openCapture(draft) })}
        preset={capturePreset}
        projects={openProjects}
        calendars={data.settings.nextcloud?.calendars || []}
        nextcloudConnected={syncStatus.connected}
        onAddTask={handleAddTask}
        onAddEvent={(ev) => {
          const created = store.addEvent(ev);
          const shownFrom = addDays(ev.date, -DAYS_AHEAD);
          showToast(
            `Termin gespeichert: ${formatDate(ev.date, { relative: true, weekday: true })}${shownFrom > today ? `, hier zu sehen ab ${formatDate(shownFrom)}` : ''}`,
            { undoAction: () => store.deleteEvent(created) }
          );
        }}
      />

      <FocusPickerSheet
        open={focusPickerOpen}
        onClose={() => setFocusPickerOpen(false)}
        tasks={tasks}
        projects={openProjects}
        onApply={handleApplyFocus}
        onCreateNew={() => openCapture({ status: 'next', isFocus: true })}
      />

      <UpcomingSheet
        open={Boolean(upcomingDay)}
        day={upcomingDay}
        onClose={() => setUpcomingDay('')}
        tasks={tasks}
        events={events}
        nextcloud={data.settings.nextcloud}
        onSelectEvent={selectEvent}
        onSelectTask={selectItem}
      />

      <DayCloseSheet
        open={dayCloseOpen}
        onClose={() => setDayCloseOpen(false)}
        tasks={tasks}
        events={events}
        onAddTask={store.addTask}
        onCloseDay={handleCloseDay}
      />

      <EventSheet
        open={Boolean(selectedEvent)}
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onUpdateEvent={handleUpdateEvent}
        onDeleteEvent={handleDeleteEvent}
        calendars={data.settings.nextcloud?.calendars || []}
        nextcloudConnected={syncStatus.connected}
      />

      <WeekPlanSheet
        open={weekPlanOpen}
        onClose={() => setWeekPlanOpen(false)}
        tasks={tasks}
        events={events}
        onAddTask={store.addTask}
        onApply={handleApplyWeek}
      />

      <TidySheet
        open={tidyOpen}
        onClose={() => setTidyOpen(false)}
        tasks={tasks}
        onAddTask={store.addTask}
        onUpdateTask={store.updateTask}
        onMove={handleMove}
        onMakeImportant={handleMakeImportant}
        onToggleDone={handleToggleDone}
        onDeleteTask={handleDeleteTask}
        onSelectTask={selectItem}
        onFollowUp={handleFollowUp}
      />

      {selectedProject && (
        <ProjectSheet
          project={selectedProject}
          tasks={data.tasks}
          onClose={() => setSelectedProjectId(null)}
          onUpdate={store.updateTask}
          onAddTask={store.addTask}
          onToggleDone={handleToggleDone}
          onSelectTask={selectItem}
          onDeleteProject={handleDeleteProject}
          onCompleteProject={handleCompleteProject}
          onMakeTask={(p) => handleMove(p, { status: 'next' }, 'Aufgabe in „Zu tun“')}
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
          onToggleDone={(t) => {
            setSelectedTaskId(null);
            handleToggleDone(t);
          }}
          onPlan={handlePlan}
        />
      )}

      {/* Sanftes WIP-Limit (3 Fokus-Aufgaben) — als Sheet, damit es auch über Editoren sichtbar ist */}
      <Sheet
        open={Boolean(focusNudgeTask)}
        onClose={() => setFocusNudgeTask(null)}
        title="Heute sind schon drei wichtig"
        subtitle="Welche soll dafür warten?"
        size="sm"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setFocus(focusNudgeTask);
                setFocusNudgeTask(null);
              }}
              className="btn btn-ghost -ml-4"
            >
              Trotzdem dazunehmen
            </button>
            <button type="button" onClick={() => setFocusNudgeTask(null)} className="btn btn-secondary">
              So lassen
            </button>
          </div>
        }
        bodyClassName="rack"
      >
        {activeFocusTasks.map((ft) => (
          <button
            key={ft.id}
            type="button"
            onClick={() => {
              store.updateTask(ft.id, { isFocus: false, focusDate: '' });
              setFocus(focusNudgeTask);
              setFocusNudgeTask(null);
            }}
            className="strip flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left text-base leading-snug hover:bg-elevated"
          >
            <span className="min-w-0 break-words text-primary">{ft.title}</span>
            <span className="shrink-0 text-sm font-semibold text-accent">Tauschen</span>
          </button>
        ))}
      </Sheet>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={data.settings.theme}
        onChangeTheme={(theme) => store.updateSettings({ theme })}
        nextcloud={data.settings.nextcloud}
        syncStatus={syncStatus}
        lastBackupAt={data.settings.lastBackupAt}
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
  );
}
