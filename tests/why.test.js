import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedText, rowInfo, whereNow, whyHere } from '../src/utils/why.js';
import { computeNextRecurrence } from '../src/utils/caldav.js';
import { addDays, dayInWords, importantText, isActiveFocusToday, planPatch } from '../src/utils/dates.js';
import { agenda, groupOf, listByProject, nextOnToday, onDay, overdue, whenOf } from '../src/utils/today.js';

const today = '2026-12-14'; // Montag
const task = (fields = {}) => ({ id: 'a', title: 'x', status: 'next', isFocus: false, focusDate: '', startDate: '', dueDate: '', ...fields });

function random(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const RULES = ['FREQ=DAILY;INTERVAL=3', 'FREQ=WEEKLY', 'FREQ=WEEKLY;BYDAY=MO,TH', 'FREQ=MONTHLY', 'FREQ=WEEKLY;INTERVAL=2'];

/** 'heute' · 'morgen' · 'am Mi., 16. Dez.' */
const inWords = (date) => (/^\D*$/.test(dayInWords(date, today)) ? dayInWords(date, today) : `am ${dayInWords(date, today)}`);

test('„Wann“, „Frist“ und der Satz stimmen: Tag für Tag nachgerechnet kommt die Aufgabe genau dann auf „Heute“', () => {
  const rnd = random(7);
  const day = () => (rnd() < 0.4 ? '' : addDays(today, Math.floor(rnd() * 40) - 15));
  const seen = {};
  for (let i = 0; i < 20000; i++) {
    const isFocus = rnd() < 0.3;
    const status = ['inbox', 'next', 'next', 'waiting', 'someday', 'done', 'projects'][Math.floor(rnd() * 7)];
    const t = task({ status, isFocus, focusDate: isFocus ? day() || today : '', startDate: day(), dueDate: day() });
    if (rnd() < 0.3) t.skipped = [today];
    if (rnd() < 0.3 && !['projects', 'done'].includes(status) && (t.startDate || t.dueDate)) Object.assign(t, { hasRecurrence: true, rrule: RULES[Math.floor(rnd() * RULES.length)] });
    const firstFrom = (x, from) => {
      for (let n = 0; n <= 60; n++) if (onDay(x, addDays(from, n))) return addDays(from, n);
      return '';
    };
    const first = firstFrom(t, today);
    assert.equal(nextOnToday(t, today), first, JSON.stringify(t));
    if (status === 'done') {
      assert.equal(whyHere(t, today), '');
      continue;
    }
    const text = whyHere(t, today);
    const where = groupOf(t, today);
    // Diese Tage stehen in der Aufgabe schon da
    const when = whenOf(t, today);
    const shown = [when, t.dueDate];
    if (when >= today && when !== 'someday' && status !== 'projects') assert.ok(onDay(t, when), `„Wann“ nennt einen Tag, an dem sie nicht kommt: ${JSON.stringify(t)}`);
    const named = /(?:kommt sie|Kommt|spätestens) (.*?) (?:wieder|auf „Heute“)/.exec(text)?.[1] || '';
    if (status === 'someday') assert.equal(text, '');
    else if (first === today) {
      const again = firstFrom({ ...t, isFocus: false }, addDays(today, 1));
      if (isActiveFocusToday(t, today)) assert.equal(named, again && again !== t.dueDate ? inWords(again) : '', JSON.stringify(t));
      else assert.equal(text, shown.includes(today) ? '' : 'Wiederholt sich, heute ist es wieder so weit.', JSON.stringify(t));
    } else {
      // Der Tag, an dem sie kommt, steht im Satz oder in der Aufgabe, und im Satz steht nie ein anderer
      if (named) assert.equal(named, inWords(first), JSON.stringify(t));
      assert.ok(named || !first || shown.includes(first), JSON.stringify(t));
      assert.equal(text.startsWith('Für heute weggelegt.'), Boolean(t.skipped), JSON.stringify(t));
    }
    // Die Gruppe sagt dasselbe
    assert.equal(where === 'today', first === today, JSON.stringify(t));
    if (where === 'comes') assert.ok(first > today, JSON.stringify(t));
    if (where === 'free') assert.ok(!t.dueDate, JSON.stringify(t));
    seen[where] = (seen[where] || 0) + 1;

    // Nach „Tag abschließen“ zeigt die erste Seite morgen: Liste und Satz richten sich danach
    const next = addDays(today, 1);
    assert.equal(groupOf(t, next) === 'today', onDay(t, next), JSON.stringify(t));
    assert.doesNotMatch(whyHere(t, today, next), /heute ist es|(kommt sie|Kommt|spätestens) (heute|morgen) /, JSON.stringify(t));
  }
  for (const where of ['today', 'due', 'free', 'comes', 'waiting', 'someday']) assert.ok(seen[where] > 100, `${where}: ${seen[where]}`);
});

test('Jede offene Aufgabe steht auf einer der drei Seiten: „Heute“, Kalender oder Liste', () => {
  const rnd = random(11);
  const day = () => (rnd() < 0.4 ? '' : addDays(today, Math.floor(rnd() * 80) - 15));
  let onlyCalendar = 0;
  for (let i = 0; i < 20000; i++) {
    const isFocus = rnd() < 0.3;
    const t = task({ status: ['inbox', 'next', 'next', 'waiting', 'someday', 'projects'][Math.floor(rnd() * 6)], isFocus, focusDate: isFocus ? day() || today : '', startDate: day(), dueDate: day() });
    if (t.status === 'projects') Object.assign(t, { isFocus: false, focusDate: '', startDate: '' });
    if (rnd() < 0.3) t.skipped = [today];
    if (rnd() < 0.3 && t.status !== 'projects' && (t.startDate || t.dueDate)) Object.assign(t, { hasRecurrence: true, rrule: RULES[Math.floor(rnd() * RULES.length)] });
    for (const page of [today, addDays(today, 1)]) {
      const home = onDay(t, page) || overdue([t], page).length > 0;
      const { days, later } = agenda([], [t], page);
      const calendar = days.length + later.length > 0;
      // Was die Liste zeigt. „Geplant“ hat dort keine Zeile mehr
      const { due, free, waiting, someday } = listByProject([t], page);
      const list = [due, free, waiting, someday].some((x) => x.length > 0);
      assert.ok(home || calendar || list, `${page} ${JSON.stringify(t)}`);
      if (calendar && !home && !list) onlyCalendar += 1;
    }
  }
  assert.ok(onlyCalendar > 1000, `nur im Kalender: ${onlyCalendar}`);
});

test('Eine Wiederholung steht vorher an genau den Tagen, die beim Abhaken herauskommen', () => {
  for (const rrule of [...RULES, 'FREQ=MONTHLY;BYDAY=2MO', 'FREQ=MONTHLY;BYMONTHDAY=-1', 'FREQ=YEARLY'])
    for (const dates of [{ startDate: '2026-11-30' }, { dueDate: '2026-12-31' }, { startDate: '2026-12-28', dueDate: '2026-12-31' }]) {
      let t = task({ hasRecurrence: true, rrule, ...dates });
      for (let i = 0; i < 12; i++) {
        const shown = t.dueDate || t.startDate;
        const next = { ...t, ...computeNextRecurrence(t, shown) };
        const day = next.startDate || next.dueDate;
        // Ohne Vorlauf ist es genau der nächste Tag nach dem letzten Mal
        if (!(t.startDate && t.dueDate)) assert.equal(nextOnToday(t, addDays(shown, 1)), day, `${rrule} ${JSON.stringify(dates)}`);
        assert.ok(onDay(t, day), `${rrule} ${day} ${JSON.stringify(t)}`);
        t = next;
      }
    }
});

test('Sätze in Worten: nur, was „Wann“ und „Frist“ nicht schon sagen', () => {
  const says = (fields) => whyHere(task(fields), today);
  const weekly = { hasRecurrence: true, rrule: 'FREQ=WEEKLY' };
  for (const fields of [{}, { isFocus: true, focusDate: today }, { startDate: today }, { dueDate: today }, { startDate: '2026-12-16' }, { startDate: '2026-12-09' }, { dueDate: '2026-12-12' }, { isFocus: true, focusDate: '2026-12-16' }, { isFocus: true, focusDate: '2026-12-12' }, { status: 'someday', dueDate: '2026-12-15' }])
    assert.equal(says(fields), '', JSON.stringify(fields));
  // „Wann“ nennt bei einer Serie schon das nächste Mal
  assert.equal(says({ startDate: '2026-12-07', ...weekly }), '');
  assert.equal(says({ startDate: '2026-12-09', ...weekly }), '');
  assert.equal(says({ dueDate: '2026-12-07', ...weekly }), 'Wiederholt sich, heute ist es wieder so weit.');
  assert.equal(says({ isFocus: true, focusDate: today, startDate: '2026-12-16' }), 'Bleibt sie offen, kommt sie am Mi., 16. Dez. wieder.');
  assert.equal(says({ dueDate: '2026-12-15' }), 'Steht spätestens morgen auf „Heute“.');
  assert.equal(says({ dueDate: today, skipped: [today] }), 'Für heute weggelegt.');
  assert.equal(says({ startDate: today, ...weekly, skipped: [today] }), 'Für heute weggelegt. Kommt am Mo., 21. Dez. auf „Heute“.');
  assert.equal(says({ startDate: '2026-12-16', isFocus: true, focusDate: '2026-12-18' }), 'Kommt am Mi., 16. Dez. auf „Heute“.', 'der frühere Tag steht nicht bei „Wann“');
});

test('Nach dem Anlegen steht da, wo sie liegt und wann sie kommt', () => {
  const says = (fields) => addedText(task(fields), today);
  assert.equal(says({}), 'In der Liste');
  assert.equal(says({ status: 'inbox' }), 'In der Liste');
  assert.equal(says({ status: 'waiting' }), 'In „Warten“');
  assert.equal(says({ status: 'someday', dueDate: '2026-12-18' }), 'In „Irgendwann“');
  assert.equal(says({ status: 'projects' }), 'Projekt angelegt');
  assert.equal(says({ isFocus: true, focusDate: today }), 'Steht auf „Heute“');
  assert.equal(says({ dueDate: today }), 'Steht auf „Heute“');
  assert.equal(says({ dueDate: '2026-12-18' }), 'In der Liste, kommt am Fr., 18. Dez. auf „Heute“');
});

test('Nach „Tag abschließen“ geht es überall um morgen', () => {
  const tomorrow = addDays(today, 1);
  const says = (fields) => whyHere(task(fields), today, tomorrow);
  for (const fields of [{ isFocus: true, focusDate: tomorrow }, { dueDate: tomorrow }, { dueDate: today }, { isFocus: true, focusDate: today }]) assert.equal(says(fields), '', JSON.stringify(fields));
  assert.equal(says({ startDate: '2026-12-08', hasRecurrence: true, rrule: 'FREQ=WEEKLY' }), '', '„Wann“ sagt schon: Morgen');
  assert.equal(says({ dueDate: '2026-12-08', hasRecurrence: true, rrule: 'FREQ=WEEKLY' }), 'Wiederholt sich, morgen ist es wieder so weit.');
  const added = (fields) => addedText(task(fields), today, tomorrow);
  assert.equal(added({ isFocus: true, focusDate: tomorrow }), 'Für morgen ausgesucht');
  assert.equal(added({ dueDate: tomorrow }), 'Kommt morgen auf „Heute“');
  assert.equal(added({ dueDate: today }), 'In der Liste', 'nicht auf „Heute“, denn die Seite zeigt schon morgen');
  assert.equal(added({}), 'In der Liste');
  assert.equal(importantText(task(), today, tomorrow), 'Für morgen ausgesucht');
  assert.equal(importantText(task({ startDate: '2026-12-16' }), today, tomorrow), 'Für morgen ausgesucht');
  // Offenes von heute steht in der Liste, was morgen dran ist, auf der ersten Seite
  assert.equal(groupOf(task({ isFocus: true, focusDate: today }), tomorrow), 'free');
  assert.equal(groupOf(task({ dueDate: today }), tomorrow), 'due');
  assert.equal(groupOf(task({ startDate: today, hasRecurrence: true, rrule: 'FREQ=WEEKLY' }), tomorrow), 'free');
  assert.equal(groupOf(task(planPatch(task(), tomorrow, today)), tomorrow), 'today');
  const info = (fields) => rowInfo(task(fields), { today, day: tomorrow }).map((x) => x.text);
  assert.deepEqual(info({ startDate: tomorrow }), ['Morgen']);
  assert.deepEqual(info({ startDate: '2026-12-16' }), ['Am Mittwoch']);
  assert.deepEqual(info({ startDate: today }), [], 'heute ist auf dieser Seite schon vorbei');
  assert.deepEqual(info({ dueDate: today }), ['Bis heute'], 'die Frist läuft trotzdem noch');
});

test('Unter einem Projekt ohne Zeile in der Liste steht, wo das Nächste ist', () => {
  const says = (fields, day = today) => whereNow(task(fields), today, day);
  assert.equal(says({ isFocus: true, focusDate: today }), 'steht auf „Heute“');
  assert.equal(says({ startDate: '2026-12-15' }), 'kommt morgen');
  assert.equal(says({ startDate: '2026-12-15' }, '2026-12-15'), 'kommt morgen');
  assert.equal(says({ startDate: '2026-12-16' }), 'kommt am Mi., 16. Dez.');
  assert.equal(says({ status: 'waiting' }), 'liegt in „Warten“');
  assert.equal(says({ status: 'someday', dueDate: '2026-12-16' }), 'liegt in „Irgendwann“');
});

test('Unter dem Titel stehen höchstens zwei Angaben in Worten, die Frist zuerst', () => {
  const info = (fields, opts = {}) => rowInfo(task(fields), { today, ...opts }).map((x) => x.text);
  const tomorrow = addDays(today, 1);
  assert.deepEqual(info({ dueDate: today }), ['Bis heute']);
  assert.deepEqual(info({ dueDate: tomorrow, startDate: '2026-12-13' }), ['Bis morgen'], 'der feste Tag ist vorbei');
  assert.deepEqual(info({ dueDate: '2026-12-18' }), ['Bis Freitag']);
  assert.deepEqual(info({ dueDate: '2026-12-22' }), ['Bis 22. Dezember']);
  assert.deepEqual(info({ dueDate: '2028-03-01' }), ['Bis 1. März 2028']);
  assert.deepEqual(info({ dueDate: '2026-12-12' }), ['War bis Samstag']);
  assert.deepEqual(info({ dueDate: '2026-12-02' }), ['War bis 2. Dezember']);
  assert.deepEqual(info({ dueDate: '2026-12-18', startDate: '2026-12-16', whenWhere: 'Bibliothek' }, { projectName: 'Umzug' }), ['Bis Freitag', 'Am Mittwoch']);
  assert.deepEqual(info({ startDate: today }), ['Heute']);
  assert.deepEqual(info({ startDate: '2027-01-07' }), ['Am 7. Januar']);
  assert.deepEqual(info({ isFocus: true, focusDate: today }), [], 'ausgesucht sagt schon die Schrift');
  assert.deepEqual(info({ isFocus: true, focusDate: '2026-12-16' }), ['Am Mittwoch'], 'für Mittwoch eingeplant');
  assert.deepEqual(info({ isFocus: true, focusDate: today, startDate: '2026-12-19' }), ['Am Samstag'], 'der feste Tag gilt weiter');
  assert.deepEqual(info({}, { left: addDays(today, -1) }), ['Von gestern']);
  assert.deepEqual(info({}, { left: '2026-12-11' }), ['Von Freitag']);
  assert.deepEqual(info({ dueDate: '2026-12-18' }, { left: today }), ['Bis Freitag'], 'bis wann ist wichtiger als seit wann');
  assert.deepEqual(info({ whenWhere: ' nach dem Essen ', projectId: 'p' }, { projectName: 'Umzug' }), ['nach dem Essen', 'Umzug']);
  assert.deepEqual(info({ status: 'waiting' }, { list: 'Warten' }), ['Warten']);
  assert.deepEqual(info({ status: 'done', dueDate: today }, { projectName: 'Umzug' }), []);
  // Wiederholung: wann sie das nächste Mal kommt, auf der Seite selbst genügt das Wort
  const weekly = { hasRecurrence: true, rrule: 'FREQ=WEEKLY' };
  assert.deepEqual(info({ ...weekly, startDate: today }), ['Wöchentlich']);
  assert.deepEqual(info({ ...weekly, startDate: '2026-12-17' }), ['Am Donnerstag', 'Wöchentlich']);
  assert.deepEqual(info({ ...weekly, dueDate: '2026-12-17' }), ['Bis Donnerstag', 'Wöchentlich']);
  assert.deepEqual(info({ hasRecurrence: true, rrule: 'FREQ=MONTHLY;BYDAY=2MO', startDate: today }), ['Wiederholt sich']);
  // „Irgendwann“ kommt nie von selbst: Ein Tag dort wäre ein falsches Versprechen, die Frist stimmt trotzdem
  assert.deepEqual(info({ status: 'someday', startDate: '2026-12-16', dueDate: '2026-12-20' }), ['Bis Sonntag']);
  // Eigene Frist und die vom Projekt sehen gleich aus; steht sie schon darüber, fehlt sie
  assert.deepEqual(rowInfo(task({ goalDate: '2027-01-07' }), { today }), rowInfo(task({ dueDate: '2027-01-07' }), { today }));
  for (const f of ['goalDate', 'dueDate']) assert.deepEqual(info({ [f]: '2027-01-07' }, { above: '2027-01-07' }), []);
  assert.deepEqual(info({ dueDate: '2027-01-05' }, { above: '2027-01-07' }), ['Bis 5. Januar']);
  assert.deepEqual(info({ goalDate: '2027-01-07', startDate: '2026-12-16' }, { above: '2027-01-07' }), ['Am Mittwoch']);
  // Beim Suchen und im Projekt sieht man, dass sie heute schon dabei ist
  assert.deepEqual(info({ isFocus: true, focusDate: today }, { search: true }), ['Für heute ausgesucht']);
  assert.equal(isActiveFocusToday(task({ isFocus: true, focusDate: addDays(today, -1) }), today), false);
});

test('Die Fahne heißt Frist und sonst nichts, und betont wird nur, was heute oder schon vorbei ist', () => {
  const rnd = random(3);
  const date = () => (rnd() < 0.5 ? '' : addDays(today, Math.floor(rnd() * 30) - 10));
  for (let i = 0; i < 5000; i++) {
    const t = task({ status: ['next', 'waiting', 'someday'][Math.floor(rnd() * 3)], dueDate: date(), goalDate: date(), startDate: date() });
    if (rnd() < 0.3) Object.assign(t, { isFocus: true, focusDate: date() || today });
    if (rnd() < 0.3 && (t.startDate || t.dueDate)) Object.assign(t, { hasRecurrence: true, rrule: RULES[Math.floor(rnd() * RULES.length)] });
    const rows = rowInfo(t, { today, projectName: 'Umzug', left: rnd() < 0.2 ? addDays(today, -1) : '' });
    const until = t.dueDate || t.goalDate;
    assert.ok(rows.length <= 2);
    assert.equal(rows.some((x) => x.kind === 'due'), Boolean(until), JSON.stringify(t));
    if (until) assert.deepEqual([rows[0].kind, rows[0].hot], ['due', until <= today]);
    for (const x of rows.filter((r) => r.kind !== 'due')) assert.equal(x.hot, false);
    // Ein Tag steht nur da, wenn sie an ihm wirklich von selbst kommt oder dafür ausgesucht ist
    const day = rows.find((x) => x.kind === 'day');
    if (day && t.status !== 'someday') assert.ok(Array.from({ length: 60 }, (_, n) => addDays(today, n)).some((d) => onDay(t, d)), JSON.stringify(t));
  }
});
