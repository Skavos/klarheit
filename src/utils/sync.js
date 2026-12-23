import * as caldav from './caldav.js';
import { TASK_FIELDS, EVENT_FIELDS, differs, mergeEdits } from './merge.js';
import { toISODate } from './dates.js';

/*
 * Abgleich mit Nextcloud. Regeln, auf die man sich verlassen können soll:
 *
 *  1. Die Warteschlange merkt sich nur, WAS noch hinaus muss, nie den Inhalt. Geschickt wird immer der neueste Stand.
 *  2. Alles läuft nacheinander. Kein Schreiben überholt ein anderes oder das Laden.
 *  3. Geschrieben wird nur auf den Stand, den wir kennen (If-Match). Hat sich dort etwas geändert,
 *     werden beide Änderungen zusammengeführt (merge.js), statt dass eine verloren geht.
 *  4. Wo etwas liegt, sagt seine Adresse (href), nicht unsere Vermutung.
 *  5. Nimmt Nextcloud eine einzelne Änderung nicht an, bleibt sie hier stehen und hält den Rest nicht auf.
 *  6. Was noch nie oben war, wird nie durch das Laden gelöscht.
 */

const DAY = 24 * 60 * 60 * 1000;
const FIELDS = { task: TASK_FIELDS, event: EVENT_FIELDS };
const COLLECTION = { task: 'tasks', event: 'events' };

export const opKey = (kind, id) => `${kind}:${id}`;
export const isSample = (item) => /^demo-/.test(item.id);

const unique = (list) => [...new Set(list.filter(Boolean))];

/** Neue Änderung einreihen; je Aufgabe oder Termin steht höchstens eine in der Schlange. */
export function addOp(queue, op) {
  const key = opKey(op.kind, op.id);
  const prev = queue.find((o) => o.key === key);
  const rest = queue.filter((o) => o.key !== key);
  const next = { ...op, key, opId: op.opId || caldavId(), sent: unique([...(prev?.sent || []), ...(op.sent || [])]) };
  if (prev?.lookup && next.action === 'put') next.lookup = true;
  // Nie hochgeladen und schon wieder gelöscht: nichts zu tun
  if (next.action === 'delete' && !next.href && next.sent.length === 0) return rest;
  return [...rest, next];
}

let counter = 0;
const caldavId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Warteschlange aus älteren Versionen übernehmen: dort stand der Inhalt mit in der Schlange. */
export function migrateQueue(queue) {
  return (Array.isArray(queue) ? queue : []).reduce((out, op) => {
    if (op?.key && op.kind) return [...out, op];
    const kind = /Event$/.test(op?.type || '') ? 'event' : 'task';
    const id = op?.eventId || op?.event?.id || op?.taskId || op?.task?.id;
    if (!id) return out;
    const href = op.oldHref || op.href || op.task?.href || op.event?.href || '';
    return addOp(out, { kind, id, action: /^delete/.test(op.type) ? 'delete' : 'put', href });
  }, []);
}

/** Nextcloud-Liste zu einer Liste der App; ohne eigene bleibt die Aufgabe, wo sie ist. */
export function targetList(nc, task) {
  const mapping = nc?.listMapping || {};
  const status = task.originList || (task.status === 'done' ? 'next' : task.status);
  return mapping[status] || caldav.folderOf(task.href) || mapping.next || mapping.inbox || '';
}

/** Fehler, bei denen auch der nächste Versuch nichts bringt: Verbindung, Anmeldung, Überlastung */
function isSystemic(err) {
  return !(err instanceof caldav.SyncError) || !err.status || [401, 408, 423, 429, 502, 503, 504].includes(err.status);
}

/**
 * @param store { getData, commit(fn), getQueue, setQueue(fn) } — alle synchron, damit nichts Veraltetes gelesen wird
 */
export function createSync({ store, normalizeTask, onStatus = () => {}, now = () => Date.now() }) {
  let chain = Promise.resolve();
  let replaced = 0; // wie oft der ganze Datenbestand ersetzt wurde
  const inOrder = (job) => {
    const run = chain.then(job);
    chain = run.catch(() => {});
    return run;
  };

  const find = (kind, id) => store.getData()[COLLECTION[kind]].find((x) => x.id === id);
  const parseTask = (nc, o) =>
    normalizeTask(
      caldav.parseVtodoToTask(o.ics, {
        href: o.href,
        etag: o.etag,
        listHref: caldav.folderOf(o.href),
        listStatus: caldav.statusOfList(nc.listMapping, caldav.folderOf(o.href)) || 'next',
        listMapping: nc.listMapping
      })
    );
  const place = (nc, listHref) => ({ listHref, listMapping: nc.listMapping });

  /** Ergebnis eintragen. Was der Mensch inzwischen weiter geändert hat, bleibt stehen. */
  function settle(kind, before, result, meta) {
    store.commit((data) => ({
      ...data,
      [COLLECTION[kind]]: data[COLLECTION[kind]].map((item) => {
        if (item.id !== before.id) return item;
        return { ...(differs(FIELDS[kind], result, before) ? mergeEdits(FIELDS[kind], before, item, result) : item), ...meta };
      })
    }));
  }

  /** Vor dem Anlegen merken, wohin: Bricht die Verbindung ab, liegt es vielleicht trotzdem schon dort. */
  function noteSent(op, href) {
    op.sent = unique([...(op.sent || []), href]);
    store.setQueue((queue) => queue.map((o) => (o.key === op.key ? { ...o, sent: unique([...(o.sent || []), href]) } : o)));
  }

  async function putTask(nc, op) {
    const before = find('task', op.id);
    if (!before) return;
    let work = before;
    let href = before.href || '';
    let etag = before.etag || '';
    let result = null;

    const mergeWith = (remote) => {
      const theirs = parseTask(nc, remote);
      // Ohne gemeinsamen Stand gilt das Neuere, bei gleichem Tag das hier. Liegt dort unser eigener abgebrochener
      // Versuch, gilt immer das hier: Das Datum darin ist nur der Zeitpunkt des Hochladens
      const newerThere = theirs.updatedAt > work.updatedAt && !op.sent?.includes(remote.href);
      const base = work.rawIcs ? parseTask(nc, { ics: work.rawIcs, href: href || remote.href }) : newerThere ? work : theirs;
      work = normalizeTask({ ...mergeEdits(TASK_FIELDS, base, work, theirs), rawIcs: remote.ics });
      href = remote.href;
      etag = remote.etag;
      return theirs;
    };

    if (!href && (op.lookup || op.sent?.length > 0)) {
      // Übernommenes (Sicherung, erste Verbindung) oder ein abgebrochener Versuch: vielleicht liegt es schon dort
      const there = await caldav.findTaskObject(nc, work.uid, taskLists(nc));
      if (there) mergeWith(there);
    }

    for (let attempt = 0; attempt < 4 && !result; attempt++) {
      const target = targetList(nc, { ...work, href });
      if (!target) {
        throw new caldav.SyncError('In Nextcloud ist noch keine Liste gewählt.', { detail: 'Ordne in den Einstellungen die Listen zu.', status: 400, reason: true });
      }
      if (!href || caldav.folderOf(href) !== target) {
        // Neu, oder in eine andere Liste: erst dort anlegen, dann hier löschen
        if (href) {
          const current = await caldav.fetchObject(nc, href);
          if (!current) {
            href = await relocate(nc, work, mergeWith);
            continue;
          }
          if (current.etag !== etag) {
            mergeWith(current);
            continue;
          }
        }
        const old = href;
        const created = caldav.newHref(target, work.uid);
        noteSent(op, created);
        const ics = caldav.serializeTaskToVtodoIcs(work, place(nc, target));
        const newTag = await caldav.putObject(nc, created, ics);
        if (old && old !== created) await caldav.deleteObject(nc, old);
        result = { href: created, etag: newTag, rawIcs: ics, listHref: target };
      } else {
        const ics = caldav.serializeTaskToVtodoIcs(work, place(nc, target));
        try {
          result = { href, etag: await caldav.putObject(nc, href, ics, etag), rawIcs: ics, listHref: target };
        } catch (err) {
          if (err.status !== 412 && err.status !== 404) throw err;
          const current = await caldav.fetchObject(nc, href);
          if (!current) {
            href = await relocate(nc, work, mergeWith);
            continue;
          }
          const theirs = mergeWith(current);
          if (!differs(TASK_FIELDS, work, theirs) && caldav.folderOf(href) === targetList(nc, { ...work, href })) {
            result = { href, etag, rawIcs: current.ics, listHref: caldav.folderOf(href) };
          }
        }
      }
    }
    if (!result) throw new caldav.SyncError('Der Abgleich hat nicht geklappt. Deine Änderungen sind gespeichert.', { detail: 'Die Aufgabe ändert sich in Nextcloud gerade ständig.' });

    // Reste eines abgebrochenen Versuchs in einer anderen Liste
    for (const stray of (op.sent || []).filter((h) => h !== result.href)) await caldav.deleteObject(nc, stray);
    settle('task', before, work, result);
  }

  const taskLists = (nc) => unique(caldav.LIST_KEYS.map((key) => nc.listMapping?.[key]));

  /** Nicht mehr da, wo sie lag: in eine andere Liste verschoben oder gelöscht. Gelöscht + hier geändert = wieder anlegen. */
  async function relocate(nc, work, mergeWith) {
    const there = await caldav.findTaskObject(nc, work.uid, taskLists(nc));
    if (!there) return '';
    mergeWith(there);
    return there.href;
  }

  async function putEvent(nc, op) {
    const before = find('event', op.id);
    if (!before) return;
    let work = before;
    let href = before.href || '';
    const calendars = caldav.getWritableCalendars(nc.calendars || []);

    for (let attempt = 0; attempt < 4; attempt++) {
      let etag = '';
      if (href) {
        // Immer das Original holen: Geladen wurde eine ausgerechnete Fassung, in der eine Serie wie ein Einzeltermin aussehen kann
        const current = await caldav.fetchObject(nc, href);
        if (current) {
          const [theirs] = caldav.parseVevents(current.ics);
          if (theirs?.isRecurring) throw recurringError();
          if (theirs) {
            const base = work.rawIcs ? caldav.parseVevents(work.rawIcs)[0] : null;
            work = { ...mergeEdits(EVENT_FIELDS, base || theirs, work, theirs), rawIcs: current.ics };
            if (!differs(EVENT_FIELDS, work, theirs)) {
              settle('event', before, work, { href, etag: current.etag, rawIcs: current.ics });
              return;
            }
          }
          etag = current.etag;
        } else href = '';
      }
      let folder = caldav.folderOf(href);
      if (!href) {
        const calendar = calendars.find((c) => c.href === work.calendarHref) || caldav.getDefaultWritableCalendar(calendars);
        if (!calendar) throw new caldav.SyncError('In Nextcloud gibt es keinen Kalender, in den Klarheit schreiben darf.', { status: 403, reason: true });
        folder = calendar.href;
        href = caldav.newHref(folder, work.uid);
        noteSent(op, href);
      }
      const ics = caldav.serializeEventToVeventIcs(work);
      try {
        const newTag = await caldav.putObject(nc, href, ics, etag);
        const calendar = (nc.calendars || []).find((c) => c.href === folder);
        settle('event', before, work, {
          href,
          etag: newTag,
          rawIcs: ics,
          deletable: true,
          calendarHref: folder,
          ...(calendar ? { calendarName: calendar.name, calendarColor: calendar.color } : {})
        });
        return;
      } catch (err) {
        if (err.status !== 412) throw err;
      }
    }
    throw new caldav.SyncError('Der Abgleich hat nicht geklappt. Deine Änderungen sind gespeichert.', { detail: 'Der Termin ändert sich in Nextcloud gerade ständig.' });
  }

  const recurringError = () =>
    new caldav.SyncError('Das ist ein Serientermin. Ändere ihn in deiner Kalender-App.', { status: 409, reason: true, detail: 'Klarheit ändert keine Serien, damit keine Wiederholungen verloren gehen.' });

  async function remove(nc, op) {
    for (const href of unique([op.href, ...(op.sent || [])])) {
      if (op.kind === 'event') {
        const current = await caldav.fetchObject(nc, href);
        if (current && caldav.parseVevents(current.ics)[0]?.isRecurring) throw recurringError();
      }
      await caldav.deleteObject(nc, href);
    }
  }

  /** Alles Wartende hinausschicken. Einzelne Absagen werden vermerkt, der Rest geht weiter. */
  async function flush(nc) {
    const tried = new Set();
    for (;;) {
      const op = store.getQueue().find((o) => !tried.has(o.opId));
      if (!op) return;
      tried.add(op.opId);
      const own = { ...op };
      try {
        if (own.action === 'delete') await remove(nc, own);
        else if (own.kind === 'event') await putEvent(nc, own);
        else await putTask(nc, own);
        // Kam währenddessen eine neue Änderung dazu, hat sie eine andere opId und bleibt
        store.setQueue((queue) => queue.filter((o) => o.opId !== op.opId));
      } catch (err) {
        if (isSystemic(err)) throw err;
        const problem = { error: true, reason: err.reason ? err.message : '', errorDetail: err.detail };
        store.setQueue((queue) => queue.map((o) => (o.opId === op.opId ? { ...o, ...problem } : o)));
      }
    }
  }

  /** Was es nur hier gibt, einreihen. `everything`: auch, was sich getrennt vom Server geändert hat. */
  function adopt(nc, everything) {
    const data = store.getData();
    const lists = new Set((nc.taskLists || []).map((l) => l.href));
    store.setQueue((queue) => {
      let next = queue;
      const queued = new Set(queue.map((o) => o.key));
      for (const t of data.tasks) {
        if (isSample(t) || t.localOnly || queued.has(opKey('task', t.id))) continue;
        // Ihre Liste gibt es nicht mehr, eine andere ist zugeordnet: dorthin
        const listGone = t.href && lists.size > 0 && !lists.has(caldav.folderOf(t.href)) && lists.has(targetList(nc, { ...t, href: '' }));
        const edited = everything && t.href && t.rawIcs && differs(TASK_FIELDS, t, parseTask(nc, { ics: t.rawIcs, href: t.href }));
        if (!t.href || listGone || edited) next = addOp(next, { kind: 'task', id: t.id, action: 'put', lookup: true });
      }
      for (const e of data.events) {
        if (isSample(e) || e.localOnly || e.isRecurring || queued.has(opKey('event', e.id))) continue;
        const original = everything && e.href && e.deletable && e.rawIcs ? caldav.parseVevents(e.rawIcs)[0] : null;
        if (!e.href || (original && differs(EVENT_FIELDS, e, original))) next = addOp(next, { kind: 'event', id: e.id, action: 'put' });
      }
      return next;
    });
  }

  /** Geladenes übernehmen. Wartendes, nie Hochgeladenes und nicht Lesbares bleibt, wie es hier ist. */
  function apply(remote, failedHrefs, restore) {
    const pending = new Set(store.getQueue().map((o) => o.key));
    const missing = [];
    const leftovers = [];

    const mergeList = (kind, incoming, local) => {
      const byId = new Map();
      for (const item of incoming) {
        const twin = byId.get(item.id);
        if (!twin) byId.set(item.id, item);
        else if (kind === 'event') byId.set(`${item.id}-${item.href}`, { ...item, id: `${item.id}-${item.href}` });
        else {
          // Dieselbe Aufgabe in zwei Listen: ein Verschieben, das abgebrochen ist. Die zuletzt geänderte zählt.
          const [older, newer] = stampOf(item) > stampOf(twin) ? [twin, item] : [item, twin];
          byId.set(item.id, newer);
          if (stampOf(newer) > stampOf(older) && !pending.has(opKey(kind, item.id))) leftovers.push(older);
        }
      }
      const localIds = new Set(local.map((x) => x.id));
      const kept = local.flatMap((item) => {
        if (pending.has(opKey(kind, item.id))) return [item];
        const fresh = byId.get(item.id);
        if (fresh) return [fresh];
        if (!item.href) return isSample(item) ? [] : [item];
        if (failedHrefs.has(caldav.folderOf(item.href))) return [item];
        if (restore && (kind === 'task' || (item.deletable && (item.endDate || item.date) >= toISODate()))) {
          missing.push({ kind, id: item.id });
          return [item];
        }
        return [];
      });
      // Reihenfolge bleibt, Neues kommt nach oben; hier Gelöschtes, das noch hinaus muss, kommt nicht zurück
      const added = [...byId.values()].filter((item) => !localIds.has(item.id) && !pending.has(opKey(kind, item.id)));
      return [...added, ...kept];
    };

    store.commit((data) => ({
      ...data,
      tasks: mergeList('task', remote.tasks.map(normalizeTask), data.tasks),
      events: mergeList('event', remote.events, data.events)
    }));
    if (missing.length > 0) store.setQueue((queue) => missing.reduce((q, m) => addOp(q, { ...m, action: 'put', lookup: true }), queue));
    return { again: missing.length, leftovers };
  }

  const config = () => store.getData().settings.nextcloud;
  const saveConfig = (patch) =>
    store.commit((data) => ({ ...data, settings: { ...data.settings, nextcloud: { ...data.settings.nextcloud, ...patch } } }));

  /** Neue, umbenannte und freigegebene Kalender bemerken, ohne neu verbinden zu müssen */
  async function rediscover(nc) {
    const found = await caldav.discoverCollections(nc);
    saveConfig({ calendars: found.calendars, taskLists: found.taskLists, discoveredAt: new Date(now()).toISOString() });
    return config();
  }

  /**
   * Einmal ganz abgleichen: hinausschicken, laden, übernehmen.
   * reconcile: nach dem Verbinden auch das einreihen, was ohne Verbindung geändert wurde
   * restore: nach dem Laden einer Sicherung wieder anlegen, was in Nextcloud fehlt
   */
  function sync({ reconcile = false, restore = false } = {}) {
    return inOrder(async () => {
      let nc = config();
      if (!nc?.enabled) return false;
      onStatus({ syncing: true });
      const at = replaced;
      try {
        if (!nc.discoveredAt || now() - Date.parse(nc.discoveredAt) > DAY) nc = await rediscover(nc);
        adopt(nc, reconcile || restore);
        await flush(nc);

        let pulled = await caldav.pullAllFromNextcloud(nc);
        if (pulled.failed.some((f) => f.status === 404)) {
          nc = await rediscover(nc);
          pulled = await caldav.pullAllFromNextcloud(nc);
        }
        // Inzwischen wurde eine Sicherung geladen oder alles gelöscht: Dieser Stand gehört zum alten Bestand
        if (at !== replaced) {
          onStatus({ syncing: false });
          return false;
        }
        const { again, leftovers } = apply(pulled, new Set(pulled.failed.map((f) => f.href)), restore);
        for (const { href, etag } of leftovers) {
          await caldav.deleteObject(nc, href, etag).catch((err) => {
            if (isSystemic(err)) throw err;
          });
        }
        if (again > 0) await flush(nc);
        saveConfig({ lastSyncAt: new Date(now()).toISOString() });

        onStatus({ syncing: false, ...openProblems(nc, pulled.failed) });
        return true;
      } catch (err) {
        onStatus({ syncing: false, ...caldav.describeSyncError(err), retry: true });
        return false;
      }
    });
  }

  /** Nur hinausschicken, z. B. gleich nach einer Änderung */
  function push() {
    return inOrder(async () => {
      const nc = config();
      if (!nc?.enabled || store.getQueue().length === 0) return true;
      try {
        await flush(nc);
        onStatus(openProblems(nc, []));
        return true;
      } catch (err) {
        onStatus({ ...caldav.describeSyncError(err), retry: true });
        return false;
      }
    });
  }

  function openProblems(nc, failed) {
    const lists = failed.filter((f) => caldav.LIST_KEYS.some((key) => nc.listMapping?.[key] === f.href));
    if (lists.length > 0) {
      return { error: 'Nextcloud findet eine deiner Listen nicht mehr.', errorDetail: 'Ordne die Listen neu zu. Die Aufgaben daraus sind hier noch da.', errorSetup: true, stuckCount: 0 };
    }
    const stuck = store.getQueue().filter((o) => o.error);
    if (stuck.length > 0) {
      const { kind, id, reason } = stuck[0];
      const title = find(kind, id)?.title;
      const name = title ? `„${title}“` : 'eine Löschung';
      return {
        error: stuck.length > 1 ? `Nextcloud nimmt ${stuck.length} Änderungen nicht an.` : reason ? `${title ? `${name}: ` : ''}${reason}` : `Nextcloud nimmt ${name} nicht an.`,
        errorDetail: stuck[0].errorDetail || '',
        errorSetup: true,
        stuckCount: stuck.length
      };
    }
    return { error: '', stuckCount: 0 };
  }

  /** Abgelehnte Änderungen aufgeben: dann gilt wieder der Stand aus Nextcloud. */
  function discardStuck() {
    const stuck = store.getQueue().filter((o) => o.error);
    const keys = new Set(stuck.map((o) => o.key));
    store.setQueue((queue) => queue.filter((o) => !keys.has(o.key)));
    // Was es nur hier gibt, bleibt hier und wird nicht noch einmal angeboten
    const markLocal = (kind) => (item) => (keys.has(opKey(kind, item.id)) && !item.href ? { ...item, localOnly: true } : item);
    store.commit((data) => ({ ...data, tasks: data.tasks.map(markLocal('task')), events: data.events.map(markLocal('event')) }));
    return sync();
  }

  return { sync, push, discardStuck, dataReplaced: () => replaced++ };
}

function stampOf(task) {
  return task.rawIcs?.match(/^LAST-MODIFIED[^:]*:(\S+)/m)?.[1] || (task.updatedAt || '').replace(/-/g, '') || toISODate().replace(/-/g, '');
}
