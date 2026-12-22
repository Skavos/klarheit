import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers/dav.js';

/** Fester Zufall, damit ein Fehler wiederholbar ist */
function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const LISTS = ['inbox', 'next', 'projects', 'waiting', 'someday'];
const RUNS = Number(process.env.CHAOS_RUNS || 40);
const FIRST = Number(process.env.CHAOS_SEED || 1);

test(`Drei Geräte, wackelige Verbindung, ${RUNS} Durchläufe: am Ende überall dasselbe, nichts weg, nichts doppelt`, async (t) => {
  // Zwischen zwei Schritten vergeht Zeit; Nextcloud merkt sich Änderungen sekundengenau
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  for (let seed = FIRST; seed < FIRST + RUNS; seed++) {
    const rnd = random(seed);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const w = await world();
    const devices = [w.device(), w.device(), w.device()];
    const created = new Set();
    const deleted = new Set();
    let n = 0;

    const act = (d) => {
      const ids = d.data().tasks.map((t) => t.id);
      const roll = rnd();
      if (ids.length === 0 || roll < 0.3) {
        const id = `t${seed}-${n++}`;
        d.task.add({ id, title: `Aufgabe ${id}`, status: pick(LISTS) });
        created.add(id);
      } else if (roll < 0.55) d.task.set(pick(ids), { status: pick(LISTS) });
      else if (roll < 0.75) d.task.set(pick(ids), rnd() < 0.5 ? { details: `Notiz ${n++}` } : { whenWhere: `Ort ${n++}` });
      else if (roll < 0.85) d.task.set(pick(ids), { status: 'done', completedAt: '2026-12-22' });
      else {
        const id = pick(ids);
        const snapshot = d.task.del(id);
        if (rnd() < 0.5) d.task.restore(snapshot);
        else deleted.add(id);
      }
    };

    for (let step = 0; step < 14; step++) {
      const d = pick(devices);
      t.mock.timers.tick(5000);
      for (let i = 0; i < 1 + rnd() * 3; i++) act(d);
      w.rules.length = 0;
      const roll = rnd();
      const kind = pick([{ drop: true }, { dropAfter: true }, { status: 503 }, { before: () => act(d) }]);
      if (roll < 0.6) w.rules.push({ method: pick(['PUT', 'DELETE', 'REPORT', undefined]), match: new RegExp(pick(['next', 'eingang', 'warten', '.'])), ...kind });
      await d.sync();
    }
    w.rules.length = 0;
    for (let round = 0; round < 3; round++) for (const d of devices) {
      t.mock.timers.tick(5000);
      assert.equal(await d.sync(), true, `Durchlauf ${seed}`);
    }

    const files = (await Promise.all(['eingang', 'next', 'projekte', 'warten', 'spaeter'].map((k) => w.server.list(`/remote.php/dav/calendars/test/${k}/`)))).flat();
    const onServer = files.map((f) => f.ics.match(/^UID:(.*)$/m)[1].trim()).sort();
    assert.deepEqual(onServer, [...new Set(onServer)], `Durchlauf ${seed}: doppelt in Nextcloud`);
    for (const id of created) if (!deleted.has(id)) assert.ok(onServer.includes(id), `Durchlauf ${seed}: ${id} ist weg`);
    const view = (d) => d.data().tasks.map((t) => [t.id, t.status, t.originList, t.details, t.whenWhere].join('|')).sort();
    for (const d of devices) {
      assert.deepEqual(d.queue(), [], `Durchlauf ${seed}: noch etwas eingereiht`);
      assert.deepEqual(view(d), view(devices[0]), `Durchlauf ${seed}: Geräte verschieden`);
      assert.equal(d.data().tasks.length, onServer.length, `Durchlauf ${seed}`);
    }
  }
});
