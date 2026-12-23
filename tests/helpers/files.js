import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { FOLDER, parseFolder } from '../../src/utils/cloudBackup.js';

/*
 * Dateiablage für die Tests: ein Nachbau im Speicher oder mit KLARHEIT_DAV=http://127.0.0.1:8091 eine echte
 * Nextcloud hinter dem Worker (Benutzer test, Passwort geheim). Der Ordner App-Sicherungen wird dabei geleert!
 */
const LIVE = process.env.KLARHEIT_DAV || '';
const PATH = `/remote.php/dav/files/test/${FOLDER}/`;
const realFetch = globalThis.fetch;
const HEAD = { Origin: 'http://localhost:5173', Authorization: `Basic ${btoa('test:geheim')}` };

function fake() {
  const files = new Map();
  return {
    files,
    folder: true,
    handle(method, path, body) {
      if (!this.folder) return new Response('', { status: method === 'PUT' ? 409 : 404 });
      const name = path.slice(PATH.length);
      if (method === 'PROPFIND') {
        const row = (href, prop) => `<d:response><d:href>${href}</d:href><d:propstat><d:prop>${prop}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;
        return new Response(`<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">${row(PATH, '')}${[...files].map(([n, t]) => row(PATH + n, `<d:getcontentlength>${new TextEncoder().encode(t).length}</d:getcontentlength>`)).join('')}</d:multistatus>`, { status: 207 });
      }
      if (method === 'PUT') {
        const isNew = !files.has(name);
        files.set(name, body);
        return new Response(null, { status: isNew ? 201 : 204 });
      }
      if (!files.has(name)) return new Response('', { status: 404 });
      if (method === 'GET') return new Response(files.get(name));
      return new Response(null, { status: files.delete(name) ? 204 : 404 });
    }
  };
}

/** `rules`: Störungen wie in dav.js, dazu `change`: Antwort verändert */
export async function cloud() {
  const own = LIVE ? null : fake();
  const rules = [];
  const log = [];
  const direct = (method, path, body, headers = HEAD) =>
    own ? own.handle(method, path, body) : realFetch(`${LIVE}${path}`, { method: 'POST', headers: { ...headers, Origin: HEAD.Origin, 'X-HTTP-Method-Override': method, ...(method === 'PROPFIND' ? { Depth: '1' } : {}) }, body: body || undefined });
  globalThis.fetch = async (url, { headers, body = '' }) => {
    const path = new URL(url).pathname;
    const method = headers['X-HTTP-Method-Override'];
    log.push(`${method} ${path.slice(PATH.length)}`.trim());
    const rule = rules.find((r) => (r.times ?? 1) > 0 && (!r.method || r.method === method) && (!r.match || r.match.test(path)));
    if (rule) {
      rule.times = (rule.times ?? 1) - 1;
      await rule.before?.();
      if (rule.status) return new Response('x', { status: rule.status });
      if (rule.drop) throw new TypeError('Failed to fetch');
    }
    const res = await direct(method, path, body, headers);
    if (rule?.dropAfter) throw new TypeError('Failed to fetch');
    return rule?.change ? new Response(rule.change(await res.text()), { status: res.status }) : res;
  };
  const names = async () => [...parseFolder(await (await direct('PROPFIND', PATH)).text()).keys()].sort();
  if (LIVE) for (const n of await names()) await direct('DELETE', PATH + n);
  return {
    live: Boolean(LIVE),
    rules,
    log,
    names,
    own,
    read: async (name) => (await direct('GET', PATH + name)).text(),
    /** Neueste Datei einer App, so wie man sie in Nextcloud aussuchen würde */
    async latest(id) {
      const name = (await names()).filter((n) => n.startsWith(`${id}-`)).pop();
      return name && JSON.parse(await this.read(name));
    },
    config: { enabled: true, proxyUrl: LIVE || 'http://dav.test', calendarHomeUrl: 'https://nextcloud.test/remote.php/dav/calendars/test/', username: 'test', password: 'geheim' }
  };
}

/** Leeres Handy */
export function phone() {
  globalThis.indexedDB = new IDBFactory();
  const memory = new Map();
  globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, String(v)), removeItem: (k) => void memory.delete(k) };
}

const wait = (r) => new Promise((ok, fail) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => fail(r.error))));

/** Datenbank einer anderen App: Tabelle → [Schlüssel, Zeilen] */
export async function seed(name, tables) {
  const r = indexedDB.open(name, 10);
  r.onupgradeneeded = () => {
    for (const [t, [keyPath, rows]] of Object.entries(tables)) {
      const store = r.result.createObjectStore(t, { keyPath, autoIncrement: true });
      rows.forEach((row) => store.put(row));
    }
  };
  (await wait(r)).close();
}
export async function change(name, table, job) {
  const db = await wait(indexedDB.open(name));
  const result = await wait(job(db.transaction(table, 'readwrite').objectStore(table)));
  db.close();
  return result;
}
export async function dump(name) {
  const db = await wait(indexedDB.open(name));
  const tables = [...db.objectStoreNames];
  const tx = db.transaction(tables);
  const rows = await Promise.all(tables.map((t) => wait(tx.objectStore(t).getAll())));
  db.close();
  return Object.fromEntries(tables.map((t, i) => [t, rows[i]]));
}
