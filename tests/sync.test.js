import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, L } from './helpers/dav.js';
import { DAYS_AHEAD, addDays, toISODate } from '../src/utils/dates.js';
import { migrateQueue, addOp } from '../src/utils/sync.js';

const today = toISODate();
const compact = (iso) => iso.replace(/-/g, '');
const ics = async (w, folder) => (await w.server.list(folder))[0]?.ics || '';

test('Neue Aufgaben landen in ihrer Liste und kommen auf dem zweiten Gerät genauso an', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Milch' });
  a.task.add({ title: 'Bericht', status: 'next', dueDate: '2027-01-05', startDate: '2027-01-02', isFocus: true, focusDate: '2027-01-03', details: 'Zeile 1\nZeile 2; mit, Zeichen \\n', otherCategories: ['Haus, Hof'] });
  a.task.add({ title: 'Antwort von A', status: 'waiting' });
  assert.equal(await a.sync(), true);
  assert.deepEqual(await w.server.titles(), { eingang: ['Milch'], next: ['Bericht'], warten: ['Antwort von A'] });
  assert.deepEqual(a.queue(), []);

  const b = w.device();
  await b.sync();
  assert.deepEqual(b.lists(), { 'Antwort von A': 'waiting', Bericht: 'next', Milch: 'inbox' });
  const [x, y] = [a, b].map((d) => {
    const { rawIcs, etag, createdAt, updatedAt, ...t } = d.task.get('Bericht');
    return t;
  });
  assert.deepEqual(y, x);
  assert.equal(y.details, 'Zeile 1\nZeile 2; mit, Zeichen \\n');
});

test('Einsortieren, bevor das erste Speichern fertig ist: bleibt in der neuen Liste', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Schnell' });
  w.rules.push({ method: 'PUT', before: () => a.task.set('Schnell', { status: 'next' }) });
  await a.sync();
  assert.deepEqual(await w.server.titles(), { next: ['Schnell'] });
  assert.equal(a.task.get('Schnell').status, 'next');
});

test('Zwei Geräte ändern Verschiedenes an derselben Aufgabe: beides bleibt', async () => {
  const w = await world();
  const a = w.device();
  const b = w.device();
  a.task.add({ title: 'Steuer', status: 'next' });
  await a.sync();
  await b.sync();
  b.task.set('Steuer', { details: 'Belege im Ordner' });
  await b.sync();
  a.task.set('Steuer', { dueDate: '2027-01-31' });
  await a.sync();
  await b.sync();
  for (const d of [a, b]) {
    assert.equal(d.task.get('Steuer').details, 'Belege im Ordner');
    assert.equal(d.task.get('Steuer').dueDate, '2027-01-31');
  }
});

test('Verschieben hier, umbenennen dort: neue Liste, neuer Name, nichts doppelt', async () => {
  const w = await world();
  const a = w.device();
  const b = w.device();
  a.task.add({ title: 'Alt' });
  await a.sync();
  await b.sync();
  const id = a.task.get('Alt').id;
  b.task.set(id, { title: 'Neu' });
  await b.sync();
  a.task.set(id, { status: 'someday' });
  await a.sync();
  assert.deepEqual(await w.server.titles(), { spaeter: ['Neu'] });
  assert.equal(a.task.get(id).title, 'Neu');
});

test('Anderswo in eine andere Liste verschoben, hier bearbeitet: folgt dorthin', async () => {
  const w = await world();
  const a = w.device();
  const b = w.device();
  a.task.add({ title: 'Wandert' });
  await a.sync();
  await b.sync();
  b.task.set('Wandert', { status: 'waiting' });
  await b.sync();
  a.task.set('Wandert', { details: 'von hier' });
  await a.sync();
  assert.deepEqual(await w.server.titles(), { warten: ['Wandert'] });
  assert.equal(a.task.get('Wandert').status, 'waiting');
  assert.equal(a.task.get('Wandert').details, 'von hier');
});

test('Anderswo gelöscht, hier inzwischen bearbeitet: die Bearbeitung geht nicht verloren', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Doch noch' });
  await a.sync();
  await w.server.remove(a.task.get('Doch noch').href);
  a.task.set('Doch noch', { details: 'wichtig' });
  await a.sync();
  assert.deepEqual(await w.server.titles(), { eingang: ['Doch noch'] });
  await w.server.remove(a.task.get('Doch noch').href);
  await a.sync();
  assert.deepEqual(a.lists(), {}, 'ohne eigene Änderung gilt das Löschen');
});

test('Verbindung bricht nach dem Anlegen ab: beim nächsten Mal nicht doppelt', async () => {
  const w = await world();
  const a = w.device();
  // Vor Tagen angelegt, erst heute hochgeladen: Trotzdem zählt, was hier danach geändert wurde
  a.task.add({ title: 'Einmal', updatedAt: '2020-01-01' });
  w.rules.push({ method: 'PUT', dropAfter: true });
  assert.equal(await a.sync(), false);
  assert.match(a.status.error, /nicht erreichbar/);
  assert.equal(a.queue().length, 1);
  a.task.set('Einmal', { status: 'next' });
  await a.sync();
  assert.deepEqual(await w.server.titles(), { next: ['Einmal'] });
});

test('Verbindung bricht mitten im Verschieben ab: danach nur noch in der neuen Liste', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Umzug' });
  await a.sync();
  a.task.set('Umzug', { status: 'next' });
  w.rules.push({ method: 'DELETE', drop: true });
  await a.sync();
  await a.sync();
  assert.deepEqual(await w.server.titles(), { next: ['Umzug'] });
  assert.deepEqual(a.lists(), { Umzug: 'next' });
});

test('Eine abgelehnte Änderung hält den Rest nicht auf und lässt sich verwerfen', async () => {
  const w = await world();
  await w.server.put(`${L.next}fremd.ics`, ['UID:fremd', 'SUMMARY:Aus Tasks.org', 'STATUS:NEEDS-ACTION']);
  const a = w.device();
  a.task.add({ title: 'Geht nicht' });
  a.task.add({ title: 'Geht' });
  w.rules.push({ method: 'PUT', match: /Geht nicht/, status: 500, times: 99 });
  assert.equal(await a.sync(), true);
  assert.deepEqual(a.lists(), { 'Aus Tasks.org': 'next', Geht: 'inbox', 'Geht nicht': 'inbox' });
  assert.match(a.status.error, /Geht nicht/);
  assert.equal(a.status.errorSetup, true);
  await a.discardStuck();
  assert.equal(a.status.error, '');
  assert.equal(a.queue().length, 0);
  await a.sync();
  assert.equal(a.lists()['Geht nicht'], 'inbox', 'bleibt auf dem Gerät');
});

test('Rückgängig nach dem Löschen, auch wenn es in Nextcloud schon weg ist', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Zurück', details: 'mit Notiz' });
  await a.sync();
  const before = a.task.del('Zurück');
  await a.sync();
  assert.deepEqual(await w.server.titles(), {});
  a.task.restore(before);
  await a.sync();
  assert.deepEqual(await w.server.titles(), { eingang: ['Zurück'] });
  assert.equal(a.task.get('Zurück').details, 'mit Notiz');
});

test('Anlegen und gleich wieder rückgängig: nichts bleibt in Nextcloud liegen', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Kurz' });
  w.rules.push({ method: 'PUT', before: () => a.task.del('Kurz') });
  await a.sync();
  assert.deepEqual(await w.server.titles(), {});
  assert.deepEqual(a.lists(), {});
});

test('Während des Ladens geändert, neu oder gelöscht: der eigene Stand bleibt', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'A' });
  a.task.add({ title: 'B' });
  await a.sync();
  w.rules.push({
    method: 'REPORT', match: /eingang/, after: () => {
      a.task.set('A', { details: 'gerade getippt' });
      a.task.del('B');
      a.task.add({ title: 'C' });
    }
  });
  await a.sync();
  assert.deepEqual(a.lists(), { A: 'inbox', C: 'inbox' });
  assert.equal(a.task.get('A').details, 'gerade getippt');
  await a.sync();
  assert.deepEqual(await w.server.titles(), { eingang: ['A', 'C'] });
});

test('Erstes Verbinden: was es nur auf dem Handy gibt, wird hochgeladen statt gelöscht', async () => {
  const w = await world();
  await w.server.put(`${L.eingang}s.ics`, ['UID:s', 'SUMMARY:Vom Server']);
  const local = { status: 'next', originList: 'next', updatedAt: today, createdAt: today };
  const event = { uid: 'e1', id: 'e1', href: '', rawIcs: '', title: 'Lokaler Termin', date: today, endDate: today, startTime: '10:00', endTime: '11:00', allDay: false, isRecurring: false, deletable: true, calendarHref: 'local-personal' };
  const a = w.device({ tasks: [{ ...local, id: 't1', title: 'Nur hier' }, { ...local, id: 'demo-1', title: 'Beispiel' }], events: [event] });
  await a.sync({ reconcile: true });
  assert.deepEqual(await w.server.titles(), { eingang: ['Vom Server'], next: ['Nur hier'], personal: ['Lokaler Termin'] });
  assert.deepEqual(a.lists(), { 'Nur hier': 'next', 'Vom Server': 'inbox' });
  assert.equal(a.data().events.length, 1);
});

test('Getrennt weitergearbeitet, dann wieder verbunden: die Änderungen zählen', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Plan' });
  await a.sync();
  a.store.commit((d) => ({ ...d, tasks: d.tasks.map((t) => ({ ...t, details: 'ohne Netz', status: 'next', originList: 'next' })) }));
  await a.sync({ reconcile: true });
  assert.deepEqual(await w.server.titles(), { next: ['Plan'] });
  assert.match(await ics(w, L.next), /DESCRIPTION:ohne Netz/);
});

test('Sicherung laden: Gelöschtes kommt zurück, Neueres in Nextcloud bleibt', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Versehentlich gelöscht', status: 'next' });
  a.task.add({ title: 'Weiterbearbeitet', status: 'next' });
  a.event.add({ title: 'Zahnarzt', date: addDays(today, 2), startTime: '09:00', endTime: '10:00', allDay: false });
  await a.sync();
  const backup = structuredClone(a.data());
  a.task.del('Versehentlich gelöscht');
  a.event.del('Zahnarzt');
  a.task.set('Weiterbearbeitet', { details: 'neuer' });
  await a.sync();
  a.store.commit(() => backup);
  await a.sync({ restore: true });
  assert.deepEqual(await w.server.titles(), { next: ['Versehentlich gelöscht', 'Weiterbearbeitet'], personal: ['Zahnarzt'] });
  assert.equal(a.task.get('Weiterbearbeitet').details, 'neuer');
  assert.equal(a.queue().length, 0);
});

test('Tasks.org: Uhrzeit, Erinnerung und eigene Angaben überstehen Bearbeiten und Verschieben', async () => {
  const w = await world();
  await w.server.put(`${L.next}t.ics`, ['UID:t', 'SUMMARY:Anruf', 'DUE;TZID=Europe/Berlin:20270105T143000', 'STATUS:IN-PROCESS', 'PERCENT-COMPLETE:40', 'X-APPLE-SORT-ORDER:7', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Alarm', 'TRIGGER;RELATED=END:-PT15M', 'END:VALARM']);
  const a = w.device();
  await a.sync();
  a.task.set('Anruf', { status: 'waiting', dueDate: addDays(a.task.get('Anruf').dueDate, 2) });
  await a.sync();
  const text = await ics(w, L.warten);
  for (const line of ['DUE;TZID=Europe/Berlin:20270107T143000', 'STATUS:IN-PROCESS', 'PERCENT-COMPLETE:40', 'X-APPLE-SORT-ORDER:7', 'TRIGGER;RELATED=END:-PT15M', 'DESCRIPTION:Alarm']) assert.ok(text.includes(line), line);
});

test('Frühere Felder: lesen allein schreibt nichts, die erste Änderung nimmt sie in die Beschreibung mit', async () => {
  const w = await world();
  await w.server.put(`${L.warten}t.ics`, ['UID:t', 'SUMMARY:Antwort', 'DESCRIPTION:Wegen Raum', 'X-KLARHEIT-WAITING-FOR:Anna', 'CATEGORIES:@leicht,Uni']);
  const before = await ics(w, L.warten);
  const a = w.device();
  const b = w.device();
  await a.sync();
  await a.sync();
  await b.sync();
  assert.equal(await ics(w, L.warten), before, 'nichts hochgeladen');
  assert.equal(a.task.get('Antwort').details, 'Wegen Raum\n\nWartet auf: Anna');
  a.task.set('Antwort', { startDate: '2027-01-05' });
  b.task.set('Antwort', { dueDate: '2027-01-09' });
  await a.sync();
  await b.sync();
  await a.sync();
  for (const d of [a, b]) {
    const t = d.task.get('Antwort');
    assert.deepEqual([t.details, t.startDate, t.dueDate, t.otherCategories], ['Wegen Raum\n\nWartet auf: Anna', '2027-01-05', '2027-01-09', ['@leicht', 'Uni']]);
  }
  assert.doesNotMatch(await ics(w, L.warten), /WAITING-FOR/);
});

test('Nur eine Nextcloud-Liste: Klarheits Listen bleiben trotzdem erhalten', async () => {
  const w = await world();
  const nextcloud = { listMapping: { inbox: L.next, next: L.next, projects: '', waiting: '', someday: '' } };
  const a = w.device({ nextcloud });
  for (const status of ['inbox', 'next', 'projects', 'waiting', 'someday']) a.task.add({ title: status, status });
  await a.sync();
  const b = w.device({ nextcloud });
  await b.sync();
  assert.deepEqual(b.lists(), { inbox: 'inbox', next: 'next', projects: 'projects', someday: 'someday', waiting: 'waiting' });
  b.task.set('inbox', { status: 'waiting' });
  await b.sync();
  await a.sync();
  assert.equal(a.lists().inbox, 'waiting');
});

test('Termin: anlegen, ändern, löschen', async () => {
  const w = await world();
  const a = w.device();
  const date = addDays(today, 1);
  a.event.add({ title: 'Kino', date, startTime: '20:00', endTime: '22:30', allDay: false, location: 'Saal 1, links', calendarHref: L.arbeit });
  await a.sync();
  assert.deepEqual(await w.server.titles(), { arbeit: ['Kino'] });
  const b = w.device();
  await b.sync();
  const seen = b.event.get('Kino');
  assert.deepEqual([seen.date, seen.startTime, seen.endTime, seen.location, seen.id], [date, '20:00', '22:30', 'Saal 1, links', a.event.get('Kino').id]);
  b.event.set('Kino', { startTime: '19:00' });
  await b.sync();
  await a.sync();
  assert.equal(a.data().events.length, 1);
  assert.equal(a.event.get('Kino').startTime, '19:00');
  a.event.del('Kino');
  await a.sync();
  assert.deepEqual(await w.server.titles(), {});
});

test('Mehrtägiges und Nächtliches behält seine Länge, wenn hier nur der Titel geändert wird', async () => {
  const w = await world();
  const day = addDays(today, 1);
  await w.server.put(`${L.personal}u.ics`, ['UID:u', 'SUMMARY:Urlaub', `DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(addDays(day, 5))}`, 'ATTENDEE:mailto:a@example.org'], 'VEVENT');
  await w.server.put(`${L.personal}n.ics`, ['UID:n', 'SUMMARY:Nachtschicht', `DTSTART:${compact(day)}T200000Z`, `DTEND:${compact(addDays(day, 1))}T040000Z`], 'VEVENT');
  const a = w.device();
  await a.sync();
  assert.equal(a.event.get('Urlaub').endDate, addDays(day, 4));
  a.event.set('Urlaub', { title: 'Urlaub am Meer' });
  a.event.set('Nachtschicht', { location: 'Station 3' });
  await a.sync();
  const files = Object.fromEntries((await w.server.list(L.personal)).map((f) => [f.href.split('/').pop(), f.ics]));
  assert.match(files['u.ics'], new RegExp(`DTEND;VALUE=DATE:${compact(addDays(day, 5))}`));
  assert.match(files['u.ics'], /ATTENDEE:mailto:a@example\.org/);
  assert.match(files['n.ics'], new RegExp(`DTEND:${compact(addDays(day, 1))}T040000Z`));
});

test('Eine Serie wird nie angefasst, auch wenn sie wie ein Einzeltermin aussah', async () => {
  const w = await world();
  const href = `${L.personal}s.ics`;
  await w.server.put(href, ['UID:s', 'SUMMARY:Chor', `DTSTART:${compact(today)}T180000Z`, `DTEND:${compact(today)}T190000Z`, 'RRULE:FREQ=WEEKLY'], 'VEVENT');
  const single = { id: 's', uid: 's', href, title: 'Chor', date: today, endDate: today, startTime: '18:00', endTime: '19:00', allDay: false, isRecurring: false, deletable: true, rawIcs: '', calendarHref: L.personal };
  const a = w.device({ events: [single] });
  a.event.set('s', { title: 'Nur einmal' });
  await a.sync();
  assert.match(a.status.error, /Serientermin/);
  a.event.del('s');
  await a.sync();
  assert.match(await ics(w, L.personal), /SUMMARY:Chor[\s\S]*RRULE:FREQ=WEEKLY/);
  await a.discardStuck();
  if (w.live) assert.ok(a.data().events.length >= 2, 'jede Woche einmal');
  assert.ok(a.data().events.every((e) => e.isRecurring));
});

test('Server antwortet nicht: nichts geht verloren, alles bleibt eingereiht', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Eins' });
  a.event.add({ title: 'Zwei', date: today, startTime: '10:00', endTime: '11:00', allDay: false });
  w.rules.push({ status: 503, times: 1 });
  assert.equal(await a.sync(), false);
  assert.equal(a.status.retry, true);
  assert.equal(a.queue().length, 2);
  await a.sync();
  assert.deepEqual(await w.server.titles(), { eingang: ['Eins'], personal: ['Zwei'] });
});

test('Eine Liste wurde in Nextcloud gelöscht: Aufgaben bleiben hier, der Rest gleicht ab', async (t) => {
  const w = await world();
  if (w.live) return t.skip('nur im Nachbau');
  const a = w.device();
  a.task.add({ title: 'Wartet', status: 'waiting' });
  a.task.add({ title: 'Los', status: 'next' });
  await a.sync();
  w.server.dropFolder(L.warten);
  await a.sync();
  assert.deepEqual(a.lists(), { Los: 'next', Wartet: 'waiting' });
  assert.match(a.status.error, /Liste/);
  // neu zugeordnet: zieht um
  a.store.commit((d) => ({ ...d, settings: { nextcloud: { ...d.settings.nextcloud, listMapping: { ...d.settings.nextcloud.listMapping, waiting: L.next } } } }));
  await a.sync();
  assert.deepEqual(await w.server.titles(), { next: ['Los', 'Wartet'] });
  assert.deepEqual(a.lists(), { Los: 'next', Wartet: 'waiting' });
});

test('Ohne Änderungen wird nichts geschrieben', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Ruhe', status: 'next', details: 'ä'.repeat(200) });
  await a.sync();
  w.log.length = 0;
  await a.sync();
  await a.sync({ reconcile: true });
  assert.deepEqual(w.log.filter((l) => /^(PUT|DELETE)/.test(l)), []);
});

test('Sicherung während eines laufenden Abgleichs: der alte Abgleich überschreibt sie nicht', async () => {
  const w = await world();
  const a = w.device();
  a.task.add({ title: 'Vorher' });
  await a.sync();
  const backup = structuredClone(a.data());
  await w.server.remove(a.task.get('Vorher').href);
  w.rules.push({
    method: 'REPORT', match: /eingang/, after: () => {
      a.dataReplaced();
      a.store.commit(() => backup);
    }
  });
  await a.sync();
  assert.deepEqual(a.lists(), { Vorher: 'inbox' });
});

test('Warteschlange aus der alten Version wird übernommen', () => {
  const queue = migrateQueue([
    { type: 'put', task: { id: 'a', href: '/x/a.ics' } },
    { type: 'move', task: { id: 'b' }, oldHref: '/x/b.ics', targetListHref: '/y/' },
    { type: 'delete', taskId: 'c', href: '/x/c.ics' },
    { type: 'putEvent', eventId: 'd', event: { id: 'd' } }
  ]);
  assert.deepEqual(queue.map((o) => [o.key, o.action, o.href]), [['task:a', 'put', '/x/a.ics'], ['task:b', 'put', '/x/b.ics'], ['task:c', 'delete', '/x/c.ics'], ['event:d', 'put', '']]);
  assert.equal(migrateQueue(queue).length, 4);
  assert.deepEqual(addOp(addOp([], { kind: 'task', id: 'n', action: 'put' }), { kind: 'task', id: 'n', action: 'delete' }), []);
});

test('Termine reichen bis zum letzten Tag im Kalender, sonst sähe er dort frei aus', async () => {
  const w = await world();
  for (const ahead of [20, DAYS_AHEAD, DAYS_AHEAD + 10]) {
    const day = compact(addDays(today, ahead));
    await w.server.put(`${L.personal}${ahead}.ics`, [`UID:${ahead}`, `SUMMARY:in ${ahead}`, `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${compact(addDays(today, ahead + 1))}`], 'VEVENT');
  }
  const a = w.device();
  await a.sync();
  assert.deepEqual(a.data().events.map((e) => e.title).sort(), ['in 20', `in ${DAYS_AHEAD}`]);
});
