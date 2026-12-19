import { toISODate, addDays } from '../utils/dates';

export const DEFAULT_NEXTCLOUD_SETTINGS = {
  enabled: false,
  proxyUrl: '',
  calendarHomeUrl: 'https://fie.nl.tabdigital.cloud/remote.php/dav/calendars/',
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

export function createInitialData() {
  const today = toISODate();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  const inThreeDays = addDays(today, 3);
  const staleDate = addDays(today, -18);

  return {
    version: 2,
    tasks: [
      {
        id: 'demo-1',
        uid: 'demo-1',
        title: 'Nextcloud-Bridge in den Einstellungen verbinden',
        details: 'Oben rechts auf das Sync-Symbol tippen und Worker-URL + App-Passwort eintragen.',
        status: 'next',
        originList: 'next',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: today,
        startDate: '',
        isFocus: true,
        focusDate: today,
        contexts: ['@leicht'],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: today,
        updatedAt: today,
        completedAt: ''
      },
      {
        id: 'demo-2',
        uid: 'demo-2',
        title: 'Zusammenfassung für Vorlesung fertigstellen',
        details: '',
        status: 'next',
        originList: 'next',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: '',
        isFocus: true,
        focusDate: yesterday,
        contexts: ['@deep'],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: yesterday,
        updatedAt: yesterday,
        completedAt: ''
      },
      {
        id: 'demo-3',
        uid: 'demo-3',
        title: 'Kurz Rückmeldung an Betreuer schicken',
        details: '',
        status: 'inbox',
        originList: 'inbox',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: '',
        isFocus: false,
        focusDate: '',
        contexts: ['@leicht'],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: today,
        updatedAt: today,
        completedAt: ''
      },
      {
        id: 'demo-4',
        uid: 'demo-4',
        title: 'Bachelorarbeit / Semesterprojekt strukturieren',
        details: 'Projekt-Beispiel: Im Wochencheck prüfen, ob es einen klaren nächsten Schritt gibt.',
        status: 'projects',
        originList: 'projects',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: '',
        isFocus: false,
        focusDate: '',
        contexts: [],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: today,
        updatedAt: today,
        completedAt: ''
      },
      {
        id: 'demo-5',
        uid: 'demo-5',
        title: 'Unterlagen für Termin vorbereiten',
        details: '',
        status: 'next',
        originList: 'next',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: inThreeDays,
        isFocus: false,
        focusDate: '',
        contexts: ['@deep'],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: today,
        updatedAt: today,
        completedAt: ''
      },
      {
        id: 'demo-6',
        uid: 'demo-6',
        title: 'Antwort auf Terminvorschlag',
        details: '',
        status: 'waiting',
        originList: 'waiting',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: '',
        isFocus: false,
        focusDate: '',
        contexts: [],
        otherCategories: [],
        waitingFor: 'Projektteam',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: addDays(today, -4),
        updatedAt: addDays(today, -4),
        completedAt: ''
      },
      {
        id: 'demo-7',
        uid: 'demo-7',
        title: 'Kabelbox im Regal aussortieren',
        details: '',
        status: 'next',
        originList: 'next',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: '',
        isFocus: false,
        focusDate: '',
        contexts: ['@leicht'],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: staleDate,
        updatedAt: staleDate,
        completedAt: ''
      },
      {
        id: 'demo-8',
        uid: 'demo-8',
        title: 'Buch zu Verhaltensdesign lesen',
        details: '',
        status: 'someday',
        originList: 'someday',
        listHref: '',
        href: '',
        etag: '',
        rawIcs: '',
        dueDate: '',
        startDate: '',
        isFocus: false,
        focusDate: '',
        contexts: [],
        otherCategories: [],
        waitingFor: '',
        deferCount: 0,
        hasRecurrence: false,
        createdAt: today,
        updatedAt: today,
        completedAt: ''
      }
    ],
    events: [
      {
        id: 'demo-e1',
        title: 'Vorlesung (Beispiel — wird durch Nextcloud ersetzt)',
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
        title: 'No-Gi & Gi Training',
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
        title: 'Weekly Review',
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
      darkMode: false,
      lastBackupAt: '',
      lastReviewAt: '',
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
          darkMode: false,
          lastBackupAt: '',
          lastReviewAt: '',
          nextcloud: { ...DEFAULT_NEXTCLOUD_SETTINGS }
        }
  };
}
