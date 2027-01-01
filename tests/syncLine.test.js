import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncLine } from '../src/utils/syncLine.js';

const now = new Date(2026, 11, 14, 9, 10);
const at = (...d) => new Date(...d).toISOString();
const line = (status, last = at(2026, 11, 14, 9, 5)) => syncLine({ connected: true, offline: false, pendingCount: 0, error: '', ...status }, last, now);

test('Die Zeile am Ende der Seite sagt, ob alles in Nextcloud ist', () => {
  assert.equal(line({}), 'Zuletzt abgeglichen um 9:05');
  assert.equal(line({}, at(2026, 11, 13, 21, 40)), 'Zuletzt abgeglichen gestern um 21:40');
  assert.equal(line({}, at(2026, 11, 10, 8, 0)), 'Zuletzt abgeglichen am 10. Dez.');
  assert.equal(line({ pendingCount: 1 }), '1 Änderung noch nicht in Nextcloud');
  assert.equal(line({ offline: true }), 'Offline');
  assert.equal(line({ offline: true, pendingCount: 1 }), 'Offline, 1 Änderung wartet');
  assert.equal(line({ offline: true, pendingCount: 3 }), 'Offline, 3 Änderungen warten');
  assert.equal(line({ connected: false }), '');
});

test('Solange etwas wartet oder stört, steht nie „abgeglichen“ da', () => {
  for (const offline of [true, false]) {
    for (const pendingCount of [0, 1, 7]) {
      for (const error of ['', 'Nextcloud antwortet nicht.']) {
        const text = line({ offline, pendingCount, error });
        assert.equal(/abgeglichen/i.test(text), !offline && pendingCount === 0 && !error, text);
      }
    }
  }
  assert.equal(line({}, ''), '');
});
