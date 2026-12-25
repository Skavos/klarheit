import { createContext, useContext, useMemo, useState } from 'react';

/** Immer nur eine Aufgabe ist aufgeklappt, auf der ganzen Seite. */
const OpenRow = createContext(null);
export const OpenRowProvider = OpenRow.Provider;

/** In der App: `key` ändert sich mit der Seite, dann ist wieder alles zu */
export function useOpenRowState(key) {
  const [open, setOpen] = useState({ key, id: '' });
  const id = open.key === key ? open.id : '';
  return useMemo(() => ({ id, setId: (next) => setOpen({ key, id: next }) }), [id, key]);
}

export function useOpenRow(id) {
  const ctx = useContext(OpenRow);
  const open = ctx?.id === id;
  return [open, (on) => ctx?.setId(on ? id : '')];
}

/** Alles zuklappen, etwa bevor sich ein Fenster mit Aufgaben öffnet */
export function useCloseRow() {
  const ctx = useContext(OpenRow);
  return () => ctx?.setId('');
}
