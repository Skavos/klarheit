import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepLocalEdits } from '../src/utils/merge.js';
import { parseVtodoToTask, serializeTaskToVtodoIcs } from '../src/utils/caldav.js';

test('keepLocalEdits: während des Ladens Geändertes, Neues und Gelöschtes bleibt', () => {
  const remote = [{ id: 'a', v: 'alt' }, { id: 'b', v: 'server' }, { id: 'weg', v: 'server' }];
  const local = [{ id: 'a', v: 'neu' }, { id: 'b', v: 'alt' }, { id: 'frisch', v: 'neu' }];
  const merged = keepLocalEdits(remote, local, new Set(['a', 'frisch', 'weg']));
  assert.deepEqual(Object.fromEntries(merged.map((x) => [x.id, x.v])), { a: 'neu', frisch: 'neu', b: 'server' });
});

test('keepLocalEdits: neuer Termin wird nicht doppelt, wenn der Server ihn unter anderer Id liefert', () => {
  const merged = keepLocalEdits([{ id: 'nc-1', href: '/x.ics' }], [{ id: 'lokal', href: '/x.ics' }], new Set(['lokal']));
  assert.deepEqual(merged.map((x) => x.id), ['lokal']);
});

test('„Wann und wo?“ und wichtiger Tag überstehen den Weg über Nextcloud', () => {
  const ics = serializeTaskToVtodoIcs({
    id: 'u1', uid: 'u1', title: 'Test', details: '', status: 'next', contexts: [], isFocus: true, focusDate: '2026-12-16',
    whenWhere: 'nach dem Essen, am Tisch; kurz', planB: 'abends; zu Hause', dueDate: '', startDate: '', deferCount: 0
  });
  const back = parseVtodoToTask(ics, { href: '/u1.ics', etag: '', listStatus: 'next', listHref: '/l/' });
  assert.equal(back.whenWhere, 'nach dem Essen, am Tisch; kurz');
  assert.equal(back.planB, 'abends; zu Hause');
  assert.equal(back.isFocus, true);
  assert.equal(back.focusDate, '2026-12-16');
});
