/*
 * Die eigenen Apps unter derselben Adresse und wie man sie sichert.
 *
 * `file` ergibt genau das, was „Sicherung speichern“ in der App selbst schreibt: Nur die App kann es
 * wieder laden, und sie prüft es dabei selbst. Klarheit lädt nie etwas in eine andere App und ändert dort
 * nichts außer dem Datum der letzten Sicherung (`mark`), damit sie nicht umsonst erinnert.
 */

export class Unreadable extends Error {}

const done = (request) =>
  new Promise((ok, fail) => {
    request.onsuccess = () => ok(request.result);
    request.onerror = () => fail(request.error);
  });

/**
 * Öffnen, ohne je etwas anzulegen: Eine leere Datenbank, die Klarheit aus Versehen anlegt, würde die App
 * später zerstören. Deshalb erst nachsehen, ohne Version öffnen und abbrechen, falls der Browser sie anlegen will.
 */
async function openExisting(name) {
  if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === name)) return null;
  return new Promise((ok, fail) => {
    const request = indexedDB.open(name);
    let created = false;
    request.onupgradeneeded = () => {
      created = true;
      request.transaction?.abort();
    };
    request.onsuccess = () => {
      // Der App nie im Weg stehen, wenn sie ihre Datenbank umbauen will
      request.result.onversionchange = () => request.result.close();
      ok(request.result);
    };
    request.onerror = (e) => {
      e.preventDefault();
      if (created) ok(null);
      else fail(request.error);
    };
  });
}

/**
 * Alle Tabellen in einem Augenblick gelesen, damit sie zusammenpassen. null: hier nie benutzt.
 * Tabellen, die Klarheit noch nicht kennt, kommen mit: Nichts wird still ausgelassen.
 * `light`: nur nachsehen, ob sich etwas geändert hat; von großen Tabellen (Bilder) reichen die Namen.
 */
async function readTables({ db: name, tables, big = [] }, light) {
  const db = await openExisting(name);
  if (!db) return null;
  try {
    const found = [...db.objectStoreNames];
    if (!tables.every((t) => found.includes(t))) throw new Unreadable(`${name}: Tabelle fehlt`);
    const tx = db.transaction(found, 'readonly');
    const rows = await Promise.all(found.map((t) => done(light && big.includes(t) ? tx.objectStore(t).getAllKeys() : tx.objectStore(t).getAll())));
    return Object.fromEntries(found.map((t, i) => [t, rows[i]]));
  } finally {
    db.close();
  }
}

/** Felder einer vorhandenen Zeile ändern, in einem Schritt: Was die App gerade selbst schreibt, bleibt. */
async function patchRow(name, table, key, patch) {
  const db = await openExisting(name);
  if (!db) return;
  try {
    if (!db.objectStoreNames.contains(table)) return;
    const store = db.transaction(table, 'readwrite').objectStore(table);
    const row = await done(store.get(key));
    if (row) await done(store.put({ ...row, ...patch }));
  } finally {
    db.close();
  }
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const without = (row, keys) => Object.fromEntries(Object.entries(row || {}).filter(([k]) => !keys.includes(k)));
/** Einstellungen zählen als Inhalt, nur nicht das Datum, das die Sicherung selbst hineinschreibt. */
const plain = (rows) => rows.map((r) => without(r, ['lastBackupAt']));

/** App mit eigener Datenbank */
const database = (def) => ({
  ...def,
  async read({ light = false, now = new Date() } = {}) {
    const t = await readTables(def, light);
    if (!t || def.isEmpty(t)) return null;
    return { content: def.content(t), ...(light ? {} : { file: def.file(t, now) }) };
  }
});

const kilo = database({
  id: 'kilo',
  name: 'Kilo',
  db: 'kilo-strength-db',
  tables: ['exercises', 'gymProfiles', 'plans', 'planDays', 'workoutSessions', 'setLogs', 'settings'],
  isEmpty: (t) => t.workoutSessions.length + t.setLogs.length + t.plans.length === 0,
  content: ({ settings, ...t }) => [t, plain(settings)],
  file: ({ settings, ...t }, now) => ({ schemaVersion: 1, exportedAt: now.toISOString(), ...t, settings: settings.map((s) => ({ ...s, lastBackupAt: now.toISOString() })) }),
  mark: (now) => patchRow('kilo-strength-db', 'settings', 'default', { lastBackupAt: now.toISOString() })
});

/** Der Gemini-Key bleibt auf dem Handy, wie in Recalls eigener Sicherung. */
const recallSettings = (t) => without(t.settings[0], ['key', 'geminiApiKey', 'geminiModel']);
const recall = database({
  id: 'recall',
  name: 'Recall',
  db: 'engram',
  tables: ['decks', 'cards', 'reviewLogs', 'drafts', 'settings', 'media'],
  big: ['media'],
  isEmpty: (t) => t.decks.length + t.cards.length + t.drafts.length === 0,
  content: ({ media, settings, ...t }) => [t, media.map((m) => (typeof m === 'string' ? m : m.name)), without(recallSettings({ settings }), ['lastBackupAt'])],
  file: ({ media, reviewLogs, settings, ...t }, now) => ({
    format: 'engram-backup',
    version: 2,
    exportedAt: now,
    ...t,
    reviewLogs: reviewLogs.map((log) => without(log, ['id'])),
    media: media.map((m) => ({ name: m.name, type: m.type, data: toBase64(m.bytes) })),
    settings: { dailyMinutes: 15, ...recallSettings({ settings }), lastBackupAt: now }
  }),
  mark: (now) => patchRow('engram', 'settings', 'settings', { lastBackupAt: now })
});

const dagobert = database({
  id: 'dagobert',
  name: 'Dagobert',
  db: 'dagobert',
  tables: ['accounts', 'categories', 'txs', 'recurring', 'wishes', 'settings'],
  isEmpty: (t) => t.accounts.length + t.txs.length + t.wishes.length === 0,
  content: ({ settings, ...t }) => [t, plain(settings)],
  file: ({ settings, ...t }, now) => ({
    format: 'dagobert-backup',
    version: 1,
    exportedAt: now.toISOString(),
    data: { ...t, settings: { ...without(settings[0], ['id']), lastBackupAt: now.getTime() } }
  }),
  mark: (now) => patchRow('dagobert', 'settings', 'main', { lastBackupAt: now.getTime() })
});

const bjj = database({
  id: 'bjj',
  name: 'BJJ',
  db: 'bjj',
  tables: ['trainings', 'focuses', 'answers', 'settings'],
  isEmpty: (t) => t.trainings.length + t.focuses.length + t.answers.length === 0 && !t.settings[0]?.belt,
  content: ({ settings, ...t }) => [t, plain(settings)],
  file: ({ settings, ...t }, now) => ({
    format: 'bjj-backup',
    version: 1,
    exportedAt: now.toISOString(),
    data: { ...t, settings: [{ ...settings[0], id: 'main', lastBackupAt: now.getTime() }] }
  }),
  mark: (now) => patchRow('bjj', 'settings', 'main', { lastBackupAt: now.getTime() })
});

const siebenschlaefer = database({
  id: 'siebenschlaefer',
  name: 'Siebenschläfer',
  db: 'siebenschlaefer',
  tables: ['nights', 'trials', 'settings'],
  isEmpty: (t) => t.nights.length + t.trials.length === 0,
  content: ({ settings, ...t }) => [t, plain(settings)],
  file: ({ settings, ...t }, now) => ({
    format: 'siebenschlaefer-backup',
    version: 1,
    exportedAt: now.toISOString(),
    data: { ...t, settings: [{ ...settings[0], id: 'main', lastBackupAt: now.getTime() }] }
  }),
  mark: (now) => patchRow('siebenschlaefer', 'settings', 'main', { lastBackupAt: now.getTime() })
});

/** Wie „Spielstand kopieren“ im Spiel: ohne die aufgezeichneten Fahrten. */
const looping = {
  id: 'looping',
  name: 'Looping',
  async read() {
    const raw = localStorage.getItem('looping');
    const state = raw ? JSON.parse(raw) : null;
    const best = Object.fromEntries(Object.entries(state?.best || {}).map(([k, b]) => [k, { t: b.t, s: b.s, bike: b.bike }]));
    const ridden = Object.keys(best).length + (state?.maps?.length || 0) > 0 || state?.far > 0 || state?.total?.m > 0;
    if (!ridden) return null;
    // Alles zählt als Inhalt: So kommt auch mit, was das Spiel später einmal dazu speichert
    const file = { ...state, best };
    return { content: file, file };
  }
};

/** Wie „Kopieren“ im Spiel. Vor dem ersten Duell gibt es nichts zu sichern. */
const beckenrand = {
  id: 'beckenrand',
  name: 'Beckenrand',
  async read() {
    const raw = localStorage.getItem('beckenrand');
    const file = raw ? JSON.parse(raw) : null;
    return file?.rounds > 0 ? { content: file, file } : null;
  }
};

/** Wie „Kopieren“ im Spiel. Vor der ersten Aufgabe und der ersten Partie gibt es nichts zu sichern. */
const amzug = {
  id: 'amzug',
  name: 'Am Zug',
  async read() {
    const raw = localStorage.getItem('amzug');
    const file = raw ? JSON.parse(raw) : null;
    return file?.tasks > 0 || file?.games?.length > 0 ? { content: file, file } : null;
  }
};

export const OTHER_APPS = [kilo, recall, dagobert, bjj, looping, beckenrand, amzug, siebenschlaefer];

/**
 * Archiviert: Klarheit sichert sie nicht mehr mit und zeigt sie nicht mehr. Öffnet man eine doch noch einmal,
 * sichert sie sich über sichern.html weiter selbst. Wird eine wieder benutzt, reicht es, sie hier zu streichen.
 */
const ARCHIVED = [recall, bjj, beckenrand, siebenschlaefer];
export const ACTIVE_APPS = OTHER_APPS.filter((app) => !ARCHIVED.includes(app));
/** Was von diesen Apps im gemeinsamen Stand steht (`apps` in STATE_KEY); Archiviertes bleibt dort stehen, zählt hier aber nicht */
export const withoutArchived = (saved) => Object.fromEntries(Object.entries(saved).filter(([id]) => !ARCHIVED.some((app) => app.id === id)));
