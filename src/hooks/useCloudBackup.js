import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTIVE_APPS, withoutArchived } from '../utils/apps';
import { backupOf } from '../utils/backup';
import { watchBackup } from '../utils/autoBackup';
import { createCloudBackup, loadState, STATE_KEY } from '../utils/cloudBackup';
import { packInWorker } from '../utils/packWorker';
import { toISODate } from '../utils/dates';

const START_MS = 4000; // erst die App zeigen und abgleichen

/** Sichert Klarheit und noch einmal alle anderen benutzten Apps, die sich auch selbst sichern (sichern.js). Regeln in utils/cloudBackup.js. */
export function useCloudBackup({ data, updateSettings }) {
  const [state, setState] = useState(() => loadState());
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const engineRef = useRef(null);

  engineRef.current ??= createCloudBackup({
    apps: [
      ...ACTIVE_APPS,
      {
        id: 'klarheit',
        name: 'Klarheit',
        rarely: true, // Aufgaben und Termine liegen durch den Abgleich ohnehin in Nextcloud
        read: async ({ now = new Date() } = {}) => {
          const { tasks } = dataRef.current;
          if (tasks.length === 0) return null;
          return {
            content: tasks.map((t) => [t.id, t.title, t.details, t.status, t.dueDate, t.startDate, t.projectId, t.whenWhere]),
            file: backupOf(dataRef.current, toISODate(now))
          };
        },
        mark: (now) => updateSettings({ lastBackupAt: toISODate(now) })
      }
    ],
    packApp: packInWorker,
    getConfig: () => dataRef.current.settings.nextcloud,
    onChange: setState,
    onStep: setStep
  });

  const saveNow = useCallback(async (options) => {
    setRunning(true);
    try {
      return await engineRef.current.run(options);
    } finally {
      setRunning(false);
    }
  }, []);

  const enabled = Boolean(data.settings.nextcloud?.enabled);
  useEffect(() => watchBackup({ engine: engineRef.current, save: saveNow, startMs: START_MS }), [enabled, saveNow]);

  // Eine andere App hat sich inzwischen selbst gesichert
  useEffect(() => {
    const changed = (e) => e.key === STATE_KEY && setState(loadState());
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  return { ...state, apps: withoutArchived(state.apps), running, step, saveNow };
}
