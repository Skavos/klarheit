import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBackupFile } from '../src/utils/backup.js';

const own = { version: 2, tasks: [{ id: 'a' }], events: [] };

test('eigene Sicherung und gemeinsame aus Tresor ergeben dasselbe', () => {
  assert.deepEqual(readBackupFile(JSON.stringify(own)), own);
  assert.deepEqual(readBackupFile(JSON.stringify({ format: 'tresor-sicherung', version: 1, apps: { klarheit: own } })), own);
});

test('fremde Dateien und Sicherungen ohne Klarheit werden abgelehnt', () => {
  for (const file of [{ exercises: [] }, null, { format: 'tresor-sicherung', version: 1, apps: { kilo: {} } }]) {
    assert.throws(() => readBackupFile(JSON.stringify(file)), /keine Sicherung aus Klarheit/);
  }
});
