import { packAside } from './pack';

/** Getrennt von pack.js, weil nur der Browser und Vite diese Adresse auflösen */
export const packInWorker = packAside(() => new Worker(new URL('../packWorker.js', import.meta.url), { type: 'module' }));
