import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Inbox, ListTodo, CalendarDays, Plus, WifiOff, RefreshCw, Compass, RotateCcw, Settings } from 'lucide-react';
import { useLocalStore } from './hooks/useLocalStore';
import { useKeyboard } from './hooks/useKeyboard';
import { formatHeaderDate, formatDate, toISODate, addDays, daysBetween, isActiveFocusToday } from './utils/dates';
import { computeNextRecurrence, findProjectSteps } from './utils/caldav';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import Sheet from './components/ui/Sheet';
import TodayView from './components/TodayView';
import InboxView from './components/InboxView';
import ListsView from './components/ListsView';
import TaskSheet from './components/TaskSheet';
import ProjectSheet from './components/ProjectSheet';
import CaptureSheet from './components/CaptureSheet';
import EventSheet from './components/EventSheet';
import FocusPickerSheet from './components/FocusPickerSheet';
import WeeklyReviewSheet from './components/WeeklyReviewSheet';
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
  planned: { status: 'next', startDate: 'tomorrow' },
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

  const [view, setView] = useState('today');
  const [listsTab, setListsTab] = useState('next');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState(null);
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusNudgeTask, setFocusNudgeTask] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const today = toISODate();

  // Wiedereinstieg: wie lange war die App zu? (einmal beim Start gemessen, danach auf heute gesetzt)
  const [awayDays] = useState(() =>
    data.settings.lastSeenDate ? daysBetween(data.settings.lastSeenDate, today) : 0
  );
  useEffect(() => {
    if (data.settings.lastSeenDate !== today) store.updateSettings({ lastSeenDate: today });
  }, [data.settings.lastSeenDate, today, store.updateSettings]);

  const showToast = useCallback((message, { undoAction = null, secondaryAction = null } = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoAction, secondaryAction, key: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 5500);
  }, []);

  useEffect(() => () => toastTimerRef.current && clearTimeout(toastTimerRef.current), []);

  const inboxCount = useMemo(() => data.tasks.filter((t) => t.status === 'inbox').length, [data.tasks]);
  const activeFocusTasks = useMemo(() => data.tasks.filter((t) => isActiveFocusToday(t, today)), [data.tasks, today]);
  const openProjects = useMemo(() => data.tasks.filter((t) => t.status === 'projects'), [data.tasks]);
  const selectedTask = useMemo(() => data.tasks.find((t) => t.id === selectedTaskId) || null, [data.tasks, selectedTaskId]);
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

  const daysSinceReview = data.settings.lastReviewAt ? daysBetween(data.settings.lastReviewAt, today) : null;
  const reviewDue = daysSinceReview !== null && daysSinceReview >= 7;

  const anySheetOpen = Boolean(
    selectedTaskId ||
      selectedProjectId ||
      selectedEvent ||
      captureOpen ||
      focusPickerOpen ||
      reviewOpen ||
      settingsOpen ||
      focusNudgeTask
  );

  const openCapture = useCallback((preset = null) => {
    const resolved = preset ? { ...preset } : null;
    if (resolved?.startDate === 'tomorrow') resolved.startDate = addDays(toISODate(), 1);
    setCapturePreset(resolved);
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
    if (view === 'lists') openCapture(LIST_TAB_PRESET[listsTab] || null);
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
          isFocus: false,
          focusDate: '',
          deferCount: 0
        });
        if (wasFocusTask) store.recordFocusDoneToday(task.id, true);
        if (res) {
          showToast(`Erledigt. Nächster Termin: ${formatDate(nextRec.nextDate, { relative: true, weekday: true })}`, {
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

    let toastText = isProject ? 'Projekt abgeschlossen' : 'Aufgabe erledigt';
    if (parentProject) {
      const remaining = data.tasks.map((t) => (t.id === task.id ? { ...t, status: 'done' } : t));
      if (!findProjectSteps(parentProject, remaining, today).hasAnyStep) {
        toastText = `Letzter Schritt für „${parentProject.title}“ erledigt`;
      }
    }

    showToast(toastText, {
      undoAction: () => store.restoreTask(res.previous),
      secondaryAction: !isProject
        ? {
            label: '+ Nächster Schritt',
            onClick: () =>
              openCapture({
                heading: parentProject ? `Nächster Schritt: ${parentProject.title}` : 'Anschluss-Schritt erfassen',
                status: 'next',
                projectId: parentProject?.id || ''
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
    const res = store.updateTask(task.id, { dueDate: newDueDate, deferCount: (task.deferCount || 0) + 1 });
    if (res) {
      showToast(`Neu geplant: ${formatDate(newDueDate, { relative: true, weekday: true })}`, {
        undoAction: () => store.restoreTask(res.previous)
      });
    }
  };

  const handleBulkReschedule = (list, newDueDate, label) => {
    const previous = list
      .map((t) => store.updateTask(t.id, { dueDate: newDueDate, deferCount: (t.deferCount || 0) + 1 }))
      .filter(Boolean)
      .map((r) => r.previous);
    if (previous.length > 0) {
      showToast(`${previous.length} Aufgaben neu geplant: ${label}`, {
        undoAction: () => previous.forEach((p) => store.restoreTask(p))
      });
    }
  };

  const setFocus = (task) =>
    store.updateTask(task.id, {
      isFocus: true,
      focusDate: today,
      status: task.status === 'inbox' ? 'next' : task.status
    });

  const handleToggleFocus = (task) => {
    if (task.isFocus && (!task.focusDate || task.focusDate >= today)) {
      store.updateTask(task.id, { isFocus: false });
      return;
    }
    if (activeFocusTasks.length >= 3) {
      setFocusNudgeTask(task);
      return;
    }
    setFocus(task);
  };

  const handleConfirmStaleFocus = (task) => {
    if (activeFocusTasks.length >= 3) {
      setFocusNudgeTask(task);
      return;
    }
    store.updateTask(task.id, { isFocus: true, focusDate: today });
  };

  const handleReleaseStaleFocus = (task) => {
    const res = store.updateTask(task.id, { isFocus: false, focusDate: '' });
    if (res) showToast('Zurück in „Nächste“', { undoAction: () => store.restoreTask(res.previous) });
  };

  const handleReleaseAllStaleFocus = (staleList) => {
    const previous = staleList.map((t) => store.updateTask(t.id, { isFocus: false, focusDate: '' })).filter(Boolean);
    showToast('Fokus für heute freigeräumt', {
      undoAction: () => previous.forEach((r) => store.restoreTask(r.previous))
    });
  };

  const handleSpawnNextAction = (project) =>
    openCapture({ heading: `Nächster Schritt: ${project.title}`, status: 'next', projectId: project.id });

  // Wochencheck: Nachhaken legt eine neue Aufgabe in „Nächste“ an
  const handleFollowUp = (task) => {
    const base = task.title.replace(/^Nachhaken:\s*/i, '');
    const who = (task.waitingFor || '').trim();
    const created = store.addTask({
      title: `Nachhaken: ${base}${who ? ` (${who})` : ''}`,
      status: 'next',
      projectId: task.projectId || ''
    });
    showToast(`Aufgabe „${created.title}“ in „Nächste“ angelegt`, {
      undoAction: () => store.deleteTask(created.id)
    });
  };

  // Wochencheck Schritt 5: vorgemerkte Fokus-Aufgaben für den Wochenstart
  const handleApplyWeekFocus = (ids) => {
    const dow = new Date().getDay();
    const weekStart = dow === 6 ? addDays(today, 2) : dow === 0 ? addDays(today, 1) : today;
    const pickSet = new Set(ids);
    for (const t of activeFocusTasks) {
      if (!pickSet.has(t.id)) store.updateTask(t.id, { isFocus: false, focusDate: '' });
    }
    const activeIds = new Set(activeFocusTasks.map((t) => t.id));
    for (const id of ids) {
      if (!activeIds.has(id)) store.updateTask(id, { isFocus: true, focusDate: weekStart });
    }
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
    const created = store.addTask(partial);
    let where = 'In der Inbox';
    if (created.status === 'projects') where = 'Projekt angelegt';
    else if (created.status === 'next' && created.startDate > today)
      where = `Geplant ab ${formatDate(created.startDate, { relative: true, weekday: true })}`;
    else if (created.isFocus) where = 'Im Fokus für heute';
    else if (created.status === 'next') where = 'In „Nächste“';
    else if (created.status === 'waiting') where = 'In „Warten“';
    else if (created.status === 'someday') where = 'In „Später“';
    showToast(created.status === 'projects' ? `Projekt „${created.title}“ angelegt` : `${where} gespeichert`, {
      undoAction: () => store.deleteTask(created.id)
    });
    return created;
  };

  const hiddenCalendars = data.settings.nextcloud?.hiddenCalendars || [];
  const hideBottomChrome = keyboard.open;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-primary sm:flex-row">
      {/* Desktop: ruhige Seitenleiste */}
      <aside className="hidden shrink-0 border-r border-subtle p-5 sm:flex sm:w-56 sm:flex-col sm:justify-between">
        <div className="space-y-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-block h-2 w-2 rounded-full bg-focus" />
              <span className="font-serif text-lg tracking-[-0.01em] text-primary">Klarheit</span>
            </div>
            {syncStatus.syncing && (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-accent" strokeWidth={1.7} aria-label="Synchronisiert" />
            )}
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-current={view === id ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-sm transition-colors ${
                  view === id ? 'bg-elevated font-medium text-primary' : 'text-secondary hover:bg-surface hover:text-primary'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" strokeWidth={1.7} />
                  {label}
                </span>
                {id === 'inbox' && inboxCount > 0 && <span className="text-xs tabular-nums text-secondary">{inboxCount}</span>}
              </button>
            ))}
          </nav>

          <div className="space-y-1.5">
            <button type="button" onClick={() => openCapture(null)} className="btn btn-primary w-full">
              <Plus className="h-4 w-4" strokeWidth={2} />
              Aufgabe
            </button>
            <button type="button" onClick={() => openCapture({ mode: 'event' })} className="btn btn-secondary w-full">
              <CalendarDays className="h-4 w-4" strokeWidth={1.7} />
              Termin
            </button>
          </div>
        </div>

        <div className="space-y-1 border-t border-subtle pt-5">
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-2.5 text-xs text-secondary hover:bg-surface hover:text-primary"
          >
            <span className="flex items-center gap-2">
              <Compass className="h-4 w-4" strokeWidth={1.7} />
              Wochencheck
            </span>
            {reviewDue && <span className="h-2 w-2 rounded-full bg-focus" aria-label="wieder fällig" />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-2.5 text-xs text-secondary hover:bg-surface hover:text-primary"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4" strokeWidth={1.7} />
              Einstellungen
            </span>
            {syncStatus.offline && syncStatus.connected && <span className="text-xs text-secondary">Offline</span>}
          </button>
        </div>
      </aside>

      {/* Hauptbereich — ≥ 88 px Luft über FAB & Navigation */}
      <main className="min-w-0 flex-1 pb-32 sm:pb-12">
        <div className="mx-auto max-w-2xl px-5 pt-6 sm:px-10 sm:pt-10">
          <header className="flex items-start justify-between gap-3 pb-6">
            <div className="min-w-0">
              <h1 className="font-serif text-[28px] font-normal leading-tight tracking-[-0.01em] text-primary">
                {PAGE_TITLE[view]}
              </h1>
              {view === 'today' && <p className="mt-1 text-xs text-secondary">{formatHeaderDate()}</p>}
            </div>

            <div className="-mr-2 flex shrink-0 items-center gap-1 sm:hidden">
              {syncStatus.syncing && (
                <span aria-label="Synchronisiert" className="flex h-11 w-8 items-center justify-center text-accent">
                  <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={1.7} />
                </span>
              )}
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                className="relative inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-subtle bg-surface px-3.5 text-xs font-medium text-secondary transition-colors hover:text-primary"
              >
                <Compass className="h-4 w-4" strokeWidth={1.7} />
                Wochencheck
                {reviewDue && (
                  <>
                    <span aria-hidden="true" className="ml-0.5 h-2 w-2 rounded-full bg-focus" />
                    <span className="sr-only">(wieder dran)</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={syncStatus.error ? 'Einstellungen – Sync-Fehler' : 'Einstellungen'}
                className={`icon-btn relative ${syncStatus.error ? 'text-accent' : ''}`}
              >
                <Settings className="h-[19px] w-[19px]" strokeWidth={1.7} />
                {syncStatus.error && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-focus" />}
              </button>
            </div>
          </header>

          {syncStatus.offline && syncStatus.connected && (
            <div className="card mb-5 flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-secondary">
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                Offline — Änderungen bleiben lokal und syncen später
              </span>
              {syncStatus.pendingCount > 0 && <span className="shrink-0 tabular-nums">{syncStatus.pendingCount}</span>}
            </div>
          )}

          {!syncStatus.offline && syncStatus.error && (
            <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-danger/40 bg-danger-soft py-1 pl-3.5 pr-1 text-xs">
              <span className="text-danger">{syncStatus.error}</span>
              <button type="button" onClick={() => store.syncNow()} className="btn btn-sm btn-ghost shrink-0 text-primary">
                Erneut
              </button>
            </div>
          )}

          {view === 'today' && (
            <TodayView
              tasks={data.tasks}
              events={data.events}
              nextcloud={data.settings.nextcloud}
              focusDoneTodayIds={data.settings.focusDoneToday?.date === today ? data.settings.focusDoneToday.ids || [] : []}
              onOpenSyncSettings={() => setSettingsOpen(true)}
              onOpenFocusPicker={() => setFocusPickerOpen(true)}
              onSelectEvent={setSelectedEvent}
              onToggleDone={handleToggleDone}
              onToggleFocus={handleToggleFocus}
              onConfirmStaleFocus={handleConfirmStaleFocus}
              onReleaseStaleFocus={handleReleaseStaleFocus}
              onReleaseAllStaleFocus={handleReleaseAllStaleFocus}
              onSelectTask={selectItem}
              onDeferTask={handleDeferTask}
              onBulkReschedule={handleBulkReschedule}
              onUpdateTask={store.updateTask}
              welcomeBack={awayDays >= 3}
              dayClosed={data.settings.dayClosedAt === today}
              onCloseDay={() => {
                store.updateSettings({ dayClosedAt: today });
                showToast('Schönen Abend.');
              }}
            />
          )}

          {view === 'inbox' && (
            <InboxView
              tasks={data.tasks}
              onAddTask={store.addTask}
              onUpdateTask={store.updateTask}
              onToggleDone={handleToggleDone}
              onSelectTask={selectItem}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {view === 'lists' && (
            <ListsView
              tasks={data.tasks}
              tab={listsTab}
              onTabChange={setListsTab}
              onToggleDone={handleToggleDone}
              onToggleFocus={handleToggleFocus}
              onSelectTask={selectItem}
              onUpdateTask={store.updateTask}
              onDeferTask={handleDeferTask}
              onSpawnNextAction={handleSpawnNextAction}
            />
          )}
        </div>
      </main>

      {/* Abschluss-Snackbar: Nachricht + einzeilige Compact-Buttons (brechen als Gruppe um, nie gequetscht) */}
      {toast && (
        <div
          className="pointer-events-none fixed inset-x-4 z-[90] flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end"
          style={{ bottom: hideBottomChrome ? keyboard.inset + 16 : 'calc(8.5rem + env(safe-area-inset-bottom))' }}
          role="status"
          aria-live="polite"
        >
          <div
            key={toast.key}
            className="pointer-events-auto flex w-full max-w-md flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-subtle bg-elevated py-1.5 pl-4 pr-1.5 text-primary shadow-lg"
          >
            <span className="line-clamp-2 min-w-0 flex-[1_1_12rem] py-1.5 text-[13px] leading-snug">{toast.message}</span>
            <span className="ml-auto flex shrink-0 items-center">
              {toast.secondaryAction && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = toast.secondaryAction.onClick;
                    setToast(null);
                    fn();
                  }}
                  className="btn btn-sm btn-ghost text-primary"
                >
                  {toast.secondaryAction.label}
                </button>
              )}
              {toast.undoAction && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = toast.undoAction;
                    setToast(null);
                    fn();
                  }}
                  className="btn btn-sm btn-ghost text-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                  Rückgängig
                </button>
              )}
            </span>
          </div>
        </div>
      )}

      {/* Mobile FAB: ein Tipp → Capture-Sheet (kontextabhängig vorbelegt) */}
      {view !== 'inbox' && !hideBottomChrome && (
        <button
          type="button"
          onClick={openContextCapture}
          aria-label={view === 'lists' && listsTab === 'projects' ? 'Neues Projekt' : 'Neu erfassen'}
          className="fixed right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-focus text-on-accent shadow-lg transition-transform active:scale-95 sm:hidden"
          style={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}
        >
          <Plus className="h-6 w-6" strokeWidth={2} />
        </button>
      )}

      {/* Mobile: 3-Tab-Navigation (blendet sich bei offener Tastatur aus) */}
      {!hideBottomChrome && (
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-subtle bg-canvas/95 backdrop-blur-md sm:hidden">
          <div className="grid h-14 grid-cols-3">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
                    active ? 'font-medium text-primary' : 'text-secondary'
                  }`}
                >
                  <span className="relative">
                    <Icon className={`h-5 w-5 ${active ? 'text-accent' : ''}`} strokeWidth={active ? 1.9 : 1.6} />
                    {id === 'inbox' && inboxCount > 0 && (
                      <span className="absolute -right-4 -top-1 text-[11px] font-medium tabular-nums text-secondary">
                        {inboxCount}
                        <span className="sr-only"> in der Inbox</span>
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Sheets */}
      <CaptureSheet
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        preset={capturePreset}
        projects={openProjects}
        calendars={data.settings.nextcloud?.calendars || []}
        nextcloudConnected={syncStatus.connected}
        onAddTask={handleAddTask}
        onAddEvent={(ev) => {
          store.addEvent(ev);
          showToast(`Termin gespeichert: ${formatDate(ev.date, { relative: true, weekday: true })}`);
        }}
      />

      <FocusPickerSheet
        open={focusPickerOpen}
        onClose={() => setFocusPickerOpen(false)}
        tasks={data.tasks}
        projects={openProjects}
        onPickTask={handleToggleFocus}
        onCreateNewFocusTask={() => openCapture({ heading: 'Neue Fokus-Aufgabe', status: 'next', isFocus: true })}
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

      <WeeklyReviewSheet
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        tasks={data.tasks}
        events={data.events}
        hiddenCalendars={hiddenCalendars}
        lastReviewAt={data.settings.lastReviewAt}
        onAddTask={store.addTask}
        onUpdateTask={store.updateTask}
        onToggleDone={handleToggleDone}
        onSelectTask={selectItem}
        onFollowUp={handleFollowUp}
        onApplyWeekFocus={handleApplyWeekFocus}
        onFinishReview={() => {
          store.updateSettings({ lastReviewAt: toISODate() });
        }}
      />

      {selectedProject && (
        <ProjectSheet
          project={selectedProject}
          tasks={data.tasks}
          onClose={() => setSelectedProjectId(null)}
          onUpdate={store.updateTask}
          onAddTask={store.addTask}
          onToggleDone={handleToggleDone}
          onToggleFocus={handleToggleFocus}
          onSelectTask={selectItem}
          onDeferTask={handleDeferTask}
          onDeleteProject={handleDeleteProject}
          onCompleteProject={handleCompleteProject}
        />
      )}

      {selectedTask && selectedTask.status !== 'projects' && (
        <TaskSheet
          task={selectedTask}
          projects={openProjects}
          onClose={() => setSelectedTaskId(null)}
          onUpdate={store.updateTask}
          onDelete={handleDeleteTask}
          onToggleFocus={handleToggleFocus}
        />
      )}

      {/* Sanftes WIP-Limit (3 Fokus-Aufgaben) — als Sheet, damit es auch über Editoren sichtbar ist */}
      <Sheet
        open={Boolean(focusNudgeTask)}
        onClose={() => setFocusNudgeTask(null)}
        title="Schon 3 im Fokus"
        subtitle="Möchtest du eine andere dafür freigeben? Weniger ist hier mehr."
        size="sm"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setFocus(focusNudgeTask);
                setFocusNudgeTask(null);
              }}
              className="btn btn-ghost -ml-3"
            >
              Trotzdem als 4. setzen
            </button>
            <button type="button" onClick={() => setFocusNudgeTask(null)} className="btn btn-secondary">
              Belassen
            </button>
          </div>
        }
        bodyClassName="space-y-2"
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
            className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border border-subtle bg-canvas px-3.5 py-2 text-left text-sm hover:bg-elevated"
          >
            <span className="min-w-0 break-words text-primary">{ft.title}</span>
            <span className="shrink-0 text-xs font-medium text-accent">Tauschen</span>
          </button>
        ))}
      </Sheet>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        darkMode={data.settings.darkMode}
        onToggleDarkMode={() => store.updateSettings({ darkMode: !data.settings.darkMode })}
        nextcloud={data.settings.nextcloud}
        syncStatus={syncStatus}
        lastBackupAt={data.settings.lastBackupAt}
        onSaveNextcloud={store.updateNextcloudSettings}
        onToggleCalendarVisibility={handleToggleCalendarVisibility}
        onSyncNow={store.syncNow}
        onExport={store.exportBackup}
        onImport={store.importBackup}
        onResetEmpty={store.resetToEmpty}
        onResetSample={store.resetToSample}
      />
    </div>
  );
}
