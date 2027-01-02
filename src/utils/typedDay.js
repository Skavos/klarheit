import { addDays, parseISO, toISODate } from './dates.js';

/*
 * Ein Tag oder eine Uhrzeit, die im Titel steht: „Bericht bis Freitag“, „Zahnarzt Di 14:30“.
 * Das ist immer nur ein Angebot. Was nicht eindeutig ist („nächste Woche“, „jeden Montag“, „für morgen“), bleibt liegen.
 */
const WEEKDAYS = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
const SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
const MONTH = '(?:Jan(?:uar)?|Feb(?:ruar)?|März|Mrz|Apr(?:il)?|Mai|Juni?|Juli?|Aug(?:ust)?|Sept?(?:ember)?|Okt(?:ober)?|Nov(?:ember)?|Dez(?:ember)?)';
const NUMBERS = { ein: 1, einem: 1, einer: 1, zwei: 2, drei: 3, vier: 4 };
// „morgen Abend“: Der Tag wird zum Datum, die Tageszeit bleibt im Titel
const PARTS = { früh: 'früh', morgen: 'morgens', vormittag: 'vormittags', mittag: 'mittags', nachmittag: 'nachmittags', abend: 'abends', nacht: 'nachts' };
const PART = `(?:\\s?(${Object.keys(PARTS).join('|')}))?`;

const START = '(?<![\\p{L}\\p{N}.,:/-])';
const END = '(?![\\p{L}\\p{N}/-])';
const LEAD = '(?:(bis|spätestens)\\s+(?:(?:zum|am|spätestens)\\s+)?|am\\s+|(?:am\\s+)?(?:nächsten|kommenden|diesen)\\s+)?(?:den\\s+)?';
const DATE = `(\\d{1,2})\\.\\s?(?:(\\d{1,2})\\.(?:\\s?(\\d{4}|\\d{2})(?!\\d))?(?!\\d)|(${MONTH})\\.?(?:\\s(\\d{4}))?${END})`;
const NAMED = `(?:${WEEKDAYS.join('|')}|sonnabend)`;
// Davor heißt es etwas anderes: „für Freitag“, „jeden Montag“, „am Morgen“, „guten Morgen“
const OTHER = /(?:^|[^\p{L}])(?:ab|für|seit|von|vom|nach|vor|zwischen|jede[nrs]?|alle|letzte[nr]?|vorige[nr]?|guten|gestern|auf|mit|der|die|das|und|oder)\s+$/iu;

const re = (body, flags = 'iu') => new RegExp(body, flags);
const pattern = {
  word: re(`${START}(?:(bis|spätestens)\\s+)?(heute|morgen|übermorgen)${PART}${END}`),
  date: re(`${START}${LEAD}(?:(?:${NAMED}|(?:${SHORT.join('|')})\\.?),?\\s+(?:den\\s+|der\\s+)?)?${DATE}`),
  name: re(`${START}${LEAD}(${NAMED})${PART}${END}`),
  // „Di“ nur mit „am“, „bis“ oder einer Uhrzeit dahinter: „So geht es“ ist kein Sonntag
  short: re(`${START}(?:(bis|[Aa]m)\\s+(${SHORT.join('|')})${END}|(${SHORT.join('|')})(?=\\.?,?\\s+(?:um\\s+)?\\d{1,2}(?::\\d\\d|\\.\\d\\d Uhr|\\s?Uhr)))\\.?`, 'u'),
  // „bis zum 15.“: der nächste 15. Nicht „am 15. Geburtstag“
  ofMonth: re(`${START}(?:(bis)\\s+(?:zum\\s+)?|am\\s+|zum\\s+)(\\d{1,2})\\.(?=\\s*$|\\s+\\p{Ll}|[,;)])`, 'u'),
  later: re(`${START}in\\s+(\\d{1,2}|${Object.keys(NUMBERS).join('|')})\\s+(tag(?:en)?|wochen?)${END}`)
};

const iso = (year, month, day) => {
  const date = new Date(year, month - 1, day, 12);
  return date.getMonth() === month - 1 && date.getDate() === day ? toISODate(date) : '';
};
/** Ohne Jahr ist der nächste gemeint, der kommt */
const nextDate = (today, month, day) => {
  const year = Number(today.slice(0, 4));
  const date = iso(year, month, day);
  return date >= today ? date : iso(year + 1, month, day);
};
const nextWeekday = (today, weekday) => addDays(today, (weekday - parseISO(today).getDay() + 7) % 7 || 7);

const read = {
  word: ([, due, word, part], today) => ({ due, part, date: addDays(today, ['heute', 'morgen', 'übermorgen'].indexOf(word.toLowerCase())) }),
  date: ([, due, day, number, year, name, longYear], today) => {
    const month = name ? MONTHS.indexOf(name.toLowerCase().replace('mrz', 'mär').slice(0, 3)) + 1 : Number(number);
    const y = Number(longYear || year || 0);
    return { due, date: y ? iso(y < 100 ? 2000 + y : y, month, Number(day)) : nextDate(today, month, Number(day)) };
  },
  name: ([, due, name, part], today) => ({ due, part, date: nextWeekday(today, WEEKDAYS.indexOf(name.toLowerCase().replace('sonnabend', 'samstag'))) }),
  short: ([, lead, a, b], today) => ({ due: lead === 'bis', date: nextWeekday(today, SHORT.indexOf(a || b)) }),
  ofMonth: ([, due, day], today) => {
    const month = Number(today.slice(5, 7));
    const year = Number(today.slice(0, 4));
    const [now, next] = [iso(year, month, Number(day)), month === 12 ? iso(year + 1, 1, Number(day)) : iso(year, month + 1, Number(day))];
    return { due, date: now >= today ? now : next };
  },
  later: ([, n, unit], today) => ({ date: addDays(today, (NUMBERS[n.toLowerCase()] || Number(n)) * (/^w/i.test(unit) ? 7 : 1)) })
};

/** Der Titel ohne die Stelle, ohne Lücken und lose Satzzeichen */
function without(text, index, length, instead = '') {
  const rest = `${text.slice(0, index)} ${instead} ${text.slice(index + length)}`
    .replace(/\s+/g, ' ')
    .replace(/ ([,;:.!?])/g, '$1')
    .replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '');
  return text.slice(0, index).trim() ? rest : rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** { date, due, rest } oder null. due: „bis …“, also eine Frist. rest: der Titel ohne den Tag, nie leer. */
export function findDay(text, today = toISODate()) {
  const found = Object.keys(pattern)
    .map((kind) => ({ kind, match: pattern[kind].exec(text || '') }))
    .filter(({ match }) => match && !OTHER.test(text.slice(0, match.index)) && !(/^morgen/i.test(match[0]) && /(?:^|\s)am\s+$/i.test(text.slice(0, match.index))))
    .map(({ kind, match }) => ({ ...read[kind](match, today), index: match.index, length: match[0].length }))
    .filter(({ date }) => date && date >= today)
    .sort((a, b) => a.index - b.index || b.length - a.length)[0];
  if (!found) return null;
  const rest = without(text, found.index, found.length, PARTS[found.part?.toLowerCase()]);
  return /[\p{L}\p{N}]/u.test(rest) ? { date: found.date, due: Boolean(found.due), rest } : null;
}

const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?';
const TIME = re(`(?<![\\p{L}\\p{N}.,:/-])(?:(um|von|ab|gegen)\\s+)?${CLOCK}(?:\\s?Uhr)?(?:\\s?(?:-|–|bis)\\s?${CLOCK})?(\\s?Uhr)?(?![\\p{L}\\p{N}]|[.,:/-]\\d)`);

const clock = (hour, minute = '00') => (Number(hour) < 24 && Number(minute) < 60 ? `${hour.padStart(2, '0')}:${minute}` : '');

/** { start, end, rest } oder null, nur für Termine. Eine bloße Zahl ist keine Uhrzeit. */
export function findTime(text) {
  const match = TIME.exec(text || '');
  if (!match) return null;
  const [all, lead, hour, minute, toHour, toMinute] = match;
  if (!/Uhr/i.test(all) && !/\d:\d\d/.test(all) && !(lead?.toLowerCase() === 'um')) return null;
  const start = clock(hour, minute);
  const end = toHour ? clock(toHour, toMinute) : '';
  const rest = without(text, match.index, all.length);
  return start && (!toHour || end) && /[\p{L}\p{N}]/u.test(rest) ? { start, end, rest } : null;
}
