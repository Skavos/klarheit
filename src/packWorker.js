import { OTHER_APPS } from './utils/apps.js';
import { pack } from './utils/pack.js';

self.onmessage = async ({ data: { id, options } }) => {
  try {
    self.postMessage({ packed: await pack(OTHER_APPS.find((a) => a.id === id), options) });
  } catch (err) {
    self.postMessage({ failed: String(err?.message || err) });
  }
};
