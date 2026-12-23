/*
 * Eine App lesen und zum Hochladen fertig machen. Bei Recall mit vielen Antworten dauert das auf dem Handy
 * spürbar, deshalb läuft es neben der App her (packWorker.js) und nur zur Not in ihr selbst.
 */
import { OTHER_APPS } from './apps.js';

async function hash(content) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(content)));
  return [...new Uint8Array(bytes)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** `print`: Fingerabdruck des Inhalts. `text`: die fertige Datei, bei `light` nicht dabei. null: nichts zu sichern */
export async function pack(app, options) {
  const read = await app.read(options);
  if (!read) return null;
  const print = await hash(read.content);
  if (options.light) return { print };
  const text = JSON.stringify(read.file);
  JSON.parse(text);
  return { print, text };
}

/** `make`: erzeugt den Worker. Er kommt nur an die Datenbanken, nicht an localStorage (Looping, Klarheit). */
export const packAside = (make) => async (app, options) => {
  if (!app.db || !OTHER_APPS.includes(app)) return pack(app, options);
  let worker;
  try {
    worker = make();
    return await new Promise((ok, fail) => {
      worker.onmessage = ({ data }) => (data.failed ? fail(new Error(data.failed)) : ok(data.packed));
      worker.onerror = (e) => fail(Object.assign(new Error(e.message || 'Worker startet nicht'), { noWorker: true }));
      worker.postMessage({ id: app.id, options });
    });
  } catch (err) {
    if (!worker || err.noWorker) return pack(app, options);
    throw err;
  } finally {
    worker?.terminate();
  }
};
