import React, { useRef, useState } from 'react';
import { X, Download, Upload, RotateCcw } from 'lucide-react';
import { formatShortDate } from '../utils/dates';

export default function BackupModal({
  open,
  onClose,
  lastBackupAt,
  onExport,
  onImport,
  onResetEmpty,
  onResetSample
}) {
  const fileRef = useRef(null);
  const [status, setStatus] = useState('');

  if (!open) return null;

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImport(String(reader.result || ''));
        setStatus('Backup erfolgreich wiederhergestellt.');
      } catch {
        setStatus('Datei konnte nicht gelesen werden (ungültiges JSON).');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-paper-surface dark:bg-obsidian-surface border-t sm:border border-paper-border dark:border-obsidian-border sm:rounded-lg p-5 space-y-4 safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
            Lokale Daten & NAS-Backup
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-ink-secondary dark:text-chalk-secondary">
          Alle Aufgaben und Notizen liegen ausschließlich lokal auf diesem Gerät.
          Sichere regelmäßig eine einzelne JSON-Datei auf deinem NAS oder in deiner Nextcloud.
          {lastBackupAt && ` Letzte Sicherung: ${formatShortDate(lastBackupAt)}.`}
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              onExport();
              setStatus('JSON-Backup wurde heruntergeladen.');
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
            Backup sichern
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-medium border border-paper-border dark:border-obsidian-border text-ink dark:text-chalk rounded hover:bg-paper-subtle dark:hover:bg-obsidian-subtle"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.8} />
            Backup laden
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFile}
            className="hidden"
          />
        </div>

        {status && (
          <p className="text-xs text-accent dark:text-accent-dark">{status}</p>
        )}

        <div className="pt-3 border-t border-paper-border dark:border-obsidian-border flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              onResetEmpty();
              setStatus('App wurde geleert — bereit für deine eigenen Daten.');
            }}
            className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent dark:text-chalk-secondary dark:hover:text-accent-dark"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
            Beispieldaten leeren
          </button>

          <button
            type="button"
            onClick={() => {
              onResetSample();
              setStatus('Beispieldaten wiederhergestellt.');
            }}
            className="text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
          >
            Demo neu laden
          </button>
        </div>
      </div>
    </div>
  );
}
