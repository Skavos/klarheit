const EVERY_MS = 10 * 60_000;
const AGAIN_MS = 2 * 60_000; // beim Zurückkommen
const NO_PAUSE = 0;

/**
 * Wann gesichert wird: beim Öffnen, beim Zurückkommen, sobald wieder Netz da ist, alle zehn Minuten und mit
 * `leaving` auch beim Verlassen. Klappt es beim Verlassen nicht mehr, holt es das nächste Öffnen nach.
 */
export function watchBackup({ engine, save, startMs = 0, leaving = false }) {
  const quietly = (pause) => {
    if (!navigator.onLine || engine.isFresh(pause)) return;
    void save();
  };
  const seen = () => document.visibilityState === 'visible';
  const start = setTimeout(() => quietly(leaving ? NO_PAUSE : AGAIN_MS), startMs);
  const often = setInterval(() => seen() && quietly(EVERY_MS), EVERY_MS);
  const turned = () => {
    if (seen()) quietly(AGAIN_MS);
    else if (leaving && navigator.onLine) void save({ again: true });
  };
  const online = () => quietly(leaving ? NO_PAUSE : AGAIN_MS);
  document.addEventListener('visibilitychange', turned);
  window.addEventListener('online', online);
  return () => {
    clearTimeout(start);
    clearInterval(often);
    document.removeEventListener('visibilitychange', turned);
    window.removeEventListener('online', online);
  };
}
