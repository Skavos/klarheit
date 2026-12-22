import { toISODate, addDays, daysBetween, toCalDavUtcStamp, seriesAnchor } from './dates.js';

export const CONTEXT_TAGS = [
  { id: '@deep', label: 'Konzentriert', hint: 'Konzentriert am Stück' },
  { id: '@leicht', label: 'Leicht', hint: 'Wenig Energie oder kurz' },
  { id: '@unterwegs', label: 'Unterwegs', hint: 'Außer Haus erledigen' }
];

export const TIME_SLOTS = [
  { id: 'morning', label: 'Vormittag' },
  { id: 'afternoon', label: 'Nachmittag' },
  { id: 'evening', label: 'Abend' }
];

export const RECURRENCE_OPTIONS = [
  { value: '', label: 'Keine' },
  { value: 'FREQ=DAILY', label: 'Täglich' },
  { value: 'FREQ=WEEKLY', label: 'Wöchentlich' },
  { value: 'FREQ=WEEKLY;INTERVAL=2', label: 'Alle 2 Wochen' },
  { value: 'FREQ=MONTHLY', label: 'Monatlich' },
  { value: 'FREQ=YEARLY', label: 'Jährlich' }
];

export const FOCUS_CATEGORY = 'Fokus';

export const LIST_KEYS = ['inbox', 'next', 'projects', 'waiting', 'someday'];

/** Welche Liste der App steht für diese Nextcloud-Liste? Teilen sich zwei dieselbe, gilt die erste. */
export function statusOfList(mapping, listHref) {
  return LIST_KEYS.find((key) => mapping?.[key] === listHref) || '';
}

const LEGACY_CONTEXT_MAP = {
  '@15m': '@leicht',
  '@low': '@leicht',
  '@deep': '@deep',
  '@leicht': '@leicht',
  '@unterwegs': '@unterwegs'
};

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function normalizeBaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

export function extractDavPath(fullOrPath) {
  const trimmed = String(fullOrPath || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.pathname.endsWith('/') ? parsed.pathname : `${parsed.pathname}/`;
  } catch {
    const p = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return p.endsWith('/') ? p : `${p}/`;
  }
}

/**
 * Fehler beim Abgleich: `message` steht auf der Seite, `detail` nur in den Einstellungen.
 * `setup`: Noch einmal versuchen hilft nicht, die Zugangsdaten müssen geändert werden.
 * `reason`: `message` nennt den Grund für genau diese Aufgabe oder diesen Termin.
 */
export class SyncError extends Error {
  constructor(message, { detail = '', status = 0, setup = false, reason = false } = {}) {
    super(message);
    this.name = 'SyncError';
    this.detail = detail;
    this.status = status;
    this.setup = setup;
    this.reason = reason;
  }
}

const UNREACHABLE = 'Nextcloud ist gerade nicht erreichbar. Deine Änderungen sind gespeichert.';
const UNEXPECTED = 'Der Abgleich hat nicht geklappt. Deine Änderungen sind gespeichert.';

/** Was die Oberfläche zeigt. Unerwartete Fehler (z. B. aus dem Browser) behalten ihren Text nur als Detail. */
export function describeSyncError(err) {
  if (err instanceof SyncError) return { error: err.message, errorDetail: err.detail, errorSetup: err.setup };
  return { error: UNEXPECTED, errorDetail: err?.message || '', errorSetup: false };
}

/** Antwort ohne Erfolg → verständlicher Fehler. Der Text des Servers kommt nie auf die Seite. */
export function httpSyncError(status, path = '') {
  if (status === 401) {
    return new SyncError('Nextcloud nimmt die Anmeldung nicht an.', {
      detail: 'Prüfe Benutzername und App-Passwort (Fehler 401).',
      status,
      setup: true
    });
  }
  if (status === 403) {
    return new SyncError('Der Zugriff auf Nextcloud ist gesperrt.', {
      detail: 'Prüfe im Cloudflare Worker die Adresse der App und deiner Nextcloud (Fehler 403).',
      status,
      setup: true
    });
  }
  if (status === 404) {
    return new SyncError('Nextcloud findet einen Kalender oder eine Liste nicht mehr.', {
      detail: `Verbinde neu, dann werden Kalender und Listen neu gelesen (Fehler 404: ${path}).`,
      status,
      setup: true
    });
  }
  return new SyncError(status >= 500 ? UNREACHABLE : UNEXPECTED, { detail: `Nextcloud meldet Fehler ${status}.`, status });
}

/** Zwischenstationen verändern ETags („W/“ oder „-gzip“); Nextcloud erkennt nur das Original wieder. */
export function normalizeEtag(etag) {
  return String(etag || '')
    .trim()
    .replace(/^W\//, '')
    .replace(/-gzip"$/, '"');
}

/** Ordner einer Adresse: sagt, in welcher Liste oder welchem Kalender etwas auf dem Server wirklich liegt */
export function folderOf(href) {
  return String(href || '').replace(/[^/]*$/, '');
}

const withSlash = (href) => (href.endsWith('/') ? href : `${href}/`);

/**
 * Sends a WebDAV/CalDAV request through the Cloudflare Worker proxy.
 * Uses POST + X-HTTP-Method-Override so Cloudflare Free Tier never drops PROPFIND/REPORT.
 */
export async function davRequest(config, path, { method = 'GET', depth, contentType, body, ifMatch } = {}) {
  const proxyBase = normalizeBaseUrl(config.proxyUrl);
  if (!proxyBase) {
    throw new SyncError('Die Verbindung zu Nextcloud ist nicht fertig eingerichtet.', {
      detail: 'Die Adresse des Cloudflare Workers fehlt.',
      setup: true
    });
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${proxyBase}${cleanPath}`;

  const headers = {
    Authorization: `Basic ${utf8ToBase64(`${config.username}:${config.password}`)}`,
    'X-HTTP-Method-Override': method
  };
  if (depth !== undefined) headers.Depth = String(depth);
  if (contentType) headers['Content-Type'] = contentType;
  if (ifMatch) headers['If-Match'] = ifMatch;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers,
      body: body ?? undefined,
      signal: controller?.signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new SyncError(UNREACHABLE, { detail: 'Keine Antwort nach 15 Sekunden.' });
    }
    throw new SyncError(UNREACHABLE, {
      detail: 'Der Cloudflare Worker antwortet nicht. Bleibt das so, prüfe seine Adresse und ob er diese App zulässt.'
    });
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  if (!res.ok && res.status !== 207) throw httpSyncError(res.status, cleanPath);

  return res;
}

// --- XML Helpers (namespace-agnostic for SabreDAV) ---

function byLocalName(root, localName) {
  const all = root.getElementsByTagName('*');
  const out = [];
  for (let i = 0; i < all.length; i++) {
    if (all[i].localName === localName) out.push(all[i]);
  }
  return out;
}

function firstText(root, localName) {
  const els = byLocalName(root, localName);
  return els.length > 0 ? (els[0].textContent || '').trim() : '';
}

function parseXml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const err = doc.getElementsByTagName('parsererror');
  if (err.length > 0) {
    throw new SyncError(UNEXPECTED, { detail: 'Die Antwort von Nextcloud ist unlesbar.' });
  }
  return doc;
}

// --- CalDAV Discovery ---

export async function discoverCollections(config) {
  const homePath = extractDavPath(config.calendarHomeUrl);
  if (!homePath) {
    throw new SyncError('Die Verbindung zu Nextcloud ist nicht fertig eingerichtet.', { detail: 'Die CalDAV-Adresse fehlt.', setup: true });
  }

  const xmlBody = `<?xml version="1.0" encoding="utf-8" ?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:ic="http://apple.com/ns/ical/">
  <d:prop>
    <d:displayname />
    <d:resourcetype />
    <c:supported-calendar-component-set />
    <ic:calendar-color />
    <cs:getctag />
    <d:current-user-privilege-set />
  </d:prop>
</d:propfind>`;

  const res = await davRequest(config, homePath, {
    method: 'PROPFIND',
    depth: 1,
    contentType: 'application/xml; charset=utf-8',
    body: xmlBody
  });

  const doc = parseXml(await res.text());
  const responses = byLocalName(doc, 'response');
  const calendars = [];
  const taskLists = [];

  for (const resp of responses) {
    const href = firstText(resp, 'href');
    if (!href) continue;

    // Skip the home collection itself and inbox/outbox scheduling collections
    const normalizedHref = href.endsWith('/') ? href : `${href}/`;
    if (decodeURIComponent(normalizedHref) === decodeURIComponent(homePath)) continue;

    const resourceType = byLocalName(resp, 'resourcetype')[0];
    if (!resourceType || byLocalName(resourceType, 'calendar').length === 0) continue;

    const compSet = byLocalName(resp, 'supported-calendar-component-set')[0];
    const comps = compSet
      ? byLocalName(compSet, 'comp').map((el) => (el.getAttribute('name') || '').toUpperCase())
      : [];

    const displayName =
      firstText(resp, 'displayname') ||
      decodeURIComponent(normalizedHref.split('/').filter(Boolean).pop() || 'Unbenannt');
    const color = firstText(resp, 'calendar-color') || '';
    const ctag = firstText(resp, 'getctag') || '';

    // Freigegebene Kalender dürfen manchmal nur gelesen werden
    const privileges = byLocalName(resp, 'privilege').flatMap((el) => Array.from(el.childNodes).filter((n) => n.localName));
    const canWrite = privileges.length === 0 || privileges.some((n) => ['write', 'write-content', 'bind', 'all'].includes(n.localName));

    const item = {
      href: normalizedHref,
      canWrite,
      name: displayName,
      color,
      ctag,
      supportsEvent: comps.includes('VEVENT'),
      supportsTodo: comps.includes('VTODO')
    };

    if (item.supportsEvent) calendars.push(item);
    if (item.supportsTodo) taskLists.push(item);
  }

  return { calendars, taskLists };
}

export function autoMapTaskLists(taskLists) {
  const mapping = {
    inbox: '',
    next: '',
    projects: '',
    waiting: '',
    someday: ''
  };

  const matchers = [
    ['inbox', /\b(inbox|eingang|posteingang)\b/i],
    ['next', /\b(next|nächste|naechste|actions|zu tun|to-?do)\b/i],
    ['projects', /\b(projekt|project)/i],
    ['waiting', /\b(wait|wart)/i],
    ['someday', /\b(someday|maybe|irgendwann|vielleicht|später|spaeter)\b/i]
  ];

  for (const list of taskLists) {
    for (const [key, regex] of matchers) {
      if (!mapping[key] && regex.test(list.name)) {
        mapping[key] = list.href;
        break;
      }
    }
  }

  // Fallback: if inbox or next wasn't matched by name, assign first unmatched task list
  if (!mapping.next && taskLists.length > 0) {
    const used = new Set(Object.values(mapping).filter(Boolean));
    const free = taskLists.find((l) => !used.has(l.href)) || taskLists[0];
    mapping.next = free.href;
  }
  if (!mapping.inbox && taskLists.length > 0) {
    mapping.inbox = mapping.next || taskLists[0].href;
  }

  return mapping;
}

// --- RFC 5545 iCalendar Unfolding, Escaping & Parsing ---

function unfoldIcsLines(raw) {
  const normalized = String(raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const lines = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line.length > 0) {
      lines.push(line);
    }
  }
  return lines;
}

/** In einem Durchgang: nacheinander ersetzt würde aus „C:\\neu“ ein Zeilenumbruch */
function unescapeIcsText(val) {
  return String(val || '').replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

function escapeIcsText(val) {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function parsePropLine(line) {
  // Split at first unquoted colon
  let inQuotes = false;
  let colonIdx = -1;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ':' && !inQuotes) {
      colonIdx = i;
      break;
    }
  }
  if (colonIdx === -1) return null;

  const left = line.slice(0, colonIdx);
  const value = line.slice(colonIdx + 1);
  const parts = left.split(';');
  const name = parts[0].toUpperCase();
  const params = {};
  for (let i = 1; i < parts.length; i++) {
    const eq = parts[i].indexOf('=');
    if (eq !== -1) {
      params[parts[i].slice(0, eq).toUpperCase()] = parts[i]
        .slice(eq + 1)
        .replace(/^"|"$/g, '');
    }
  }
  return { name, params, value };
}

/** Uhrzeit in einer anderen Zeitzone → Zeitpunkt. Unbekannte Zonen (z. B. Outlook-Namen) gelten als Ortszeit. */
function zonedEpoch(y, mo, d, hh, mm, ss, timeZone) {
  try {
    const format = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
    });
    const wanted = Date.UTC(y, mo - 1, d, hh, mm, ss);
    let guess = wanted;
    for (let i = 0; i < 2; i++) {
      const p = Object.fromEntries(format.formatToParts(new Date(guess)).map((x) => [x.type, Number(x.value)]));
      guess += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    }
    return guess;
  } catch {
    return null;
  }
}

function parseIcsDateTime(value, params = {}) {
  if (!value) return null;
  const v = value.trim();

  // Pure date: YYYYMMDD
  if ((params.VALUE || '').toUpperCase() === 'DATE' || /^\d{8}$/.test(v)) {
    const iso = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;
    return { date: iso, time: '', allDay: true };
  }

  // Datetime: YYYYMMDDTHHMMSS(Z)?
  const match = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!match) return null;

  const [, y, mo, d, hh, mm, ss = '00', z] = match;
  const instant =
    z === 'Z' ? Date.UTC(+y, +mo - 1, +d, +hh, +mm, +ss) : params.TZID ? zonedEpoch(+y, +mo, +d, +hh, +mm, +ss, params.TZID) : null;
  if (instant !== null) {
    const dt = new Date(instant);
    return {
      date: toISODate(dt),
      time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
      allDay: false,
      epochMs: dt.getTime()
    };
  }

  // Ohne Zone: Ortszeit
  const dt = new Date(+y, +mo - 1, +d, +hh, +mm, +ss);
  return {
    date: `${y}-${mo}-${d}`,
    time: `${hh}:${mm}`,
    allDay: false,
    epochMs: dt.getTime()
  };
}

function parseDurationMs(dur) {
  if (!dur) return 0;
  const m = dur.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return 0;
  const [, w = 0, d = 0, h = 0, min = 0, s = 0] = m.map((x) => Number(x || 0));
  return (((w * 7 + d) * 24 + h) * 60 + min) * 60 * 1000 + s * 1000;
}

function extractComponents(icsText, componentName) {
  const lines = unfoldIcsLines(icsText);
  const blocks = [];
  let current = null;
  let subDepth = 0;

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === `BEGIN:${componentName}`) {
      current = [];
      subDepth = 0;
      continue;
    }
    if (upper === `END:${componentName}` && current) {
      blocks.push(current);
      current = null;
      continue;
    }
    if (current) {
      if (upper.startsWith('BEGIN:')) {
        subDepth++;
        continue;
      }
      if (upper.startsWith('END:')) {
        subDepth = Math.max(0, subDepth - 1);
        continue;
      }
      if (subDepth === 0) {
        current.push(line);
      }
    }
  }
  return blocks;
}

// --- Fetch Events (Read-Only, Server-Expanded RRULEs) ---

export async function fetchEventsForCalendar(config, calendar, rangeStartIso, rangeEndIso) {
  const startDt = new Date(`${rangeStartIso}T00:00:00`);
  const endDt = new Date(`${rangeEndIso}T23:59:59`);
  const startUtc = toCalDavUtcStamp(startDt);
  const endUtc = toCalDavUtcStamp(endDt);

  const xmlBody = `<?xml version="1.0" encoding="utf-8" ?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag />
    <c:calendar-data>
      <c:expand start="${startUtc}" end="${endUtc}" />
    </c:calendar-data>
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VEVENT">
        <c:time-range start="${startUtc}" end="${endUtc}" />
      </c:comp-filter>
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`;

  const res = await davRequest(config, calendar.href, {
    method: 'REPORT',
    depth: 1,
    contentType: 'application/xml; charset=utf-8',
    body: xmlBody
  });

  const doc = parseXml(await res.text());
  const isBirthdayCal = /contact_birthdays/i.test(calendar.href);
  const events = [];

  for (const resp of byLocalName(doc, 'response')) {
    const href = firstText(resp, 'href');
    const icsData = firstText(resp, 'calendar-data');
    if (!icsData || !href) continue;
    const etag = normalizeEtag(firstText(resp, 'getetag'));

    for (const ev of parseVevents(icsData)) {
      if (ev.date > rangeEndIso || ev.endDate < rangeStartIso) continue;
      const { recurrenceId, ...fields } = ev;
      events.push({
        ...fields,
        // Einzeltermine behalten ihre Id, auch wenn sich die Uhrzeit ändert
        id: ev.isRecurring ? `nc-${calendar.href}-${ev.uid}-${recurrenceId || ev.date + ev.startTime}` : ev.uid,
        href,
        etag,
        deletable: !ev.isRecurring && !isBirthdayCal && calendar.canWrite !== false,
        calendarHref: calendar.href,
        calendarName: calendar.name,
        calendarColor: calendar.color,
        rawIcs: ev.isRecurring ? '' : icsData
      });
    }
  }

  return events;
}

const hhmm = (ms) => {
  const dt = new Date(ms);
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
};

/** Termine einer Datei. `endDate` ist der letzte Tag, auch bei mehrtägigen und über Mitternacht. */
export function parseVevents(icsData) {
  const vevents = extractComponents(icsData, 'VEVENT');
  const out = [];
  for (const lines of vevents) {
    let uid = '';
    let title = '';
    let description = '';
    let location = '';
    let start = null;
    let end = null;
    let durationMs = 0;
    let recurrenceId = '';
    let repeats = false;
    let status = '';

    for (const line of lines) {
      const prop = parsePropLine(line);
      if (!prop) continue;
      if (prop.name === 'UID') uid = prop.value.trim();
      else if (prop.name === 'SUMMARY') title = unescapeIcsText(prop.value);
      else if (prop.name === 'DESCRIPTION') description = unescapeIcsText(prop.value);
      else if (prop.name === 'LOCATION') location = unescapeIcsText(prop.value);
      else if (prop.name === 'DTSTART') start = parseIcsDateTime(prop.value, prop.params);
      else if (prop.name === 'DTEND') end = parseIcsDateTime(prop.value, prop.params);
      else if (prop.name === 'DURATION') durationMs = parseDurationMs(prop.value);
      else if (prop.name === 'RECURRENCE-ID') recurrenceId = prop.value.trim();
      else if (prop.name === 'RRULE' || prop.name === 'RDATE') repeats = true;
      else if (prop.name === 'STATUS') status = prop.value.trim().toUpperCase();
    }

    if (!uid || !start || status === 'CANCELLED') continue;

    let endDate = start.date;
    let endTime = '';
    if (start.allDay) {
      // DTEND ist bei ganztägigen Terminen der Tag DANACH
      const after = end?.date || addDays(start.date, Math.max(1, Math.round(durationMs / 86400000)));
      endDate = after > start.date ? addDays(after, -1) : start.date;
    } else {
      const endMs = end && !end.allDay ? end.epochMs : durationMs > 0 ? start.epochMs + durationMs : null;
      if (endMs !== null && endMs > start.epochMs) {
        endDate = toISODate(new Date(endMs));
        endTime = hhmm(endMs);
      }
    }

    out.push({
      uid,
      recurrenceId,
      isRecurring: Boolean(recurrenceId || repeats || vevents.length > 1),
      title: title || '(Ohne Titel)',
      description,
      location,
      date: start.date,
      endDate,
      startTime: start.allDay ? '' : start.time,
      endTime,
      allDay: start.allDay
    });
  }
  return out;
}

// --- Fetch Tasks (VTODO, Full 2-Way Sync) ---

export function parseVtodoToTask(icsData, { href = '', etag = '', listStatus, listHref = '', listMapping = null } = {}) {
  const vtodos = extractComponents(icsData, 'VTODO');
  if (vtodos.length === 0) return null;
  const lines = vtodos[0];

  let uid = '';
  let title = '';
  let details = '';
  let icsStatus = 'NEEDS-ACTION';
  let startDate = '';
  let dueDate = '';
  let createdAt = '';
  let updatedAt = '';
  let completedAt = '';
  let waitingFor = '';
  let focusDate = '';
  let timeSlot = '';
  let projectId = '';
  let deferCount = 0;
  let whenWhere = '';
  let planB = '';
  let hasRecurrence = false;
  let rrule = '';
  let series = '';
  let savedList = '';
  const rawCategories = [];

  for (const line of lines) {
    const prop = parsePropLine(line);
    if (!prop) continue;
    switch (prop.name) {
      case 'UID':
        uid = prop.value.trim();
        break;
      case 'SUMMARY':
        title = unescapeIcsText(prop.value);
        break;
      case 'DESCRIPTION':
        details = unescapeIcsText(prop.value);
        break;
      case 'STATUS':
        icsStatus = prop.value.trim().toUpperCase();
        break;
      case 'DTSTART': {
        const parsed = parseIcsDateTime(prop.value, prop.params);
        if (parsed) startDate = parsed.date;
        break;
      }
      case 'DUE': {
        const parsed = parseIcsDateTime(prop.value, prop.params);
        if (parsed) dueDate = parsed.date;
        break;
      }
      case 'CREATED': {
        const parsed = parseIcsDateTime(prop.value, prop.params);
        if (parsed) createdAt = parsed.date;
        break;
      }
      case 'LAST-MODIFIED':
      case 'DTSTAMP': {
        const parsed = parseIcsDateTime(prop.value, prop.params);
        if (parsed && (!updatedAt || prop.name === 'LAST-MODIFIED')) {
          updatedAt = parsed.date;
        }
        break;
      }
      case 'COMPLETED': {
        const parsed = parseIcsDateTime(prop.value, prop.params);
        if (parsed) completedAt = parsed.date;
        break;
      }
      case 'CATEGORIES': {
        const items = (prop.value.match(/(?:\\.|[^,\\])+/g) || [])
          .map((c) => unescapeIcsText(c).trim())
          .filter(Boolean);
        rawCategories.push(...items);
        break;
      }
      case 'RRULE':
        hasRecurrence = true;
        rrule = prop.value.trim();
        break;
      case 'X-KLARHEIT-FOCUS-DATE':
        focusDate = prop.value.trim().slice(0, 10);
        break;
      case 'X-KLARHEIT-TIME-SLOT': {
        const slot = prop.value.trim().toLowerCase();
        if (['morning', 'afternoon', 'evening'].includes(slot)) timeSlot = slot;
        break;
      }
      case 'X-KLARHEIT-PROJECT-UID':
        projectId = prop.value.trim();
        break;
      case 'X-KLARHEIT-DEFER-COUNT':
        deferCount = Math.max(0, parseInt(prop.value.trim(), 10) || 0);
        break;
      case 'X-KLARHEIT-WAITING-FOR':
        waitingFor = unescapeIcsText(prop.value).trim();
        break;
      case 'X-KLARHEIT-WHEN-WHERE':
        whenWhere = unescapeIcsText(prop.value).trim();
        break;
      case 'X-KLARHEIT-SERIES-DATE':
        series = prop.value.trim();
        break;
      case 'X-KLARHEIT-LIST':
        savedList = prop.value.trim();
        break;
      case 'X-KLARHEIT-PLAN-B':
        planB = unescapeIcsText(prop.value).trim();
        break;
      default:
        break;
    }
  }

  if (!uid) return null;

  const isCompleted = icsStatus === 'COMPLETED' || icsStatus === 'CANCELLED';
  const isFocus = rawCategories.some((c) => c.toLowerCase() === FOCUS_CATEGORY.toLowerCase());
  const contexts = [];
  const otherCategories = [];

  for (const cat of rawCategories) {
    const lower = cat.toLowerCase();
    if (lower === FOCUS_CATEGORY.toLowerCase() || lower === '@pc') continue;
    const mapped = LEGACY_CONTEXT_MAP[lower];
    if (mapped) {
      if (!contexts.includes(mapped)) contexts.push(mapped);
    } else if (!otherCategories.includes(cat)) {
      otherCategories.push(cat);
    }
  }

  // Hat eine Liste kein eigenes Gegenstück in Nextcloud, steht sie in der Aufgabe selbst.
  // Gilt nur, solange die Aufgabe noch in derselben Nextcloud-Liste liegt.
  const [savedStatus, savedHref] = savedList.split('|');
  const shared = LIST_KEYS.includes(savedStatus) && savedHref === listHref && (!listMapping?.[savedStatus] || listMapping[savedStatus] === listHref);
  const originList = shared ? savedStatus : listStatus;

  const today = toISODate();
  return {
    id: uid,
    uid,
    title: title || '(Ohne Titel)',
    details,
    status: isCompleted ? 'done' : originList,
    originList,
    listHref,
    href,
    etag: normalizeEtag(etag),
    dueDate,
    startDate,
    isFocus: isCompleted ? false : isFocus,
    focusDate: focusDate || (isFocus ? completedAt || updatedAt || today : ''),
    timeSlot,
    contexts,
    otherCategories,
    waitingFor,
    whenWhere,
    planB,
    projectId,
    deferCount,
    hasRecurrence,
    rrule,
    series,
    createdAt: createdAt || today,
    updatedAt: updatedAt || createdAt || today,
    completedAt: isCompleted ? completedAt || updatedAt || today : '',
    rawIcs: icsData
  };
}

export async function fetchTasksForList(config, listHref, listStatus) {
  const xmlBody = `<?xml version="1.0" encoding="utf-8" ?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag />
    <c:calendar-data />
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VTODO" />
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`;

  const res = await davRequest(config, listHref, {
    method: 'REPORT',
    depth: 1,
    contentType: 'application/xml; charset=utf-8',
    body: xmlBody
  });

  const doc = parseXml(await res.text());
  const responses = byLocalName(doc, 'response');
  const tasks = [];

  for (const resp of responses) {
    const href = firstText(resp, 'href');
    const etag = firstText(resp, 'getetag');
    const icsData = firstText(resp, 'calendar-data');
    if (!icsData || !href) continue;

    const task = parseVtodoToTask(icsData, { href, etag, listStatus, listHref, listMapping: config.listMapping });
    if (task) tasks.push(task);
  }

  return tasks;
}

// --- Lossless VTODO Serialization (Preserves VALARM, RRULE, Tasks.org metadata) ---

const MANAGED_VTODO_PROPS = new Set([
  'SUMMARY',
  'DESCRIPTION',
  'STATUS',
  'COMPLETED',
  'PERCENT-COMPLETE',
  'DTSTART',
  'DUE',
  'CATEGORIES',
  'RRULE',
  'LAST-MODIFIED',
  'DTSTAMP',
  'X-KLARHEIT-FOCUS-DATE',
  'X-KLARHEIT-TIME-SLOT',
  'X-KLARHEIT-PROJECT-UID',
  'X-KLARHEIT-DEFER-COUNT',
  'X-KLARHEIT-WAITING-FOR',
  'X-KLARHEIT-WHEN-WHERE',
  'X-KLARHEIT-PLAN-B',
  'X-KLARHEIT-SERIES-DATE',
  'X-KLARHEIT-LIST'
]);

/** Zeilen einer Komponente nach Namen, ohne verschachtelte wie Erinnerungen */
function rawProps(ics, component) {
  const map = {};
  for (const line of extractComponents(ics, component)[0] || []) {
    const prop = parsePropLine(line);
    if (prop && !map[prop.name]) map[prop.name] = { ...prop, line };
  }
  return map;
}

/**
 * Datum einer Aufgabe. Klarheit kennt nur Tage; eine Uhrzeit aus Tasks.org bleibt stehen,
 * auch wenn der Tag sich ändert (daran hängen dort die Erinnerungen).
 */
function dateLine(name, iso, raw) {
  const parsed = raw && parseIcsDateTime(raw.value, raw.params);
  if (parsed?.date === iso) return raw.line;
  if (parsed && !parsed.allDay) {
    const left = raw.line.slice(0, raw.line.length - raw.value.length);
    if (/Z$/.test(raw.value.trim())) return left + toCalDavUtcStamp(new Date(`${iso}T${parsed.time}:00`));
    const own = raw.value.trim();
    const ownDay = `${own.slice(0, 4)}-${own.slice(4, 6)}-${own.slice(6, 8)}`;
    return left + addDays(ownDay, daysBetween(parsed.date, iso)).replace(/-/g, '') + own.slice(8);
  }
  return `${name};VALUE=DATE:${iso.replace(/-/g, '')}`;
}

function buildManagedLines(task, { listHref = '', listMapping = null } = {}) {
  const nowStamp = toCalDavUtcStamp(new Date());
  const raw = task.rawIcs ? rawProps(task.rawIcs, 'VTODO') : {};
  const rawStatus = (raw.STATUS?.value || '').trim().toUpperCase();
  const lines = [
    `DTSTAMP:${nowStamp}`,
    `LAST-MODIFIED:${nowStamp}`,
    `SUMMARY:${escapeIcsText(task.title)}`
  ];

  if (task.details && task.details.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(task.details)}`);
  }

  if (task.status === 'done') {
    const before = raw.COMPLETED && parseIcsDateTime(raw.COMPLETED.value, raw.COMPLETED.params);
    if (['COMPLETED', 'CANCELLED'].includes(rawStatus) && (!before || before.date === task.completedAt)) {
      // War schon erledigt: genauer Zeitpunkt und „abgebrochen“ bleiben, wie sie sind
      for (const name of ['STATUS', 'PERCENT-COMPLETE', 'COMPLETED']) if (raw[name]) lines.push(raw[name].line);
    } else {
      lines.push('STATUS:COMPLETED', 'PERCENT-COMPLETE:100');
      const earlier = task.completedAt && task.completedAt !== toISODate();
      lines.push(`COMPLETED:${earlier ? `${task.completedAt.replace(/-/g, '')}T120000Z` : nowStamp}`);
    }
  } else if (rawStatus === 'IN-PROCESS') {
    for (const name of ['STATUS', 'PERCENT-COMPLETE']) if (raw[name]) lines.push(raw[name].line);
  } else {
    lines.push('STATUS:NEEDS-ACTION', 'PERCENT-COMPLETE:0');
  }

  if (task.startDate) lines.push(dateLine('DTSTART', task.startDate, raw.DTSTART));
  if (task.dueDate) lines.push(dateLine('DUE', task.dueDate, raw.DUE));

  const allCategories = [
    ...(task.isFocus && task.status !== 'done' ? [FOCUS_CATEGORY] : []),
    ...(task.contexts || []),
    ...(task.otherCategories || [])
  ];
  if (allCategories.length > 0) {
    lines.push(`CATEGORIES:${allCategories.map(escapeIcsText).join(',')}`);
  }

  if (task.focusDate && (task.isFocus || task.status === 'done')) {
    lines.push(`X-KLARHEIT-FOCUS-DATE:${task.focusDate}`);
  }
  if (task.timeSlot && ['morning', 'afternoon', 'evening'].includes(task.timeSlot)) {
    lines.push(`X-KLARHEIT-TIME-SLOT:${task.timeSlot}`);
  }
  if (task.projectId && task.projectId.trim()) {
    lines.push(`X-KLARHEIT-PROJECT-UID:${task.projectId.trim()}`);
  }
  if (task.deferCount > 0) {
    lines.push(`X-KLARHEIT-DEFER-COUNT:${task.deferCount}`);
  }
  if (task.waitingFor && task.waitingFor.trim()) {
    lines.push(`X-KLARHEIT-WAITING-FOR:${escapeIcsText(task.waitingFor.trim())}`);
  }
  if (task.whenWhere && task.whenWhere.trim()) {
    lines.push(`X-KLARHEIT-WHEN-WHERE:${escapeIcsText(task.whenWhere.trim())}`);
  }
  if (task.planB && task.planB.trim()) {
    lines.push(`X-KLARHEIT-PLAN-B:${escapeIcsText(task.planB.trim())}`);
  }
  if (task.rrule && task.rrule.trim()) {
    lines.push(`RRULE:${task.rrule.trim()}`);
    if (task.series) lines.push(`X-KLARHEIT-SERIES-DATE:${task.series}`);
  }
  const list = task.originList || task.status;
  if (listHref && LIST_KEYS.includes(list) && statusOfList(listMapping, listHref) !== list) {
    lines.push(`X-KLARHEIT-LIST:${list}|${listHref}`);
  }

  return lines;
}

/** Zeilen über 75 Byte umbrechen (RFC 5545), ohne ein Zeichen zu zerteilen */
function foldLine(line) {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += bytes;
  }
  return [...parts, current].join('\r\n ');
}

const toIcs = (lines) => `${lines.map(foldLine).join('\r\n')}\r\n`;

/**
 * Nur die eigenen Zeilen der ersten Komponente ersetzen; alles andere bleibt
 * (Erinnerungen, Teilnehmer, Angaben von Tasks.org, Ausnahmen einer Serie). null, wenn es nichts zu ersetzen gibt.
 */
function replaceManaged(rawIcs, component, names, managed) {
  const out = [];
  let depth = -1; // -1 = außerhalb der ersten Komponente
  let inserted = false;
  for (const line of unfoldIcsLines(rawIcs)) {
    const upper = line.toUpperCase();
    if (depth === -1) {
      if (!inserted && upper === `BEGIN:${component}`) {
        depth = 0;
        out.push(line, ...managed);
        inserted = true;
        continue;
      }
    } else if (upper.startsWith('BEGIN:')) depth++;
    else if (upper.startsWith('END:')) depth--;
    else if (depth === 0 && names.has(parsePropLine(line)?.name)) continue;
    out.push(line);
  }
  return inserted ? toIcs(out) : null;
}

export function serializeTaskToVtodoIcs(task, place) {
  const uid = task.uid || task.id;
  const managed = buildManagedLines(task, place);
  const replaced = task.rawIcs && replaceManaged(task.rawIcs, 'VTODO', MANAGED_VTODO_PROPS, managed);
  if (replaced) return replaced;

  // Fresh RFC 5545 VTODO
  const createdStamp = toCalDavUtcStamp(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Klarheit//GTD Cockpit PWA//DE',
    'BEGIN:VTODO',
    `UID:${uid}`,
    `CREATED:${createdStamp}`,
    ...managed,
    'END:VTODO',
    'END:VCALENDAR'
  ];
  return toIcs(lines);
}

// --- Einzelne Dateien auf dem Server lesen und schreiben. Wann was passiert, entscheidet sync.js. ---

async function reportObjects(config, folder, body, depth) {
  const res = await davRequest(config, folder, { method: 'REPORT', depth, contentType: 'application/xml; charset=utf-8', body });
  return byLocalName(parseXml(await res.text()), 'response')
    .map((resp) => ({
      href: firstText(resp, 'href'),
      etag: normalizeEtag(firstText(resp, 'getetag')),
      ics: firstText(resp, 'calendar-data')
    }))
    .filter((o) => o.href && o.ics);
}

const xmlText = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Aktueller Stand einer Datei auf dem Server: { href, etag, ics } oder null, wenn es sie nicht mehr gibt. */
export async function fetchObject(config, href) {
  try {
    const found = await reportObjects(
      config,
      folderOf(href),
      `<?xml version="1.0" encoding="utf-8" ?>
<c:calendar-multiget xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop><d:getetag /><c:calendar-data /></d:prop>
  <d:href>${xmlText(href)}</d:href>
</c:calendar-multiget>`,
      1
    );
    return found[0] ? { ...found[0], href } : null;
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

/** Aufgabe anhand ihrer UID suchen, z. B. wenn Tasks.org sie in eine andere Liste verschoben hat. */
export async function findTaskObject(config, uid, listHrefs) {
  for (const listHref of listHrefs) {
    const found = await reportObjects(
      config,
      listHref,
      `<?xml version="1.0" encoding="utf-8" ?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop><d:getetag /><c:calendar-data /></d:prop>
  <c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VTODO">
    <c:prop-filter name="UID"><c:text-match collation="i;octet">${xmlText(uid)}</c:text-match></c:prop-filter>
  </c:comp-filter></c:comp-filter></c:filter>
</c:calendar-query>`,
      1
    );
    const exact = found.find((o) => parseVtodoToTask(o.ics, { listStatus: 'inbox' })?.uid === uid);
    if (exact) return exact;
  }
  return null;
}

/** Schreiben. Mit `etag` nur, wenn sich dort seitdem nichts geändert hat (sonst Fehler 412). */
export async function putObject(config, href, ics, etag = '') {
  const res = await davRequest(config, href, { method: 'PUT', contentType: 'text/calendar; charset=utf-8', body: ics, ifMatch: etag || undefined });
  const fresh = normalizeEtag(res.headers.get('etag'));
  return fresh || (await fetchObject(config, href))?.etag || '';
}

/** Löschen. Ist es schon weg, ist das kein Fehler. Mit `etag` nur, wenn sich dort seitdem nichts geändert hat. */
export async function deleteObject(config, href, etag = '') {
  try {
    await davRequest(config, href, { method: 'DELETE', ifMatch: etag || undefined });
  } catch (err) {
    if (err.status !== 404) throw err;
  }
}

/** Adresse für etwas Neues */
export function newHref(folder, uid) {
  return `${withSlash(folder)}${encodeURIComponent(uid)}.ics`;
}

// --- CalDAV VEVENT Write Operations (Single Events -> Nextcloud Calendar) ---

export function getWritableCalendars(calendars = []) {
  return calendars.filter((c) => c.canWrite !== false && !/contact_birthdays/i.test(c.href || ''));
}

export function getDefaultWritableCalendar(calendars = []) {
  const writable = getWritableCalendars(calendars);
  if (writable.length === 0) return null;
  return (
    writable.find((c) => /^(personal|persönlich|privat)$/i.test((c.name || '').trim())) ||
    writable[0]
  );
}

const MANAGED_VEVENT_PROPS = new Set([
  'SUMMARY',
  'DESCRIPTION',
  'LOCATION',
  'DTSTART',
  'DTEND',
  'DURATION',
  'LAST-MODIFIED',
  'DTSTAMP'
]);

function buildManagedVeventLines(ev) {
  const nowStamp = toCalDavUtcStamp(new Date());
  const lines = [
    `DTSTAMP:${nowStamp}`,
    `LAST-MODIFIED:${nowStamp}`,
    `SUMMARY:${escapeIcsText(ev.title || '(Ohne Titel)')}`
  ];

  // Zeiten unverändert: Originalzeilen behalten, samt Zeitzone
  const before = ev.rawIcs ? parseVevents(ev.rawIcs)[0] : null;
  const endDate = ev.endDate || ev.date;
  if (before && before.date === ev.date && before.endDate === endDate && before.allDay === Boolean(ev.allDay) && before.startTime === (ev.startTime || '') && before.endTime === (ev.endTime || '')) {
    const raw = rawProps(ev.rawIcs, 'VEVENT');
    for (const name of ['DTSTART', 'DTEND', 'DURATION']) if (raw[name]) lines.push(raw[name].line);
  } else if (ev.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${ev.date.replace(/-/g, '')}`);
    lines.push(`DTEND;VALUE=DATE:${addDays(endDate, 1).replace(/-/g, '')}`);
  } else {
    const startDt = new Date(`${ev.date}T${ev.startTime || '09:00'}:00`);
    let endDt = ev.endTime ? new Date(`${endDate}T${ev.endTime}:00`) : null;
    if (!endDt || endDt <= startDt) endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
    lines.push(`DTSTART:${toCalDavUtcStamp(startDt)}`);
    lines.push(`DTEND:${toCalDavUtcStamp(endDt)}`);
  }

  if (ev.location && ev.location.trim()) {
    lines.push(`LOCATION:${escapeIcsText(ev.location.trim())}`);
  }
  if (ev.description && ev.description.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(ev.description.trim())}`);
  }

  return lines;
}

export function serializeEventToVeventIcs(ev) {
  const uid = ev.uid || ev.id;
  const managed = buildManagedVeventLines(ev);

  const replaced = ev.rawIcs && replaceManaged(ev.rawIcs, 'VEVENT', MANAGED_VEVENT_PROPS, managed);
  if (replaced) return replaced;

  const createdStamp = toCalDavUtcStamp(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Klarheit//GTD Cockpit PWA//DE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `CREATED:${createdStamp}`,
    ...managed,
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  return toIcs(lines);
}

// --- Alles holen ---

/**
 * Termine und Aufgaben. Fehlt ein einzelner Kalender oder eine Liste (403/404), kommt der Rest trotzdem;
 * `failed` nennt die Adressen, damit niemand „nicht gelesen“ mit „leer“ verwechselt.
 */
export async function pullAllFromNextcloud(config) {
  const today = toISODate();
  const rangeStart = addDays(today, -1);
  const rangeEnd = addDays(today, 14);
  const failed = [];
  let firstError = null;
  const guarded = (href, promise) =>
    promise.catch((err) => {
      if (err.status !== 403 && err.status !== 404) throw err;
      firstError = firstError || err;
      failed.push({ href, status: err.status });
      return [];
    });

  const calendars = (config.calendars || []).filter((c) => !(config.hiddenCalendars || []).includes(c.href));
  const lists = [...new Set(LIST_KEYS.map((key) => config.listMapping?.[key]).filter(Boolean))];

  const [events, tasks] = await Promise.all([
    Promise.all(calendars.map((cal) => guarded(cal.href, fetchEventsForCalendar(config, cal, rangeStart, rangeEnd)))),
    Promise.all(lists.map((href) => guarded(href, fetchTasksForList(config, href, statusOfList(config.listMapping, href)))))
  ]);
  // Gar nichts lesbar: Zugang gesperrt, nicht ein einzelner Kalender
  if (failed.length > 0 && failed.length === calendars.length + lists.length) throw firstError;

  return { events: events.flat(), tasks: tasks.flat(), failed };
}

// --- Safe RRULE Advancement (Tasks.org-compatible) ---

const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** Wochentag ab Montag gezählt (0–6), weil Wochen hier montags beginnen */
const weekdayOf = (iso) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;

function isoOf(year, monthIndex, day) {
  return toISODate(new Date(year, monthIndex, day));
}

/** Tage eines Monats, auf die eine monatliche Regel fällt. Gibt es den 31. nicht, gilt der Monatsletzte. */
function daysOfMonth(year, monthIndex, { byDays, byMonthDays, bySetPos, anchorDay }) {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  let days = [];
  if (byDays.length > 0) {
    for (const { weekday, ordinal } of byDays) {
      const matching = [];
      for (let d = 1; d <= last; d++) if (weekdayOf(isoOf(year, monthIndex, d)) === weekday) matching.push(d);
      if (!ordinal) days.push(...matching);
      else days.push(matching[ordinal > 0 ? ordinal - 1 : matching.length + ordinal]);
    }
  } else if (byMonthDays.length > 0) {
    days = byMonthDays.map((d) => (d > 0 ? Math.min(d, last) : last + 1 + d));
  } else {
    days = [Math.min(anchorDay, last)];
  }
  days = [...new Set(days.filter((d) => d >= 1))].sort((a, b) => a - b);
  if (bySetPos) days = [days[bySetPos > 0 ? bySetPos - 1 : days.length + bySetPos]].filter(Boolean);
  return days.map((d) => isoOf(year, monthIndex, d));
}

/** Erster Termin der Serie nach `after`. Gerechnet wird immer vom Anker aus, damit sich nichts verschiebt. */
function nextInSeries(anchor, rule, after) {
  const { freq, interval } = rule;
  const [y, m, d] = anchor.split('-').map(Number);
  if (freq === 'DAILY') {
    const steps = Math.max(1, Math.floor(daysBetween(anchor, after) / interval) + 1);
    return addDays(anchor, steps * interval);
  }
  if (freq === 'WEEKLY') {
    const weekStart = addDays(anchor, -weekdayOf(anchor));
    const weekdays = rule.byDays.length > 0 ? rule.byDays.map((b) => b.weekday).sort((a, b) => a - b) : [weekdayOf(anchor)];
    let week = Math.max(0, Math.floor(daysBetween(weekStart, after) / 7 / interval)) * interval;
    for (let guard = 0; guard < 3; guard++, week += interval) {
      const hit = weekdays.map((w) => addDays(weekStart, week * 7 + w)).find((day) => day > after && day > anchor);
      if (hit) return hit;
    }
    return null;
  }
  const step = freq === 'YEARLY' ? interval * 12 : interval;
  for (let months = 0, guard = 0; guard < 1200; guard++, months += step) {
    const hit = daysOfMonth(y, m - 1 + months, { ...rule, anchorDay: d }).find((day) => day > after && day > anchor);
    if (hit) return hit;
  }
  return null;
}

/**
 * Nächster Termin einer Serie beim Abhaken: { startDate, dueDate, rrule, series, nextDate }.
 * null: keine Regel, die wir kennen. { donePermanently: true }: das war der letzte.
 */
export function computeNextRecurrence(task, today = toISODate()) {
  if (!task?.hasRecurrence || !task.rrule) return null;

  const parts = Object.fromEntries(
    task.rrule
      .split(';')
      .map((p) => p.split('='))
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k.trim().toUpperCase(), v.trim().toUpperCase()])
  );
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(parts.FREQ)) return null;

  const numbers = (value) => (value || '').split(',').map(Number).filter(Boolean);
  const rule = {
    freq: parts.FREQ,
    interval: Math.max(1, parseInt(parts.INTERVAL || '1', 10) || 1),
    byDays: (parts.BYDAY || '')
      .split(',')
      .map((tok) => tok.match(/^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/))
      .filter(Boolean)
      .map(([, ordinal, day]) => ({ ordinal: Number(ordinal) || 0, weekday: WEEKDAYS.indexOf(day) })),
    byMonthDays: numbers(parts.BYMONTHDAY),
    bySetPos: numbers(parts.BYSETPOS)[0] || 0
  };

  const count = parts.COUNT ? parseInt(parts.COUNT, 10) : 0;
  if (count === 1) return { donePermanently: true };

  const shown = task.dueDate || task.startDate || today;
  const anchor = seriesAnchor(task, shown);
  // Nach dem Serientag, dem angezeigten Tag und heute; sonst käme beim Abhaken vorab derselbe noch einmal
  const after = [anchor, shown, today].sort().pop();
  const next = nextInSeries(anchor, rule, after);
  if (!next) return null;

  const until = /^\d{8}/.test(parts.UNTIL || '') ? `${parts.UNTIL.slice(0, 4)}-${parts.UNTIL.slice(4, 6)}-${parts.UNTIL.slice(6, 8)}` : '';
  if (until && next > until) return { donePermanently: true };

  // Am 31. begonnen: im Februar am 28., danach wieder am 31.
  const day = Number(anchor.slice(8));
  const plainMonthly = ['MONTHLY', 'YEARLY'].includes(rule.freq) && rule.byDays.length === 0 && rule.byMonthDays.length === 0;
  const series = plainMonthly && Number(next.slice(8)) !== day ? `${anchor}/${next}` : '';

  const lead = task.startDate && task.dueDate ? daysBetween(task.startDate, task.dueDate) : 0;
  return {
    donePermanently: false,
    startDate: task.startDate ? addDays(next, -lead) : task.dueDate ? '' : next,
    dueDate: task.dueDate ? next : '',
    rrule: count > 1 ? task.rrule.replace(/COUNT=\d+/i, `COUNT=${count - 1}`) : task.rrule,
    series,
    nextDate: next
  };
}

// --- Smart Project <-> Next Action Matching ---

const PROJECT_STOPWORDS = new Set([
  'projekt',
  'projekte',
  'bestanden',
  'geschafft',
  'abgegeben',
  'eingereicht',
  'bestätigt',
  'bestaetigt',
  'fertig',
  'klären',
  'klaeren',
  'machen',
  'prüfen',
  'pruefen',
  'starten',
  'kurztest',
  'klausur',
  'vortrag',
  'master',
  'bewerbung',
  'eignung',
  'allgemeine',
  'und',
  'oder',
  'mit',
  'für',
  'fuer',
  'bei',
  'der',
  'die',
  'das',
  'den',
  'dem',
  'ein',
  'eine'
]);

function extractProjectKeywords(title) {
  const tokens = String(title || '')
    .toLowerCase()
    .split(/[^a-zäöüß0-9]+/i)
    .filter((w) => w.length >= 3 && !PROJECT_STOPWORDS.has(w));
  const out = new Set(tokens);
  if (out.has('bachelorarbeit')) out.add('ba');
  return [...out];
}

export function findProjectSteps(project, allTasks, today = toISODate()) {
  const openNonProject = allTasks.filter(
    (t) =>
      t.id !== project.id &&
      t.status !== 'done' &&
      t.status !== 'projects' &&
      t.status !== 'someday'
  );

  const explicit = openNonProject.filter((t) => t.projectId === project.id);
  const explicitIds = new Set(explicit.map((t) => t.id));

  const keywords = extractProjectKeywords(project.title);
  const suggested =
    keywords.length === 0
      ? []
      : openNonProject.filter((t) => {
          if (explicitIds.has(t.id) || t.projectId) return false;
          const hayTokens = new Set(
            `${t.title} ${t.details || ''}`.toLowerCase().split(/[^a-zäöüß0-9]+/i)
          );
          const hayLower = `${t.title} ${t.details || ''}`.toLowerCase();
          return keywords.some((kw) =>
            kw.length <= 3 ? hayTokens.has(kw) : hayLower.includes(kw)
          );
        });

  const combined = [
    ...explicit.map((t) => ({ task: t, explicit: true })),
    ...suggested.map((t) => ({ task: t, explicit: false }))
  ];

  const isDeferredItem = (t) => Boolean(t.startDate && t.startDate > today);
  const activeNext = combined.filter(
    ({ task }) => task.status === 'next' && !isDeferredItem(task)
  );
  const plannedOrWaiting = combined.filter(
    ({ task }) =>
      task.status === 'waiting' || (task.status === 'next' && isDeferredItem(task))
  );

  return {
    all: combined,
    activeNext,
    plannedOrWaiting,
    hasActiveNext: activeNext.length > 0,
    hasAnyStep: combined.length > 0
  };
}
