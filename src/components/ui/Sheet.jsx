import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useKeyboard } from '../../hooks/useKeyboard';

// Stapel offener Sheets: Esc schließt nur das oberste, Scroll-Lock solange eines offen ist.
const stack = [];

/** Oberstes Fenster schließen (Zurück-Taste). Gibt false zurück, wenn keines offen ist. */
export function closeTopSheet() {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export const isSheetOpen = () => stack.length > 0;

function lockScroll() {
  document.body.style.overflow = stack.length > 0 ? 'hidden' : '';
}

const SIZES = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg'
};

/**
 * Einziges Modal-/Bottom-Sheet-Primitive der App.
 * - Titel, optionaler Untertitel
 * - × oben rechts in jedem Fenster; Rückfragen haben stattdessen „Abbrechen“
 * - Footer liegt in der Daumenzone und bleibt über der Tastatur
 */
export default function Sheet({
  open,
  onClose,
  title,
  subtitle,
  eyebrow,
  headerAside,
  footer,
  children,
  size = 'md',
  showClose = true,
  fixedHeight = false,
  role = 'dialog',
  as: Tag = 'div',
  formProps,
  bodyClassName = 'space-y-5'
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const [z, setZ] = useState(50);
  const { inset } = useKeyboard();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const token = { close: () => onCloseRef.current?.() };
    const dialog = dialogRef.current;
    const previous = document.activeElement;
    // Ein automatisch gewähltes Eingabefeld behält den Fokus.
    if (!dialog.contains(previous)) dialog.focus({ preventScroll: true });
    stack.push(token);
    setZ(50 + stack.length * 2);
    lockScroll();

    const onKey = (e) => {
      if (stack[stack.length - 1] !== token || e.defaultPrevented) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
      }
      if (e.key !== 'Tab') return;
      // Am Rand im obersten Fenster bleiben, auch nach einem Schrittwechsel.
      const fields = [...dialog.querySelectorAll('button, input, textarea, select, a[href], [tabindex]')]
        .filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
      const active = document.activeElement;
      if (!fields.includes(active) || active === (e.shiftKey ? fields[0] : fields.at(-1))) {
        e.preventDefault();
        const next = e.shiftKey ? fields.at(-1) : fields[0];
        (next || dialog).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const idx = stack.indexOf(token);
      if (idx >= 0) stack.splice(idx, 1);
      lockScroll();
      if (previous?.isConnected && (document.activeElement === document.body || dialog.contains(document.activeElement))) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-sheet={footer ? 'tall' : 'short'}
      className="fixed inset-x-0 top-0 flex items-end justify-center bg-[var(--scrim)] sm:items-center"
      style={{ zIndex: z, bottom: inset }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full flex-col bg-surface ${
          SIZES[size]
        } ${fixedHeight ? 'h-[92dvh] sm:h-[680px]' : 'max-h-[92dvh] sm:max-h-[86dvh]'}`}
      >
        <Tag {...(Tag === 'form' ? formProps : {})} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {/* Sonst scrollt nur der Inhalt. Bei großer Schrift, wenn Kopf und Fuß allein schon füllen, das ganze Fenster */}
          {/* Heftleiste wie am Kalenderblatt */}
          <div className="flex h-[18px] shrink-0 items-center justify-center bg-[var(--sheet-edge)]" aria-hidden="true">
            <span className="h-[3px] w-9 bg-[var(--sheet-staple)]" />
          </div>

          {(title || showClose || headerAside) && (
            <header className="flex shrink-0 items-start justify-between gap-3 px-5 pb-3 pt-3 sm:pt-5">
              <div className="min-w-0 flex-1">
                {eyebrow && <div className="mb-1">{eyebrow}</div>}
                {title && (
                  <h2 id={titleId} className="sheet-title">
                    {title}
                  </h2>
                )}
                {subtitle && <p className="mt-1 text-sm leading-relaxed text-secondary">{subtitle}</p>}
              </div>
              <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-0.5">
                {headerAside}
                {showClose && (
                  <button type="button" onClick={onClose} aria-label="Schließen" className="icon-btn">
                    <X className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </button>
                )}
              </div>
            </header>
          )}

          <div className={`min-h-[5rem] flex-1 overflow-y-auto px-5 pb-5 ${bodyClassName}`}>
            {children}
          </div>

          {footer && (
            <footer className="safe-bottom shrink-0 border-t border-subtle px-5 pt-3 sm:pb-4">{footer}</footer>
          )}
          {!footer && <div className="safe-bottom shrink-0" />}
        </Tag>
      </div>
    </div>
  );
}
