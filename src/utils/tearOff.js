/**
 * Blatt abreißen: eine Kopie des Kalenderblatts löst sich von der Heftleiste und fällt nach unten,
 * darunter liegt schon der nächste Tag. Nur beim Tagesabschluss, nie bei „Bewegung reduzieren“.
 */
export function tearOff(page) {
  if (!page?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { left, top, width } = page.getBoundingClientRect();
  const copy = page.cloneNode(true);
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  Object.assign(copy.style, {
    position: 'fixed',
    left: `${left}px`,
    top: `${top + 22}px`,
    width: `${width}px`,
    maxWidth: 'none',
    margin: '0',
    borderTop: '0',
    zIndex: '25', // über dem neuen Blatt, unter der Navigation
    pointerEvents: 'none',
    transformOrigin: '100% 0'
  });
  copy.classList.add('sheet-torn');
  document.body.appendChild(copy);
  const done = () => copy.remove();
  copy
    .animate(
      [
        { transform: 'none', easing: 'ease-out' },
        { transform: 'translateY(6px) rotate(-2.5deg)', offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { transform: 'translateY(110vh) rotate(-9deg)' }
      ],
      { duration: 750, fill: 'forwards' }
    )
    .finished.then(done, done);
}
