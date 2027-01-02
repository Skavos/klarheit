import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { STROKE } from './Icons';
import { useKeyboard } from '../../hooks/useKeyboard';
import { useDragDown } from '../../hooks/useDragDown';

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
 * Das einzige Fenster der App, in zwei Formen:
 *   Blatt von unten   Fenster mit × oben rechts; Rückfragen haben stattdessen zwei Knöpfe. Nach unten ziehen schließt es auch
 *   `page`            ganze Seite wie „Heute“ und „Liste“: grauer Kopf, Pfeil zurück, weißes Blatt. Für alles, was man bearbeitet
 * Die Fußleiste liegt beim Daumen und bleibt über der Tastatur. `head` steht bei einer Seite im Kopf unter dem Titel.
 */
export default function Sheet({
  open,
  onClose,
  title,
  subtitle,
  aside,
  head,
  footer,
  children,
  page = false,
  size = 'md',
  showClose = true,
  fixedHeight = false,
  role = 'dialog',
  as: Tag = 'div',
  formProps,
  bodyClassName = ''
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const [z, setZ] = useState(50);
  const { inset } = useKeyboard();
  useDragDown(dialogRef, open && !page, onClose);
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

  const heading = (
    <div className="min-w-0 flex-1">
      {title && (
        <h2 id={titleId} className={page ? 'mini-title' : 'sheet-title'}>
          {title}
        </h2>
      )}
      {subtitle && <p className="note mt-0.5">{subtitle}</p>}
    </div>
  );
  // Ohne Klick auf den Grund daneben schließt eine Seite nur über den Pfeil: Daneben ist auf dem Handy nichts
  return (
    <div
      data-sheet={page && !footer ? 'page' : footer ? 'tall' : 'short'}
      className={`scrim-in fixed inset-x-0 top-0 flex justify-center bg-[var(--scrim)] sm:items-center ${page ? 'items-stretch' : 'items-end'}`}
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
        className={`flex w-full flex-col overflow-hidden outline-none sm:rounded-[28px] ${SIZES[size]} ${
          page ? 'page-in bg-page sm:h-[min(760px,92dvh)]' : `sheet-in rounded-t-[28px] bg-surface ${fixedHeight ? 'h-[92dvh] sm:h-[680px]' : 'max-h-[92dvh] sm:max-h-[86dvh]'}`
        }`}
      >
        {/* Sonst scrollt nur der Inhalt. Bei großer Schrift, wenn Kopf und Fuß allein schon füllen, das ganze Fenster */}
        <Tag {...(Tag === 'form' ? formProps : {})} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {page ? (
            <header className="shrink-0 px-5 pb-3.5 pt-[calc(14px+env(safe-area-inset-top))]">
              <div className="flex min-h-[44px] items-center gap-1">
                <button type="button" onClick={onClose} aria-label="Zurück" className="round -ml-3">
                  <ChevronLeft size={24} strokeWidth={STROKE} aria-hidden="true" />
                </button>
                {heading}
                {aside}
              </div>
              {head && <div className="mt-3">{head}</div>}
            </header>
          ) : (
            (title || showClose) && (
              <header className="flex shrink-0 items-center justify-between gap-3 pb-2 pl-8 pr-3 pt-3.5">
                {heading}
                {aside}
                {showClose && (
                  <button type="button" onClick={onClose} aria-label="Schließen" className="round round-soft">
                    <X size={21} strokeWidth={STROKE} aria-hidden="true" />
                  </button>
                )}
              </header>
            )
          )}

          <div className={`min-h-[5rem] flex-1 overflow-y-auto overscroll-contain bg-surface ${page ? 'rounded-t-[28px] px-5 pb-8 pt-5' : 'px-4 pb-3 pt-1'} ${bodyClassName}`}>{children}</div>

          {footer && <footer className={`shrink-0 bg-surface px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-2.5 ${page ? 'border-t border-subtle' : ''}`}>{footer}</footer>}
          {!footer && !page && <div className="safe-bottom shrink-0" />}
        </Tag>
      </div>
    </div>
  );
}
