import { useState, useEffect, useCallback, useRef } from 'react';
import {
  createInitialData,
  createEmptyData,
  DEFAULT_NEXTCLOUD_SETTINGS
} from '../data/seed';
import { toISODate } from '../utils/dates';
import {
  pullAllFromNextcloud,
  putTaskToNextcloud,
  moveTaskInNextcloud,
  deleteTaskFromNextcloud,
  putEventToNextcloud,
  deleteEventFromNextcloud,
  getDefaultWritableCalendar,
  describeSyncError
} from '../utils/caldav';
import { readBackupFile } from '../utils/backup';
import { keepLocalEdits } from '../utils/merge';

const STORAGE_KEY = 'klarheit_gtd_v2';
const LEGACY_STORAGE_KEY = 'klarheit_gtd_v1';
const QUEUE_STORAGE_KEY = 'klarheit_sync_queue_v1';

function generateUid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `kl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeContexts(list) {
  if (!Array.isArray(list)) return [];
  const map = { '@15m': '@leicht', '@low': '@leicht', '@deep': '@deep', '@leicht': '@leicht', '@unterwegs': '@unterwegs' };
  const out = [];
  for (const c of list) {
    const mapped = map[String(c || '').toLowerCase()];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  return out;
}

function normalizeTask(t) {
  const today = toISODate();
  const status = t.status || 'inbox';
  return {
    id: t.id || t.uid || generateUid(),
    uid: t.uid || t.id || generateUid(),
    title: t.title || '(Ohne Titel)',
    details: t.details || '',
    status,
    originList: t.originList || (status === 'done' ? 'next' : status),
    listHref: t.listHref || '',
    href: t.href || '',
    etag: t.etag || '',
    rawIcs: t.rawIcs || '',
    dueDate: t.dueDate || '',
    startDate: t.startDate || '',
    isFocus: Boolean(t.isFocus) && status !== 'done',
    focusDate:
      status === 'done'
        ? t.focusDate || ''
        : t.isFocus
          ? t.focusDate || t.updatedAt || today
          : '',
    focusStartedAt:
      t.isFocus && status !== 'done'
        ? t.focusStartedAt || t.focusDate || t.createdAt || today
        : '',
    timeSlot: ['morning', 'afternoon', 'evening'].includes(t.timeSlot) ? t.timeSlot : '',
    contexts: normalizeContexts(t.contexts),
    otherCategories: Array.isArray(t.otherCategories) ? t.otherCategories : [],
    waitingFor: t.waitingFor || '',
    whenWhere: t.whenWhere || '',
    planB: t.planB || '',
    projectId: t.projectId || '',
    deferCount: Number(t.deferCount || 0),
    hasRecurrence: Boolean(t.hasRecurrence),
    rrule: t.rrule || '',
    createdAt: t.createdAt || today,
    updatedAt: t.updatedAt || t.createdAt || today,
    completedAt: status === 'done' ? t.completedAt || t.updatedAt || today : ''
  };
}

/** Darstellung lesen; ältere Stände kannten nur darkMode an/aus. */
function readTheme(settings) {
  if (['auto', 'light', 'dark'].includes(settings?.theme)) return settings.theme;
  if (settings?.darkMode !== undefined) return settings.darkMode ? 'dark' : 'light';
  return 'auto';
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tasks)) {
      return createInitialData();
    }
    const prevSettings = parsed.settings || {};
    return {
      version: 2,
      tasks: parsed.tasks.map(normalizeTask),
      events: Array.isArray(parsed.events) ? parsed.events : [],
      settings: {
        theme: readTheme(prevSettings),
        lastBackupAt: prevSettings.lastBackupAt || '',
        lastReviewAt: prevSettings.lastReviewAt || '',
        lastSeenDate: prevSettings.lastSeenDate || '',
        dayClosedAt: prevSettings.dayClosedAt || '',
        reviewSnoozedAt: prevSettings.reviewSnoozedAt || '',
        backupSnoozedAt: prevSettings.backupSnoozedAt || '',
        focusDoneToday:
          prevSettings.focusDoneToday?.date === toISODate()
            ? prevSettings.focusDoneToday
            : { date: toISODate(), ids: [] },
        nextcloud: {
          ...DEFAULT_NEXTCLOUD_SETTINGS,
          ...(prevSettings.nextcloud || {}),
          listMapping: {
            ...DEFAULT_NEXTCLOUD_SETTINGS.listMapping,
            ...(prevSettings.nextcloud?.listMapping || {})
          }
        }
      }
    };
  } catch {
    return createInitialData();
  }
}

function loadQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getTargetListHref(nc, statusKey, fallbackHref = '') {
  const mapping = nc?.listMapping || {};
  return mapping[statusKey] || fallbackHref || mapping.next || mapping.inbox || '';
}

/**
 * Coalesces queued offline mutations for the same entity (task or event) so rapid offline edits/deletes
 * never send stale/conflicting operations to Nextcloud once back online.
 */
function coalesceQueue(prevQueue, newOp) {
  const key = newOp.entityKey || newOp.taskId || newOp.task?.id;
  if (!key) return [...prevQueue, newOp];

  const existingIdx = prevQueue.findIndex(
    (item) => (item.entityKey || item.taskId || item.task?.id) === key
  );
  if (existingIdx === -1) return [...prevQueue, newOp];

  const prev = prevQueue[existingIdx];
  const rest = prevQueue.filter((_, idx) => idx !== existingIdx);

  // Event ops
  if (newOp.type === 'deleteEvent') {
    if (prev.type === 'putEvent' && !prev.event?.href) return rest;
    const serverHref = prev.event?.href || newOp.href;
    if (!serverHref) return rest;
    return [...rest, { ...newOp, href: serverHref }];
  }
  if (newOp.type === 'putEvent') {
    return [...rest, newOp];
  }

  // Created offline (never synced) and deleted offline -> cancel both
  if (newOp.type === 'delete' && prev.type === 'put' && !prev.task?.href) {
    return rest;
  }

  // Updated/moved offline then deleted -> delete the original server href
  if (newOp.type === 'delete') {
    const serverHref = prev.oldHref || prev.task?.href || newOp.href;
    if (!serverHref) return rest;
    return [...rest, { ...newOp, href: serverHref }];
  }

  // Previously moved, then edited again -> preserve original oldHref and use latest task/target
  if (prev.type === 'move') {
    return [
      ...rest,
      {
        ...newOp,
        type: 'move',
        oldHref: prev.oldHref,
        targetListHref: newOp.targetListHref || prev.targetListHref
      }
    ];
  }

  // Previously put, then moved or put again -> replace with latest op
  return [...rest, newOp];
}

export function useLocalStore() {
  const [data, setData] = useState(loadState);
  const [queue, setQueue] = useState(loadQueue);
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [syncStatus, setSyncStatus] = useState({
    syncing: false,
    error: ''
  });

  const dataRef = useRef(data);
  const queueRef = useRef(queue);
  const syncingRef = useRef(false);
  const syncChainRef = useRef(Promise.resolve());
  const debounceTimersRef = useRef(new Map());
  // Ids, die während eines laufenden Abgleichs geändert wurden (siehe keepLocalEdits)
  const touchedRef = useRef(new Set());

  const persistQueue = useCallback((nextQueue) => {
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(nextQueue));
    } catch (err) {
      console.error('Queue speichern fehlgeschlagen:', err);
    }
  }, []);

  const mutateQueue = useCallback(
    (updater) => {
      const nextQueue = updater(queueRef.current);
      persistQueue(nextQueue);
      return nextQueue;
    },
    [persistQueue]
  );

  useEffect(() => {
    dataRef.current = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Speichern fehlgeschlagen:', err);
    }
  }, [data]);

  // Tresor trägt das Datum der Sicherung ein, während Klarheit im Hintergrund offen ist:
  // übernehmen, sonst überschreibt der nächste Speichervorgang es wieder.
  useEffect(() => {
    const adopt = () => {
      let saved = '';
      try {
        saved = JSON.parse(localStorage.getItem(STORAGE_KEY))?.settings?.lastBackupAt || '';
      } catch {
        return;
      }
      setData((prev) => (saved > (prev.settings.lastBackupAt || '') ? { ...prev, settings: { ...prev.settings, lastBackupAt: saved } } : prev));
    };
    window.addEventListener('storage', adopt);
    document.addEventListener('visibilitychange', adopt);
    return () => {
      window.removeEventListener('storage', adopt);
      document.removeEventListener('visibilitychange', adopt);
    };
  }, []);

  // Clear pending debounce timers on unmount
  useEffect(() => {
    const timers = debounceTimersRef.current;
    return () => {
      for (const id of timers.values()) clearTimeout(id);
      timers.clear();
    };
  }, []);

  // Darstellung anwenden; „auto“ folgt dem Handy, auch wenn es abends umschaltet
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = data.settings.theme === 'dark' || (data.settings.theme !== 'light' && query.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B2318' : '#46B583');
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [data.settings.theme]);

  const executeOpOnNextcloud = useCallback(async (nc, op) => {
    if (op.type === 'delete') {
      await deleteTaskFromNextcloud(nc, op.href);
      return null;
    }
    if (op.type === 'move') {
      return moveTaskInNextcloud(nc, op.task, op.oldHref, op.targetListHref);
    }
    if (op.type === 'putEvent') {
      return putEventToNextcloud(nc, op.event, op.calendarHref);
    }
    if (op.type === 'deleteEvent') {
      await deleteEventFromNextcloud(nc, op.href);
      return null;
    }
    return putTaskToNextcloud(nc, op.task, op.targetListHref);
  }, []);

  const dispatchOp = useCallback(
    (opWithId) => {
      // Serialize network writes so rapid edits/moves never race with each other or syncNow()
      syncChainRef.current = syncChainRef.current.then(async () => {
        const activeOp = queueRef.current.find((item) => item.opId === opWithId.opId);
        if (!activeOp) return; // Already flushed or superseded by coalescing

        const latestNc = dataRef.current.settings.nextcloud;
        if (!latestNc?.enabled) return;
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;

        // Refresh href/rawIcs from latest state in case an earlier create just completed
        let opToRun = activeOp;
        if (activeOp.type === 'deleteEvent' && activeOp.eventId && !activeOp.href) {
          const latestEv = dataRef.current.events.find((e) => e.id === activeOp.eventId);
          if (latestEv?.href) opToRun = { ...activeOp, href: latestEv.href };
        } else if (
          activeOp.taskId &&
          activeOp.type !== 'delete' &&
          activeOp.type !== 'putEvent' &&
          activeOp.type !== 'deleteEvent'
        ) {
          const latestTask = dataRef.current.tasks.find((t) => t.id === activeOp.taskId);
          if (latestTask && latestTask.href && !activeOp.task?.href) {
            opToRun = {
              ...activeOp,
              task: {
                ...activeOp.task,
                href: latestTask.href,
                etag: latestTask.etag,
                rawIcs: latestTask.rawIcs
              }
            };
          }
        } else if (activeOp.taskId && activeOp.type === 'delete' && !activeOp.href) {
          const latestTask = dataRef.current.tasks.find((t) => t.id === activeOp.taskId);
          if (latestTask?.href) {
            opToRun = { ...activeOp, href: latestTask.href };
          }
        }

        try {
          const result = await executeOpOnNextcloud(latestNc, opToRun);
          mutateQueue((prev) => prev.filter((item) => item.opId !== opWithId.opId));
          if (result && opToRun.type === 'putEvent' && opToRun.event?.id) {
            setData((prev) => ({
              ...prev,
              events: prev.events.map((e) =>
                e.id === opToRun.event.id
                  ? {
                      ...e,
                      href: result.href,
                      calendarHref: result.calendarHref,
                      rawIcs: result.rawIcs || e.rawIcs,
                      deletable: true
                    }
                  : e
              )
            }));
          } else if (result && opToRun.task?.id) {
            setData((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === opToRun.task.id
                  ? {
                      ...t,
                      href: result.href,
                      listHref: result.listHref,
                      etag: result.etag,
                      rawIcs: result.rawIcs
                    }
                  : t
              )
            }));
          }
          setSyncStatus((s) => (s.error ? { ...s, error: '' } : s));
        } catch (err) {
          if (typeof navigator === 'undefined' || navigator.onLine) {
            setSyncStatus((s) => ({
              ...s,
              ...describeSyncError(err)
            }));
          }
        }
      });
    },
    [executeOpOnNextcloud, mutateQueue]
  );

  const enqueueAndPush = useCallback(
    (op, { debounceMs = 0 } = {}) => {
      const nc = dataRef.current.settings.nextcloud;
      if (!nc?.enabled) return;

      const entityKey =
        op.entityKey ||
        (op.eventId ? `event:${op.eventId}` : op.taskId || op.task?.id || '');
      const opWithId = {
        ...op,
        entityKey,
        taskId: op.taskId || op.task?.id || '',
        opId: generateUid()
      };

      touchedRef.current.add(op.eventId || op.event?.id || op.taskId || op.task?.id);

      // Update queueRef synchronously BEFORE scheduling network dispatch (fixes microtask race)
      mutateQueue((prev) => coalesceQueue(prev, opWithId));

      // Cancel any earlier debounced push for this entity
      if (entityKey && debounceTimersRef.current.has(entityKey)) {
        clearTimeout(debounceTimersRef.current.get(entityKey));
        debounceTimersRef.current.delete(entityKey);
      }

      // If offline, leave cleanly queued without attempting a failing network call
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return;
      }

      if (debounceMs > 0 && entityKey) {
        const timerId = setTimeout(() => {
          debounceTimersRef.current.delete(entityKey);
          dispatchOp(opWithId);
        }, debounceMs);
        debounceTimersRef.current.set(entityKey, timerId);
      } else {
        dispatchOp(opWithId);
      }
    },
    [mutateQueue, dispatchOp]
  );

  const syncNow = useCallback(
    async (overrideNcConfig = null) => {
      const nc = overrideNcConfig || dataRef.current.settings.nextcloud;
      if (!nc?.enabled || syncingRef.current) return false;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

      // Cancel pending debounce timers (their latest coalesced ops are already in queueRef.current)
      for (const id of debounceTimersRef.current.values()) clearTimeout(id);
      debounceTimersRef.current.clear();

      syncingRef.current = true;
      setSyncStatus({ syncing: true, error: '' });

      // Wait for any in-flight optimistic write to finish before flushing & pulling
      try {
        await syncChainRef.current;
      } catch {
        // Ignore previous chain errors; pending queue will retry below
      }

      try {
        // 1. Flush pending offline operations incrementally so succeeded ops are never re-sent on partial failure
        const pending = [...queueRef.current];
        for (const op of pending) {
          await executeOpOnNextcloud(nc, op);
          mutateQueue((prev) => prev.filter((item) => item.opId !== op.opId));
        }

        // 2. Pull fresh events & tasks from Nextcloud
        touchedRef.current = new Set(queueRef.current.map((op) => op.eventId || op.event?.id || op.taskId || op.task?.id));
        const { events, tasks } = await pullAllFromNextcloud(nc);
        const nowIso = new Date().toISOString();

        setData((prev) => ({
          ...prev,
          events: keepLocalEdits(events, prev.events, touchedRef.current),
          tasks: keepLocalEdits(tasks, prev.tasks, touchedRef.current),
          settings: {
            ...prev.settings,
            nextcloud: {
              ...(overrideNcConfig || prev.settings.nextcloud),
              lastSyncAt: nowIso
            }
          }
        }));

        setSyncStatus({ syncing: false, error: '' });
        return true;
      } catch (err) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSyncStatus({ syncing: false, error: '' });
        } else {
          setSyncStatus({
            syncing: false,
            ...describeSyncError(err)
          });
        }
        return false;
      } finally {
        syncingRef.current = false;
      }
    },
    [executeOpOnNextcloud, mutateQueue]
  );

  // Auto-sync on mount, online reconnect, and tab focus (> 60s stale)
  useEffect(() => {
    if (dataRef.current.settings.nextcloud?.enabled) {
      syncNow();
    }

    const handleOnline = () => {
      setIsOnline(true);
      if (dataRef.current.settings.nextcloud?.enabled) syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus((s) => ({ ...s, error: '' }));
    };
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const nc = dataRef.current.settings.nextcloud;
      if (!nc?.enabled) return;
      const last = nc.lastSyncAt ? new Date(nc.lastSyncAt).getTime() : 0;
      if (Date.now() - last > 60_000 || queueRef.current.length > 0) {
        syncNow();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncNow]);

  // --- Task CRUD ---

  const addTask = useCallback(
    (partial) => {
      const today = toISODate();
      const uid = generateUid();
      const nc = dataRef.current.settings.nextcloud;
      const status = partial.status || 'inbox';
      const targetListHref = nc?.enabled ? getTargetListHref(nc, status) : '';

      const newTask = normalizeTask({
        id: uid,
        uid,
        title: (partial.title || '').trim() || 'Neue Aufgabe',
        details: partial.details || '',
        status,
        originList: status === 'done' ? 'next' : status,
        listHref: targetListHref,
        dueDate: partial.dueDate || '',
        startDate: partial.startDate || '',
        isFocus: Boolean(partial.isFocus),
        focusDate: partial.isFocus ? partial.focusDate || today : '',
        focusStartedAt: partial.isFocus ? today : '',
        timeSlot: partial.timeSlot || '',
        contexts: partial.contexts || [],
        waitingFor: partial.waitingFor || '',
        projectId: partial.projectId || '',
        hasRecurrence: Boolean(partial.rrule),
        rrule: partial.rrule || '',
        deferCount: 0,
        createdAt: today,
        updatedAt: today
      });

      setData((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));

      if (nc?.enabled && targetListHref) {
        enqueueAndPush({
          type: 'put',
          task: newTask,
          targetListHref
        });
      }

      return newTask;
    },
    [enqueueAndPush]
  );

  const updateTask = useCallback(
    (id, patch) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (!existing) return null;

      const today = toISODate();
      const nc = dataRef.current.settings.nextcloud;

      const nextStatus = patch.status !== undefined ? patch.status : existing.status;
      const nextOriginList =
        nextStatus !== 'done'
          ? nextStatus
          : patch.originList || existing.originList || 'next';

      const nextIsFocus =
        nextStatus === 'done'
          ? false
          : patch.isFocus !== undefined
            ? patch.isFocus
            : existing.isFocus;

      const nextFocusDate =
        nextStatus === 'done'
          ? existing.isFocus
            ? today
            : existing.focusDate || ''
          : nextIsFocus
            ? patch.focusDate || (patch.isFocus === true ? today : existing.focusDate || today)
            : '';

      const nextFocusStartedAt = nextIsFocus
        ? existing.focusStartedAt || existing.focusDate || today
        : '';

      const nextCompletedAt =
        nextStatus === 'done'
          ? patch.completedAt || existing.completedAt || today
          : '';

      const updated = normalizeTask({
        ...existing,
        ...patch,
        status: nextStatus,
        originList: nextOriginList,
        isFocus: nextIsFocus,
        focusDate: nextFocusDate,
        focusStartedAt: nextFocusStartedAt,
        completedAt: nextCompletedAt,
        updatedAt: today
      });

      const oldListHref = existing.listHref;
      const targetListHref = nc?.enabled
        ? getTargetListHref(nc, nextOriginList, oldListHref)
        : oldListHref;

      const needsMove =
        nc?.enabled &&
        Boolean(existing.href) &&
        Boolean(targetListHref) &&
        Boolean(oldListHref) &&
        targetListHref !== oldListHref;

      const finalTask = needsMove
        ? { ...updated, listHref: targetListHref }
        : { ...updated, listHref: targetListHref || updated.listHref };

      setData((prev) => {
        const curDone =
          prev.settings.focusDoneToday?.date === today
            ? prev.settings.focusDoneToday.ids || []
            : [];
        let nextDoneIds = curDone;
        if (existing.status !== 'done' && nextStatus === 'done' && existing.isFocus) {
          if (!curDone.includes(id)) nextDoneIds = [...curDone, id];
        } else if (existing.status === 'done' && nextStatus !== 'done') {
          nextDoneIds = curDone.filter((x) => x !== id);
        }

        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? finalTask : t)),
          settings:
            nextDoneIds !== curDone
              ? { ...prev.settings, focusDoneToday: { date: today, ids: nextDoneIds } }
              : prev.settings
        };
      });

      if (nc?.enabled && targetListHref) {
        const patchKeys = Object.keys(patch);
        const isPureTextTyping =
          !needsMove &&
          patchKeys.length > 0 &&
          patchKeys.every((k) => ['title', 'details', 'waitingFor', 'whenWhere', 'planB'].includes(k));

        if (needsMove) {
          enqueueAndPush({
            type: 'move',
            task: finalTask,
            oldHref: existing.href,
            targetListHref
          });
        } else {
          enqueueAndPush(
            {
              type: 'put',
              task: finalTask,
              targetListHref
            },
            { debounceMs: isPureTextTyping ? 500 : 0 }
          );
        }
      }

      return { previous: existing, updated: finalTask };
    },
    [enqueueAndPush]
  );

  const deleteTask = useCallback(
    (id) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (!existing) return null;

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id)
      }));

      const nc = dataRef.current.settings.nextcloud;
      if (nc?.enabled && (existing.href || queueRef.current.some((q) => (q.taskId || q.task?.id) === existing.id))) {
        enqueueAndPush({
          type: 'delete',
          taskId: existing.id,
          href: existing.href
        });
      }

      return existing;
    },
    [enqueueAndPush]
  );

  const recordFocusDoneToday = useCallback((taskId, add = true) => {
    const today = toISODate();
    setData((prev) => {
      const curIds =
        prev.settings.focusDoneToday?.date === today
          ? prev.settings.focusDoneToday.ids || []
          : [];
      const nextIds = add
        ? curIds.includes(taskId)
          ? curIds
          : [...curIds, taskId]
        : curIds.filter((x) => x !== taskId);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          focusDoneToday: { date: today, ids: nextIds }
        }
      };
    });
  }, []);

  const restoreTask = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      const nc = dataRef.current.settings.nextcloud;
      const current = dataRef.current.tasks.find((t) => t.id === snapshot.id);
      const today = toISODate();

      setData((prev) => {
        const exists = prev.tasks.some((t) => t.id === snapshot.id);
        const curDone =
          prev.settings.focusDoneToday?.date === today
            ? prev.settings.focusDoneToday.ids || []
            : [];
        const nextDoneIds =
          snapshot.status !== 'done'
            ? curDone.filter((x) => x !== snapshot.id)
            : curDone;
        return {
          ...prev,
          tasks: exists
            ? prev.tasks.map((t) => (t.id === snapshot.id ? snapshot : t))
            : [snapshot, ...prev.tasks],
          settings:
            nextDoneIds !== curDone
              ? { ...prev.settings, focusDoneToday: { date: today, ids: nextDoneIds } }
              : prev.settings
        };
      });

      if (nc?.enabled) {
        const targetListHref = getTargetListHref(
          nc,
          snapshot.originList || (snapshot.status === 'done' ? 'next' : snapshot.status),
          snapshot.listHref
        );
        if (!targetListHref) return;

        if (current?.href && current.listHref && current.listHref !== targetListHref) {
          enqueueAndPush({
            type: 'move',
            task: snapshot,
            oldHref: current.href,
            targetListHref
          });
        } else {
          enqueueAndPush({
            type: 'put',
            task: snapshot,
            targetListHref
          });
        }
      }
    },
    [enqueueAndPush]
  );

  // --- Calendar Event CRUD (Single Events -> Nextcloud CalDAV) ---

  const addEvent = useCallback(
    (partial) => {
      const uid = generateUid();
      const nc = dataRef.current.settings.nextcloud;
      const defaultCal = getDefaultWritableCalendar(nc?.calendars || []);
      const targetCal =
        (nc?.calendars || []).find((c) => c.href === partial.calendarHref) || defaultCal;

      const newEvent = {
        id: uid,
        uid,
        href: '',
        rawIcs: '',
        isRecurring: false,
        deletable: true,
        title: (partial.title || '').trim() || 'Neuer Termin',
        description: (partial.description || '').trim(),
        date: partial.date || toISODate(),
        startTime: partial.allDay ? '' : partial.startTime || '10:00',
        endTime: partial.allDay ? '' : partial.endTime || '11:00',
        allDay: Boolean(partial.allDay),
        location: (partial.location || '').trim(),
        calendarHref: targetCal?.href || 'local-personal',
        calendarName: targetCal?.name || 'Personal',
        calendarColor: targetCal?.color || ''
      };

      setData((prev) => ({ ...prev, events: [...prev.events, newEvent] }));

      if (nc?.enabled && targetCal?.href) {
        enqueueAndPush({
          type: 'putEvent',
          eventId: newEvent.id,
          event: newEvent,
          calendarHref: targetCal.href
        });
      }

      return newEvent;
    },
    [enqueueAndPush]
  );

  const updateEvent = useCallback(
    (id, patch) => {
      const existing = dataRef.current.events.find((e) => e.id === id);
      if (!existing || existing.isRecurring) return null;

      const updated = {
        ...existing,
        ...patch,
        title: (patch.title !== undefined ? patch.title : existing.title).trim() || '(Ohne Titel)',
        description:
          patch.description !== undefined ? patch.description.trim() : existing.description || '',
        location: patch.location !== undefined ? patch.location.trim() : existing.location || '',
        startTime: (patch.allDay ?? existing.allDay) ? '' : patch.startTime ?? existing.startTime,
        endTime: (patch.allDay ?? existing.allDay) ? '' : patch.endTime ?? existing.endTime
      };

      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? updated : e))
      }));

      const nc = dataRef.current.settings.nextcloud;
      if (nc?.enabled && updated.calendarHref) {
        enqueueAndPush({
          type: 'putEvent',
          eventId: updated.id,
          event: updated,
          calendarHref: updated.calendarHref
        });
      }

      return { previous: existing, updated };
    },
    [enqueueAndPush]
  );

  const deleteEvent = useCallback(
    (event) => {
      if (!event?.id || event.isRecurring) return null;
      const existing = dataRef.current.events.find((e) => e.id === event.id);
      if (!existing) return null;

      setData((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== event.id)
      }));

      const nc = dataRef.current.settings.nextcloud;
      if (
        nc?.enabled &&
        (existing.href || queueRef.current.some((q) => q.eventId === existing.id))
      ) {
        enqueueAndPush({
          type: 'deleteEvent',
          eventId: existing.id,
          href: existing.href
        });
      }

      return existing;
    },
    [enqueueAndPush]
  );

  const restoreEvent = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      setData((prev) => ({
        ...prev,
        events: prev.events.some((e) => e.id === snapshot.id)
          ? prev.events
          : [...prev.events, snapshot]
      }));

      const nc = dataRef.current.settings.nextcloud;
      if (nc?.enabled && snapshot.calendarHref) {
        enqueueAndPush({
          type: 'putEvent',
          eventId: snapshot.id,
          event: snapshot,
          calendarHref: snapshot.calendarHref
        });
      }
    },
    [enqueueAndPush]
  );

  // --- Settings & Backup ---

  const updateSettings = useCallback((patch) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch
      }
    }));
  }, []);

  const updateNextcloudSettings = useCallback((patch) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        nextcloud: {
          ...prev.settings.nextcloud,
          ...patch
        }
      }
    }));
  }, []);

  const exportBackup = useCallback(() => {
    const today = toISODate();
    // Strip Nextcloud password from exported JSON for safety
    const safeData = {
      ...dataRef.current,
      settings: {
        ...dataRef.current.settings,
        lastBackupAt: today,
        nextcloud: {
          ...dataRef.current.settings.nextcloud,
          password: ''
        }
      }
    };
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: today }
    }));

    const blob = new Blob([JSON.stringify(safeData, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klarheit-sicherung-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  const importBackup = useCallback((jsonString) => {
    const parsed = readBackupFile(jsonString);
    const existingNc = dataRef.current.settings.nextcloud;
    setData({
      version: 2,
      tasks: parsed.tasks.map(normalizeTask),
      events: Array.isArray(parsed.events) ? parsed.events : [],
      settings: {
        theme: readTheme(parsed.settings),
        lastBackupAt: parsed.settings?.lastBackupAt || '',
        lastReviewAt: parsed.settings?.lastReviewAt || '',
        nextcloud: {
          ...DEFAULT_NEXTCLOUD_SETTINGS,
          ...(parsed.settings?.nextcloud || {}),
          // Keep current local password if backup had it stripped
          password: parsed.settings?.nextcloud?.password || existingNc?.password || ''
        }
      }
    });
  }, []);

  const resetToEmpty = useCallback(() => {
    persistQueue([]);
    setData((prev) => createEmptyData(prev.settings));
  }, [persistQueue]);

  const resetToSample = useCallback(() => {
    persistQueue([]);
    const sample = createInitialData();
    setData((prev) => ({
      ...sample,
      settings: {
        ...sample.settings,
        theme: prev.settings.theme
      }
    }));
  }, [persistQueue]);

  return {
    data,
    syncStatus: {
      ...syncStatus,
      offline: !isOnline,
      pendingCount: queue.length,
      connected: Boolean(data.settings.nextcloud?.enabled)
    },
    syncNow,
    addTask,
    updateTask,
    deleteTask,
    restoreTask,
    recordFocusDoneToday,
    addEvent,
    updateEvent,
    deleteEvent,
    restoreEvent,
    updateSettings,
    updateNextcloudSettings,
    exportBackup,
    importBackup,
    resetToEmpty,
    resetToSample
  };
}
