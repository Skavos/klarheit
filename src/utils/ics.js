function escapeICS(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function formatLocalDateTime(dateStr, timeStr) {
  const cleanDate = dateStr.replace(/-/g, '');
  const cleanTime = (timeStr || '09:00').replace(/:/g, '').padEnd(6, '0');
  return `${cleanDate}T${cleanTime}`;
}

export function downloadEventICS(event) {
  const uid = `${event.id || Date.now()}@klarheit.local`;
  const now = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Klarheit//Local PWA//DE',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${now}`
  ];

  if (event.allDay) {
    const start = event.date.replace(/-/g, '');
    const [y, m, d] = event.date.split('-').map(Number);
    const nextDay = new Date(y, m - 1, d + 1);
    const end = `${nextDay.getFullYear()}${String(nextDay.getMonth() + 1).padStart(2, '0')}${String(
      nextDay.getDate()
    ).padStart(2, '0')}`;
    lines.push(`DTSTART;VALUE=DATE:${start}`);
    lines.push(`DTEND;VALUE=DATE:${end}`);
  } else {
    lines.push(`DTSTART:${formatLocalDateTime(event.date, event.startTime)}`);
    lines.push(`DTEND:${formatLocalDateTime(event.date, event.endTime || event.startTime)}`);
  }

  lines.push(`SUMMARY:${escapeICS(event.title)}`);
  if (event.location) lines.push(`LOCATION:${escapeICS(event.location)}`);
  if (event.category) lines.push(`CATEGORIES:${escapeICS(event.category)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (event.title || 'termin')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/gi, '-')
    .replace(/(^-|-$)/g, '');
  a.href = url;
  a.download = `${safeName || 'termin'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
