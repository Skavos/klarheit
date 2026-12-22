import { toISODate, addDays, toCalDavUtcStamp } from './dates.js';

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
 */
export class SyncError extends Error {
  constructor(message, { detail = '', status = 0, setup = false } = {}) {
    super(message);
    this.name = 'SyncError';
    this.detail = detail;
    this.status = status;
    this.setup = setup;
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

/**
 * Sends a WebDAV/CalDAV request through the Cloudflare Worker proxy.
 * Uses POST + X-HTTP-Method-Override so Cloudflare Free Tier never drops PROPFIND/REPORT.
 */
export async function davRequest(config, path, { method = 'GET', depth, contentType, body } = {}) {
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

    const item = {
      href: normalizedHref,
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
    ['next', /\b(next|nächste|naechste|actions)\b/i],
    ['projects', /\b(projekt|project)/i],
    ['waiting', /\b(wait|wart)/i],
    ['someday', /\b(someday|maybe|irgendwann|vielleicht)\b/i]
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

function unescapeIcsText(val) {
  return String(val || '')
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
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

function parseIcsDateTime(value, params = {}) {
  if (!value) return null;
  const v = value.trim();

  // Pure date: YYYYMMDD
  if (params.VALUE === 'DATE' || /^\d{8}$/.test(v)) {
    const iso = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;
    return { date: iso, time: '', allDay: true };
  }

  // Datetime: YYYYMMDDTHHMMSS(Z)?
  const match = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!match) return null;

  const [, y, mo, d, hh, mm, ss = '00', z] = match;
  if (z === 'Z') {
    const dt = new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mm, +ss));
    return {
      date: toISODate(dt),
      time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
      allDay: false,
      epochMs: dt.getTime()
    };
  }

  // Local / TZID wall-clock time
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
  const responses = byLocalName(doc, 'response');
  const events = [];

  for (const resp of responses) {
    const respHref = firstText(resp, 'href');
    const icsData = firstText(resp, 'calendar-data');
    if (!icsData) continue;

    const vevents = extractComponents(icsData, 'VEVENT');
    const isBirthdayCal = /contact_birthdays/i.test(calendar.href);
    for (const lines of vevents) {
      let uid = '';
      let summary = '';
      let description = '';
      let location = '';
      let dtstart = null;
      let dtend = null;
      let durationMs = 0;
      let recurrenceId = '';
      let hasRrule = false;
      let status = '';

      for (const line of lines) {
        const prop = parsePropLine(line);
        if (!prop) continue;
        if (prop.name === 'UID') uid = prop.value.trim();
        else if (prop.name === 'SUMMARY') summary = unescapeIcsText(prop.value);
        else if (prop.name === 'DESCRIPTION') description = unescapeIcsText(prop.value);
        else if (prop.name === 'LOCATION') location = unescapeIcsText(prop.value);
        else if (prop.name === 'DTSTART') dtstart = parseIcsDateTime(prop.value, prop.params);
        else if (prop.name === 'DTEND') dtend = parseIcsDateTime(prop.value, prop.params);
        else if (prop.name === 'DURATION') durationMs = parseDurationMs(prop.value);
        else if (prop.name === 'RECURRENCE-ID') recurrenceId = prop.value.trim();
        else if (prop.name === 'RRULE') hasRrule = true;
        else if (prop.name === 'STATUS') status = prop.value.trim().toUpperCase();
      }

      if (!dtstart || status === 'CANCELLED') continue;
      const isRecurring = Boolean(recurrenceId || hasRrule || vevents.length > 1);
      const deletable = !isRecurring && !isBirthdayCal && Boolean(respHref);

      if (dtstart.allDay) {
        // Expand multi-day all-day events cleanly across the visible window
        const exclusiveEnd = dtend?.date || addDays(dtstart.date, 1);
        let cur = dtstart.date;
        let guard = 0;
        while (cur < exclusiveEnd && guard < 31) {
          if (cur >= rangeStartIso && cur <= rangeEndIso) {
            events.push({
              id: `nc-${calendar.href}-${uid}-${recurrenceId || cur}`,
              uid,
              href: respHref,
              isRecurring,
              deletable,
              title: summary || '(Ohne Titel)',
              description,
              date: cur,
              startTime: '',
              endTime: '',
              allDay: true,
              location,
              calendarHref: calendar.href,
              calendarName: calendar.name,
              calendarColor: calendar.color,
              rawIcs: !isRecurring ? icsData : ''
            });
          }
          cur = addDays(cur, 1);
          guard++;
        }
      } else {
        let endTime = dtend?.time || '';
        if (!endTime && dtstart.epochMs && durationMs > 0) {
          const endObj = new Date(dtstart.epochMs + durationMs);
          endTime = `${String(endObj.getHours()).padStart(2, '0')}:${String(endObj.getMinutes()).padStart(2, '0')}`;
        }
        if (dtstart.date >= rangeStartIso && dtstart.date <= rangeEndIso) {
          events.push({
            id: `nc-${calendar.href}-${uid}-${recurrenceId || dtstart.date + dtstart.time}`,
            uid,
            href: respHref,
            isRecurring,
            deletable,
            title: summary || '(Ohne Titel)',
            description,
            date: dtstart.date,
            startTime: dtstart.time,
            endTime,
            allDay: false,
            location,
            calendarHref: calendar.href,
            calendarName: calendar.name,
            calendarColor: calendar.color,
            rawIcs: !isRecurring ? icsData : ''
          });
        }
      }
    }
  }

  return events;
}

// --- Fetch Tasks (VTODO, Full 2-Way Sync) ---

export function parseVtodoToTask(icsData, { href, etag, listStatus, listHref }) {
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
        const items = prop.value
          .split(',')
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

  const today = toISODate();
  return {
    id: uid,
    uid,
    title: title || '(Ohne Titel)',
    details,
    status: isCompleted ? 'done' : listStatus,
    originList: listStatus,
    listHref,
    href,
    etag: etag || '',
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

    const task = parseVtodoToTask(icsData, { href, etag, listStatus, listHref });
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
  'X-KLARHEIT-PLAN-B'
]);

function buildManagedLines(task) {
  const nowStamp = toCalDavUtcStamp(new Date());
  const lines = [
    `DTSTAMP:${nowStamp}`,
    `LAST-MODIFIED:${nowStamp}`,
    `SUMMARY:${escapeIcsText(task.title)}`
  ];

  if (task.details && task.details.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(task.details)}`);
  }

  if (task.status === 'done') {
    lines.push('STATUS:COMPLETED');
    lines.push('PERCENT-COMPLETE:100');
    const completedStamp = task.completedAt
      ? `${task.completedAt.replace(/-/g, '')}T120000Z`
      : nowStamp;
    lines.push(`COMPLETED:${completedStamp}`);
  } else {
    lines.push('STATUS:NEEDS-ACTION');
    lines.push('PERCENT-COMPLETE:0');
  }

  if (task.startDate) {
    lines.push(`DTSTART;VALUE=DATE:${task.startDate.replace(/-/g, '')}`);
  }
  if (task.dueDate) {
    lines.push(`DUE;VALUE=DATE:${task.dueDate.replace(/-/g, '')}`);
  }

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
  }

  return lines;
}

export function serializeTaskToVtodoIcs(task) {
  const uid = task.uid || task.id;
  const managed = buildManagedLines(task);

  if (task.rawIcs) {
    const rawLines = unfoldIcsLines(task.rawIcs);
    const out = [];
    let inVtodo = false;
    let subDepth = 0;
    let inserted = false;

    for (const line of rawLines) {
      const upper = line.toUpperCase();
      if (upper === 'BEGIN:VTODO') {
        inVtodo = true;
        subDepth = 0;
        out.push(line);
        continue;
      }
      if (upper === 'END:VTODO' && inVtodo) {
        if (!inserted) {
          out.push(...managed);
          inserted = true;
        }
        inVtodo = false;
        out.push(line);
        continue;
      }

      if (inVtodo) {
        if (upper.startsWith('BEGIN:')) {
          // Insert managed props before nested VALARM blocks
          if (!inserted) {
            out.push(...managed);
            inserted = true;
          }
          subDepth++;
          out.push(line);
          continue;
        }
        if (upper.startsWith('END:')) {
          subDepth = Math.max(0, subDepth - 1);
          out.push(line);
          continue;
        }
        if (subDepth === 0) {
          const prop = parsePropLine(line);
          if (prop && MANAGED_VTODO_PROPS.has(prop.name)) {
            continue; // Replaced by updated managed lines
          }
        }
      }

      out.push(line);
    }

    if (inserted) {
      return `${out.join('\r\n')}\r\n`;
    }
  }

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
  return `${lines.join('\r\n')}\r\n`;
}

// --- CalDAV Write Operations ---

export async function putTaskToNextcloud(config, task, targetListHref) {
  const uid = task.uid || task.id;
  const listBase = targetListHref.endsWith('/') ? targetListHref : `${targetListHref}/`;
  const targetHref =
    task.href && task.listHref === listBase ? task.href : `${listBase}${encodeURIComponent(uid)}.ics`;

  const icsBody = serializeTaskToVtodoIcs(task);
  const res = await davRequest(config, targetHref, {
    method: 'PUT',
    contentType: 'text/calendar; charset=utf-8',
    body: icsBody
  });

  const etag = res.headers.get('etag') || '';
  return { href: targetHref, listHref: listBase, etag, rawIcs: icsBody };
}

export async function deleteTaskFromNextcloud(config, href) {
  if (!href) return;
  try {
    await davRequest(config, href, { method: 'DELETE' });
  } catch (err) {
    // Already deleted on another device -> ignore 404
    if (err.status === 404) return;
    throw err;
  }
}

export async function moveTaskInNextcloud(config, task, oldHref, targetListHref) {
  // Safe move: PUT to new list FIRST, only DELETE old href after PUT succeeds
  const freshTask = { ...task, href: '' };
  const result = await putTaskToNextcloud(config, freshTask, targetListHref);
  if (oldHref && oldHref !== result.href) {
    await deleteTaskFromNextcloud(config, oldHref);
  }
  return result;
}

// --- CalDAV VEVENT Write Operations (Single Events -> Nextcloud Calendar) ---

export function getWritableCalendars(calendars = []) {
  return calendars.filter((c) => !/contact_birthdays/i.test(c.href || ''));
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

  if (ev.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${ev.date.replace(/-/g, '')}`);
    lines.push(`DTEND;VALUE=DATE:${addDays(ev.date, 1).replace(/-/g, '')}`);
  } else {
    const startTime = ev.startTime || '09:00';
    const [y, m, d] = ev.date.split('-').map(Number);
    const [sh, sm] = startTime.split(':').map(Number);
    const startDt = new Date(y, m - 1, d, sh || 0, sm || 0, 0);

    let endDt;
    if (ev.endTime && ev.endTime.includes(':')) {
      const [eh, em] = ev.endTime.split(':').map(Number);
      endDt = new Date(y, m - 1, d, eh || 0, em || 0, 0);
      if (endDt <= startDt) endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
    } else {
      endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
    }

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

  if (ev.rawIcs) {
    const rawLines = unfoldIcsLines(ev.rawIcs);
    const out = [];
    let inVevent = false;
    let subDepth = 0;
    let inserted = false;

    for (const line of rawLines) {
      const upper = line.toUpperCase();
      if (upper === 'BEGIN:VEVENT') {
        inVevent = true;
        subDepth = 0;
        out.push(line);
        continue;
      }
      if (upper === 'END:VEVENT' && inVevent) {
        if (!inserted) {
          out.push(...managed);
          inserted = true;
        }
        inVevent = false;
        out.push(line);
        continue;
      }
      if (inVevent) {
        if (upper.startsWith('BEGIN:')) {
          if (!inserted) {
            out.push(...managed);
            inserted = true;
          }
          subDepth++;
          out.push(line);
          continue;
        }
        if (upper.startsWith('END:')) {
          subDepth = Math.max(0, subDepth - 1);
          out.push(line);
          continue;
        }
        if (subDepth === 0) {
          const prop = parsePropLine(line);
          if (prop && MANAGED_VEVENT_PROPS.has(prop.name)) continue;
        }
      }
      out.push(line);
    }

    if (inserted) return `${out.join('\r\n')}\r\n`;
  }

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
  return `${lines.join('\r\n')}\r\n`;
}

export async function putEventToNextcloud(config, ev, calendarHref) {
  const uid = ev.uid || ev.id;
  const calBase = calendarHref.endsWith('/') ? calendarHref : `${calendarHref}/`;
  const targetHref = ev.href || `${calBase}${encodeURIComponent(uid)}.ics`;
  const icsBody = serializeEventToVeventIcs(ev);

  await davRequest(config, targetHref, {
    method: 'PUT',
    contentType: 'text/calendar; charset=utf-8',
    body: icsBody
  });

  return { href: targetHref, calendarHref: calBase, rawIcs: icsBody };
}

export async function deleteEventFromNextcloud(config, href) {
  if (!href) return;
  try {
    await davRequest(config, href, { method: 'DELETE' });
  } catch (err) {
    if (err.status === 404) return;
    throw err;
  }
}

// --- Full Sync Pull ---

export async function pullAllFromNextcloud(config) {
  const today = toISODate();
  const rangeStart = addDays(today, -1);
  const rangeEnd = addDays(today, 14);

  const visibleCalendars = (config.calendars || []).filter(
    (c) => !(config.hiddenCalendars || []).includes(c.href)
  );

  // Pull events in parallel
  const eventPromises = visibleCalendars.map((cal) =>
    fetchEventsForCalendar(config, cal, rangeStart, rangeEnd)
  );

  // Pull tasks from mapped lists (deduplicated by href)
  const listMapping = config.listMapping || {};
  const seenHrefs = new Set();
  const taskListEntries = [];

  for (const statusKey of ['inbox', 'next', 'projects', 'waiting', 'someday']) {
    const href = listMapping[statusKey];
    if (href && !seenHrefs.has(href)) {
      seenHrefs.add(href);
      taskListEntries.push([statusKey, href]);
    }
  }

  const taskPromises = taskListEntries.map(([statusKey, href]) =>
    fetchTasksForList(config, href, statusKey)
  );

  const [eventArrays, taskArrays] = await Promise.all([
    Promise.all(eventPromises),
    Promise.all(taskPromises)
  ]);

  const events = eventArrays.flat();
  const tasks = taskArrays.flat();

  return { events, tasks };
}

// --- Safe RRULE Advancement (Tasks.org-compatible) ---

const BYDAY_INDEX = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function addMonthsClamped(isoDate, months) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetMonthIdx = m - 1 + months;
  const targetYear = y + Math.floor(targetMonthIdx / 12);
  const normMonth = ((targetMonthIdx % 12) + 12) % 12;
  const maxDay = new Date(targetYear, normMonth + 1, 0).getDate();
  return toISODate(new Date(targetYear, normMonth, Math.min(d, maxDay)));
}

function stepRruleOnce(isoDate, freq, interval, byDays) {
  if (freq === 'DAILY') return addDays(isoDate, interval);
  if (freq === 'MONTHLY') return addMonthsClamped(isoDate, interval);
  if (freq === 'YEARLY') return addMonthsClamped(isoDate, interval * 12);
  if (freq === 'WEEKLY') {
    if (byDays.length > 0) {
      const [y, m, d] = isoDate.split('-').map(Number);
      const curDow = new Date(y, m - 1, d).getDay();
      const sorted = [...byDays].sort((a, b) => a - b);
      const nextInWeek = sorted.find((dow) => dow > curDow);
      if (nextInWeek !== undefined) {
        return addDays(isoDate, nextInWeek - curDow);
      }
      // Jump to first matching weekday in +interval weeks
      const daysToWeekStart = 7 * interval - curDow;
      return addDays(isoDate, daysToWeekStart + sorted[0]);
    }
    return addDays(isoDate, 7 * interval);
  }
  return null;
}

/**
 * Computes the next startDate/dueDate for a recurring VTODO without destroying RRULE.
 * Returns null if no supported RRULE exists, or { donePermanently: true } if past UNTIL.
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

  const freq = parts.FREQ;
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;

  const interval = Math.max(1, parseInt(parts.INTERVAL || '1', 10) || 1);
  const byDays = (parts.BYDAY || '')
    .split(',')
    .map((tok) => tok.replace(/^[+-]?\d+/, ''))
    .map((tok) => BYDAY_INDEX[tok])
    .filter((idx) => idx !== undefined);

  let untilIso = '';
  if (parts.UNTIL && /^\d{8}/.test(parts.UNTIL)) {
    untilIso = `${parts.UNTIL.slice(0, 4)}-${parts.UNTIL.slice(4, 6)}-${parts.UNTIL.slice(6, 8)}`;
  }

  const anchor = task.dueDate || task.startDate || today;
  let nextAnchor = stepRruleOnce(anchor, freq, interval, byDays);
  let guard = 0;
  while (nextAnchor && nextAnchor <= today && guard < 400) {
    nextAnchor = stepRruleOnce(nextAnchor, freq, interval, byDays);
    guard++;
  }
  if (!nextAnchor) return null;

  if (untilIso && nextAnchor > untilIso) {
    return { donePermanently: true };
  }

  let nextStartDate = task.startDate;
  let nextDueDate = task.dueDate;

  if (task.startDate && task.dueDate) {
    const [sy, sm, sd] = task.startDate.split('-').map(Number);
    const [dy, dm, dd] = task.dueDate.split('-').map(Number);
    const deltaDays = Math.round(
      (Date.UTC(dy, dm - 1, dd) - Date.UTC(sy, sm - 1, sd)) / 86400000
    );
    nextDueDate = nextAnchor;
    nextStartDate = addDays(nextAnchor, -deltaDays);
  } else if (task.dueDate) {
    nextDueDate = nextAnchor;
  } else {
    nextStartDate = nextAnchor;
  }

  return {
    donePermanently: false,
    startDate: nextStartDate,
    dueDate: nextDueDate,
    nextDate: nextAnchor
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
