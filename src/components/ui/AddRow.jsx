import React from 'react';
import { Plus } from 'lucide-react';

/** Etwas dazuschreiben, überall gleich: Zeile zum Tippen, rechts das Plus. Steht als letzte Zeile unter einer Reihe. */
export default function AddRow({ value, onChange, onAdd, placeholder, label = placeholder, autoFocus = false }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAdd();
      }}
      className="row items-center [--cut:0px]"
    >
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="done"
        autoFocus={autoFocus}
        className="h-[50px] min-w-0 flex-1 border-0 bg-transparent p-0 text-primary"
      />
      <button type="submit" disabled={!value.trim()} aria-label="Hinzufügen" className="grid h-[50px] w-[50px] shrink-0 place-items-center justify-items-end disabled:opacity-50">
        <span className="add">
          <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
        </span>
      </button>
    </form>
  );
}
