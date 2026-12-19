import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Sun,
  Moon,
  Inbox,
  ListTodo,
  CalendarDays,
  Plus,
  Cloud,
  CloudOff,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';
import { useLocalStore } from './hooks/useLocalStore';
import {
  formatHeaderDate,
  formatRelativeTime,
  formatShortDate,
  toISODate,
  daysBetween,
  isActiveFocusToday
} from './utils/dates';
import { computeNextRecurrence, findProjectSteps } from './utils/caldav';
import TodayView from './components/TodayView';
import InboxView from './components/InboxView';
import ListsView from './components/ListsView';
import TaskDrawer from './components/TaskDrawer';
import QuickCaptureModal from './components/QuickCaptureModal';
import EventModal from './components/EventModal';
import WeeklyReviewModal from './components/WeeklyReviewModal';
import SyncSettingsModal from './components/SyncSettingsModal';

const NAV_ITEMS = [
  { id: 'today', label: 'Heute', icon: CalendarDays },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'lists', label: 'Listen', icon: ListTodo }
];

export default function App() {
  const store = useLocalStore();
  const { data, syncStatus } = store;

  const [view, setView] = useState('today');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState(null);
  const [eventModalDate, setEventModalDate] = useState('');
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [focusNudgeTask, setFocusNudgeTask] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const today = toISODate();

  const showToast = useCallback((message, { undoAction = null, secondaryAction = null } = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoAction, secondaryAction });
    toastTimerRef.current = setTimeout(() => setToast(null), 5500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Desktop-Shortcuts: Esc schließt Modals, n = Erfassen, r = Sync, 1/2/3 = Tabs
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedTaskId) setSelectedTaskId(null);
        else if (eventModalOpen) {
          setEventModalOpen(false);
          setSelectedEvent(null);
        } else if (captureOpen) setCaptureOpen(false);
        else if (reviewOpen) setReviewOpen(false);
        else if (syncOpen) setSyncOpen(false);
        else if (focusNudgeTask) setFocusNudgeTask(null);
        return;
      }

      const tag = document.activeElement?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable;
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (selectedTaskId || captureOpen || eventModalOpen || reviewOpen || syncOpen) return;

      if (e.key === 'n') {
        e.preventDefault();
        setCapturePreset(null);
        setCaptureOpen(true);
      } else if (e.key === 'e') {
        e.preventDefault();
        setSelectedEvent(null);
        setEventModalDate(toISODate());
        setEventModalOpen(true);
      } else if (e.key === 'r' && syncStatus.connected && !syncStatus.offline) {
        e.preventDefault();
        store.syncNow();
      } else if (e.key === '1') {
        setView('today');
      } else if (e.key === '2') {
        setView('inbox');
      } else if (e.key === '3') {
        setView('lists');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedTaskId,
    captureOpen,
    eventModalOpen,
    reviewOpen,
    syncOpen,
    focusNudgeTask,
    syncStatus.connected,
    syncStatus.offline,
    store
  ]);

  const inboxCount = useMemo(
    () => data.tasks.filter((t) => t.status === 'inbox').length,
    [data.tasks]
  );

  const activeFocusTasks = useMemo(
    () => data.tasks.filter((t) => isActiveFocusToday(t, today)),
    [data.tasks, today]
  );

  const openProjects = useMemo(
    () => data.tasks.filter((t) => t.status === 'projects'),
    [data.tasks]
  );

  const selectedTask = useMemo(
    () => data.tasks.find((t) => t.id === selectedTaskId) || null,
    [data.tasks, selectedTaskId]
  );

  const reviewOverdue = useMemo(() => {
    if (!data.settings.lastReviewAt) return false;
    return daysBetween(data.settings.lastReviewAt, today) >= 7;
  }, [data.settings.lastReviewAt, today]);

  const openQuickCapture = (preset = null) => {
    setCapturePreset(preset);
    setCaptureOpen(true);
  };

  const handleToggleDone = (task) => {
    const wasDone = task.status === 'done';

    // Wiederkehrende Aufgabe (Tasks.org RRULE): sicher auf den nächsten Zyklus fortschreiben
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
          showToast(`Erledigt · Nächster Termin: ${formatShortDate(nextRec.nextDate)}`, {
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
      isFocus: restoreAsFocus ? true : false,
      ...(restoreAsFocus ? { focusDate: today } : {})
    });
    if (!res) return;

    if (!wasDone) {
      const isProject = task.status === 'projects';
      const parentProject =
        !isProject && task.projectId
          ? openProjects.find((p) => p.id === task.projectId)
          : null;

      let toastText = isProject ? 'Projekt abgeschlossen' : 'Aufgabe erledigt';
      if (parentProject) {
        const remainingTasks = data.tasks.map((t) =>
          t.id === task.id ? { ...t, status: 'done' } : t
        );
        const stepInfo = findProjectSteps(parentProject, remainingTasks, today);
        if (!stepInfo.hasAnyStep) {
          toastText = `Letzter Schritt für „${parentProject.title}“ erledigt`;
        }
      }

      showToast(toastText, {
        undoAction: () => store.restoreTask(res.previous),
        secondaryAction: !isProject
          ? {
              label: '+ Nächster Schritt',
              onClick: () =>
                openQuickCapture({
                  heading: parentProject
                    ? `Nächster Schritt · ${parentProject.title}`
                    : 'Anschluss-Schritt erfassen',
                  status: 'next',
                  projectId: parentProject?.id || ''
                })
            }
          : null
      });
    }
  };

  const handleDeleteTask = (task) => {
    const deleted = store.deleteTask(task.id);
    if (!deleted) return;
    showToast('Gelöscht', {
      undoAction: () => store.restoreTask(deleted)
    });
  };

  const handleDeferTask = (task, newDueDate) => {
    const res = store.updateTask(task.id, {
      dueDate: newDueDate,
      deferCount: (task.deferCount || 0) + 1
    });
    if (!res) return;
    showToast('Neu terminiert', {
      undoAction: () => store.restoreTask(res.previous)
    });
  };

  const handleToggleFocus = (task) => {
    if (task.isFocus && (!task.focusDate || task.focusDate >= today)) {
      store.updateTask(task.id, { isFocus: false });
      return;
    }
    if (activeFocusTasks.length >= 3) {
      setFocusNudgeTask(task);
      return;
    }
    store.updateTask(task.id, {
      isFocus: true,
      focusDate: today,
      status: task.status === 'inbox' ? 'next' : task.status
    });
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
    if (res) {
      showToast('Zurück in „Nächste“', {
        undoAction: () => store.restoreTask(res.previous)
      });
    }
  };

  const handleReleaseAllStaleFocus = (staleList) => {
    for (const t of staleList) {
      store.updateTask(t.id, { isFocus: false, focusDate: '' });
    }
    showToast('Fokus für heute freigeräumt');
  };

  const handleToggleCalendarVisibility = (calHref) => {
    const cur = data.settings.nextcloud?.hiddenCalendars || [];
    const next = cur.includes(calHref)
      ? cur.filter((h) => h !== calHref)
      : [...cur, calHref];
    store.updateNextcloudSettings({ hiddenCalendars: next });
  };

  const handleSpawnNextAction = (projectTask) => {
    openQuickCapture({
      heading: `Nächster Schritt · ${projectTask.title}`,
      status: 'next',
      projectId: projectTask.id
    });
  };

  const handleDeleteEvent = (ev) => {
    const deleted = store.deleteEvent(ev);
    if (!deleted) return;
    showToast('Termin entfernt', {
      undoAction: () => store.restoreEvent(deleted)
    });
  };

  const handleOpenEventModal = (dateIso = today) => {
    setSelectedEvent(null);
    setEventModalDate(dateIso);
    setEventModalOpen(true);
  };

  const handleSelectEvent = (ev) => {
    setSelectedEvent(ev);
    setEventModalOpen(true);
  };

  const handleUpdateEvent = (id, patch) => {
    const res = store.updateEvent(id, patch);
    if (res) {
      showToast('Termin aktualisiert', {
        undoAction: () => store.restoreEvent(res.previous)
      });
    }
  };

  const pageTitle = {
    today: 'Heute',
    inbox: 'Inbox',
    lists: 'Listen'
  }[view];

  const syncLabel = !syncStatus.connected
    ? 'Lokal'
    : syncStatus.offline
      ? syncStatus.pendingCount > 0
        ? `Offline · ${syncStatus.pendingCount}`
        : 'Offline'
      : syncStatus.syncing
        ? 'Synct …'
        : syncStatus.pendingCount > 0
          ? `${syncStatus.pendingCount} offen`
          : data.settings.nextcloud?.lastSyncAt
            ? formatRelativeTime(data.settings.nextcloud.lastSyncAt)
            : 'Verbunden';

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-obsidian dark:text-chalk flex flex-col sm:flex-row">
      {/* Desktop: ruhige schmale Seitenleiste */}
      <aside className="hidden sm:flex sm:w-56 sm:flex-col sm:justify-between border-r border-paper-border dark:border-obsidian-border p-5 shrink-0">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent dark:bg-accent-dark" />
              <span className="text-sm font-semibold tracking-tight">Klarheit</span>
            </div>
            {syncStatus.connected && (
              <button
                type="button"
                onClick={() => store.syncNow()}
                title={`Jetzt mit Nextcloud synchronisieren (${syncLabel})`}
                className="p-1 text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatus.syncing ? 'animate-spin text-accent dark:text-accent-dark' : ''}`}
                  strokeWidth={1.6}
                />
              </button>
            )}
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                    active
                      ? 'bg-paper-subtle dark:bg-obsidian-subtle text-ink dark:text-chalk font-medium'
                      : 'text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" strokeWidth={1.6} />
                    {label}
                  </span>
                  {id === 'inbox' && inboxCount > 0 && (
                    <span className="text-xs tabular-nums text-ink-muted dark:text-chalk-muted">
                      {inboxCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => openQuickCapture(null)}
            className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded-md hover:opacity-90 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            Erfassen
          </button>
        </div>

        <div className="space-y-1 pt-6 border-t border-paper-border dark:border-obsidian-border text-xs">
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="w-full flex items-center justify-between px-2 py-1.5 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              Wochencheck
            </span>
            {reviewOverdue && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent dark:bg-accent-dark"
                title="Wochencheck wieder fällig"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className="w-full flex items-center justify-between px-2 py-1.5 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            <span className="flex items-center gap-2">
              {syncStatus.offline ? (
                <WifiOff className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : syncStatus.connected ? (
                <Cloud className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <CloudOff className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
              Nextcloud
            </span>
            <span className="text-[11px] text-ink-muted dark:text-chalk-muted">
              {syncLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              store.updateSettings({ darkMode: !data.settings.darkMode })
            }
            className="w-full flex items-center gap-2 px-2 py-1.5 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            {data.settings.darkMode ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            {data.settings.darkMode ? 'Helles Papier' : 'Dunkler Modus'}
          </button>
        </div>
      </aside>

      {/* Hauptbereich */}
      <main className="flex-1 min-w-0 pb-28 sm:pb-12">
        <div className="max-w-2xl mx-auto px-5 sm:px-10 pt-6 sm:pt-10">
          {/* Header */}
          <header className="flex items-start justify-between gap-4 pb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-chalk">
                {pageTitle}
              </h1>
              {view === 'today' && (
                <p className="text-xs text-ink-secondary dark:text-chalk-secondary mt-0.5">
                  {formatHeaderDate()}
                </p>
              )}
            </div>

            {/* Mobile Utility Actions */}
            <div className="flex items-center gap-0.5 sm:hidden">
              {syncStatus.connected && (
                <button
                  type="button"
                  onClick={() => store.syncNow()}
                  aria-label="Synchronisieren"
                  className="p-2 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${syncStatus.syncing ? 'animate-spin text-accent dark:text-accent-dark' : ''}`}
                    strokeWidth={1.6}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                aria-label="5-Minuten-Wochencheck"
                className="relative p-2 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
                {reviewOverdue && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent dark:bg-accent-dark" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSyncOpen(true)}
                aria-label="Nextcloud-Einstellungen"
                className={`p-2 ${
                  syncStatus.error
                    ? 'text-accent dark:text-accent-dark'
                    : 'text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
                }`}
              >
                {syncStatus.offline ? (
                  <WifiOff className="h-4 w-4" strokeWidth={1.6} />
                ) : syncStatus.connected ? (
                  <Cloud className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <CloudOff className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  store.updateSettings({ darkMode: !data.settings.darkMode })
                }
                aria-label="Design umschalten"
                className="p-2 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
              >
                {data.settings.darkMode ? (
                  <Sun className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
            </div>
          </header>

          {/* Ruhiger Offline-Status (kein greller Fehler, volle Nutzbarkeit lokal) */}
          {syncStatus.offline && syncStatus.connected && (
            <div className="mb-5 px-3 py-2 rounded border border-paper-border dark:border-obsidian-border bg-paper-surface dark:bg-obsidian-surface flex items-center justify-between gap-2 text-xs text-ink-secondary dark:text-chalk-secondary">
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-ink-muted dark:text-chalk-muted" strokeWidth={1.6} />
                Offline — alles bleibt lokal nutzbar und synct automatisch wieder
              </span>
              {syncStatus.pendingCount > 0 && (
                <span className="shrink-0 tabular-nums text-ink-muted dark:text-chalk-muted">
                  {syncStatus.pendingCount} wartend
                </span>
              )}
            </div>
          )}

          {/* Ruhige Sync-Fehlerzeile (nur online bei echtem Problem) */}
          {!syncStatus.offline && syncStatus.error && (
            <div className="mb-5 px-3 py-2 rounded border border-accent/30 bg-paper-surface dark:bg-obsidian-surface flex items-center justify-between gap-2 text-xs">
              <span className="text-accent dark:text-accent-dark">{syncStatus.error}</span>
              <button
                type="button"
                onClick={() => store.syncNow()}
                className="shrink-0 font-medium text-ink dark:text-chalk underline"
              >
                Erneut
              </button>
            </div>
          )}

          {/* Sanftes WIP-Limit Nudge (3 Fokus-Aufgaben) */}
          {focusNudgeTask && (
            <div className="mb-6 p-3.5 rounded-md bg-paper-surface dark:bg-obsidian-surface border border-paper-border dark:border-obsidian-border space-y-2.5">
              <p className="text-xs leading-relaxed text-ink dark:text-chalk">
                Du hast bereits <strong>3 Fokus-Aufgaben</strong> für heute. Weniger Auswahl verhindert Verzettelung — möchtest du eine andere dafür freigeben?
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeFocusTasks.map((ft) => (
                  <button
                    key={ft.id}
                    type="button"
                    onClick={() => {
                      store.updateTask(ft.id, { isFocus: false, focusDate: '' });
                      store.updateTask(focusNudgeTask.id, {
                        isFocus: true,
                        focusDate: today,
                        status:
                          focusNudgeTask.status === 'inbox'
                            ? 'next'
                            : focusNudgeTask.status
                      });
                      setFocusNudgeTask(null);
                    }}
                    className="px-2.5 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk truncate max-w-[220px]"
                  >
                    Tauschen gegen: {ft.title}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    store.updateTask(focusNudgeTask.id, {
                      isFocus: true,
                      focusDate: today,
                      status:
                        focusNudgeTask.status === 'inbox'
                          ? 'next'
                          : focusNudgeTask.status
                    });
                    setFocusNudgeTask(null);
                  }}
                  className="text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                >
                  Trotzdem als 4. Fokus setzen
                </button>
                <button
                  type="button"
                  onClick={() => setFocusNudgeTask(null)}
                  className="font-medium text-ink dark:text-chalk"
                >
                  Belassen
                </button>
              </div>
            </div>
          )}

          {view === 'today' && (
            <TodayView
              tasks={data.tasks}
              events={data.events}
              nextcloud={data.settings.nextcloud}
              focusDoneTodayIds={
                data.settings.focusDoneToday?.date === today
                  ? data.settings.focusDoneToday.ids || []
                  : []
              }
              onToggleCalendarVisibility={handleToggleCalendarVisibility}
              onOpenSyncSettings={() => setSyncOpen(true)}
              onOpenEventModal={handleOpenEventModal}
              onSelectEvent={handleSelectEvent}
              onToggleDone={handleToggleDone}
              onToggleFocus={handleToggleFocus}
              onConfirmStaleFocus={handleConfirmStaleFocus}
              onReleaseStaleFocus={handleReleaseStaleFocus}
              onReleaseAllStaleFocus={handleReleaseAllStaleFocus}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onDeferTask={handleDeferTask}
              onUpdateTask={store.updateTask}
            />
          )}

          {view === 'inbox' && (
            <InboxView
              tasks={data.tasks}
              onAddTask={store.addTask}
              onUpdateTask={store.updateTask}
              onToggleDone={handleToggleDone}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
            />
          )}

          {view === 'lists' && (
            <ListsView
              tasks={data.tasks}
              onToggleDone={handleToggleDone}
              onToggleFocus={handleToggleFocus}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onUpdateTask={store.updateTask}
              onDeferTask={handleDeferTask}
              onSpawnNextAction={handleSpawnNextAction}
            />
          )}
        </div>
      </main>

      {/* Globaler 5-Sekunden-Undo-Toast */}
      {toast && (
        <div className="fixed left-4 right-4 sm:left-auto sm:right-6 bottom-36 sm:bottom-6 z-40 flex justify-center sm:justify-end pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2.5 rounded-md bg-ink text-paper dark:bg-chalk dark:text-obsidian text-xs shadow-sm border border-paper-border/15">
            <span>{toast.message}</span>
            {toast.secondaryAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.secondaryAction.onClick;
                  setToast(null);
                  fn();
                }}
                className="font-medium underline underline-offset-2 opacity-90 hover:opacity-100"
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
                className="inline-flex items-center gap-1 font-semibold text-accent-dark dark:text-accent"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2} />
                Rückgängig
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile: schwebender + Button (nur auf Heute & Listen — nicht doppelt in Inbox) */}
      {view !== 'inbox' && (
        <button
          type="button"
          onClick={() => openQuickCapture(null)}
          aria-label="Neu erfassen"
          className="sm:hidden fixed right-5 bottom-20 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-paper dark:bg-chalk dark:text-obsidian border border-paper-border/20 shadow-sm active:scale-95 transition-transform"
        >
          <Plus className="h-5 w-5" strokeWidth={2} />
        </button>
      )}

      {/* Mobile: Ruhige 3-Tab-Navigation unten */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-paper/95 dark:bg-obsidian/95 backdrop-blur-sm border-t border-paper-border dark:border-obsidian-border safe-bottom">
        <div className="grid grid-cols-3 h-14">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                  active
                    ? 'text-ink dark:text-chalk font-medium'
                    : 'text-ink-muted dark:text-chalk-muted'
                }`}
              >
                <div className="relative">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 1.9 : 1.5} />
                  {id === 'inbox' && inboxCount > 0 && (
                    <span className="absolute -top-1 -right-2.5 text-[10px] tabular-nums font-semibold text-accent dark:text-accent-dark">
                      {inboxCount}
                    </span>
                  )}
                </div>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Drawers */}
      <TaskDrawer
        task={selectedTask}
        projects={openProjects}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={store.updateTask}
        onDelete={handleDeleteTask}
        onToggleFocus={handleToggleFocus}
      />

      <QuickCaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onAddTask={store.addTask}
        projects={openProjects}
        preset={capturePreset}
      />

      <EventModal
        open={eventModalOpen}
        event={selectedEvent}
        onClose={() => {
          setEventModalOpen(false);
          setSelectedEvent(null);
        }}
        onAddEvent={(ev) => {
          store.addEvent(ev);
          showToast('Termin gespeichert');
        }}
        onUpdateEvent={handleUpdateEvent}
        onDeleteEvent={handleDeleteEvent}
        calendars={data.settings.nextcloud?.calendars || []}
        defaultDate={eventModalDate}
        nextcloudConnected={syncStatus.connected}
      />

      <WeeklyReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        tasks={data.tasks}
        events={data.events}
        lastReviewAt={data.settings.lastReviewAt}
        onAddTask={store.addTask}
        onUpdateTask={store.updateTask}
        onSelectTask={(t) => setSelectedTaskId(t.id)}
        onFinishReview={() => store.updateSettings({ lastReviewAt: toISODate() })}
      />

      <SyncSettingsModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        nextcloud={data.settings.nextcloud}
        syncStatus={syncStatus}
        lastBackupAt={data.settings.lastBackupAt}
        onSaveNextcloud={store.updateNextcloudSettings}
        onSyncNow={store.syncNow}
        onExport={store.exportBackup}
        onImport={store.importBackup}
        onResetEmpty={store.resetToEmpty}
        onResetSample={store.resetToSample}
      />
    </div>
  );
}
