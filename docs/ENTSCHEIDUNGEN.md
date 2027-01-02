# Entscheidungen

Was entschieden wurde und warum. Es gilt immer nur, was hier steht, ältere Fassungen sind eingearbeitet. Regeln stehen in [AGENTS.md](../AGENTS.md), Geprüftes in [UX-PRUEFUNG.md](UX-PRUEFUNG.md).
„Nutzer“ heißt: ausdrücklich so gewünscht. Alles stammt aus Dezember 2026 und Januar 2027.

## Wie es dazu kam

Klarheit war zuerst zu voll und hatte zu viele Begriffe (Fokus, geplant für, Zieldatum, erst zeigen ab, Wochencheck). Dann wurde es zu stark gekürzt: „Woche planen“, „Aufräumen“ und „Wann und wo“ fielen weg und fehlten.
Das Ergebnis der Rückmeldung: **Gestört hatten getrennte Begriffe, langes Suchen und volle Seiten, nicht die Funktionen selbst.** Tasks.org ist Anregung, nicht Ziel.

Danach blieb „das Gefühl von fast nur Verwaltung“: Start, Fällig, „Mit Datum“, „Startet später“ und „Steht auch an“ musste man auseinanderhalten, und was heute nicht passte, musste man auf einen anderen Tag legen. Der Nutzer hat daraufhin aus drei Konzepten gewählt: **Jeder Tag fängt frisch an.**

Im Januar 2027 bat er um eine unabhängige Prüfung der ganzen Gestaltung, mit dem Ziel einer App, die man morgens gern öffnet. Aus drei bedienbaren Entwürfen wurde die empfohlene **„Woche“** umgesetzt: oben die Woche, darunter der Tag. Logik, Speicher und Abgleich blieben, wie sie waren.

Kurz darauf gab er ausdrücklich mehr Freiheit, auch gegenüber seinen eigenen früheren Entscheidungen: stark an Apples Erinnerungen und Kalender und an Things orientieren, die Einteilung der Seiten eingeschlossen. Daraus entstanden **drei Seiten** (Heute, Kalender, Liste) und **zwei Angaben zur Zeit** (Wann, Frist). Das Aussehen „Woche“, der Speicher und der Abgleich blieben.

## Aufgaben und Planen

| Entscheidung | Grund |
| :--- | :--- |
| Jeder Tag fängt frisch an: Offenes geht über Nacht in die Liste | Nutzer, aus drei Konzepten. Druck machten ihm Aufgaben, die dastehen und nicht gehen, eine lange Liste, Übriges und ständiges Entscheiden. Früher blieb alles Begonnene stehen, weil es einmal nach sieben Tagen unbemerkt verschwand. Jetzt ist der Platz immer derselbe (die Liste), und am nächsten Tag steht es einmal oben in den Vorschlägen. |
| „Heute nicht“ fragt nicht nach einem Tag | Der Nutzer hat es offengelassen: jeden Morgen wiederkommen nervt, sofort planen heißt sofort entscheiden. Deshalb genau ein neuer Vorschlag am nächsten Tag, dann Ruhe. Gemerkt wird es nur auf dem Gerät (`notOn`), in Nextcloud ändert sich nichts. |
| Fünf Vorschläge, drei als Richtwert, nichts vorausgewählt | Fünf ist Wunsch des Nutzers. Drei ist eine Faustregel, keine gemessene Zahl. Deshalb hört das Aussuchen nach dem dritten von selbst auf, aber niemand wird mehr aufgehalten. Vorher fragte bei der vierten ein Fenster, welche dafür in die Liste soll: eine Frage, die man nicht gestellt haben wollte. Was keine Frist hat, kommt reihum dran, damit nichts vergessen in der Liste liegt (Test). |
| Aussuchen, wann es passt: abends, sonst morgens | Nutzer. Gefragt wird einmal am Tag, ab 18 Uhr nicht mehr. „Nichts aussuchen“ ist eine gleichwertige Antwort. |
| Ohne Aussuchen steht nur da, was genau heute dran ist: Frist, fester Tag, Wiederholung | Nutzer. Eine Wiederholung kommt an jedem ihrer Tage, auch wenn das letzte Mal offen blieb. |
| Zwei Angaben zur Zeit: „Wann“ und „Frist“ | So trennt es auch Things ([When und Deadline](https://culturedcode.com/things/support/articles/4001304/)). Vorher gab es vier Stellen für dieselbe Frage: den Schalter „Für heute ausgesucht“, „Machen am“, „Fertig bis“ und „Liegt in: Irgendwann“. Der Schalter konnte an sein, während darunter ein anderer Tag stand. Jetzt hat „Wann“ immer genau eine Antwort: Heute, ein Tag, Irgendwann oder keiner. „Fertig bis“ und „Machen am“ hatte der Nutzer selbst gewählt, weil sie mit dem Datum einen Satz ergeben. Den Satz braucht es nicht mehr, und „Frist“ stand ohnehin schon an jeder anderen Stelle. Zurück ginge es jederzeit, gespeichert wird wie vorher (DTSTART, DUE, Schlagwort), Tasks.org merkt nichts. |
| Ein Datum wählt man in Klarheits eigenem Kalender, darunter Heute, Morgen, Montag, Anderes Datum, dann Irgendwann und Kein Tag | Dort sieht man gleich, was an den Tagen schon liegt. Der Kalender des Handys zeigt das nicht, er kommt nur mit „Anderes Datum“. „Verschieben“ überschrieb früher die echte Frist, darum ändert „Wann“ nie die „Frist“. |
| Eine Liste statt Eingang und fünf Reiter | Nutzer. Einsortieren war Arbeit ohne Nutzen. In Nextcloud bleiben alle Listen, wie sie sind; Neues geht dort nach `Next Actions` statt in die `Inbox`. |
| In der Liste steht alles offen, Projekte mit ihren Aufgaben zusammen | Nutzer, aus drei Entwürfen. Vorher gab es bis zu sieben Stellen zum Aufklappen, alle orange: Das Seltene fiel mehr auf als die Aufgaben, und „6 weitere“ versteckte welche. Bei Aufgaben mit der Frist vom Projekt stand dreimal dasselbe Datum und nie, wozu sie gehören. Nachteil: Die Liste ist länger. |
| Seltenes am Ende der Liste zeigt eine Vorschau und öffnet sich als Fenster | Man sieht ohne Tippen, ob es sich lohnt, hineinzuschauen, und beim Schließen ist man wieder genau dort, wo man war. |
| Drei Seiten: Heute, Kalender, Liste | Der Nutzer wünschte sich eine zeitliche Übersicht und hat die Einteilung freigegeben. Jede Seite beantwortet jetzt eine Frage: Was zählt heute? Was kommt wann? Was ist offen und hat noch keinen Tag? Vorher lag der Kalender hinter einer Geste im Kopf von „Heute“, und was einen Tag hatte, stand versteckt unter „Geplant“ am Ende der Liste. Versteckte Navigation wird seltener gefunden und benutzt ([NN/g](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/), 179 Personen, Webseiten statt Apps, nur Auszüge gelesen), und Apple nennt für die Leiste unten [drei bis fünf Ziele](https://developer.apple.com/design/human-interface-guidelines/tab-bars) (nur Auszug gelesen). Ein dritter Reiter war früher verworfen, weil es dann zwei Stellen für dasselbe gäbe. Das gilt nicht mehr: „Danach“ nennt nur das Nächste, „Geplant“ fiel dafür weg. Nachteil: eine Seite mehr. |
| Die Woche bleibt auf „Heute“ oben | Nutzer, aus drei Entwürfen. Ein Blick zeigt, wie voll die Woche ist, ohne die Seite zu wechseln. Nach unten ziehen öffnet den Kalender. |
| Der Kalender zeigt oben vier Wochen und darunter Tag für Tag, was ansteht | Vier Wochen allein zeigen nur Zeichen, eine Liste allein zeigt keine Lücken. Gleiches gilt für Fristen, Termine und Aufgaben zusammen, denn erst zusammen sieht man, ob ein Tag voll ist. „Woche planen“ steht hier, weil man es beim Blick auf die Woche braucht. |
| Unter dem Tag steht „Danach“ | Der Nutzer will wissen, ob alles passt. Das beantworten morgen und die nächsten Fristen in Worten, ohne die Seite zu wechseln. |
| Im Kalender zwei Zeichen statt drei: Fahne für die Frist, Punkt für alles andere | Volles und leeres Kästchen musste man nachschlagen. Ob etwas ein Termin oder ein fester Tag ist, sieht man nach einem Tipp, wichtig ist vorab nur die Frist. Die Form unterscheidet sie, nicht nur die Farbe ([WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)). Things nimmt für Fristen auch eine Fahne. In Zeilen steht immer das Wort dabei: Zeichen und Wort zusammen fanden Leute am einfachsten, nur Zeichen anfangs am schwersten ([Wiedenbeck 1999](https://scilit.com/publications/69a8ee4f1d6cf726a650945daf8a929a), Knöpfe, kein Kalender). |
| „Heute steht nichts an“ nur, wenn es stimmt | Dasselbe beim Abhaken: „Erledigt, was heute zählt“ stand da, während darunter noch eine Frist von heute offen war. Dann heißt es jetzt „Ausgesuchtes erledigt“. |
| Was schon einen Tag hat, sagt es in der Liste und beim Aussuchen | Nutzer: Beim Aussuchen schienen Aufgaben zu fehlen. Sie standen nicht da, weil sie von selbst kommen, aber das stand nirgends. Die ersten fünf Vorschläge bleiben dieselben. |
| Beim Aussuchen gilt jeder Tipp sofort | Nutzer. Vorher wählte man in einem Fenster und bestätigte am Ende. Jetzt steht die Aufgabe gleich oben auf dem Blatt, der Haken daneben nimmt sie zurück, auch aus „Irgendwann“ genau dorthin. |
| „Etwas aussuchen“ steht immer da und heißt immer gleich | Der Knopf war einmal weg, sobald drei ausgesucht waren, danach hieß er je nach Zustand anders. |
| Aussuchen ändert den festen Tag nie | Früher rückte ein späterer fester Tag auf den ausgesuchten. Nach „Morgen“ und „Morgen nicht“ war er weg, und was offen blieb, kam an seinem Tag nicht mehr. Beim Anlegen bleiben beide Angaben in jeder Tipp-Reihenfolge erhalten. Die Vorschau berücksichtigt spätere feste Tage und Fristen auch bei Ausgesuchtem, sonst kann dort trotz Eintrag im Tagesfenster „frei“ stehen. Nachteil: Tasks.org kann eine Aufgabe, deren Start erst kommt, dort so lange ausblenden. |
| „Irgendwann“ nie von selbst auf „Heute“ | Nutzer: Someday/Maybe, da schaut man nur manchmal hinein. Kommt dort eine Frist näher, fragt „Aufräumen“. |
| Aufgaben eines Projekts zeigen dessen Datum, ohne es zu speichern | Nutzer: ist meistens so gemeint. In Tasks.org entstehen so keine erfundenen Fristen. |
| Ein Projekt hat nur eine Frist | Ausgesucht belegte es einen der drei Plätze, ein Start konnte seine Frist verstecken. |
| Woche planen in zwei Schritten: aussuchen, dann Tage | Die Tage sind ein Vorschlag, dabei höchstens drei Aufgaben am Tag, die Frist bleibt. Bei gleicher Frist hat der spätere Tag Vorrang, damit bewegliche Aufgaben keine knappen Plätze belegen. Auch eine überschrittene Projektfrist steht beim Tagesvorschlag. Der Schritt für „Wann und wo“ fiel weg: Solche Pläne helfen bei einem Vorhaben, bei vielen gleichzeitig meist nicht (Dalton und Spiller, unten). In der Aufgabe gibt es das Feld weiter. |
| Aufräumen zeigt nur, was eine Entscheidung braucht | Ruhezeit nach „Behalten“: Liste und Projekte 14 Tage, Warten 7, Irgendwann 30 (`RESTING`). |
| „Ort“ freiwillig, ein eigenes Feld | Nutzer: „Wann und wo“ hat gefehlt, als es einmal weg war. Neben „Wann“ hieße aber zweimal etwas „Wann“. Hinein darf weiter jeder Text. In Nextcloud steht es unverändert als Zeile „Wann und wo“ in der Beschreibung und kommt von dort zurück. |
| Tag abschließen ab 18 Uhr, nach dem letzten Termin, spätestens 21 Uhr | Nutzer mag es sehr. Ein Knopf, der den ganzen Tag dasteht, wurde ausprobiert und wieder entfernt. |
| Nach dem Abschließen heißt der Knopf überall „Morgen“ statt „Heute“ | Nutzer hat es gemerkt: Die erste Seite zeigte schon morgen, in der Liste suchte man aber noch für heute aus, und die Aufgabe war nicht mehr zu sehen. Jetzt gilt immer der Tag, den die erste Seite zeigt. Was heute offen blieb, liegt dann schon in der Liste. „Zurück zu heute“ stellt beides zurück. |
| Die Liste „Später“ heißt „Irgendwann“ | „Später“ las sich neben „Morgen“ und „Datum“ wie ein Tag. In Nextcloud bleibt der Name der Liste. |
| Begriffe bleiben deutsch | Der Nutzer hat gefragt, ob Englisch besser wäre. „Inbox“, „Next“ und „Someday“ muss man erst lernen, „Liste“ und „Irgendwann“ nicht. |
| Suche über alles, auch Erledigtes | Etwas wiederzufinden hieß vorher, jede Liste zu öffnen. |
| „Warten“ ist ein Schalter, „Irgendwann“ eine Antwort auf „Wann“, ein Projekt entsteht unten mit „In ein Projekt umwandeln“ | „Liegt in“ fragte nach dem Namen einer Liste, also nach der Ablage. Die drei Fälle bedeuten Verschiedenes und stehen jetzt dort, wo man sie sucht. |
| Ein Tag im Titel wird angeboten, nie von selbst übernommen | Spart das Tippen durch zwei Seiten. Von selbst wäre es falsch: „Geschenk für Sonntag“ hat keinen Tag. Unklares bleibt liegen (Test), und nichts ändert sich still. |
| Langer Druck öffnet „Wann“ und „Löschen“ | Umplanen in der Liste kostete drei Tipps und einen Seitenwechsel. Man sieht ihm nicht an, dass es ihn gibt, darum steht alles auch in der Aufgabe. Wischen auf Zeilen bleibt verworfen: Quer wischen blättert schon die Tage. |
| Ohne Treffer bietet die Suche „Als neue Aufgabe“ an | Wer nach etwas sucht, das es nicht gibt, will es meist aufschreiben. |
| Termine werden vier Wochen weit geladen | So weit reicht der Kalender. Vorher 13 Tage. Liegt ein neuer Termin später, sagt es die Rückmeldung. |

## Oberfläche

| Entscheidung | Grund |
| :--- | :--- |
| Ein Abschnitt sieht überall gleich aus: Überschrift, höchstens eine Aktion rechts, davor Abstand statt einer Linie | Unübersichtlich war es, weil Abschnitte und Zeilen gleich aussahen und dieselbe Aktion mal hier, mal dort stand (SEEV). |
| Ein Tipp öffnet die Aufgabe als Seite | Vorher klappte die Zeile auf, zeigte Angaben und drei Aktionen, und für alles andere gab es noch „Bearbeiten“: zwei Stellen für dasselbe. Jetzt ist es eine, und sie sieht beim Anlegen genauso aus. „Heute nicht“ kostet weiter zwei Tipps, ob in der Aufgabe oder mit langem Druck. |
| Unter dem Titel stehen höchstens zwei Angaben, in Worten | Nutzer: „deutlich übersichtlicher“. Die Frist zuerst, dann der Tag, dann wo oder welches Projekt. |
| Fristen sehen überall gleich aus, auch die vom Projekt | Nutzer: „Warum ist das eine Datum so hell?“ Die eigene war fett, die vom Projekt grau, dadurch wirkte der 12. wichtiger als der 7. Woher sie kommt, steht in der Aufgabe („vom Projekt“). Steht sie schon beim Projekt darüber, fehlt sie an der Aufgabe. |
| Das Jahr steht nur, wenn nicht der nächste solche Tag gemeint ist | Im Dezember stand bei fast jeder Frist „27“, bei anderen nicht. |
| Das Projektfenster zeigt seine Aufgaben als eine Reihe | Vorher bis zu sechs Überschriften für wenige Aufgaben, und „Ohne Frist“ widersprach der Liste. Unter dem Titel steht dasselbe wie beim Suchen. |
| Die Aufgabe sagt, warum sie dasteht | Nutzer: Es stört, wenn etwas plötzlich auftaucht oder verschwindet. Der Satz wird aus denselben Regeln berechnet und in Tests mit 20.000 zufälligen Aufgaben nachgerechnet. |
| Unten auf jeder Seite steht, wann abgeglichen wurde | Nutzer: war unsicher, ob es in Nextcloud ankommt. Oben war der beste Platz für die Zeile, die man am seltensten braucht. Eine Störung steht weiter oben auf dem Blatt. |
| Termine kurz, eine Zeile je Termin | Nutzer hat aus drei Vorschlägen gewählt. |
| Termine und Aufgaben eines normalen Tages passen auf einen Bildschirm, „Danach“ darf darunter liegen | Nutzer: scrollen wegen ein paar Punkten ist unbefriedigend. Was heute zählt, sieht man ohne. Der Rest ist zum Nachsehen da. |
| Zeichen neben dem Wort, nicht statt des Wortes | Nutzer: Die Symbole im Entwurf gefallen ihm sehr. Ein Stern allein heißt anderswo Favorit, was er hier tat, erfuhr man nur durch Ausprobieren. Darum steht fast überall das Wort daneben. |
| Alle Angaben offen als Zeilen, nichts hinter „Weitere Details“ | Gelernt wird nur einmal, beim Anlegen und Bearbeiten gleich. |
| Seiten schließt der Pfeil zurück, gespeichert ist da schon alles | „Fertig“ klang nach erledigt. |
| Rückgängig bleibt 7 Sekunden | In allen eigenen Apps gleich. |
| Das Plus steht rechts, neben den drei Seiten | Die Mitte ging mit drei Seiten nicht mehr auf. Rechts liegt es beim Daumen und ist weiter keine Seite, sondern die eine Hauptaktion. |
| Fenster von unten folgen dem Finger nach unten | Erwartet man von solchen Fenstern. Der Knopf zum Schließen bleibt. |
| Jede Seite merkt sich ihre Stelle | Wer kurz nachsieht und zurückkommt, sucht sonst von vorn. |
| Die Tastatur gilt nur als offen, wenn ein Textfeld aktiv ist | Eine falsche Messung der Bildhöhe blendete die Navigation bis zum nächsten Start aus. |
| Aussehen „Woche“: grauer Kopf, weißes Blatt, Schwarz, Orange nur für Fristen | Nutzer, aus drei bedienbaren Entwürfen: „richtig clean“. Die „Sehtafel“ davor hatte Orange für alles zum Antippen und für die Linie. Damit war die auffälligste Farbe überall, und Fristen hatten keine eigene. Davor gab es ein Kalenderblatt (nicht aufgeräumt genug) und Creme mit Terrakotta (sah nach KI aus). |
| Ein Blatt mit Zeilen statt Kästen, graue Gruppen nur für Angaben einer Aufgabe | Was auf einer gemeinsamen Fläche liegt, wird als Gruppe gesehen ([Palmer 1992](https://pubmed.ncbi.nlm.nih.gov/1516361/), nur die Zusammenfassung gelesen). Auf „Heute“ gehört alles zu diesem Tag, also gibt es eine Fläche. Überschriften und Abstand ordnen den Rest. |
| Ist alles Ausgesuchte erledigt, wird der Satz dazu scharf („Erledigt, was heute zählt“, mit offener Frist „Ausgesuchtes erledigt“) | Der beste Moment des Tages stand vorher einfach da. Es ist dieselbe Bewegung wie beim Tagesabschluss und passt zum Namen. Belohnt wird, dass man fertig ist, nicht jeder Haken. Sofortige Belohnungen halten eher bei einem Vorhaben als ferne ([Woolley und Fishbach](https://www.chicagobooth.edu/media-relations-and-communications/press-releases/implement-immediate-rewards-as-you-pursue-that-long-term-goal), fünf Untersuchungen, keine zu Apps). |
| Was der Finger trifft, antwortet sofort | Gemessen mit einem Tipp von 60 ms: Vorher war in Firefox nichts zu sehen, in Chromium nur beim Plus. Am besten wirkt eine Antwort nach 30 bis 85 ms ([Kaaresoja 2016](https://theses.gla.ac.uk/7075/)). |
| Kein Ton beim Abhaken | Abgehakt wird auch in der Vorlesung, und Töne aus dem Browser achten nicht auf „lautlos“. |

## Verlässlichkeit: Fehler, die nicht wiederkommen dürfen

Jeder davon ist passiert oder im Code gefunden worden. Dafür gibt es Tests in `tests/`.

- **Abgleich:** Eine Änderung aus Tasks.org ging verloren, wenn dieselbe Aufgabe hier geändert wurde. Schnell Einsortiertes lag doppelt in Nextcloud. Eine abgelehnte Änderung hielt alles an. Das erste Verbinden löschte, was es nur auf dem Handy gab.
  Eine geladene Sicherung wurde sofort überschrieben. Der eigene abgebrochene Versuch galt als neuer und schlug eine neuere Änderung.
- **Termine:** Mehrtägige schrumpften beim Bearbeiten auf einen Tag. Rückgängig wirkte nur in Nextcloud. Anlegen ging in ausgeblendete Kalender.
- **Serien:** „2. Montag“, der 31., „noch 3-mal“ und einmaliges Verschieben wurden falsch gerechnet. Uhrzeiten aus Tasks.org gingen verloren.
- **Tippen:** Eine neue Version lud die Seite mitten im Satz neu. Entwürfe waren weg, wenn Android die App beendete. Getipptes ohne „+“ verschwand bei „Fertig“. Eine Änderung aus Nextcloud wurde vom nächsten Buchstaben überschrieben.
- **Speicher:** Zwei offene Fenster überschrieben sich. Unlesbare Daten wurden durch Beispiele ersetzt. „Beispieldaten laden“ löschte den Nextcloud-Zugang.
- **Tageswechsel:** Nach einer Nacht im Hintergrund stand noch gestern oben. Eine offene Serie fehlte nach „Tag abschließen“ im Kalender.
- **Nur in Firefox:** Auf gesperrten Knöpfen kommt dort keine Berührung an. Am Samstag ließ sich die Woche oben darum kaum wischen, weil fast alle Tage vorbei sind.
- **Zurück-Geste:** Der Browser setzte beim Schließen seine eigene Scrollstelle. Die App stellt sie jetzt selbst (`useBackButton.js`).

## Sicherung aller Apps

| Entscheidung | Grund |
| :--- | :--- |
| Jede App bettet `sichern.html` ein | Das Passwort bleibt in Klarheit, die Regeln stehen an einem Ort, keine andere App spricht mit einem Server. Klarheit muss nicht offen sein. |
| Nur in eine Richtung, laden nur von Hand | Nutzer: Ein alter Stand darf nie einen neuen auf dem Handy ersetzen, auch nicht nach langer Zeit offline. |
| Jede Sicherung ist eine neue Datei, zurückgelesen und verglichen | Eine Sicherung, die man nicht lesen kann, ist keine. |
| Aufheben: je Tag 14 Tage, je Monat 12 Monate, jeweils die neueste und die größte | Auch ein versehentlich geleerter Stand verdrängt so den guten nicht. |
| Der Ordner `App-Sicherungen` wird einmal von Hand angelegt | Der Worker lässt keine neuen Ordner zu, und ihn zu ändern hieße neu einfügen. |
| Archivierte Apps (Recall, BJJ, Beckenrand, Siebenschläfer) fallen aus Liste und Lauf, ihre Formate bleiben im Code | Nutzer benutzt sie nicht mehr. Wer eine doch öffnet, verliert nichts, und zurückholen ist ein Wort. |
| Calm Launcher ist nicht dabei | Er hat absichtlich kein Internet. |

## Verworfen, nicht wieder vorschlagen

- **Zeitfenster, Modus und Filter** („Deep“, „Leicht“, „Unterwegs“): ein Feld mehr, kein Nutzen im Alltag.
- **Ausweichplan** („Falls etwas dazwischenkommt“): zu viel auf einmal, gehört bei Bedarf in die Beschreibung.
- **„N-mal verschoben“ und „Kleiner machen“:** wirkt wie ein Vorwurf.
- **Geratene Projektschritte** über Stichwörter: rieten falsch, und das merkt man nicht.
- **Wochencheck und Hinweis auf die Wochenplanung:** überladen und drängend.
- **Gezeichneter Wochenstreifen mit Uhrzeiten:** Sie waren nicht zu lesen. Die Woche oben zeigt nur Fahne und Punkt.
- **Stern, Zahlen an den Listen, leere Balken als freie Plätze.**
- **Alles Offene bleibt auf „Heute“ stehen, bis es verschoben ist,** und die Gruppen „Mit Datum“, „Startet später“, „Steht auch an“: Das war die Verwaltung, die gestört hat.
- **„Dann mach es morgen“** als Antwort auf „heute nicht“: verschiebt den Druck nur um einen Tag.
- **Die „Sehtafel“** mit oranger Linie, großer Schrift für Ausgesuchtes, zwei Kästen und drei Kästchen-Zeichen: abgelöst durch „Woche“.
- **Die beiden anderen Entwürfe vom Januar 2027** (bedienbar vorgestellt, nicht gewählt): graue Karten für jede Gruppe, und eine offene Liste, in der die Aufgabe an Ort und Stelle aufgeht.
- **Andere Formen der Liste:** alles einfach nach Datum (man sieht nicht, was zusammengehört), Projekte als eine Zeile (Aufgaben erst nach einem Tipp), Fristen und feste Tage gemischt nach Tagen (eng, und die beiden waren schwer zu unterscheiden), fünf je Gruppe und der Rest unter „weitere“.
- **Nach Bereichen ordnen** (Uni, Haushalt) und **eine feste Tagesliste, die abends zugeht**, als Grundlage: beide vorgestellt, nicht gewählt. Bereiche wären wieder Einsortieren.
- **Andere Einteilungen der Seiten** (Januar 2027): eine Startseite mit Kacheln wie in Apples Erinnerungen (ein Tipp mehr vor allem, wirkt wie Verwaltung), alles auf einer langen Seite (die Ruhe von „Heute“ wäre weg), eine eigene Seite für Projekte (getrennt von ihren Aufgaben in der Liste), „Heute“ ohne Woche.
- **Aus Apples Apps nicht übernommen:** Wischen auf Zeilen, Prioritäten und Schlagwörter, eine schwebende durchscheinende Leiste, Vibration (geht in Firefox nicht), Mitteilungen (macht Tasks.org).
- **Sammelaktion „Älteres verschieben“ nach einer Pause:** nicht mehr nötig, es staut sich nichts an.
- **Streifen der Fluglotsen** als Aussehen: Das Vorbild war nicht zu erkennen.
- **Abreißkalender** als Aussehen (grüner Karton, Blatt, große Tageszahl, rote Sonntage): zu viel Rahmen um wenig Inhalt.
- **Andere Systeme statt des jetzigen** (Dezember 2026 verglichen, für keins gibt es einen echten Vergleichstest):
  - Eisenhower-Matrix: jede Aufgabe zweimal bewerten. Den Kern, Wichtiges vor Eiligem, macht das Aussuchen.
  - Kanban-Tafel: braucht Breite und ständiges Umschieben. Den Kern, wenig gleichzeitig, macht der Richtwert von drei.
  - Zeitblöcke: Jede Störung wirft den Plan um. Termine und Aufgaben stehen schon zusammen, ein Feld für den Ort gibt es bei Bedarf.
  - Bullet Journal: lebt vom Schreiben mit der Hand.
  - GTD vollständig: Kontexte und Durchsicht aller Listen sind Pflege ohne Beleg.
- **APK statt PWA:** Der Worker lässt nur die Web-Adresse zu, die App würde leer starten, und Updates kämen nicht mehr von selbst.
- **Strengere CSP nachrüsten:** vom Nutzer als zu viel Aufwand abgelehnt.
- **Eigene Notizen und Erinnerungen:** machen Obsidian und Tasks.org.

## Studien und wofür sie stehen

Gelesen wurden meist nur Zusammenfassungen und Auszüge.

- **Abends für morgen planen** nimmt störende Gedanken an Unerledigtes ([Masicampo & Baumeister 2011](https://pubmed.ncbi.nlm.nih.gov/21688924/), eine Wiederholung der Studie wurde nicht gefunden) und hilft beim Abschalten ([Smit 2015](https://bps.org.uk/research-digest/heres-simple-way-improve-your-worklife-boundaries), 103 Beschäftigte). Aufschreiben, was ansteht, verkürzte in einer kleinen Laborstudie das Einschlafen ([Scullin 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411)). Steht für „Tag abschließen“.
- **Unerledigtes nimmt man mit in den Feierabend:** In einer Tagebuchstudie hing es mit Grübeln und schlechterem Schlaf zusammen ([Syrek u. a. 2017](https://pubmed.ncbi.nlm.nih.gov/27101340/), 59 Beschäftigte), eine [Zusammenfassung von 2026](https://research.rug.nl/en/publications/unfinished-work-tasks-and-work-related-thoughts-during-off-job-ti/) findet den Zusammenhang wieder. Steht dafür, dass „Heute“ jeden Morgen leer beginnt.
- **Ziele mit Spielraum** halten Menschen nach einem Aussetzer eher durch, 55 statt 37 % ([Sharif & Shu](https://anderson-review.ucla.edu/emergency-reserves/); eine kleine Wiederholung mit Studierenden fand nichts). Steht für „Heute nicht“ ohne Folgen.
- **So machen es andere:** Microsoft To Do leert „Mein Tag“ jede Nacht und [schlägt Übriges wieder vor](https://support.microsoft.com/en-us/ToDo/my-day-and-suggestions). [Things](https://culturedcode.com/things/support/articles/4001304/) und [Todoist](https://www.todoist.com/help/articles/introduction-to-deadlines-in-todoist-uMqbSLM6U?lang=en) trennen den Tag, an dem man etwas tut, von der Frist. Eine Studie, die solche Systeme direkt vergleicht, gibt es nicht.
- **Zu Wochenbeginn planen** verringerte in einem Feldexperiment Unerledigtes und Grübeln ([Uhlig u. a. 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10952538/), 208 Beschäftigte). Für das bloße Durchsehen aller Listen gibt es so einen Beleg nicht. Steht für „Woche planen“.
- **Ein breiterer Blick auf kommende Tage** macht Pläne besser: Mit Papierkalender wurden 53 % der Pläne rechtzeitig umgesetzt, am Handy 33 % ([Huang, Yang & Morwitz 2023](https://business.columbia.edu/press-release/cbs-press-releases/defying-digital-age-using-paper-calendar-could-make-you-more)). Den Tag zu planen hilft wenig, wenn viel dazwischenkommt; Störungen gleich einzuplanen hilft trotzdem ([Parke u. a. 2018](https://pubmed.ncbi.nlm.nih.gov/29154579), kein Experiment). Steht für die Woche oben, mit Terminen und Aufgaben zusammen.
- **Wenn-dann-Pläne wirken** ([642 Tests, d = 0,27 bis 0,66](https://informahealthcare.com/doi/full/10.1080/10463283.2024.2334563?src=exp-la)), bei vielen Zielen gleichzeitig meist nicht ([Dalton & Spiller 2012](https://ideas.repec.org/a/oup/jconrs/doi10.1086-664500.html)). Steht dafür, dass „Ort“ freiwillig ist und die Wochenplanung nicht danach fragt.
- **Wiederholtes Verschieben** spricht eher für bestehende Absicht als für Aufgeben ([24.265 Aufgaben, Vorabdruck](https://arxiv.org/pdf/2609.15904)). Steht dafür, nichts daraus zu machen.
- **Vertraut und wenig Unruhe** gefällt in Sekundenbruchteilen am besten ([Tuch u. a. 2012](https://research.google/pubs/pub38315/)). Steht für ein Blatt, eine Schrift und den gewohnten Aufbau eines Kalenders.
- **Größeres wird zuerst angesehen** ([Überblick 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3856423), meist Werbung und Bilder). Steht für den großen Tag oben und dafür, dass Ausgesuchtes fett ist. Für Aufgabenlisten selbst ist es nicht gemessen.
- **Eiliges verdrängt Wichtiges**, auch wenn es weniger bringt ([Zhu u. a. 2018](https://hub.jhu.edu/2018/05/31/meeting-deadlines-time-management-behaviors)). Steht dafür, dass Ausgesuchtes fett ist, auch neben einer Frist.
- **Eine kurze Begründung schafft Vertrauen**, zu viel Erklärung nimmt es wieder ([Kizilcec 2016](https://www.cs.mcgill.ca/~jeromew/data/COMP766/CHI2016/p2390-kizilcec.pdf), 103 Personen, Benotung im Onlinekurs). Steht für einen Satz statt einer Erklärseite.
- **Aufgaben verwalten Menschen sehr verschieden**, ein Werkzeug passt nicht allen ([Haraty u. a. 2012](https://www.cs.ubc.ca/~joanna/papers/GI2012_Haraty.pdf)). Steht dafür, die eigenen Gewohnheiten höher zu gewichten als ein Lehrbuch.
- **Humanistische Schriften** sind auf einen Blick etwas besser lesbar ([kleiner Effekt](https://pmc.ncbi.nlm.nih.gov/articles/PMC5213401)). Galt für Commissioner. Instrument Sans ist klarer gezeichnet, gewählt nach Aussehen, nicht nach Messung.
- **Auswahl:** Zu viel davon schadet nicht immer ([Scheibehenne 2010](https://abcwest.cogs.indiana.edu/pmwiki/pdf/scheibehenne.options.2010.pdf)). Weniger Listen und Filter hier vor allem wegen des Platzes.
- **GTD als Ganzes ist nicht belegt**, auch kein anderes System (gesucht nach Vergleichen mit Eisenhower, Kanban, Zeitblöcken, Bullet Journal). Zu GTD gefunden wurde nur eine [theoretische Arbeit](https://web-archive.southampton.ac.uk/cogprints.org/6289/). Belegt sind Teile: aufschreiben, konkret planen. Planen hängt stärker mit Wohlbefinden als mit Leistung zusammen ([158 Studien](https://pmc.ncbi.nlm.nih.gov/articles/PMC7799745)).
