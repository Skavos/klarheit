import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Download, Upload, Trash2, Unlink, Sun, Moon, ChevronDown, Check } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import Segmented from './ui/Segmented';
import Chip, { ChipRow } from './ui/Chip';
import { useConfirm } from './ui/ConfirmDialog';
import { discoverCollections, autoMapTaskLists } from '../utils/caldav';
import { formatRelativeTime, formatDateNumeric } from '../utils/dates';

const GTD_LIST_SLOTS = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'next', label: 'Nächste' },
  { key: 'projects', label: 'Projekte' },
  { key: 'waiting', label: 'Warten' },
  { key: 'someday', label: 'Später' }
];

function Disclosure({ open, onToggle, label, children }) {
  return (
    <div className="border-t border-subtle pt-2">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[44px] w-full items-center justify-between text-[13px] font-medium text-secondary hover:text-primary"
      >
        <span>{label}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.8} />
      </button>
      {open && <div className="space-y-4 pb-1 pt-2">{children}</div>}
    </div>
  );
}

export default function SettingsSheet({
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
  const confirm = useConfirm();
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
    setCalendarHomeUrl(nextcloud?.calendarHomeUrl || 'https://fie.nl.tabdigital.cloud/remote.php/dav/calendars/');
    setUsername(nextcloud?.username || '');
    setPassword(nextcloud?.password || '');
    setCalendars(nextcloud?.calendars || []);
    setHiddenCalendars(nextcloud?.hiddenCalendars || []);
    setTaskLists(nextcloud?.taskLists || []);
    setListMapping(nextcloud?.listMapping || {});
    setShowConnectionForm(!nextcloud?.enabled);
    setFeedback({ type: '', text: '' });
  }, [open, nextcloud]);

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
          text: `Verbunden: ${discovered.calendars.length} Kalender und ${discovered.taskLists.length} Listen synchronisiert.`
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Verbindung fehlgeschlagen.' });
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
    if (ok) setFeedback({ type: 'ok', text: 'Zuordnung gespeichert und synchronisiert.' });
  };

  const handleDisconnect = async () => {
    const ok = await confirm({
      title: 'Nextcloud trennen?',
      message: 'Der Sync wird pausiert. Deine lokalen Daten und die Daten in Nextcloud bleiben erhalten.',
      confirmLabel: 'Trennen'
    });
    if (!ok) return;
    onSaveNextcloud({ enabled: false });
    setShowConnectionForm(true);
    setFeedback({ type: 'ok', text: 'Nextcloud-Sync pausiert. Lokale Daten bleiben erhalten.' });
  };

  const handleResetEmpty = async () => {
    const ok = await confirm({
      title: 'Alle lokalen Daten löschen?',
      message:
        'Aufgaben, Termine und noch nicht synchronisierte Änderungen auf diesem Gerät werden entfernt. Nextcloud bleibt unberührt — beim nächsten Sync wird von dort neu geladen.',
      confirmLabel: 'Alles löschen'
    });
    if (!ok) return;
    onResetEmpty();
    setFeedback({ type: 'ok', text: 'Lokale Daten gelöscht.' });
  };

  const handleResetSample = async () => {
    const ok = await confirm({
      title: 'Demo laden?',
      message: 'Die Beispieldaten ersetzen deine aktuellen lokalen Aufgaben und Termine.',
      confirmLabel: 'Demo laden',
      danger: false
    });
    if (!ok) return;
    onResetSample();
    setFeedback({ type: 'ok', text: 'Beispieldaten geladen.' });
  };

  const handleToggleCal = (href) => {
    setHiddenCalendars((prev) => (prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href]));
    onToggleCalendarVisibility?.(href);
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const ok = await confirm({
        title: 'Backup laden?',
        message: `„${file.name}“ ersetzt deine aktuellen lokalen Daten.`,
        confirmLabel: 'Backup laden',
        danger: false
      });
      if (!ok) return;
      try {
        onImport(String(reader.result || ''));
        setFeedback({ type: 'ok', text: 'JSON-Backup wiederhergestellt.' });
      } catch {
        setFeedback({ type: 'error', text: 'Ungültige JSON-Datei.' });
      }
    };
    reader.readAsText(file);
  };

  const syncLine = syncStatus.offline
    ? syncStatus.pendingCount > 0
      ? `Offline, ${syncStatus.pendingCount} Änderungen warten`
      : 'Offline'
    : syncStatus.syncing
      ? 'Synchronisiert …'
      : nextcloud?.lastSyncAt
        ? `Zuletzt ${formatRelativeTime(nextcloud.lastSyncAt)}`
        : 'Verbunden';

  const errorText = feedback.type === 'error' ? feedback.text : syncStatus.error;

  return (
    <Sheet open={open} onClose={onClose} title="Einstellungen" size="lg">
      <div className="flex items-center justify-between gap-3">
        <span className="section-title">Darstellung</span>
        <Segmented
          className="w-[200px]"
          label="Darstellung"
          value={darkMode ? 'dark' : 'light'}
          onChange={(v) => (v === 'dark') !== darkMode && onToggleDarkMode()}
          options={[
            { value: 'light', label: 'Hell', icon: Sun },
            { value: 'dark', label: 'Dunkel', icon: Moon }
          ]}
        />
      </div>

      {nextcloud?.enabled && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-subtle bg-canvas p-3.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">Nextcloud-Sync</p>
            <p className="mt-0.5 text-xs tabular-nums text-secondary">{syncLine}</p>
          </div>
          <button
            type="button"
            disabled={syncStatus.syncing || syncStatus.offline}
            onClick={() => onSyncNow()}
            className="btn btn-secondary shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${syncStatus.syncing ? 'animate-spin text-accent' : ''}`} strokeWidth={1.7} />
            Jetzt syncen
          </button>
        </div>
      )}

      {calendars.length > 0 && (
        <div>
          <span className="field-label">Sichtbare Kalender</span>
          <ChipRow>
            {calendars.map((cal) => {
              const active = !hiddenCalendars.includes(cal.href);
              return (
                <Chip key={cal.href} active={active} onClick={() => handleToggleCal(cal.href)} icon={active ? Check : undefined}>
                  {cal.name}
                </Chip>
              );
            })}
          </ChipRow>
        </div>
      )}

      <Disclosure
        open={showConnectionForm}
        onToggle={() => setShowConnectionForm((v) => !v)}
        label="Nextcloud-Verbindung & Listen"
      >
        <p className="text-xs leading-relaxed text-secondary">
          Zugangsdaten bleiben ausschließlich lokal in deinem Browser. Nutze am besten ein eigenes Nextcloud-App-Passwort.
        </p>

        <form onSubmit={handleDiscoverAndConnect} className="space-y-4">
          <Field label="Proxy-URL (Cloudflare Worker)">
            {(id) => (
              <input id={id} type="url" required value={proxyUrl} onChange={(e) => setProxyUrl(e.target.value)} placeholder="https://klarheit-proxy.dein-account.workers.dev" className="input text-sm" />
            )}
          </Field>
          <Field label="CalDAV-URL">
            {(id) => (
              <input id={id} type="url" required value={calendarHomeUrl} onChange={(e) => setCalendarHomeUrl(e.target.value)} placeholder="https://…/remote.php/dav/calendars/dein-login/" className="input text-sm" />
            )}
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
            <Field label="Benutzername">
              {(id) => (
                <input id={id} type="text" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="name@beispiel.de" className="input text-sm" />
              )}
            </Field>
            <Field label="App-Passwort">
              {(id) => (
                <input id={id} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="xxxxx-xxxxx-xxxxx-xxxxx" className="input text-sm" />
              )}
            </Field>
          </div>
          <button type="submit" disabled={testing || syncStatus.syncing} className="btn btn-primary w-full">
            <RefreshCw className={`h-4 w-4 ${testing || syncStatus.syncing ? 'animate-spin' : ''}`} strokeWidth={1.8} />
            {testing ? 'Verbinde …' : 'Verbinden & Listen erkennen'}
          </button>
        </form>

        {taskLists.length > 0 && (
          <div className="space-y-3 border-t border-subtle pt-4">
            <span className="section-title">Listen-Zuordnung</span>
            {GTD_LIST_SLOTS.map((slot) => (
              <Field key={slot.key} label={slot.label}>
                {(id) => (
                  <select
                    id={id}
                    value={listMapping[slot.key] || ''}
                    onChange={(e) => setListMapping((prev) => ({ ...prev, [slot.key]: e.target.value }))}
                    className="input text-sm"
                  >
                    <option value="">Nicht verknüpft</option>
                    {taskLists.map((tl) => (
                      <option key={tl.href} value={tl.href}>
                        {tl.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            ))}
            <button type="button" onClick={handleSaveMappingAndSync} disabled={syncStatus.syncing} className="btn btn-secondary w-full">
              Zuordnung übernehmen
            </button>
          </div>
        )}

        {nextcloud?.enabled && (
          <div className="border-t border-subtle pt-4">
            <button type="button" onClick={handleDisconnect} className="btn btn-danger w-full">
              <Unlink className="h-4 w-4" strokeWidth={1.7} />
              Nextcloud trennen
            </button>
          </div>
        )}
      </Disclosure>

      {(feedback.text || syncStatus.error) && (
        <p role="status" className={`text-xs leading-relaxed ${errorText ? 'text-danger' : 'text-primary'}`}>
          {errorText || feedback.text}
        </p>
      )}

      <Disclosure open={showLocalTools} onToggle={() => setShowLocalTools((v) => !v)} label="Lokales Backup & Reset">
        {lastBackupAt && (
          <p className="text-xs tabular-nums text-secondary">Letztes Backup: {formatDateNumeric(lastBackupAt)} (ohne Passwort)</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onExport();
              setFeedback({ type: 'ok', text: 'JSON-Backup heruntergeladen.' });
            }}
            className="btn btn-secondary"
          >
            <Download className="h-4 w-4" strokeWidth={1.7} />
            JSON sichern
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary">
            <Upload className="h-4 w-4" strokeWidth={1.7} />
            JSON laden
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFile} className="hidden" />
        </div>
        <button type="button" onClick={handleResetSample} className="btn btn-ghost w-full border border-subtle">
          Demo laden
        </button>

        <div className="space-y-2 border-t border-subtle pt-5">
          <p className="text-xs text-secondary">Gefahrenbereich</p>
          <button type="button" onClick={handleResetEmpty} className="btn btn-danger w-full">
            <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            Alle lokalen Daten löschen
          </button>
        </div>
      </Disclosure>
    </Sheet>
  );
}
