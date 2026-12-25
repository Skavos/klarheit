/**
 * Der Finger sieht sofort, was er trifft. `:active` reicht dafür nicht: Firefox auf dem Handy wartet erst ab, ob
 * gescrollt wird, und dann ist ein kurzer Tipp schon vorbei (gemessen: gar nichts zu sehen).
 * Die Hauptaktion und der Kreis zum Abhaken antworten bei der Berührung. Alles andere liegt dort, wo man auch
 * scrollt: Es wartet einen Moment und bleibt still, wenn sich stattdessen die Seite bewegt.
 */
const HOLD_MS = 70;
const WAIT_MS = 50;

export function setUpPress() {
  let down = null;
  let wait = 0;
  const show = (el) => {
    clearTimeout(wait);
    wait = 0;
    el.dataset.down = '';
  };
  const release = (tapped) => {
    const el = down;
    down = null;
    if (!el) return;
    if (wait && tapped) show(el);
    clearTimeout(wait);
    wait = 0;
    setTimeout(() => el !== down && delete el.dataset.down, HOLD_MS);
  };
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || !(e.target instanceof Element)) return;
    release(false);
    const el = e.target.closest('button, a, label');
    if (!el || el.matches(':disabled') || e.target.matches('input, select, textarea')) return;
    down = el;
    if (el.matches('.btn-primary, .check, .plus')) show(el);
    else wait = setTimeout(() => show(el), WAIT_MS);
  });
  document.addEventListener('pointerup', () => release(true));
  document.addEventListener('pointercancel', () => release(false));
}
