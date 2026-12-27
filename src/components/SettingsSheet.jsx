import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Download, Upload, Check, CloudUpload } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import Segmented from './ui/Segmented';
import Chip, { ChipRow } from './ui/Chip';
import Disclosure from './ui/Disclosure';
import { useConfirm } from './ui/ConfirmDialog';
import { discoverCollections, autoMapTaskLists, describeSyncError } from '../utils/caldav';
import { ACTIVE_APPS } from '../utils/apps';
import { FOLDER, problemText } from '../utils/cloudBackup';
import { formatRelativeTime, formatDateNumeric } from '../utils/dates';

const GTD_LIST_SLOTS = [
  { key: 'inbox', label: 'Liste, Eingang' },
  { key: 'next', label: 'Liste, neue Aufgaben' },
  { key: 'projects', label: 'Projekte' },
  { key: 'waiting', label: 'Warten' },
  { key: 'someday', label: 'Irgendwann' }
];

const APP_NAMES = Object.fromEntries([...ACTIVE_APPS.map((a) => [a.id, a.name]), ['klarheit', 'Klarheit']]);

export default function SettingsSheet({
  open,
  toConnection = false, // gleich beim Nextcloud-Zugang öffnen
  onClose,
  theme,
  onChangeTheme,
  nextcloud,
  syncStatus,
  lastBackupAt,
  cloudBackup,
  onSaveNextcloud,
  onToggleCalendarVisibility,
  onSyncNow,
  onDiscardStuck,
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
  const [showApps, setShowApps] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProxyUrl(nextcloud?.proxyUrl || '');
    setCalendarHomeUrl(nextcloud?.calendarHomeUrl || '');
    setUsername(nextcloud?.username || '');
    setPassword(nextcloud?.password || '');
    setCalendars(nextcloud?.calendars || []);
    setHiddenCalendars(nextcloud?.hiddenCalendars || []);
    setTaskLists(nextcloud?.taskLists || []);
    setListMapping(nextcloud?.listMapping || {});
    setShowConnectionForm(toConnection);
    setFeedback({ type: '', text: '' });
    // Nur beim Öffnen: Ein Abgleich im Hintergrund darf nichts überschreiben, was gerade getippt wird
  }, [open]);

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
        listMapping: mergedMapping,
        discoveredAt: new Date().toISOString()
      };

      onSaveNextcloud(nextConfig);
      const ok = await onSyncNow({ reconcile: true });
      if (ok) {
        setFeedback({
          type: 'ok',
          text: `Verbunden: ${discovered.calendars.length} Kalender und ${discovered.taskLists.length} Listen abgeglichen.`
        });
      }
    } catch (err) {
      const { error, errorDetail } = describeSyncError(err);
      setFeedback({ type: 'error', text: error, detail: errorDetail });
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
    const ok = await onSyncNow({ reconcile: true });
    if (ok) setFeedback({ type: 'ok', text: 'Zuordnung gespeichert und abgeglichen.' });
  };

  const handleDisconnect = async () => {
    const ok = await confirm({
      title: 'Nextcloud trennen?',
      message: 'Es wird nichts mehr abgeglichen, und deine Apps werden dort nicht mehr gesichert. Die Daten hier und in Nextcloud bleiben erhalten.',
      confirmLabel: 'Trennen'
    });
    if (!ok) return;
    onSaveNextcloud({ enabled: false });
    setShowConnectionForm(true);
    setFeedback({ type: 'ok', text: 'Getrennt. Deine Daten sind noch da.' });
  };

  const handleDiscardStuck = async () => {
    const ok = await confirm({
      title: 'Änderungen verwerfen?',
      message: 'Dann gilt wieder, was in Nextcloud steht. Was es nur hier gibt, bleibt auf diesem Gerät.',
      confirmLabel: 'Verwerfen'
    });
    if (ok) onDiscardStuck();
  };

  const handleResetEmpty = async () => {
    const ok = await confirm({
      title: 'Alle lokalen Daten löschen?',
      message:
        'Aufgaben, Termine und noch nicht abgeglichene Änderungen auf diesem Gerät werden entfernt. Nextcloud bleibt unberührt, beim nächsten Abgleich wird von dort neu geladen.',
      confirmLabel: 'Alles löschen'
    });
    if (!ok) return;
    onResetEmpty();
    setFeedback({ type: 'ok', text: 'Lokale Daten gelöscht.' });
  };

  const handleResetSample = async () => {
    const ok = await confirm({
      title: 'Beispieldaten laden?',
      message: `Sie ersetzen alle Aufgaben und Termine auf diesem Gerät${nextcloud?.enabled ? ', und Nextcloud wird getrennt' : ''}. Speichere vorher eine Sicherung, wenn du sie behalten willst.`,
      confirmLabel: 'Ersetzen'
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
        title: 'Sicherung laden?',
        message: `„${file.name}“ ersetzt, was auf diesem Gerät ist.${nextcloud?.enabled ? ' Was davon in Nextcloud fehlt, wird dort wieder angelegt. Neueres in Nextcloud bleibt.' : ''}`,
        confirmLabel: 'Sicherung laden',
        danger: false
      });
      if (!ok) return;
      try {
        onImport(String(reader.result || ''));
        setFeedback({ type: 'ok', text: 'Sicherung geladen.' });
      } catch {
        setFeedback({ type: 'error', text: 'Diese Datei lässt sich nicht lesen.' });
      }
    };
    reader.readAsText(file);
  };

  const syncLine = syncStatus.offline
    ? syncStatus.pendingCount > 0
      ? `Offline, ${syncStatus.pendingCount} Änderungen warten`
      : 'Offline'
    : syncStatus.syncing
      ? 'Gleicht ab'
      : nextcloud?.lastSyncAt
        ? `Zuletzt abgeglichen ${formatRelativeTime(nextcloud.lastSyncAt)}`
        : 'Verbunden';

  const savedApps = Object.entries(cloudBackup.apps).map(([id, a]) => ({ ...a, id, name: APP_NAMES[id] || id }));
  const backupLine = cloudBackup.running
    ? cloudBackup.step
      ? `Sichert ${cloudBackup.step.name}, ${cloudBackup.step.at} von ${cloudBackup.step.of}`
      : 'Prüft, was neu ist'
    : cloudBackup.problem
      ? problemText(cloudBackup.problem)
      : cloudBackup.okAt
        ? `Zuletzt ${formatRelativeTime(cloudBackup.okAt)}`
        : 'Startet gleich';

  const errorText = feedback.type === 'error' ? feedback.text : syncStatus.error;
  const errorDetail = feedback.type === 'error' ? feedback.detail : syncStatus.errorDetail;

  return (
    <Sheet open={open} onClose={onClose} title="Einstellungen" size="lg">
      <div>
        <span className="field-label">Darstellung</span>
        <Segmented
          label="Darstellung"
          value={theme}
          onChange={onChangeTheme}
          options={[
            { value: 'auto', label: 'Automatisch' },
            { value: 'light', label: 'Hell' },
            { value: 'dark', label: 'Dunkel' }
          ]}
        />
      </div>

      {nextcloud?.enabled && (
        <div className="flex items-center justify-between gap-3 strip py-3.5">
          <div className="min-w-0">
            <p className="text-base font-semibold text-primary">Nextcloud</p>
            <p className="mt-0.5 text-sm tabular-nums text-secondary">{syncLine}</p>
          </div>
          <button
            type="button"
            disabled={syncStatus.syncing || syncStatus.offline}
            onClick={() => onSyncNow()}
            className="btn btn-secondary shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${syncStatus.syncing ? 'animate-spin text-accent' : ''}`} strokeWidth={1.7} />
            Abgleichen
          </button>
        </div>
      )}

      {nextcloud?.enabled && (
        <div>
          <div className="flex items-center justify-between gap-3 strip py-3.5">
            <div className="min-w-0">
              <p className="text-base font-semibold text-primary">Sicherung aller Apps</p>
              <p className="mt-0.5 text-sm leading-snug tabular-nums text-secondary" role="status">{backupLine}</p>
            </div>
            <button
              type="button"
              disabled={cloudBackup.running || syncStatus.offline}
              onClick={() => cloudBackup.saveNow({ force: true })}
              className="btn btn-secondary shrink-0"
            >
              <CloudUpload className="h-4 w-4" strokeWidth={1.7} />
              Sichern
            </button>
          </div>
          {savedApps.length > 0 && (
            <Disclosure open={showApps} onToggle={() => setShowApps((v) => !v)} label="Was in Nextcloud liegt" summary={savedApps.map((a) => a.name).join(', ')}>
              <ul className="pb-2">
                {savedApps.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
                    <span className="text-base text-primary">{a.name}</span>
                    <span className="text-sm tabular-nums text-secondary">
                      {a.at ? formatRelativeTime(a.at) : 'noch nicht'}
                      {a.problem ? ', gerade nicht lesbar' : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="pb-3 text-sm leading-relaxed text-secondary">
                Die Dateien liegen im Ordner „{FOLDER}“. Von selbst wird nie etwas geladen. Brauchst du eine, wähle in der App „Sicherung laden“ und die neueste Datei mit ihrem Namen.
              </p>
            </Disclosure>
          )}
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
        label="Nextcloud-Zugang und Listen"
      >
        <div className="space-y-4 pb-1 pt-2">
        <p className="text-sm leading-relaxed text-secondary">
          Die Zugangsdaten bleiben auf diesem Gerät. Am besten ein eigenes App-Passwort in Nextcloud anlegen.
        </p>

        <form onSubmit={handleDiscoverAndConnect} className="space-y-4">
          <Field label="Adresse des Cloudflare Workers">
            {(id) => (
              <input id={id} type="url" required value={proxyUrl} onChange={(e) => setProxyUrl(e.target.value)} placeholder="https://klarheit-proxy.dein-account.workers.dev" className="input" />
            )}
          </Field>
          <Field label="CalDAV-Adresse">
            {(id) => (
              <input id={id} type="url" required value={calendarHomeUrl} onChange={(e) => setCalendarHomeUrl(e.target.value)} placeholder="https://…/remote.php/dav/calendars/dein-login/" className="input" />
            )}
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
            <Field label="Benutzername">
              {(id) => (
                <input id={id} type="text" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="name@beispiel.de" className="input" />
              )}
            </Field>
            <Field label="App-Passwort">
              {(id) => (
                <input id={id} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="xxxxx-xxxxx-xxxxx-xxxxx" className="input" />
              )}
            </Field>
          </div>
          <button type="submit" disabled={testing || syncStatus.syncing} className="btn btn-primary w-full">
            <RefreshCw className={`h-4 w-4 ${testing || syncStatus.syncing ? 'animate-spin' : ''}`} strokeWidth={1.8} />
            {testing ? 'Verbindet' : 'Verbinden'}
          </button>
        </form>

        {taskLists.length > 0 && (
          <div className="space-y-3 border-t border-subtle pt-4">
            <span className="section-title">Welche Liste gehört wohin?</span>
            {GTD_LIST_SLOTS.map((slot) => (
              <Field key={slot.key} label={slot.label}>
                {(id) => (
                  <select
                    id={id}
                    value={listMapping[slot.key] || ''}
                    onChange={(e) => setListMapping((prev) => ({ ...prev, [slot.key]: e.target.value }))}
                    className="input"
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
              Übernehmen
            </button>
          </div>
        )}

        {nextcloud?.enabled && (
          <div className="border-t border-subtle pt-4">
            <button type="button" onClick={handleDisconnect} className="btn btn-danger w-full">
              Nextcloud trennen
            </button>
          </div>
        )}
        </div>
      </Disclosure>

      {(feedback.text || syncStatus.error) && (
        <p role="status" className={`text-sm leading-relaxed ${errorText ? 'text-danger' : 'text-primary'}`}>
          {errorText || feedback.text}
          {errorText && errorDetail && <span className="mt-1 block break-words text-secondary">{errorDetail}</span>}
        </p>
      )}
      {nextcloud?.enabled && syncStatus.stuckTitles?.length > 0 && (
        <div className="strip flex items-center justify-between gap-3 py-3.5">
          <p className="min-w-0 break-words text-sm text-secondary">
            Noch nicht in Nextcloud: {syncStatus.stuckTitles.join(', ')}
          </p>
          <button type="button" onClick={handleDiscardStuck} disabled={syncStatus.syncing} className="btn btn-secondary shrink-0">
            Verwerfen
          </button>
        </div>
      )}

      <Disclosure open={showLocalTools} onToggle={() => setShowLocalTools((v) => !v)} label="Sicherung und Zurücksetzen">
        <div className="space-y-4 pb-1 pt-2">
        {lastBackupAt && (
          <p className="text-sm tabular-nums text-secondary">Letzte Sicherung: {formatDateNumeric(lastBackupAt)} (ohne Passwort)</p>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              onExport();
              setFeedback({ type: 'ok', text: 'Sicherung gespeichert.' });
            }}
            className="btn btn-secondary"
          >
            <Download className="h-4 w-4" strokeWidth={1.7} />
            Sicherung speichern
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary">
            <Upload className="h-4 w-4" strokeWidth={1.7} />
            Sicherung laden
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json,text/plain,.txt" onChange={handleFile} className="hidden" />
        </div>
        <button type="button" onClick={handleResetSample} className="btn btn-ghost w-full">
          Beispieldaten laden
        </button>

        <button type="button" onClick={handleResetEmpty} className="btn btn-danger w-full">
          Alles auf diesem Gerät löschen
        </button>
        </div>
      </Disclosure>
    </Sheet>
  );
}
