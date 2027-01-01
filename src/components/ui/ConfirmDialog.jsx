import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import Sheet from './Sheet';

const ConfirmContext = createContext(() => Promise.resolve(false));

/**
 * Zentrales Bestätigungsdialog-Primitive für ALLE destruktiven Aktionen.
 * const confirm = useConfirm();
 * if (await confirm({ title, message, confirmLabel })) { … }
 */
export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        resolverRef.current = resolve;
        setDialog({ cancelLabel: 'Behalten', danger: true, ...opts });
      }),
    []
  );

  const settle = (result) => {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setDialog(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Sheet
        open={Boolean(dialog)}
        onClose={() => settle(false)}
        title={dialog?.title}
        size="sm"
        showClose={false}
        role="alertdialog"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" autoFocus onClick={() => settle(false)} className="btn btn-secondary">
              {dialog?.cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => settle(true)}
              className={`btn ${dialog?.danger ? 'btn-danger-solid' : 'btn-primary'}`}
            >
              {dialog?.confirmLabel}
            </button>
          </div>
        }
      >
        {dialog?.message && <p className="px-4 pb-2 leading-snug text-secondary">{dialog.message}</p>}
      </Sheet>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
