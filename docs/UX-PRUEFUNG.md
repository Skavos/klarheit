# UX-Prüfung

Was geprüft ist, was nicht, und wie man mit Menschen testen kann. Entscheidungen und Studien stehen in [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Stand: Dezember 2026.

## Geprüft

- **Tests** (`npm test`): Tageslogik, Reihenfolge der Hinweise, Abgleich, Sicherung aller Apps, „Wann und wo“ über Nextcloud hin und zurück, alle Farbpaare, der Satz „warum steht das hier“ (20.000 zufällige Aufgaben, Tag für Tag nachgerechnet) und die Zeile zum Abgleich.
- **Zufällige Abläufe:** 3000 Folgen von Änderungen über mehrere Tage. Danach steht jede offene Aufgabe in genau einer Gruppe ihrer Liste, auf „Heute“ genau dann, wenn sie begonnen hat, fällig oder wichtig ist, und „Fällig“ hat sich nie von selbst geändert. 1000 zufällige Wochen, nie mehr als drei Aufgaben am Tag.
- **Abgleich:** drei Geräte mit abreißenden Verbindungen, am Ende überall derselbe Stand, nichts doppelt, nichts verloren. Dazu gegen SabreDAV 4.7, den CalDAV-Teil von Nextcloud, hinter dem echten Worker-Code.
- **Durchgeklickt** in Chromium (393 × 852, 360 × 740, 412 × 830, hell und dunkel, 200 % Schrift): Erfassen, Eingang, Verschieben, Aussuchen, Tag abschließen, Woche planen, Aufräumen, jeweils mit Rückgängig, dazu Zurück-Geste und Darstellung. Nach dem Umbau zur „Sehtafel“ alle diese Abläufe noch einmal, „Heute“, Eingang, Listen und Abschluss dabei mit einem nachgebauten Nextcloud-Server: Danach stimmten App und Server in jeder Aufgabe überein, auch nach einer Änderung ohne Netz.
- **Gemessen nach dem Umbau:** alle Tippziele mindestens 44 px (360 × 640), nichts steht bei 200 % Schrift seitlich über, „Heute“ passt an einem vollen Beispieltag auf 412 × 830.
- **Lighthouse** (Handy-Simulation, vor dem Umbau): 99 Leistung, 100 Barrierefreiheit, 100 Best Practices. LCP 1,8 s, CLS 0.

## Nicht geprüft

Eine vollständige Nextcloud zusammen mit Tasks.org, Firefox, das Handy selbst, TalkBack, andere Menschen.

## Kernaufgaben in Tipps

Gezählt am Code und an den Bildschirmen, ohne Texteingabe. Neue Fassungen sollten nicht schlechter werden.

| Aufgabe | Tipps |
| :--- | ---: |
| Aufgabe in den Eingang | 1 |
| Aufgabe für morgen erfassen | 3 |
| Aus dem Eingang für heute vormerken | 1 |
| Aus dem Eingang in „Zu tun“ | 1 |
| Drei Aufgaben für heute aussuchen | 5 |
| Erledigen | 1 |
| Aufgabe bearbeiten | 2 |
| Sehen, warum eine Aufgabe dasteht | 1 |
| Überfälliges auf Montag | 2 |
| Morgen planen, wenn die Vorauswahl passt | 2 |

## Plan für Tests mit Menschen

Eine Prüfung am Schreibtisch ersetzt das nicht. Klein und wiederholbar:

1. **Drei Personen, die die App nicht kennen.** Nicht helfen, nur zuschauen. Aufgaben: „Halte fest, dass du Brot kaufen willst“, „Mach daraus etwas für heute“, „Hak es ab“, „Verschieb eine überfällige Aufgabe auf Montag“, „Schau, was morgen ansteht“.
   Notieren, wohin der **erste Tipp** geht, Zeit, Fehler. Nach jeder Aufgabe SEQ (1 bis 7), am Ende SUS.
2. **Mit einer Hand, im Stehen oder Gehen**, einmal draußen bei Sonne.
3. **TalkBack** an, eine Aufgabe erfassen und abhaken. **Schriftgröße 200 %** in Android einstellen und prüfen, ob Navigation und Rückmeldung noch passen.
4. **Zwei Wochen Tagebuch:** Wo hat es gehakt? Habe ich erledigt, was mir wichtig war? Fühle ich mich nach dem Öffnen klarer oder gestresster?
5. **Nach vier Wochen** Wohlbefinden prüfen, nicht Nutzungsdauer.
