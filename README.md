# Klarheit: Tagesplan, Aufgaben und Termine mit Nextcloud

Ruhige PWA für den Tag, die auf der eigenen Nextcloud aufsetzt:

- **Kalender (Nextcloud CalDAV):** Zeigt deine Termine inkl. wiederkehrender Serien. „Nächste Tage“ zeigt Termine und Aufgaben der nächsten 13 Tage zusammen; so weit werden Termine geladen. Schnelle Einzeltermine lassen sich direkt über **+ → Termin** anlegen (synchron mit Fossify Calendar / Nextcloud).
- **Aufgaben (2-Wege CalDAV-Sync):** Synchronisiert direkt mit deinen 5 Nextcloud-GTD-Listen (`Inbox`, `Next Actions`, `Projekte`, `Waiting for`, `Someday/Maybe`) — 100 % kompatibel mit **Tasks.org** (inkl. Schlagwörtern, Erinnerungen und Wiederholungen).
- **Offline-fähig:** App, Aufgaben und 14-Tage-Kalender liegen lokal auf dem Gerät; Offline-Änderungen werden gesammelt und automatisch hochgeladen, sobald wieder Netz da ist. Wurde dieselbe Aufgabe auch woanders geändert, werden beide Änderungen zusammengeführt.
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

## Lokal entwickeln

```bash
npm install
npm run dev
npm test   # Tageslogik, Abgleich, Formatierung und Farbkontraste (WCAG)
```

Gestaltung nach dem Vorbild eines Abreißkalenders: Farben, Schriften und Regeln liegen zentral in `src/index.css`, gemeinsame UI-Bausteine in `src/components/ui/` (Sheet, Abschnitt, Bestätigungsdialog, Chip, Segmented, Checkbox, Datumsfeld, Tageslisten).

Desktop-Shortcuts: `N` = Schnellerfassung, `E` = Neuer Termin, `R` = Abgleichen, `1`/`2`/`3` = Heute / Eingang / Listen, `Esc` = Fenster schließen.
