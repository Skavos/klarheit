import { useState, useEffect, useCallback } from 'react';
import { createInitialData, createEmptyData } from '../data/seed';
import { toISODate } from '../utils/dates';

const STORAGE_KEY = 'klarheit_gtd_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.notes)) {
      return createInitialData();
    }
    return {
      version: 1,
      buckets: parsed.buckets || [],
      tasks: parsed.tasks || [],
      notes: parsed.notes || [],
      events: parsed.events || [],
      settings: {
        darkMode: false,
        hiddenCategories: [],
        lastBackupAt: '',
        lastReviewAt: '',
        ...(parsed.settings || {})
      }
    };
  } catch {
    return createInitialData();
  }
}

export function useLocalStore() {
  const [data, setData] = useState(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Speichern fehlgeschlagen:', err);
    }
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (data.settings.darkMode) {
      root.classList.add('dark');
      if (themeMeta) themeMeta.setAttribute('content', '#121211');
    } else {
      root.classList.remove('dark');
      if (themeMeta) themeMeta.setAttribute('content', '#F7F6F2');
    }
  }, [data.settings.darkMode]);

  const makeId = (prefix) =>
    `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const addTask = useCallback((partial) => {
    const today = toISODate();
    const task = {
      id: makeId('t'),
      title: partial.title.trim(),
      details: partial.details || '',
      status: partial.status || 'inbox',
      bucketId: partial.bucketId || '',
      dueDate: partial.dueDate || '',
      startDate: partial.startDate || '',
      isFocus: Boolean(partial.isFocus),
      waitingFor: partial.waitingFor || '',
      createdAt: today,
      updatedAt: today
    };
    setData((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    return task;
  }, []);

  const updateTask = useCallback((id, patch) => {
    const today = toISODate();
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, ...patch, updatedAt: today } : t
      )
    }));
  }, []);

  const deleteTask = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id)
    }));
  }, []);

  const addNote = useCallback((partial) => {
    const today = toISODate();
    const note = {
      id: makeId('n'),
      title: (partial.title || 'Unbenannte Notiz').trim(),
      bucketId: partial.bucketId || '',
      isPinned: Boolean(partial.isPinned),
      body: partial.body || '',
      checklist: partial.checklist || [],
      updatedAt: today
    };
    setData((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    return note;
  }, []);

  const updateNote = useCallback((id, patch) => {
    const today = toISODate();
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: today } : n
      )
    }));
  }, []);

  const deleteNote = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id)
    }));
  }, []);

  const addBucket = useCallback((name, kind) => {
    const bucket = { id: makeId('b'), name: name.trim(), kind };
    setData((prev) => ({ ...prev, buckets: [...prev.buckets, bucket] }));
    return bucket;
  }, []);

  const deleteBucket = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      buckets: prev.buckets.filter((b) => b.id !== id),
      tasks: prev.tasks.map((t) => (t.bucketId === id ? { ...t, bucketId: '' } : t)),
      notes: prev.notes.map((n) => (n.bucketId === id ? { ...n, bucketId: '' } : n))
    }));
  }, []);

  const addEvent = useCallback((partial) => {
    const event = {
      id: makeId('e'),
      title: partial.title.trim(),
      date: partial.date || toISODate(),
      startTime: partial.startTime || '09:00',
      endTime: partial.endTime || '10:00',
      allDay: Boolean(partial.allDay),
      location: partial.location || '',
      category: partial.category || 'Privat'
    };
    setData((prev) => ({ ...prev, events: [...prev.events, event] }));
    return event;
  }, []);

  const deleteEvent = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id)
    }));
  }, []);

  const updateSettings = useCallback((patch) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch }
    }));
  }, []);

  const exportBackup = useCallback(() => {
    const today = toISODate();
    const payload = {
      ...data,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klarheit-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    updateSettings({ lastBackupAt: today });
  }, [data, updateSettings]);

  const importBackup = useCallback((jsonText) => {
    const parsed = JSON.parse(jsonText);
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.notes)) {
      throw new Error('Ungültiges Backup-Format');
    }
    setData({
      version: 1,
      buckets: parsed.buckets || [],
      tasks: parsed.tasks || [],
      notes: parsed.notes || [],
      events: parsed.events || [],
      settings: {
        darkMode: data.settings.darkMode,
        hiddenCategories: [],
        lastBackupAt: toISODate(),
        lastReviewAt: '',
        ...(parsed.settings || {})
      }
    });
  }, [data.settings.darkMode]);

  const resetToEmpty = useCallback(() => {
    setData((prev) => ({
      ...createEmptyData(),
      settings: { ...createEmptyData().settings, darkMode: prev.settings.darkMode }
    }));
  }, []);

  const resetToSample = useCallback(() => {
    setData((prev) => ({
      ...createInitialData(),
      settings: { ...createInitialData().settings, darkMode: prev.settings.darkMode }
    }));
  }, []);

  return {
    data,
    addTask,
    updateTask,
    deleteTask,
    addNote,
    updateNote,
    deleteNote,
    addBucket,
    deleteBucket,
    addEvent,
    deleteEvent,
    updateSettings,
    exportBackup,
    importBackup,
    resetToEmpty,
    resetToSample
  };
}
