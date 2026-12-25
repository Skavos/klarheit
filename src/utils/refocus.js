/**
 * Tag abschließen stellt scharf: Heute verschwimmt, darunter wird morgen klar.
 * Nur beim Tagesabschluss, nie bei „Bewegung reduzieren“. Gespeichert ist da schon alles.
 */
export function refocus(page) {
  if (!page?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { left, top, width } = page.getBoundingClientRect();
  const copy = page.cloneNode(true);
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  Object.assign(copy.style, {
    position: 'fixed',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    maxWidth: 'none',
    margin: '0',
    background: 'var(--bg-surface)',
    zIndex: '25', // über der neuen Seite, unter der Navigation
    pointerEvents: 'none'
  });
  document.body.appendChild(copy);
  const done = () => copy.remove();
  copy
    .animate([{ filter: 'blur(0)', opacity: 1 }, { filter: 'blur(9px)', opacity: 1, offset: 0.6 }, { filter: 'blur(11px)', opacity: 0 }], {
      duration: 620,
      easing: 'ease-in',
      fill: 'forwards'
    })
    .finished.then(done, done);
  page.animate([{ filter: 'blur(11px)' }, { filter: 'blur(11px)', offset: 0.4 }, { filter: 'blur(0)' }], { duration: 1100, easing: 'ease-out' });
}
