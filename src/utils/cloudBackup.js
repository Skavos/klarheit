import { davRequest, extractDavPath, SyncError } from './caldav.js';
import { toISODate } from './dates.js';
import { pack } from './pack.js';

/*
 * Sicherung aller eigenen Apps in der eigenen Nextcloud.
 *
 * Die Regeln:
 * 1. Nur in eine Richtung, vom Handy zur Nextcloud. Nichts wird je von selbst zurückgeladen, also kann auch
 *    kein alter Stand einen neueren auf dem Handy ersetzen. Laden geht nur in der App, mit einem Tipp.
 * 2. In der Nextcloud wird nichts überschrieben: Jede Sicherung ist eine neue Datei.
 * 3. Gesichert ist etwas erst, wenn die Datei zurückgelesen wurde und Zeichen für Zeichen stimmt. Klappt das nicht
 *    (kein Netz, App geschlossen), bleibt es offen und kommt beim nächsten Mal dran, dann mit dem neuesten Stand.
 * 4. Eine leere App wird nie gesichert.
 * 5. Aufgeräumt wird nur nach einer geprüften neuen Sicherung und nur, was diesen Namen trägt (`outdated`).
 */

export const FOLDER = 'App-Sicherungen';
/** Die anderen Apps lesen hier, ob und wann sie gesichert wurden. Schlüssel und Felder nie umbenennen. */
export const STATE_KEY = 'nextcloud-sicherung';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Große Dateien (Bilder in Recall) und Klarheit selbst, das ohnehin abgeglichen wird, höchstens einmal am Tag */
const BIG = 3_000_000;
const RARELY = 20 * HOUR;
const LOCK_MS = 2 * 60_000;
const READ_MS = 60_000;
const KEEP_DAYS = 14;
const KEEP_MONTHS = 12;

const DEVICE = /Android|iPhone|iPad/i.test(globalThis.navigator?.userAgent || '') ? 'handy' : 'computer';

const NAME = /^([a-z]+)-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})-(handy|computer)\.json$/;
const pad = (n) => String(n).padStart(2, '0');

/** Mit Gerät im Namen: Ein alter Stand auf dem Computer soll nie wie der neueste vom Handy aussehen. */
export const fileName = (id, now, device) => `${id}-${toISODate(now)}-${pad(now.getHours())}${pad(now.getMinutes())}-${device}.json`;

/**
 * Der Name entscheidet, was beim Aufräumen als neuer gilt. Deshalb kommt er immer nach allen vorhandenen, auch bei
 * zwei Sicherungen in einer Minute, nach der Zeitumstellung oder auf Reisen; dann eben mit einer späteren Minute.
 */
export function nextName(files, id, now, device) {
  const newest = [...files.keys()].filter((name) => name.match(NAME)?.[1] === id && name.match(NAME)[5] === device).sort().pop();
  const name = fileName(id, now, device);
  if (!newest || name > newest) return name;
  const [, , date, hour, minute] = newest.match(NAME);
  const [y, m, d] = date.split('-').map(Number);
  // In UTC gerechnet, damit auch die Stunde der Zeitumstellung nur eine Minute weiter ist
  const next = new Date(Date.UTC(y, m - 1, d, Number(hour), Number(minute) + 1)).toISOString();
  return `${id}-${next.slice(0, 10)}-${next.slice(11, 13)}${next.slice(14, 16)}-${device}.json`;
}

/** Ordner für die Sicherungen, im selben Konto wie die Kalender */
export function folderPath(nextcloud) {
  const user = extractDavPath(nextcloud?.calendarHomeUrl).match(/\/calendars\/([^/]+)\//)?.[1] || encodeURIComponent(nextcloud?.username || '');
  return `/remote.php/dav/files/${user}/${FOLDER}/`;
}

/**
 * Was weg kann: Es bleiben von den letzten 14 Tagen mit Sicherung je Tag und von den letzten 12 Monaten je Monat
 * die neueste Datei und die größte. Die größte, weil nach einem Datenverlust die neueste fast leer sein kann.
 * `files`: Name → Größe
 */
export function outdated(files, id, device) {
  const own = [...files].filter(([name]) => name.match(NAME)?.[1] === id && name.match(NAME)[5] === device).sort(([a], [b]) => (a < b ? 1 : -1));
  const keep = new Set();
  const keepPer = (length, count) => {
    const groups = new Map();
    for (const file of own) {
      const key = file[0].match(NAME)[2].slice(0, length);
      groups.set(key, [...(groups.get(key) || []), file]);
    }
    for (const group of [...groups.values()].slice(0, count)) {
      keep.add(group[0][0]);
      keep.add(group.reduce((max, f) => (f[1] > max[1] ? f : max))[0]);
    }
  };
  keepPer('2026-12-23'.length, KEEP_DAYS);
  keepPer('2026-12'.length, KEEP_MONTHS);
  return own.map(([name]) => name).filter((name) => !keep.has(name));
}

/** Dateien im Ordner aus der Antwort auf PROPFIND: Name → Größe */
export function parseFolder(xml) {
  const files = new Map();
  for (const [, body] of xml.matchAll(/<(?:\w+:)?response\b[^>]*>([\s\S]*?)<\/(?:\w+:)?response>/g)) {
    const href = body.match(/<(?:\w+:)?href>\s*([^<]*?)\s*<\//)?.[1] || '';
    const name = href.split('/').pop();
    if (NAME.test(name)) files.set(name, Number(body.match(/<(?:\w+:)?getcontentlength>(\d+)</)?.[1] || 0));
  }
  return files;
}

/** Fehler → kurzer Grund, der gespeichert und erklärt wird */
function problemOf(err) {
  if (!(err instanceof SyncError)) return 'unknown';
  return { 0: 'offline', 401: 'login', 403: 'forbidden', 404: 'folder', 409: 'folder', 413: 'big', 507: 'full' }[err.status] || 'server';
}

const PROBLEMS = {
  folder: `In Nextcloud fehlt der Ordner „${FOLDER}“. Leg ihn dort ganz oben an. Gibt es ihn schon, erlaube deinem App-Passwort den Zugriff auf Dateien.`,
  forbidden: 'Klarheit darf in Nextcloud keine Dateien ablegen. Erlaube deinem App-Passwort den Zugriff auf Dateien.',
  login: 'Nextcloud nimmt die Anmeldung nicht an. Prüfe Benutzername und App-Passwort.',
  full: 'In Nextcloud ist kein Platz mehr.',
  big: 'Die Sicherung ist zu groß für den Cloudflare Worker.',
  damaged: 'Die Sicherung kam nicht richtig an. Der nächste Versuch kommt von selbst.',
  offline: 'Nextcloud ist gerade nicht erreichbar. Der nächste Versuch kommt von selbst.',
  server: 'Nextcloud ist gerade nicht erreichbar. Der nächste Versuch kommt von selbst.',
  unreadable: 'Die Daten ließen sich nicht lesen. Der nächste Versuch kommt von selbst.',
  unknown: 'Das hat nicht geklappt. Der nächste Versuch kommt von selbst.'
};
export const problemText = (problem) => PROBLEMS[problem] || PROBLEMS.unknown;
/** Hier hilft Warten nicht. „login“ steht nicht dabei: Das meldet schon der Abgleich. */
const NEEDS_YOU = ['folder', 'forbidden', 'full', 'big'];

/** `apps`: was gesichert ist. `tries`: wie der letzte Versuch je App ausging, mit einem Satz für die Anzeige. */
const EMPTY = { v: 1, on: false, apps: {}, tries: {} };

export function loadState(storage = localStorage) {
  try {
    const s = JSON.parse(storage.getItem(STATE_KEY) || '');
    return s?.v === 1 ? { ...EMPTY, ...s, apps: { ...s.apps }, tries: { ...s.tries } } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Muss man etwas tun? Sofort, wenn nur du es lösen kannst, sonst nach einer Woche ohne geprüfte Sicherung. */
export function backupTrouble(state, now = Date.now()) {
  if (!state.on) return '';
  const stuck = Object.values(state.apps).some((a) => a.problem && now - (a.at || a.since || now) > 7 * DAY);
  if (state.problem && (NEEDS_YOU.includes(state.problem) || now - (state.okAt || state.since || now) > 7 * DAY)) return problemText(state.problem);
  return stuck ? 'Eine App lässt sich seit über einer Woche nicht sichern.' : '';
}

/** Bricht auch ab, wenn die Antwort mittendrin stehen bleibt */
function within(ms, promise) {
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(() => fail(new SyncError('', { detail: 'Zeit abgelaufen' })), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/**
 * `apps`: { id, name, read({ light, now }) → { content, file } | null, mark?(now), rarely? }
 * `packApp`: liest eine App, im Browser neben der Oberfläche her (packWorker.js)
 * `onStep`: welche App gerade hochgeladen wird, { name, at, of }, danach null
 * `getConfig`: Zugang zu Nextcloud aus Klarheit, bei jedem Lauf frisch gelesen und nirgends sonst gespeichert
 */
export function createCloudBackup({ apps, getConfig, packApp = pack, storage = localStorage, device = DEVICE, clock = () => new Date(), onChange = () => {}, onStep = () => {} }) {
  let running = null;

  const save = (change) => {
    const next = change(loadState(storage));
    try {
      storage.setItem(STATE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('Stand der Sicherung nicht gespeichert:', err); // Speicher voll: schlimmstenfalls wird noch einmal gesichert
    }
    onChange(next);
    return next;
  };
  const tried = (list, problem) => {
    const at = clock().getTime();
    save((s) => ({ ...s, tries: { ...s.tries, ...Object.fromEntries(list.map((a) => [a.id, { at, problem, message: problem && problemText(problem) }])) } }));
  };
  const saveApp = (id, patch) => save((s) => ({ ...s, apps: { ...s.apps, [id]: { ...s.apps[id], ...patch } } }));

  /** Der App sagen, dass sie gesichert ist. Klappt das nicht, erinnert sie höchstens einmal zu viel. */
  const tell = async (app, now) => {
    try {
      await app.mark?.(now);
    } catch (err) {
      console.warn(app.name, err);
    }
  };

  const listFolder = async (config) => {
    const body = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getcontentlength/></d:prop></d:propfind>';
    const res = await davRequest(config, folderPath(config), { method: 'PROPFIND', depth: 1, contentType: 'application/xml; charset=utf-8', body });
    return parseFolder(await within(15_000, res.text()));
  };

  /** Hochladen, zurücklesen, vergleichen. Erst dann gilt es. */
  const upload = async (config, name, text) => {
    const path = folderPath(config) + name;
    const timeoutMs = 20_000 + text.length / 20; // auch 20 kB in der Sekunde reichen
    await davRequest(config, path, { method: 'PUT', contentType: 'application/json', body: text, timeoutMs });
    const res = await davRequest(config, path, { timeoutMs });
    if ((await within(timeoutMs, res.text())) === text) return;
    await davRequest(config, path, { method: 'DELETE' }).catch(() => {});
    throw Object.assign(new Error('Zurückgelesen stimmt nicht'), { problem: 'damaged' });
  };

  const handle = async (app, config, files, force) => {
    const now = clock();
    const last = loadState(storage).apps[app.id] || {};
    const there = files.has(last.file);
    let light, full;
    try {
      light = await within(READ_MS, packApp(app, { light: true, now }));
      if (!light) return;
      if (there && last.print === light.print) {
        // Alles Aktuelle liegt schon dort. Einmal am Tag auch der App sagen, damit sie nicht erinnert.
        if (toISODate(new Date(last.at)) !== toISODate(now)) await tell(app, now);
        saveApp(app.id, { at: now.getTime(), problem: '' });
        return;
      }
      if (!force && there && (app.rarely || last.size > BIG) && now.getTime() - last.savedAt < RARELY) return;
      full = await within(READ_MS, packApp(app, { now }));
      if (!full) return;
    } catch (err) {
      // Eine App, die sich nicht lesen lässt, hält die anderen nicht auf
      console.warn(app.name, err);
      saveApp(app.id, { problem: 'unreadable', since: last.problem ? last.since : now.getTime() });
      return 'unreadable';
    }
    const file = nextName(files, app.id, now, device);
    const { print, text } = full;
    onStep({ name: app.name, at: apps.indexOf(app) + 1, of: apps.length });
    await upload(config, file, text);
    files.set(file, new TextEncoder().encode(text).length);
    saveApp(app.id, { at: now.getTime(), savedAt: now.getTime(), file, print, size: text.length, problem: '' });
    await tell(app, now);
    for (const old of outdated(files, app.id, device).filter((name) => name !== file)) {
      // Bleibt eine liegen, ist nichts verloren; das nächste Mal klappt es
      await davRequest(config, folderPath(config) + old, { method: 'DELETE' }).catch(() => {});
      files.delete(old);
    }
  };

  const once = async (force) => {
    const config = getConfig();
    if (!config?.enabled) {
      if (loadState(storage).on) save((s) => ({ ...s, on: false, problem: '' }));
      return false;
    }
    save((s) => ({ ...s, on: true, since: s.since || clock().getTime() }));
    let left = apps;
    try {
      const files = await listFolder(config);
      for (const app of apps) {
        const problem = await handle(app, config, files, force);
        tried([app], problem || '');
        left = left.filter((a) => a !== app);
      }
      save((s) => ({ ...s, okAt: clock().getTime(), problem: '' }));
      return true;
    } catch (err) {
      const problem = err.problem || problemOf(err);
      if (problem === 'unknown') console.warn('Sicherung in Nextcloud:', err);
      save((s) => ({ ...s, problem }));
      tried(left, problem);
      return false;
    } finally {
      onStep(null);
    }
  };

  /** Ein Lauf nach dem anderen, auch über mehrere Fenster und Apps. Hängt ein anderes Fenster, später noch einmal. */
  const alone = async (force) => {
    if (!navigator.locks) return once(force);
    try {
      return await navigator.locks.request(STATE_KEY, { signal: AbortSignal.timeout(LOCK_MS) }, () => once(force));
    } catch (err) {
      if (err.name !== 'TimeoutError' && err.name !== 'AbortError') throw err;
      return false;
    }
  };

  const run = ({ force = false, again = false } = {}) => {
    // `again`: Der laufende hat die letzte Änderung vielleicht schon verpasst
    if (running && again) return running.then(() => run({ force }));
    running ??= alone(force).finally(() => {
      running = null;
    });
    return running;
  };

  return {
    /** `force`: jetzt, ohne bei großen Dateien auf den nächsten Tag zu warten */
    run,
    /** Alle vor weniger als `ms` versucht, und es ging gut */
    isFresh(ms) {
      const { on, tries } = loadState(storage);
      return Boolean(getConfig()?.enabled) === on && apps.every(({ id }) => tries[id] && !tries[id].problem && clock().getTime() - tries[id].at < ms);
    }
  };
}
