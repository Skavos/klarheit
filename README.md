# Klarheit — Minimalistisches GTD-Cockpit für Nextcloud

Ruhige, verhaltensorientierte PWA als Tages-Cockpit über deine bestehende Nextcloud-Infrastruktur:

- **Kalender (Nextcloud CalDAV):** Zeigt deine Termine inkl. wiederkehrender Serien + Kapazitäts-Check (`Std. belegt`). Schnelle Einzeltermine lassen sich direkt über `+` → `Termin` anlegen (synchron mit Fossify Calendar / Nextcloud).
- **Aufgaben (2-Wege CalDAV-Sync):** Synchronisiert direkt mit deinen 5 Nextcloud-GTD-Listen (`Inbox`, `Next Actions`, `Projekte`, `Waiting for`, `Someday/Maybe`) — 100 % kompatibel mit **Tasks.org** (inkl. Tags, Erinnerungen & direkt einstellbaren Wiederholungen).
- **Offline-fähig:** App, Aufgaben und 14-Tage-Kalender liegen lokal auf dem Gerät; Offline-Änderungen werden gesammelt und automatisch hochgeladen, sobald wieder Netz da ist.
- **Notizen bleiben in Obsidian** (kein doppeltes Notizsystem).
- **Verhaltenspsychologische Leitplanken:** WIP-Limit von 3 Fokus-Aufgaben, Morgen-Fokus-Check-In, Prokrastinations-Unterbrecher ab 2× Verschieben, 3 klare Modi (`Deep`, `Leicht`, `Unterwegs`), Projekt-Verknüpfung, 5-Sekunden-Undo, geführter 5-Schritte-Wochencheck, Tagesabschluss am Abend (ab 18 Uhr) und ein Neu-Verteilen-Angebot nach ein paar Tagen Pause.
- **Schnell erfassen:** Langes Drücken aufs App-Icon → „Erfassen“ oder „Inbox“. Aus anderen Apps über **Teilen → Klarheit** (Text oder Link landet vorausgefüllt im Erfassen-Fenster).

Wie die App gegen UX- und Verhaltensforschung geprüft wurde und was noch mit echten Menschen getestet werden sollte: [`docs/UX-PRUEFUNG.md`](./docs/UX-PRUEFUNG.md).

## Einrichtung (Cloudflare Worker + Nextcloud)

1. Erstelle in Nextcloud unter **Einstellungen → Sicherheit → Geräte & Sitzungen** ein neues **App-Passwort** (z. B. `Klarheit PWA`).
2. Lege bei [dash.cloudflare.com](https://dash.cloudflare.com) (kostenloser Free-Plan) unter **Workers & Pages → Create Worker** einen neuen Worker an und kopiere den Inhalt von [`cloudflare-worker/worker.js`](./cloudflare-worker/worker.js) hinein → **Deploy**.
3. Öffne deine PWA unter `https://skavos.github.io/klarheit/`, tippe oben rechts auf das **Zahnrad (Einstellungen)**, trage deine Worker-URL, CalDAV-Home-URL, Benutzernamen und das App-Passwort ein und klicke auf **„Verbinden & Listen erkennen“**.

## Lokal entwickeln

```bash
npm install
npm run dev
npm test   # Datums-/Link-Formatter und Farbkontraste (WCAG)
```

Design-Tokens (Farben, Kontraste, Radien) liegen zentral in `src/index.css`, gemeinsame UI-Bausteine in `src/components/ui/` (Sheet, Bestätigungsdialog, Chip, Segmented, Checkbox, Datumsfeld, Tageskarten).

Desktop-Shortcuts: `N` = Schnellerfassung, `E` = Neuer Termin, `R` = Sync, `1`/`2`/`3` = Heute / Inbox / Listen, `Esc` = Modal schließen.
