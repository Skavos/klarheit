import { DOMParser } from '@xmldom/xmldom';
import { toISODate } from '../../src/utils/dates.js';
import { createSync, addOp } from '../../src/utils/sync.js';
import { discoverCollections, autoMapTaskLists } from '../../src/utils/caldav.js';

globalThis.DOMParser = DOMParser;

/*
 * CalDAV-Server für die Tests: ein kleiner Nachbau im Speicher.
 * Mit KLARHEIT_DAV=http://127.0.0.1:8091 laufen dieselben Tests gegen einen echten Server
 * hinter dem Worker (Benutzer test, Passwort geheim, Listen und Kalender wie unten). Er wird dabei geleert!
 */
const LIVE = process.env.KLARHEIT_DAV || '';
const HOME = '/remote.php/dav/calendars/test/';
export const L = Object.fromEntries(['eingang', 'next', 'projekte', 'warten', 'spaeter', 'personal', 'arbeit'].map((k) => [k, `${HOME}${k}/`]));
const NAMES = { eingang: 'Inbox', next: 'Next Actions', projekte: 'Projekte', warten: 'Waiting For', spaeter: 'Someday', personal: 'Personal', arbeit: 'Arbeit' };

const realFetch = globalThis.fetch;
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function fakeServer() {
  const files = new Map(); // href → { ics, etag }
  let version = 1;
  const folders = new Set(Object.values(L));
  const multistatus = (body) => new Response(`<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">${body}</d:multistatus>`, { status: 207 });
  const entry = ([href, f]) =>
    `<d:response><d:href>${xml(href)}</d:href><d:propstat><d:prop><d:getetag>${xml(f.etag)}</d:getetag><cal:calendar-data>${xml(f.ics)}</cal:calendar-data></d:prop></d:propstat></d:response>`;
  return {
    folders,
    handle(method, path, headers, body) {
      const folder = path.replace(/[^/]*$/, '');
      if (method === 'PROPFIND') {
        return multistatus(
          [...folders]
            .map((href) => {
              const comp = [L.personal, L.arbeit].includes(href) ? 'VEVENT' : 'VTODO';
              const name = NAMES[href.split('/').at(-2)] || href;
              return `<d:response><d:href>${href}</d:href><d:propstat><d:prop><d:displayname>${name}</d:displayname><d:resourcetype><d:collection/><cal:calendar/></d:resourcetype><cal:supported-calendar-component-set><cal:comp name="${comp}"/></cal:supported-calendar-component-set></d:prop></d:propstat></d:response>`;
            })
            .join('')
        );
      }
      if (!folders.has(folder)) return new Response('', { status: method === 'PUT' ? 409 : 404 });
      if (method === 'REPORT') {
        const inFolder = [...files].filter(([href]) => href.startsWith(folder));
        if (body.includes('calendar-multiget')) {
          const wanted = [...body.matchAll(/<d:href>([^<]*)</g)].map((m) => unxml(m[1]));
          return multistatus(inFolder.filter(([href]) => wanted.includes(href)).map(entry).join(''));
        }
        const uid = body.match(/<c:text-match[^>]*>([^<]*)</)?.[1];
        const comp = body.includes('name="VTODO"') ? 'BEGIN:VTODO' : 'BEGIN:VEVENT';
        return multistatus(inFolder.filter(([, f]) => f.ics.includes(comp) && (!uid || f.ics.includes(`UID:${unxml(uid)}`))).map(entry).join(''));
      }
      const file = files.get(path);
      const ifMatch = headers['If-Match'];
      if (ifMatch && ifMatch !== file?.etag) return new Response('', { status: 412 });
      if (method === 'DELETE') return new Response(null, { status: files.delete(path) ? 204 : 404 });
      if (method === 'PUT') {
        const uid = body.match(/^UID:(.*)$/m)[1].trim();
        if (!file && [...files].some(([href, f]) => href.startsWith(folder) && f.ics.includes(`UID:${uid}\r`))) return new Response('', { status: 400 });
        const etag = `"v${version++}"`;
        files.set(path, { ics: body, etag });
        return new Response(null, { status: file ? 204 : 201, headers: { ETag: etag } });
      }
      return new Response('', { status: 405 });
    }
  };
}

/** Ein Server und beliebig viele Geräte daran. `rules`: Störungen, z. B. { method: 'PUT', match: /x/, status: 500, times: 1 } */
export async function world() {
  const fake = LIVE ? null : fakeServer();
  const rules = [];
  const log = [];
  const direct = async (method, path, body = '', headers = {}) => {
    if (fake) return fake.handle(method, path, headers, body);
    return realFetch(`${LIVE}${path}`, {
      method: 'POST',
      headers: { ...headers, Origin: 'http://localhost:5173', 'X-HTTP-Method-Override': method, Authorization: `Basic ${btoa('test:geheim')}`, ...(method === 'REPORT' || method === 'PROPFIND' ? { Depth: '1', 'Content-Type': 'application/xml' } : { 'Content-Type': 'text/calendar' }) },
      body: body || undefined
    });
  };
  globalThis.fetch = async (url, { headers, body = '' }) => {
    const path = new URL(url).pathname;
    const method = headers['X-HTTP-Method-Override'];
    log.push(`${method} ${path}`);
    const rule = rules.find((r) => (r.times ?? 1) > 0 && (!r.method || r.method === method) && (!r.match || r.match.test(`${path}\n${body}`)));
    if (rule) {
      rule.times = (rule.times ?? 1) - 1;
      if (rule.before) await rule.before();
      if (rule.status) return new Response('x', { status: rule.status });
      if (rule.drop) throw new TypeError('Failed to fetch');
    }
    const res = await direct(method, path, body, headers);
    if (rule?.dropAfter) throw new TypeError('Failed to fetch');
    if (rule?.after) await rule.after();
    return res;
  };

  const list = async (folder) => {
    const res = await direct('REPORT', folder, `<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="${[L.personal, L.arbeit].includes(folder) ? 'VEVENT' : 'VTODO'}"/></c:comp-filter></c:filter></c:calendar-query>`);
    if (!res.ok) return [];
    const doc = new DOMParser().parseFromString(await res.text(), 'application/xml');
    return Array.from(doc.getElementsByTagName('d:response')).map((r) => ({
      href: r.getElementsByTagName('d:href')[0].textContent,
      ics: r.getElementsByTagName('cal:calendar-data')[0].textContent.replace(/\r?\n[ \t]/g, '')
    }));
  };
  if (LIVE) for (const folder of Object.values(L)) for (const f of await list(folder)) await direct('DELETE', f.href);

  const server = {
    list,
    /** Was liegt wo? { eingang: ['Titel'] } */
    async titles() {
      const out = {};
      for (const [key, folder] of Object.entries(L)) {
        const found = (await list(folder)).map((f) => f.ics.match(/^SUMMARY:(.*)$/m)?.[1].trim()).sort();
        if (found.length > 0) out[key] = found;
      }
      return out;
    },
    async put(href, lines, kind = 'VTODO') {
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Test//DE', `BEGIN:${kind}`, 'DTSTAMP:20261201T080000Z', ...lines, `END:${kind}`, 'END:VCALENDAR', ''].join('\r\n');
      const res = await direct('PUT', href, ics);
      if (!res.ok) throw new Error(`PUT ${href}: ${res.status} ${await res.text()}`);
    },
    /** So, wie eine andere App etwas ändert: nur eine Zeile, der Rest bleibt */
    async edit(href, change) {
      const file = (await list(href.replace(/[^/]*$/, ''))).find((f) => f.href === href);
      const res = await direct('PUT', href, change(file.ics));
      if (!res.ok) throw new Error(`edit ${href}: ${res.status}`);
    },
    remove: (href) => direct('DELETE', href),
    dropFolder: (href) => fake?.folders.delete(href)
  };

  const base = { enabled: true, proxyUrl: LIVE || 'http://dav.test', calendarHomeUrl: `https://nextcloud.test${HOME}`, username: 'test', password: 'geheim', hiddenCalendars: [] };
  const found = await discoverCollections(base);
  const config = { ...base, ...found, listMapping: autoMapTaskLists(found.taskLists), discoveredAt: new Date().toISOString() };

  return { live: Boolean(LIVE), server, rules, log, config, device: (options) => device(config, options) };
}

const FIELDS = { details: '', dueDate: '', startDate: '', isFocus: false, focusDate: '', timeSlot: '', contexts: [], otherCategories: [], waitingFor: '', whenWhere: '', planB: '', projectId: '', deferCount: 0, hasRecurrence: false, rrule: '', series: '', completedAt: '', href: '', etag: '', rawIcs: '' };
const normalize = (t) => ({ ...FIELDS, ...t, uid: t.uid || t.id });

/** Ein Gerät: Speicher wie in useLocalStore, aber ohne React */
function device(config, { nextcloud = {}, tasks = [], events = [] } = {}) {
  let data = { tasks: tasks.map(normalize), events, settings: { nextcloud: { ...config, ...nextcloud } } };
  let queue = [];
  const status = {};
  const store = { getData: () => data, commit: (fn) => (data = fn(data)), getQueue: () => queue, setQueue: (fn) => (queue = fn(queue)) };
  const engine = createSync({ store, normalizeTask: normalize, onStatus: (s) => Object.assign(status, { error: '' }, s) });
  const collection = (kind) => (kind === 'task' ? 'tasks' : 'events');
  const by = (kind, title) => data[collection(kind)].find((x) => x.title === title || x.id === title);
  const api = (kind) => ({
    add(item) {
      const id = item.id || `id-${Math.random().toString(36).slice(2)}`;
      const full = kind === 'task' ? normalize({ status: 'inbox', originList: item.status || 'inbox', updatedAt: toISODate(), createdAt: toISODate(), ...item, id }) : { uid: id, href: '', rawIcs: '', endDate: item.date, isRecurring: false, deletable: true, description: '', location: '', ...item, id };
      data = { ...data, [collection(kind)]: [full, ...data[collection(kind)]] };
      queue = addOp(queue, { kind, id, action: 'put' });
      return id;
    },
    set(title, patch) {
      const item = by(kind, title);
      const next = { ...item, ...patch, ...(patch.status && patch.status !== 'done' ? { originList: patch.status } : {}) };
      data = { ...data, [collection(kind)]: data[collection(kind)].map((x) => (x.id === item.id ? next : x)) };
      queue = addOp(queue, { kind, id: item.id, action: 'put', href: item.href });
      return item;
    },
    del(title) {
      const item = by(kind, title);
      data = { ...data, [collection(kind)]: data[collection(kind)].filter((x) => x.id !== item.id) };
      queue = addOp(queue, { kind, id: item.id, action: 'delete', href: item.href });
      return item;
    },
    restore(snapshot) {
      data = { ...data, [collection(kind)]: [snapshot, ...data[collection(kind)].filter((x) => x.id !== snapshot.id)] };
      queue = addOp(queue, { kind, id: snapshot.id, action: 'put', href: snapshot.href });
    },
    get: (title) => by(kind, title)
  });
  return { ...engine, store, status, task: api('task'), event: api('event'), queue: () => queue, data: () => data, lists: () => Object.fromEntries(data.tasks.map((t) => [t.title, t.status]).sort()) };
}
