# AGENTS.md – Klarheit

Persönliche PWA für **einen** Nutzer (Android, GitHub Pages): Tagesplan, Aufgaben und Termine, abgeglichen mit der eigenen Nextcloud und damit auch mit Tasks.org. Oberfläche und Kommentare deutsch.

## Leitidee
**Morgens sehen, was heute zählt, und sich darauf verlassen können.** Klarheit muss sich gegenüber Tasks.org lohnen: alles übersichtlich planen, im Zweifel schnell nachsehen und neu ordnen. Drei Seiten, drei Fragen: **Heute** (was zählt jetzt), **Kalender** (was kommt wann), **Liste** (was ist noch offen und hat keinen Tag). **Jeder Tag fängt frisch an**, damit Planen nicht zur Verwaltung wird. GTD war Anregung, nicht Vorlage.

## Zusammenarbeit (in allen Apps gleich)
- **Vor jeder Änderung: lohnt sie sich?** Gilt auch, wenn der Nutzer sie selbst vorschlägt, und für eigene Vorschläge. „Never change a running system“: Was läuft, bleibt, wenn der Nutzen nicht klar größer ist.
  1. **Zweck:** Hilft sie dem, wofür die App da ist, oder schadet sie ihm?
  2. **Risiko:** Was könnte dabei kaputtgehen (Daten, Bedienung, Offline, Updates)?
  3. **Aufwand:** Lohnt sie sich, obwohl die App dadurch komplexer wird? Geht es einfacher oder ganz ohne?

  Spricht etwas dagegen: erst kurz und ehrlich sagen und eine Empfehlung geben, dann den Nutzer entscheiden lassen. Spricht nichts dagegen: einfach machen, ohne Rückfrage.
- **Eigenes Urteil:** Nicht sofort zustimmen. Bei einem Einwand neu prüfen und begründen, auch wenn das Ergebnis „bleibt so“ heißt. „Entscheide du“ heißt: entscheiden und kurz begründen.
- **Fertig ist eine App**, wenn man sie gern öffnet, alles gleich findet, ihr vertraut und nicht mehr über sie nachdenkt. Das dann auch sagen und nicht von selbst den nächsten Umbau vorschlagen.
- **Belege vor Gefühl:** Studien und Messungen entscheiden, mit Quelle und ehrlicher Grenze. Vorher in `docs/ENTSCHEIDUNGEN.md` nachsehen: Verworfenes nicht wieder vorschlagen.
- **Nichts ungefragt entfernen:** Funktionen und gewohnte Abläufe erst nach Rückfrage streichen. Geht es um Logik oder Bedienung, bleibt das Aussehen.
- **Verlass geht vor:** Daten gehen nie verloren, alte Sicherungen bleiben lesbar, alles läuft offline. Speicherformate nur erweitern.
- **Firefox für Android:** Dort laufen die Apps, als Symbol auf dem Startbildschirm. Nichts darf nur in Chrome gehen. Wurde nur mit Chromium geprüft, das dazusagen.
- **Diktierte Nachrichten:** Namen und Fachwörter kommen oft falsch an. Sinngemäß verstehen, die Deutung kurz nennen, nur bei echter Unklarheit fragen.
- **Antworten an den Nutzer:** deutsch, kurz, einfache Wörter. Immer sagen, was geprüft ist und was nicht (das echte Handy meist nicht).
- **Sichtbare Änderungen** erst als Bild zeigen (hell, dunkel, kleines Handy), wenn sie mehr als eine Kleinigkeit sind. Geht es um Geschmack oder Logik: ein paar Entwürfe mit Empfehlung und wenige Fragen zum Antippen.
- **Git:** Oft arbeiten mehrere Chats gleichzeitig. Vor dem Anfangen und vor jedem Push `git fetch` und `origin/main` zusammenführen, nie überschreiben, nie force-push. Ein Push auf `main` geht sofort aufs Handy: nur, wenn der Nutzer es in diesem Chat erlaubt hat. Danach den Lauf in GitHub Actions abwarten und Bescheid sagen, wenn es online ist. Commits deutsch: was sich ändert und warum.
- **Öffentliches Repo:** nie echte Daten, Namen, Adressen (auch nicht von Nextcloud oder Worker), Schlüssel oder Persönliches aus Chats in Code, Tests, Bildern oder Doku.
- **Doku mitziehen:** Ändert sich eine Regel, hier den alten Satz ersetzen, keinen zweiten anhängen. Gründe und Verworfenes gehören nach `docs/ENTSCHEIDUNGEN.md`. Diese Datei bleibt unter 200 Zeilen.

## Aussehen und Texte (in allen Apps gleich)
- **Kein KI-Look, der wichtigste Wunsch:** keine Floskeln, keine Erklärtexte zur Oberfläche, keine Verläufe, Schatten, Pillen, Kästen um alles oder farbigen Balken links, keine Allerweltsschrift, kein Creme mit Terrakotta, kein Lila. Das Aussehen kommt aus der Sache der App: eigen, aber schlicht und ruhig.
- **Gleiches gleich, Verschiedenes verschieden**, im Aussehen und in den Wörtern. Jede Funktion hat genau einen Platz und einen Namen.
- **SEEV** (Salience, Effort, Expectancy, Value): Häufiges und Wichtiges auffällig und nah am Daumen, Seltenes weiter weg oder zugeklappt, alles dort, wo man es erwartet. **CRAP** (Contrast, Repetition, Alignment, Proximity) für die Anordnung.
- **Nicht überladen:** eine gefüllte Hauptaktion je Seite, höchstens ein Hinweis, nichts zweimal sagen, kein Scrollen wegen ein paar Punkten. Aber nie etwas verstecken, das der Nutzer geplant oder eingetragen hat.
- **Nichts ändert sich still:** Ein Knopf tut nur, was darauf steht. Ändert sich noch etwas mit, steht es am Knopf oder in der Rückmeldung. „Rückgängig“ statt Rückfrage. Nichts taucht plötzlich auf oder verschwindet, ohne dass man sieht, warum.
- **Keine Verwaltung:** Die App schlägt vor, der Nutzer wählt. Wenige Begriffe, keine Frage, die die App selbst beantworten kann, kein Druck durch etwas, das gerade nicht geht.
- **Belohnen statt bestrafen:** keine Tages-Serien, keine Münzen, kein Schuldgefühl, nie Rot für Versäumtes. Nichts beschönigen und nichts behaupten, was nicht stimmt.
- **Texte:** kurz, alltägliches Deutsch, keine halben Übersetzungen, kein Zuspruch. Wörter statt Zeichen: keine „→“, „…“, „·“, „✓“ und keine Gedankenstriche in der Oberfläche.

## Klarheit: Begriffe und Regeln
Im Januar 2027 auf seinen Wunsch nach Apples Erinnerungen und Things neu geordnet, Gründe in `docs/ENTSCHEIDUNGEN.md`. Keine neuen Begriffe dazuerfinden, sie waren früher das Hauptproblem.
- **Eine Aufgabe** hat Titel und Notiz, dann zwei Gruppen: **Wann** und **Frist**, darunter Projekt, Wiederholen, Ort, Warten. Überall dieselben Wörter und dieselbe Reihenfolge, beim Anlegen wie beim Bearbeiten (`TaskFields.jsx`). Mehr Zeitwörter gibt es nicht.
- **Wann** hat genau eine Antwort: Heute, Morgen, ein Tag, Irgendwann oder „Kein Tag“ (`whenOf`, `whenPatch`). „Heute“ ist dasselbe wie ausgesucht.
- **Frist:** bis wann es wirklich fertig sein muss. Sie ändert sich nur, wenn man sie in der Aufgabe ändert.
- **Ausgesucht** gilt genau einen Tag und ändert weder Frist noch einen späteren Tag. Drei sind ein Richtwert: Nach dem dritten schließen die Vorschläge von selbst, wer wieder öffnet, darf mehr. Offenes geht über Nacht von selbst in die Liste und wird am nächsten Tag **einmal** wieder vorgeschlagen, danach nicht mehr eigens. Nur nahe und gerade verstrichene Fristen kommen weiter vor.
- **Von selbst auf „Heute“** steht nur, was an genau diesem Tag seine Frist, seinen Tag oder seine Wiederholung hat. Alles andere mit einem Tag steht im Kalender, der Rest in der Liste (`today.js`).
- **Heute nicht** (in der Aufgabe und beim langen Drücken): ein Tipp, keine Frage nach einem anderen Tag. **Nur dieses Mal verschieben** steht bei Serien und lässt die Serie, wie sie ist.
- **Vorschläge:** fünf auf einmal, überall dieselben (`suggestions`): offen geblieben, nahe Fristen, Neues, dann reihum der Rest. Was schon einen späteren Tag hat, kommt erst mit „Weitere zeigen“ und sagt es (`plannedLater`). Nichts wird vorausgewählt, und morgens wird nur einmal gefragt. **Jeder Tipp gilt sofort** (auf Wunsch): Das Plus sucht aus, der Haken nimmt zurück und stellt alles wieder her, wie es war.
- **Eine Liste:** „Mit Frist“ und „Ohne Frist“, beides ganz offen, nie „weitere“. Was zu einem Projekt gehört, steht eingerückt unter seinem Namen, an der Stelle seiner frühesten Frist (`listByProject`). Am Ende unter „Abgelegt“ je eine Zeile mit Vorschau: Warten, Irgendwann, Erledigt. Was einen kommenden Tag hat, steht im Kalender und nicht hier. Ein Tipp öffnet sie als Fenster. Neues landet dort, einsortieren muss man nichts. `Inbox` und `Next Actions` aus Nextcloud stehen hier zusammen, umsortiert wird dort nichts.
- **Irgendwann** (im Code `someday`) ist Someday/Maybe: kommt nie von selbst auf „Heute“ oder in den Kalender, auch nicht mit Datum. Wird etwas ausgesucht, liegt es danach in der Liste.
- **Projekt:** hat nur eine Frist. Seine Aufgaben ohne eigene Frist zeigen die des Projekts (`withGoalDates`), gespeichert wird das nicht. Dazu gehört nur, was man zugeordnet hat.
- **Tag abschließen:** ab 18 Uhr und nach dem letzten Termin, spätestens 21 Uhr. Heute verschwimmt, morgen wird klar, darunter stehen gleich die Vorschläge für morgen und was heute erledigt ist. Danach geht es überall um morgen, auch in der Liste und bei „+“ (`base` in `App.jsx`). Wer es auslässt, bekommt die Vorschläge am Morgen. Der Nutzer mag das sehr. Kein Knopf, der immer dasteht.
- **Woche planen** (im Kalender) und **Aufräumen** (bei „Liste“) bleiben schlank, aber sie bleiben: Sie waren schon einmal gestrichen und haben gefehlt.
- **Höchstens ein Hinweis** auf „Heute“ (`pickPrompt`): Tag abschließen, was sich mit einer neuen Fassung geändert hat, Sicherung. Sonst keine Anstöße.
- Weitere Wörter: Heute nicht, Danach, Abgelegt, Suchen, Sicherung, Abgleichen, Darstellung.

## Bedienung
- **Drei Seiten unten, rechts beim Daumen das Plus:** Heute, Kalender, Liste. Jede merkt sich, wie weit sie gescrollt war, ein Tipp auf die offene führt nach oben.
- **Heute** (`DayHead.jsx`, `DayView.jsx`): oben der Tag und seine Woche, darunter das Blatt mit allem, was an dem Tag ist. Ein Tipp auf einen Tag zeigt ihn genauso, quer wischen geht einen Tag weiter, in der Woche oben eine Woche, nach unten ziehen öffnet den Kalender.
- **Kalender** (`Agenda.jsx`): oben vier Wochen (`calendarDays`), darunter Tag für Tag Fristen, Termine und Aufgaben, auch später als vier Wochen. Termine werden für alle gezeichneten Tage geladen (`DAYS_AHEAD`), sonst sähen Tage frei aus.
- **Langer Druck** auf eine Aufgabe öffnet „Wann“ und „Löschen“ (`TaskMenu.jsx`), Fenster von unten schließt man auch durch Herunterziehen. Beides sind Abkürzungen: Für jede Geste gibt es auch einen Knopf.
- **Ein Tag im Titel** („bis Freitag“, `typedDay.js`) wird angeboten und nur auf Tippen übernommen.
- Feste Reihenfolge auf „Heute“: Hinweis, Termine, Aufgaben (Frist heute, Ausgesuchtes, was seinen Tag oder seine Wiederholung hat), Vorschläge oder „Etwas aussuchen“, Frist vorbei, Danach, Erledigtes. Andere Tage zeigen nur Termine und Aufgaben. Die Navigation unten ist immer da.
- **Danach** (`nextUp`) sagt, ob alles passt: was morgen ist, die nächsten Fristen und Termine, auch Weggelegtes und Projekte, aber nichts, was schon weiter oben steht.
- „Heute“ scrollt an vollen Tagen und bei großer Schrift, statt etwas zu verstecken. Termine und Aufgaben eines normalen Tages sind auf 412 × 830 ohne Scrollen zu sehen.
- **Man muss der Logik trauen können** (auf Wunsch): „Wann“ und „Frist“ sagen, warum eine Aufgabe wo steht. Genügt das nicht, steht darunter ein Satz (`whyHere` in `why.js`, Tag für Tag nachgerechnet). Am Ende jeder Seite steht, wann zuletzt abgeglichen wurde oder wie viele Änderungen noch warten (`syncLine.js`), nie „abgeglichen“, solange etwas aussteht. Eine Störung steht oben auf dem Blatt.
- „Heute steht nichts an“ und „Erledigt, was heute zählt“ stehen nur da, wenn keine Frist bis heute offen ist (`anyDue`), sonst „Ausgesuchtes erledigt“.
- **Eine Zeile:** links der Kreis zum Abhaken, daneben Titel und darunter höchstens zwei Angaben in Worten (`rowInfo`), die Frist zuerst, die eigene und die vom Projekt sehen gleich aus. Ausgesuchtes ist fett. Ein Tipp öffnet die Aufgabe als Seite, dort steht alles Weitere. Der Kreis heißt immer „erledigt“, Plus und Haken rechts immer „aussuchen“.
- **Zeichen** (auf Wunsch, `Icons.jsx` und lucide): Jedes steht für genau eine Sache und fast immer neben seinem Wort. Ohne Wort stehen nur Plus, Zahnrad, Aufräumen, Schließen und die Pfeile. Kein Stern. Eine Aktion, die es einmal gibt, darf nicht je nach Zustand verschwinden.
- Aufgabe, Termin, Projekt und Datum öffnen als ganze Seite mit Pfeil zurück, Auskünfte und kurze Fragen als Fenster von unten. Der Pfeil und die Zurück-Geste gehen genau einen Schritt zurück.
- Termine stehen kurz da, eine Zeile je Termin, Uhrzeit links. Ein Tipp zeigt Ende und Ort.
- **Eingetipptes geht nie verloren:** Entwürfe bleiben über Schließen und Neuladen, Zutippen lässt sich zurücknehmen, neue Versionen übernehmen nie mitten im Tippen (`main.jsx`). Auch ein angefangenes Aussuchen bleibt offen.
- Notizen gehören nach Obsidian, Erinnerungen macht Tasks.org. Beides nicht nachbauen.

## Gestaltung „Woche“
Der Nutzer hat sie aus drei bedienbaren Entwürfen gewählt („richtig clean“, Richtung Apple). Regeln und Farben stehen oben in `src/index.css`, das ist die einzige Quelle.
- Grauer Kopf sagt, wann. Darunter liegt ein Blatt mit runden Ecken und sagt, was. Auf dem Blatt stehen Zeilen mit feinen Linien, keine Kästen.
- Graue Gruppen gibt es nur, wo Angaben zusammengehören (Aufgabe, Termin, Einstellungen). Nie eine Gruppe in einer Gruppe, keine Schatten, keine Verläufe.
- Schwarz ist Text und alles, was man antippen kann. Gefüllt ist nur die Hauptaktion und das Gewählte. **Orange heißt Frist und sonst nichts**, immer mit der Fahne. Das Wort dazu wird erst orange, wenn die Frist heute oder vorbei ist. Rot nur für Löschen und Störungen.
- **Zwei Zeichen im Kalender:** Fahne = Frist, Punkt = etwas eingetragen. Mehr kommen nicht dazu.
- Eine Schrift: Instrument Sans. Größe und Stärke ordnen. Ganz rund ist nur, was man abhakt, aussucht oder antippt. Flächen haben weiche Ecken.
- Scharf stellen ist die eine große Bewegung: beim „Tag abschließen“ verschwimmt heute und morgen wird klar (`refocus.js`), und nach dem letzten Ausgesuchten wird der Satz dazu scharf. Sonst gleitet nur, was seinen Platz wechselt (`useGlide`). Was der Finger trifft, antwortet sofort (`press.js`). Kein Ton.
- Dunkel passt zum Launcher Calm, nichts blitzt beim Wechseln hell auf.
- Haupttext ≥ 7:1, Nebentext und Aktionen ≥ 4,5:1, Umrisse ≥ 3:1 (Test). Tippziele ≥ 44 px, bedienbar bei 200 % Schrift. Ränder wachsen dabei nicht mit (`tailwind.config.js`).

## Programmieren mit Claude Code und Codex
- **Einstieg.** Zweig, lokale Änderungen, betroffene Aufrufer und Tests prüfen. Fremde Arbeit erhalten. Bei größeren Änderungen vorab knapp festlegen, woran Erfolg und ein möglicher Irrtum erkennbar sind.
- **Umsetzung.** Bestehende Muster nutzen. Die Ursache mit einer überschaubaren Änderung beheben, einschließlich Fehlerpfad. Umbauten und neue Abhängigkeiten nur mit konkretem Nutzen für die Aufgabe.
- **Gegenprobe.** Fehler möglichst vorab nachstellen. Sollwert unabhängig bestimmen, gezielt testen, dann die Projektprüfungen ausführen. Tests nie für ein grünes Ergebnis abschwächen. Abschließend den gesamten Diff auf Nebenwirkungen, fremde Dateien und vertrauliche Daten prüfen.
- **Früh hinweisen.** Bei erheblichen Risiken, widersprüchlichen Anforderungen oder fehlenden Belegen kurz Auswirkung und Empfehlung nennen. Bestehende Fehler von neuen trennen. Nur bei relevanten offenen Entscheidungen oder nötiger Freigabe nachfragen.
- **Kontext.** Nur relevante Ausschnitte laden. Nach zwei Fehlversuchen am selben Problem die Annahmen neu prüfen und bei Bedarf einen frischen Chat anbieten. Übergabe mit Ziel, Zweig und Commit, lokalen Änderungen, kleinstem Beispiel, Prüfstand und nächstem Schritt. Den Chat nie eigenmächtig leeren.
- **Beispiel.** Beim Abgleich dieselbe Änderung nach einer unterbrochenen Verbindung erneut zustellen. Es darf keine zweite Aufgabe entstehen. Auch den Stand nach einem Neustart prüfen.

## Technik
- React 18, JavaScript (kein TypeScript), Vite, Tailwind 3, vite-plugin-pwa. Tests mit `node --test`. Neue Abhängigkeiten nur mit Grund.
- **Abgleich** (`src/utils/sync.js`): Die sechs Regeln oben in der Datei gelten. Kurz: Die Warteschlange merkt sich nur, was hinaus muss, nie den Inhalt. Alles nacheinander. Schreiben nur mit If-Match. Änderungen von beiden Seiten werden zusammengeführt (`merge.js`). Was nie oben war, löscht das Laden nie.
- **Tasks.org muss weiter passen:** Listennamen (`Inbox`, `Next Actions`, `Projekte`, `Waiting for`, `Someday/Maybe`) und das Schlagwort `Fokus` in Nextcloud nie ändern. Lesen allein lädt nichts hoch. Unbekannte Angaben bleiben erhalten.
- **Nie ändern:** `klarheit_gtd_v2` (`STORAGE_KEY`), `klarheit_sync_queue_v1`, `nextcloud-sicherung` mit seinen Feldern, `App-Sicherungen`. Unlesbarer Speicher wird beiseitegelegt, nie überschrieben.
- Zwei offene Fenster dürfen sich nicht überschreiben: vor dem Speichern übernehmen, was das andere geschrieben hat.
- **Der Worker** (`cloudflare-worker/worker.js`) läuft beim Nutzer und wird von Hand eingefügt. Änderungen daran vermeiden und vorher ansagen. Er kann keine Ordner anlegen.
- **Sicherung aller Apps** (`sichern.html`, `src/utils/cloudBackup.js`, Formate in `src/utils/apps.js`): nur in eine Richtung, nie etwas überschreiben, jede Datei zurücklesen. Neue App oder neue Pflichttabelle: in `apps.js` eintragen und im Test. Archivierte stehen dort in `ARCHIVED`, ihre Formate bleiben. Nie eine fremde Datenbank anlegen.
- Keine Adresse, kein Passwort und kein Nutzername im Code. Zugangsdaten liegen nur im Speicher des Browsers und nie in einer Sicherung.

## Prüfen
- Vor jedem Commit: `npm test`, `npm run build`.
- Änderungen am Abgleich zusätzlich mit `tests/syncChaos.test.js` (drei Geräte, abreißende Verbindung) und gegen einen echten CalDAV-Server (`KLARHEIT_DAV`, siehe `tests/helpers/dav.js`).
- Änderungen an „Heute“: hell, dunkel, 360 × 640, 412 × 830, 200 % Schrift, Tastatur offen und zu, Zurück-Geste.

## Wo steht was
- `README.md`: was die App kann, Einrichtung, Sicherung aller Apps
- `docs/ENTSCHEIDUNGEN.md`: Entscheidungen, Verworfenes, Studien. **Vor einer Änderung den Abschnitt zum Bereich lesen.**
- `docs/UX-PRUEFUNG.md`: was geprüft ist, was nicht, Plan für Tests mit Menschen
