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
  const [ya, ma, da] = isoA.split('-').map(Number);
  const [yb, mb, db] = isoB.split('-').map(Number);
  const a = Date.UTC(ya, ma - 1, da);
  const b = Date.UTC(yb, mb - 1, db);
  return Math.floor((b - a) / 86400000);
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const today = toISODate();
  const diff = daysBetween(today, isoDate);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === -1) return 'Gestern';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
}

export function formatHeaderDate(date = new Date()) {
  return date.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
}

export function isDeferred(task, today = toISODate()) {
  return Boolean(task.startDate && task.startDate > today && task.status !== 'done');
}

export function isStaleTask(task, today = toISODate()) {
  if (task.status !== 'next' || isDeferred(task, today)) return false;
  const ref = (task.updatedAt || task.createdAt || today).slice(0, 10);
  return daysBetween(ref, today) >= 30;
}

export function taskAgeDays(task, today = toISODate()) {
  const ref = (task.updatedAt || task.createdAt || today).slice(0, 10);
  return Math.max(0, daysBetween(ref, today));
}
