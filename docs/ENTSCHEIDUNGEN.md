# Entscheidungen

Was entschieden wurde und warum. Es gilt immer nur, was hier steht, ältere Fassungen sind eingearbeitet. Regeln stehen in [AGENTS.md](../AGENTS.md), Geprüftes in [UX-PRUEFUNG.md](UX-PRUEFUNG.md).
„Nutzer“ heißt: ausdrücklich so gewünscht. Alles stammt aus Dezember 2026.

## Wie es dazu kam

Klarheit war zuerst zu voll und hatte zu viele Begriffe (Fokus, geplant für, Zieldatum, erst zeigen ab, Wochencheck). Dann wurde es zu stark gekürzt: „Woche planen“, „Aufräumen“ und „Wann und wo“ fielen weg und fehlten.
Das Ergebnis der Rückmeldung: **Gestört hatten getrennte Begriffe, langes Suchen und volle Seiten, nicht die Funktionen selbst.** Tasks.org ist Anregung, nicht Ziel.

Danach blieb „das Gefühl von fast nur Verwaltung“: Start, Fällig, „Mit Datum“, „Startet später“ und „Steht auch an“ musste man auseinanderhalten, und was heute nicht passte, musste man auf einen anderen Tag legen. Der Nutzer hat daraufhin aus drei Konzepten gewählt: **Jeder Tag fängt frisch an.**

## Aufgaben und Planen

| Entscheidung | Grund |
| :--- | :--- |
| Jeder Tag fängt frisch an: Offenes geht über Nacht in die Liste | Nutzer, aus drei Konzepten. Druck machten ihm Aufgaben, die dastehen und nicht gehen, eine lange Liste, Übriges und ständiges Entscheiden. Früher blieb alles Begonnene stehen, weil es einmal nach sieben Tagen unbemerkt verschwand. Jetzt ist der Platz immer derselbe (die Liste), und am nächsten Tag steht es einmal oben in den Vorschlägen. |
| „Heute nicht“ fragt nicht nach einem Tag | Der Nutzer hat es offengelassen: jeden Morgen wiederkommen nervt, sofort planen heißt sofort entscheiden. Deshalb genau ein neuer Vorschlag am nächsten Tag, dann Ruhe. Gemerkt wird es nur auf dem Gerät (`notOn`), in Nextcloud ändert sich nichts. |
| Fünf Vorschläge, höchstens drei, nichts vorausgewählt | Nutzer. Drei ist eine Faustregel, keine gemessene Zahl. Was keine Frist hat, kommt reihum dran, damit nichts vergessen in der Liste liegt (Test). |
| Aussuchen, wann es passt: abends, sonst morgens | Nutzer. Gefragt wird einmal am Tag, ab 18 Uhr nicht mehr. „Nichts aussuchen“ ist eine gleichwertige Antwort. |
| Ohne Aussuchen steht nur da, was genau heute dran ist: Frist, fester Tag, Wiederholung | Nutzer. Eine Wiederholung kommt an jedem ihrer Tage, auch wenn das letzte Mal offen blieb. |
| Nur zwei Angaben zur Zeit: Frist und fester Tag | Nutzer: Bei Start und Fällig war unklar, welche Frist gilt, und ob ein Startdatum überhaupt sinnvoll ist. In Nextcloud bleiben es DTSTART und DUE, Tasks.org merkt nichts. |
| „Anderer Tag“ ändert nur den festen Tag und öffnet gleich den Kalender des Handys | „Verschieben“ überschrieb früher die echte Frist. Der Nutzer plante damals fast nie Tage voraus (inzwischen nutzt er feste Tage öfter), darum gibt es keine Knöpfe „Morgen“ und „Montag“ mehr. |
| Eine Liste statt Eingang und fünf Reiter | Nutzer. Einsortieren war Arbeit ohne Nutzen. In Nextcloud bleiben alle Listen, wie sie sind; Neues geht dort nach `Next Actions` statt in die `Inbox`. |
| In der Liste steht alles offen, Projekte mit ihren Aufgaben zusammen | Nutzer, aus drei Entwürfen. Vorher gab es bis zu sieben Stellen zum Aufklappen, alle orange: Das Seltene fiel mehr auf als die Aufgaben, und „6 weitere“ versteckte welche. Bei Aufgaben mit der Frist vom Projekt stand dreimal dasselbe Datum und nie, wozu sie gehören. Nachteil: Die Liste ist länger. |
| Seltenes am Ende der Liste zeigt eine Vorschau und öffnet sich als Fenster | Man sieht ohne Tippen, ob es sich lohnt, hineinzuschauen, und beim Schließen ist man wieder genau dort, wo man war. Sieht aus wie die Zeilen unter dem Kalender, weil es dasselbe tut. |
| Ein Kalender über vier Wochen auf „Heute“ | Nutzer, aus zwei Entwürfen (Januar 2027). Die Liste wurde nur zur Sicherheit geöffnet: Ein freier Tag sah genauso aus wie einer, an dem eine Frist weggelegt oder verstrichen war, und ein Projekt ohne Aufgaben stand auch kurz vor seiner Frist nicht auf „Heute“. Zuerst gab es dafür „Weitere Fristen“ unter „Nächste Tage“, aber mit „Außerdem“ waren das fünf Gruppen, und der Unterschied war nicht zu verstehen. Jetzt sind es drei: Termine, Heute, Kalender. Anders als der frühere Wochenstreifen zeigt er keine Uhrzeiten. |
| Die vier Wochen klappen erst auf Wunsch auf | Nutzer, nach den ersten echten Bildern: zu viel auf einmal, es geht nur darum, ob alles passt. Offen bleiben deshalb die Fristen in Worten, denn die beantworten das. Nachteil: Termine und Aufgaben von morgen sieht man tagsüber erst nach einem Tipp, am Abend zeigt sie „Tag abschließen“. Nicht gewählt: ein dritter Reiter unten. Die Fristen müssten trotzdem auf „Heute“ stehen, dann gäbe es zwei Stellen für dasselbe. |
| Frist, fester Tag und Termin unterscheiden sich durch die Form, ohne neue Farben | Orange heißt „antippen“, Rot „löschen“, drei weitere Farben müsste man erst lernen. Nur mit Farbe zu unterscheiden reicht ohnehin nicht ([WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)). Things trennt ähnlich: Die Frist trägt eine Fahne, der Tag nicht. Todoist färbt nach Nähe, Überfälliges rot; das passt nicht zu „nie Rot für Versäumtes“. Zeichen und Wort zusammen fanden Leute am einfachsten, nur Zeichen anfangs am schwersten ([Wiedenbeck 1999](https://scilit.com/publications/69a8ee4f1d6cf726a650945daf8a929a), Knöpfe, kein Kalender). |
| „Nichts fällig“ nur, wenn es stimmt, sonst kein Wort dazu | Dasselbe beim Abhaken: „Erledigt, was heute zählt.“ stand da, während darunter noch eine Frist von heute offen war. Dann heißt es jetzt „Ausgesuchtes erledigt.“ |
| Was schon einen Tag hat, sagt es in der Liste und beim Aussuchen | Nutzer: Beim Aussuchen schienen Aufgaben zu fehlen. Sie standen nicht da, weil sie von selbst kommen, aber das stand nirgends. Die ersten fünf Vorschläge bleiben dieselben. |
| Sind drei ausgesucht, fragt die vierte nach; „Ändern“ steht immer da | Die Grenze soll man sehen, nicht als Fehler erleben. Der Knopf war einmal weg, sobald drei ausgesucht waren. |
| Aussuchen ändert den festen Tag nie | Früher rückte ein späterer fester Tag auf den ausgesuchten. Nach „Morgen“ und „Morgen nicht“ war er weg, und was offen blieb, kam an seinem Tag nicht mehr. Beim Anlegen bleiben beide Angaben in jeder Tipp-Reihenfolge erhalten. Die Vorschau berücksichtigt spätere feste Tage und Fristen auch bei Ausgesuchtem, sonst kann dort trotz Eintrag im Tagesfenster „frei“ stehen. Nachteil: Tasks.org kann eine Aufgabe, deren Start erst kommt, dort so lange ausblenden. |
| „Irgendwann“ nie von selbst auf „Heute“ | Nutzer: Someday/Maybe, da schaut man nur manchmal hinein. Kommt dort eine Frist näher, fragt „Aufräumen“. |
| Aufgaben eines Projekts zeigen dessen Datum, ohne es zu speichern | Nutzer: ist meistens so gemeint. In Tasks.org entstehen so keine erfundenen Fristen. |
| Ein Projekt hat nur eine Frist | Ausgesucht belegte es einen der drei Plätze, ein Start konnte seine Frist verstecken. |
| Woche planen in zwei Schritten: aussuchen, dann Tage | Die Tage sind ein Vorschlag, höchstens drei Aufgaben am Tag, die Frist bleibt. Bei gleicher Frist hat der spätere feste Tag Vorrang, damit bewegliche Aufgaben keine knappen Plätze belegen. Auch eine überschrittene Projektfrist steht beim Tagesvorschlag. Kein eigener Hinweis. |
| Aufräumen zeigt nur, was eine Entscheidung braucht | Ruhezeit nach „Behalten“: Liste und Projekte 14 Tage, Warten 7, Irgendwann 30 (`RESTING`). |
| „Wann und wo“ freiwillig, ein eigenes Feld | Nutzer: hat gefehlt. Steht in Nextcloud als Zeile in der Beschreibung und kommt von dort zurück. |
| Tag abschließen ab 18 Uhr, nach dem letzten Termin, spätestens 21 Uhr | Nutzer mag es sehr. Ein Knopf, der den ganzen Tag dasteht, wurde ausprobiert und wieder entfernt. |
| Nach dem Abschließen heißt der Knopf überall „Morgen“ statt „Heute“ | Nutzer hat es gemerkt: Die erste Seite zeigte schon morgen, in der Liste suchte man aber noch für heute aus, und die Aufgabe war nicht mehr zu sehen. Jetzt gilt immer der Tag, den die erste Seite zeigt. Was heute offen blieb, liegt dann schon in der Liste. „Zurück zu heute“ stellt beides zurück. |
| Die Liste „Später“ heißt „Irgendwann“ | „Später“ las sich neben „Morgen“ und „Datum“ wie ein Tag. In Nextcloud bleibt der Name der Liste. |
| Begriffe bleiben deutsch | Der Nutzer hat gefragt, ob Englisch besser wäre. „Inbox“, „Next“ und „Someday“ muss man erst lernen, „Liste“ und „Irgendwann“ nicht. |
| Suche über alles, auch Erledigtes | Etwas wiederzufinden hieß vorher, jede Liste zu öffnen. |
| Termine werden vier Wochen weit geladen | So weit reicht der Kalender. Vorher 13 Tage. Liegt ein neuer Termin später, sagt es die Rückmeldung. |

## Oberfläche

| Entscheidung | Grund |
| :--- | :--- |
| Ein Abschnitt sieht überall gleich aus: Überschrift, höchstens eine Aktion rechts, davor Abstand statt einer Linie | Unübersichtlich war es, weil Abschnitte und Zeilen gleich aussahen und dieselbe Aktion mal hier, mal dort stand (SEEV). |
| Eine Zeile je Aufgabe, der Rest klappt auf | Nutzer: „deutlich übersichtlicher“. Vorher standen Knöpfe und Zusatzzeilen an jeder Aufgabe. Bearbeiten kostet dafür einen Tipp mehr. |
| In der aufgeklappten Zeile stehen drei Aktionen statt fünf | Nutzer: Häufiges zeigen, Seltenes weiter weg. „Irgendwann“ und „Löschen“ standen doppelt da, dort und unter „Bearbeiten“, und das Rot zog den Blick auf das Seltenste. Beim Aufräumen stehen sie weiter direkt da, weil man es dort entscheidet. Beides kostet sonst einen oder zwei Tipps mehr. |
| Fristen sehen überall gleich aus, auch die vom Projekt | Nutzer: „Warum ist das eine Datum so hell?“ Die eigene war fett, die vom Projekt grau, dadurch wirkte der 12. wichtiger als der 7. Woher sie kommt, steht in der aufgeklappten Zeile. Eine Frist geht auch vor „von heute“. Steht sie schon beim Projekt darüber, fehlt sie an der Aufgabe. |
| Das Jahr steht nur, wenn nicht der nächste solche Tag gemeint ist | Im Dezember stand bei fast jeder Frist „27“, bei anderen nicht. |
| Das Projektfenster zeigt seine Aufgaben als eine Reihe | Vorher bis zu sechs Überschriften für wenige Aufgaben, und „Ohne Frist“ widersprach der Liste. Rechts steht dasselbe wie beim Suchen. |
| Die aufgeklappte Zeile sagt, warum sie dasteht | Nutzer: Es stört, wenn etwas plötzlich auftaucht oder verschwindet. Der Satz wird aus denselben Regeln berechnet und in Tests mit 20.000 zufälligen Aufgaben nachgerechnet. |
| Oben steht immer, wann abgeglichen wurde | Nutzer: war unsicher, ob es in Nextcloud ankommt. Vorher sah man nur Fehler. |
| Termine kurz, eine Zeile je Termin | Nutzer hat aus drei Vorschlägen gewählt. |
| „Heute“ passt auf einen Bildschirm | Nutzer: scrollen wegen ein paar Punkten ist unbefriedigend. |
| Wörter statt Symbole, Navigation nur mit Wörtern | Ein Stern heißt anderswo Favorit. Was er hier tat, erfuhr man nur durch Ausprobieren. |
| Alle Angaben offen als Zeilen, nichts hinter „Weitere Details“ | Gelernt wird nur einmal, beim Anlegen und Bearbeiten gleich. |
| „Schließen“ statt „Fertig“ im Aufgabenfenster | „Fertig“ klang nach erledigt. |
| Rückgängig bleibt 7 Sekunden | In allen eigenen Apps gleich. |
| Die Tastatur gilt nur als offen, wenn ein Textfeld aktiv ist | Eine falsche Messung der Bildhöhe blendete die Navigation bis zum nächsten Start aus. |
| Aussehen „Sehtafel“ in Schwarz, Weiß und Orange | Nutzer hat es aus drei Entwürfen und mehreren Farben gewählt. Das Kalenderblatt davor war ihm nicht aufgeräumt genug, das erste Aussehen (Creme, Terrakotta) sah nach KI aus. Auf einer Sehtafel sagt die Größe, was zuerst kommt, und Klarheit heißt scharf sehen. |
| Zwei Kästen nach Wichtigkeit, weiche Ecken | Nutzer, aus drei Entwürfen (Januar 2027): Gleiches soll sichtbar zusammengehören, wie bei Apple. Ein Kasten um jede Gruppe machte alles gleich wichtig, darum nur zwei und verschieden hell, Ausgesuchtes und von selbst Fälliges zusammen in einem. Was auf einer gemeinsamen Fläche liegt, wird als Gruppe gesehen, unabhängig vom Abstand ([Palmer 1992](https://pubmed.ncbi.nlm.nih.gov/1516361/), nur die Zusammenfassung gelesen). Nachteil: Kleine Handys scrollen etwas mehr. Nicht gewählt: nur Feinschliff ohne Kästen, und graue Karten um jede Gruppe ohne die orange Linie. |
| Ist alles Ausgesuchte erledigt, wird der Satz dazu scharf („Erledigt, was heute zählt.“, mit offener Frist „Ausgesuchtes erledigt.“) | Der beste Moment des Tages stand vorher einfach da. Es ist dieselbe Bewegung wie beim Tagesabschluss und passt zum Namen. Belohnt wird, dass man fertig ist, nicht jeder Haken. Sofortige Belohnungen halten eher bei einem Vorhaben als ferne ([Woolley und Fishbach](https://www.chicagobooth.edu/media-relations-and-communications/press-releases/implement-immediate-rewards-as-you-pursue-that-long-term-goal), fünf Untersuchungen, keine zu Apps). |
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
- **Tageswechsel:** Nach einer Nacht im Hintergrund stand noch gestern oben.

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
- **Gezeichneter Wochenstreifen:** Uhrzeiten waren nicht zu lesen.
- **Stern, Zahlen an den Listen, leere Balken als freie Plätze.**
- **Alles Offene bleibt auf „Heute“ stehen, bis es verschoben ist,** und die Gruppen „Mit Datum“, „Startet später“, „Steht auch an“: Das war die Verwaltung, die gestört hat.
- **„Dann mach es morgen“** als Antwort auf „heute nicht“: verschiebt den Druck nur um einen Tag.
- **Andere Formen der Liste:** alles einfach nach Datum (man sieht nicht, was zusammengehört), Projekte als eine Zeile (Aufgaben erst nach einem Tipp), Fristen und feste Tage gemischt nach Tagen (eng, und die beiden waren schwer zu unterscheiden), fünf je Gruppe und der Rest unter „weitere“.
- **Nach Bereichen ordnen** (Uni, Haushalt) und **eine feste Tagesliste, die abends zugeht**, als Grundlage: beide vorgestellt, nicht gewählt. Bereiche wären wieder Einsortieren.
- **Sammelaktion „Älteres verschieben“ nach einer Pause:** nicht mehr nötig, es staut sich nichts an.
- **Streifen der Fluglotsen** als Aussehen: Das Vorbild war nicht zu erkennen.
- **Abreißkalender** als Aussehen (grüner Karton, Blatt, große Tageszahl, rote Sonntage): zu viel Rahmen um wenig Inhalt.
- **Andere Systeme statt des jetzigen** (Dezember 2026 verglichen, für keins gibt es einen echten Vergleichstest):
  - Eisenhower-Matrix: jede Aufgabe zweimal bewerten. Den Kern, Wichtiges vor Eiligem, macht das Aussuchen.
  - Kanban-Tafel: braucht Breite und ständiges Umschieben. Den Kern, wenig gleichzeitig, macht die Grenze von drei.
  - Zeitblöcke: Jede Störung wirft den Plan um. Termine und Aufgaben stehen schon zusammen, „Wann und wo“ gibt es bei Bedarf.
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
- **Ein breiterer Blick auf kommende Tage** macht Pläne besser: Mit Papierkalender wurden 53 % der Pläne rechtzeitig umgesetzt, am Handy 33 % ([Huang, Yang & Morwitz 2023](https://business.columbia.edu/press-release/cbs-press-releases/defying-digital-age-using-paper-calendar-could-make-you-more)). Den Tag zu planen hilft wenig, wenn viel dazwischenkommt; Störungen gleich einzuplanen hilft trotzdem ([Parke u. a. 2018](https://pubmed.ncbi.nlm.nih.gov/29154579), kein Experiment). Steht für den Kalender auf „Heute“ mit Terminen und Aufgaben zusammen.
- **Wenn-dann-Pläne wirken** ([642 Tests, d = 0,27 bis 0,66](https://informahealthcare.com/doi/full/10.1080/10463283.2024.2334563?src=exp-la)), bei vielen Zielen gleichzeitig meist nicht ([Dalton & Spiller 2012](https://ideas.repec.org/a/oup/jconrs/doi10.1086-664500.html)). Steht für „Wann und wo“, freiwillig und nur wo es passt.
- **Wiederholtes Verschieben** spricht eher für bestehende Absicht als für Aufgeben ([24.265 Aufgaben, Vorabdruck](https://arxiv.org/pdf/2609.15904)). Steht dafür, nichts daraus zu machen.
- **Vertraut und wenig Unruhe** gefällt in Sekundenbruchteilen am besten ([Tuch u. a. 2012](https://research.google/pubs/pub38315/)). Steht für wenig Rahmen und eine Schrift.
- **Größeres wird zuerst angesehen** ([Überblick 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3856423), meist Werbung und Bilder). Steht für die großen Zeilen auf „Heute“. Für Aufgabenlisten selbst ist es nicht gemessen.
- **Eiliges verdrängt Wichtiges**, auch wenn es weniger bringt ([Zhu u. a. 2018](https://hub.jhu.edu/2018/05/31/meeting-deadlines-time-management-behaviors)). Steht dafür, dass das Ausgesuchte größer ist als die Fristen.
- **Eine kurze Begründung schafft Vertrauen**, zu viel Erklärung nimmt es wieder ([Kizilcec 2016](https://www.cs.mcgill.ca/~jeromew/data/COMP766/CHI2016/p2390-kizilcec.pdf), 103 Personen, Benotung im Onlinekurs). Steht für einen Satz statt einer Erklärseite.
- **Aufgaben verwalten Menschen sehr verschieden**, ein Werkzeug passt nicht allen ([Haraty u. a. 2012](https://www.cs.ubc.ca/~joanna/papers/GI2012_Haraty.pdf)). Steht dafür, die eigenen Gewohnheiten höher zu gewichten als ein Lehrbuch.
- **Humanistische Schriften** sind auf einen Blick etwas besser lesbar ([kleiner Effekt](https://pmc.ncbi.nlm.nih.gov/articles/PMC5213401)). Steht für Commissioner.
- **Auswahl:** Zu viel davon schadet nicht immer ([Scheibehenne 2010](https://abcwest.cogs.indiana.edu/pmwiki/pdf/scheibehenne.options.2010.pdf)). Weniger Listen und Filter hier vor allem wegen des Platzes.
- **GTD als Ganzes ist nicht belegt**, auch kein anderes System (gesucht nach Vergleichen mit Eisenhower, Kanban, Zeitblöcken, Bullet Journal). Zu GTD gefunden wurde nur eine [theoretische Arbeit](https://web-archive.southampton.ac.uk/cogprints.org/6289/). Belegt sind Teile: aufschreiben, konkret planen. Planen hängt stärker mit Wohlbefinden als mit Leistung zusammen ([158 Studien](https://pmc.ncbi.nlm.nih.gov/articles/PMC7799745)).
