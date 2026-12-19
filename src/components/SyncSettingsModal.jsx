import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  RefreshCw,
  Check,
  Download,
  Upload,
  RotateCcw,
  Unlink,
  Sun,
  Moon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { discoverCollections, autoMapTaskLists } from '../utils/caldav';
import { formatRelativeTime, formatShortDate } from '../utils/dates';

const GTD_LIST_SLOTS = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'next', label: 'Nächste' },
  { key: 'projects', label: 'Projekte' },
  { key: 'waiting', label: 'Warten' },
  { key: 'someday', label: 'Irgendwann' }
];

export default function SyncSettingsModal({
  open,
  onClose,
  darkMode,
  onToggleDarkMode,
  nextcloud,
  syncStatus,
  lastBackupAt,
  onSaveNextcloud,
  onToggleCalendarVisibility,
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
  const [showConnectionForm, setShowConnectionForm] = useState(false);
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
    setShowConnectionForm(!nextcloud?.enabled);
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
          text: `Verbunden: ${discovered.calendars.length} Kalender & ${discovered.taskLists.length} Listen synchronisiert.`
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
    setShowConnectionForm(true);
    setFeedback({
      type: 'ok',
      text: 'Nextcloud-Sync pausiert. Lokale Daten bleiben erhalten.'
    });
  };

  const handleToggleCal = (href) => {
    setHiddenCalendars((prev) =>
      prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href]
    );
    if (onToggleCalendarVisibility) onToggleCalendarVisibility(href);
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--scrim)] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-surface border-t sm:border border-subtle rounded-t-2xl sm:rounded-xl p-5 space-y-5 max-h-[90dvh] overflow-y-auto safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl text-primary">Einstellungen</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 -mr-2 items-center justify-center rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* Darstellung (Dark / Light Segmented Control) */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-medium text-secondary">Darstellung</span>
          <div className="inline-flex p-1 rounded-lg bg-canvas border border-subtle">
            <button
              type="button"
              onClick={() => darkMode && onToggleDarkMode()}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs rounded-md transition-colors ${
                !darkMode
                  ? 'bg-elevated text-primary font-medium'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <Sun className="h-3.5 w-3.5" strokeWidth={1.7} />
              Hell
            </button>
            <button
              type="button"
              onClick={() => !darkMode && onToggleDarkMode()}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs rounded-md transition-colors ${
                darkMode
                  ? 'bg-elevated text-primary font-medium'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <Moon className="h-3.5 w-3.5" strokeWidth={1.7} />
              Dunkel
            </button>
          </div>
        </div>

        {/* Manueller Sync & Status */}
        {nextcloud?.enabled && (
          <div className="p-3.5 rounded-xl bg-canvas border border-subtle flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-primary">Nextcloud-Sync</p>
              <p className="text-xs text-secondary font-mono tabular-nums mt-0.5">
                {syncStatus.offline
                  ? syncStatus.pendingCount > 0
                    ? `Offline · ${syncStatus.pendingCount} wartend`
                    : 'Offline'
                  : syncStatus.syncing
                    ? 'Synchronisiert …'
                    : nextcloud.lastSyncAt
                      ? `Zuletzt ${formatRelativeTime(nextcloud.lastSyncAt)}`
                      : 'Verbunden'}
              </p>
            </div>
            <button
              type="button"
              disabled={syncStatus.syncing || syncStatus.offline}
              onClick={() => onSyncNow()}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium rounded-lg bg-elevated text-primary border border-subtle hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncStatus.syncing ? 'animate-spin text-focus' : ''}`}
                strokeWidth={1.7}
              />
              Jetzt syncen
            </button>
          </div>
        )}

        {/* Sichtbare Kalender (direkt erreichbar, da aus Header ausgelagert) */}
        {calendars.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-secondary">Sichtbare Kalender</p>
            <div className="flex flex-wrap gap-2">
              {calendars.map((cal) => {
                const active = !hiddenCalendars.includes(cal.href);
                return (
                  <button
                    key={cal.href}
                    type="button"
                    onClick={() => handleToggleCal(cal.href)}
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs rounded-lg border transition-colors ${
                      active
                        ? 'bg-elevated border-subtle text-primary font-medium'
                        : 'bg-canvas border-subtle text-muted line-through'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5 text-focus" strokeWidth={2} />}
                    {cal.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Nextcloud-Verbindung (einklappbar, wenn bereits verbunden) */}
        <div className="pt-2 border-t border-subtle space-y-3">
          <button
            type="button"
            onClick={() => setShowConnectionForm((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-[13px] font-medium text-secondary hover:text-primary transition-colors"
          >
            <span>Nextcloud-Verbindung & Listen</span>
            {showConnectionForm ? (
              <ChevronUp className="h-4 w-4 text-muted" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted" />
            )}
          </button>

          {showConnectionForm && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-secondary">
                Zugangsdaten bleiben ausschließlich lokal in deinem Browser. Nutze am besten ein
                eigenes Nextcloud-App-Passwort.
              </p>

              <form onSubmit={handleDiscoverAndConnect} className="space-y-3 text-xs">
                <div>
                  <label className="block text-secondary mb-1">Proxy-URL (Cloudflare Worker)</label>
                  <input
                    type="url"
                    required
                    value={proxyUrl}
                    onChange={(e) => setProxyUrl(e.target.value)}
                    placeholder="https://klarheit-proxy.dein-account.workers.dev"
                    className="w-full px-3 py-2.5 bg-canvas border border-subtle rounded-lg text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
                  />
                </div>

                <div>
                  <label className="block text-secondary mb-1">CalDAV-URL</label>
                  <input
                    type="url"
                    required
                    value={calendarHomeUrl}
                    onChange={(e) => setCalendarHomeUrl(e.target.value)}
                    placeholder="https://fie.nl.tabdigital.cloud/remote.php/dav/calendars/dein-login/"
                    className="w-full px-3 py-2.5 bg-canvas border border-subtle rounded-lg text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-secondary mb-1">Benutzername</label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="name@beispiel.de"
                      className="w-full px-3 py-2.5 bg-canvas border border-subtle rounded-lg text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
                    />
                  </div>

                  <div>
                    <label className="block text-secondary mb-1">App-Passwort</label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="xxxxx-xxxxx-xxxxx-xxxxx"
                      className="w-full px-3 py-2.5 bg-canvas border border-subtle rounded-lg text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={testing || syncStatus.syncing}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[42px] text-xs font-medium bg-focus text-on-accent rounded-lg disabled:opacity-40"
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
                      className="inline-flex items-center gap-1.5 px-3 min-h-[42px] text-xs text-secondary hover:text-focus transition-colors"
                    >
                      <Unlink className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Trennen
                    </button>
                  )}
                </div>
              </form>

              {taskLists.length > 0 && (
                <div className="pt-3 border-t border-subtle space-y-2.5">
                  <p className="text-[13px] font-medium text-secondary">Listen-Zuordnung</p>
                  <div className="space-y-2">
                    {GTD_LIST_SLOTS.map((slot) => (
                      <div key={slot.key} className="grid grid-cols-2 items-center gap-2 text-xs">
                        <span className="text-primary">{slot.label}</span>
                        <select
                          value={listMapping[slot.key] || ''}
                          onChange={(e) =>
                            setListMapping((prev) => ({
                              ...prev,
                              [slot.key]: e.target.value
                            }))
                          }
                          className="px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-primary focus:outline-none focus:border-focus"
                        >
                          <option value="">Nicht verknüpft</option>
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
                    className="px-3.5 min-h-[40px] text-xs font-medium rounded-lg bg-elevated border border-subtle text-primary hover:opacity-90"
                  >
                    Zuordnung übernehmen
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {(feedback.text || syncStatus.error) && (
          <p
            className={`text-xs leading-relaxed ${
              feedback.type === 'error' || syncStatus.error ? 'text-focus' : 'text-primary'
            }`}
          >
            {feedback.text || syncStatus.error}
          </p>
        )}

        {/* Lokales Backup & Reset */}
        <div className="pt-2 border-t border-subtle">
          <button
            type="button"
            onClick={() => setShowLocalTools((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-xs text-muted hover:text-secondary transition-colors"
          >
            <span>Lokales Backup & Reset</span>
            {showLocalTools ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {showLocalTools && (
            <div className="mt-3 space-y-3">
              {lastBackupAt && (
                <p className="text-[11px] text-muted font-mono tabular-nums">
                  Letztes Backup: {formatShortDate(lastBackupAt)} (ohne Passwort)
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onExport();
                    setFeedback({ type: 'ok', text: 'JSON-Backup heruntergeladen.' });
                  }}
                  className="flex items-center justify-center gap-1.5 min-h-[42px] px-3 text-xs bg-canvas border border-subtle rounded-lg text-primary hover:bg-elevated transition-colors"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
                  JSON sichern
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 min-h-[42px] px-3 text-xs bg-canvas border border-subtle rounded-lg text-primary hover:bg-elevated transition-colors"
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
                  className="inline-flex items-center gap-1.5 py-2 text-secondary hover:text-focus transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Daten leeren
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetSample();
                    setFeedback({ type: 'ok', text: 'Beispieldaten geladen.' });
                  }}
                  className="py-2 text-muted hover:text-primary transition-colors"
                >
                  Demo laden
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
