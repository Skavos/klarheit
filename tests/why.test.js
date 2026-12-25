import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextOnToday, reasonOn, rowNote, whyHere } from '../src/utils/why.js';
import { addDays, formatDate, isActiveFocusToday, openOnToday } from '../src/utils/dates.js';

const today = '2026-12-14';
const task = (fields = {}) => ({ id: 'a', title: 'x', status: 'next', isFocus: false, focusDate: '', startDate: '', dueDate: '', ...fields });
const shownOn = (t, day) => isActiveFocusToday(t, day) || openOnToday([t], day).length > 0;

function random(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

test('Der Satz stimmt: Tag für Tag nachgerechnet kommt die Aufgabe genau dann auf „Heute“', () => {
  const rnd = random(7);
  const day = () => (rnd() < 0.4 ? '' : addDays(today, Math.floor(rnd() * 40) - 15));
  const seen = {};
  for (let i = 0; i < 20000; i++) {
    const isFocus = rnd() < 0.3;
    const status = ['inbox', 'next', 'next', 'waiting', 'someday', 'done', 'projects'][Math.floor(rnd() * 7)];
    const t = task({ status, isFocus, focusDate: isFocus ? day() : '', startDate: day(), dueDate: day() });
    let first = '';
    for (let n = 0; n <= 40 && !first; n++) if (shownOn(t, addDays(today, n))) first = addDays(today, n);
    assert.equal(nextOnToday(t, today), first, JSON.stringify(t));
    const text = whyHere(t, today);
    if (status === 'done') assert.equal(text, '');
    else if (first === today) assert.match(text, /^(Steht auf „Heute“|Für heute von dir)/, JSON.stringify(t));
    else if (status === 'someday' && !first) assert.match(text, /^Bleibt in „Irgendwann“/);
    else assert.match(text, first ? /^Kommt .* auf „Heute“/ : /Kommt nicht von selbst/, JSON.stringify(t));
    const kind = reasonOn(t, today)?.kind || 'keiner';
    seen[kind] = (seen[kind] || 0) + 1;
  }
  // Jeder Grund kam wirklich vor
  for (const kind of ['important', 'due', 'start', 'was', 'keiner']) assert.ok(seen[kind] > 100, `${kind}: ${seen[kind]}`);
});

test('Sätze in Worten', () => {
  const says = (fields) => whyHere(task(fields), today);
  assert.equal(says({ isFocus: true, focusDate: today }), 'Für heute von dir ausgesucht.');
  assert.equal(says({ startDate: today }), 'Steht auf „Heute“, weil heute ihr Start ist.');
  assert.equal(says({ startDate: '2026-12-09' }), 'Steht auf „Heute“ seit ihrem Start am Mi., 9. Dez.');
  assert.equal(says({ startDate: '2026-12-13' }), 'Steht auf „Heute“ seit ihrem Start gestern.');
  assert.equal(says({ dueDate: today }), 'Steht auf „Heute“, weil sie heute fällig ist.');
  assert.equal(says({ dueDate: '2026-12-12' }), 'Steht auf „Heute“, weil sie seit 12. Dez. fällig ist.');
  assert.equal(says({ isFocus: true, focusDate: '2026-12-12' }), 'Steht auf „Heute“, weil sie am Sa., 12. Dez. wichtig war und noch offen ist.');
  assert.equal(says({ startDate: '2026-12-16' }), 'Kommt am Mi., 16. Dez. auf „Heute“.');
  assert.equal(says({ dueDate: '2026-12-15' }), 'Kommt morgen auf „Heute“, dann ist sie fällig.');
  assert.equal(says({}), 'Ohne eigenes Datum. Kommt nicht von selbst auf „Heute“.');
  assert.equal(says({ status: 'someday', dueDate: '2026-12-15' }), 'Bleibt in „Irgendwann“, bis du sie herausholst.');
});

test('Rechts in der Zeile steht höchstens eine Angabe, eine Frist geht vor', () => {
  const note = (fields, opts = {}) => rowNote(task(fields), { today, ...opts }).text;
  // Seite für morgen (Tag ist abgeschlossen): Wochentage statt „heute“ und „morgen“
  assert.equal(note({ dueDate: today }, { forDay: addDays(today, 1) }), `fällig ${formatDate(today, { weekday: true, today }).split(',')[0]}`);
  assert.equal(note({ dueDate: addDays(today, 1) }, { forDay: addDays(today, 1) }), `fällig ${formatDate(addDays(today, 1), { weekday: true, today }).split(',')[0]}`);
  assert.equal(note({ dueDate: today }), 'fällig heute');
  assert.equal(note({ dueDate: '2026-12-15', startDate: '2026-12-13' }), 'fällig morgen');
  assert.equal(note({ dueDate: '2026-12-18' }), 'fällig Fr.');
  assert.equal(note({ dueDate: '2026-12-22' }), 'fällig 22. Dez.');
  assert.equal(note({ startDate: '2026-12-16', dueDate: '2026-12-30' }), 'Start Mi.');
  assert.equal(note({ startDate: today }, { onToday: true }), 'Start heute');
  assert.equal(note({ startDate: '2026-12-09' }, { onToday: true }), '');
  assert.equal(note({ startDate: '2026-12-09' }), 'Start 9. Dez.');
  assert.equal(note({ startDate: '2026-12-09' }, { onToday: true, list: 'Warten' }), 'Warten');
  assert.equal(note({ goalDate: '2027-01-07', projectId: 'p' }, { projectName: 'Umzug' }), 'Projekt 7. Jan.');
  assert.equal(note({ projectId: 'p' }, { projectName: 'Umzug' }), 'Umzug');
  assert.equal(note({ status: 'done', dueDate: today }), '');
});
