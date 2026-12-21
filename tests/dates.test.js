import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDate,
  formatDateNumeric,
  formatHeaderDate,
  formatSince,
  formatTimeRange,
  eventTimeState,
  buildDays,
  quickDates,
  dayParts,
  isActiveFocusToday,
  isUpcomingFocus,
  tasksOnDay,
  pickPrompt
} from '../src/utils/dates.js';
import { splitLinks } from '../src/utils/links.js';

const today = '2026-12-20';

test('formatDate: deutsches Kurzformat mit konsistenten Abkürzungspunkten', () => {
  assert.equal(formatDate('2026-12-22', { today }), '22. Dez.');
  assert.equal(formatDate('2026-12-22', { weekday: true, today }), 'Di., 22. Dez.');
  assert.equal(formatDate('2027-01-03', { today }), '3. Jan.');
  assert.equal(formatDate('2027-05-04', { today }), '4. Mai 27');
  assert.equal(formatDate('2027-12-31', { today }), '31. Dez. 27');
  assert.equal(formatDate('2026-12-21', { relative: true, today }), 'Morgen');
  assert.equal(formatDate('2026-12-19', { relative: true, today }), 'Gestern');
  assert.equal(formatDate('', { today }), '');
});

test('formatDateNumeric / formatHeaderDate', () => {
  assert.equal(formatDateNumeric('2026-12-02'), '02.12.2026');
  assert.equal(formatHeaderDate(new Date(2026, 11, 20)), 'Sonntag, 20. Dezember');
});

test('formatSince: Klartext statt „0 Tage“', () => {
  assert.equal(formatSince(0), 'Seit heute');
  assert.equal(formatSince(1), 'Seit gestern');
  assert.equal(formatSince(5), 'Seit 5 Tagen');
});

test('formatTimeRange', () => {
  assert.equal(formatTimeRange({ allDay: true }), 'Ganztägig');
  assert.equal(formatTimeRange({ startTime: '09:00', endTime: '10:30' }), '09:00–10:30');
});

test('eventTimeState: vergangen / laufend / kommend', () => {
  const ev = { date: today, startTime: '09:00', endTime: '10:00' };
  assert.equal(eventTimeState(ev, today, 11 * 60), 'past');
  assert.equal(eventTimeState(ev, today, 9 * 60 + 30), 'now');
  assert.equal(eventTimeState(ev, today, 8 * 60), 'future');
});

test('buildDays: lückenlos inkl. freier Tage', () => {
  const days = buildDays([{ date: '2026-12-22', startTime: '10:00', endTime: '11:00' }], today, 7);
  assert.equal(days.length, 7);
  assert.equal(days[0].events.length, 0);
  assert.equal(days[2].bookedMinutes, 60);
});

test('quickDates: Heute, Morgen, nächster Montag', () => {
  // Donnerstag → Montag in 4 Tagen
  assert.deepEqual(quickDates('2026-12-24').map((q) => q.value), ['2026-12-24', '2026-12-25', '2026-12-28']);
  assert.equal(quickDates('2026-12-24')[2].label, 'Montag');
  // Montag → der Montag darauf
  assert.equal(quickDates('2026-12-21')[2].value, '2026-12-28');
  // Samstag → übermorgen ist Montag
  assert.equal(quickDates('2026-12-26')[2].value, '2026-12-28');
  // Sonntag: „Morgen“ ist schon Montag → „In einer Woche“
  assert.deepEqual(quickDates(today).map((q) => q.value), ['2026-12-20', '2026-12-21', '2026-12-27']);
  assert.equal(quickDates(today)[2].label, 'In einer Woche');
});

test('splitLinks: Roh-URLs → gekürzte Link-Chips', () => {
  const parts = splitLinks('Tickets https://www.13munich.de/events?id=4 ansehen');
  assert.equal(parts.length, 3);
  assert.equal(parts[1].type, 'link');
  assert.equal(parts[1].label, '13munich.de');
  assert.equal(parts[1].href, 'https://www.13munich.de/events?id=4');
  assert.equal(splitLinks('ohne link')[0].type, 'text');
  assert.equal(splitLinks('www.example.org.')[0].href, 'https://www.example.org');
});

const T = (over) => ({ id: 'x', title: 'x', status: 'next', isFocus: false, focusDate: '', dueDate: '', startDate: '', ...over });

test('dayParts: Wochentag, Monat und ISO-Kalenderwoche auch am Jahreswechsel', () => {
  assert.deepEqual(dayParts('2026-12-15'), { day: 15, weekday: 'Dienstag', month: 'Dezember', week: 51 });
  assert.equal(dayParts('2027-01-01').week, 53);
  assert.equal(dayParts('2027-01-04').week, 1);
  assert.equal(dayParts('2024-12-30').week, 1);
});

test('Für morgen Vorgemerktes zählt heute noch nicht als wichtig', () => {
  const task = T({ isFocus: true, focusDate: '2026-12-16' });
  assert.equal(isActiveFocusToday(task, '2026-12-15'), false);
  assert.equal(isUpcomingFocus(task, '2026-12-15'), true);
  assert.equal(isActiveFocusToday(task, '2026-12-16'), true);
  assert.equal(isUpcomingFocus(task, '2026-12-16'), false);
  assert.equal(isUpcomingFocus({ ...task, status: 'done' }, '2026-12-15'), false);
});

test('tasksOnDay: jede Aufgabe einmal, wichtig vor fällig vor Start, Erledigtes nicht', () => {
  const d = '2026-12-16';
  const list = tasksOnDay(
    [
      T({ id: 'start', startDate: d }),
      T({ id: 'due', dueDate: d, startDate: d }),
      T({ id: 'imp', isFocus: true, focusDate: d, dueDate: d }),
      T({ id: 'done', dueDate: d, status: 'done' }),
      T({ id: 'other', dueDate: '2026-12-17' })
    ],
    d
  );
  assert.deepEqual(list.map((x) => [x.task.id, x.reason]), [['imp', 'important'], ['due', 'due'], ['start', 'start']]);
});

test('pickPrompt: höchstens ein Hinweis, der wichtigste zuerst', () => {
  const all = { evening: true, dayClosed: false, hasTasks: true, staleCount: 2, overdueCount: 3, welcomeBack: true, reviewDue: true };
  assert.equal(pickPrompt(all), 'close');
  assert.equal(pickPrompt({ ...all, evening: false }), 'stale');
  assert.equal(pickPrompt({ ...all, evening: false, staleCount: 0 }), 'welcome');
  assert.equal(pickPrompt({ ...all, evening: false, staleCount: 0, overdueCount: 1 }), 'review');
  assert.equal(pickPrompt({ ...all, evening: false, staleCount: 0, welcomeBack: false, reviewDue: false }), null);
});
