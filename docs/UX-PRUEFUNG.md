# UX-Prüfung

Was geprüft ist, was nicht, und wie man mit Menschen testen kann. Entscheidungen und Studien stehen in [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Stand: Januar 2027.

## Geprüft

- **Neue Gestaltung „Woche“** in Chromium mit erfundenen Daten, 19 Abläufe mit Nachzählen im Speicher: aussuchen und zurücknehmen (danach genau wie vorher), der dritte Tipp beendet die Auswahl, Überspringen, Neuladen mitten im Aussuchen, abhaken, Tag abschließen mit Auswahl für morgen und alles zurück, auf heute schauen und wieder vor, Kalender tippen, wischen, auf- und zuziehen, Zurück-Geste Schritt für Schritt, Frist setzen und wegnehmen, Entwürfe nach Neuladen, neuer Termin, tauschen bei der vierten, Serie nur dieses Mal verschieben, „Heute nicht“, löschen. Dazu zufälliges Tippen ohne Fehler, ohne verlorene Aufgabe und nie mehr als drei ausgesucht.
- **Gemessen** (412 × 830, 360 × 640 dunkel, 320 und 412 breit mit 200 % Schrift), rund 1200 Tippziele auf allen Seiten: nichts steht seitlich über, Tippziele mindestens 44 px. Ausnahme: Sieben Tage nebeneinander sind bei 320 breit 40 bis 43 px schmal, dafür höher. Offline startet die App mit der neuen Schrift.
- **Angesehen** hell und dunkel, 360 × 640, 200 % Schrift und am Rechner (1280 × 800): morgens, voller Tag, freier Tag, verstrichene Fristen, abends, leere App, Störung beim Abgleich, alle Seiten und Fenster.
- **Tests** (`npm test`): Tageslogik, Reihenfolge der Hinweise, Abgleich, Sicherung aller Apps, „Wann und wo“ über Nextcloud hin und zurück, alle Farbpaare, der Satz „warum steht das hier“ (20.000 zufällige Aufgaben, Tag für Tag nachgerechnet) und die Zeile zum Abgleich. Dazu die Vorschläge: Offenes genau einmal, „Heute nicht“, und jede Aufgabe ohne Tag steht reihum unter den ersten fünf.
- **Zufällige Abläufe:** 3000 Folgen von Änderungen über mehrere Tage. Danach steht jede offene Aufgabe in genau einer Gruppe, und die Frist hat sich nie von selbst geändert. Ein halbes Jahr Tag für Tag durchgespielt: keine verschwindet, keine steht doppelt, auf „Heute“ steht nur, was dort genau an diesem Tag hingehört. 1000 zufällige Wochen, nie mehr als drei Aufgaben am Tag.
- **Abgleich:** drei Geräte mit abreißenden Verbindungen, am Ende überall derselbe Stand, nichts doppelt, nichts verloren. Dazu gegen SabreDAV 4.7, den CalDAV-Teil von Nextcloud, hinter dem echten Worker-Code.
- **Lighthouse** (Handy-Simulation, vor der neuen Gestaltung): 99 Leistung, 100 Barrierefreiheit, 100 Best Practices. LCP 1,8 s, CLS 0.

## Nicht geprüft

Die neue Gestaltung in Firefox und auf dem Handy selbst, mit echter Nextcloud und Tasks.org, mit echter Bildschirmtastatur, TalkBack, andere Menschen. Der Abgleich wurde dafür nicht geändert.

## Kernaufgaben in Tipps

Gezählt am Code und an den Bildschirmen, ohne Texteingabe. Neue Fassungen sollten nicht schlechter werden.

| Aufgabe | Tipps |
| :--- | ---: |
| Aufgabe in die Liste | 2 |
| Aufgabe für heute erfassen | 3 |
| Drei Vorschläge für heute aussuchen | 3 |
| „Heute nicht“ | 2 |
| Erledigen | 1 |
| Aufgabe bearbeiten | 1 |
| Sehen, warum eine Aufgabe dasteht | 1 |
| Aufgabe auf einen anderen Tag | 3 |
| Drei Aufgaben für morgen aussuchen | 4 |
| Sehen, was an einem Tag dieser Woche ist | 1 |

## Plan für Tests mit Menschen

Eine Prüfung am Schreibtisch ersetzt das nicht. Klein und wiederholbar:

1. **Drei Personen, die die App nicht kennen.** Nicht helfen, nur zuschauen. Aufgaben: „Halte fest, dass du Brot kaufen willst“, „Mach daraus etwas für heute“, „Hak es ab“, „Das hier geht heute nicht, leg es weg“, „Schau, was morgen ansteht“.
   Notieren, wohin der **erste Tipp** geht, Zeit, Fehler. Nach jeder Aufgabe SEQ (1 bis 7), am Ende SUS.
2. **Mit einer Hand, im Stehen oder Gehen**, einmal draußen bei Sonne.
3. **TalkBack** an, eine Aufgabe erfassen und abhaken. **Schriftgröße 200 %** in Android einstellen und prüfen, ob Navigation und Rückmeldung noch passen.
4. **Zwei Wochen Tagebuch:** Wo hat es gehakt? Habe ich erledigt, was mir wichtig war? Fühle ich mich nach dem Öffnen klarer oder gestresster?
5. **Nach vier Wochen** Wohlbefinden prüfen, nicht Nutzungsdauer.
