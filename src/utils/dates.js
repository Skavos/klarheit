export function toISODate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const [ya, ma, da] = isoA.slice(0, 10).split('-').map(Number);
  const [yb, mb, db] = isoB.slice(0, 10).split('-').map(Number);
  const a = Date.UTC(ya, ma - 1, da);
  const b = Date.UTC(yb, mb - 1, db);
  return Math.floor((b - a) / 86400000);
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const clean = isoDate.slice(0, 10);
  const today = toISODate();
  const diff = daysBetween(today, clean);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === -1) return 'Gestern';
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const showYear = Math.abs(diff) > 180 && y !== new Date().getFullYear();
  return dt.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(showYear ? { year: '2-digit' } : {})
  });
}

export function formatCompactDate(isoDate) {
  if (!isoDate) return '';
  const clean = isoDate.slice(0, 10);
  const today = toISODate();
  const diff = daysBetween(today, clean);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === -1) return 'Gestern';
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const showYear = Math.abs(diff) > 180 && y !== new Date().getFullYear();
  return dt
    .toLocaleDateString('de-DE', {
      day: 'numeric',
      month: 'short',
      ...(showYear ? { year: '2-digit' } : {})
    })
    .replace(/\.$/, '');
}

export function formatDaysAgo(days) {
  if (days === null || days === undefined || Number.isNaN(days)) return '';
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  return `vor ${days} Tagen`;
}

export function formatDayCount(days) {
  const n = Math.max(0, Number(days) || 0);
  return `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
}

export function formatHeaderDate(date = new Date()) {
  return date.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
}

export function formatRelativeTime(isoTimestamp) {
  if (!isoTimestamp) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoTimestamp).getTime()) / 1000));
  if (diffSec < 45) return 'gerade eben';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `vor ${mins} Min.`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `vor ${hours} Std.`;
  const days = Math.floor(hours / 24);
  return `vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}`;
}

export function isDeferred(task, today = toISODate()) {
  return Boolean(task.startDate && task.startDate > today && task.status !== 'done');
}

export function isStaleFocus(task, today = toISODate()) {
  if (!task.isFocus || task.status === 'done' || isDeferred(task, today)) return false;
  return Boolean(task.focusDate && task.focusDate < today);
}

export function isActiveFocusToday(task, today = toISODate()) {
  if (!task.isFocus || task.status === 'done' || isDeferred(task, today)) return false;
  return !task.focusDate || task.focusDate >= today;
}

export function isStaleTask(task, today = toISODate()) {
  if (task.status !== 'next' || isDeferred(task, today)) return false;
  const ref = (task.updatedAt || task.createdAt || today).slice(0, 10);
  return daysBetween(ref, today) >= 14;
}

export function taskAgeDays(task, today = toISODate()) {
  const ref = (task.updatedAt || task.createdAt || today).slice(0, 10);
  return Math.max(0, daysBetween(ref, today));
}

export function parseTimeMinutes(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function calcBookedMinutes(eventsForDay) {
  const intervals = [];
  for (const ev of eventsForDay) {
    if (ev.allDay) continue;
    const start = parseTimeMinutes(ev.startTime);
    const end = parseTimeMinutes(ev.endTime);
    if (start == null || end == null || end <= start) continue;
    intervals.push([start, end]);
  }
  if (intervals.length === 0) return 0;
  // Merge overlapping intervals so double-booked slots aren't counted twice
  intervals.sort((a, b) => a[0] - b[0]);
  const merged = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const prev = merged[merged.length - 1];
    if (intervals[i][0] <= prev[1]) {
      prev[1] = Math.max(prev[1], intervals[i][1]);
    } else {
      merged.push(intervals[i]);
    }
  }
  return merged.reduce((sum, [s, e]) => sum + (e - s), 0);
}

export function formatDurationHours(minutes, { approx = false } = {}) {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes} Min.`;
  const hours = minutes / 60;
  const rounded = approx ? Math.round(hours) : Math.round(hours * 2) / 2;
  return `${approx ? 'ca. ' : ''}${String(rounded).replace('.', ',')} Std.`;
}

export function toCalDavUtcStamp(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}
