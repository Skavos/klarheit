import React, { useState, useMemo } from 'react';
import {
  Sun,
  Moon,
  Inbox,
  ListTodo,
  FileText,
  CalendarDays,
  Plus,
  HardDriveDownload,
  RefreshCw
} from 'lucide-react';
import { useLocalStore } from './hooks/useLocalStore';
import { formatHeaderDate, toISODate, addDays, isDeferred } from './utils/dates';
import TodayView from './components/TodayView';
import InboxView from './components/InboxView';
import ListsView from './components/ListsView';
import NotesView from './components/NotesView';
import TaskDrawer from './components/TaskDrawer';
import EventModal from './components/EventModal';
import QuickCaptureModal from './components/QuickCaptureModal';
import WeeklyReviewModal from './components/WeeklyReviewModal';
import BackupModal from './components/BackupModal';

const NAV_ITEMS = [
  { id: 'today', label: 'Heute', icon: CalendarDays },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'lists', label: 'Listen', icon: ListTodo },
  { id: 'notes', label: 'Notizen', icon: FileText }
];

export default function App() {
  const store = useLocalStore();
  const { data } = store;

  const [view, setView] = useState('today');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [focusNudgeTask, setFocusNudgeTask] = useState(null);

  const today = toISODate();

  const inboxCount = useMemo(
    () => data.tasks.filter((t) => t.status === 'inbox').length,
    [data.tasks]
  );

  const activeFocusTasks = useMemo(
    () =>
      data.tasks.filter(
        (t) => t.isFocus && t.status !== 'done' && !isDeferred(t, today)
      ),
    [data.tasks, today]
  );

  const selectedTask = useMemo(
    () => data.tasks.find((t) => t.id === selectedTaskId) || null,
    [data.tasks, selectedTaskId]
  );

  const handleToggleDone = (task) => {
    const nextStatus = task.status === 'done' ? 'next' : 'done';
    store.updateTask(task.id, {
      status: nextStatus,
      isFocus: nextStatus === 'done' ? false : task.isFocus
    });
  };

  const handleToggleFocus = (task) => {
    if (task.isFocus) {
      store.updateTask(task.id, { isFocus: false });
      return;
    }
    if (activeFocusTasks.length >= 3) {
      setFocusNudgeTask(task);
      return;
    }
    store.updateTask(task.id, {
      isFocus: true,
      status: task.status === 'inbox' ? 'next' : task.status
    });
  };

  const handleDeferTomorrow = (task) => {
    store.updateTask(task.id, { dueDate: addDays(today, 1) });
  };

  const handleToggleCategory = (cat) => {
    const current = data.settings.hiddenCategories || [];
    const next = current.includes(cat)
      ? current.filter((c) => c !== cat)
      : [...current, cat];
    store.updateSettings({ hiddenCategories: next });
  };

  const handleConvertToNote = (task) => {
    store.addNote({
      title: task.title,
      body: task.details || '',
      bucketId: task.bucketId || ''
    });
    store.deleteTask(task.id);
    setView('notes');
  };

  const pageTitle = {
    today: 'Heute',
    inbox: 'Inbox',
    lists: 'Listen',
    notes: 'Notizen'
  }[view];

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-obsidian dark:text-chalk flex flex-col sm:flex-row">
      {/* Desktop: ruhige schmale Seitenleiste */}
      <aside className="hidden sm:flex sm:w-56 sm:flex-col sm:justify-between border-r border-paper-border dark:border-obsidian-border p-5 shrink-0">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent dark:bg-accent-dark" />
            <span className="text-sm font-semibold tracking-tight">Klarheit</span>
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
            onClick={() => setCaptureOpen(true)}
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
            className="w-full flex items-center gap-2 px-2 py-1.5 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
            Wochencheck
          </button>
          <button
            type="button"
            onClick={() => setBackupOpen(true)}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            <HardDriveDownload className="h-3.5 w-3.5" strokeWidth={1.6} />
            Backup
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
            <div className="flex items-center gap-1 sm:hidden">
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                aria-label="5-Minuten-Wochencheck"
                className="p-2 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                aria-label="Backup"
                className="p-2 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
              >
                <HardDriveDownload className="h-4 w-4" strokeWidth={1.6} />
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
                      store.updateTask(ft.id, { isFocus: false });
                      store.updateTask(focusNudgeTask.id, {
                        isFocus: true,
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
              buckets={data.buckets}
              hiddenCategories={data.settings.hiddenCategories || []}
              onToggleCategory={handleToggleCategory}
              onToggleDone={handleToggleDone}
              onToggleFocus={handleToggleFocus}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onDeferTomorrow={handleDeferTomorrow}
              onOpenEventModal={() => setEventModalOpen(true)}
              onDeleteEvent={store.deleteEvent}
            />
          )}

          {view === 'inbox' && (
            <InboxView
              tasks={data.tasks}
              onAddTask={store.addTask}
              onUpdateTask={store.updateTask}
              onDeleteTask={store.deleteTask}
              onConvertToNote={handleConvertToNote}
            />
          )}

          {view === 'lists' && (
            <ListsView
              tasks={data.tasks}
              buckets={data.buckets}
              onToggleDone={handleToggleDone}
              onToggleFocus={handleToggleFocus}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onUpdateTask={store.updateTask}
              onDeferTomorrow={handleDeferTomorrow}
            />
          )}

          {view === 'notes' && (
            <NotesView
              notes={data.notes}
              buckets={data.buckets}
              onAddNote={store.addNote}
              onUpdateNote={store.updateNote}
              onDeleteNote={store.deleteNote}
              onAddBucket={store.addBucket}
            />
          )}
        </div>
      </main>

      {/* Mobile: schwebender + Button in der Daumenzone */}
      <button
        type="button"
        onClick={() => setCaptureOpen(true)}
        aria-label="Neu erfassen"
        className="sm:hidden fixed right-5 bottom-20 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-paper dark:bg-chalk dark:text-obsidian border border-paper-border/20 shadow-sm active:scale-95 transition-transform"
      >
        <Plus className="h-5 w-5" strokeWidth={2} />
      </button>

      {/* Mobile: 4-Tab-Navigation unten (Fitts's Law) */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-paper/95 dark:bg-obsidian/95 backdrop-blur-sm border-t border-paper-border dark:border-obsidian-border safe-bottom">
        <div className="grid grid-cols-4 h-14">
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
        buckets={data.buckets}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={store.updateTask}
        onDelete={store.deleteTask}
        onToggleFocus={handleToggleFocus}
      />

      <EventModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        onAddEvent={store.addEvent}
      />

      <QuickCaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onAddTask={store.addTask}
        buckets={data.buckets}
      />

      <WeeklyReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        tasks={data.tasks}
        events={data.events}
        onUpdateTask={store.updateTask}
        onFinishReview={() => store.updateSettings({ lastReviewAt: toISODate() })}
      />

      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        lastBackupAt={data.settings.lastBackupAt}
        onExport={store.exportBackup}
        onImport={store.importBackup}
        onResetEmpty={store.resetToEmpty}
        onResetSample={store.resetToSample}
      />
    </div>
  );
}
