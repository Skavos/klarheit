import { test } from 'node:test';
import assert from 'node:assert/strict';
import { davRequest, deleteTaskFromNextcloud, describeSyncError, httpSyncError } from '../src/utils/caldav.js';

const config = { proxyUrl: 'https://proxy.example', username: 'ich', password: 'geheim' };
const withFetch = async (fetchImpl, run) => {
  const original = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
};
const failure = (fetchImpl) =>
  withFetch(fetchImpl, () => davRequest(config, '/remote.php/dav/x/').then(() => assert.fail('kein Fehler'), describeSyncError));

test('Serverfehler: kein Rohtext vom Server auf der Seite', async () => {
  const shown = await failure(async () => new Response('<?xml version="1.0"?><s:exception>Sabre</s:exception>', { status: 503 }));
  assert.equal(shown.error, 'Nextcloud ist gerade nicht erreichbar. Deine Änderungen sind gespeichert.');
  assert.doesNotMatch(shown.error + shown.errorDetail, /xml|Sabre/);
  assert.equal(shown.errorSetup, false);
});

test('Keine Verbindung: gleicher Satz, Technik nur im Detail', async () => {
  const shown = await failure(async () => { throw new TypeError('Failed to fetch'); });
  assert.match(shown.error, /nicht erreichbar/);
  assert.doesNotMatch(shown.error, /Worker|CORS|Proxy/);
  assert.match(shown.errorDetail, /Cloudflare Worker/);
});

test('Zugangsdaten falsch: führt in die Einstellungen', () => {
  for (const status of [401, 403, 404]) {
    const shown = describeSyncError(httpSyncError(status, '/remote.php/dav/calendars/ich/'));
    assert.equal(shown.errorSetup, true);
    assert.doesNotMatch(shown.error, /\d|remote\.php/);
  }
});

test('Unerwarteter Fehler: Text nur als Detail', () => {
  const shown = describeSyncError(new TypeError('x is undefined'));
  assert.doesNotMatch(shown.error, /undefined/);
  assert.equal(shown.errorDetail, 'x is undefined');
});

test('Löschen: 404 heißt, es ist schon weg', () =>
  withFetch(async () => new Response('', { status: 404 }), () => deleteTaskFromNextcloud(config, '/x.ics')));
