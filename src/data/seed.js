import { toISODate, addDays } from '../utils/dates';

export function createInitialData() {
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const inThreeDays = addDays(today, 3);
  const inFiveDays = addDays(today, 5);
  const staleDate = addDays(today, -36);

  return {
    version: 1,
    buckets: [
      { id: 'b-proj-1', name: 'Abschlussarbeit', kind: 'project' },
      { id: 'b-proj-2', name: 'Eigene GTD-App', kind: 'project' },
      { id: 'b-area-1', name: 'Alltag & Wohnung', kind: 'area' },
      { id: 'b-area-2', name: 'Studium & Arbeit', kind: 'area' },
      { id: 'b-res-1', name: 'Lesezeichen & Ideen', kind: 'resource' }
    ],
    tasks: [
      {
        id: 't-1',
        title: 'Kapitel Methodik auf rote Faden-Lücken gegenlesen',
        details: '',
        status: 'next',
        bucketId: 'b-proj-1',
        dueDate: today,
        startDate: '',
        isFocus: true,
        waitingFor: '',
        createdAt: today,
        updatedAt: today
      },
      {
        id: 't-2',
        title: 'PWA auf GitHub Pages deployen und am Handy testen',
        details: 'Repository anlegen, pushen, Link in Chrome öffnen.',
        status: 'next',
        bucketId: 'b-proj-2',
        dueDate: today,
        startDate: '',
        isFocus: true,
        waitingFor: '',
        createdAt: today,
        updatedAt: today
      },
      {
        id: 't-3',
        title: 'Kurze Mail wegen Rückmeldung zur Präsentation senden',
        details: '',
        status: 'inbox',
        bucketId: '',
        dueDate: '',
        startDate: '',
        isFocus: false,
        waitingFor: '',
        createdAt: today,
        updatedAt: today
      },
      {
        id: 't-4',
        title: 'Fahrradlicht prüfen & Akku laden',
        details: '',
        status: 'inbox',
        bucketId: 'b-area-1',
        dueDate: '',
        startDate: '',
        isFocus: false,
        waitingFor: '',
        createdAt: today,
        updatedAt: today
      },
      {
        id: 't-5',
        title: 'Backup-Routine auf dem NAS prüfen',
        details: '',
        status: 'next',
        bucketId: 'b-proj-2',
        dueDate: '',
        startDate: inThreeDays,
        isFocus: false,
        waitingFor: '',
        createdAt: today,
        updatedAt: today
      },
      {
        id: 't-6',
        title: 'Rückmeldung zu offenen Terminvorschlägen',
        details: '',
        status: 'waiting',
        bucketId: 'b-area-2',
        dueDate: '',
        startDate: '',
        isFocus: false,
        waitingFor: 'Team / Betreuer',
        createdAt: addDays(today, -4),
        updatedAt: addDays(today, -4)
      },
      {
        id: 't-7',
        title: 'Alte Kabelbox im Regal sortieren',
        details: '',
        status: 'next',
        bucketId: 'b-area-1',
        dueDate: '',
        startDate: '',
        isFocus: false,
        waitingFor: '',
        createdAt: staleDate,
        updatedAt: staleDate
      },
      {
        id: 't-8',
        title: 'Neues Buch zu Verhaltensdesign heraussuchen',
        details: '',
        status: 'someday',
        bucketId: 'b-res-1',
        dueDate: '',
        startDate: '',
        isFocus: false,
        waitingFor: '',
        createdAt: today,
        updatedAt: today
      }
    ],
    notes: [
      {
        id: 'n-1',
        title: 'Leitlinien für diese App',
        bucketId: 'b-proj-2',
        isPinned: true,
        body: 'Keine Ordner-Labyrinthe, keine Markdown-Syntax, maximal 3 Fokus-Aufgaben am Tag. Termine mit fester Uhrzeit bleiben im Kalender.',
        checklist: [
          { id: 'c-1', text: 'Wochencheck sonntags in 5 Minuten erledigen', done: false },
          { id: 'c-2', text: 'Monatlich JSON-Backup aufs NAS sichern', done: false }
        ],
        updatedAt: today
      },
      {
        id: 'n-2',
        title: 'Einkauf & Haushalt',
        bucketId: 'b-area-1',
        isPinned: false,
        body: '',
        checklist: [
          { id: 'c-3', text: 'Hafermilch & Kaffeebohnen', done: false },
          { id: 'c-4', text: 'Spülmaschinentabs', done: true }
        ],
        updatedAt: today
      }
    ],
    events: [
      {
        id: 'e-1',
        title: 'Abstimmung Seminar-Vortrag',
        date: today,
        startTime: '11:00',
        endTime: '11:45',
        allDay: false,
        location: 'Call',
        category: 'Studium'
      },
      {
        id: 'e-2',
        title: 'Sport / Ausgleich',
        date: today,
        startTime: '18:00',
        endTime: '19:00',
        allDay: false,
        location: '',
        category: 'Privat'
      },
      {
        id: 'e-3',
        title: 'Wochenplanung',
        date: tomorrow,
        startTime: '10:00',
        endTime: '10:20',
        allDay: false,
        location: '',
        category: 'Privat'
      },
      {
        id: 'e-4',
        title: 'Status-Sync',
        date: inFiveDays,
        startTime: '09:30',
        endTime: '10:00',
        allDay: false,
        location: 'Büro',
        category: 'Arbeit'
      }
    ],
    settings: {
      darkMode: false,
      hiddenCategories: [],
      lastBackupAt: '',
      lastReviewAt: ''
    }
  };
}

export function createEmptyData() {
  return {
    version: 1,
    buckets: [
      { id: 'b-default-area', name: 'Alltag', kind: 'area' }
    ],
    tasks: [],
    notes: [],
    events: [],
    settings: {
      darkMode: false,
      hiddenCategories: [],
      lastBackupAt: '',
      lastReviewAt: ''
    }
  };
}
