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
  deleteTaskFromNextcloud
} from '../utils/caldav';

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
    focusDate: t.isFocus ? t.focusDate || t.updatedAt || today : '',
    contexts: normalizeContexts(t.contexts),
    otherCategories: Array.isArray(t.otherCategories) ? t.otherCategories : [],
    waitingFor: t.waitingFor || '',
    projectId: t.projectId || '',
    deferCount: Number(t.deferCount || 0),
    hasRecurrence: Boolean(t.hasRecurrence),
    rrule: t.rrule || '',
    createdAt: t.createdAt || today,
    updatedAt: t.updatedAt || t.createdAt || today,
    completedAt: status === 'done' ? t.completedAt || t.updatedAt || today : ''
  };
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
        darkMode: Boolean(prevSettings.darkMode),
        lastBackupAt: prevSettings.lastBackupAt || '',
        lastReviewAt: prevSettings.lastReviewAt || '',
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
 * Coalesces queued offline mutations for the same taskId so rapid offline edits/deletes
 * never send stale/conflicting operations to Nextcloud once back online.
 */
function coalesceQueue(prevQueue, newOp) {
  const key = newOp.taskId || newOp.task?.id;
  if (!key) return [...prevQueue, newOp];

  const existingIdx = prevQueue.findIndex(
    (item) => (item.taskId || item.task?.id) === key
  );
  if (existingIdx === -1) return [...prevQueue, newOp];

  const prev = prevQueue[existingIdx];
  const rest = prevQueue.filter((_, idx) => idx !== existingIdx);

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
  const [syncStatus, setSyncStatus] = useState({
    syncing: false,
    error: ''
  });

  const dataRef = useRef(data);
  const queueRef = useRef(queue);
  const syncingRef = useRef(false);
  const syncChainRef = useRef(Promise.resolve());

  useEffect(() => {
    dataRef.current = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Speichern fehlgeschlagen:', err);
    }
  }, [data]);

  useEffect(() => {
    queueRef.current = queue;
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch (err) {
      console.error('Queue speichern fehlgeschlagen:', err);
    }
  }, [queue]);

  // Apply dark mode + theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (data.settings.darkMode) {
      root.classList.add('dark');
      if (themeMeta) themeMeta.setAttribute('content', '#121211');
    } else {
      root.classList.remove('dark');
      if (themeMeta) themeMeta.setAttribute('content', '#F7F6F2');
    }
  }, [data.settings.darkMode]);

  const executeOpOnNextcloud = useCallback(async (nc, op) => {
    if (op.type === 'delete') {
      await deleteTaskFromNextcloud(nc, op.href);
      return null;
    }
    if (op.type === 'move') {
      return moveTaskInNextcloud(nc, op.task, op.oldHref, op.targetListHref);
    }
    return putTaskToNextcloud(nc, op.task, op.targetListHref);
  }, []);

  const enqueueAndPush = useCallback(
    (op) => {
      const nc = dataRef.current.settings.nextcloud;
      if (!nc?.enabled) return;

      const opWithId = { ...op, taskId: op.taskId || op.task?.id || '', opId: generateUid() };
      setQueue((prev) => coalesceQueue(prev, opWithId));

      // Serialize network writes so rapid edits/moves never race with each other or syncNow()
      syncChainRef.current = syncChainRef.current.then(async () => {
        const activeOp = queueRef.current.find((item) => item.opId === opWithId.opId);
        if (!activeOp) return; // Already flushed or superseded by coalescing

        const latestNc = dataRef.current.settings.nextcloud;
        if (!latestNc?.enabled) return;

        // Refresh href/rawIcs from latest task state in case an earlier create just completed
        let opToRun = activeOp;
        if (activeOp.taskId && activeOp.type !== 'delete') {
          const latestTask = dataRef.current.tasks.find((t) => t.id === activeOp.taskId);
          if (latestTask && latestTask.href && !activeOp.task?.href) {
            opToRun = {
              ...activeOp,
              task: { ...activeOp.task, href: latestTask.href, etag: latestTask.etag, rawIcs: latestTask.rawIcs }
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
          setQueue((prev) => prev.filter((item) => item.opId !== opWithId.opId));
          if (result && opToRun.task?.id) {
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
          // Keep in queue for automatic retry once online
          setSyncStatus((s) => ({
            ...s,
            error: err?.message || 'Änderung zwischengespeichert (Offline).'
          }));
        }
      });
    },
    [executeOpOnNextcloud]
  );

  const syncNow = useCallback(
    async (overrideNcConfig = null) => {
      const nc = overrideNcConfig || dataRef.current.settings.nextcloud;
      if (!nc?.enabled || syncingRef.current) return false;

      syncingRef.current = true;
      setSyncStatus({ syncing: true, error: '' });

      // Wait for any in-flight optimistic write to finish before flushing & pulling
      try {
        await syncChainRef.current;
      } catch {
        // Ignore previous chain errors; pending queue will retry below
      }

      try {
        // 1. Flush pending offline operations first
        const pending = [...queueRef.current];
        const remaining = [];
        for (const op of pending) {
          try {
            await executeOpOnNextcloud(nc, op);
          } catch (err) {
            remaining.push(op);
            throw err;
          }
        }
        setQueue(remaining);

        // 2. Pull fresh events & tasks from Nextcloud
        const { events, tasks } = await pullAllFromNextcloud(nc);
        const nowIso = new Date().toISOString();

        setData((prev) => ({
          ...prev,
          events,
          tasks,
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
        setSyncStatus({
          syncing: false,
          error: err?.message || 'Synchronisation fehlgeschlagen.'
        });
        return false;
      } finally {
        syncingRef.current = false;
      }
    },
    [executeOpOnNextcloud]
  );

  // Auto-sync on mount, online reconnect, and tab focus (> 60s stale)
  useEffect(() => {
    if (dataRef.current.settings.nextcloud?.enabled) {
      syncNow();
    }

    const handleOnline = () => {
      if (dataRef.current.settings.nextcloud?.enabled) syncNow();
    };
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const nc = dataRef.current.settings.nextcloud;
      if (!nc?.enabled) return;
      const last = nc.lastSyncAt ? new Date(nc.lastSyncAt).getTime() : 0;
      if (Date.now() - last > 60_000 || queueRef.current.length > 0) {
        syncNow();
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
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
        focusDate: partial.isFocus ? today : '',
        contexts: partial.contexts || [],
        waitingFor: partial.waitingFor || '',
        projectId: partial.projectId || '',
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

      const nextFocusDate = nextIsFocus
        ? patch.focusDate || (patch.isFocus === true ? today : existing.focusDate || today)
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

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? finalTask : t))
      }));

      if (nc?.enabled && targetListHref) {
        if (needsMove) {
          enqueueAndPush({
            type: 'move',
            task: finalTask,
            oldHref: existing.href,
            targetListHref
          });
        } else {
          enqueueAndPush({
            type: 'put',
            task: finalTask,
            targetListHref
          });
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

  const restoreTask = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      const nc = dataRef.current.settings.nextcloud;
      const current = dataRef.current.tasks.find((t) => t.id === snapshot.id);

      setData((prev) => {
        const exists = prev.tasks.some((t) => t.id === snapshot.id);
        return {
          ...prev,
          tasks: exists
            ? prev.tasks.map((t) => (t.id === snapshot.id ? snapshot : t))
            : [snapshot, ...prev.tasks]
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
    a.download = `klarheit-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  const importBackup = useCallback((jsonString) => {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.tasks)) {
      throw new Error('Ungültige Backup-Datei');
    }
    const existingNc = dataRef.current.settings.nextcloud;
    setData({
      version: 2,
      tasks: parsed.tasks.map(normalizeTask),
      events: Array.isArray(parsed.events) ? parsed.events : [],
      settings: {
        darkMode: Boolean(parsed.settings?.darkMode),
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
    setQueue([]);
    setData((prev) => createEmptyData(prev.settings));
  }, []);

  const resetToSample = useCallback(() => {
    setQueue([]);
    const sample = createInitialData();
    setData((prev) => ({
      ...sample,
      settings: {
        ...sample.settings,
        darkMode: prev.settings.darkMode
      }
    }));
  }, []);

  return {
    data,
    syncStatus: {
      ...syncStatus,
      pendingCount: queue.length,
      connected: Boolean(data.settings.nextcloud?.enabled)
    },
    syncNow,
    addTask,
    updateTask,
    deleteTask,
    restoreTask,
    updateSettings,
    updateNextcloudSettings,
    exportBackup,
    importBackup,
    resetToEmpty,
    resetToSample
  };
}
