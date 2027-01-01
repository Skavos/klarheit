# UX-Prüfung

Was geprüft ist, was nicht, und wie man mit Menschen testen kann. Entscheidungen und Studien stehen in [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Stand: Januar 2027.

## Geprüft

- **Tagesvorschau in Firefox und Chromium am Rechner** mit Testdaten. Beim Anlegen „Heute“ und einen späteren festen Tag in beiden Reihenfolgen wählen, dazu eine Frist am Folgetag. Nach Neuladen bleiben alle drei Angaben erhalten. Vorschau und geöffnetes Tagesfenster zeigen die offene Aufgabe an beiden späteren Tagen. Abhaken und Rückgängig aktualisieren die Vorschau. Auch nach „Tag abschließen“ geprüft.
- **Aufgeklappte Tagesaufgabe** in beiden Browsern bei 360 × 640 und 412 × 830, hell und dunkel, 100 und 200 % Schrift. „Wann und wo“ und Projekt sind vollständig lesbar. Kein seitlicher Überstand in „Heute“ und „Liste“. Zurück über den Browserverlauf, Tastatur über eine verkleinerte Fensterhöhe simuliert. Produktionsfassung offline neu geladen, offener Entwurf blieb erhalten.
- **Kalender, Zeichen und feste Tage** in Chromium mit erfundenen Daten: freier Tag, Frist heute, Überfälliges, „Heute nicht“, letzte ausgesuchte Aufgabe abgehakt, Seite für morgen, jeden Werktag ein Termin, Tipp auf einen Tag in drei Wochen und zurück, Aussuchen einer schon verplanten Aufgabe (der feste Tag bleibt). 412 × 830 hell und dunkel, 360 × 640 hell, 360 und 320 breit mit 200 % Schrift: nichts steht seitlich über, Tippziele mindestens 44 px. Zugeklappt passt ein voller Tag auf 412 × 830, auf 360 × 640 scrollt er um 111 Punkte. Aufklappen zeigt auch weit unten alle vier Wochen über der Navigation, Zuklappen stellt die Seite wieder her. In 3000 zufälligen Listen fehlt keine Frist. Firefox und das Handy fehlen noch.
- **Tests** (`npm test`): Tageslogik, Reihenfolge der Hinweise, Abgleich, Sicherung aller Apps, „Wann und wo“ über Nextcloud hin und zurück, alle Farbpaare, der Satz „warum steht das hier“ (20.000 zufällige Aufgaben, Tag für Tag nachgerechnet) und die Zeile zum Abgleich. Dazu die Vorschläge: Offenes genau einmal, „Heute nicht“, und jede Aufgabe ohne Tag steht reihum unter den ersten fünf.
- **Zufällige Abläufe:** 3000 Folgen von Änderungen über mehrere Tage. Danach steht jede offene Aufgabe in genau einer Gruppe, und die Frist hat sich nie von selbst geändert. Ein halbes Jahr Tag für Tag durchgespielt: keine verschwindet, keine steht doppelt, auf „Heute“ steht nur, was dort genau an diesem Tag hingehört. 1000 zufällige Wochen, nie mehr als drei Aufgaben am Tag.
- **Abgleich:** drei Geräte mit abreißenden Verbindungen, am Ende überall derselbe Stand, nichts doppelt, nichts verloren. Dazu gegen SabreDAV 4.7, den CalDAV-Teil von Nextcloud, hinter dem echten Worker-Code.
- **Durchgeklickt** in Chromium nach dem Umbau zu „Jeder Tag fängt frisch an“, mit einem nachgebauten Nextcloud-Server: Aussuchen, „Andere zeigen“, „Heute nicht“ (Ausgesuchtes und Frist), „Anderer Tag“, Irgendwann und zurück, neue Aufgabe, Suchen, Aufräumen, Woche planen, Tag abschließen, „Morgen nicht“, Rückgängig, der Hinweis nach dem Update und das Umsteigen mit einem alten Stand. Nach dem Abschließen: in Liste, Suche, „+“ und Aufgabe für morgen aussuchen, tauschen, zurücknehmen, „Zurück zu heute“.
- **Neue Liste** in Chromium: Projekt öffnen, Aufgabe daraus für heute aussuchen, die Fenster am Ende (auch wenn das Letzte darin erledigt wird), Zurück-Geste Schritt für Schritt, neues Projekt mit Aufgabe, leere Liste. Hell, dunkel, 360 und 320 breit, 200 % Schrift: nichts steht über, alle Tippziele mindestens 44 px. 2000 zufällige Listen: jede Aufgabe steht genau einmal da, Fristen der Reihe nach.
- **Weniger Aktionen in der Zeile** in Chromium: alle Seiten nebeneinander angesehen. Für morgen aussuchen und wieder wegnehmen, über „Bearbeiten“ nach „Irgendwann“ und zurück, Löschen und Rückgängig: Projekt, Frist und fester Tag blieben jedes Mal gleich, auch auf dem nachgebauten Nextcloud-Server. Hell, dunkel, 412, 360 und 320 breit, 200 % Schrift. Bei 360 und schmaler stehen die drei Wörter in zwei Zeilen.
- **Gemessen nach dem Umbau** (412 × 830, 360 × 640 dunkel, 200 % Schrift, 320 breit mit 200 %): nichts steht seitlich über, Tippziele mindestens 44 px (Auswahlknöpfe sind 40 px hoch gezeichnet und 48 px hoch antippbar). „Heute“ passt nach dem Aussuchen auf 412 × 830. Solange die fünf Vorschläge dastehen, scrollt ein voller Tag, dann liegt der Kalender weiter unten.
- **Lighthouse** (Handy-Simulation, vor dem Umbau): 99 Leistung, 100 Barrierefreiheit, 100 Best Practices. LCP 1,8 s, CLS 0.

## Nicht geprüft

Eine vollständige Nextcloud zusammen mit Tasks.org, Firefox für Android, das Handy selbst, TalkBack, andere Menschen.

## Kernaufgaben in Tipps

Gezählt am Code und an den Bildschirmen, ohne Texteingabe. Neue Fassungen sollten nicht schlechter werden.

| Aufgabe | Tipps |
| :--- | ---: |
| Aufgabe in die Liste | 2 |
| Aufgabe für heute erfassen | 3 |
| Drei Vorschläge für heute aussuchen | 4 |
| „Heute nicht“ | 2 |
| Erledigen | 1 |
| Aufgabe bearbeiten | 2 |
| Sehen, warum eine Aufgabe dasteht | 1 |
| Aufgabe auf einen anderen Tag | 3 |
| Drei Aufgaben für morgen aussuchen | 5 |

## Plan für Tests mit Menschen

Eine Prüfung am Schreibtisch ersetzt das nicht. Klein und wiederholbar:

1. **Drei Personen, die die App nicht kennen.** Nicht helfen, nur zuschauen. Aufgaben: „Halte fest, dass du Brot kaufen willst“, „Mach daraus etwas für heute“, „Hak es ab“, „Das hier geht heute nicht, leg es weg“, „Schau, was morgen ansteht“.
   Notieren, wohin der **erste Tipp** geht, Zeit, Fehler. Nach jeder Aufgabe SEQ (1 bis 7), am Ende SUS.
2. **Mit einer Hand, im Stehen oder Gehen**, einmal draußen bei Sonne.
3. **TalkBack** an, eine Aufgabe erfassen und abhaken. **Schriftgröße 200 %** in Android einstellen und prüfen, ob Navigation und Rückmeldung noch passen.
4. **Zwei Wochen Tagebuch:** Wo hat es gehakt? Habe ich erledigt, was mir wichtig war? Fühle ich mich nach dem Öffnen klarer oder gestresster?
5. **Nach vier Wochen** Wohlbefinden prüfen, nicht Nutzungsdauer.
