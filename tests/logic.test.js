import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeNextRecurrence, parseVtodoToTask, serializeTaskToVtodoIcs, parseVevents, serializeEventToVeventIcs } from '../src/utils/caldav.js';
import { addDays, movePatch, startPatch, importantPatch, importantText, planPatch, planWeekDays, suggestDays, importantDay, parkPatch, projectPatch, projectText, whenPatch, isDeferred, withGoalDates, isActiveFocusToday, isUpcomingFocus, deadlineOf, byDate, eventTimeState, calcBookedMinutes, formatTimeRange, buildDays } from '../src/utils/dates.js';
import { groupTasks, nextOnToday, onDay, pageTasks, restingDays, suggestions, tasksOnDay, tidyGroups, whenOf } from '../src/utils/today.js';
import { movedText } from '../src/utils/why.js';
import { eventsByDay, withEndDate } from '../src/utils/events.js';
import { mergeEdits, TASK_FIELDS } from '../src/utils/merge.js';
import { searchTasks } from '../src/utils/search.js';
import { foldOldFields, hasOldFields, liftWhenWhere } from '../src/utils/caldav.js';

const today = '2026-12-22'; // Dienstag
const task = (t) => ({ id: t.title || 'x', title: 'x', status: 'next', originList: t.status || 'next', dueDate: '', startDate: '', isFocus: false, focusDate: '', ...t });
const next = (rrule, dates, on = today) => computeNextRecurrence(task({ hasRecurrence: true, rrule, ...dates }), on);

// --- Was auf „Heute“ steht ---

const onToday = (list, day = today) => list.filter((t) => onDay(t, day)).map((t) => t.id);

test('„Heute“: Ausgesuchtes und von selbst nur Frist an diesem Tag, fester Tag und Wiederholung, Fristen zuerst', () => {
  const titles = pageTasks(
    [
      task({ title: 'fester Tag', startDate: today }),
      task({ title: 'fester Tag war gestern', startDate: '2026-12-21' }),
      task({ title: 'monatlich am 22.', startDate: '2026-11-22', hasRecurrence: true, rrule: 'FREQ=MONTHLY' }),
      task({ title: 'monatlich am 1.', startDate: '2026-12-01', hasRecurrence: true, rrule: 'FREQ=MONTHLY' }),
      task({ title: 'morgen', startDate: '2026-12-23' }),
      task({ title: 'Frist war', dueDate: '2026-12-10' }),
      task({ title: 'Frist heute', dueDate: today, startDate: '2026-12-15' }),
      task({ title: 'Frist heute und ausgesucht', dueDate: today, isFocus: true, focusDate: today }),
      task({ title: 'gestern ausgesucht', isFocus: true, focusDate: '2026-12-21' }),
      task({ title: 'wartet, nachfragen', status: 'waiting', startDate: today }),
      task({ title: 'Projekt mit Start', status: 'projects', startDate: today, dueDate: '2027-01-31' }),
      task({ title: 'Projekt mit Frist', status: 'projects', dueDate: today }),
      task({ title: 'Irgendwann', status: 'someday', dueDate: today }),
      task({ title: 'erledigt', dueDate: today, status: 'done' }),
      task({ title: 'weggelegt', dueDate: today, skipped: [today] }),
      task({ title: 'ohne Datum' })
    ],
    today
  ).map((t) => t.title);
  assert.deepEqual(titles, ['Frist heute', 'Frist heute und ausgesucht', 'Projekt mit Frist', 'fester Tag', 'wartet, nachfragen', 'monatlich am 22.']);
});

test('„Anderer Tag“ ändert nur den festen Tag: Die Frist bleibt, ausgesucht ist sie nicht mehr', () => {
  assert.deepEqual(movePatch(task({ startDate: today }), '2026-12-28'), { startDate: '2026-12-28' });
  const late = task({ dueDate: '2026-12-20', isFocus: true, focusDate: today });
  const moved = { ...late, ...movePatch(late, '2026-12-28') };
  assert.deepEqual([moved.dueDate, moved.startDate, moved.isFocus], ['2026-12-20', '2026-12-28', false]);
  for (let i = 0; i < 20; i++) assert.equal(onDay(moved, addDays(today, i)), i === 6, 'genau an dem einen Tag');
  assert.equal(movedText(late, '2026-12-28', today), 'Kommt am Mo., 28. Dez. auf „Heute“, die Frist bleibt 20. Dez.');
  assert.equal(movedText(task({ startDate: today }), '2026-12-23', today), 'Kommt morgen auf „Heute“');
  assert.equal(movedText(task({ startDate: today, hasRecurrence: true }), '2026-12-23', today), 'Kommt morgen auf „Heute“, nur dieses Mal');
});

test('„Irgendwann“ steht nie auf „Heute“ und verliert nichts; wird es ausgesucht, liegt es wieder in der Liste', () => {
  const late = task({ dueDate: '2026-12-20', startDate: '2026-12-01', isFocus: true, focusDate: today });
  const parked = { ...late, ...parkPatch() };
  assert.deepEqual([parked.status, parked.startDate, parked.dueDate, parked.isFocus], ['someday', '2026-12-01', '2026-12-20', false]);
  assert.deepEqual(onToday([{ ...parked, dueDate: today }]), []);
  assert.deepEqual(tasksOnDay([{ ...parked, dueDate: '2026-12-24' }], '2026-12-24'), []);
  const awake = { ...parked, ...importantPatch(parked, today) };
  assert.deepEqual([awake.status, isActiveFocusToday(awake, today)], ['next', true]);
  assert.equal(importantText(parked, today), 'Für heute ausgesucht, nicht mehr in „Irgendwann“');
  assert.equal(planPatch(parked, '2026-12-24', today).status, 'next');
});

test('Aussuchen lässt festen Tag und Frist stehen, auch wenn der feste Tag erst noch kommt', () => {
  const running = task({ startDate: '2026-12-01', dueDate: '2027-01-31' });
  assert.deepEqual(importantPatch(running, today), { isFocus: true, focusDate: today });
  assert.deepEqual(planPatch(running, addDays(today, 1), today), { isFocus: true, focusDate: '2026-12-23' });
  const later = task({ startDate: '2027-01-05', dueDate: '2027-01-31' });
  const now = { ...later, ...importantPatch(later, today) };
  assert.deepEqual([now.startDate, now.dueDate, isActiveFocusToday(now, today)], ['2027-01-05', '2027-01-31', true]);
  assert.equal(importantText(later, today), 'Für heute ausgesucht');
  // Blieb sie offen, wird sie einmal vorgeschlagen und kommt trotzdem an ihrem Tag
  const next = addDays(today, 1);
  assert.deepEqual(suggestions([now], next).map((x) => x.left), [today]);
  assert.deepEqual(suggestions([now], addDays(today, 2)), []);
  assert.equal(nextOnToday(now, next), '2027-01-05');
  // „Morgen“ und dann „Morgen nicht“: alles wie vorher
  assert.deepEqual({ ...later, ...planPatch(later, next, today), isFocus: false, focusDate: '' }, later);
  assert.equal(importantText(running, today), 'Für heute ausgesucht');
});

test('Serie mit Frist: „Anderer Tag“ und Aussuchen ändern weder Frist noch Vorlauf, der feste Tag in der Aufgabe schon', () => {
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
    (t) => planPatch(t, addDays(today, 1), today)
  ])
    assert.deepEqual(after(change), ['2026-12-28', '2026-12-31']);
  assert.deepEqual(after((t) => startPatch(t, '2026-12-22', today)), ['2026-12-29', '2026-12-31'], 'ab jetzt zwei Tage vorher');
  assert.deepEqual(after((t) => ({ series: '2026-12-24/2026-12-24/3', startDate: '2026-12-26', ...startPatch({ ...t, series: '2026-12-24/2026-12-24/3' }, '2026-12-23', today) })), ['2026-12-30', '2026-12-31'], 'nach einmal Verschieben gilt der neue Start');
});

test('Serie ohne Frist: „Anderer Tag“ gilt einmal, der feste Tag in der Aufgabe für immer', () => {
  const serie = task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', startDate: '2026-12-22' }); // dienstags
  const next = (t) => computeNextRecurrence(t, today).startDate;
  assert.equal(next({ ...serie, ...movePatch(serie, '2026-12-23', today) }), '2026-12-29');
  assert.equal(next({ ...serie, ...startPatch(serie, '2026-12-23', today) }), '2026-12-30');
});

test('Fester Tag geändert: ausgesucht kann sie nicht für früher sein', () => {
  const chosen = task({ isFocus: true, focusDate: today });
  const later = { ...chosen, ...startPatch(chosen, '2026-12-28', today) };
  assert.deepEqual([later.focusDate, isUpcomingFocus(later, today), isActiveFocusToday(later, today)], ['2026-12-28', true, false]);
  const back = { ...later, ...startPatch(later, today, today) };
  assert.equal(isActiveFocusToday(back, today), true);
  assert.deepEqual(startPatch(task({}), '2026-12-28', today), { startDate: '2026-12-28' });
  assert.deepEqual(startPatch(task({ startDate: today }), '', today), { startDate: '' });
});

test('„Wann“ hat genau eine Antwort, und was man wählt, steht danach da', () => {
  const tomorrow = addDays(today, 1);
  const set = (t, value, day = today) => ({ ...t, ...whenPatch(t, value, { today, day }) });
  const start = [
    task({}),
    task({ isFocus: true, focusDate: today }),
    task({ startDate: '2026-12-28', dueDate: '2026-12-31' }),
    task({ isFocus: true, focusDate: '2026-12-24', startDate: '2026-12-28' }),
    task({ status: 'someday', startDate: '2026-12-28' }),
    task({ status: 'waiting', startDate: '2026-12-01' }),
    task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', startDate: '2026-12-22', dueDate: '2026-12-24' }),
    task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', startDate: '2026-12-01' }),
    task({ hasRecurrence: true, rrule: 'FREQ=WEEKLY', startDate: today, skipped: [today] })
  ];
  for (const t of start)
    for (const day of [today, tomorrow])
      for (const value of [today, tomorrow, '2026-12-30', 'someday', '']) {
        const after = set(t, value, day);
        const where = JSON.stringify([t, value, day]);
        assert.equal(whenOf(after, today), value, where);
        assert.equal(after.dueDate, t.dueDate, where);
        if (value && value !== 'someday') {
          assert.equal(onDay(after, value), true, where);
          assert.notEqual(after.status, 'someday', where);
        }
        if (t.status === 'waiting' && value !== 'someday') assert.equal(after.status, 'waiting', where);
        if (value === 'someday') for (let i = 0; i < 20; i++) assert.equal(onDay(after, addDays(today, i)), false, where);
      }
  // Heute ausgesucht, der spätere Tag bleibt; „kein Tag“ nimmt beides weg
  const both = set(task({ startDate: '2026-12-28' }), today);
  assert.deepEqual([both.startDate, nextOnToday(both, tomorrow)], ['2026-12-28', '2026-12-28']);
  assert.deepEqual([set(both, '').startDate, set(both, '').isFocus], ['', false]);
});

test('„Wann“ bei einer Serie ist das nächste Mal', () => {
  const weekly = { hasRecurrence: true, rrule: 'FREQ=WEEKLY' };
  const in7 = addDays(today, 7);
  assert.equal(whenOf(task({ ...weekly, startDate: today }), today), today);
  assert.equal(whenOf(task({ ...weekly, startDate: today, skipped: [today] }), today), in7, 'heute weggelegt');
  assert.equal(whenOf(task({ ...weekly, startDate: addDays(today, -10) }), today), addDays(today, 4), 'das letzte Mal verpasst');
  // Mit Frist steht der Tag nur für dieses Mal: weggelegt hat sie keinen mehr, die Frist steht darunter
  assert.equal(whenOf(task({ ...weekly, startDate: today, dueDate: addDays(today, 3), skipped: [today] }), today), '');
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
      const act = rnd(8);
      const target = addDays(on, 1 + rnd(10));
      if (act === 0) t = { ...t, ...movePatch(t, target, on) };
      if (act === 1) t = { ...t, ...startPatch(t, day() || on, on) };
      if (act === 2) t = { ...t, ...importantPatch(t, on) };
      if (act === 3) t = { ...t, ...planPatch(t, addDays(on, 1), on) };
      if (act === 4) t = { ...t, ...parkPatch() };
      if (act === 5) t = { ...t, isFocus: false, focusDate: '' };
      if (act === 6) on = addDays(on, 1 + rnd(3));
      const planned = addDays(on, rnd(7));
      if (act === 7) t = { ...t, ...planPatch(t, planned, on) };
      const where = `${JSON.stringify(before)} act ${act} on ${on}`;
      assert.equal(t.dueDate, before.dueDate, `Frist bleibt: ${where}`);
      const wakes = before.status === 'someday' && [2, 3, 7].includes(act);
      if (act !== 4) assert.equal(t.status, wakes ? 'next' : before.status, `Liste bleibt: ${where}`);
      assert.equal(groupTasks([t], on).flatMap((g) => g.tasks).length, 1, where);
      // Kommt ihr Tag erst noch, steht sie dann auf „Heute“ und vorher nicht in der Vorschau
      const comes = nextOnToday(t, on);
      if (comes && comes > on) assert.equal(tasksOnDay([t], comes, on).length, 1, where);
      if (t.status === 'someday' && !t.isFocus) assert.equal(comes, '', where);
      if (act === 2) assert.equal(isActiveFocusToday(t, on), true, where);
      if (act === 3) assert.equal(isActiveFocusToday(t, addDays(on, 1)), true, where);
      if (act === 0) assert.equal(isDeferred(t, on), true, where);
      if (act === 7) {
        assert.equal(importantDay(t, on), planned, where);
        assert.equal(isActiveFocusToday(t, planned), true, `am geplanten Tag ausgesucht: ${where}`);
        assert.ok(t.startDate === before.startDate || (before.startDate > planned && t.startDate === planned), `Fester Tag rückt nur vor: ${where}`);
      }
    }
  }
});

test('Frühere Felder werden zu Zeilen der Beschreibung, einmal und ohne Verlust', () => {
  const old = { waitingFor: 'Anna', planB: 'abends', timeSlot: 'morning' };
  const text = 'Erste Zeile\n\nWartet auf: Anna\nFalls etwas dazwischenkommt: abends\nTageszeit: Vormittag';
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

test('„Wann und wo“: eigenes Feld, hin und zurück, und aus der Beschreibung zurückgeholt', () => {
  const lift = (details, whenWhere = '') => liftWhenWhere({ details, whenWhere });
  assert.deepEqual(lift('Erste Zeile\n\nWann und wo: nach dem Essen'), { details: 'Erste Zeile', whenWhere: 'nach dem Essen' });
  assert.deepEqual(lift('A\n\nWartet auf: Anna\nWann und wo: abends\nFalls etwas dazwischenkommt: morgens'), { details: 'A\n\nWartet auf: Anna\nFalls etwas dazwischenkommt: morgens', whenWhere: 'abends' });
  assert.deepEqual(lift('Wann und wo: abends'), { details: '', whenWhere: 'abends' });
  assert.deepEqual(lift('Wann und wo: alt', 'neu'), { details: 'Wann und wo: alt', whenWhere: 'neu' }, 'nichts überschreiben');
  for (const text of ['', 'Wann und wo:', 'Ich frage: Wann und wo: egal', 'x\n\n\ny ']) assert.deepEqual(lift(text), { details: text, whenWhere: '' });
  const once = lift('A\n\nWann und wo: abends');
  assert.deepEqual(lift(once.details, once.whenWhere), once, 'zweimal ist wie einmal');

  const ics = serializeTaskToVtodoIcs(task({ uid: 'u', details: 'A', whenWhere: 'nach dem Essen, Küche; Tisch' }));
  const back = parseVtodoToTask(ics, { listStatus: 'next' });
  assert.deepEqual([back.details, back.whenWhere], ['A', 'nach dem Essen, Küche; Tisch']);
  assert.doesNotMatch(serializeTaskToVtodoIcs({ ...back, whenWhere: '' }), /WHEN-WHERE/, 'geleert ist weg');
  // Von der kurzen Zwischenfassung geschrieben: die Zeile steht in der Beschreibung
  const between = parseVtodoToTask(serializeTaskToVtodoIcs(task({ uid: 'u', details: 'A\n\nWann und wo: abends' })), { listStatus: 'next' });
  assert.deepEqual([between.details, between.whenWhere], ['A', 'abends']);
  const merged = mergeEdits(TASK_FIELDS, back, { ...back, whenWhere: 'abends' }, { ...back, details: 'B' });
  assert.deepEqual([merged.details, merged.whenWhere], ['B', 'abends']);
  assert.deepEqual(searchTasks([back], 'kuche').length, 1);
});

test('Woche planen: bei gleicher Frist den einzigen möglichen Tag freihalten', () => {
  const mo = '2026-12-21';
  const di = '2026-12-22';
  const fixed = ['a', 'b', 'c'].map((id) => task({ id, startDate: di, dueDate: di }));
  for (const date of [{ dueDate: di }, { goalDate: di }]) {
    const flexible = task({ id: 'frei', ...date });
    const plan = suggestDays([flexible, ...fixed], planWeekDays(mo), { today: mo, booked: { [mo]: 60 } });
    assert.deepEqual(plan, { frei: mo, a: di, b: di, c: di });
  }
});

test('Woche planen: Tage, Vorschlag und Grenze von drei am Tag', () => {
  assert.deepEqual([planWeekDays(today)[0], planWeekDays(today).at(-1)], [today, '2026-12-27']);
  for (const weekend of ['2026-12-26', '2026-12-27']) assert.deepEqual([planWeekDays(weekend)[0], planWeekDays(weekend).length], ['2026-12-28', 7]);
  const week = planWeekDays(today);
  const suggest = (list, booked = {}) => suggestDays(list, week, { today, booked });
  const days = suggest(
    [
      task({ id: 'egal' }),
      task({ id: 'fällig morgen', dueDate: '2026-12-23' }),
      task({ id: 'startet Fr', startDate: '2026-12-25' }),
      task({ id: 'steht schon', isFocus: true, focusDate: '2026-12-24' }),
      task({ id: 'überfällig', dueDate: '2026-12-01' })
    ],
    { [today]: 60 }
  );
  assert.equal(days['steht schon'], '2026-12-24', 'was einen Tag hat, behält ihn');
  assert.equal(days['überfällig'], today, 'überfällig so früh wie möglich');
  assert.equal(days['fällig morgen'], '2026-12-23');
  assert.ok(days['startet Fr'] >= '2026-12-25');
  let seed = 3;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let run = 0; run < 1000; run++) {
    const list = Array.from({ length: rnd(18) + 1 }, (_, i) => task({ id: `${i}`, dueDate: rnd(2) ? addDays(today, rnd(14) - 4) : '', startDate: rnd(3) ? '' : addDays(today, rnd(10) - 3) }));
    const plan = suggest(list, Object.fromEntries(week.map((d) => [d, rnd(500)])));
    const load = Object.values(plan).reduce((sum, d) => ({ ...sum, [d]: (sum[d] || 0) + 1 }), {});
    assert.deepEqual(Object.keys(plan).length, list.length);
    assert.ok(Object.keys(load).every((d) => week.includes(d)) && Math.max(...Object.values(load)) <= 3, JSON.stringify(plan));
  }
});

test('Aufräumen: nur was eine Entscheidung braucht, jedes höchstens einmal, und jede Antwort erledigt es', () => {
  const old = { updatedAt: '2026-11-01' };
  const fresh = { updatedAt: today };
  const ids = (list) => {
    const g = tidyGroups(list, today);
    return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((x) => (x.project || x).id)]));
  };
  const list = [
    task({ id: 'eingang', status: 'inbox', ...fresh }),
    task({ id: 'eingang alt', status: 'inbox', ...old }),
    task({ id: 'jede Woche', startDate: '2026-12-21', hasRecurrence: true, rrule: 'FREQ=WEEKLY', ...old }),
    task({ id: 'alt', ...old }),
    task({ id: 'neu', ...fresh }),
    task({ id: 'alt, Frist kommt', dueDate: '2027-01-10', ...old }),
    task({ id: 'überfällig', dueDate: '2026-12-20', ...fresh }),
    task({ id: 'überfällig, verschoben', dueDate: '2026-12-20', startDate: '2026-12-24', ...fresh }),
    task({ id: 'überfällig, heute wichtig', dueDate: '2026-12-20', isFocus: true, focusDate: today, ...fresh }),
    task({ id: 'alt, Do. wichtig', isFocus: true, focusDate: '2026-12-24', ...old }),
    task({ id: 'wartet lange', status: 'waiting', ...old }),
    task({ id: 'wartet neu', status: 'waiting', ...fresh }),
    task({ id: 'wartet überfällig', status: 'waiting', dueDate: '2026-12-01', ...old }),
    task({ id: 'idee', status: 'someday', ...old }),
    task({ id: 'idee mit Frist', status: 'someday', dueDate: '2026-12-30', updatedAt: '2026-12-15' }),
    task({ id: 'idee neu', status: 'someday', dueDate: '2027-06-30', ...fresh }),
    task({ id: 'P leer', status: 'projects', ...fresh }),
    task({ id: 'P läuft', status: 'projects', ...old }),
    task({ id: 's1', projectId: 'P läuft', ...fresh }),
    task({ id: 'P ruht', status: 'projects', ...old }),
    task({ id: 's2', projectId: 'P ruht', dueDate: '2027-02-01', ...old }),
    task({ id: 'fertig', status: 'done', ...old })
  ];
  assert.deepEqual(ids(list), {
    lying: ['wartet überfällig', 'überfällig', 'eingang alt', 'alt'],
    projects: ['P leer', 'P ruht'],
    waiting: ['wartet lange'],
    someday: ['idee mit Frist', 'idee']
  });
  const gone = (t, patch) => assert.equal(Object.values(ids([{ ...t, ...patch, updatedAt: today }])).flat().length, 0, `${t.id} ${JSON.stringify(patch)}`);
  const by = (id) => list.find((t) => t.id === id);
  for (const id of ['alt', 'wartet lange', 'idee', 'idee mit Frist']) gone(by(id), {}); // Behalten
  for (const id of ['alt', 'überfällig', 'wartet lange', 'wartet überfällig']) gone(by(id), movePatch(by(id), '2026-12-23', today)); // Verschieben
  for (const id of ['alt', 'überfällig', 'wartet überfällig']) gone(by(id), parkPatch()); // Irgendwann
  for (const id of ['wartet lange', 'idee']) gone(by(id), { status: 'next' }); // Zu tun
  assert.equal(restingDays({ createdAt: '2026-12-20' }, today), 2);
});

test('Für einen Tag eingeplant heißt: kommt von selbst', () => {
  const planned = task({ isFocus: true, focusDate: '2026-12-24' });
  assert.deepEqual(groupTasks([planned], today).map((g) => g.id), ['comes']);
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

test('Aufgaben ohne eigene Frist zeigen die ihres Projekts', () => {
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
  assert.deepEqual(onToday(list(today)), ['p']);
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

test('Zusammenführen: gleiche Stelle geändert, dann gilt das hier; ausgesucht und Tag bleiben ein Paar', () => {
  const base = task({ title: 'A' });
  const merged = mergeEdits(TASK_FIELDS, base, { ...base, title: 'hier', isFocus: true, focusDate: today }, { ...base, title: 'dort', details: 'dort', status: 'done', completedAt: today });
  assert.deepEqual([merged.title, merged.details, merged.isFocus, merged.focusDate, merged.status], ['hier', 'dort', true, today, 'done']);
});

test('Projekt: nimmt keine Angaben mit, die man dort nicht sieht; seine Frist gilt immer', () => {
  const important = task({ title: 'Umzug', startDate: '2026-12-28', dueDate: today, isFocus: true, focusDate: today, hasRecurrence: true, rrule: 'FREQ=DAILY', projectId: 'p' });
  const project = { ...important, ...projectPatch() };
  assert.equal(isActiveFocusToday(project, today), false, 'belegt keinen Platz auf „Heute“');
  assert.deepEqual([project.startDate, project.rrule, project.projectId, project.dueDate], ['', '', '', today]);
  assert.equal(projectText(important), 'Ist jetzt ein Projekt, ohne Tag und Wiederholung');
  assert.equal(projectText(task({})), 'Ist jetzt ein Projekt');
  // Aus Tasks.org kann ein Projekt trotzdem einen Start haben: Er versteckt die Frist nicht
  const other = task({ status: 'projects', startDate: '2026-12-28', dueDate: today });
  assert.equal(onToday([other]).length, 1);
  assert.equal(tasksOnDay([other], '2026-12-28').length, 0);
});
