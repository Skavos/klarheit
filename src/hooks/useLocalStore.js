import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  createInitialData,
  createEmptyData,
  DEFAULT_NEXTCLOUD_SETTINGS
} from '../data/seed';
import { toISODate } from '../utils/dates';
import { getDefaultWritableCalendar, getWritableCalendars, parseVevents } from '../utils/caldav';
import { withEndDate } from '../utils/events';
import { readBackupFile } from '../utils/backup';
import { createSync, addOp, migrateQueue, opKey } from '../utils/sync';

const STORAGE_KEY = 'klarheit_gtd_v2';
const LEGACY_STORAGE_KEY = 'klarheit_gtd_v1';
const QUEUE_STORAGE_KEY = 'klarheit_sync_queue_v1';
const RESCUE_STORAGE_KEY = 'klarheit_unlesbar';

/** Nicht erreichbar, während die App offen ist: in wachsendem Abstand von selbst noch einmal */
const RETRY_MS = [30_000, 60_000, 120_000, 300_000];
const REFRESH_MS = 5 * 60_000;
const TEXT_FIELDS = ['title', 'details', 'waitingFor', 'whenWhere', 'planB'];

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
    series: t.series || '',
    ...(t.localOnly ? { localOnly: true } : {}),
    createdAt: t.createdAt || today,
    updatedAt: t.updatedAt || t.createdAt || today,
    completedAt: status === 'done' ? t.completedAt || t.updatedAt || today : ''
  };
}

/**
 * Termine aus dem Speicher. Ältere Stände hatten für mehrtägige Termine einen Eintrag je Tag;
 * daraus wird wieder einer, damit beim Bearbeiten nichts gekürzt wird.
 */
function loadEvents(events) {
  const seen = new Set();
  return (Array.isArray(events) ? events : []).flatMap((ev) => {
    if (!ev?.id || !ev.date) return [];
    if (ev.endDate) return [ev];
    const [original] = ev.rawIcs && !ev.isRecurring ? parseVevents(ev.rawIcs) : [];
    if (!original || original.isRecurring) return [{ ...ev, endDate: ev.date }];
    if (seen.has(ev.href)) return [];
    seen.add(ev.href);
    const { recurrenceId, ...fields } = original;
    return [{ ...ev, ...fields, id: original.uid }];
  });
}

/** Darstellung lesen; ältere Stände kannten nur darkMode an/aus. */
function readTheme(settings) {
  if (['auto', 'light', 'dark'].includes(settings?.theme)) return settings.theme;
  if (settings?.darkMode !== undefined) return settings.darkMode ? 'dark' : 'light';
  return 'auto';
}

/** Gespeicherter Stand; null, wenn er sich nicht lesen lässt */
function readState(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tasks)) return null;
    const prevSettings = parsed.settings || {};
    return {
      version: 2,
      tasks: parsed.tasks.filter(Boolean).map(normalizeTask),
      events: loadEvents(parsed.events),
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
    return null;
  }
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return createInitialData();
  const state = readState(raw);
  if (state) return state;
  // Nie überschreiben, was sich nicht lesen lässt: erst beiseitelegen
  try {
    if (!localStorage.getItem(RESCUE_STORAGE_KEY)) localStorage.setItem(RESCUE_STORAGE_KEY, raw);
  } catch (err) {
    console.error('Kopie der unlesbaren Daten fehlgeschlagen:', err);
  }
  return createEmptyData();
}

function loadQueue(raw = localStorage.getItem(QUEUE_STORAGE_KEY)) {
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    return migrateQueue(parsed);
  } catch {
    return [];
  }
}

export function useLocalStore() {
  const [data, setData] = useState(loadState);
  const [queue, setQueueState] = useState(loadQueue);
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [syncStatus, setSyncStatus] = useState({ syncing: false, error: '' });
  const [storageFull, setStorageFull] = useState(false);
  const [unreadable] = useState(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return Boolean(raw && !readState(raw));
  });

  const dataRef = useRef(data);
  const queueRef = useRef(queue);
  const pushTimerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const retryCountRef = useRef(0);
  const savedRef = useRef({}); // was zuletzt im Speicher stand; steht dort anderes, war es ein zweites Fenster

  const save = useCallback((key, value) => {
    try {
      const raw = JSON.stringify(value);
      localStorage.setItem(key, raw);
      savedRef.current[key] = raw;
      setStorageFull(false);
    } catch (err) {
      // Kein Platz mehr: das muss man sehen, sonst ist nach dem Schließen alles weg
      console.error('Speichern fehlgeschlagen:', err);
      setStorageFull(true);
    }
  }, []);

  /** Übernehmen, was ein zweites Fenster (App und Browser zugleich) oder Tresor gespeichert hat, statt es zu überschreiben */
  const takeOver = useCallback(() => {
    const changed = (key) => {
      const raw = localStorage.getItem(key);
      if (!raw || savedRef.current[key] === undefined || raw === savedRef.current[key]) return null;
      savedRef.current[key] = raw;
      return raw;
    };
    const rawData = changed(STORAGE_KEY);
    const state = rawData && readState(rawData);
    if (state) {
      dataRef.current = state;
      setData(state);
    }
    const rawQueue = changed(QUEUE_STORAGE_KEY);
    if (rawQueue) {
      queueRef.current = loadQueue(rawQueue);
      setQueueState(queueRef.current);
    }
  }, []);

  /** Der einzige Weg, Daten zu ändern: gilt sofort (auch für den Abgleich) und ist sofort gespeichert. */
  const commit = useCallback(
    (update) => {
      takeOver();
      const next = update(dataRef.current);
      if (next === dataRef.current) return;
      dataRef.current = next;
      setData(next);
      save(STORAGE_KEY, next);
    },
    [save, takeOver]
  );

  const setQueue = useCallback(
    (update) => {
      takeOver();
      const next = update(queueRef.current);
      if (next === queueRef.current) return;
      queueRef.current = next;
      setQueueState(next);
      save(QUEUE_STORAGE_KEY, next);
    },
    [save, takeOver]
  );

  // Erster Start und Umbauten beim Laden festhalten; den Browser bitten, die Daten nie von selbst zu löschen
  useEffect(() => {
    save(STORAGE_KEY, dataRef.current);
    save(QUEUE_STORAGE_KEY, queueRef.current);
    navigator.storage?.persist?.().catch(() => {});
  }, [save]);

  useEffect(() => {
    window.addEventListener('storage', takeOver);
    document.addEventListener('visibilitychange', takeOver);
    return () => {
      window.removeEventListener('storage', takeOver);
      document.removeEventListener('visibilitychange', takeOver);
    };
  }, [takeOver]);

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

  // --- Abgleich (Regeln in utils/sync.js) ---

  const syncRef = useRef(null);
  const engine = useMemo(
    () =>
      createSync({
        store: { getData: () => dataRef.current, commit, getQueue: () => queueRef.current, setQueue },
        normalizeTask,
        onStatus: ({ retry, ...status }) => {
          const offline = !navigator.onLine;
          setSyncStatus((prev) => ({ ...prev, ...status, ...(offline ? { error: '' } : {}) }));
          if (status.syncing) return;
          clearTimeout(retryTimerRef.current);
          if (!retry) retryCountRef.current = 0;
          else if (!offline && !status.errorSetup) {
            const wait = RETRY_MS[Math.min(retryCountRef.current++, RETRY_MS.length - 1)];
            retryTimerRef.current = setTimeout(() => syncRef.current?.(), wait);
          }
        }
      }),
    [commit, setQueue]
  );

  const syncNow = useCallback(
    (options = {}) => {
      if (!dataRef.current.settings.nextcloud?.enabled || !navigator.onLine) return Promise.resolve(false);
      clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
      return engine.sync(options);
    },
    [engine]
  );
  syncRef.current = syncNow;

  const pushSoon = useCallback(
    (delay) => {
      clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(() => {
        pushTimerRef.current = null;
        if (navigator.onLine) engine.push();
      }, delay);
    },
    [engine]
  );

  /** Merken, dass etwas hinaus muss. Ohne Verbindung nur für das, was in Nextcloud schon liegt; den Rest findet das Verbinden. */
  const enqueue = useCallback(
    (op, delay = 0) => {
      const enabled = dataRef.current.settings.nextcloud?.enabled;
      if (!enabled && !op.href) return;
      setQueue((prev) => addOp(prev, op));
      if (enabled) pushSoon(delay);
    },
    [setQueue, pushSoon]
  );

  useEffect(() => {
    syncNow();
    const isStale = (ms) => Date.now() - (Date.parse(dataRef.current.settings.nextcloud?.lastSyncAt || '') || 0) > ms;

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus((s) => ({ ...s, error: '' }));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (isStale(60_000) || queueRef.current.length > 0) syncNow();
      } else if (pushTimerRef.current) {
        // Gleich noch hinausschicken, bevor Android die App schlafen legt
        pushSoon(0);
      }
    };
    const refresh = setInterval(() => {
      if (document.visibilityState === 'visible' && isStale(REFRESH_MS)) syncNow();
    }, 60_000);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(refresh);
      clearTimeout(retryTimerRef.current);
      clearTimeout(pushTimerRef.current);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncNow, pushSoon]);

  // --- Aufgaben ---

  const addTask = useCallback(
    (partial) => {
      const today = toISODate();
      const uid = generateUid();
      const status = partial.status || 'inbox';

      const newTask = normalizeTask({
        id: uid,
        uid,
        title: (partial.title || '').trim() || 'Neue Aufgabe',
        details: partial.details || '',
        status,
        originList: status === 'done' ? 'next' : status,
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
        createdAt: today,
        updatedAt: today
      });

      commit((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      enqueue({ kind: 'task', id: newTask.id, action: 'put' });
      return newTask;
    },
    [commit, enqueue]
  );

  const updateTask = useCallback(
    (id, patch) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (!existing) return null;

      const today = toISODate();

      // „Später“ heißt ohne Tag: sonst stünde in der Aufgabe ein Plan, der nicht mehr gilt
      if (patch.status === 'someday' && existing.status !== 'someday' && !existing.hasRecurrence) {
        patch = { isFocus: false, startDate: '', ...patch };
      }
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

      delete updated.localOnly;

      commit((prev) => {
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
          tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
          settings:
            nextDoneIds !== curDone
              ? { ...prev.settings, focusDoneToday: { date: today, ids: nextDoneIds } }
              : prev.settings
        };
      });

      // Beim Tippen nicht jeden Buchstaben einzeln schicken
      const typing = Object.keys(patch).every((k) => TEXT_FIELDS.includes(k));
      enqueue({ kind: 'task', id, action: 'put', href: existing.href }, typing ? 800 : 0);

      return { previous: existing, updated };
    },
    [commit, enqueue]
  );

  const deleteTask = useCallback(
    (id) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (!existing) return null;
      commit((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      enqueue({ kind: 'task', id, action: 'delete', href: existing.href });
      return existing;
    },
    [commit, enqueue]
  );

  const recordFocusDoneToday = useCallback((taskId, add = true) => {
    const today = toISODate();
    commit((prev) => {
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
  }, [commit]);

  /** Rückgängig: der alte Inhalt, aber dort, wo die Aufgabe in Nextcloud inzwischen liegt */
  const restoreTask = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      const today = toISODate();
      const current = dataRef.current.tasks.find((t) => t.id === snapshot.id);
      const restored = current
        ? { ...snapshot, href: current.href, etag: current.etag, rawIcs: current.rawIcs, listHref: current.listHref }
        : snapshot;

      commit((prev) => {
        const doneToday = prev.settings.focusDoneToday;
        return {
          ...prev,
          tasks: current ? prev.tasks.map((t) => (t.id === snapshot.id ? restored : t)) : [restored, ...prev.tasks],
          settings:
            snapshot.status !== 'done' && doneToday?.date === today && doneToday.ids?.includes(snapshot.id)
              ? { ...prev.settings, focusDoneToday: { date: today, ids: doneToday.ids.filter((x) => x !== snapshot.id) } }
              : prev.settings
        };
      });
      enqueue({ kind: 'task', id: snapshot.id, action: 'put', href: restored.href });
    },
    [commit, enqueue]
  );

  // --- Termine (einzelne; Serien bleiben der Kalender-App) ---

  const addEvent = useCallback(
    (partial) => {
      const uid = generateUid();
      const calendars = getWritableCalendars(dataRef.current.settings.nextcloud?.calendars || []);
      const targetCal = calendars.find((c) => c.href === partial.calendarHref) || getDefaultWritableCalendar(calendars);

      const newEvent = withEndDate({
        id: uid,
        uid,
        href: '',
        rawIcs: '',
        isRecurring: false,
        deletable: true,
        title: (partial.title || '').trim() || 'Neuer Termin',
        description: (partial.description || '').trim(),
        date: partial.date || toISODate(),
        endDate: partial.endDate || '',
        startTime: partial.allDay ? '' : partial.startTime || '10:00',
        endTime: partial.allDay ? '' : partial.endTime || '11:00',
        allDay: Boolean(partial.allDay),
        location: (partial.location || '').trim(),
        calendarHref: targetCal?.href || 'local-personal',
        calendarName: targetCal?.name || 'Personal',
        calendarColor: targetCal?.color || ''
      });

      commit((prev) => ({ ...prev, events: [...prev.events, newEvent] }));
      enqueue({ kind: 'event', id: newEvent.id, action: 'put' });
      return newEvent;
    },
    [commit, enqueue]
  );

  const updateEvent = useCallback(
    (id, patch) => {
      const existing = dataRef.current.events.find((e) => e.id === id);
      if (!existing || existing.isRecurring || !existing.deletable) return null;

      const next = { ...existing, ...patch };
      const { localOnly, ...updated } = withEndDate(
        {
          ...next,
          title: (next.title || '').trim() || '(Ohne Titel)',
          description: (next.description || '').trim(),
          location: (next.location || '').trim(),
          startTime: next.allDay ? '' : next.startTime,
          endTime: next.allDay ? '' : next.endTime
        },
        existing
      );

      commit((prev) => ({ ...prev, events: prev.events.map((e) => (e.id === id ? updated : e)) }));
      enqueue({ kind: 'event', id, action: 'put', href: existing.href });
      return { previous: existing, updated };
    },
    [commit, enqueue]
  );

  const deleteEvent = useCallback(
    (event) => {
      const existing = dataRef.current.events.find((e) => e.id === event?.id);
      if (!existing || existing.isRecurring) return null;
      commit((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== existing.id) }));
      enqueue({ kind: 'event', id: existing.id, action: 'delete', href: existing.href });
      return existing;
    },
    [commit, enqueue]
  );

  const restoreEvent = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      const current = dataRef.current.events.find((e) => e.id === snapshot.id);
      const restored = current ? { ...snapshot, href: current.href, etag: current.etag, rawIcs: current.rawIcs } : snapshot;
      commit((prev) => ({
        ...prev,
        events: current ? prev.events.map((e) => (e.id === snapshot.id ? restored : e)) : [...prev.events, restored]
      }));
      enqueue({ kind: 'event', id: snapshot.id, action: 'put', href: restored.href });
    },
    [commit, enqueue]
  );

  // --- Einstellungen und Sicherung ---

  const updateSettings = useCallback(
    (patch) => commit((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } })),
    [commit]
  );

  const updateNextcloudSettings = useCallback(
    (patch) =>
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, nextcloud: { ...prev.settings.nextcloud, ...patch } }
      })),
    [commit]
  );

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
    commit((prev) => ({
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
  }, [commit]);

  const importBackup = useCallback(
    (jsonString) => {
      const parsed = readBackupFile(jsonString);
      const tasks = parsed.tasks.map(normalizeTask);
      const events = loadEvents(parsed.events);
      engine.dataReplaced();
      setQueue(() => []);
      commit((prev) => {
        const saved = parsed.settings?.nextcloud || {};
        const own = prev.settings.nextcloud;
        return {
          version: 2,
          tasks,
          events,
          settings: {
            ...prev.settings,
            theme: readTheme(parsed.settings),
            lastBackupAt: parsed.settings?.lastBackupAt || '',
            lastReviewAt: parsed.settings?.lastReviewAt || '',
            // Eine bestehende Verbindung bleibt; sonst gilt die aus der Sicherung (dort steht kein Passwort)
            nextcloud: own?.enabled
              ? own
              : { ...DEFAULT_NEXTCLOUD_SETTINGS, ...saved, password: saved.password || own?.password || '', enabled: Boolean(saved.enabled && (saved.password || own?.password)) }
          }
        };
      });
      return syncNow({ restore: true });
    },
    [engine, commit, setQueue, syncNow]
  );

  const resetToEmpty = useCallback(() => {
    engine.dataReplaced();
    setQueue(() => []);
    commit((prev) => createEmptyData(prev.settings));
  }, [engine, commit, setQueue]);

  const resetToSample = useCallback(() => {
    engine.dataReplaced();
    setQueue(() => []);
    commit((prev) => {
      const sample = createInitialData();
      return { ...sample, settings: { ...sample.settings, theme: prev.settings.theme } };
    });
  }, [engine, commit, setQueue]);

  const connected = Boolean(data.settings.nextcloud?.enabled);
  const stuck = queue.filter((o) => o.error);
  return {
    data,
    syncStatus: {
      ...syncStatus,
      storageFull,
      unreadable,
      offline: !isOnline,
      pendingCount: connected ? queue.length : 0,
      stuckTitles: stuck.map((o) => (data.tasks.find((t) => opKey('task', t.id) === o.key) || data.events.find((e) => opKey('event', e.id) === o.key))?.title || 'Gelöschtes'),
      connected
    },
    syncNow,
    discardStuck: engine.discardStuck,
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
