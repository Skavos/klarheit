import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/instrument-sans/wght.css';
import App from './App.jsx';
import './index.css';
import { isSheetOpen } from './components/ui/Sheet';
import { setUpPress } from './utils/press';
import { registerSW } from 'virtual:pwa-register';

// Updates holen: beim Öffnen, beim Zurückkehren und stündlich. Eine neue Version wartet, bis die App im
// Hintergrund und kein Fenster offen ist, oder bis zum nächsten Start. Nie lädt die Seite neu, während man etwas tut.
let waiting = false;
const update = registerSW({
  immediate: true,
  onNeedRefresh() {
    waiting = true;
    updateIfQuiet();
  },
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => {
      if (navigator.onLine) reg.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    setInterval(check, 60 * 60 * 1000);
  }
});
function updateIfQuiet() {
  if (waiting && document.visibilityState === 'hidden' && !isSheetOpen()) update(true);
}
document.addEventListener('visibilitychange', updateIfQuiet);

setUpPress();
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
