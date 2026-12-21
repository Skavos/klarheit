# UX-Prüfung Klarheit (Dezember 2026)

Geprüft wurde der Code und die laufende App (Handy-Ansicht 393 × 852, hell und dunkel) gegen Nielsens Heuristiken, die kognitiven Gesetze (Fitts, Hick, Arbeitsgedächtnis), mobile Ergonomie, WCAG und die verhaltenspsychologischen Befunde zu To-do-Apps. Das ist eine **Ein-Personen-Expertenprüfung**: Sie findet erfahrungsgemäß etwa ein Drittel der Probleme. Den Rest finden nur Tests mit anderen Menschen (siehe unten).

## Ergebnis nach Kernaufgaben

| Kernaufgabe | Tipps (vorher → nachher) | Bewertung |
|---|---|---|
| Aufgabe erfassen | + → tippen → Enter (1 Tipp + Text) | Schon vorher gut: Feld ist sofort aktiv, Details eingeklappt. **Neu:** Rückmeldung, wohin die Aufgabe ging („In der Inbox gespeichert“) mit Rückgängig; Erfassen direkt vom App-Icon (langes Drücken) und über „Teilen → Klarheit“. |
| Für heute planen | Stern oder „Fokus-Aufgabe wählen“ (1–2 Tipps) | Gut: höchstens 3 Fokus-Aufgaben, sanfte Grenze mit „Trotzdem als 4.“ (Autonomie bleibt). |
| Erledigen | 1 Tipp | **Neu:** Der Kreis füllt sich sichtbar mit Haken, erst dann verschwindet die Zeile (vorher verschwand sie im selben Moment). Rückgängig per Snackbar war schon da. |
| Verschieben | „Planen“ → Heute / Morgen / **Montag** / Datum / Später | **Neu:** „Montag“ statt „Nächste Woche“ (= +7 Tage, also z. B. Donnerstag → Donnerstag). Ein Wochenstart ist ein natürlicher Neuanfang. Sonntags heißt der dritte Knopf „In einer Woche“, weil „Morgen“ dann schon Montag ist. |
| Tagesrückblick | – → abends automatisch | **Neu:** Ab 18 Uhr eine ruhige Karte „Tagesabschluss“: was heute erledigt ist, was morgen ansteht, und dass offene Fokus-Aufgaben morgen früh kurz abgefragt werden. „Tag abschließen“ blendet sie für heute aus. |
| Löschen | Mülleimer → Dialog → Bestätigen (+ Rückgängig) | **Neu:** Mülleimer → fertig, 5 s Rückgängig. Die zusätzliche Rückfrage für einzelne Aufgaben entfällt (Rückgängig stellt auch in Nextcloud wieder her). Projekte, Termine und „Alles löschen“ fragen weiter nach. |

## Was schon vorher gut war

- **Keine roten Überfällig-Zähler, keine Streaks, keine Badges.** Überfälliges zeigt ein ruhiges „Planen“, ab 2 überfälligen Aufgaben gibt es „Alle neu planen“.
- **Daumenzone:** Erfassen-Knopf und Navigation unten, Haupt-Knöpfe in Sheets unten. Alle Ziele ≥ 44 px (sichtbar 36 px plus unsichtbarer Rand).
- **Eine Entscheidung zur Zeit** in der Inbox; „Kleinster konkreter erster Schritt“ statt Projektname (Fogg: Hürde senken).
- **Projekte ohne nächsten Schritt** werden markiert; der Wochencheck führt durch fünf Schritte, überspringt leere und endet mit „N Aufgaben diese Woche geschafft“ (Peak-End).
- **Mehrfach Verschobenes** bekommt das Angebot „Kleinerer Schritt“ statt Druck.
- **Technik:** Lighthouse (Handy-Simulation) Performance 98, Barrierefreiheit 100, Best Practices 100; LCP 2,0 s, CLS 0, TBT 20 ms. Offline-fähig.

## Weitere Änderungen dieser Prüfung

- **„Check“ → „Wochencheck“**: „Check“ war kein Wort aus dem Alltag und unklar (Krug). Lighthouse meldete außerdem, dass der sichtbare Text nicht zum Screenreader-Namen passte.
- **Lesbarkeit:** Sekundärtext (Datumsangaben, Hinweise) jetzt ≥ 7:1 (AAA) in Hell und Dunkel, vorher im hellen Modus auf Karten nur 5,9:1. Navigationsbeschriftung und Modus-Chips von 11 auf 12 px. Ein Test (`tests/contrast.test.js`) prüft alle Farbpaare bei jedem `npm test`.
- **Inbox-Zahl** in der Navigation neutral statt in Akzentfarbe — eine Zahl ist eine Information, kein Alarm.
- **„Fokus von gestern“** heißt nach mehreren Tagen Pause ehrlich „Fokus vom letzten Mal“; der Hinweistext ist kürzer.
- **Wiedereinstieg:** Wer die App 3+ Tage nicht geöffnet hat und mehrere überfällige Aufgaben hat, sieht „Schön, dass du wieder da bist“ mit dem Neu-Verteilen schon aufgeklappt (Fresh-Start-Effekt, Rückkehr belohnen statt bestrafen).
- **Modus-Filter in „Listen“** nur noch, wenn in diesem Tab mindestens zwei Modi vorkommen (wie schon auf „Heute“). Weniger Optionen ohne Nutzen (Hick).
- **Schriften** werden nach dem ersten Laden offline zwischengespeichert.

## Bewusst nicht geändert

- **„Wann und wo“ (Wenn-dann-Plan):** Zeitfenster gab es schon und wurden im Commit „weniger Nudges“ wieder aus der Oberfläche genommen. Das Datenfeld existiert noch. Nicht ohne Rücksprache wieder einbauen.
- **Erinnerungen:** Klarheit selbst schickt keine Benachrichtigungen; Erinnerungen laufen über Tasks.org/Nextcloud. Dort auf wenige feste Zeiten achten.
- **„Heute“ auf 3 begrenzen:** Die Fokus-Liste ist begrenzt, „Fällig“ nicht — fällige Termine sind echte Deadlines und sollen nicht versteckt werden.

## Was noch mit Menschen getestet werden muss

Eine Prüfung am Schreibtisch ersetzt das nicht. Vorschlag, klein und wiederholbar:

1. **3 Personen, die die App nicht kennen** (nicht helfen, nur zuschauen). Aufgaben: „Halte fest, dass du Brot kaufen willst“, „Mach daraus etwas für heute“, „Hak es ab“, „Verschieb eine überfällige Aufgabe auf Montag“, „Schau, was morgen ansteht“. Notieren: wohin der **erste Tipp** geht, Zeit, Fehler. Nach jeder Aufgabe SEQ (1–7), am Ende SUS.
2. **Mit einer Hand, im Stehen oder Gehen**, einmal draußen bei Sonne.
3. **TalkBack** an und eine Aufgabe erfassen und abhaken. **Schriftgröße 200 %** (Android-Einstellungen) und prüfen, ob Navigation und Snackbar noch passen.
4. **2 Wochen Tagebuch** zur eigenen Nutzung: Wo hat es gehakt? Habe ich erledigt, was mir wichtig war? Fühle ich mich nach dem Öffnen klarer oder gestresster?
5. **Nach 4 Wochen** Wohlbefinden prüfen, nicht Nutzungsdauer.
