import { toISODate, addDays } from '../utils/dates';

export const DEFAULT_NEXTCLOUD_SETTINGS = {
  enabled: false,
  proxyUrl: '',
  calendarHomeUrl: '',
  username: '',
  password: '',
  calendars: [],
  hiddenCalendars: [],
  taskLists: [],
  listMapping: {
    inbox: '',
    next: '',
    projects: '',
    waiting: '',
    someday: ''
  },
  lastSyncAt: ''
};

const sample = (n, fields) => ({
  id: `demo-${n}`,
  uid: `demo-${n}`,
  details: '',
  originList: fields.status,
  listHref: '',
  href: '',
  etag: '',
  rawIcs: '',
  dueDate: '',
  startDate: '',
  isFocus: false,
  focusDate: '',
  otherCategories: [],
  hasRecurrence: false,
  completedAt: '',
  ...fields
});

export function createInitialData() {
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const now = { createdAt: today, updatedAt: today };

  return {
    version: 2,
    tasks: [
      sample(1, {
        ...now,
        title: 'Nextcloud in den Einstellungen verbinden',
        details: 'Oben rechts auf das Zahnrad tippen, dann Worker-Adresse und App-Passwort eintragen.',
        status: 'next',
        isFocus: true,
        focusDate: today
      }),
      sample(2, { ...now, title: 'Zusammenfassung für Vorlesung fertigstellen', status: 'next', startDate: today, dueDate: addDays(today, 5) }),
      sample(3, { ...now, title: 'Kurz Rückmeldung an Betreuer schicken', status: 'inbox' }),
      sample(4, { ...now, title: 'Semesterprojekt', details: 'Ein Projekt fasst mehrere Aufgaben zusammen.', status: 'projects', dueDate: addDays(today, 30) }),
      sample(5, { ...now, title: 'Gliederung schreiben', status: 'next', projectId: 'demo-4' }),
      sample(6, { ...now, title: 'Unterlagen für Termin vorbereiten', status: 'next', startDate: addDays(today, 3) }),
      sample(7, { ...now, title: 'Antwort auf Terminvorschlag', details: 'Vom Projektteam. Bis dahin nichts tun.', status: 'waiting', startDate: addDays(today, 4) }),
      sample(8, { ...now, title: 'Kabelbox im Regal aussortieren', status: 'next' }),
      sample(9, { ...now, title: 'Buch zu Verhaltensdesign lesen', status: 'someday' })
    ],
    events: [
      {
        id: 'demo-e1',
        title: 'Vorlesung (Beispiel)',
        date: today,
        startTime: '11:30',
        endTime: '13:00',
        allDay: false,
        location: 'Campus',
        calendarHref: 'demo-personal',
        calendarName: 'Personal',
        calendarColor: ''
      },
      {
        id: 'demo-e2',
        title: 'Training (Beispiel)',
        date: today,
        startTime: '17:00',
        endTime: '18:30',
        allDay: false,
        location: '',
        calendarHref: 'demo-personal',
        calendarName: 'Personal',
        calendarColor: ''
      },
      {
        id: 'demo-e3',
        title: 'Zahnarzt (Beispiel)',
        date: tomorrow,
        startTime: '16:00',
        endTime: '16:30',
        allDay: false,
        location: '',
        calendarHref: 'demo-personal',
        calendarName: 'Personal',
        calendarColor: ''
      }
    ],
    settings: {
      theme: 'auto',
      lastBackupAt: '',
      daysChanged: false,
      nextcloud: { ...DEFAULT_NEXTCLOUD_SETTINGS }
    }
  };
}

export function createEmptyData(existingSettings = null) {
  return {
    version: 2,
    tasks: [],
    events: [],
    settings: existingSettings
      ? {
          ...existingSettings,
          nextcloud: {
            ...DEFAULT_NEXTCLOUD_SETTINGS,
            ...(existingSettings.nextcloud || {})
          }
        }
      : {
          theme: 'auto',
          lastBackupAt: '',
          daysChanged: false,
          nextcloud: { ...DEFAULT_NEXTCLOUD_SETTINGS }
        }
  };
}
