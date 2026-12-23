/*
 * Die unsichtbare Seite, über die jede App sich selbst sichert, ohne dass Klarheit offen sein muss:
 * Die App bettet `/klarheit/sichern.html#kilo` ein. So bleiben Passwort und Regeln an einem Ort, und keine
 * andere App spricht selbst mit einem Server. Der Stand steht im gemeinsamen Speicher (STATE_KEY).
 */
import { OTHER_APPS } from './utils/apps';
import { watchBackup } from './utils/autoBackup';
import { createCloudBackup, STATE_KEY } from './utils/cloudBackup';
import { packInWorker } from './utils/packWorker';
import { STORAGE_KEY } from './utils/storageKeys';

const SHOWN_MS = 800; // so lange ist das Symbol mindestens zu sehen, statt nur aufzublitzen
const app = OTHER_APPS.find((a) => a.id === window.location.hash.slice(1));

if (window.parent === window || !app) {
  window.location.replace('./');
} else {
  const tell = (running) => window.parent.postMessage({ type: STATE_KEY, running }, window.location.origin);
  const engine = createCloudBackup({
    apps: [app],
    packApp: packInWorker,
    getConfig: () => {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)).settings.nextcloud;
      } catch {
        return null;
      }
    }
  });
  let open = 0;
  const save = async (options) => {
    const since = Date.now();
    if (open++ === 0) tell(true);
    try {
      await engine.run(options);
    } finally {
      setTimeout(() => --open === 0 && tell(false), Math.max(0, SHOWN_MS - (Date.now() - since)));
    }
  };
  watchBackup({ engine, save, leaving: true });
}
