import { formatDate, toISODate } from './dates.js';

const changes = (n) => (n === 1 ? '1 Änderung' : `${n} Änderungen`);

/** um 9:05, gestern um 21:40, am 12. Dez. */
function when(iso, now) {
  const at = new Date(iso);
  const day = toISODate(at);
  const today = toISODate(now);
  const time = `${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;
  if (day === today) return `um ${time}`;
  const words = formatDate(day, { relative: true, today });
  return words === 'Gestern' ? `gestern um ${time}` : `am ${words}`;
}

/**
 * Die leise Zeile am Ende jeder Seite: Ist alles in Nextcloud? Sie behauptet nur, was stimmt:
 * Wartet noch etwas, steht das da, und bei einer Störung steht nie „abgeglichen“ (die Störung hat ihre eigene Zeile).
 */
export function syncLine({ connected, offline, pendingCount = 0, error = '' }, lastSyncAt, now = new Date()) {
  if (!connected) return '';
  if (offline) return pendingCount > 0 ? `Offline, ${changes(pendingCount)} ${pendingCount === 1 ? 'wartet' : 'warten'}` : 'Offline';
  if (/Änderung/.test(error)) return ''; // Die Störung nennt die Zahl selbst
  if (pendingCount > 0) return `${changes(pendingCount)} noch nicht in Nextcloud`;
  if (error || !lastSyncAt) return '';
  return `Zuletzt abgeglichen ${when(lastSyncAt, now)}`;
}
