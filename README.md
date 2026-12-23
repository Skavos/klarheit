# Klarheit: Tagesplan, Aufgaben und Termine mit Nextcloud

Ruhige PWA für den Tag, die auf der eigenen Nextcloud aufsetzt:

- **Kalender (Nextcloud CalDAV):** Zeigt deine Termine inkl. wiederkehrender Serien. „Nächste Tage“ zeigt Termine und Aufgaben der nächsten 13 Tage zusammen; so weit werden Termine geladen. Schnelle Einzeltermine lassen sich direkt über **+ → Termin** anlegen (synchron mit Fossify Calendar / Nextcloud).
- **Aufgaben (2-Wege CalDAV-Sync):** Synchronisiert direkt mit deinen 5 Nextcloud-GTD-Listen (`Inbox`, `Next Actions`, `Projekte`, `Waiting for`, `Someday/Maybe`) — 100 % kompatibel mit **Tasks.org** (inkl. Tags, Erinnerungen & direkt einstellbaren Wiederholungen).
- **Offline-fähig:** App, Aufgaben und 14-Tage-Kalender liegen lokal auf dem Gerät; Offline-Änderungen werden gesammelt und automatisch hochgeladen, sobald wieder Netz da ist. Wurde dieselbe Aufgabe auch woanders geändert, werden beide Änderungen zusammengeführt.
- **Notizen bleiben in Obsidian** (kein doppeltes Notizsystem).
- **Wenig auf einmal:** höchstens drei Aufgaben unter „Heute wichtig“, höchstens ein Hinweis gleichzeitig, keine roten Zähler, keine Serien. Liegengebliebenes lässt sich mit zwei Tipps verschieben, fast alles mit einem Tipp rückgängig machen.
- **Tag abschließen (jederzeit unten auf „Heute“, ab 18 Uhr als Hinweis oben):** Erledigtes ansehen und festlegen, was morgen zählt. **Woche planen (Hinweis Sonntag bis Mittwoch):** höchstens drei Dinge aussuchen, Tag wählen, auf Wunsch Ort und Ausweichplan; jederzeit auch auf „Heute“ bei „Nächste Tage“ und auf „Zu tun“ bei „Geplant“. **Aufräumen** der Listen ist davon getrennt und freiwillig.
- **Schnell erfassen:** Langes Drücken aufs App-Icon → „Erfassen“ oder „Inbox“. Aus anderen Apps über **Teilen → Klarheit** (Text oder Link landet vorausgefüllt im Erfassen-Fenster).

Wie die App gegen UX- und Verhaltensforschung geprüft wurde und was noch mit echten Menschen getestet werden sollte: [`docs/UX-PRUEFUNG.md`](./docs/UX-PRUEFUNG.md).

## Einrichtung (Cloudflare Worker + Nextcloud)

1. Erstelle in Nextcloud unter **Einstellungen → Sicherheit → Geräte & Sitzungen** ein neues **App-Passwort** (z. B. `Klarheit PWA`).
2. Lege bei [dash.cloudflare.com](https://dash.cloudflare.com) (kostenloser Free-Plan) unter **Workers & Pages → Create Worker** einen neuen Worker an und kopiere den Inhalt von [`cloudflare-worker/worker.js`](./cloudflare-worker/worker.js) hinein. Ersetze oben `https://deine-nextcloud.example` durch die Adresse deiner Nextcloud (oder setze die Variable `NEXTCLOUD_ORIGIN`) → **Deploy**.
3. Öffne deine PWA unter `https://skavos.github.io/klarheit/`, tippe oben rechts auf das **Zahnrad (Einstellungen)**, trage deine Worker-URL, CalDAV-Home-URL, Benutzernamen und das App-Passwort ein und klicke auf **„Verbinden“**.

## Lokal entwickeln

```bash
npm install
npm run dev
npm test   # Tageslogik, Abgleich, Formatierung und Farbkontraste (WCAG)
```

Gestaltung nach dem Vorbild eines Abreißkalenders: Farben, Schriften und Regeln liegen zentral in `src/index.css`, gemeinsame UI-Bausteine in `src/components/ui/` (Sheet, Abschnitt, Bestätigungsdialog, Chip, Segmented, Checkbox, Datumsfeld, Tageslisten).

Desktop-Shortcuts: `N` = Schnellerfassung, `E` = Neuer Termin, `R` = Abgleichen, `1`/`2`/`3` = Heute / Inbox / Listen, `Esc` = Fenster schließen.
