import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/commissioner/wght.css';
import '@fontsource-variable/besley/wght.css';
import App from './App.jsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Updates zuverlässig holen: beim Öffnen/Zurückkehren in die App und stündlich.
// Neue Version → Service Worker übernimmt sofort und die Seite lädt einmal neu.
registerSW({
  immediate: true,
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

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
