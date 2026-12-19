import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Cloud,
  RefreshCw,
  Check,
  Download,
  Upload,
  RotateCcw,
  Unlink
} from 'lucide-react';
import { discoverCollections, autoMapTaskLists } from '../utils/caldav';
import { formatRelativeTime, formatShortDate } from '../utils/dates';

const GTD_LIST_SLOTS = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'next', label: 'Nächste Schritte' },
  { key: 'projects', label: 'Projekte' },
  { key: 'waiting', label: 'Warten auf' },
  { key: 'someday', label: 'Irgendwann' }
];

export default function SyncSettingsModal({
  open,
  onClose,
  nextcloud,
  syncStatus,
  lastBackupAt,
  onSaveNextcloud,
  onSyncNow,
  onExport,
  onImport,
  onResetEmpty,
  onResetSample
}) {
  const fileRef = useRef(null);
  const [proxyUrl, setProxyUrl] = useState('');
  const [calendarHomeUrl, setCalendarHomeUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [calendars, setCalendars] = useState([]);
  const [hiddenCalendars, setHiddenCalendars] = useState([]);
  const [taskLists, setTaskLists] = useState([]);
  const [listMapping, setListMapping] = useState({});
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [showLocalTools, setShowLocalTools] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProxyUrl(nextcloud?.proxyUrl || '');
    setCalendarHomeUrl(
      nextcloud?.calendarHomeUrl || 'https://fie.nl.tabdigital.cloud/remote.php/dav/calendars/'
    );
    setUsername(nextcloud?.username || '');
    setPassword(nextcloud?.password || '');
    setCalendars(nextcloud?.calendars || []);
    setHiddenCalendars(nextcloud?.hiddenCalendars || []);
    setTaskLists(nextcloud?.taskLists || []);
    setListMapping(nextcloud?.listMapping || {});
    setFeedback({ type: '', text: '' });
  }, [open, nextcloud]);

  if (!open) return null;

  const handleDiscoverAndConnect = async (e) => {
    e.preventDefault();
    setTesting(true);
    setFeedback({ type: '', text: '' });

    const draft = {
      proxyUrl: proxyUrl.trim().replace(/\/+$/, ''),
      calendarHomeUrl: calendarHomeUrl.trim(),
      username: username.trim(),
      password
    };

    try {
      const discovered = await discoverCollections(draft);
      const autoMapped = autoMapTaskLists(discovered.taskLists);
      // Preserve any existing manual mapping if the href still exists
      const validTaskHrefs = new Set(discovered.taskLists.map((l) => l.href));
      const mergedMapping = { ...autoMapped };
      for (const slot of GTD_LIST_SLOTS) {
        if (listMapping[slot.key] && validTaskHrefs.has(listMapping[slot.key])) {
          mergedMapping[slot.key] = listMapping[slot.key];
        }
      }

      setCalendars(discovered.calendars);
      setTaskLists(discovered.taskLists);
      setListMapping(mergedMapping);

      const nextConfig = {
        ...nextcloud,
        ...draft,
        enabled: true,
        calendars: discovered.calendars,
        hiddenCalendars,
        taskLists: discovered.taskLists,
        listMapping: mergedMapping
      };

      onSaveNextcloud(nextConfig);
      const ok = await onSyncNow(nextConfig);

      if (ok) {
        setFeedback({
          type: 'ok',
          text: `Verbunden: ${discovered.calendars.length} Kalender & ${discovered.taskLists.length} Aufgabenlisten synchronisiert.`
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Verbindung fehlgeschlagen.'
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveMappingAndSync = async () => {
    const nextConfig = {
      ...nextcloud,
      proxyUrl: proxyUrl.trim().replace(/\/+$/, ''),
      calendarHomeUrl: calendarHomeUrl.trim(),
      username: username.trim(),
      password,
      enabled: true,
      calendars,
      hiddenCalendars,
      taskLists,
      listMapping
    };
    onSaveNextcloud(nextConfig);
    const ok = await onSyncNow(nextConfig);
    if (ok) {
      setFeedback({ type: 'ok', text: 'Zuordnung gespeichert und synchronisiert.' });
    }
  };

  const handleDisconnect = () => {
    onSaveNextcloud({ enabled: false });
    setFeedback({
      type: 'ok',
      text: 'Nextcloud-Sync pausiert. Lokale Daten bleiben erhalten.'
    });
  };

  const toggleCalendar = (href) => {
    setHiddenCalendars((prev) =>
      prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href]
    );
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImport(String(reader.result || ''));
        setFeedback({ type: 'ok', text: 'JSON-Backup wiederhergestellt.' });
      } catch {
        setFeedback({ type: 'error', text: 'Ungültige JSON-Datei.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-paper-surface dark:bg-obsidian-surface border-t sm:border border-paper-border dark:border-obsidian-border sm:rounded-lg p-5 space-y-5 max-h-[90vh] overflow-y-auto safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-accent dark:text-accent-dark" strokeWidth={1.7} />
            <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
              Nextcloud CalDAV-Sync
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-ink-secondary dark:text-chalk-secondary">
          Synchronisiert deine Nextcloud-Kalender (read-only) und deine 5 GTD-Aufgabenlisten (2-Wege mit Tasks.org).
          Zugangsdaten bleiben ausschließlich lokal in deinem Browser.
          {nextcloud?.lastSyncAt && ` Letzter Sync: ${formatRelativeTime(nextcloud.lastSyncAt)}.`}
        </p>

        <form onSubmit={handleDiscoverAndConnect} className="space-y-3 text-xs">
          <div>
            <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
              Cloudflare Worker Proxy-URL
            </label>
            <input
              type="url"
              required
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              placeholder="https://klarheit-proxy.dein-account.workers.dev"
              className="w-full px-2.5 py-2 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
            />
          </div>

          <div>
            <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
              Nextcloud CalDAV-URL (Kalender-Home)
            </label>
            <input
              type="url"
              required
              value={calendarHomeUrl}
              onChange={(e) => setCalendarHomeUrl(e.target.value)}
              placeholder="https://fie.nl.tabdigital.cloud/remote.php/dav/calendars/dein-login/"
              className="w-full px-2.5 py-2 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Nextcloud Benutzername
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="name@beispiel.de"
                className="w-full px-2.5 py-2 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
              />
            </div>

            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Nextcloud App-Passwort
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="xxxxx-xxxxx-xxxxx-xxxxx"
                className="w-full px-2.5 py-2 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={testing || syncStatus.syncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded disabled:opacity-40"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${testing || syncStatus.syncing ? 'animate-spin' : ''}`}
                strokeWidth={1.8}
              />
              {testing ? 'Verbinde …' : 'Verbinden & Listen erkennen'}
            </button>

            {nextcloud?.enabled && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-ink-secondary hover:text-accent dark:text-chalk-secondary dark:hover:text-accent-dark"
              >
                <Unlink className="h-3.5 w-3.5" strokeWidth={1.6} />
                Trennen
              </button>
            )}
          </div>
        </form>

        {(feedback.text || syncStatus.error) && (
          <p
            className={`text-xs leading-relaxed ${
              feedback.type === 'error' || syncStatus.error
                ? 'text-accent dark:text-accent-dark'
                : 'text-ink dark:text-chalk'
            }`}
          >
            {feedback.text || syncStatus.error}
          </p>
        )}

        {/* Erkannte Kalender & GTD-Listen-Zuordnung */}
        {(calendars.length > 0 || taskLists.length > 0) && (
          <div className="pt-4 border-t border-paper-border dark:border-obsidian-border space-y-4">
            {calendars.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary dark:text-chalk-secondary">
                  Sichtbare Kalender (Read-Only)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {calendars.map((cal) => {
                    const active = !hiddenCalendars.includes(cal.href);
                    return (
                      <button
                        key={cal.href}
                        type="button"
                        onClick={() => toggleCalendar(cal.href)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border transition-colors ${
                          active
                            ? 'border-ink text-ink dark:border-chalk dark:text-chalk font-medium'
                            : 'border-paper-border dark:border-obsidian-border text-ink-muted dark:text-chalk-muted line-through'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" strokeWidth={2} />}
                        {cal.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {taskLists.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary dark:text-chalk-secondary">
                  GTD-Listen-Zuordnung (2-Wege-Sync)
                </p>
                <div className="space-y-2">
                  {GTD_LIST_SLOTS.map((slot) => (
                    <div
                      key={slot.key}
                      className="grid grid-cols-2 items-center gap-2 text-xs"
                    >
                      <span className="text-ink dark:text-chalk">{slot.label}</span>
                      <select
                        value={listMapping[slot.key] || ''}
                        onChange={(e) =>
                          setListMapping((prev) => ({
                            ...prev,
                            [slot.key]: e.target.value
                          }))
                        }
                        className="px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                      >
                        <option value="">— Nicht verknüpft —</option>
                        {taskLists.map((tl) => (
                          <option key={tl.href} value={tl.href}>
                            {tl.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveMappingAndSync}
                  disabled={syncStatus.syncing}
                  className="mt-2 px-3 py-1.5 text-xs font-medium border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk hover:bg-paper-subtle dark:hover:bg-obsidian-subtle"
                >
                  Zuordnung übernehmen & jetzt syncen
                </button>
              </div>
            )}
          </div>
        )}

        {/* Lokales Backup & Demo-Reset (einklappbar, sekundär) */}
        <div className="pt-3 border-t border-paper-border dark:border-obsidian-border">
          <button
            type="button"
            onClick={() => setShowLocalTools((v) => !v)}
            className="text-xs text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
          >
            {showLocalTools
              ? 'Lokales Backup & Reset ausblenden'
              : 'Lokales JSON-Backup & Reset …'}
          </button>

          {showLocalTools && (
            <div className="mt-3 space-y-3">
              {lastBackupAt && (
                <p className="text-[11px] text-ink-muted dark:text-chalk-muted">
                  Letztes lokales Backup: {formatShortDate(lastBackupAt)} (ohne Passwort).
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onExport();
                    setFeedback({ type: 'ok', text: 'JSON-Backup heruntergeladen.' });
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk hover:bg-paper-subtle dark:hover:bg-obsidian-subtle"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
                  JSON sichern
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk hover:bg-paper-subtle dark:hover:bg-obsidian-subtle"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.7} />
                  JSON laden
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFile}
                  className="hidden"
                />
              </div>
              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onResetEmpty();
                    setFeedback({ type: 'ok', text: 'Lokale Daten geleert.' });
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
                    setFeedback({ type: 'ok', text: 'Beispieldaten geladen.' });
                  }}
                  className="text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                >
                  Demo neu laden
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
