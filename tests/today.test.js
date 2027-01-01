import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYS_AHEAD, addDays, deadlineOf, importantPatch, movePatch, parkPatch, tomorrowPatch, withGoalDates } from '../src/utils/dates.js';
import { MAX_PICKED, SUGGESTED, addSkip, anyDue, calendarDays, comingUp, groupTasks, leftFrom, listByProject, onDay, plannedLater, suggestions, withSkips } from '../src/utils/today.js';

const today = '2026-12-14'; // Montag
const yesterday = '2026-12-13';
const task = (id, fields = {}) => ({ id, title: id, status: 'next', isFocus: false, focusDate: '', startDate: '', dueDate: '', createdAt: '2026-11-01', ...fields });
const ids = (list, day = today, since) => suggestions(list, day, since).map(({ task: t }) => t.id);

test('Jeder Tag fängt frisch an: Was offen blieb, wird genau einmal vorgeschlagen und steht nicht mehr da', () => {
  const picked = task('ausgesucht', { isFocus: true, focusDate: yesterday });
  const fixed = task('fester Tag', { startDate: yesterday });
  for (const t of [picked, fixed]) {
    assert.equal(onDay(t, yesterday), true);
    assert.equal(onDay(t, today), false, 'heute nicht mehr von selbst');
    assert.equal(leftFrom(t, today), yesterday);
    assert.equal(leftFrom(t, addDays(today, 1)), '', 'übermorgen nicht noch einmal');
  }
  assert.deepEqual(suggestions([task('alt'), picked, fixed], today).map((x) => [x.task.id, x.left]).slice(0, 2), [['ausgesucht', yesterday], ['fester Tag', yesterday]]);
});

test('War die App ein paar Tage zu, zählt der letzte Tag, an dem sie offen war', () => {
  const t = task('Freitag', { isFocus: true, focusDate: '2026-12-11' });
  assert.equal(leftFrom(t, today), '');
  assert.equal(leftFrom(t, today, '2026-12-11'), '2026-12-11');
  assert.equal(leftFrom(task('lange her', { isFocus: true, focusDate: '2026-10-01' }), today, '2026-10-01'), '', 'nach einer langen Pause kein Berg');
});

test('„Heute nicht“: heute weg, morgen einmal oben, danach still in der Liste', () => {
  const list = [task('a', { dueDate: today }), task('b')];
  const skipped = addSkip({}, 'a', today, today);
  const [a, b] = withSkips(list, skipped);
  assert.equal(b, list[1], 'unberührt bleibt dasselbe Objekt');
  assert.equal(list[0].skipped, undefined, 'gespeichert wird es nicht an der Aufgabe');
  assert.equal(onDay(a, today), false);
  assert.deepEqual(groupTasks([a], today).map((g) => g.id), ['due'], 'sie liegt in der Liste');
  assert.ok(!ids([a, b]).includes('a'), 'heute kein Vorschlag mehr');
  const c = withSkips([task('c')], addSkip({}, 'c', today, today))[0];
  assert.deepEqual(suggestions([c], addDays(today, 1))[0], { task: c, left: today });
  assert.equal(suggestions([c], addDays(today, 2))[0].left, '');
  // Alte Tage fallen weg, damit die Einstellungen nicht wachsen
  assert.deepEqual(Object.keys(addSkip({ '2026-11-01': ['x'], [yesterday]: ['y'] }, 'a', today, today)), [yesterday, today]);
});

test('Eben Aufgeschriebenes steht in der Liste ganz oben, auch nach dem Abgleich', () => {
  const at = (id, time) => task(id, { createdAt: today, rawIcs: `BEGIN:VTODO\r\nCREATED:20261214T${time}Z\r\nEND:VTODO` });
  const list = [at('morgens', '060000'), at('mittags', '110000'), task('noch nicht oben', { createdAt: today }), task('alt'), at('vormittags', '090000')];
  assert.deepEqual(groupTasks(list, today)[0].tasks.map((t) => t.id), ['noch nicht oben', 'mittags', 'vormittags', 'morgens', 'alt']);
});

test('Reihenfolge: offen geblieben, nahe Fristen, Neues, dann der Rest', () => {
  const list = [
    task('rest'),
    task('neu', { createdAt: today }),
    task('Frist in drei Tagen', { dueDate: '2026-12-17' }),
    task('Frist war', { dueDate: '2026-12-10' }),
    task('Frist im Januar', { dueDate: '2027-01-20' }),
    ...['1', '2', '3', '4'].map((n) => task(`offen ${n}`, { isFocus: true, focusDate: yesterday }))
  ];
  const order = ids(list);
  assert.deepEqual(order.slice(0, 7), ['offen 1', 'offen 2', 'offen 3', 'Frist war', 'Frist in drei Tagen', 'offen 4', 'neu']);
  assert.deepEqual(order.slice(7).sort(), ['Frist im Januar', 'rest']);
});

test('Nicht vorgeschlagen wird, was von selbst kommt, einen Tag hat, weggelegt ist oder nicht dran sein kann', () => {
  const list = [
    task('steht schon da', { dueDate: today }),
    task('ausgesucht', { isFocus: true, focusDate: today }),
    task('kommt am Mittwoch', { startDate: '2026-12-16' }),
    task('kommt am Mittwoch, Frist Freitag', { startDate: '2026-12-16', dueDate: '2026-12-18' }),
    task('für morgen ausgesucht', { isFocus: true, focusDate: '2026-12-15' }),
    task('jede Woche', { startDate: '2026-12-15', hasRecurrence: true, rrule: 'FREQ=WEEKLY' }),
    task('jede Woche mit Frist', { dueDate: '2026-12-16', hasRecurrence: true, rrule: 'FREQ=WEEKLY' }),
    task('wartet', { status: 'waiting' }),
    task('irgendwann', { status: 'someday' }),
    task('Projekt', { status: 'projects' }),
    task('erledigt', { status: 'done' })
  ];
  assert.deepEqual(ids(list), []);
  assert.deepEqual(ids([task('wartet, Frist naht', { status: 'waiting', dueDate: '2026-12-16' }), task('Eingang', { status: 'inbox' })]), ['wartet, Frist naht', 'Eingang']);
});

test('Nichts bleibt vergessen: jede Aufgabe ohne Tag steht reihum unter den ersten fünf', () => {
  for (const count of [1, 4, 5, 6, 7, 12, 23, 25, 60]) {
    const list = Array.from({ length: count }, (_, i) => task(`t${i}`));
    const seen = new Set();
    for (let d = 0; d < count; d++) for (const id of ids(list, addDays(today, d)).slice(0, SUGGESTED)) seen.add(id);
    assert.equal(seen.size, count, `${count} Aufgaben`);
    assert.equal(ids(list).length, count, 'mit „Andere zeigen“ erreicht man alle');
  }
});

test('Ein halbes Jahr gespielt: keine verschwindet, keine steht doppelt, und „Heute“ wächst nie an', () => {
  let seed = 11;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const byId = (list, id, patch) => list.map((t) => (t.id === id ? { ...t, ...patch } : t));
  let list = Array.from({ length: 40 }, (_, i) => task(`t${i}`, { status: ['inbox', 'next', 'waiting'][rnd(3)], dueDate: rnd(3) ? '' : addDays(today, rnd(120) - 5) }));
  let skipped = {};
  let since = yesterday;
  for (let d = 0; d < 180; d++) {
    const day = addDays(today, d);
    const shown = () => withSkips(list, skipped);
    for (const { task: t } of suggestions(shown(), day, since).slice(0, SUGGESTED).slice(0, rnd(MAX_PICKED + 1))) list = byId(list, t.id, importantPatch(t, day));
    for (const t of shown()) {
      if (!onDay(t, day)) continue;
      const act = rnd(6);
      if (act === 0) list = byId(list, t.id, { status: 'done' });
      if (act === 1) {
        list = byId(list, t.id, { isFocus: false, focusDate: '' });
        skipped = addSkip(skipped, t.id, day, day);
      }
      if (act === 2) list = byId(list, t.id, movePatch(t, addDays(day, 1 + rnd(9))));
      if (act === 3 && rnd(3) === 0) list = byId(list, t.id, parkPatch());
      if (act === 4) list = byId(list, t.id, tomorrowPatch(t, day));
    }
    const open = shown().filter((t) => t.status !== 'done');
    const groups = groupTasks(open, day);
    assert.equal(groups.flatMap((g) => g.tasks).length, open.length, day);
    assert.equal(new Set(groups.flatMap((g) => g.tasks.map((t) => t.id))).size, open.length, day);
    for (const { task: t } of suggestions(open, day, since)) assert.equal(onDay(t, day), false, `${day} ${t.id} steht schon da`);
    // Alles auf „Heute“ hat dort genau heute etwas zu suchen
    for (const t of open.filter((x) => onDay(x, day))) assert.ok([t.isFocus && t.focusDate, t.startDate, t.dueDate].includes(day), `${day} ${JSON.stringify(t)}`);
    if (rnd(4)) since = day;
  }
});

test('Die Liste: Projekte mit ihren Aufgaben zusammen, jede Aufgabe genau einmal', () => {
  const rows = (list, day = today) => {
    const { due, free } = listByProject(withGoalDates(list), day);
    const show = (r) => (r.project ? `${r.project.id}(${r.steps.map((t) => t.id)})` : r.task.id);
    return [due.map(show), free.map(show)];
  };
  const p = task('P', { status: 'projects', dueDate: addDays(today, 10) });
  const q = task('Q', { status: 'projects' });
  const list = [
    task('früh', { dueDate: addDays(today, 3) }),
    task('spät', { dueDate: addDays(today, 20) }),
    p,
    task('p1', { projectId: 'P' }),
    task('p2', { projectId: 'P' }),
    q,
    task('ohne'),
    task('fremd', { projectId: 'gibt es nicht mehr' })
  ];
  assert.deepEqual(rows(list), [['früh', 'P(p1,p2)', 'spät'], ['ohne', 'fremd', 'Q()']]);
  // Hat eine Aufgabe darin eine frühere Frist, rückt das ganze Projekt dorthin
  assert.deepEqual(rows([...list, task('eilt', { projectId: 'Q', dueDate: addDays(today, 1) })])[0], ['Q(eilt)', 'früh', 'P(p1,p2)', 'spät']);
  // Ausgesucht steht sie auf „Heute“; das Projekt bleibt stehen und nennt sie
  const picked = listByProject([q, task('q1', { projectId: 'Q', isFocus: true, focusDate: today })], today).free[0];
  assert.deepEqual([picked.steps, picked.next.id], [[], 'q1']);
});

test('Zufällige Listen: nichts fehlt, nichts steht doppelt, Fristen der Reihe nach', () => {
  let seed = 5;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) {
    const date = () => (rnd(2) ? '' : addDays(today, rnd(40) - 10));
    const projects = Array.from({ length: rnd(4) }, (_, n) => task(`P${n}`, { status: 'projects', dueDate: date() }));
    const tasks = Array.from({ length: rnd(15) }, (_, n) =>
      task(`t${n}`, {
        status: ['inbox', 'next', 'next', 'waiting', 'someday', 'done'][rnd(6)],
        projectId: rnd(2) ? `P${rnd(4)}` : '',
        dueDate: date(),
        startDate: date(),
        ...(rnd(4) ? {} : { isFocus: true, focusDate: today })
      })
    );
    const all = withGoalDates([...projects, ...tasks]);
    const day = addDays(today, rnd(2));
    const { due, free, comes, waiting, someday } = listByProject(all, day);
    const listed = [...due, ...free].flatMap((r) => (r.project ? r.steps : [r.task]));
    const ids = [...listed, ...comes, ...waiting, ...someday].map((t) => t.id).sort();
    assert.deepEqual(ids, tasks.filter((t) => t.status !== 'done' && !onDay(t, day)).map((t) => t.id).sort());
    assert.deepEqual([...due, ...free].filter((r) => r.project).map((r) => r.project.id).sort(), projects.map((t) => t.id).sort());
    assert.deepEqual(due.map((r) => r.date), due.map((r) => r.date).sort());
    for (const r of [...due, ...free].filter((x) => x.project)) for (const t of r.steps) assert.equal(t.projectId, r.project.id);
    for (const t of due.flatMap((r) => (r.project ? [] : [r.task]))) assert.ok(deadlineOf(t));
  }
});

const event = (title, date, startTime = '10:00') => ({ id: title + date, title, date, startTime, endTime: '', allDay: !startTime });
const rowsOf = (list, { day = today, above, events = [] } = {}) => comingUp(events, list, day, { today, above }).map((r) => `${r.when}: ${r.text} ${r.mark}`);

test('Unter dem Kalender: verstrichene Fristen, morgen, die nächsten Fristen, nichts doppelt', () => {
  const klausur = task('Klausur', { status: 'projects', dueDate: '2026-12-28' });
  assert.deepEqual(rowsOf([klausur, task('alt', { dueDate: '2026-12-10' })]), ['war 10. Dez.: alt due', '28. Dez.: Klausur due']);
  assert.deepEqual(rowsOf([task('heute', { dueDate: today })]), [], 'steht schon auf „Heute“');
  assert.deepEqual(rowsOf([task('weggelegt', { dueDate: today, skipped: [today] })]), ['heute: weggelegt due']);
  assert.deepEqual(rowsOf([task('ausgesucht', { dueDate: '2026-12-10', isFocus: true, focusDate: today })]), []);
  const wed = task('Mittwoch', { dueDate: '2026-12-16' });
  assert.deepEqual([rowsOf([wed]), rowsOf([wed], { above: ['Mittwoch'] })], [['Mi 16: Mittwoch due'], []]);
  // Morgen mit allem, danach nur Fristen
  const list = [task('Bericht', { dueDate: '2026-12-18' }), task('Kuchen', { startDate: '2026-12-15' }), task('Brot', { startDate: '2026-12-15' }), task('Mi fest', { startDate: '2026-12-16' })];
  assert.deepEqual(rowsOf(list, { events: [event('Seminar', '2026-12-15', '08:30'), event('Übung', '2026-12-16')] }), ['Di 15: 8:30\u00a0Seminar event', 'Di 15: Kuchen, Brot fixed', 'Fr 18: Bericht due']);
  // Höchstens zwei Fristen, aber morgen fehlt keine
  const many = (date) => ['a', 'b', 'c'].map((id) => task(id, { dueDate: date }));
  assert.deepEqual([rowsOf(many('2026-12-15')).length, rowsOf(many('2026-12-17')).length], [3, 2]);
  // Hinter viel Verstrichenem steht trotzdem, was als Nächstes kommt: Der Kalender ist zugeklappt
  const late = ['2026-12-08', '2026-12-09', '2026-12-10'].map((dueDate) => task(dueDate, { dueDate }));
  assert.deepEqual(rowsOf([...late, wed]), ['war 8. Dez.: 2026-12-08 due', 'war 9. Dez.: 2026-12-09 due', 'Mi 16: Mittwoch due']);
  // Ist eine Wiederholung das Einzige mit Frist, steht sie da, sonst wäre „Keine weiteren Fristen“ falsch
  assert.deepEqual(rowsOf([task('Blumen', { hasRecurrence: true, rrule: 'FREQ=WEEKLY', dueDate: '2026-12-20' })]), ['So 20: Blumen due']);
  // Eine Wiederholung kommt von selbst, außer sie blieb offen oder ist morgen dran. „Irgendwann“ und Erledigtes nie
  const weekly = { hasRecurrence: true, rrule: 'FREQ=WEEKLY' };
  assert.deepEqual(rowsOf([task('kommt', { ...weekly, dueDate: '2026-12-20' }), task('offen', { ...weekly, dueDate: '2026-12-11' })]), ['war 11. Dez.: offen due']);
  assert.deepEqual(rowsOf([task('Miete', { ...weekly, dueDate: '2026-12-15' })]), ['Di 15: Miete due']);
  assert.deepEqual(rowsOf([task('a', { status: 'someday', dueDate: '2026-12-20' }), task('b', { status: 'done', dueDate: '2026-12-20' })]), []);
  // Gleiche Frist wie das Projekt: eine Zeile
  assert.deepEqual(rowsOf([klausur, task('lernen', { projectId: 'Klausur', dueDate: '2026-12-28' }), task('anmelden', { projectId: 'Klausur', dueDate: '2026-12-20' })]), ['So 20: anmelden due', '28. Dez.: Klausur due']);
  // Nach „Tag abschließen“: Was heute offen blieb, fehlt auf der Seite für morgen nicht, und „heute“ wäre zweideutig
  assert.deepEqual(rowsOf([task('von heute', { dueDate: today })], { day: addDays(today, 1) }), ['Mo 14: von heute due']);
});

test('Kalender: vier Wochen ab Montag, eine Frist geht vor, was heute dran ist, steht darüber', () => {
  const wednesday = '2026-12-16';
  const list = [
    task('Frist', { dueDate: '2026-12-18' }),
    task('fest am selben Tag', { startDate: '2026-12-18' }),
    task('fest', { startDate: '2026-12-21' }),
    task('eingeplant', { isFocus: true, focusDate: '2026-12-22' }),
    task('Prüfung', { status: 'projects', dueDate: '2027-01-08' }),
    task('heute fest', { startDate: wednesday }),
    task('erledigt', { status: 'done', dueDate: '2026-12-23' }),
    task('irgendwann', { status: 'someday', dueDate: '2026-12-24' }),
    task('war', { dueDate: '2026-12-14' })
  ];
  const days = calendarDays([event('Zahnarzt', '2026-12-17'), event('vorbei', '2026-12-15')], list, wednesday, wednesday);
  assert.deepEqual([days.length, days[0].date, days.at(-1).date], [28, '2026-12-14', '2027-01-10']);
  assert.deepEqual(days.filter((d) => d.mark).map((d) => [d.date, d.mark]), [['2026-12-18', 'due'], ['2026-12-21', 'fixed'], ['2026-12-22', 'fixed'], ['2027-01-08', 'due']]);
  assert.deepEqual(days.filter((d) => d.hasEvent).map((d) => d.date), ['2026-12-17']);
  assert.deepEqual(days.filter((d) => d.current).map((d) => d.date), [wednesday]);
  assert.deepEqual(days.filter((d) => !d.opens).map((d) => d.date), ['2026-12-14', '2026-12-15', wednesday]);
  assert.equal(days.find((d) => d.date === '2027-01-01').text, '1.1.');
  assert.equal(days.find((d) => d.date === '2026-12-18').label, 'Fr., 18. Dez., Frist');
  // Jeder Tag im Kalender liegt in dem Zeitraum, für den Termine geladen sind, auch sonntags nach „Tag abschließen“
  for (let i = 0; i < 7; i++) for (const ahead of [0, 1]) {
    const now = addDays(today, i);
    assert.ok(calendarDays([], [], addDays(now, ahead), now).at(-1).date <= addDays(now, DAYS_AHEAD), `${now} ${ahead}`);
  }
});

test('„Nichts fällig“ steht nur da, wenn bis heute wirklich keine Frist offen ist', () => {
  assert.equal(anyDue([task('a'), task('b', { dueDate: '2026-12-15' }), task('c', { status: 'done', dueDate: today })], today), false);
  for (const fields of [{ dueDate: today }, { dueDate: '2026-12-01' }, { dueDate: today, skipped: [today] }, { status: 'projects', dueDate: today }, { status: 'waiting', dueDate: yesterday }])
    assert.equal(anyDue([task('a', fields)], today), true, JSON.stringify(fields));
});

test('Keine Frist fehlt, und beim Aussuchen erreicht man alles', () => {
  let seed = 23;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const date = (none = 2) => (rnd(none) ? '' : addDays(today, rnd(30) - 10));
  for (let i = 0; i < 3000; i++) {
    const projects = Array.from({ length: rnd(4) }, (_, n) => task(`P${n}`, { status: 'projects', dueDate: date() }));
    const list = withGoalDates([
      ...projects,
      ...Array.from({ length: rnd(14) }, (_, n) => {
        const t = task(`t${n}`, { status: ['inbox', 'next', 'next', 'waiting', 'someday', 'done'][rnd(6)], projectId: rnd(2) ? `P${rnd(4)}` : '', dueDate: date(), startDate: date() });
        if (!rnd(4)) Object.assign(t, { isFocus: true, focusDate: addDays(today, rnd(5) - 2) });
        if (!rnd(6)) t.skipped = [today];
        if (!rnd(4) && (t.startDate || t.dueDate)) Object.assign(t, { hasRecurrence: true, rrule: 'FREQ=WEEKLY' });
        return t;
      })
    ]);
    const days = Object.fromEntries(calendarDays([], list, today, today).map((d) => [d.date, d]));
    const rows = comingUp([], list, today, { today });
    const open = list.filter((x) => x.dueDate && !['done', 'someday'].includes(x.status));
    for (const t of open) {
      // Jede kommende Frist im Zeitraum ist gezeichnet, jede verstrichene steht in Worten da oder hinter zwei älteren
      if (t.dueDate >= today && days[t.dueDate] && !t.skipped) assert.equal(days[t.dueDate].mark, 'due', JSON.stringify(t));
      if (t.dueDate < today && !onDay(t, today) && !rows.some((r) => r.task === t)) {
        const sameAsProject = list.some((p) => p.status === 'projects' && p.id === t.projectId && p.dueDate === t.dueDate);
        assert.ok(sameAsProject || rows.filter((r) => r.mark === 'due' && r.date <= t.dueDate).length >= 2, JSON.stringify(t));
      }
    }
    for (const d of Object.values(days).filter((x) => x.mark === 'due')) assert.ok(list.some((t) => t.status !== 'done' && t.dueDate === d.date && onDay(t, d.date)), d.date);
    assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
    assert.deepEqual(rows.map((r) => r.date), rows.map((r) => r.date).sort());
    // Aussuchen: Vorschläge, dann was schon einen Tag hat, nichts doppelt, nichts vergessen
    const offered = [...suggestions(list, today), ...plannedLater(list, today)].map(({ task: t }) => t.id);
    assert.equal(new Set(offered).size, offered.length);
    for (const t of list.filter((x) => ['inbox', 'next'].includes(x.status) && !x.skipped && !onDay(x, today))) assert.ok(offered.includes(t.id), JSON.stringify(t));
    const comes = plannedLater(list, today).map((x) => x.comes);
    assert.ok(comes.every((d) => d > today));
    assert.deepEqual(comes, [...comes].sort());
  }
});
