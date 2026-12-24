# Klarheit: Tagesplan, Aufgaben und Termine mit Nextcloud

Ruhige PWA für den Tag, die auf der eigenen Nextcloud aufsetzt:

- **Kalender (Nextcloud CalDAV):** Zeigt deine Termine inkl. wiederkehrender Serien. „Nächste Tage“ zeigt Termine und Aufgaben der nächsten 13 Tage zusammen; so weit werden Termine geladen. Schnelle Einzeltermine lassen sich direkt über **+ → Termin** anlegen (synchron mit Fossify Calendar / Nextcloud).
- **Aufgaben (2-Wege CalDAV-Sync):** Synchronisiert direkt mit deinen 5 Nextcloud-GTD-Listen (`Inbox`, `Next Actions`, `Projekte`, `Waiting for`, `Someday/Maybe`) — 100 % kompatibel mit **Tasks.org** (inkl. Schlagwörtern, Erinnerungen und Wiederholungen).
- **Offline-fähig:** App, Aufgaben und 14-Tage-Kalender liegen lokal auf dem Gerät; Offline-Änderungen werden gesammelt und automatisch hochgeladen, sobald wieder Netz da ist. Wurde dieselbe Aufgabe auch woanders geändert, werden beide Änderungen zusammengeführt.
- **Sicherung aller Apps:** Kilo, Recall, Dagobert, BJJ, Looping, Beckenrand, Am Zug und Klarheit landen von selbst als Datei in der Nextcloud, siehe [unten](#sicherung-aller-apps-in-nextcloud).
- **Notizen bleiben in Obsidian** (kein doppeltes Notizsystem).
- **Eine Aufgabe ist einfach:** Titel, Beschreibung, **Start**, **Fällig**, **Heute wichtig**, Liste. Dazu, wenn gebraucht, **Wann und wo**, Projekt und Wiederholung. Dieselben Wörter stehen überall, auch in Tasks.org gibt es nur diese beiden Tage.
  - **Start:** ab dann steht die Aufgabe auf „Heute“, bis sie erledigt oder verschoben ist. Nichts verschwindet von selbst.
  - **Fällig:** eine echte Frist. Sie ändert sich nur, wenn du sie in der Aufgabe änderst, nie durch „Verschieben“.
  - **Heute wichtig:** höchstens drei, gilt für einen Tag. „Ändern“ öffnet die Auswahl mit Haken: abwählen, tauschen, dazunehmen. Bleibt etwas offen, steht es am nächsten Tag unter „Steht auch an“ mit „gestern wichtig“.
- **Woche planen** (auf „Heute“ bei „Nächste Tage“): aussuchen, was fertig werden soll, und jedem einen Tag geben. An dem Tag ist es wichtig, „Fällig“ bleibt.
- **Aufräumen** (bei „Listen“): Eingang, Liegengebliebenes, Projekte, Warten und Später durchgehen, nur was eine Entscheidung braucht.
- **Später** ist Someday/Maybe und steht nie auf „Heute“, auch nicht mit Datum.
- **Listen:** Eingang, Zu tun, Projekte, Warten, Später, jede gleich gegliedert (Heute wichtig, Mit Datum, Ohne Datum, Startet später). **Suchen** geht über alle Listen, auch Erledigtes.
- **Nichts ändert sich still:** Ein Knopf tut, was darauf steht. Ändert sich noch etwas mit, steht es am Knopf oder in der Rückmeldung, und fast alles lässt sich mit einem Tipp zurücknehmen. Höchstens ein Hinweis gleichzeitig, keine roten Zähler, keine Serien.
- **Tag abschließen (ab 18 Uhr, nach dem letzten Termin):** Erledigtes ansehen und aussuchen, was morgen wichtig ist.
- **Schnell erfassen:** Langes Drücken aufs App-Icon → „Erfassen“ oder „Eingang“. Aus anderen Apps über **Teilen → Klarheit** (Text oder Link landet vorausgefüllt im Erfassen-Fenster).

Wie die App gegen UX- und Verhaltensforschung geprüft wurde und was noch mit echten Menschen getestet werden sollte: [`docs/UX-PRUEFUNG.md`](./docs/UX-PRUEFUNG.md).

## Einrichtung (Cloudflare Worker + Nextcloud)

1. Erstelle in Nextcloud unter **Einstellungen → Sicherheit → Geräte & Sitzungen** ein neues **App-Passwort** (z. B. `Klarheit PWA`).
2. Lege bei [dash.cloudflare.com](https://dash.cloudflare.com) (kostenloser Free-Plan) unter **Workers & Pages → Create Worker** einen neuen Worker an und kopiere den Inhalt von [`cloudflare-worker/worker.js`](./cloudflare-worker/worker.js) hinein. Ersetze oben `https://deine-nextcloud.example` durch die Adresse deiner Nextcloud (oder setze die Variable `NEXTCLOUD_ORIGIN`) → **Deploy**.
3. Öffne deine PWA unter `https://skavos.github.io/klarheit/`, tippe oben rechts auf das **Zahnrad (Einstellungen)**, trage deine Worker-URL, CalDAV-Home-URL, Benutzernamen und das App-Passwort ein und klicke auf **„Verbinden“**.
4. Für die Sicherung aller Apps: Lege in Nextcloud **ganz oben den Ordner `App-Sicherungen`** an. Das App-Passwort braucht dafür Zugriff auf Dateien (in Nextcloud bei der Sitzung über das ⋯-Menü, normalerweise schon erlaubt).

## Sicherung aller Apps in Nextcloud

Alle eigenen Apps liegen unter `skavos.github.io` und teilen sich den Speicher des Browsers. Jede bettet Klarheits unsichtbare Seite `sichern.html` ein. Die liest nur diese App, sendet und schreibt den Stand in den gemeinsamen Speicher (`nextcloud-sicherung`). So bleibt das Passwort in Klarheit, die Regeln stehen an einem Ort, und keine andere App spricht selbst mit einem Server. **Klarheit muss dafür nicht offen sein**, aber im selben Browser einmal verbunden.

- **Wann:** beim Öffnen einer App, beim Verlassen, beim Zurückkommen, sobald wieder Netz da ist und alle zehn Minuten. Klarheit sieht zusätzlich nach allen. Ohne Änderung wird nichts hochgeladen, Dateien über 3 MB (Recall mit vielen Bildern) höchstens einmal am Tag.
- **Nur in eine Richtung:** Nichts wird je von selbst zurückgeladen. Ein alter Stand kann deshalb nie einen neueren auf dem Handy ersetzen. Offline geht alles weiter, danach wird der neueste Stand gesichert.
- **Nichts wird überschrieben:** Jede Sicherung ist eine neue Datei, z. B. `kilo-2026-12-23-1420-handy.json`. Sie zählt erst, wenn sie zurückgelesen wurde und genau stimmt. Es bleiben je Tag (14 Tage) und je Monat (12 Monate) die neueste und die größte. Eine leere App wird nie gesichert.
- **Laden:** Datei aus Nextcloud aufs Handy holen, dann in der App „Sicherung laden“ (Looping: „Spielstand einfügen“, „Datei laden“; Beckenrand und Am Zug: „Einfügen“, „Datei wählen“).
- **Nicht dabei:** Nextcloud-Passwort, Gemini-Key, Calm Launcher (hat absichtlich kein Internet). Die Dateien sind nicht extra verschlüsselt.

Code: `src/sichern.js`, `src/utils/cloudBackup.js` (Regeln), `src/utils/apps.js` (Formate; eine neue App hier eintragen).

## Lokal entwickeln

```bash
npm install
npm run dev
npm test   # Tageslogik, Abgleich, Sicherung, Formatierung und Farbkontraste (WCAG)
```

Gestaltung nach dem Vorbild eines Abreißkalenders: Farben, Schriften und Regeln liegen zentral in `src/index.css`, gemeinsame UI-Bausteine in `src/components/ui/` (Sheet, Abschnitt, Bestätigungsdialog, Chip, Segmented, Checkbox, Datumsfeld, Tageslisten).

Desktop-Shortcuts: `N` = Schnellerfassung, `E` = Neuer Termin, `R` = Abgleichen, `1`/`2`/`3` = Heute / Eingang / Listen, `Esc` = Fenster schließen.
