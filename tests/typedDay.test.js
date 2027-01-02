import test from 'node:test';
import assert from 'node:assert/strict';
import { findDay, findTime } from '../src/utils/typedDay.js';

const TODAY = '2027-01-11'; // ein Montag
const day = (text, today = TODAY) => {
  const found = findDay(text, today);
  return found && [found.date, found.due ? 'bis' : 'am', found.rest];
};

test('Ein Tag im Titel wird erkannt, „bis“ heißt Frist', () => {
  const cases = {
    'Keller aufräumen morgen': ['2027-01-12', 'am', 'Keller aufräumen'],
    'Heute Brot kaufen': ['2027-01-11', 'am', 'Brot kaufen'],
    'Morgen einkaufen': ['2027-01-12', 'am', 'Einkaufen'],
    'übermorgen Anna anrufen': ['2027-01-13', 'am', 'Anna anrufen'],
    'Bericht bis Freitag abgeben': ['2027-01-15', 'bis', 'Bericht abgeben'],
    'Bericht spätestens am Freitag': ['2027-01-15', 'bis', 'Bericht'],
    'Bericht bis zum 15. Februar': ['2027-02-15', 'bis', 'Bericht'],
    'Bericht bis zum 15.': ['2027-01-15', 'bis', 'Bericht'],
    'Miete am 3. überweisen': ['2027-02-03', 'am', 'Miete überweisen'],
    'am Mittwoch Fenster putzen': ['2027-01-13', 'am', 'Fenster putzen'],
    'Müll raus montag': ['2027-01-18', 'am', 'Müll raus'], // heute ist Montag, gemeint ist der nächste
    'Reifen wechseln 12.3.': ['2027-03-12', 'am', 'Reifen wechseln'],
    'Reifen wechseln 12.03.2028': ['2028-03-12', 'am', 'Reifen wechseln'],
    'Steuer bis 31.5.28': ['2028-05-31', 'bis', 'Steuer'],
    'Geschenk, 3. Jan.': ['2028-01-03', 'am', 'Geschenk'], // schon vorbei, also nächstes Jahr
    'Vortrag Di., 19.1. vorbereiten': ['2027-01-19', 'am', 'Vortrag vorbereiten'],
    'Nachfragen in zwei Wochen': ['2027-01-25', 'am', 'Nachfragen'],
    'Nachfragen in 3 Tagen': ['2027-01-14', 'am', 'Nachfragen'],
    'Paket bis Mi abholen': ['2027-01-13', 'bis', 'Paket abholen'],
    'Anna morgen Abend anrufen': ['2027-01-12', 'am', 'Anna abends anrufen'],
    'Freitagabend kochen': ['2027-01-15', 'am', 'Abends kochen'],
    'Plan für die Woche, bis morgen': ['2027-01-12', 'bis', 'Plan für die Woche']
  };
  for (const [text, want] of Object.entries(cases)) assert.deepEqual(day(text), want, text);
});

test('Was nicht eindeutig ist, bleibt liegen', () => {
  for (const text of [
    '', 'morgen', 'Bis Freitag', 'Brot für morgen kaufen', 'Jeden Montag Müll raus', 'Montags Müll raus', 'Am Morgen laufen', 'Guten Morgen sagen',
    'Morgenroutine überlegen', 'So geht es weiter', 'Do it', 'Fr. Huber anrufen', 'Version 1.2.3 testen', 'Kapitel 3. lesen', 'am 15. Geburtstag singen', '31.2. prüfen',
    'nächste Woche planen', 'Protokoll vom 12.1. lesen', '3.5 kg Mehl kaufen', 'Seite 12 bis 14 lesen', 'Bericht 11.1.2026 abheften'
  ])
    assert.equal(day(text), null, text);
});

test('Monatsende, Jahreswechsel und Schaltjahr', () => {
  assert.deepEqual(day('Abgabe bis zum 3.', '2027-12-20'), ['2028-01-03', 'bis', 'Abgabe']);
  assert.deepEqual(day('Anruf morgen', '2027-12-31'), ['2028-01-01', 'am', 'Anruf']);
  assert.deepEqual(day('Abgabe bis zum 31.', '2027-02-05'), ['2027-03-31', 'bis', 'Abgabe']); // den 31. Februar gibt es nicht, der nächste ist im März
  assert.deepEqual(day('Feier 29.2.', '2028-01-05'), ['2028-02-29', 'am', 'Feier']);
  assert.deepEqual(day('Lauf Sonntag', '2027-03-27'), ['2027-03-28', 'am', 'Lauf']); // Zeitumstellung
});

test('Uhrzeit eines Termins', () => {
  const time = (text) => {
    const found = findTime(text);
    return found && [found.start, found.end, found.rest];
  };
  const cases = {
    'Zahnarzt 14:30': ['14:30', '', 'Zahnarzt'],
    'Zahnarzt um 9 Uhr': ['09:00', '', 'Zahnarzt'],
    'Zahnarzt um 9': ['09:00', '', 'Zahnarzt'],
    'Zahnarzt 14.30 Uhr, Praxis': ['14:30', '', 'Zahnarzt, Praxis'],
    'Seminar 14-16 Uhr': ['14:00', '16:00', 'Seminar'],
    'Seminar von 14 bis 16 Uhr': ['14:00', '16:00', 'Seminar'],
    'Seminar 14:15 bis 15:45': ['14:15', '15:45', 'Seminar'],
    '18 Uhr Kino': ['18:00', '', 'Kino']
  };
  for (const [text, want] of Object.entries(cases)) assert.deepEqual(time(text), want, text);
  for (const text of ['', '14:30', 'Raum 12', '4 bis 6 Leute', '25:10 Uhr Test', 'Tisch für 4', 'Bus 102', 'Uhr reparieren', 'Spiel 3:2', 'um 99 Uhr da'])
    assert.equal(time(text), null, text);
  const both = findDay('Zahnarzt Di 14:30', TODAY);
  assert.deepEqual([both.date, time(both.rest)], ['2027-01-12', ['14:30', '', 'Zahnarzt']]);
});
