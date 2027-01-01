import React, { useState, useEffect, useRef } from 'react';
import { CloudUpload, Download, FlaskConical, RefreshCw, Trash2, Unlink, Upload } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import Segmented from './ui/Segmented';
import Disclosure from './ui/Disclosure';
import { ActRow, Box, SwitchRow } from './ui/Rows';
import { STROKE } from './ui/Icons';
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

/** Nextcloud und Sicherung: worum es geht, darunter der Stand, rechts ein Wort zum Anstoßen */
function StateRow({ icon: Icon, spin = false, label, state, action, disabled, onAction }) {
  return (
    <div className="field">
      <span className="lead">
        <Icon size={20} strokeWidth={STROKE} className={spin ? 'animate-spin' : ''} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-[1_1_9rem] py-1.5">
        <p>{label}</p>
        <p className="note tabular-nums" role="status">
          {state}
        </p>
      </div>
      <button type="button" disabled={disabled} onClick={onAction} className="word ml-auto pl-3">
        {action}
      </button>
    </div>
  );
}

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
      ? `Offline, ${syncStatus.pendingCount === 1 ? '1 Änderung wartet' : `${syncStatus.pendingCount} Änderungen warten`}`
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
    <Sheet open={open} onClose={onClose} title="Einstellungen" size="lg" bodyClassName="space-y-5">
      <section>
        <h3 className="label px-4 pb-2">Darstellung</h3>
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
      </section>

      {nextcloud?.enabled && (
        <section>
          <h3 className="label px-4 pb-2">Nextcloud</h3>
          <Box>
            <StateRow icon={RefreshCw} spin={syncStatus.syncing} label="Aufgaben und Termine" state={syncLine} action="Abgleichen" disabled={syncStatus.syncing || syncStatus.offline} onAction={() => onSyncNow()} />
            <StateRow icon={CloudUpload} label="Sicherung aller Apps" state={backupLine} action="Sichern" disabled={cloudBackup.running || syncStatus.offline} onAction={() => cloudBackup.saveNow({ force: true })} />
          </Box>
          {savedApps.length > 0 && (
            <Disclosure className="px-4" open={showApps} onToggle={() => setShowApps((v) => !v)} label="Was in Nextcloud liegt">
              <ul className="pb-1">
                {savedApps.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
                    <span>{a.name}</span>
                    <span className="note tabular-nums">
                      {a.at ? formatRelativeTime(a.at) : 'noch nicht'}
                      {a.problem ? ', gerade nicht lesbar' : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="note pb-2">
                Die Dateien liegen im Ordner „{FOLDER}“. Von selbst wird nie etwas geladen. Brauchst du eine, wähle in der App „Sicherung laden“ und die neueste Datei mit ihrem Namen.
              </p>
            </Disclosure>
          )}
        </section>
      )}

      {nextcloud?.enabled && syncStatus.stuckTitles?.length > 0 && (
        <div className="flex items-center gap-4 px-4">
          <p className="note min-w-0 flex-1 break-words">Noch nicht in Nextcloud: {syncStatus.stuckTitles.join(', ')}</p>
          <button type="button" onClick={handleDiscardStuck} disabled={syncStatus.syncing} className="word">
            Verwerfen
          </button>
        </div>
      )}

      {calendars.length > 0 && (
        <section>
          <h3 className="label px-4 pb-2">Sichtbare Kalender</h3>
          <Box className="plain-box">
            {calendars.map((cal) => (
              <SwitchRow key={cal.href} label={cal.name} checked={!hiddenCalendars.includes(cal.href)} onChange={() => handleToggleCal(cal.href)} />
            ))}
          </Box>
        </section>
      )}

      {(feedback.text || syncStatus.error) && (
        <p role="status" className={`px-4 leading-snug ${errorText ? 'text-danger' : 'text-primary'}`}>
          {errorText || feedback.text}
          {errorText && errorDetail && <span className="note mt-1 block break-words">{errorDetail}</span>}
        </p>
      )}

      <div>
        <Disclosure className="px-4" open={showConnectionForm} onToggle={() => setShowConnectionForm((v) => !v)} label="Nextcloud-Zugang und Listen">
          <form onSubmit={handleDiscoverAndConnect} className="-mx-4 space-y-4 pb-3 pt-1">
            <p className="note px-4">Die Zugangsdaten bleiben auf diesem Gerät. Am besten ein eigenes App-Passwort in Nextcloud anlegen.</p>
            <Field label="Adresse des Cloudflare Workers">
              {(id) => <input id={id} type="url" required value={proxyUrl} onChange={(e) => setProxyUrl(e.target.value)} placeholder="https://klarheit-proxy.dein-account.workers.dev" className="input" />}
            </Field>
            <Field label="CalDAV-Adresse">
              {(id) => (
                <input id={id} type="url" required value={calendarHomeUrl} onChange={(e) => setCalendarHomeUrl(e.target.value)} placeholder="https://cloud.beispiel.de/remote.php/dav/calendars/dein-login/" className="input" />
              )}
            </Field>
            <Field label="Benutzername">
              {(id) => <input id={id} type="text" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="name@beispiel.de" className="input" />}
            </Field>
            <Field label="App-Passwort">
              {(id) => <input id={id} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="xxxxx-xxxxx-xxxxx-xxxxx" className="input" />}
            </Field>
            <button type="submit" disabled={testing || syncStatus.syncing} className="btn btn-primary w-full">
              {(testing || syncStatus.syncing) && <RefreshCw size={18} strokeWidth={STROKE} className="animate-spin" aria-hidden="true" />}
              {testing ? 'Verbindet' : 'Verbinden'}
            </button>
          </form>

          {taskLists.length > 0 && (
            <div className="-mx-4 space-y-4 pb-3 pt-2">
              <h3 className="section-title px-4">Welche Liste gehört wohin?</h3>
              {GTD_LIST_SLOTS.map((slot) => (
                <Field key={slot.key} label={slot.label}>
                  {(id) => (
                    <select id={id} value={listMapping[slot.key] || ''} onChange={(e) => setListMapping((prev) => ({ ...prev, [slot.key]: e.target.value }))} className="input">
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
            <Box className="-mx-4 mb-3">
              <ActRow icon={Unlink} label="Nextcloud trennen" danger onClick={handleDisconnect} />
            </Box>
          )}
        </Disclosure>

        <Disclosure className="px-4" open={showLocalTools} onToggle={() => setShowLocalTools((v) => !v)} label="Sicherung und Zurücksetzen">
          {lastBackupAt && <p className="note pb-2 tabular-nums">Letzte Sicherung: {formatDateNumeric(lastBackupAt)}, ohne Passwort</p>}
          <Box className="-mx-4 mb-2">
            <ActRow
              icon={Download}
              label="Sicherung speichern"
              onClick={() => {
                onExport();
                setFeedback({ type: 'ok', text: 'Sicherung gespeichert.' });
              }}
            />
            <ActRow icon={Upload} label="Sicherung laden" onClick={() => fileRef.current?.click()} />
            <ActRow icon={FlaskConical} label="Beispieldaten laden" onClick={handleResetSample} />
            <ActRow icon={Trash2} label="Alles auf diesem Gerät löschen" danger onClick={handleResetEmpty} />
          </Box>
          <input ref={fileRef} type="file" accept="application/json,.json,text/plain,.txt" onChange={handleFile} className="hidden" />
        </Disclosure>
      </div>
    </Sheet>
  );
}
