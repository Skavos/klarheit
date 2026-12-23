import test from 'node:test';
import assert from 'node:assert/strict';
import { trackKeyboard } from '../src/hooks/useKeyboard.js';

const field = { tagName: 'TEXTAREA' };

test('Tastatur: offen mit Textfeld, zu ohne', () => {
  const track = trackKeyboard();
  assert.equal(track({ field: null, height: 943 }).open, false);
  assert.equal(track({ field, height: 943 }).open, true, 'schon bevor sie hochfährt');
  assert.equal(track({ field, height: 603 }).open, true);
  assert.equal(track({ field: null, height: 603 }).open, false);
});

test('Eine einzelne falsche Höhe blendet die Navigation nicht dauerhaft aus', () => {
  const track = trackKeyboard();
  track({ field, height: 603 });
  track({ field: null, height: 1283 });
  assert.equal(track({ field: null, height: 943 }).open, false);
  // auch nicht umgekehrt: Beim nächsten Tippen gilt sie wieder als offen
  assert.equal(track({ field, height: 603 }).open, true);
});

test('Geteilter Bildschirm ist keine Tastatur', () => {
  const track = trackKeyboard();
  track({ field: null, height: 943 });
  assert.equal(track({ field: null, height: 560 }).open, false);
});

test('Zurück-Geste schließt die Tastatur, das Feld bleibt aktiv: zu, und beim nächsten Tippen wieder offen', () => {
  const track = trackKeyboard();
  track({ field, height: 943 });
  track({ field, height: 603 });
  assert.deepEqual(track({ field, height: 943 }), { inset: 0, open: false, focusedEl: null });
  assert.equal(track({ field, height: 603 }).open, true);
});

test('Andere Tastatur (Zahlen, Emojis) im selben Feld gilt weiter als offen', () => {
  const track = trackKeyboard();
  track({ field, height: 603 });
  assert.equal(track({ field, height: 680 }).open, true);
});

test('Verdeckt die Tastatur das Bild (iOS), sagt inset um wie viel, sonst 0', () => {
  const track = trackKeyboard();
  assert.equal(track({ field, height: 500, innerHeight: 800, offsetTop: 40 }).inset, 260);
  assert.equal(track({ field: null, height: 500, innerHeight: 800 }).inset, 0);
});
