import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedText, rowNote, whereNow, whyHere } from '../src/utils/why.js';
import { computeNextRecurrence } from '../src/utils/caldav.js';
import { addDays, importantText, isActiveFocusToday, planPatch } from '../src/utils/dates.js';
import { groupOf, nextOnToday, onDay } from '../src/utils/today.js';

const today = '2026-12-14'; // Montag
const task = (fields = {}) => ({ id: 'a', title: 'x', status: 'next', isFocus: false, focusDate: '', startDate: '', dueDate: '', ...fields });

function random(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const RULES = ['FREQ=DAILY;INTERVAL=3', 'FREQ=WEEKLY', 'FREQ=WEEKLY;BYDAY=MO,TH', 'FREQ=MONTHLY', 'FREQ=WEEKLY;INTERVAL=2'];

test('Der Satz stimmt: Tag für Tag nachgerechnet kommt die Aufgabe genau dann auf „Heute“', () => {
  const rnd = random(7);
  const day = () => (rnd() < 0.4 ? '' : addDays(today, Math.floor(rnd() * 40) - 15));
  const seen = {};
  for (let i = 0; i < 20000; i++) {
    const isFocus = rnd() < 0.3;
    const status = ['inbox', 'next', 'next', 'waiting', 'someday', 'done', 'projects'][Math.floor(rnd() * 7)];
    const t = task({ status, isFocus, focusDate: isFocus ? day() || today : '', startDate: day(), dueDate: day() });
    if (rnd() < 0.3) t.skipped = [today];
    if (rnd() < 0.3 && !['projects', 'done'].includes(status) && (t.startDate || t.dueDate)) Object.assign(t, { hasRecurrence: true, rrule: RULES[Math.floor(rnd() * RULES.length)] });
    let first = '';
    for (let n = 0; n <= 60 && !first; n++) if (onDay(t, addDays(today, n))) first = addDays(today, n);
    assert.equal(nextOnToday(t, today), first, JSON.stringify(t));
    if (status === 'done') {
      assert.equal(whyHere(t, today), '');
      continue;
    }
    const text = whyHere(t, today);
    const where = groupOf(t, today);
    if (first === today) assert.match(text, /^(Für heute ausgesucht|Heute ist|Wiederholt sich, heute)/, JSON.stringify(t));
    else if (status === 'someday') assert.match(text, /^Bleibt in „Irgendwann“/);
    else if (first && t.isFocus && t.focusDate === first) assert.match(text, /Für .* ausgesucht\.$/, JSON.stringify(t));
    else assert.match(text, first ? /Kommt .* von selbst auf „Heute“/ : /Kommt auf „Heute“, wenn du sie aussuchst\.$/, JSON.stringify(t));
    // Die Gruppe sagt dasselbe wie der Satz
    assert.equal(where === 'today', first === today, JSON.stringify(t));
    if (where === 'comes') assert.ok(first > today, JSON.stringify(t));
    if (where === 'free') assert.ok(!t.dueDate, JSON.stringify(t));
    seen[where] = (seen[where] || 0) + 1;

    // Nach „Tag abschließen“ zeigt die erste Seite morgen: Liste und Satz richten sich danach
    const next = addDays(today, 1);
    const there = onDay(t, next);
    assert.equal(groupOf(t, next) === 'today', there, JSON.stringify(t));
    if (there) assert.match(whyHere(t, today, next), /^(Für morgen ausgesucht|Morgen ist|Wiederholt sich, morgen)/, JSON.stringify(t));
    else assert.doesNotMatch(whyHere(t, today, next), /Für (heute|morgen) ausgesucht|heute ist es|(Kommt|ausgesucht) (heute|morgen) /, JSON.stringify(t));
  }
  for (const where of ['today', 'due', 'free', 'comes', 'waiting', 'someday']) assert.ok(seen[where] > 100, `${where}: ${seen[where]}`);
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

test('Sätze in Worten', () => {
  const says = (fields) => whyHere(task(fields), today);
  assert.equal(says({ isFocus: true, focusDate: today }), 'Für heute ausgesucht.');
  assert.equal(says({ startDate: today }), 'Heute ist der feste Tag.');
  assert.equal(says({ dueDate: today }), 'Heute ist die Frist.');
  assert.equal(says({ startDate: '2026-12-07', hasRecurrence: true, rrule: 'FREQ=WEEKLY' }), 'Wiederholt sich, heute ist es wieder so weit.');
  assert.equal(says({ startDate: '2026-12-09' }), 'Kommt auf „Heute“, wenn du sie aussuchst.');
  assert.equal(says({ dueDate: '2026-12-12' }), 'Die Frist war am Sa., 12. Dez. Kommt auf „Heute“, wenn du sie aussuchst.');
  assert.equal(says({ dueDate: today, skipped: [today] }), 'Die Frist ist heute. Kommt auf „Heute“, wenn du sie aussuchst.');
  assert.equal(says({ isFocus: true, focusDate: '2026-12-12' }), 'Kommt auf „Heute“, wenn du sie aussuchst.');
  assert.equal(says({ startDate: '2026-12-16' }), 'Kommt am Mi., 16. Dez. von selbst auf „Heute“.');
  assert.equal(says({ isFocus: true, focusDate: '2026-12-16' }), 'Für Mi., 16. Dez. ausgesucht.', 'ausgesucht ist nicht „von selbst“');
  assert.equal(says({ dueDate: '2026-12-15' }), 'Kommt morgen von selbst auf „Heute“, dann ist die Frist.');
  assert.equal(says({ status: 'someday', dueDate: '2026-12-15' }), 'Bleibt in „Irgendwann“, bis du sie herausholst.');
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
  assert.equal(says({ isFocus: true, focusDate: tomorrow }), 'Für morgen ausgesucht.');
  assert.equal(says({ dueDate: tomorrow }), 'Morgen ist die Frist.');
  assert.equal(says({ dueDate: today }), 'Die Frist ist heute. Kommt auf „Heute“, wenn du sie aussuchst.');
  assert.equal(says({ isFocus: true, focusDate: today }), 'Kommt auf „Heute“, wenn du sie aussuchst.', 'heute offen geblieben: liegt schon in der Liste');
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
  assert.equal(rowNote(task({ startDate: tomorrow }), { today, forDay: tomorrow, search: true }).text, 'morgen');
  assert.equal(rowNote(task({ startDate: '2026-12-16' }), { today, forDay: tomorrow, group: 'comes' }).text, 'Mi.');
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

test('Rechts in der Zeile steht höchstens eine Angabe, eine Frist geht vor', () => {
  const note = (fields, opts = {}) => rowNote(task(fields), { today, ...opts }).text;
  const tomorrow = addDays(today, 1);
  assert.equal(note({ dueDate: today }), 'Frist heute');
  assert.equal(note({ dueDate: tomorrow, startDate: '2026-12-13' }), 'Frist morgen');
  assert.equal(note({ dueDate: '2026-12-18' }), 'Frist Fr.');
  assert.equal(note({ dueDate: '2026-12-22' }), 'Frist 22. Dez.');
  assert.equal(note({ dueDate: '2026-12-10' }), 'Frist war 10. Dez.');
  assert.equal(note({ dueDate: '2026-12-22' }, { group: 'due' }), '22. Dez.', 'unter „Mit Frist“ genügt der Tag');
  // Seite für morgen (Tag ist abgeschlossen): Wochentage statt „heute“ und „morgen“
  assert.equal(note({ dueDate: tomorrow }, { forDay: tomorrow }), 'Frist Di.');
  assert.equal(note({}, { left: addDays(today, -1) }), 'von gestern');
  assert.equal(note({}, { left: today }), 'von heute');
  assert.equal(note({ startDate: '2026-12-16' }, { group: 'comes' }), 'Mi.');
  assert.equal(note({ startDate: today }), '', 'der feste Tag ist heute: steht ja schon da');
  assert.equal(note({ startDate: today }, { search: true }), 'heute');
  assert.equal(note({ startDate: '2026-12-16' }, { search: true }), 'Mi.');
  assert.equal(note({ status: 'waiting' }, { list: 'Warten' }), 'Warten');
  assert.equal(note({ goalDate: '2027-01-07', projectId: 'p' }, { projectName: 'Umzug' }), 'Frist 7. Jan.');
  assert.equal(note({ goalDate: '2027-01-07' }, { left: today }), 'Frist 7. Jan.', 'bis wann ist wichtiger als seit wann');
  // Eigene Frist und die vom Projekt sehen gleich aus; steht sie schon darüber, fehlt sie
  assert.deepEqual(rowNote(task({ goalDate: '2027-01-07' }), { today }), rowNote(task({ dueDate: '2027-01-07' }), { today }));
  for (const f of ['goalDate', 'dueDate']) assert.equal(note({ [f]: '2027-01-07' }, { group: 'due', above: '2027-01-07' }), '');
  assert.equal(note({ dueDate: '2027-01-05' }, { group: 'due', above: '2027-01-07' }), '5. Jan.');
  // Auf der ersten Seite sagt das Wort, warum sie von selbst dasteht, und das Zeichen ist überall dasselbe
  const full = (fields, opts) => rowNote(task(fields), { today, ...opts });
  assert.deepEqual(full({ dueDate: today }, { reason: 'due' }), { text: 'Frist', strong: true, mark: 'due' });
  for (const reason of ['start', 'series']) assert.deepEqual(full({ startDate: today }, { reason }), { text: 'Fester Tag', mark: 'fixed' });
  assert.equal(note({ startDate: today, dueDate: '2026-12-22' }, { reason: 'start' }), 'Frist 22. Dez.', 'eine Frist geht vor');
  assert.equal(full({ dueDate: '2026-12-18' }).mark, 'due');
  assert.equal(full({ startDate: '2026-12-16' }, { group: 'comes' }).mark, 'fixed');
  assert.equal(full({ dueDate: '2026-12-16' }, { group: 'comes' }).mark, 'due');
  assert.equal(full({}, { left: today }).mark, undefined, 'kein Datum, das noch gilt');
  // Unter dem Projekt und schon verplant: Der Tag steht da, aber nie statt einer eigenen Frist
  const inProject = { group: 'due', above: '2027-01-07' };
  assert.equal(note({ goalDate: '2027-01-07', startDate: '2026-12-16' }, inProject), 'kommt Mi.');
  assert.equal(note({ goalDate: '2027-01-07', startDate: tomorrow }, inProject), 'kommt morgen');
  assert.equal(note({ goalDate: '2027-01-07', isFocus: true, focusDate: '2026-12-30' }, inProject), 'kommt 30. Dez.');
  assert.equal(note({ goalDate: '2027-01-07', startDate: '2026-12-13' }, inProject), '', 'der feste Tag ist vorbei');
  assert.equal(note({ dueDate: '2027-01-05', startDate: '2026-12-16' }, inProject), '5. Jan.');
  assert.equal(note({ dueDate: '2026-12-22', startDate: '2026-12-16' }, { comes: '2026-12-16' }), 'kommt Mi.', 'beim Aussuchen zählt, warum sie nicht vorgeschlagen ist');
  assert.equal(note({ projectId: 'p' }, { projectName: 'Umzug' }), 'Umzug');
  assert.equal(note({ status: 'done', dueDate: today }), '');
  assert.equal(isActiveFocusToday(task({ isFocus: true, focusDate: addDays(today, -1) }), today), false);
});
