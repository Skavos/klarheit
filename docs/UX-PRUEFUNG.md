# UX-Prüfung Klarheit (Dezember 2026)

Zweite, gründlichere Runde: Code, laufende App (393 × 852, 360 × 740, Desktop, hell/dunkel, Schrift 200 %) und Forschung zu Aufgabenplanung. Weiterhin eine **Prüfung am Schreibtisch durch eine Person**; was echte Tests braucht, steht unten. Die erste Runde ist am Ende zusammengefasst.

## Was gestört hat

- **Heute war überladen:** Kalender mit drei Ansichten oben, Filter für eine Handvoll Aufgaben, drei Symbole pro Zeile, dauerhafter Kasten „2× verschoben“, Wochencheck-Knopf auf jeder Seite. „Fällig“ lag unter dem Bildschirmrand, der Plus-Knopf verdeckte Sterne.
- **Listen:** fünf Reiter mit Zahlen, der letzte abgeschnitten.
- **Inbox:** „Heute“ fehlte, der häufigste Weg („Nächster Schritt“) brauchte immer ein Formular, „Projekt“ und „Später“ gaben keine Rückmeldung.
- **Text ging verloren,** wenn man das Erfassen-Fenster versehentlich zutippte.
- **Der Wochencheck räumte vor allem auf** und plante erst im letzten von fünf Schritten. Außerdem gab er alten Aufgaben ohne Datum ein künstliches („Morgen“).
- **Zurück-Taste** hatte keine Funktion für offene Fenster.
- **Sprache:** „Deep“, „Modus“, „Fokus“, „Altlasten“, „versorgte Projekte“, „Gefahrenbereich“.
- **Aussehen:** Creme, Terrakotta, Serifentitel und Inter sind das derzeit typische Bild generierter Oberflächen ([Beispielliste](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design)).

## Lücken geschlossen (23. Dezember 2026, auf Wunsch)

Zwei Überarbeitungen vom selben Tag sind zusammengeführt. Begriffe und Aufbau stammen aus den beiden Abschnitten darunter, dazu kommt:

| Lücke | Jetzt |
|---|---|
| Waren drei Aufgaben wichtig, gab es bei „Heute wichtig“ keinen Knopf mehr | „Ändern“ steht immer da. Ausgesuchtes ist angehakt und lässt sich abwählen oder tauschen. „Morgen wichtig“ genauso |
| Beim Anlegen ging auch eine vierte wichtige Aufgabe | Die App fragt, welche warten soll. Bis dahin steht die neue unter „Steht auch an“ |
| Termine in über einer Woche waren nirgends zu sehen | „Nächste Tage“ zeigt 13 Tage. Liegt ein neuer Termin später, sagt die Rückmeldung, ab wann er zu sehen ist. Anlegen lässt sich zurücknehmen |
| Nach 20 erledigten Aufgaben war Schluss | „Ältere zeigen“ |
| Ein Projekt ohne Aufgaben ließ sich nicht zurückverwandeln | „Doch nur eine Aufgabe“ |
| App und Browser zugleich offen: Das zuletzt benutzte Fenster überschrieb das andere | Jedes übernimmt vor dem Speichern, was das andere geschrieben hat |
| Brach das erste Hochladen ab, konnte der alte Stand eine neuere Änderung überschreiben | Der eigene abgebrochene Versuch gilt nie als neuer |
| Unlesbare Daten: aufgehoben, aber ohne Hinweis | Ein Satz sagt, was zu tun ist |
| Die Rückmeldung lag beim Tippen über „Speichern“ | Sie steht dann oben |
| Bei sehr großer Schrift war der Inhalt im Fenster nicht erreichbar | Das ganze Fenster scrollt |

Zweiter Durchgang am selben Tag, vor allem zu Eingetipptem:

| Lücke | Jetzt |
|---|---|
| Eine neue Version lud die Seite sofort neu, auch mitten im Tippen | Sie übernimmt im Hintergrund, wenn kein Fenster offen ist, oder beim nächsten Start |
| Angefangenes war weg, wenn Android die App beendete oder man im Eingang die Ansicht wechselte | „Neu“ und das Feld im Eingang merken sich den Entwurf |
| Änderungen am Termin, die Wochenplanung und geteilter Text gingen beim Zutippen ohne Hinweis verloren | Rückmeldung mit „Weiterschreiben“ oder „Weiterplanen“ |
| Getippt, aber nicht auf + getippt, dann „Fertig“, „Weiter“ oder „Schließen“ | Wird mit angelegt |
| Titel Buchstabe für Buchstabe gelöscht und verlassen: Der letzte Buchstabe blieb als Titel | Der alte Titel gilt wieder |
| Kam bei offener Aufgabe eine Änderung aus Nextcloud, überschrieb der nächste Buchstabe sie | Das Feld zeigt den neuen Text |
| Eine wichtige Aufgabe wurde zum Projekt und belegte weiter einen der drei Plätze; ein Start konnte die Frist eines Projekts verstecken | Ein Projekt hat nur „Fällig“. Was wegfällt, sagt die Rückmeldung |
| Neuer Termin in einem ausgeblendeten Kalender war sofort unsichtbar | Zur Wahl stehen nur sichtbare Kalender |
| „Beispieldaten laden“ löschte die Nextcloud-Zugangsdaten | Nextcloud wird nur getrennt, und die Rückfrage sagt es |

Geprüft im Browser, dazu 1200 zufällige Abläufe mit drei Geräten und wackeliger Verbindung. Nicht geprüft: ein echtes Handy, die eigene Nextcloud, Tasks.org, TalkBack.

## Planen und Aufräumen sind zurück (22. Dezember 2026, auf Wunsch)

Das Vereinfachen ging zu weit. Tasks.org war Anregung, nicht Ziel. Ziel ist: alles übersichtlich planen, sich darauf verlassen, im Zweifel nachsehen und neu ordnen. Gestört hatten getrennte Begriffe, langes Suchen und zu volle Seiten, nicht die Funktionen selbst. **Dieser Abschnitt gilt vor allen anderen.**

| Was | Wie jetzt | Wo |
|---|---|---|
| **Woche planen** | Zwei Schritte statt drei: aussuchen, dann jedem einen Tag geben. Die Tage sind ein Vorschlag (Frist, Start, volle Tage), die Termine stehen dabei. An dem Tag ist die Aufgabe wichtig, höchstens drei am Tag; „Fällig“ ändert sich nie. | „Heute“, bei „Nächste Tage“. Nur dort, kein eigener Hinweis |
| **Aufräumen** | Eingang, Liegen geblieben, Projekte, Warten, Später. Nur, was eine Entscheidung braucht; leere Schritte entfallen. Bedienung wie im Eingang: Die aktive Zeile zeigt ihre Antworten. „Behalten“ gibt 7 (Warten), 14 oder 30 Tage (Später) Ruhe. | „Listen“, neben „Suchen“ |
| **Wann und wo** | Eigenes, freiwilliges Feld: in der Aufgabe, beim Anlegen unter „Mehr“ und in „Woche planen“. Steht in der Liste unter dem Titel. Zeilen „Wann und wo: …“ aus der Beschreibung kommen von selbst zurück. | eine Zeile unter „Fällig“ |
| **Später** | Ist Someday/Maybe: steht nie auf „Heute“ oder „Nächste Tage“, auch nicht mit Datum; die Aufgabe sagt es. Weglegen löscht deshalb kein Datum mehr. Wird etwas daraus wichtig, steht es in „Zu tun“, und die Rückmeldung sagt es. Kommt dort eine Frist näher, zeigt es das Aufräumen. | Liste „Später“ |
| **Steht auch an** | Was ansteht und nicht als wichtig eingeplant ist: Start oder Fällig ist da. Aus „Zu tun“, dazu „Warten“, Eingang und Projekte, wenn man ihnen selbst ein Datum gegeben hat. | „Heute“ |

Nicht zurück kommen „Falls etwas dazwischenkommt“, geratene Projekt-Schritte, „N-mal verschoben“ und ein Hinweis auf die Wochenplanung.

Geprüft: 3000 zufällige Folgen von Änderungen samt „Woche planen“ und „Später“, 1000 zufällige Wochen (nie mehr als drei am Tag), jede Antwort beim Aufräumen erledigt die Zeile und lässt sich zurücknehmen, „Wann und wo“ über Nextcloud hin und zurück und beim Zusammenführen mehrerer Geräte.

## Einfach wie Tasks.org (22. Dezember 2026, auf Wunsch)

Rückmeldung aus dem Alltag: zu viele Begriffe, man schaut selten hinein. Vorbild ist Tasks.org: Listen mit Aufgabe, Beschreibung und Datum, in denen man sich nicht verliert. **Dieser Abschnitt gilt, wo ältere Abschnitte unten etwas anderes sagen, und wird selbst vom Abschnitt darüber ergänzt.**

| Vorher | Jetzt |
|---|---|
| „Geplant für“, „Fällig am“, „Nachfragen am“, „Erst zeigen ab“, „Zieldatum“, „Ziel“, „Frist“ | **Start** und **Fällig**, überall dieselben zwei Wörter |
| „Fokus“, „ausgesucht“, „für morgen geplant“, „übrig von gestern“ | **Heute wichtig**, mit Tag, wenn es nicht um heute geht („morgen wichtig“, „gestern wichtig“) |
| „Notizen“, „Wartet auf“, „Falls etwas dazwischenkommt“ | **Beschreibung**. Alte Angaben stehen dort als Zeile, ein Hinweis sagt es einmal |
| „Passt zu“ mit Filter | Schlagwort wie in Tasks.org; Klarheit lässt es stehen und zeigt es in der Aufgabe |
| Auf einen Tag Gelegtes verschwand nach sieben Tagen von „Heute“ | Es bleibt, bis es erledigt oder verschoben ist |
| Projekte rieten über Stichwörter, welche Aufgaben dazugehören | Dazu gehört, was man zugeordnet hat |
| Von „Heute“ verschoben: Zähler und Rat „Kleiner machen“ | entfernt |
| Etwas wiederzufinden hieß, in jeder Liste nachzusehen | **Suchen** findet alles, „Nächste Tage“ hat je Tag „Neu“ |
| Angaben zum Teil hinter „Weitere Details“ | Alle als Zeilen, offen, beim Anlegen, in der Aufgabe und im Projekt gleich |
| Eine Serie zu verlegen galt mal einmal, mal für immer | „Verschieben“ gilt einmal und sagt es. Der Start in der Aufgabe gilt ab jetzt immer |

Geprüft: 3000 zufällige Folgen von Änderungen über mehrere Tage (`tests/logic.test.js`). Jede offene Aufgabe steht danach in genau einer Gruppe ihrer Liste, auf „Heute“ genau dann, wenn sie begonnen hat, fällig oder wichtig ist, und „Fällig“ hat sich nie von selbst geändert. Alte Angaben überstehen den Weg über Nextcloud, ohne dass schon das Lesen etwas hochlädt (`tests/sync.test.js`).

## Neuer Look: Abreißkalender (22. Dezember 2026)

Die weißen Kästen auf Blaugrau mit türkisem Akzent wirkten wie ein Baukasten. Jetzt gibt es **ein Blatt pro Tag**, oben geheftet, auf grünem Karton. Von den Studien wurden nur Zusammenfassungen und Auszüge gelesen.

| Änderung | Grund |
|---|---|
| **Alles auf einem Blatt**, nur Linien statt Kästen; große Zahl, sonntags rot | Webseiten mit wenig Unruhe und vertrautem Aufbau gefielen in Sekundenbruchteilen am besten ([Tuch u. a. 2012](https://research.google/pubs/pub38315/)). Ein Abreißkalender ist vertraut und sagt ohne Erklärung: Es geht um heute. |
| **„Tag abschließen“ reißt das Blatt ab** (0,75 s, einmal am Tag, nicht bei „Bewegung reduzieren“) | Wer abends plant, wann und wie Offenes weitergeht, schaltet besser ab ([Smit 2015](https://bps.org.uk/research-digest/heres-simple-way-improve-your-worklife-boundaries), 103 Beschäftigte). Gedanken auf Papier wirkten weniger nach, wenn man das Papier wegwarf ([Briñol u. a. 2012](https://www.psychologicalscience.org/news/releases/bothered-by-negative-unwanted-thoughts-just-throw-them-away.html)). Dass das auch für ein gezeichnetes Blatt gilt, ist nicht belegt. |
| **„Nächste Tage“ in Worten** mit Uhrzeit, ein Tipp öffnet die ganze Woche | Ersetzt den gezeichneten Wochenstreifen vom selben Tag: Dort waren die Uhrzeiten nicht zu lesen. Der Grund für den Überblick bleibt: Mit Papierkalender wurden 53 % der Pläne rechtzeitig umgesetzt, am Handy 33 %; mit breiterer Ansicht wurden Pläne am Handy besser ([Huang, Yang & Morwitz 2023](https://business.columbia.edu/press-release/cbs-press-releases/defying-digital-age-using-paper-calendar-could-make-you-more)). |
| **Kein Stern unter „Heute wichtig“** | Dort ist alles wichtig. Abwählen geht in der Aufgabe selbst. |
| **Navigation nur mit Wörtern** | Drei kurze Wörter brauchen keine Symbole. |
| **„Heute“ ohne Scrollen** | Ein Kalenderblatt überblickt man auf einmal. Darum: Zahl und Wochentag nebeneinander, Termine in einer Zeile, Vergangenes zugeklappt, von den nächsten Tagen nur so viele, wie Platz haben (mindestens einer). Ein Tag mit drei Terminen und drei Aufgaben passt auf 412 × 830. Volle Tage und große Schrift scrollen weiterhin, statt etwas zu verstecken. |
| **Leiser Hinweis „Alles sichern“** | Höchstens einmal im Monat, unten auf „Heute“ und nur, wenn kein anderer Hinweis ansteht. Wegtippen gibt 30 Tage Ruhe. Mit Nextcloud nie, dort liegen die Aufgaben schon. |

Zu GTD als Ganzem fand auch eine erneute Suche keine kontrollierte Studie. Am Datenformat und am Abgleich hat sich nichts geändert.

### Nachprüfung: Gleiches heißt gleich (22. Dezember 2026)

- „Löschen“ ist überall rot, „Projekt abschließen“ heißt auch beim Aufräumen „Abschließen“, „Sicherung speichern“ und „Sicherung laden“ wie in den anderen Apps.
- „Woche planen“ und „Aufräumen“ zählen Schritte gleich („Schritt 1 von 4“), ohne Balken.
- „Neue Aufgabe“ hat aufgeklappt dieselbe Reihenfolge wie eine bestehende Aufgabe, „Fällig“ zuerst. Die Auswahl „Heute“ bleibt dabei sichtbar.
- Rückmeldungen verdecken bei kurzen Fenstern nicht mehr Titel und Schließen.

### Übersicht nach SEEV (22. Dezember 2026)

SEEV sagt voraus, wohin jemand schaut: Auffälligkeit (Salience), Mühe (Effort), Erwartung (Expectancy), Wert (Value). Unübersichtlich war Klarheit, weil Auffälligkeit und Wert nicht zusammenpassten: Abschnitte und Zeilen hatten dieselbe feine Linie, der Hinweis sah aus wie eine Aufgabe, und dieselbe Aktion stand je nach Zustand an anderer Stelle.

| Änderung | SEEV |
|---|---|
| **Ein Abschnitt sieht überall gleich aus:** kräftige Linie, Überschrift links, höchstens eine Aktion in Worten rechts. Feine Linien trennen nur noch Zeilen. | Auffällig ist jetzt die Gliederung. |
| **Feste Reihenfolge auf „Heute“:** Hinweis, Termine, Heute wichtig, Steht auch an, Nächste Tage. „Aussuchen“ steht immer in der Überschrift. | Alles ist da, wo man es erwartet. |
| **„Steht auch an“ statt „Fällig“:** Fälliges und alles, was auf heute gelegt wurde, höchstens drei Zeilen und „N weitere“. | Wertvoll und bisher unsichtbar: „Morgen“ oder „Datum“ legte eine Aufgabe auf einen Tag, an dem sie dann nirgends stand. |
| **Schritte übernehmen das Projektziel als Frist,** solange sie keine eigene haben. Es steht als „Ziel“ dabei, wird nicht gespeichert und zieht mit, wenn sich das Ziel verschiebt. Am Zieltag steht nur das Projekt auf „Heute“, nicht jeder Schritt. | Schritte mit Ziel stehen vor denen ohne. Echte und geerbte Fristen bleiben unterscheidbar. |
| **Hinweis als grünes Band** statt als Zeile zwischen den Aufgaben. | Anderes sieht anders aus. |
| **„Zu tun“ in Gruppen:** Heute wichtig, Mit Frist, Ohne Frist, Geplant. „Später“ lässt sich abhaken wie jede Liste. | Weniger Suchen, gleiche Handgriffe. |
| **Bearbeiten wie Erfassen:** dieselben Felder in derselben Reihenfolge, Liste als Chips, Haken neben dem Titel. „Schließen“ statt „Fertig“, weil „Fertig“ nach „erledigt“ klang. | Gelernt wird nur einmal. |
| **„Woche planen“** steht an zwei Stellen: auf „Heute“ in der Überschrift „Nächste Tage“ und auf der Liste „Zu tun“ in der Überschrift „Geplant“. „Aufräumen“ gilt für alle Listen und steht neben dem Seitentitel. Im Fenster „Nächste Tage“ war es nicht zu finden. | Fester Platz, ein Tipp. Zu Wochenbeginn steht auf „Heute“ stattdessen der grüne Hinweis. |
| **Höchstens eine Zusatzzeile je Aufgabe:** erst das Wann (dunkel), dann ein Stichwort (grau), am Ende gekürzt. Vorher waren es bis zu drei. Ist die Aufgabe für heute ausgesucht, fehlt eine Frist, die mehr als eine Woche weg ist. | Der Titel trägt die Zeile, mehr Aufgaben passen auf einen Bildschirm. |
| **„Geplant“ als eigene Gruppe:** alles, was für einen kommenden Tag ausgesucht oder darauf gelegt ist, mit Tag, die nächsten drei und „N weitere“. | Was entschieden ist, steht nicht mehr zwischen dem, was noch offen ist. |
| **Kein Stern mehr.** „Heute wichtig“ hat auf den Listen dieselbe Aktion wie auf „Heute“: „Aussuchen“. | Ein Stern heißt anderswo Favorit; was er hier tut, erfuhr man nur durch Ausprobieren. |
| **Ein Feld „Geplant für“** in der Aufgabe und beim Anlegen. Es ersetzt den Stern-Knopf und „Erst zeigen ab“ und zeigt auch den Tag aus „Woche planen“ und „Tag abschließen“ (`planValue`, `planPatch`). Heute heißt „Heute wichtig“. „Fällig am“ bleibt getrennt: bis wann es fertig sein muss. | Vorher stand „wichtig Do.“ in der Zeile, in der Aufgabe selbst war der Tag nirgends zu sehen oder zu ändern. |
| **Wörter statt Symbole:** „Verschieben“, „Weglegen“, „Mehr“. „geplant“ statt „wichtig“ bei kommenden Tagen. „Woche planen“ sagt dazu, dass die Tage ein Vorschlag sind. | Man sieht, was ein Knopf tut und woher ein Tag kommt. |

### Verlässlichkeit: Abgleich, Termine, Serien (22. Dezember 2026)

Der Abgleich ist neu geschrieben (`src/utils/sync.js`, Regeln stehen oben in der Datei). Am Datenformat ändert sich nichts, der Worker bleibt, wie er ist. Vorher und nachher wurden mit denselben Abläufen im Browser verglichen; *kursiv* sind Fehler, die nur im Code gefunden und in der neuen Fassung getestet wurden.

| Vorher | Jetzt |
|---|---|
| Eine Änderung aus Tasks.org ging verloren, wenn die Aufgabe hier gleichzeitig geändert wurde | Beides wird zusammengeführt; bei derselben Angabe gilt das hier Getippte |
| Schnell einsortiert: Aufgabe lag doppelt in Nextcloud | Geschickt wird immer der neueste Stand, eins nach dem anderen |
| Eine abgelehnte Änderung hielt den ganzen Abgleich an | Der Rest geht weiter, die Einstellungen nennen sie und bieten „Verwerfen“ |
| Erstes Verbinden löschte, was es nur auf dem Handy gab | Wird hochgeladen |
| Geladene Sicherung wurde sofort überschrieben | Was in Nextcloud fehlt, wird wieder angelegt; Neueres dort bleibt |
| Mehrtägige Termine schrumpften beim Bearbeiten auf einen Tag | Länge bleibt; „Letzter Tag“ und Ende nach Mitternacht gehen auch beim Anlegen |
| Rückgängig bei einem Termin änderte nur Nextcloud, nicht die Anzeige | Beides |
| Nach einer Nacht im Hintergrund stand noch gestern oben | Neuer Tag beim Zurückkommen |
| Nach einem Ausfall gab es keinen neuen Versuch, solange die App offen blieb | Nach 30 Sekunden, dann seltener |
| Beim Umschalten von Aufgabe auf Termin war der Titel weg | Zieht mit um |
| *Uhrzeiten aus Tasks.org gingen beim Bearbeiten verloren* | Bleiben |
| *Serien: „2. Montag“, der 31., „noch 3-mal“ und Verschieben wurden falsch gerechnet* | Richtig; einmal verschieben ändert nur dieses eine Mal |

Dazu ein Zufallstest: drei Geräte, abreißende Verbindungen, alles durcheinander. Am Ende muss überall dasselbe stehen, nichts fehlen und nichts doppelt sein (`tests/syncChaos.test.js`).

### Nichts ändert sich still (22. Dezember 2026)

Regel: **Ein Knopf tut nur, was draufsteht. Ändert sich dabei noch etwas, steht es am Knopf oder in der Rückmeldung.**

| Vorher | Jetzt |
|---|---|
| „Verschieben“ überschrieb „Fällig am“; die echte Frist war weg | Es ändert nur „Geplant für“. Die Rückmeldung nennt die Frist, die bleibt (`movePatch`, `movedText`). „Heute“ steht nicht mehr zur Wahl, die Aufgabe steht ja schon dort. |
| „Später“ löschte jede Frist ohne ein Wort | Eine künftige Frist bleibt. Eine abgelaufene würde die Aufgabe auf „Heute“ festhalten, deshalb fällt sie weg, und das steht vorher am Knopf (`parkPatch`, `parkText`). |
| „Kleiner machen“ gab der Aufgabe eine Frist für heute | Nur der Text ändert sich, sie steht heute an, mit Rückgängig |
| Geplantes verschwand nach sieben Tagen von „Heute“ | Es bleibt dabei, damit alte Einträge aus Tasks.org „Heute“ nicht füllen. In „Zu tun“ steht dann „war geplant für …“. |
| „Tag abschließen“ legte Abgewähltes still zurück und kam auch, wenn abends noch ein Termin anstand | Die Rückmeldung nennt die Zahl. Der Hinweis wartet auf das Ende des letzten Termins, höchstens bis 21 Uhr. |
| Ein Projekt aus „Später“ kam als einfache Aufgabe zurück | Als Projekt |
| Eine Serie mit Frist verlor beim Einplanen ihren Vorlauf („taucht drei Tage vorher auf“) | Bleibt (`seriesLead`) |
| Wartendes meldete sich nie, wenn man das nicht wusste | „Nachfragen am“ in der Aufgabe, angeboten beim Ablegen in „Warten“ |

Dazu weniger Doppeltes: „Fällig am“ ohne die zweite Reihe „Heute, Morgen, Montag“, „Woche planen“ auf „Heute“ nur einmal, ein leeres „Heute wichtig“ nur auf „Heute“. „Eingang“ statt „Inbox“ (die Liste in Nextcloud heißt weiter, wie sie heißt), „Zu tun“ statt „Weglegen“. Der Nextcloud-Zugang ist in den Einstellungen zugeklappt.

## Kernaufgaben in Tipps

| Aufgabe | vorher | jetzt |
|---|---|---|
| Aufgabe in den Eingang | 1 + Text | 1 + Text |
| Aufgabe für morgen erfassen | 4 | 3 |
| Aus dem Eingang für heute vormerken | 4 | 1 |
| Aus dem Eingang in „Zu tun“ | 2 | 1 |
| Drei Aufgaben für heute aussuchen | 6 | 5 |
| Erledigen | 1 | 1 |
| Überfälliges auf Montag | 2 | 2 |
| Morgen planen | ging nur einzeln | 2, wenn die Vorauswahl passt |

Gezählt am Code und an den Bildschirmen, ohne Texteingabe.

## Was sich geändert hat und warum

| Änderung | Grund |
|---|---|
| **„Tag abschließen“** ab 18 Uhr: Erledigtes, dann „Was zählt morgen?“ (offenes Wichtiges ist vorausgewählt). Danach zeigt „Heute“ den nächsten Tag. | Ein konkreter Plan für Unerledigtes nimmt störende Gedanken daran ([Masicampo & Baumeister 2011](https://pubmed.ncbi.nlm.nih.gov/21688924/)). Aufschreiben, was ansteht, verkürzte in einer kleinen Laborstudie das Einschlafen ([Scullin 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411)). |
| **Höchstens drei** für „Heute wichtig“, eine vierte geht nach Rückfrage. | Die Grenze ist zu sehen, statt erst als Meldung zu kommen. Drei ist eine Faustregel, keine gemessene Zahl. |
| **„Woche planen“ statt Wochencheck:** Überblick, höchstens drei Vorhaben, dann Tag, auf Wunsch Ort und Ausweichplan. Hinweis nur Sonntag bis Mittwoch, einmal wegtippen gilt für die Woche. „Aufräumen“ ist getrennt und freiwillig. | Kurzes Planen zu Wochenbeginn mit Zielen, Schritten und Ausweichplänen verringerte in einem Feldexperiment Unerledigtes und Grübeln ([Uhlig u. a. 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10952538/), 208 Beschäftigte; nur die Zusammenfassung gelesen). Für das Durchsehen aller Listen wurde kein solcher Beleg gefunden. |
| **Ausweichplan** („Falls etwas dazwischenkommt“) erscheint, wenn eine Aufgabe liegen geblieben ist. | Dort wird er gebraucht; vorher wäre er nur Text. |
| **„Wann und wo?“** als freiwilliges Feld, nur bei wichtigen Aufgaben. | Wenn-dann-Pläne wirken ([642 Tests, d = 0,27 bis 0,66](https://informahealthcare.com/doi/full/10.1080/10463283.2024.2334563?src=exp-la)), bei vielen Zielen gleichzeitig aber meist nicht ([Dalton & Spiller 2012](https://ideas.repec.org/a/oup/jconrs/doi10.1086-664500.html)). |
| **Termine und Aufgaben kommender Tage zusammen** unter „Nächste Tage“. | Tagespläne verlieren bei vielen Unterbrechungen an Wirkung, Pläne mit Blick auf Störungen nicht ([Parke u. a. 2018](https://pubmed.ncbi.nlm.nih.gov/29154579)). |
| **Mehrfach Verschobenes:** Hinweis und „Kleiner machen“ erst beim Verschieben. | Wiederholtes Verschieben spricht eher für bestehende Absicht als für Aufgeben ([Auswertung von 24.265 Aufgaben, Vorabdruck](https://arxiv.org/pdf/2609.15904)). Ein Dauerhinweis wäre ein Vorwurf. |
| **Höchstens ein Hinweis** auf „Heute“. Reihenfolge: Tagesabschluss, Übriges von gestern, Rückkehr nach Pause, Woche planen. | Mehrere Hinweise konkurrieren miteinander und mit den Aufgaben. |
| **Eingang mit vier Ein-Tipp-Antworten,** Seltenes hinter „Mehr“, alles mit Rückgängig. | Umkehrbar statt Rückfrage. |
| **Vier Listen ohne Zahlen,** Geplantes als Abschnitt in „Zu tun“, Filter erst ab acht Aufgaben. | Zu viel Auswahl schadet nicht immer ([Scheibehenne 2010](https://abcwest.cogs.indiana.edu/pmwiki/pdf/scheibehenne.options.2010.pdf)); der Filter kostete hier aber Platz, ohne bei kurzen Listen zu helfen. |
| **Plus-Knopf in der Navigation,** Zurück-Taste schließt Fenster, verworfener Text lässt sich zurückholen. | Nichts verdeckt Inhalt, Verhalten wie in anderen Android-Apps. |
| **Aussehen: Wie Handy / Hell / Dunkel.** | Vorher nur an/aus. Bestehende Einstellung bleibt erhalten. |
| **Abgleich:** Was während des Ladens geändert wird, springt nicht mehr zurück. | Fehler im bisherigen Ablauf. |

### Zum System dahinter

Klarheit folgt weiter GTD (Eingang, nächste Schritte, Projekte, Warten, Später), weil die Nextcloud-Listen so aufgebaut sind. Belegt ist GTD als Ganzes nicht: Gefunden wurde nur eine [theoretische Arbeit](https://web-archive.southampton.ac.uk/cogprints.org/6289/), keine Wirksamkeitsstudie. Belegt sind einzelne Teile (Aufschreiben, konkret planen). Planen hängt insgesamt stärker mit Wohlbefinden als mit Leistung zusammen ([Metaanalyse, 158 Studien](https://pmc.ncbi.nlm.nih.gov/articles/PMC7799745)). Deshalb steht „Heute“ im Mittelpunkt und die Listen sind Vorrat.

## Gestaltung

Vorbild ist der **Abreißkalender**. Regeln stehen auch oben in `src/index.css`.

- Ein Blatt, keine Kästen darin. Linien trennen Zeilen, Abstand trennt Abschnitte.
- Schwarz ist die Druckfarbe und die Hauptaktion. Grün ist der Karton und alles, was man antippen kann. Rot ist nur die Zahl am Sonntag, nie eine Aufgabe.
- Besley (Clarendon, wie auf alten Kalendern) nur für Datum und Überschriften, sonst Commissioner. Beide lokal eingebunden. Humanistische Schriften sind auf einen Blick etwas besser lesbar ([Studie, kleiner Effekt](https://pmc.ncbi.nlm.nih.gov/articles/PMC5213401)).
- Links Kasten oder Uhrzeit, Mitte Text, rechts Aktion oder Ende. Die Texte stehen alle an derselben Kante. Überall gleich. Der laufende Termin trägt „jetzt“.
- Fenster von unten haben dieselbe Heftleiste.
- Dunkel: dunkler Karton, dunkles Blatt, damit es beim Wechsel vom Launcher Calm nicht aufblitzt.
- Früher verworfen: Streifen der Fluglotsen (das Vorbild war nicht zu erkennen), leere Balken als „freie Plätze“, gezeichneter Wochenstreifen.

## Geprüft

- `npm test`: Tageslogik, Hinweis-Reihenfolge, Abgleich, „Wann und wo?“ über Nextcloud-Format, alle Farbpaare (Haupttext ≥ 7:1).
- Durchgeklickt im Browser (Chromium, Handygröße): Erfassen, Eingang, Verschieben, Aussuchen, Tagesabschluss, Wochenplan, Aufräumen, jeweils mit Rückgängig, dazu Zurück-Taste und Darstellung.
- Schrift 200 %: kein seitliches Scrollen, Zeilen brechen um.
- Lighthouse (Handy-Simulation): vorher 98 / 100 / 100, nachher 99 / 100 / 100 (Leistung, Barrierefreiheit, Best Practices); LCP 2,0 → 1,8 s, CLS 0.

- Abgleich gegen SabreDAV 4.7, den CalDAV-Teil von Nextcloud, hinter dem echten Worker-Code: `tests/sync.test.js` und Klickwege im Browser. Mit `KLARHEIT_DAV=…` laufen die Tests gegen einen eigenen Testserver (siehe `tests/helpers/dav.js`).

**Nicht geprüft:** eine vollständige Nextcloud mit Tasks.org, Firefox, das Handy selbst, TalkBack.

## Bewusst nicht geändert

- **Erinnerungen** laufen weiter über Tasks.org/Nextcloud.
- **„Fällig“ ist nicht begrenzt:** echte Fristen sollen nicht verschwinden.
- **Listennamen und Kategorien in Nextcloud** bleiben (`Next Actions`, `Fokus` …), damit Tasks.org weiter passt.

## Was noch mit Menschen getestet werden muss

Eine Prüfung am Schreibtisch ersetzt das nicht. Vorschlag, klein und wiederholbar:

1. **3 Personen, die die App nicht kennen** (nicht helfen, nur zuschauen). Aufgaben: „Halte fest, dass du Brot kaufen willst“, „Mach daraus etwas für heute“, „Hak es ab“, „Verschieb eine überfällige Aufgabe auf Montag“, „Schau, was morgen ansteht“. Notieren: wohin der **erste Tipp** geht, Zeit, Fehler. Nach jeder Aufgabe SEQ (1–7), am Ende SUS.
2. **Mit einer Hand, im Stehen oder Gehen**, einmal draußen bei Sonne.
3. **TalkBack** an und eine Aufgabe erfassen und abhaken. **Schriftgröße 200 %** (Android-Einstellungen) und prüfen, ob Navigation und Snackbar noch passen.
4. **2 Wochen Tagebuch** zur eigenen Nutzung: Wo hat es gehakt? Habe ich erledigt, was mir wichtig war? Fühle ich mich nach dem Öffnen klarer oder gestresster?
5. **Nach 4 Wochen** Wohlbefinden prüfen, nicht Nutzungsdauer.

## Erste Runde (kurz)

Rückmeldung mit Rückgängig beim Erfassen, sichtbarer Haken vor dem Verschwinden, „Montag“ statt „+7 Tage“, Löschen ohne Dialog, freundlicher Wiedereinstieg nach Pausen, Text ≥ 7:1, Erfassen über App-Icon und „Teilen“. Alles davon gilt weiter.
