import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeNextRecurrence, parseVtodoToTask, serializeTaskToVtodoIcs, parseVevents, serializeEventToVeventIcs } from '../src/utils/caldav.js';
import { openOnToday, movePatch, withGoalDates, plannedDay, planValue, planPatch, isActiveFocusToday, deadlineOf, byDeadline, eventTimeState, calcBookedMinutes, formatTimeRange, buildDays, addDays, isStaleFocus, tasksOnDay } from '../src/utils/dates.js';
import { eventsByDay, withEndDate } from '../src/utils/events.js';
import { mergeEdits, TASK_FIELDS } from '../src/utils/merge.js';

const today = '2026-12-22'; // Dienstag
const task = (t) => ({ id: t.title || 'x', title: 'x', status: 'next', originList: t.status || 'next', dueDate: '', startDate: '', isFocus: false, focusDate: '', deferCount: 0, ...t });
const next = (rrule, dates, on = today) => computeNextRecurrence(task({ hasRecurrence: true, rrule, ...dates }), on);

// --- Was auf „Heute“ steht ---

test('Heute: auf heute Gelegtes, Serien ohne Frist und Fälliges erscheinen, jedes einmal', () => {
  const titles = openOnToday(
    [
      task({ title: 'auf heute gelegt', startDate: today }),
      task({ title: 'gestern gelegt', startDate: '2026-12-21' }),
      task({ title: 'vor Wochen gelegt', startDate: '2026-11-01' }),
      task({ title: 'Serie', startDate: '2026-12-01', hasRecurrence: true, rrule: 'FREQ=MONTHLY' }),
      task({ title: 'morgen', startDate: '2026-12-23' }),
      task({ title: 'überfällig', dueDate: '2026-12-10' }),
      task({ title: 'heute fällig, für morgen geplant', dueDate: today, startDate: '2026-12-23' }),
      task({ title: 'fällig und wichtig', dueDate: today, isFocus: true, focusDate: today }),
      task({ title: 'erledigt', dueDate: today, status: 'done' }),
      task({ title: 'ohne Datum' })
    ],
    today
  ).map((x) => x.task.title);
  assert.deepEqual(titles, ['Serie', 'überfällig', 'gestern gelegt', 'auf heute gelegt', 'heute fällig, für morgen geplant']);
});

test('Verschieben: eine Frist bleibt Frist, Geplantes wird keine', () => {
  assert.deepEqual(movePatch(task({ startDate: today }), '2026-12-28', today), { startDate: '2026-12-28', deferCount: 1 });
  assert.deepEqual(movePatch(task({ dueDate: '2026-12-20', startDate: '2026-12-01' }), '2026-12-28', today), { dueDate: '2026-12-28', deferCount: 1 });
});

test('Projektziel gilt als Frist, solange ein Schritt keine eigene hat', () => {
  const list = (goal) => withGoalDates([
    task({ id: 'p', status: 'projects', dueDate: goal }),
    task({ id: 'erbt', projectId: 'p' }),
    task({ id: 'eigene', projectId: 'p', dueDate: '2027-01-05' }),
    task({ id: 'serie', projectId: 'p', hasRecurrence: true, rrule: 'FREQ=WEEKLY' }),
    task({ id: 'später', projectId: 'p', status: 'someday' }),
    task({ id: 'fertig', projectId: 'p', status: 'done' }),
    task({ id: 'ohne' })
  ]);
  const deadlines = (goal) => Object.fromEntries(list(goal).slice(1).map((t) => [t.id, deadlineOf(t)]));
  assert.deepEqual(deadlines('2027-02-15'), { erbt: '2027-02-15', eigene: '2027-01-05', serie: '', später: '', fertig: '', ohne: '' });
  assert.equal(deadlines('2027-03-01').erbt, '2027-03-01', 'zieht mit, wenn sich das Ziel verschiebt');
  assert.equal(deadlines('').erbt, '');
  assert.deepEqual(list('2027-02-15').sort(byDeadline).slice(0, 1).map((t) => t.id), ['eigene']);
  // Am Zieltag steht das Projekt auf „Heute“, nicht zusätzlich jeder Schritt
  assert.deepEqual(openOnToday(list(today), today).map((x) => x.task.id), ['p']);
  assert.doesNotMatch(serializeTaskToVtodoIcs(list('2027-02-15')[1]), /DUE/);
});

test('Geplant ist, was für einen kommenden Tag ausgesucht oder darauf gelegt ist', () => {
  const later = '2099-01-05';
  assert.equal(plannedDay(task({ isFocus: true, focusDate: later }), today), later);
  assert.equal(plannedDay(task({ startDate: later }), today), later);
  assert.equal(plannedDay(task({ isFocus: true, focusDate: today }), today), '');
  assert.equal(plannedDay(task({ startDate: today, dueDate: later }), today), '');
});

test('„Geplant für“: setzen, verlegen und leeren stimmt immer mit der Anzeige überein', () => {
  const later = '2099-01-05';
  const later2 = '2099-02-05';
  const starts = {
    neu: {},
    inbox: { status: 'inbox' },
    später: { status: 'someday' },
    wartet: { status: 'waiting' },
    heute: { isFocus: true, focusDate: today },
    wochenplan: { isFocus: true, focusDate: later },
    gelegt: { startDate: later },
    liegengeblieben: { startDate: '2020-01-01' },
    mitFrist: { dueDate: later2, startDate: later },
    serie: { startDate: '2026-01-31', hasRecurrence: true, rrule: 'FREQ=MONTHLY' },
    serieMitFrist: { dueDate: later, hasRecurrence: true, rrule: 'FREQ=WEEKLY' }
  };
  for (const [name, start] of Object.entries(starts)) {
    let t = task(start);
    for (const date of [later, today, later2, later]) {
      t = { ...t, ...planPatch(t, date, today) };
      assert.equal(planValue(t, today), date, `${name} auf ${date}`);
      assert.equal(isActiveFocusToday(t, today), date === today, `${name}: heute heißt „Heute wichtig“`);
      assert.equal(t.dueDate, start.dueDate || '', `${name}: die Frist bleibt`);
      assert.ok(['next', 'waiting'].includes(t.status), `${name} steht in einer Liste, in der man es findet`);
    }
    t = { ...t, ...planPatch(t, '', today) };
    // Eine Serie ohne Frist braucht ihren Tag, sonst liefe sie nicht weiter
    assert.equal(planValue(t, today), name === 'serie' ? later : '', `${name} geleert`);
  }
  const serie = task(starts.serie);
  assert.equal(planPatch(serie, later, today).series, `2026-01-31/${later}`, 'einmal verlegt, die Serie bleibt am alten Tag');
  assert.equal(planPatch(task(starts.wochenplan), later2, today).isFocus, true, 'Ausgesuchtes bleibt beim Verlegen ausgesucht');
  assert.equal(planPatch(task({}), later, today).isFocus, false);
});

test('Läuft eine Frist heute ab, steht die Aufgabe auf „Heute“, egal was sonst eingestellt ist', () => {
  const later = '2099-01-05';
  const plans = [{}, { startDate: later }, { isFocus: true, focusDate: later }, { startDate: '2020-01-01' }];
  for (const status of ['inbox', 'next', 'waiting', 'someday', 'projects'])
    for (const plan of plans)
      assert.equal(openOnToday([task({ status, dueDate: today, ...plan })], today).length, 1, `${status} ${JSON.stringify(plan)}`);
  // Überfälliges, für das schon ein späterer Tag feststeht, drängelt nicht
  assert.equal(openOnToday([task({ dueDate: '2020-01-01', isFocus: true, focusDate: later })], today).length, 0);
  // Übriges von gestern hat morgens einen eigenen Abschnitt, abends nicht
  const stale = [task({ dueDate: today, isFocus: true, focusDate: '2020-01-01' })];
  assert.equal(openOnToday(stale, today).length, 0);
  assert.equal(openOnToday(stale, today, false).length, 1);
});

test('Was für einen Tag angekündigt ist, steht an dem Tag auf „Heute“ und bleibt dort, bis etwas damit passiert', () => {
  const dates = ['', '2026-12-10', '2026-12-13', '2026-12-16'];
  let count = 0;
  for (const status of ['inbox', 'next', 'waiting', 'someday', 'projects'])
    for (const dueDate of dates)
      for (const startDate of dates)
        for (const focusDate of dates)
          for (const rrule of ['', 'FREQ=WEEKLY']) {
            const t = task({ status, dueDate, startDate, isFocus: Boolean(focusDate), focusDate, hasRecurrence: Boolean(rrule), rrule });
            const text = JSON.stringify({ status, dueDate, startDate, focusDate, rrule });
            const onToday = (day, evening) =>
              isActiveFocusToday(t, day) || (!evening && isStaleFocus(t, day)) || openOnToday([t], day, !evening).length === 1;
            for (let i = 0; i < 12; i++) {
              const day = addDays('2026-12-08', i);
              for (const evening of [false, true]) {
                if (tasksOnDay([t], day).length > 0) assert.ok(onToday(day, evening), `${text} fehlt am ${day}`);
                // Danach: drei Wochen Urlaub ändern nichts
                const last = [dueDate, startDate, focusDate].sort().at(-1);
                const dated = dueDate || focusDate || (startDate && !['someday', 'projects'].includes(status));
                if (dated && last) assert.ok(onToday(addDays(last, i * 2), evening), `${text} fehlt ${i * 2} Tage nach ${last}`);
              }
              count++;
            }
          }
  assert.equal(count, 5 * 4 * 4 * 4 * 2 * 12);
});

test('Übriges vom Vortag verschieben macht keine Frist daraus', () => {
  const t = task({ isFocus: true, focusDate: '2026-12-21' });
  assert.deepEqual(movePatch(t, '2026-12-28', today), { isFocus: false, focusDate: '', startDate: '2026-12-28', deferCount: 1 });
});

// --- Serien ---

test('Serie: täglich, wöchentlich, monatlich, jährlich', () => {
  assert.equal(next('FREQ=DAILY', { dueDate: '2026-12-10' }).dueDate, '2026-12-23');
  assert.equal(next('FREQ=DAILY;INTERVAL=3', { dueDate: '2026-12-10' }).dueDate, '2026-12-25');
  assert.equal(next('FREQ=WEEKLY', { dueDate: today }).dueDate, '2026-12-29');
  assert.equal(next('FREQ=WEEKLY;BYDAY=MO,TH', { dueDate: '2026-12-21' }).dueDate, '2026-12-24');
  assert.equal(next('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU', { dueDate: '2026-12-20' }).dueDate, '2027-01-03');
  assert.equal(next('FREQ=MONTHLY', { startDate: '2026-12-15' }).startDate, '2027-01-15');
  assert.equal(next('FREQ=YEARLY', { dueDate: '2026-12-22' }).dueDate, '2027-12-22');
});

test('Serie: vorab abgehakt kommt nicht derselbe Tag noch einmal', () => {
  assert.equal(next('FREQ=WEEKLY', { dueDate: '2026-12-25' }).dueDate, '2027-01-01');
});

test('Serie: zweiter Montag, Monatsletzter, 1. und 15.', () => {
  assert.equal(next('FREQ=MONTHLY;BYDAY=2MO', { dueDate: '2026-12-14' }).dueDate, '2027-01-11');
  assert.equal(next('FREQ=MONTHLY;BYDAY=-1FR', { dueDate: '2026-11-27' }).dueDate, '2026-12-25');
  assert.equal(next('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', { dueDate: '2026-12-31' }).dueDate, '2027-01-29');
  assert.equal(next('FREQ=MONTHLY;BYMONTHDAY=-1', { dueDate: '2026-12-31' }, '2026-12-31').dueDate, '2027-01-31');
  assert.equal(next('FREQ=MONTHLY;BYMONTHDAY=1,15', { dueDate: '2026-12-15' }).dueDate, '2027-01-01');
});

test('Serie am 31.: im Februar am 28., danach wieder am 31.', () => {
  const feb = next('FREQ=MONTHLY', { dueDate: '2027-01-31' }, '2027-01-31');
  assert.equal(feb.dueDate, '2027-02-28');
  assert.equal(next('FREQ=MONTHLY', { dueDate: feb.dueDate, series: feb.series }, '2027-02-28').dueDate, '2027-03-31');
});

test('Serie einmal verschoben: danach wieder am gewohnten Tag', () => {
  const weekly = task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', dueDate: today });
  const moved = { ...weekly, ...movePatch(weekly, '2026-12-24', today) };
  assert.equal(moved.dueDate, '2026-12-24');
  const again = { ...moved, ...movePatch(moved, '2026-12-25', '2026-12-24') };
  assert.equal(computeNextRecurrence(again, '2026-12-25').dueDate, '2026-12-29');
  // im Editor ein anderes Datum gewählt: gilt ab jetzt
  assert.equal(computeNextRecurrence({ ...moved, dueDate: '2026-12-26' }, '2026-12-26').dueDate, '2027-01-02');
});

test('Serie mit Ende: Anzahl zählt herunter, danach ist Schluss', () => {
  assert.equal(next('FREQ=WEEKLY;COUNT=3', { dueDate: today }).rrule, 'FREQ=WEEKLY;COUNT=2');
  assert.deepEqual(next('FREQ=WEEKLY;COUNT=1', { dueDate: today }), { donePermanently: true });
  assert.deepEqual(next('FREQ=WEEKLY;UNTIL=20261225', { dueDate: today }), { donePermanently: true });
  assert.equal(next('FREQ=HOURLY', { dueDate: today }), null);
});

test('Serie mit Start und Frist: der Vorlauf bleibt', () => {
  const r = next('FREQ=MONTHLY', { startDate: '2026-12-19', dueDate: today });
  assert.deepEqual([r.startDate, r.dueDate], ['2027-01-19', '2027-01-22']);
});

// --- Termine ---

const event = (e) => ({ id: 'e', title: 'e', date: today, endDate: e.date || today, startTime: '', endTime: '', allDay: false, ...e });

test('Mehrtägiges steht an jedem Tag, Nachtschicht am Abend und am Morgen', () => {
  const [d1, d2, d3] = eventsByDay([event({ allDay: true, endDate: '2026-12-24' })]);
  assert.deepEqual([d1.date, d2.date, d3.date], ['2026-12-22', '2026-12-23', '2026-12-24']);
  assert.ok([d1, d2, d3].every((d) => d.allDay && d.source.id === 'e'));

  const [evening, morning, ...rest] = eventsByDay([event({ startTime: '22:00', endTime: '06:00', endDate: '2026-12-23' })]);
  assert.equal(rest.length, 0);
  assert.equal(formatTimeRange(evening), 'ab 22:00');
  assert.equal(formatTimeRange(morning), 'bis 06:00');
  assert.equal(eventTimeState(evening, today, 23 * 60 + 30), 'now');
  assert.equal(eventTimeState(morning, '2026-12-23', 5 * 60), 'now');
  assert.equal(eventTimeState(morning, '2026-12-23', 7 * 60), 'past');
  assert.equal(calcBookedMinutes([evening]), 120);
  assert.equal(calcBookedMinutes([morning]), 360);
});

test('Ende um Mitternacht zählt nicht als weiterer Tag', () => {
  const days = eventsByDay([event({ startTime: '20:00', endTime: '00:00', endDate: '2026-12-23' })]);
  assert.equal(days.length, 1);
  assert.equal(calcBookedMinutes(days), 240);
  assert.equal(eventTimeState(days[0], today, 23 * 60), 'now');
  assert.equal(buildDays(days, today, 1)[0].bookedMinutes, 240);
});

test('Termin bearbeiten: Ende nach Mitternacht, Dauer mehrtägiger Termine', () => {
  assert.equal(withEndDate(event({ startTime: '22:00', endTime: '01:00' })).endDate, '2026-12-23');
  assert.equal(withEndDate(event({ startTime: '10:00', endTime: '11:00' })).endDate, today);
  const trip = event({ startTime: '08:00', endTime: '18:00', endDate: '2026-12-25' });
  assert.equal(withEndDate({ ...trip, date: '2026-12-26' }, trip).endDate, '2026-12-29');
  const night = event({ startTime: '22:00', endTime: '06:00', endDate: '2026-12-23' });
  assert.equal(withEndDate({ ...night, startTime: '08:00', endTime: '12:00' }, night).endDate, today);
});

test('Termine: Zeitzone, Dauer statt Ende, Abgesagtes', () => {
  const vevent = (...lines) => ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:z', 'SUMMARY:Z', ...lines, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const at = (iso) => {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const [ny] = parseVevents(vevent('DTSTART;TZID=America/New_York:20270105T090000', 'DURATION:PT1H30M'));
  assert.deepEqual([ny.startTime, ny.endTime], [at('2027-01-05T14:00:00Z'), at('2027-01-05T15:30:00Z')]);
  assert.equal(parseVevents(vevent('DTSTART:20270105T090000Z', 'STATUS:CANCELLED')).length, 0);
  assert.equal(parseVevents(vevent('DTSTART;VALUE=DATE:20270105'))[0].endDate, '2027-01-05');
});

test('Neuer Termin übersteht den Weg hin und zurück', () => {
  const [back] = parseVevents(serializeEventToVeventIcs(event({ uid: 'n', title: 'Fest, laut; lang', startTime: '22:00', endTime: '02:00', endDate: '2026-12-23' })));
  assert.deepEqual([back.title, back.date, back.startTime, back.endDate, back.endTime], ['Fest, laut; lang', today, '22:00', '2026-12-23', '02:00']);
});

// --- Dateiformat ---

test('Lange Zeilen sind umgebrochen, ohne Umlaute zu zerteilen', () => {
  const title = 'Größenänderungsprüfung '.repeat(12).trim();
  const ics = serializeTaskToVtodoIcs(task({ uid: 'l', title }));
  assert.ok(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75));
  assert.equal(parseVtodoToTask(ics, { listStatus: 'next' }).title, title);
});

test('Erledigt und wieder offen: Zeitpunkt aus Tasks.org bleibt, solange sich nichts ändert', () => {
  const raw = ['BEGIN:VCALENDAR', 'BEGIN:VTODO', 'UID:d', 'SUMMARY:D', 'STATUS:COMPLETED', 'COMPLETED:20261220T174455Z', 'END:VTODO', 'END:VCALENDAR'].join('\r\n');
  const done = parseVtodoToTask(raw, { listStatus: 'waiting' });
  assert.deepEqual([done.status, done.originList], ['done', 'waiting']);
  assert.match(serializeTaskToVtodoIcs({ ...done, title: 'D2' }), /COMPLETED:20261220T174455Z/);
  assert.doesNotMatch(serializeTaskToVtodoIcs({ ...done, status: 'waiting', completedAt: '' }), /COMPLETED/);
});

test('Zusammenführen: gleiche Stelle geändert, dann gilt das hier; wichtig und Tag bleiben ein Paar', () => {
  const base = task({ title: 'A' });
  const merged = mergeEdits(TASK_FIELDS, base, { ...base, title: 'hier', isFocus: true, focusDate: today }, { ...base, title: 'dort', details: 'dort', status: 'done', completedAt: today });
  assert.deepEqual([merged.title, merged.details, merged.isFocus, merged.focusDate, merged.status], ['hier', 'dort', true, today, 'done']);
});
