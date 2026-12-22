import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeNextRecurrence, parseVtodoToTask, serializeTaskToVtodoIcs, parseVevents, serializeEventToVeventIcs } from '../src/utils/caldav.js';
import { addDays, openOnToday, movePatch, movedText, startPatch, importantPatch, importantText, tomorrowPatch, parkPatch, parkText, isDeferred, tasksOnDay, withGoalDates, isActiveFocusToday, isUpcomingFocus, wasImportant, groupTasks, deadlineOf, byDate, eventTimeState, calcBookedMinutes, formatTimeRange, buildDays } from '../src/utils/dates.js';
import { eventsByDay, withEndDate } from '../src/utils/events.js';
import { mergeEdits, TASK_FIELDS } from '../src/utils/merge.js';
import { searchTasks } from '../src/utils/search.js';
import { foldOldFields, hasOldFields } from '../src/utils/caldav.js';

const today = '2026-12-22'; // Dienstag
const task = (t) => ({ id: t.title || 'x', title: 'x', status: 'next', originList: t.status || 'next', dueDate: '', startDate: '', isFocus: false, focusDate: '', ...t });
const next = (rrule, dates, on = today) => computeNextRecurrence(task({ hasRecurrence: true, rrule, ...dates }), on);

// --- Was auf „Heute“ steht ---

test('Heute: alles Begonnene, Fällige und früher Wichtige, jedes einmal, Ältestes zuerst', () => {
  const titles = openOnToday(
    [
      task({ title: 'startet heute', startDate: today }),
      task({ title: 'gestern gestartet', startDate: '2026-12-21' }),
      task({ title: 'vor Wochen gestartet', startDate: '2026-11-01' }),
      task({ title: 'Serie', startDate: '2026-12-01', hasRecurrence: true, rrule: 'FREQ=MONTHLY' }),
      task({ title: 'morgen', startDate: '2026-12-23' }),
      task({ title: 'überfällig', dueDate: '2026-12-10' }),
      task({ title: 'läuft bis Januar', startDate: '2026-12-15', dueDate: '2027-01-31' }),
      task({ title: 'fällig, startet aber erst morgen', dueDate: today, startDate: '2026-12-23' }),
      task({ title: 'fällig und wichtig', dueDate: today, isFocus: true, focusDate: today }),
      task({ title: 'gestern wichtig', isFocus: true, focusDate: '2026-12-21' }),
      task({ title: 'wartet, nachfragen', status: 'waiting', startDate: today }),
      task({ title: 'Projekt mit Start', status: 'projects', startDate: '2026-12-01', dueDate: '2027-01-31' }),
      task({ title: 'erledigt', dueDate: today, status: 'done' }),
      task({ title: 'ohne Datum' })
    ],
    today
  ).map((x) => x.task.title);
  assert.deepEqual(titles, ['vor Wochen gestartet', 'Serie', 'überfällig', 'läuft bis Januar', 'gestern gestartet', 'gestern wichtig', 'startet heute', 'wartet, nachfragen']);
});

test('Verschieben ändert nur den Start, „Fällig“ bleibt', () => {
  assert.deepEqual(movePatch(task({ startDate: today }), '2026-12-28', today), { startDate: '2026-12-28' });
  const late = task({ dueDate: '2026-12-20', startDate: '2026-12-01' });
  const moved = { ...late, ...movePatch(late, '2026-12-28', today) };
  assert.equal(moved.dueDate, '2026-12-20');
  assert.deepEqual(openOnToday([moved], today), [], 'bis dahin nicht auf „Heute“');
  assert.equal(tasksOnDay([moved], '2026-12-28').length, 1, 'steht am neuen Tag');
  assert.equal(openOnToday([moved], '2026-12-28').length, 1);
  assert.equal(movedText(late, '2026-12-28', today), 'Start Mo., 28. Dez., fällig bleibt 20. Dez.');
  assert.equal(movedText(task({ startDate: today }), '2026-12-23', today), 'Start morgen');
  assert.equal(movedText(task({ startDate: today, hasRecurrence: true }), '2026-12-23', today), 'Start morgen, nur dieses Mal');
  // Wichtiges bleibt wichtig, am neuen Tag
  for (const focusDate of [today, '2026-12-21', '2026-12-24']) {
    const next = { ...late, isFocus: true, focusDate, ...movePatch({ ...late, isFocus: true, focusDate }, '2026-12-23', today) };
    assert.deepEqual([next.focusDate, next.startDate, next.dueDate], ['2026-12-23', '2026-12-23', '2026-12-20']);
    assert.equal(isActiveFocusToday(next, '2026-12-23'), true);
  }
});

test('„Später“: nimmt den Start weg und ein vergangenes „Fällig“, beides wird genannt', () => {
  const future = task({ dueDate: '2027-01-10', startDate: today, isFocus: true, focusDate: today });
  assert.equal('dueDate' in parkPatch(future, today), false);
  assert.equal(parkText(future, today), 'In „Später“, Start entfernt');
  assert.equal(parkText(future, today, { asAction: true }), 'In „Später“, ohne Start');
  const late = task({ dueDate: '2026-12-20', startDate: '2026-12-01' });
  assert.equal(parkPatch(late, today).dueDate, '');
  assert.equal(parkText(late, today), 'In „Später“, Start und Fällig entfernt');
  assert.equal(parkText(task({}), today), 'In „Später“');
  assert.deepEqual(openOnToday([{ ...late, ...parkPatch(late, today) }, { ...future, ...parkPatch(future, today) }], today), []);
  assert.equal('startDate' in parkPatch(task({ hasRecurrence: true, startDate: today }), today), false, 'eine Serie braucht ihren Tag');
});

test('„Heute wichtig“ fasst Start und Fällig nicht an, außer der Start läge noch in der Zukunft', () => {
  const running = task({ startDate: '2026-12-01', dueDate: '2027-01-31' });
  assert.deepEqual(importantPatch(running, today), { isFocus: true, focusDate: today });
  assert.deepEqual(tomorrowPatch(running, today), { isFocus: true, focusDate: '2026-12-23' });
  const later = task({ startDate: '2027-01-05', dueDate: '2027-01-31' });
  const now = { ...later, ...importantPatch(later, today) };
  assert.deepEqual([now.startDate, now.dueDate, isActiveFocusToday(now, today)], [today, '2027-01-31', true]);
  assert.equal(importantText(later, today), 'Steht bei „Heute wichtig“, Start ist jetzt heute');
  assert.equal(importantText(running, today), 'Steht bei „Heute wichtig“');
});

test('Serie mit Frist: Verschieben und „wichtig“ ändern weder Frist noch Vorlauf, der Start in der Aufgabe schon', () => {
  const serie = task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', dueDate: '2026-12-24', startDate: '2026-12-21' });
  const after = (change) => {
    const t = parseVtodoToTask(serializeTaskToVtodoIcs({ ...serie, uid: 'u', ...change(serie) }));
    assert.equal(t.dueDate, '2026-12-24');
    const next = computeNextRecurrence(t, '2026-12-26');
    return [next.startDate, next.dueDate];
  };
  for (const change of [
    (t) => movePatch(t, '2026-12-23', today),
    (t) => movePatch(t, '2026-12-26', today),
    (t) => importantPatch(t, today),
    (t) => tomorrowPatch(t, today)
  ])
    assert.deepEqual(after(change), ['2026-12-28', '2026-12-31']);
  assert.deepEqual(after((t) => startPatch(t, '2026-12-22', today)), ['2026-12-29', '2026-12-31'], 'ab jetzt zwei Tage vorher');
  assert.deepEqual(after((t) => ({ series: '2026-12-24/2026-12-24/3', startDate: '2026-12-26', ...startPatch({ ...t, series: '2026-12-24/2026-12-24/3' }, '2026-12-23', today) })), ['2026-12-30', '2026-12-31'], 'nach einmal Verschieben gilt der neue Start');
});

test('Serie ohne Frist: Verschieben gilt einmal, der Start in der Aufgabe für immer', () => {
  const serie = task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', startDate: '2026-12-22' }); // dienstags
  const next = (t) => computeNextRecurrence(t, today).startDate;
  assert.equal(next({ ...serie, ...movePatch(serie, '2026-12-23', today) }), '2026-12-29');
  assert.equal(next({ ...serie, ...startPatch(serie, '2026-12-23', today) }), '2026-12-30');
});

test('Start ändern: „wichtig“ kann nicht vor dem Start liegen, ein Tag bleibt ein Tag', () => {
  const chosen = task({ isFocus: true, focusDate: today });
  const later = { ...chosen, ...startPatch(chosen, '2026-12-28', today) };
  assert.deepEqual([later.focusDate, isUpcomingFocus(later, today), isActiveFocusToday(later, today)], ['2026-12-28', true, false]);
  const back = { ...later, ...startPatch(later, today, today) };
  assert.equal(isActiveFocusToday(back, today), true);
  assert.deepEqual(startPatch(task({}), '2026-12-28', today), { startDate: '2026-12-28' });
  assert.deepEqual(startPatch(task({ startDate: today }), '', today), { startDate: '' });
});

test('Nichts verschwindet: nach jeder Folge von Änderungen steht jede offene Aufgabe in genau einer Gruppe ihrer Liste', () => {
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const day = () => ['', addDays(today, rnd(30) - 15)][rnd(3) ? 1 : 0];
  const lists = ['inbox', 'next', 'waiting', 'someday'];
  for (let run = 0; run < 3000; run++) {
    let t = task({ status: lists[rnd(4)], startDate: day(), dueDate: day(), ...(rnd(2) ? { isFocus: true, focusDate: addDays(today, rnd(9) - 4) } : {}) });
    if (rnd(4) === 0) t = { ...t, hasRecurrence: true, rrule: 'FREQ=WEEKLY', startDate: t.startDate || (t.dueDate ? '' : today) };
    let on = today;
    for (let i = 0; i < 6; i++) {
      const before = t;
      const act = rnd(7);
      const target = addDays(on, 1 + rnd(10));
      if (act === 0) t = { ...t, ...movePatch(t, target, on) };
      if (act === 1) t = { ...t, ...startPatch(t, day() || on, on) };
      if (act === 2) t = { ...t, ...importantPatch(t, on) };
      if (act === 3) t = { ...t, ...tomorrowPatch(t, on) };
      if (act === 4) t = { ...t, ...parkPatch(t, on) };
      if (act === 5) t = { ...t, isFocus: false, focusDate: '' };
      if (act === 6) on = addDays(on, 1 + rnd(3));
      const where = `${JSON.stringify(before)} act ${act} on ${on}`;
      if (act !== 4) assert.equal(t.dueDate, before.dueDate, `Fällig bleibt: ${where}`);
      if (act !== 4) assert.equal(t.status, before.status, `Liste bleibt: ${where}`);
      assert.equal(groupTasks([t], on).flatMap((g) => g.tasks).length, 1, where);
      // Auf „Heute“ genau dann, wenn begonnen, fällig oder wichtig, und nie doppelt
      const waits = Boolean(t.startDate && t.startDate > on);
      const expected = !waits && Boolean(t.startDate || (t.dueDate && t.dueDate <= on) || (t.isFocus && t.focusDate <= on));
      const shown = openOnToday([t], on).length + (isActiveFocusToday(t, on) ? 1 : 0);
      assert.equal(shown, expected ? 1 : 0, where);
      // Was noch startet, steht am Starttag unter „Nächste Tage“
      if (waits) assert.equal(tasksOnDay([t], t.startDate).length, 1, where);
      if (act === 2) assert.equal(isActiveFocusToday(t, on), true, where);
      if (act === 3) assert.equal(isActiveFocusToday(t, addDays(on, 1)), true, where);
      if (act === 0) assert.equal(isDeferred(t, on), true, where);
    }
  }
});

test('Frühere Felder werden zu Zeilen der Beschreibung, einmal und ohne Verlust', () => {
  const old = { waitingFor: 'Anna', whenWhere: 'nach dem Essen', planB: 'abends', timeSlot: 'morning' };
  const text = 'Erste Zeile\n\nWartet auf: Anna\nWann und wo: nach dem Essen\nFalls etwas dazwischenkommt: abends\nTageszeit: Vormittag';
  assert.equal(foldOldFields('Erste Zeile', old), text);
  assert.equal(foldOldFields(text, old), text, 'noch einmal gelesen kommt nichts dazu');
  assert.equal(foldOldFields('', { waitingFor: 'Anna' }), 'Wartet auf: Anna');
  assert.equal(foldOldFields('bleibt  ', {}), 'bleibt  ');
  assert.equal(hasOldFields(old), true);
  assert.equal(hasOldFields({ waitingFor: '' }), false);
  const ics = ['BEGIN:VCALENDAR', 'BEGIN:VTODO', 'UID:u', 'SUMMARY:x', 'DESCRIPTION:Erste Zeile', 'CATEGORIES:@leicht,Uni', 'X-KLARHEIT-WAITING-FOR:Anna\\, Ben', 'X-KLARHEIT-DEFER-COUNT:3', 'END:VTODO', 'END:VCALENDAR'].join('\r\n');
  const read = parseVtodoToTask(ics, { listStatus: 'waiting' });
  assert.equal(read.details, 'Erste Zeile\n\nWartet auf: Anna, Ben');
  assert.deepEqual(read.otherCategories, ['@leicht', 'Uni'], 'Schlagwörter bleiben Schlagwörter');
  const written = serializeTaskToVtodoIcs(read);
  assert.doesNotMatch(written, /X-KLARHEIT-(WAITING|DEFER)/);
  assert.match(written, /CATEGORIES:@leicht,Uni/);
  assert.equal(parseVtodoToTask(written, { listStatus: 'waiting' }).details, read.details);
});

test('Suche: alle Wörter, ohne Umlaut-Sorgen, Offenes und Treffer im Titel zuerst', () => {
  const list = [
    task({ id: 'fertig', title: 'Müll raus', status: 'done', completedAt: '2026-12-01' }),
    task({ id: 'text', title: 'Keller', details: 'Alten Mull wegbringen' }),
    task({ id: 'titel', title: 'Müll trennen' }),
    task({ id: 'p', title: 'Umzug', status: 'projects' }),
    task({ id: 'im projekt', title: 'Kartons', projectId: 'p' })
  ];
  assert.deepEqual(searchTasks(list, 'mull').map((t) => t.id), ['titel', 'text', 'fertig']);
  assert.deepEqual(searchTasks(list, 'umzug kart').map((t) => t.id), ['im projekt']);
  assert.deepEqual(searchTasks(list, '  '), []);
});

test('Aufgaben ohne eigenes „Fällig“ zeigen das ihres Projekts', () => {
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
  assert.deepEqual(list('2027-02-15').sort(byDate).slice(0, 1).map((t) => t.id), ['eigene']);
  // Am Zieltag steht das Projekt auf „Heute“, nicht zusätzlich jeder Schritt
  assert.deepEqual(openOnToday(list(today), today).map((x) => x.task.id), ['p']);
  assert.doesNotMatch(serializeTaskToVtodoIcs(list('2027-02-15')[1]), /DUE/);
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
  assert.deepEqual([moved.dueDate, moved.startDate], [today, '2026-12-24']);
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
