# Klarheit

Tagesplan, Aufgaben und Termine, abgeglichen mit der eigenen Nextcloud. Eine ruhige PWA für das Handy unter
[skavos.github.io/klarheit](https://skavos.github.io/klarheit/).

## Was Klarheit kann

- **Heute:** Termine, höchstens drei ausgesuchte Aufgaben, was genau heute dran ist, und der Kalender. Ein Tipp auf eine Aufgabe sagt, warum sie dasteht.
- **Jeder Tag fängt frisch an:** Was offen bleibt, geht über Nacht in die Liste und wird am nächsten Tag einmal wieder vorgeschlagen. Morgens stehen fünf Vorschläge da.
- **Kalender:** Auf „Heute“ stehen verstrichene und die nächsten Fristen in Worten. „Vier Wochen zeigen“ klappt den Kalender auf: Volles Kästchen heißt Frist, leeres fester Tag, Punkt Termin. Ein Tipp öffnet den Tag. Ist bis heute nichts offen, steht „nichts fällig“ da.
- **Eine Aufgabe ist einfach:** ein Titel genügt. Bei Bedarf Beschreibung, Frist, fester Tag, Wann und wo, Projekt und Wiederholung.
  - **Frist:** bis wann es wirklich fertig sein muss. Am Tag der Frist steht sie von selbst auf „Heute“.
  - **Fester Tag:** nur, wenn sie an genau diesem Tag dran ist.
  - **Heute nicht:** ein Tipp legt sie für heute weg, ohne dass man einen anderen Tag nennen muss.
- **Tag abschließen** (ab 18 Uhr, nach dem letzten Termin): Erledigtes ansehen und aussuchen, was morgen zählt. Danach sucht man auch in der Liste für morgen aus.
- **Woche planen:** aussuchen, was fertig werden soll, und jedem einen Tag geben.
- **Eine Liste:** oben mit Frist, darunter ohne, Projekte mit ihren Aufgaben zusammen. Warten, Irgendwann und Erledigte liegen am Ende hinter je einer Zeile. Neues landet dort ohne Einsortieren. **Suchen** geht über alles, auch über Erledigtes. **Aufräumen** zeigt nur, was eine Entscheidung braucht.
- **Schnell erfassen:** lange auf das App-Symbol drücken, oder aus anderen Apps über „Teilen“.
- **Abgleich in beide Richtungen** mit den Aufgabenlisten und Kalendern in Nextcloud, passend zu Tasks.org und jeder Kalender-App. Offline geht alles weiter. Haben zwei Geräte dieselbe Aufgabe geändert, werden die Änderungen zusammengeführt.
- **Sicherung aller Apps:** Klarheit, Kilo, Dagobert, Looping und Am Zug legen ihren Stand von selbst in die Nextcloud, siehe [unten](#sicherung-aller-apps).

Notizen bleiben in Obsidian, Erinnerungen macht Tasks.org.

## Einrichten

1. In Nextcloud unter **Einstellungen, Sicherheit, Geräte & Sitzungen** ein neues **App-Passwort** anlegen.
2. Bei [Cloudflare](https://dash.cloudflare.com) (kostenlos) unter **Workers & Pages** einen Worker anlegen und den Inhalt von [`cloudflare-worker/worker.js`](cloudflare-worker/worker.js) hineinkopieren.
   Oben `https://deine-nextcloud.example` durch die eigene Adresse ersetzen oder die Variable `NEXTCLOUD_ORIGIN` setzen, dann veröffentlichen. Der Worker ist nötig, weil Nextcloud Anfragen von fremden Webseiten ablehnt.
3. In Klarheit in den Einstellungen (Zahnrad) die Adresse des Workers, die CalDAV-Adresse, den Benutzernamen und das App-Passwort eintragen und **Verbinden** tippen.
4. Für die Sicherung aller Apps in Nextcloud **ganz oben den Ordner `App-Sicherungen`** anlegen. Das App-Passwort braucht dafür Zugriff auf Dateien (normalerweise schon erlaubt).

## Sicherung aller Apps

Alle eigenen Apps liegen unter derselben Adresse und teilen sich den Speicher des Browsers. Jede bettet Klarheits unsichtbare Seite `sichern.html` ein. Die liest nur diese App, lädt sie hoch und merkt sich den Stand gemeinsam (`nextcloud-sicherung`).
**Klarheit muss dafür nicht offen sein**, nur im selben Browser einmal verbunden.

- **Wann:** beim Öffnen einer App, beim Verlassen, beim Zurückkommen, sobald wieder Netz da ist und alle zehn Minuten. Ohne Änderung wird nichts hochgeladen, Dateien über 3 MB höchstens einmal am Tag.
- **Nur in eine Richtung:** Nichts wird von selbst zurückgeladen. Ein alter Stand kann nie einen neueren auf dem Handy ersetzen.
- **Nichts wird überschrieben:** Jede Sicherung ist eine neue Datei, z. B. `kilo-2026-12-23-1420-handy.json`, und zählt erst, wenn sie zurückgelesen wurde und genau stimmt. Es bleiben je Tag (14 Tage) und je Monat (12 Monate) die neueste und die größte. Eine leere App wird nie gesichert.
- **Laden:** Datei aus Nextcloud aufs Handy holen, dann in der App „Sicherung laden“ (Looping: „Spielstand einfügen“, „Datei laden“; Beckenrand und Am Zug: „Einfügen“, „Datei wählen“).
- **Nicht dabei:** Nextcloud-Passwort, Gemini-Key, Calm Launcher (hat absichtlich kein Internet). Die Dateien sind nicht extra verschlüsselt.

Recall, BJJ, Beckenrand und Siebenschläfer sind archiviert (`ARCHIVED` in `src/utils/apps.js`): Klarheit sichert und zeigt sie nicht mehr, ihre letzten Dateien bleiben in Nextcloud liegen.

Eine neue App in `src/utils/apps.js` eintragen, die Regeln stehen in `src/utils/cloudBackup.js`.

## Entwickeln

```bash
npm install
npm run dev      # Entwicklung
npm test         # Tageslogik, Abgleich, Sicherung, Farbkontraste
npm run build    # fertige App in dist/
```

Ein Push auf `main` testet und veröffentlicht über `.github/workflows/deploy.yml`.
Am Computer: `N` neue Aufgabe, `E` neuer Termin, `R` abgleichen, `1` `2` Ansichten, `Esc` Fenster schließen.

```text
src/
├── components/  Seiten und Fenster, gemeinsame Bausteine in ui/
├── hooks/       Datenspeicher, Entwürfe, Tastatur, Zurück-Geste, Sicherung
├── utils/       Logik ohne Oberfläche: dates und today (Tageslogik), why (Sätze dazu), sync, merge, caldav, cloudBackup, apps
├── data/        Beispieldaten
├── index.css    Farben, Schriften, Regeln der Gestaltung
└── sichern.js   die unsichtbare Seite für die anderen Apps
cloudflare-worker/worker.js   leitet Anfragen an die eigene Nextcloud weiter
```

## Dokumentation

| Datei | Inhalt |
| :--- | :--- |
| [AGENTS.md](AGENTS.md) | Regeln und Wünsche, verbindlich für jede Änderung. `CLAUDE.md` bindet sie nur ein. |
| [docs/ENTSCHEIDUNGEN.md](docs/ENTSCHEIDUNGEN.md) | was entschieden und verworfen wurde, frühere Fehler, Studien |
| [docs/UX-PRUEFUNG.md](docs/UX-PRUEFUNG.md) | was geprüft ist, was nicht, Plan für Tests mit Menschen |
