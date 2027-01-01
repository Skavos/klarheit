import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Liest die Design-Tokens direkt aus src/index.css, damit der Test jede Farbänderung mitprüft.
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

function tokens(selector) {
  const escaped = selector.replace('.', '\\.');
  const block = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`))[1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

function parse(value) {
  if (value.startsWith('#')) {
    return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).concat(1);
  }
  const [r, g, b, a = 1] = value.match(/rgba?\(([^)]+)\)/)[1].split(',').map(Number);
  return [r, g, b, a];
}

const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);

function luminance([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = tokens(':root');
const themes = { hell: light, dunkel: { ...light, ...tokens('.dark') } };

for (const [name, t] of Object.entries(themes)) {
  const backgrounds = {
    surface: parse(t['bg-surface']),
    elevated: parse(t['bg-surface-elevated']),
    page: parse(t['bg-page'])
  };
  // Unter dem Finger liegt ein Hauch darüber, auf dem Blatt wie in einer Gruppe
  for (const bg of ['surface', 'elevated']) backgrounds[`${bg} gedrückt`] = over(parse(t.press), backgrounds[bg]);
  const solid = Object.entries(backgrounds);
  backgrounds['accent-soft auf surface'] = over(parse(t['accent-soft']), backgrounds.surface);
  // Runde Knöpfe und Umschalter
  for (const bg of ['surface', 'elevated']) backgrounds[`soft auf ${bg}`] = over(parse(t.soft), backgrounds[bg]);

  test(`Kontrast ${name}: Haupt- und Sekundärtext ≥ 7:1 (AAA)`, () => {
    for (const fg of ['text-primary', 'text-secondary']) {
      for (const [bgName, bg] of solid) {
        const r = ratio(parse(t[fg]), bg);
        assert.ok(r >= 7, `${fg} auf ${bgName}: ${r.toFixed(2)}`);
      }
    }
  });

  test(`Fahne und Rückmeldung ${name}: die Fahne ≥ 3:1, die Rückmeldung ≥ 7:1`, () => {
    for (const [bgName, bg] of solid) {
      const r = ratio(parse(t.mark), bg);
      assert.ok(r >= 3, `mark auf ${bgName}: ${r.toFixed(2)}`);
    }
    assert.ok(ratio(parse(t['text-toast']), parse(t['bg-toast'])) >= 7);
    assert.ok(ratio(parse(t['text-primary']), parse(t['bg-segment'])) >= 7);
  });

  test(`Kontrast ${name}: übrige Textfarben ≥ 4,5:1 (AA)`, () => {
    for (const fg of ['text-muted', 'accent-text', 'due', 'warning', 'danger']) {
      for (const [bgName, bg] of Object.entries(backgrounds)) {
        const r = ratio(parse(t[fg]), bg);
        assert.ok(r >= 4.5, `${fg} auf ${bgName}: ${r.toFixed(2)}`);
      }
    }
    for (const fill of ['accent-fill', 'danger-fill']) {
      const r = ratio(parse(t['text-on-accent']), parse(t[fill]));
      assert.ok(r >= 4.5, `text-on-accent auf ${fill}: ${r.toFixed(2)}`);
    }
  });

  test(`Kontrast ${name}: Eingaberahmen & Checkboxen ≥ 3:1`, () => {
    for (const [bgName, bg] of solid) {
      const r = ratio(parse(t['border-strong']), bg);
      assert.ok(r >= 3, `border-strong auf ${bgName}: ${r.toFixed(2)}`);
    }
  });
}
