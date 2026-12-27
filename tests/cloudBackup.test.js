import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloud, phone, seed, change, dump } from './helpers/files.js';
import { ACTIVE_APPS, OTHER_APPS, withoutArchived } from '../src/utils/apps.js';
import { backupOf } from '../src/utils/backup.js';
import { pack, packAside } from '../src/utils/pack.js';
import { createCloudBackup, backupTrouble, fileName, folderPath, loadState, nextName, outdated, STATE_KEY } from '../src/utils/cloudBackup.js';

console.warn = () => {};

const DAY = 86_400_000;
const kilo = (sets = 1) =>
  seed('kilo-strength-db', {
    exercises: ['id', [{ id: 'e', name: 'Kniebeuge' }]], gymProfiles: ['id', []], plans: ['id', [{ id: 'p', name: 'Plan' }]], planDays: ['id', []],
    workoutSessions: ['id', [{ id: 's', completedAt: '2026-12-22T17:00:00Z' }]],
    setLogs: ['id', Array.from({ length: sets }, (_, i) => ({ id: `l${i}`, sessionId: 's', weightKg: 60 + i }))],
    settings: ['id', [{ id: 'default', weeklyGymTarget: 3, lastBackupAt: '2026-11-01T00:00:00Z' }]]
  });
const recall = (extra = {}) =>
  seed('engram', {
    decks: ['id', [{ id: 'd', name: 'Statistik' }]], cards: ['id', [{ id: 'c', deckId: 'd', front: 'Größe von $\\mu$?', createdAt: new Date(0) }]],
    reviewLogs: ['id', [{ id: 7, cardId: 'c', review: new Date(1) }]], drafts: ['id', []],
    settings: ['key', [{ key: 'settings', dailyMinutes: 20, geminiApiKey: 'GEHEIMER-KEY', geminiModel: 'x', studyCue: 'Bahn' }]],
    media: ['name', [{ name: 'b.png', type: 'image/png', bytes: new Uint8Array([1, 2, 3]) }]], ...extra
  });
const dagobert = () => seed('dagobert', { accounts: ['id', [{ id: 'k' }]], categories: ['id', []], txs: ['id', [{ id: 't', cents: 5 }]], recurring: ['id', []], wishes: ['id', []], settings: ['id', [{ id: 'main', weeklyLimitCents: 100 }]] });
const bjj = () => seed('bjj', { trainings: ['id', [{ id: 't', day: '2026-12-22', stuck: ['side-u'] }]], focuses: ['id', []], answers: ['id', []], settings: ['id', [{ id: 'main', backupQuietUntil: 5 }]] });
const looping = () => localStorage.setItem('looping', JSON.stringify({ v: 1, best: { 3: { t: 12.3, s: 2, bike: 'flitzer', run: '1,2,3;4,5,6' } }, maps: [], design: {} }));

/** Klarheit auf dem Handy: eigene Uhr, gleiche Teile wie in der App */
async function setUp({ apps = OTHER_APPS, device = 'handy', w } = {}) {
  w ??= await cloud();
  let now = new Date(2026, 11, 23, 14, 20).getTime();
  const backup = createCloudBackup({ apps, getConfig: () => w.config, device, clock: () => new Date(now) });
  return { w, backup, later: (ms) => (now += ms), state: () => loadState(), now: () => now };
}
const uploads = (w) => w.log.filter((l) => l.startsWith('PUT'));
const add = (id) => change('kilo-strength-db', 'setLogs', (s) => s.put({ id, sessionId: 's', weightKg: 99 }));

test('Jede App wird im eigenen Format gesichert, ohne Geheimnisse', async () => {
  phone();
  await Promise.all([kilo(), recall(), dagobert(), bjj()]);
  looping();
  const { w, backup, state, now } = await setUp();
  assert.equal(await backup.run(), true);
  assert.deepEqual(await w.names(), ['bjj', 'dagobert', 'kilo', 'looping', 'recall'].map((id) => `${id}-2026-12-23-1420-handy.json`));
  const iso = new Date(now()).toISOString();
  const k = await w.latest('kilo');
  assert.deepEqual([k.schemaVersion, k.setLogs, k.settings], [1, [{ id: 'l0', sessionId: 's', weightKg: 60 }], [{ id: 'default', weeklyGymTarget: 3, lastBackupAt: iso }]]);
  const r = await w.latest('recall');
  assert.deepEqual([r.format, r.version, r.media, r.reviewLogs, r.settings], ['engram-backup', 2, [{ name: 'b.png', type: 'image/png', data: 'AQID' }], [{ cardId: 'c', review: new Date(1).toISOString() }], { dailyMinutes: 20, studyCue: 'Bahn', lastBackupAt: iso }]);
  assert.equal(r.cards[0].front, 'Größe von $\\mu$?');
  const d = await w.latest('dagobert');
  assert.deepEqual([d.format, d.version, d.data.txs, d.data.settings], ['dagobert-backup', 1, [{ id: 't', cents: 5 }], { weeklyLimitCents: 100, lastBackupAt: now() }]);
  const b = await w.latest('bjj');
  assert.deepEqual([b.format, b.version, b.data.settings], ['bjj-backup', 1, [{ id: 'main', backupQuietUntil: 5, lastBackupAt: now() }]]);
  assert.deepEqual((await w.latest('looping')).best, { 3: { t: 12.3, s: 2, bike: 'flitzer' } });
  for (const n of await w.names()) assert.doesNotMatch(await w.read(n), /geheim/i);
  assert.equal(state().problem, '');
  assert.equal(state().apps.kilo.at, now());
  assert.doesNotMatch(localStorage.getItem(STATE_KEY), /geheim|test/i);
});

test('Klarheits eigene Sicherung ohne Passwort', () => {
  const data = { tasks: [], settings: { theme: 'dark', nextcloud: { username: 'ich', password: 'geheim' } } };
  assert.deepEqual(backupOf(data, '2026-12-23').settings, { theme: 'dark', lastBackupAt: '2026-12-23', nextcloud: { username: 'ich', password: '' } });
  assert.equal(data.settings.nextcloud.password, 'geheim');
});

test('In den anderen Apps ändert sich nur das Datum der Sicherung, und nie entsteht eine Datenbank', async () => {
  phone();
  await kilo();
  const before = await dump('kilo-strength-db');
  const { backup, now } = await setUp();
  await backup.run();
  const after = await dump('kilo-strength-db');
  assert.equal(after.settings[0].lastBackupAt, new Date(now()).toISOString());
  after.settings[0].lastBackupAt = before.settings[0].lastBackupAt;
  assert.deepEqual(after, before);
  assert.deepEqual((await indexedDB.databases()).map((d) => d.name), ['kilo-strength-db']);
});

test('Auch ein Browser ohne Datenbank-Liste legt keine an', async () => {
  phone();
  indexedDB.databases = undefined;
  const { w, backup } = await setUp();
  assert.equal(await backup.run(), true);
  assert.deepEqual(await w.names(), []);
  delete indexedDB.databases;
  assert.deepEqual(await indexedDB.databases(), []);
});

test('Zweimal in derselben Minute: neue Datei, nie die alte überschrieben', async () => {
  phone();
  await kilo();
  const { w, backup } = await setUp();
  await backup.run();
  await add('neu');
  await backup.run();
  assert.equal(new Set(uploads(w)).size, 2);
  assert.equal((await w.latest('kilo')).setLogs.length, 2);
});

test('Ohne Änderung wird nichts hochgeladen, mit Änderung sofort', async () => {
  phone();
  await kilo();
  const { w, backup, later } = await setUp();
  await backup.run();
  w.log.length = 0;
  later(3 * 60_000);
  await backup.run();
  assert.deepEqual(w.log, ['PROPFIND']);
  await add('neu');
  later(3 * 60_000);
  await backup.run();
  assert.equal(uploads(w).length, 1);
  assert.equal((await w.latest('kilo')).setLogs.length, 2);
});

test('Ohne Änderung gilt sie trotzdem weiter als gesichert, damit die App nicht erinnert', async () => {
  phone();
  await kilo();
  const { w, backup, later, now, state } = await setUp();
  await backup.run();
  later(9 * DAY);
  await backup.run();
  assert.equal(uploads(w).length, 1);
  assert.equal((await dump('kilo-strength-db')).settings[0].lastBackupAt, new Date(now()).toISOString());
  assert.equal(state().apps.kilo.at, now());
});

test('Wird die Datei in Nextcloud gelöscht, kommt sie wieder', async () => {
  phone();
  await kilo();
  const { w, backup } = await setUp();
  await backup.run();
  for (const n of await w.names()) await fetch(`${w.config.proxyUrl}${folderPath(w.config)}${n}`, { headers: { 'X-HTTP-Method-Override': 'DELETE', Authorization: `Basic ${btoa('test:geheim')}`, Origin: 'http://localhost:5173' }, method: 'POST' });
  assert.deepEqual(await w.names(), []);
  await backup.run();
  assert.equal((await w.names()).length, 1);
});

test('Offline weitergemacht: Das Handy behält alles, danach liegt der neueste Stand oben', async () => {
  phone();
  await kilo();
  const { w, backup, later, state } = await setUp();
  await backup.run();
  w.rules.push({ drop: true, times: Infinity });
  for (let i = 0; i < 5; i++) {
    await add(`offline-${i}`);
    later(10 * 60_000);
    assert.equal(await backup.run(), false);
  }
  assert.equal(state().problem, 'offline');
  assert.equal((await dump('kilo-strength-db')).setLogs.length, 6);
  w.rules.length = 0;
  later(60_000);
  assert.equal(await backup.run(), true);
  assert.equal((await dump('kilo-strength-db')).setLogs.length, 6);
  assert.equal((await w.latest('kilo')).setLogs.length, 6);
  assert.equal(state().problem, '');
});

test('Verbindung reißt beim Hochladen oder Zurücklesen: gilt nicht als gesichert, kommt noch einmal', async () => {
  for (const rule of [{ method: 'PUT', drop: true }, { method: 'PUT', dropAfter: true }, { method: 'GET', drop: true }, { method: 'PUT', status: 503 }]) {
    phone();
    await kilo();
    const { w, backup, later, state } = await setUp();
    w.rules.push(rule);
    assert.equal(await backup.run(), false);
    assert.equal(state().apps.kilo, undefined);
    assert.equal((await dump('kilo-strength-db')).settings[0].lastBackupAt, '2026-11-01T00:00:00Z');
    await add('dazwischen');
    later(60_000);
    assert.equal(await backup.run(), true);
    assert.equal((await w.latest('kilo')).setLogs.length, 2);
  }
});

test('Kommt die Datei beschädigt an, wird sie entfernt, und die alte bleibt', async () => {
  phone();
  await kilo();
  const { w, backup, later, state } = await setUp();
  await backup.run();
  await add('neu');
  later(DAY);
  w.rules.push({ method: 'GET', change: (t) => t.slice(0, -5) });
  assert.equal(await backup.run(), false);
  assert.equal(state().problem, 'damaged');
  assert.deepEqual(await w.names(), ['kilo-2026-12-23-1420-handy.json']);
  later(60_000);
  assert.equal(await backup.run(), true);
  assert.equal((await w.latest('kilo')).setLogs.length, 2);
});

test('Was während des Hochladens dazukommt, ist beim nächsten Mal dabei', async () => {
  phone();
  await kilo();
  const { w, backup, later } = await setUp();
  w.rules.push({ method: 'PUT', before: () => add('mittendrin') });
  await backup.run();
  assert.equal((await dump('kilo-strength-db')).setLogs.length, 2);
  later(60_000);
  await backup.run();
  assert.equal((await w.latest('kilo')).setLogs.length, 2);
});

test('Leere App wird nie gesichert, und nach einem Datenverlust bleibt die volle Datei', async () => {
  phone();
  await kilo(200);
  const { w, backup, later } = await setUp();
  await backup.run();
  // Browserdaten gelöscht, App neu begonnen
  phone();
  await seed('kilo-strength-db', { exercises: ['id', [{ id: 'e' }]], gymProfiles: ['id', []], plans: ['id', []], planDays: ['id', []], workoutSessions: ['id', []], setLogs: ['id', []], settings: ['id', [{ id: 'default' }]] });
  later(60_000);
  await backup.run();
  assert.equal((await w.names()).length, 1);
  await change('kilo-strength-db', 'workoutSessions', (s) => s.put({ id: 'neu' }));
  for (let i = 0; i < 6; i++) {
    await add(`x${i}`);
    later(60_000);
    await backup.run();
  }
  const sizes = await Promise.all((await w.names()).map(async (n) => JSON.parse(await w.read(n)).setLogs.length));
  assert.deepEqual(sizes, [200, 6]);
});

test('Fehlt der Ordner, sagt Klarheit, was zu tun ist, und macht danach von selbst weiter', async (t) => {
  phone();
  await kilo();
  const { w, backup, state } = await setUp();
  if (w.live) return t.skip('nur im Nachbau');
  w.own.folder = false;
  assert.equal(await backup.run(), false);
  assert.deepEqual(w.log, ['PROPFIND']);
  assert.equal(state().problem, 'folder');
  assert.match(backupTrouble(state()), /Ordner „App-Sicherungen“/);
  w.own.folder = true;
  await backup.run();
  assert.equal(state().problem, '');
  assert.equal((await w.names()).length, 1);
});

test('Gründe: nur melden, was du lösen kannst, alles andere erst nach einer Woche', async () => {
  for (const [status, problem, atOnce] of [[401, 'login', false], [403, 'forbidden', true], [507, 'full', true], [500, 'server', false]]) {
    phone();
    await kilo();
    const { w, backup, state, now } = await setUp();
    w.rules.push({ status, method: status === 507 ? 'PUT' : 'PROPFIND' });
    await backup.run();
    assert.equal(state().problem, problem);
    assert.equal(Boolean(backupTrouble(state(), now())), atOnce, problem);
    assert.ok(backupTrouble(state(), now() + 8 * DAY), problem);
  }
  assert.equal(backupTrouble({ on: false, problem: 'folder', apps: {} }), '');
  assert.equal(backupTrouble({ on: true, problem: '', okAt: 1, apps: {} }), '');
  assert.match(backupTrouble({ on: true, problem: '', apps: { kilo: { problem: 'unreadable', at: 1 } } }), /über einer Woche/);
});

test('Eine App, die sich nicht lesen lässt, hält die anderen nicht auf', async () => {
  phone();
  await seed('kilo-strength-db', { exercises: ['id', []] });
  await dagobert();
  localStorage.setItem('looping', '{kaputt');
  const { w, backup, state } = await setUp();
  assert.equal(await backup.run(), true);
  assert.deepEqual((await w.names()).map((n) => n.split('-')[0]), ['dagobert']);
  assert.deepEqual([state().apps.kilo.problem, state().apps.looping.problem, state().apps.dagobert.problem], ['unreadable', 'unreadable', '']);
});

test('Eine neue Tabelle, die Klarheit noch nicht kennt, kommt mit in die Datei', async () => {
  phone();
  await recall({ notizen: ['id', [{ id: 'n', text: 'neu' }]] });
  const { w, backup } = await setUp();
  await backup.run();
  assert.deepEqual((await w.latest('recall')).notizen, [{ id: 'n', text: 'neu' }]);
});

test('Große Dateien und Klarheit selbst höchstens einmal am Tag, auf Knopfdruck sofort', async () => {
  phone();
  let n = 0;
  const { w, backup, later } = await setUp({ apps: [{ id: 'klarheit', name: 'Klarheit', rarely: true, read: async () => ({ content: n, file: { tasks: [], n } }) }] });
  for (n = 1; n < 4; n++) {
    await backup.run();
    later(60 * 60_000);
  }
  assert.equal(uploads(w).length, 1);
  await backup.run({ force: true });
  assert.equal(uploads(w).length, 2);
  later(21 * 60 * 60_000);
  n = 9;
  await backup.run();
  assert.equal((await w.latest('klarheit')).n, 9);
});

test('Zwei Läufe zugleich sind einer', async () => {
  phone();
  await kilo();
  const { w, backup } = await setUp();
  await Promise.all([backup.run(), backup.run(), backup.run()]);
  assert.equal(uploads(w).length, 1);
});

test('Getrennt: kein einziger Aufruf, und die Apps wissen es', async () => {
  phone();
  await kilo();
  const { w, backup, state } = await setUp();
  await backup.run();
  assert.equal(state().on, true);
  w.config.enabled = false;
  w.log.length = 0;
  await backup.run();
  assert.deepEqual([w.log, state().on], [[], false]);
});

test('Computer und Handy kommen sich nicht in die Quere', async () => {
  phone();
  await kilo(3);
  const { w, backup } = await setUp();
  await backup.run();
  phone();
  await kilo(1);
  const pc = await setUp({ w, device: 'computer' });
  await pc.backup.run();
  assert.deepEqual(await w.names(), ['kilo-2026-12-23-1420-computer.json', 'kilo-2026-12-23-1420-handy.json']);
});

test('Aufräumen: 14 Tage und 12 Monate bleiben, je die neueste und die größte Datei, Fremdes nie', () => {
  const files = new Map([['Urlaub.json', 1], ['kilo-notiz.txt', 1], ['kilo-2020-01-01-1200-computer.json', 1], ['bjj-2020-01-01-1200-handy.json', 1]]);
  const all = [];
  for (let i = 0; i < 800; i++) for (const h of [8, 20]) {
    const at = new Date(2025, 0, 1 + i, h);
    const name = fileName('kilo', at, 'handy');
    files.set(name, 1000 + i);
    all.push(name);
    for (const old of outdated(files, 'kilo', 'handy')) files.delete(old);
  }
  const left = [...files.keys()].filter((n) => all.includes(n)).sort();
  assert.equal(files.size - left.length, 4);
  assert.equal(left.at(-1), all.at(-1));
  const days = new Set(left.map((n) => n.slice(5, 15)));
  for (let i = 0; i < 14; i++) assert.ok(days.has(fileName('kilo', new Date(2025, 0, 800 - i), 'x').slice(5, 15)));
  assert.equal(new Set(left.map((n) => n.slice(5, 12))).size, 12);
  assert.ok(left.length < 60, `${left.length} Dateien`);
});

test('Zufall: Abbrüche an jeder Stelle, das Handy bleibt unberührt, am Ende liegt überall der neueste Stand', async () => {
  const runs = Number(process.env.CHAOS_RUNS || 30);
  const first = Number(process.env.CHAOS_SEED || 1);
  for (let seedNo = first; seedNo < first + runs; seedNo++) {
    let s = seedNo;
    const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
    phone();
    await Promise.all([kilo(), dagobert(), bjj()]);
    const { w, backup, later } = await setUp();
    const TABLE = { 'kilo-strength-db': 'setLogs', dagobert: 'txs', bjj: 'trainings' };
    const PART = { 'kilo-strength-db': ['kilo', (f) => f.setLogs], dagobert: ['dagobert', (f) => f.data.txs], bjj: ['bjj', (f) => f.data.trainings] };
    const truth = Object.fromEntries(await Promise.all(Object.keys(TABLE).map(async (db) => [db, new Map((await dump(db))[TABLE[db]].map((r) => [r.id, r]))])));
    const edit = async () => {
      const db = Object.keys(TABLE)[Math.floor(rnd() * 3)];
      const ids = [...truth[db].keys()];
      if (rnd() < 0.2 && ids.length > 1) {
        const id = ids[Math.floor(rnd() * ids.length)];
        truth[db].delete(id);
        await change(db, TABLE[db], (t) => t.delete(id));
      } else {
        const row = { id: rnd() < 0.3 ? ids[0] : `n${Math.floor(rnd() * 1e9)}`, wert: Math.floor(rnd() * 1000), text: 'Ä€🥋' };
        truth[db].set(row.id, row);
        await change(db, TABLE[db], (t) => t.put(row));
      }
    };
    const same = async (where) => {
      for (const db of Object.keys(TABLE)) assert.deepEqual(new Map((await dump(db))[TABLE[db]].map((r) => [r.id, r])), new Map([...truth[db]].sort(([a], [b]) => (a < b ? -1 : 1))), `${where}, Zufall ${seedNo}`);
    };
    for (let step = 0; step < 8; step++) {
      for (let i = 0; i < rnd() * 3; i++) await edit();
      later(60_000 + rnd() * 2 * DAY);
      w.rules.length = 0;
      if (rnd() < 0.7) w.rules.push({ method: ['PUT', 'GET', 'PROPFIND', 'DELETE'][Math.floor(rnd() * 4)], times: 1 + Math.floor(rnd() * 3), ...[{ drop: true }, { dropAfter: true }, { status: 503 }, { change: (t) => t.slice(1) }, { before: edit }][Math.floor(rnd() * 5)] });
      await backup.run();
      await same('nach einem Lauf');
    }
    w.rules.length = 0;
    later(60_000);
    assert.equal(await backup.run(), true);
    await same('am Ende');
    for (const [db, [id, part]] of Object.entries(PART)) assert.deepEqual(new Map(part(await w.latest(id)).map((r) => [r.id, r])), new Map([...truth[db]].sort(([a], [b]) => (a < b ? -1 : 1))), `Datei ${id}, Zufall ${seedNo}`);
    for (const n of await w.names()) assert.ok(JSON.parse(await w.read(n)), n);
  }
});

/** So läuft es in den anderen Apps (sichern.js): jede nur für sich */
const alone = (id) => ({ apps: OTHER_APPS.filter((a) => a.id === id) });

test('Jede App sichert sich allein und merkt sich nur ihren eigenen Versuch', async () => {
  phone();
  await Promise.all([kilo(), bjj()]);
  const k = await setUp(alone('kilo'));
  const b = await setUp({ ...alone('bjj'), w: k.w });
  assert.equal(k.backup.isFresh(DAY), false);
  await k.backup.run();
  assert.deepEqual(await k.w.names(), ['kilo-2026-12-23-1420-handy.json']);
  assert.equal(k.backup.isFresh(60_000), true);
  assert.equal(b.backup.isFresh(DAY), false, 'BJJ wartet nicht, nur weil Kilo gerade dran war');
  k.w.rules.push({ method: 'PUT', drop: true });
  assert.equal(await b.backup.run(), false);
  const { tries, apps } = loadState();
  assert.deepEqual([tries.kilo.problem, tries.bjj.problem, apps.bjj], ['', 'offline', undefined]);
  assert.match(tries.bjj.message, /nicht erreichbar/);
  assert.equal(b.backup.isFresh(DAY), false, 'nach einem Fehler gleich wieder');
  assert.equal(await b.backup.run(), true);
  assert.deepEqual([loadState().tries.bjj.problem, (await k.w.latest('bjj')).data.trainings.length], ['', 1]);
});

test('Beim Verlassen noch ein Lauf, falls der laufende die letzte Änderung verpasst hat', async () => {
  phone();
  await kilo();
  const { w, backup } = await setUp(alone('kilo'));
  let left;
  w.rules.push({ method: 'PUT', before: async () => { await add('zuletzt'); left = backup.run({ again: true }); } });
  await backup.run();
  await left;
  assert.equal((await w.latest('kilo')).setLogs.length, 2);
});

test('Ist Klarheit nicht verbunden, geht nichts hinaus', async () => {
  phone();
  await kilo();
  const { w, backup } = await setUp(alone('kilo'));
  await backup.run();
  w.config = { ...w.config, enabled: false };
  const before = w.log.length;
  assert.equal(await backup.run(), false);
  assert.deepEqual([w.log.length, loadState().on, typeof loadState().apps.kilo.at], [before, false, 'number']);
});

test('Viele Änderungen in einer Minute oder nach der Zeitumstellung: Oben bleibt immer die neueste', async () => {
  phone();
  await kilo();
  const { w, backup, later } = await setUp(alone('kilo'));
  await backup.run();
  for (let i = 0; i < 6; i++) {
    later(3000);
    await add('mal' + i);
    // gleich groß oder kleiner als vorher, sonst bliebe sie schon wegen ihrer Größe
    await change('kilo-strength-db', 'workoutSessions', (s) => s.put({ id: 's', completedAt: '2026-12-22T17:00:00Z', note: 'x'.repeat(600 - i * 90) }));
    await backup.run();
    assert.equal((await w.latest('kilo')).setLogs.length, i + 2, `nach Änderung ${i + 1}`);
    assert.ok((await w.names()).length <= 3);
  }
  later(-3_600_000); // Uhr eine Stunde zurück
  await add('nach der Umstellung');
  await change('kilo-strength-db', 'workoutSessions', (s) => s.put({ id: 's' }));
  await backup.run();
  assert.equal((await w.latest('kilo')).setLogs.length, 8);
});

test('Namen steigen immer', () => {
  const at = new Date(2026, 11, 31, 23, 59);
  const files = new Map([['kilo-2026-12-31-2359-handy.json', 1], ['kilo-2027-05-01-1200-computer.json', 1], ['bjj-2027-05-01-1200-handy.json', 1]]);
  assert.equal(nextName(files, 'kilo', at, 'handy'), 'kilo-2027-01-01-0000-handy.json');
  assert.equal(nextName(files, 'kilo', new Date(2027, 0, 2, 8, 5), 'handy'), 'kilo-2027-01-02-0805-handy.json');
  assert.equal(nextName(new Map(), 'kilo', at, 'handy'), 'kilo-2026-12-31-2359-handy.json');
});

test('Neben der App her gelesen kommt dasselbe heraus, und ohne Worker geht es auch', async () => {
  phone();
  await kilo(3);
  looping();
  const [k, , , , l] = OTHER_APPS;
  const now = new Date(2026, 11, 23);
  const worker = (answer) => () => ({ terminate() { this.ended = true; }, postMessage({ id, options }) { void answer(this, id, structuredClone(options)); } });
  const good = packAside(worker(async (w, id, options) => w.onmessage({ data: { packed: await pack(OTHER_APPS.find((a) => a.id === id), options) } })));
  assert.deepEqual(await good(k, { now }), await pack(k, { now }));
  assert.deepEqual(Object.keys(await good(k, { now, light: true })), ['print']);
  assert.deepEqual(await good(l, { now }), await pack(l, { now }), 'Looping ohne Worker, weil der nicht an localStorage kommt');
  assert.deepEqual(await packAside(() => { throw new Error('verboten'); })(k, { now }), await pack(k, { now }));
  assert.deepEqual(await packAside(worker((w) => w.onerror({ message: '' })))(k, { now }), await pack(k, { now }));
  await assert.rejects(packAside(worker((w) => w.onmessage({ data: { failed: 'Tabelle fehlt' } })))(k, { now }), /Tabelle fehlt/);
});

test('Looping: Auch wer nur endlos fährt, wird gesichert, und jeder neue Rekord kommt an', async () => {
  phone();
  const set = (more) => localStorage.setItem('looping', JSON.stringify({ v: 1, best: {}, maps: [], design: {}, far: 0, total: { m: 0 }, ...more }));
  set({});
  const { w, backup, later } = await setUp(alone('looping'));
  await backup.run();
  assert.deepEqual(await w.names(), [], 'noch nie gefahren');
  for (const far of [310, 520]) {
    later(60_000);
    set({ far, total: { m: far }, top: { jump: 9 } });
    await backup.run();
    assert.equal((await w.latest('looping')).far, far);
  }
});

test('Beckenrand: genau der Spielstand, den das Spiel wieder laden kann, und erst nach dem ersten Duell', async () => {
  phone();
  const set = (more) => localStorage.setItem('beckenrand', JSON.stringify({ format: 'beckenrand-spielstand', v: 1, rounds: 0, rating: { r: 480, sd: 220 }, team: ['enten'], ...more }));
  set({});
  const { w, backup, later } = await setUp(alone('beckenrand'));
  await backup.run();
  assert.deepEqual(await w.names(), [], 'noch nie gespielt');
  for (const rounds of [1, 2]) {
    later(60_000);
    set({ rounds });
    await backup.run();
    assert.deepEqual(await w.latest('beckenrand'), JSON.parse(localStorage.getItem('beckenrand')));
  }
  const before = await w.names();
  later(60_000);
  await backup.run();
  assert.deepEqual(await w.names(), before, 'ohne neues Duell keine neue Datei');
});

test('Am Zug: genau der Spielstand, den das Spiel wieder laden kann, und erst nach der ersten Aufgabe oder Partie', async () => {
  phone();
  const set = (more) => localStorage.setItem('amzug', JSON.stringify({ format: 'amzug-spielstand', v: 1, tasks: 0, games: [], sound: true, ...more }));
  set({});
  const { w, backup, later } = await setUp(alone('amzug'));
  await backup.run();
  assert.deepEqual(await w.names(), [], 'noch nichts gespielt');
  for (const more of [{ tasks: 1 }, { tasks: 0, games: [{ id: 1 }] }, { tasks: 9, games: [{ id: 1 }] }]) {
    later(60_000);
    set(more);
    await backup.run();
    assert.deepEqual(await w.latest('amzug'), JSON.parse(localStorage.getItem('amzug')));
  }
  const before = await w.names();
  later(60_000);
  await backup.run();
  assert.deepEqual(await w.names(), before, 'ohne neue Aufgabe keine neue Datei');
});

test('Siebenschläfer: genau die Datei, die die App wieder laden kann, und erst nach der ersten Nacht', async () => {
  phone();
  const night = (id) => ({ id, off: -75, up: 400, rested: 4, tags: ['kaffee'], goal: -105, due: 405, createdAt: 1 });
  const settings = { id: 'main', plan: { up: 405, free: [0, 6] }, quiet: { arzt: 5 } };
  await seed('siebenschlaefer', { nights: ['id', []], trials: ['id', []], settings: ['id', [settings]] });
  const { w, backup, later, now } = await setUp(alone('siebenschlaefer'));
  assert.equal(await backup.run(), true);
  assert.deepEqual(await w.names(), [], 'nur der Plan ist noch nichts zum Sichern');
  await change('siebenschlaefer', 'nights', (s) => s.put(night('2026-12-22')));
  later(60_000);
  assert.equal(await backup.run(), true);
  assert.deepEqual(await w.latest('siebenschlaefer'), {
    format: 'siebenschlaefer-backup',
    version: 1,
    exportedAt: new Date(now()).toISOString(),
    data: { nights: [night('2026-12-22')], trials: [], settings: [{ ...settings, lastBackupAt: now() }] }
  });
  assert.deepEqual((await dump('siebenschlaefer')).settings, [{ ...settings, lastBackupAt: now() }], 'die App weiß, dass sie gesichert ist');
  later(60_000);
  await backup.run();
  assert.equal(uploads(w).length, 1, 'ohne Änderung keine neue Datei');
});

test('Man sieht, welche App gerade dran ist, und am Ende nie eine hängende Anzeige', async () => {
  phone();
  await Promise.all([kilo(), recall(), bjj()]);
  const w = await cloud();
  const steps = [];
  const backup = createCloudBackup({ apps: OTHER_APPS, getConfig: () => w.config, device: 'handy', onStep: (s) => steps.push(s && `${s.name} ${s.at}/${s.of}`) });
  const run = async () => {
    steps.length = 0;
    await backup.run();
    return steps;
  };
  const place = (id) => `${OTHER_APPS.findIndex((a) => a.id === id) + 1}/${OTHER_APPS.length}`;
  assert.deepEqual(await run(), [`Kilo ${place('kilo')}`, `Recall ${place('recall')}`, `BJJ ${place('bjj')}`, null], 'leere Apps nicht');
  assert.deepEqual(await run(), [null], 'nichts Neues');
  await add('neu');
  w.rules.push({ method: 'PUT', drop: true });
  assert.deepEqual(await run(), [`Kilo ${place('kilo')}`, null], 'auch nach einem Abbruch');
});

test('Archivierte Apps: Klarheit sichert und meldet sie nicht mehr, sie selbst können es noch', async () => {
  phone();
  await Promise.all([kilo(), recall(), dagobert(), bjj()]);
  looping();
  assert.deepEqual(ACTIVE_APPS.map((a) => a.name), ['Kilo', 'Dagobert', 'Looping', 'Am Zug']);
  const all = await setUp({ apps: ACTIVE_APPS });
  await all.backup.run();
  assert.deepEqual((await all.w.names()).map((n) => n.split('-')[0]), ['dagobert', 'kilo', 'looping']);
  const own = await setUp({ ...alone('bjj'), w: all.w });
  await own.backup.run();
  assert.equal((await all.w.latest('bjj')).data.trainings.length, 1);
  // Der gemeinsame Stand behält sie, Klarheits Liste und Hinweis nicht
  const old = { ...loadState(), apps: { ...loadState().apps, bjj: { problem: 'unreadable', since: 1 } } };
  assert.notEqual(backupTrouble(old, own.now()), '');
  const shown = { ...old, apps: withoutArchived(old.apps) };
  assert.deepEqual([Object.keys(shown.apps).sort(), backupTrouble(shown, own.now())], [['dagobert', 'kilo', 'looping'], '']);
});
