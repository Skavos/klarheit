import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Inbox,
  ListTodo,
  CalendarDays,
  Plus,
  WifiOff,
  RefreshCw,
  Compass,
  RotateCcw,
  Settings,
  CheckSquare,
  X
} from 'lucide-react';
import { useLocalStore } from './hooks/useLocalStore';
import {
  formatHeaderDate,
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
import FocusPickerModal from './components/FocusPickerModal';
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
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewNudgeDismissed, setReviewNudgeDismissed] = useState(false);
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

  // Desktop-Shortcuts: Esc schließt Modals, n = Aufgabe, e = Termin, r = Sync, 1/2/3 = Tabs
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedTaskId) setSelectedTaskId(null);
        else if (fabMenuOpen) setFabMenuOpen(false);
        else if (focusPickerOpen) setFocusPickerOpen(false);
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
      if (
        selectedTaskId ||
        captureOpen ||
        eventModalOpen ||
        focusPickerOpen ||
        reviewOpen ||
        syncOpen
      ) {
        return;
      }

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
    fabMenuOpen,
    focusPickerOpen,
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

  const daysSinceReview = useMemo(() => {
    if (!data.settings.lastReviewAt) return null;
    return daysBetween(data.settings.lastReviewAt, today);
  }, [data.settings.lastReviewAt, today]);

  const reviewOverdue = daysSinceReview !== null && daysSinceReview > 7;

  const openQuickCapture = (preset = null) => {
    setFabMenuOpen(false);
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
    setFabMenuOpen(false);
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

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col sm:flex-row">
      {/* Desktop: ruhige Seitenleiste */}
      <aside className="hidden sm:flex sm:w-56 sm:flex-col sm:justify-between border-r border-subtle p-5 shrink-0">
        <div className="space-y-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-block h-2 w-2 rounded-full bg-focus" />
              <span className="font-serif text-lg tracking-[-0.01em] text-primary">
                Klarheit
              </span>
            </div>
            {/* Sync-Indikator nur aktiv sichtbar, wenn wirklich synchronisiert wird */}
            {syncStatus.syncing && (
              <RefreshCw
                className="h-3.5 w-3.5 animate-spin text-focus"
                strokeWidth={1.7}
                aria-label="Synchronisiert"
              />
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
                  className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-elevated text-primary font-medium'
                      : 'text-secondary hover:text-primary hover:bg-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" strokeWidth={1.6} />
                    {label}
                  </span>
                  {id === 'inbox' && inboxCount > 0 && (
                    <span className="text-xs tabular-nums text-muted">
                      {inboxCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => openQuickCapture(null)}
              className="w-full min-h-[40px] flex items-center justify-center gap-1.5 py-2 text-xs font-medium bg-focus text-on-accent rounded-lg hover:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              Aufgabe
            </button>
            <button
              type="button"
              onClick={() => handleOpenEventModal(today)}
              className="w-full min-h-[38px] flex items-center justify-center gap-1.5 py-1.5 text-xs text-secondary hover:text-primary bg-surface hover:bg-elevated border border-subtle rounded-lg transition-colors"
            >
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.6} />
              Termin
            </button>
          </div>
        </div>

        <div className="space-y-1 pt-5 border-t border-subtle text-xs">
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="w-full min-h-[38px] flex items-center justify-between px-2.5 py-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface transition-colors"
          >
            <span className="flex items-center gap-2">
              <Compass className="h-3.5 w-3.5" strokeWidth={1.6} />
              Wochencheck
            </span>
            {reviewOverdue && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-focus"
                title="Wochencheck wieder fällig"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className="w-full min-h-[38px] flex items-center justify-between px-2.5 py-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface transition-colors"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-3.5 w-3.5" strokeWidth={1.6} />
              Einstellungen
            </span>
            {syncStatus.offline && syncStatus.connected && (
              <span className="text-[11px] text-muted">Offline</span>
            )}
          </button>
        </div>
      </aside>

      {/* Hauptbereich */}
      <main className="flex-1 min-w-0 pb-32 sm:pb-12">
        <div className="max-w-2xl mx-auto px-5 sm:px-10 pt-6 sm:pt-10">
          {/* Ruhiger Top-Header (max. 2 Icons auf Mobile: Wochencheck + Einstellungen) */}
          <header className="flex items-start justify-between gap-4 pb-6">
            <div>
              <h1 className="font-serif text-[28px] leading-tight font-normal tracking-[-0.01em] text-primary">
                {pageTitle}
              </h1>
              {view === 'today' && (
                <p className="text-xs text-secondary mt-1">{formatHeaderDate()}</p>
              )}
            </div>

            {/* Mobile Utility Actions: nur 2 ruhige Icons (+ Sync-Spinner ausschließlich bei aktivem Sync) */}
            <div className="flex items-center gap-0.5 sm:hidden -mr-2">
              {syncStatus.syncing && (
                <span
                  aria-label="Synchronisiert"
                  className="flex h-11 w-9 items-center justify-center text-focus"
                >
                  <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={1.7} />
                </span>
              )}
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                aria-label="Wochencheck"
                className="relative flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:text-primary hover:bg-surface transition-colors"
              >
                <Compass className="h-[19px] w-[19px]" strokeWidth={1.6} />
                {reviewOverdue && (
                  <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-focus" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSyncOpen(true)}
                aria-label="Einstellungen"
                className={`relative flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
                  syncStatus.error
                    ? 'text-focus'
                    : 'text-secondary hover:text-primary hover:bg-surface'
                }`}
              >
                <Settings className="h-[19px] w-[19px]" strokeWidth={1.6} />
                {syncStatus.error && (
                  <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-focus" />
                )}
              </button>
            </div>
          </header>

          {/* Ruhiger Offline-Status (erscheint nur wenn tatsächlich offline) */}
          {syncStatus.offline && syncStatus.connected && (
            <div className="mb-5 px-3.5 py-2.5 rounded-xl border border-subtle bg-surface flex items-center justify-between gap-2 text-xs text-secondary">
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.6} />
                Offline — Änderungen bleiben lokal und syncen später
              </span>
              {syncStatus.pendingCount > 0 && (
                <span className="shrink-0 tabular-nums text-muted">
                  {syncStatus.pendingCount}
                </span>
              )}
            </div>
          )}

          {/* Sync-Fehlerzeile (erscheint nur bei echtem Online-Fehler) */}
          {!syncStatus.offline && syncStatus.error && (
            <div className="mb-5 px-3.5 py-2.5 rounded-xl border border-focus/30 bg-surface flex items-center justify-between gap-2 text-xs">
              <span className="text-focus">{syncStatus.error}</span>
              <button
                type="button"
                onClick={() => store.syncNow()}
                className="shrink-0 font-medium text-primary underline underline-offset-2"
              >
                Erneut
              </button>
            </div>
          )}

          {/* Sanftes WIP-Limit Nudge (3 Fokus-Aufgaben) */}
          {focusNudgeTask && (
            <div className="mb-6 p-4 rounded-xl bg-surface border border-subtle space-y-3">
              <p className="text-xs leading-relaxed text-primary">
                Du hast bereits <strong className="font-medium">3 Fokus-Aufgaben</strong> für heute.
                Möchtest du eine andere dafür freigeben?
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
                          focusNudgeTask.status === 'inbox' ? 'next' : focusNudgeTask.status
                      });
                      setFocusNudgeTask(null);
                    }}
                    className="px-2.5 min-h-[36px] text-xs bg-canvas hover:bg-elevated border border-subtle rounded-lg text-secondary hover:text-primary truncate max-w-[240px] transition-colors"
                  >
                    Tauschen: {ft.title}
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
                        focusNudgeTask.status === 'inbox' ? 'next' : focusNudgeTask.status
                    });
                    setFocusNudgeTask(null);
                  }}
                  className="text-muted hover:text-primary py-1"
                >
                  Trotzdem als 4. setzen
                </button>
                <button
                  type="button"
                  onClick={() => setFocusNudgeTask(null)}
                  className="font-medium text-primary py-1"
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
              reviewNudge={
                reviewOverdue && !reviewNudgeDismissed
                  ? {
                      days: daysSinceReview,
                      onStart: () => setReviewOpen(true),
                      onDismiss: () => setReviewNudgeDismissed(true)
                    }
                  : null
              }
              onOpenSyncSettings={() => setSyncOpen(true)}
              onOpenFocusPicker={() => setFocusPickerOpen(true)}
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
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-elevated text-primary text-xs border border-subtle shadow-lg">
            <span>{toast.message}</span>
            {toast.secondaryAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.secondaryAction.onClick;
                  setToast(null);
                  fn();
                }}
                className="font-medium text-secondary hover:text-primary underline underline-offset-2"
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
                className="inline-flex items-center gap-1 font-medium text-focus"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2} />
                Rückgängig
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile: einheitlicher, harmonischer FAB mit Schnellmenü (Aufgabe / Termin) — kein doppeltes Plus */}
      {view !== 'inbox' && (
        <>
          {fabMenuOpen && (
            <div
              className="sm:hidden fixed inset-0 z-30 bg-[var(--scrim)] backdrop-blur-[1px]"
              onClick={() => setFabMenuOpen(false)}
            />
          )}
          <div className="sm:hidden fixed right-5 bottom-20 z-30 flex flex-col items-end gap-2">
            {fabMenuOpen && (
              <div className="flex flex-col gap-1.5 p-1.5 rounded-xl bg-surface border border-subtle shadow-lg">
                <button
                  type="button"
                  onClick={() => openQuickCapture(null)}
                  className="min-h-[44px] px-3.5 flex items-center gap-2.5 text-sm text-primary hover:bg-elevated rounded-lg transition-colors"
                >
                  <CheckSquare className="h-4 w-4 text-focus" strokeWidth={1.7} />
                  Aufgabe
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEventModal(today)}
                  className="min-h-[44px] px-3.5 flex items-center gap-2.5 text-sm text-primary hover:bg-elevated rounded-lg transition-colors"
                >
                  <CalendarDays className="h-4 w-4 text-secondary" strokeWidth={1.7} />
                  Termin
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setFabMenuOpen((v) => !v)}
              aria-label={fabMenuOpen ? 'Menü schließen' : 'Neu erstellen'}
              className={`flex h-12 w-12 items-center justify-center rounded-full border border-subtle shadow-md active:scale-95 transition-all ${
                fabMenuOpen
                  ? 'bg-elevated text-primary'
                  : 'bg-focus text-on-accent'
              }`}
            >
              {fabMenuOpen ? (
                <X className="h-5 w-5" strokeWidth={1.9} />
              ) : (
                <Plus className="h-5 w-5" strokeWidth={2} />
              )}
            </button>
          </div>
        </>
      )}

      {/* Mobile: Ruhige 3-Tab-Navigation unten (min. 44px Touch-Targets) */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-canvas/95 backdrop-blur-md border-t border-subtle safe-bottom">
        <div className="grid grid-cols-3 h-14">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setView(id);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                  active ? 'text-primary font-medium' : 'text-muted'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`h-[18px] w-[18px] ${active ? 'text-focus' : ''}`}
                    strokeWidth={active ? 1.9 : 1.5}
                  />
                  {id === 'inbox' && inboxCount > 0 && (
                    <span className="absolute -top-1 -right-3 text-[10px] tabular-nums font-medium text-focus">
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
      <QuickCaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onAddTask={store.addTask}
        projects={openProjects}
        preset={capturePreset}
      />

      <FocusPickerModal
        open={focusPickerOpen}
        onClose={() => setFocusPickerOpen(false)}
        tasks={data.tasks}
        onPickTask={handleToggleFocus}
        onCreateNewFocusTask={() =>
          openQuickCapture({
            heading: 'Neue Fokus-Aufgabe',
            status: 'next',
            isFocus: true
          })
        }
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
        onFinishReview={() => {
          setReviewNudgeDismissed(false);
          store.updateSettings({ lastReviewAt: toISODate() });
        }}
      />

      <TaskDrawer
        task={selectedTask}
        projects={openProjects}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={store.updateTask}
        onDelete={handleDeleteTask}
        onToggleFocus={handleToggleFocus}
      />

      <SyncSettingsModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        darkMode={data.settings.darkMode}
        onToggleDarkMode={() =>
          store.updateSettings({ darkMode: !data.settings.darkMode })
        }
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
