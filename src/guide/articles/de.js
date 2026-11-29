export const germanGuideArticles = Object.freeze({
  "basic-controls": Object.freeze({
    title: "Grundsteuerung",
    source: `Hier findest du die Steuerung für Bewegung, Angriff und Karte. [Grundsteuerung üben](lesson:basic)

## Bewegen und angreifen {#move}
| Eingabe | Bewegung | Sprint | Zielen | Angriff | Waffenwechsel |
| --- | --- | --- | --- | --- | --- |
| Tastatur und Maus | \`WASD\` oder Pfeiltasten | \`Shift\` halten | Maus | \`Space\`, \`J\` oder linke Maustaste halten | \`F\`, \`1\` oder \`2\`, \`Q\` oder \`E\` |
| Gamepad | Linker Stick | Linken Stick drücken | Rechter Stick | Angezeigte Angriffstaste | Angezeigte Taste für den Waffenwechsel |
| Touchscreen | Stick unten links | „DASH“ halten | Automatisch | Angriffstaste halten | Waffentaste mit „Schwert“ oder „Revolver“ |

Wähle in den Steuerungseinstellungen die Bewegung per Zeiger. Dann kannst du eine Stelle am Boden als Ziel auswählen oder einen Gegner markieren, um ihn zu verfolgen. Die Einstellungen für automatische Angriffe findest du unter [Waffen und Charakterfortschritt](article:combat#combat).

![](image:adventure-overview)

## Pause und Karte {#map}
Drücke am PC \`P\` oder \`Esc\`, tippe auf „Ⅱ“ oder nutze am Gamepad die Menütaste, um zu pausieren. Die große Karte öffnest du direkt mit \`M\`, „MAP“ oder der Ansichtstaste am Gamepad. Du kannst auch die Minikarte anklicken oder antippen.
[Erkundung und Karte](article:exploration#map)

## Das Spielhandbuch verwenden {#guide-navigation}
Wähle mit dem Steuerkreuz nach oben oder unten einen Artikel. Mit dem rechten Stick scrollst du durch den Text. Hat der Artikel Schaltflächen, erreichst du sie mit dem Steuerkreuz nach rechts oder mit der Bestätigungstaste. Wähle mit oben oder unten eine Schaltfläche und bestätige. Nach links oder mit der Zurück-Taste gelangst du wieder zum Inhalt. Dort schließt die Zurück-Taste das Handbuch.
Am PC klickst du auf Einträge und Schaltflächen und scrollst mit dem Mausrad. Auf einem kleinen Bildschirm wechselst du mit „Inhalt“ und „Artikel lesen“ zwischen den Ansichten und scrollst mit dem Finger.`
  }),
  introduction: Object.freeze({
    title: "Erste Schritte",
    source: `In Yuソーカイアクション erkundest du Verliese aus der Draufsicht. Besiege Gegner mit dem Schwert oder einer Schusswaffe, um deine Spielfigur zu entwickeln. Du kannst auch Gelände gestalten und Gegner platzieren, um eine eigene Welt zu bauen.

## Das erste Abenteuer {#first-adventure}
- Möchtest du erst die Steuerung ausprobieren, öffne im Titelmenü „Spielanleitung“ und danach „Interaktives Tutorial“. Wähle „Grundsteuerung üben“.
- Möchtest du gleich loslegen, öffne unter „Spielen“ die „Herausforderung“. Wähle in „Welt der Natur (Welt A)“ den „Anfängerwald“.
- Möchtest du das Gelände ohne Kämpfe erkunden, öffne unter „Spielen“ das „Freie Spiel“, aktiviere den Erkundungsmodus und starte.

Lies zuerst [Grundsteuerung](article:basic-controls#move) und [Waffen und Charakterfortschritt](article:combat#combat), um dich zu bewegen und zu kämpfen. Die übrigen Artikel kannst du nach Bedarf lesen.

## Einen Spielmodus wählen {#modes}
| Das möchtest du tun | Menü |
| --- | --- |
| Ein Verlies mit fester Schwierigkeit meistern | [Herausforderung](article:challenge#select) |
| Welt, Verlies und Art der Generierung selbst wählen | [Freies Spiel](article:free-play#depart) |
| Auf jeder Ebene eine andere Welt besuchen | [Mugen Jigen](article:mugen-jigen#visits) |
| Eine Welt nach Gelände oder Landschaft auswählen | [MME](article:generated-worlds#select) |
| Dimension und Blöcke zu einem Verlies kombinieren | [BlockDim](article:block-dim#dimensions) |
| Gelände und Gegner platzieren und in der Welt spielen | [Meine Welten](article:workshop#edit) |

Zeigt „Spielen“ weitere Spezialverliese an, kannst du auch von dort starten. Jedes Spezialverlies hat einen eigenen Spielstand.`
  }),
  exploration: Object.freeze({
    title: "Erkundung und Karte",
    source: `Wenn du einen Durchgang, Gegner oder eine Treppe suchst, öffne die Minikarte oder die große Karte.

## Die Karte lesen {#map}
Auf der Minikarte oben rechts siehst du deine Position und das Gelände. Wähle im Pausenmenü unter „Karte“ die große Karte, um einen größeren Ausschnitt zu sehen. Die Detailansicht zeigt Informationen zur ausgewählten Stelle.
In den Einstellungen kannst du Weglinien zu Gegnern und Treppen ein- oder ausblenden. Die Bedingungen für den Zugang zur Treppe bleiben dabei gleich.

## Die Treppe benutzen {#stairs}
Besiege die Gegner oder erfülle das Ziel der Ebene, um weiterzukommen. Über die Treppe gelangst du auf die nächste Ebene. Erfüllst du die Bedingungen auf der letzten Ebene, hast du das Verlies geschafft. Achte auf das angezeigte Ziel und den Status der Treppe.
Im Freien Spiel und in BlockDim startest du im Erkundungsmodus ohne Gegner. Wenn du kämpfen und EXP sammeln möchtest, schalte den Modus vor dem Start aus.
[Zurück zur Grundsteuerung](article:basic-controls#map)`
  }),
  combat: Object.freeze({
    title: "Waffen und Charakterfortschritt",
    source: `Wähle deine Waffe danach, wie weit die Gegner entfernt sind.

## Schwert und Schusswaffe {#combat}
| Waffe | Angriff | Geeignet für |
| --- | --- | --- |
| Schwert | Trifft aus kurzer Entfernung vor dir und kann mehrere Gegner zugleich treffen. | Gegner in der Nähe oder in einer Gruppe. |
| Schusswaffe | Trifft aus der Entfernung einen Gegner in Zielrichtung. Mit steigender Entfernung sinkt der Schaden. | Gegner am Ende eines Gangs. |

Durch Wände kannst du Gegner nicht treffen. Sobald ein Boss seinen Angriff ankündigt, verlasse den Gefahrenbereich. Greif danach wieder an.
„Automatischer Angriff“ greift Gegner an, die mit der ausgerüsteten Waffe erreichbar sind. „Automatischer Kampf“ bewegt dich zu Gegnern und nach dem Kampf zur Treppe. Beide Optionen findest du in den Einstellungen unter „Spiel“.

## EXP-Kugeln und Heilkugeln {#growth}
Besiegte Gegner hinterlassen blaue EXP-Kugeln, die nach kurzer Zeit zu deiner Spielfigur fliegen. Gesammelte EXP erhöhen deine Stufe und verbessern deine Fähigkeiten im Kampf. Grüne Heilkugeln stellen HP wieder her, wenn du dich ihnen näherst und sie einsammelst. Achte beim Einsammeln auf Gegner in der Nähe.

Im Pausenmenü zeigt der Bereich zur Spielfigur Stufe, HP, EXP, Ausrüstung und die Gesamtzahl besiegter Gegner. Die in der Detailansicht angezeigte Kampfkraft beruht auf deiner aktuellen Stufe. Auf Stufe 1.001 erwacht die Figur und verändert ihr Aussehen. Fortschritt im interaktiven Tutorial oder in einer eigenen Welt bleibt auf diesen Modus beschränkt.

## Nach dem Kampf {#battle-end}
Wenn du den letzten Gegner eines Kampfs besiegst, hörst du das Abschlusssignal. Bei der Standardmusik spielt danach wieder das Musikstück der Ebene. Benutzt du den Musikplayer, gelten weiterhin deine Einstellungen für die eigene Musik.`
  }),
  challenge: Object.freeze({
    title: "Verliese in der Herausforderung",
    source: `Öffne im Titelmenü unter „Spielen“ die „Herausforderung“ und wähle eine Welt und ein Verlies. Es stehen 101 Verliese in elf Welten zur Auswahl.

## Ein Verlies wählen {#select}
Alle Verliese sind von Anfang an zugänglich. Zum Einstieg eignet sich der „Anfängerwald“ in „Welt der Natur (Welt A)“. Zusätze wie „Welt A“ stammen aus Yuローグライク und stehen bei den zugehörigen Weltnamen.
In den Details findest du die empfohlene Stufe und die Anzahl der Ebenen. Die Stärke der Gegner richtet sich nach dem Verlies. Du spielst mit der Stufe und Ausrüstung aus dem Hauptspiel. Die EXP und den Fortschritt aus der Herausforderung behältst du auch im Hauptspiel.

## Reguläre und gemischte Verliese {#layouts}
Bei einem regulären Verlies bestimmt der Verliestyp das Gelände. In gemischten Verliesen werden auf jeder Ebene eine Generierungsart oder eine Welt ausgelost. Hat die gewählte Welt mehrere eigene Ebenen, wird eine davon für die aktuelle Ebene ausgewählt. Die ausgewählte Herausforderungswelt beeinflusst das Aussehen.

## Die Herausforderung fortsetzen {#resume}
Wähle in der Weltauswahl die Option zum Fortsetzen, um die gespeicherte Ebene zu betreten. Rekorde und Zwischenstände werden getrennt vom Freien Spiel und anderen Modi gespeichert. Beim alten Speicherformat mit separatem Charakterfortschritt bleiben die Rekorde erhalten. Ein begonnenes Verlies musst du erneut starten.
Mehr zu Abschlusssignal und Standardmusik findest du unter [Nach dem Kampf](article:combat#battle-end).`
  }),
  "free-play": Object.freeze({
    title: "Ein Abenteuer im Freien Spiel starten",
    source: `Öffne im Titelmenü unter „Spielen“ das „Freie Spiel“, um Verlies und Generierungsart selbst zu wählen.

## Ein neues Abenteuer starten {#depart}
Wähle Welt, Verlies und Generierung. Prüfe die Einstellungen und starte auf der ersten Ebene. Die Welten A bis J haben je zehn Verliese. Welt X hat ein Verlies. Aktiviere vor dem Start den Erkundungsmodus, wenn du ohne Gegner spielen möchtest.

## Erweiterte Generierung {#generation}
In den erweiterten Einstellungen für die Generierung legst du fest, welche Optionen für die Auslosung infrage kommen und wie stark sie gewichtet werden. In den Details stehen auch die Größe und der Startwert des Geländes. Häufig genutzte Kombinationen kannst du als Lesezeichen speichern und später wieder aufrufen.
Wenn du dasselbe Gelände wieder erzeugen möchtest, notiere Generierungsart, Startwert, Größe und die Konfiguration der aktiven Mods.

## Ein Abenteuer fortsetzen {#resume}
Wenn „Fortsetzen“ angezeigt wird, prüfe das Verlies und die Ebene und wähle den Eintrag aus. Falls ein neuer Start den bisherigen Zwischenstand beeinflusst, zeigt die Bestätigung an, was sich ändert. Wenn du den Zwischenstand behalten willst, brich den Neustart ab und setze das Abenteuer fort.`
  }),
  "mugen-jigen": Object.freeze({
    title: "Welten in Mugen Jigen besuchen",
    source: `Öffne im Titelmenü unter „Spielen“ den Modus „Mugen Jigen“. Für jede Ebene wird ein Besuch in einer Welt ausgelost.

## Weltenbesuche {#visits}
Beim Start des Abenteuers wird der erste Besuch aus den verfügbaren Möglichkeiten ausgelost. Gelände und Bedingungen für die Treppe hängen vom Besuchsort ab. Auf manchen Ebenen kämpfst du, andere erkundest du ohne Gegner. Lies beim Start die Hinweise zur Ebene.
Wird eine Welt mit mehreren eigenen Ebenen ausgelost, erscheint eine davon als einzelne Ebene in Mugen Jigen.

## Das Abenteuer fortsetzen {#resume}
Gespeicherte Abenteuer kannst du im Menü von Mugen Jigen fortsetzen. Wenn dieselben Mods aktiv sind, setzt du den bisherigen Besuch fort. Hat sich die Mod-Konfiguration geändert, bleiben deine erreichte Ebene und dein Charakterfortschritt erhalten. Für diese Ebene wird ein neuer Besuch erzeugt.
Änderst du die Mods beispielsweise während Ebene 120, spielst du mit einer neu erzeugten Ebene 120 weiter. Unter [Mod-Konfiguration und Spielstände](article:mods#saves) findest du die Regeln für andere Spielstände.`
  }),
  "generated-worlds": Object.freeze({
    title: "Eine Welt in MME wählen",
    source: `Öffne im Titelmenü unter „Spielen“ den Modus „MME“, um eine Welt nach ihrem Gelände und ihrer Landschaft auszusuchen. Kämpfe, Gelände und Ziele unterscheiden sich je nach Welt.

## Eine Welt auswählen {#select}
- Bei der Zufallsauswahl legst du die Art der Auslosung, das Thema und die Geografie fest. Lass dann eine Welt auslosen und starte.
- Bei der gezielten Weltauswahl kannst du nach Kategorien filtern oder die Suche nutzen. Prüfe in den Details die benötigten Mods und den Leistungsbedarf und starte danach in der ausgewählten Welt.
- Übernimm die ausgewählte Welt ins Freie Spiel, wenn du von dort aus starten willst.

Schließe aufwendige und experimentelle Welten von der Auslosung aus, wenn du Welten mit geringerem Leistungsbedarf bevorzugst.

## Dasselbe Gelände erzeugen {#seed}
Der Startwert, auch Seed genannt, ist die Zahl für die Geländegenerierung. Um dasselbe Gelände einer Welt wieder zu erzeugen, brauchst du denselben Startwert, dieselben Generierungseinstellungen und dieselbe Mod-Konfiguration. Wähle zuerst die Welt, und trage danach den Startwert ein.

## Ein MME-Abenteuer fortsetzen {#resume}
Öffne die Spielstandverwaltung von MME und wähle die Option zum Fortsetzen. Beim Laden prüft das Spiel, ob die gespeicherte Welt und die benötigten Mods zur aktuellen Konfiguration passen. Wenn du einen Spielstand nicht fortsetzen kannst, sieh zuerst unter [Mod-Konfiguration und Spielstände](article:mods#saves) nach.`
  }),
  "block-dim": Object.freeze({
    title: "Abenteuer mit BlockDim",
    source: `Öffne im Titelmenü unter „Spielen“ den Modus „BlockDim“. Mit einer Dimension und drei Blöcken stellst du die Eigenschaften deines Verlieses zusammen. [BlockDim üben](lesson:block-dim)

## Eine Kombination zusammenstellen {#dimensions}
| Feld | Auswahl |
| --- | --- |
| Dimension | Eine von 26 Dimensionen, die unter anderem die Ausgangsstufe bestimmt. |
| 1st, 2nd, 3rd | Je ein Block. Blöcke verbinden Generierungsarten, Größe, Tiefe und Stufenanpassungen. |
| NESTED | Ein Zahlenwert, den du getrennt von Dimension und Blöcken einstellst. Die Auswirkung siehst du in den Kombinationsdetails. |

Wähle in der Zusammenstellung alle vier Bestandteile. Prüfe danach in den Kombinationsdetails die empfohlene Stufe, die Tiefe, den Startwert und die Optionen für gemischte Generierung. Du kannst die Kombination auch auslosen lassen.

## Starten und Kombinationen speichern {#launch}
Starte mit der angezeigten Kombination. Wenn du nach einer Kombination in der Nähe deiner aktuellen Stufe suchst, wähle die Auslosung nach aktueller Stufe und starte damit.
Im Bereich für Verlauf und Spielstände findest du frühere Starts und Lesezeichen. Eine gespeicherte Kombination kannst du später wieder in die Auswahl laden. Wenn eine Kombination einen Mod benötigt, der nicht verfügbar ist, installiere den Mod oder wähle eine andere Kombination.`
  }),
  "workshop": Object.freeze({
    title: "In Meine Welten bauen",
    source: `Öffne im Titelmenü unter „Sonstiges“ den Bereich „Meine Welten“. Im Gottmodus baust du Gelände und platzierst Gegner. Deine Welt kannst du gleich ausprobieren. [Eine Welt bauen üben](lesson:workshop)

## Mit Popit bearbeiten {#edit}
Öffne Popit mit \`Tab\`, mit der Popit-Schaltfläche auf dem Touchscreen oder mit der angezeigten Detailtaste am Gamepad. Wähle das Werkzeug passend zu deinem Vorhaben.

| Das möchtest du tun | Popit-Eintrag |
| --- | --- |
| Wände oder Böden bauen | Wand- oder Bodenpinsel im „Werkzeugkasten“ |
| Gegner und Gegenstände platzieren | Wundertüte |
| Pfeile, Sticker oder Farbe hinzufügen | „Dekorationen“ |
| Platzierte Gegenstände verschieben oder bearbeiten | „Popit-Cursor“ |

Die Spitze des Popit-Cursors erscheint als Doppelkreis. Ziehe das Objekt mit der Maus oder dem Finger. Positioniere am Gamepad den Cursor darüber und bestätige, um es zu greifen. Bestätige am Ziel erneut, um es abzusetzen. In der Vorschau siehst du das aktuell ausgewählte Werkzeug oder Material. Du kannst dasselbe Material mehrmals hintereinander platzieren.
Feindliche Angriffe treffen dich im Gottmodus nicht. Steuere die Weltzeit über die Schaltfläche auf dem Bildschirm, mit \`T\` am PC oder mit dem Steuerkreuz nach oben. Ein grüner Umriss bedeutet, dass dieses Objekt während der Bearbeitung stillsteht. Wähle auf dem PC oder Touchscreen „✓ Bearbeitung beenden“ oder schließe Popit mit dem Gamepad vollständig, um den Gegenstand wieder freizugeben.

## Die Welt neu generieren {#regenerate}
Öffne in Popit den „Werkzeugkasten“, wähle „Welt generieren“ und prüfe die Zusammenfassung. Beim Bestätigen entsteht neues Gelände und die bisherigen Platzierungen werden entfernt. Wenn du den aktuellen Stand behalten möchtest, speichere das Projekt zuerst im Pausenmenü.
Mit der Bestätigung schließt sich Popit. Nach der Generierung kannst du im normalen Gottmodus weitermachen. Wenn du die Generierung abbrichst, bearbeitest du die bestehende Welt weiter.

## Direkt testen oder von Anfang an spielen {#playtest}
| Modus | Einstieg | Rückkehr |
| --- | --- | --- |
| Direktes Testspiel | „Direktes Testspiel“, \`G\` am PC oder Steuerkreuz nach unten am Gamepad. | Mit „Zurück zum Gottmodus“ oder bei 0 HP kehrst du in den Gottmodus zurück. Änderungen an der Welt bleiben bestehen. |
| Komplettspiel | Wähle im Pausenmenü unter „Übersicht“ die Option „Komplettspiel“. | Wähle unter „Übersicht“ die Option „Zurück zur Bearbeitung“. Das Projekt hat wieder den Stand vor dem Komplettspiel. |

Die Stufen deiner Spielfigur und der Gegner lassen sich im Projekt einstellen. Bei automatischer Gegnerstufe dient die Stufe deiner Figur zum Start des Testspiels als Grundlage. Die Standardmusik wechselt, wenn im Testspiel ein Kampf beginnt. Im Gottmodus läuft die Erkundungsmusik weiter, wenn du Gegner platzierst.

## Projekte speichern {#projects}
Speichere das Projekt im Pausenmenü. Um eine weitere Fassung zu behalten, speichere unter einem anderen Namen. Gespeicherte Fassungen kannst du aus der Projektliste öffnen. Wenn du ein festes Bild als Gelände nutzt, importiere es und markiere mit dem Werkzeug, welche Bereiche begehbar sind. Prüfe die Wege im Testspiel.
Öffne das Projekt zuerst auf dem bisherigen Gerät oder im bisherigen Browser. Rufe im Pausenmenü „Spielfigur“ und dann „Projektinfo und Export“ auf. Speichere mit „Projekt exportieren“ eine .yuworld.json-Datei. Wähle am Ziel im Titelmenü „Sonstiges“ und danach „Meine Welten“. Mit „Projektdatei öffnen“ kannst du die Datei auswählen. Wähle danach im Pausenmenü „Projekt speichern“, um das Projekt in der Liste zu behalten. Falls das Spiel benötigte Mods anzeigt, installiere die angegebenen Versionen.

Wenn die Welt ein Ziel im Hauptabenteuer sein soll, wähle „Als Abenteuer-Mod exportieren“. Importiere die .yuactionmod-Datei anschließend in der „Mod-Verwaltung“ im Titelmenü.`
  }),
  mods: Object.freeze({
    title: "Mods verwalten",
    source: `Mods sind Pakete, die etwa neue Generierungsarten, Grafiken oder Sounds hinzufügen. Beende dein aktuelles Abenteuer und öffne die „Mod-Verwaltung“ im Titelmenü, um die Konfiguration zu ändern.

## Installation und Abhängigkeiten {#dependencies}
Wähle zum Prüfen und Importieren eine .yuactionmod-Datei aus. Wenn sie weitere Pakete benötigt, installiere und aktiviere sie zuerst. In der Liste kannst du einzelne Pakete aktivieren und deaktivieren.

| Sammelaktion | Auswirkung |
| --- | --- |
| Alle verfügbaren Mods installieren oder aktualisieren | Installiert und aktiviert die aktuellen Versionen aus der gewählten Bezugsquelle. |
| Aktive Mods aktualisieren | Aktualisiert die aktiven Mods aus der Bezugsquelle. |
| Alle zusätzlichen Mods deaktivieren (Vanilla) | Deaktiviert die zusätzlichen Pakete. Die Paketdateien bleiben erhalten. |

Beim normalen Start verwendet das Spiel die zuletzt angewendete Konfiguration. Wähle „Alle zusätzlichen Mods deaktivieren (Vanilla)“ und prüfe die Bestätigung, wenn du ohne zusätzliche Mods spielen möchtest. Planst du eine Mod-Aktion für den nächsten Start, versucht das Spiel sie dann einmal auszuführen. Müsste dazu ein Spielstand verworfen werden, startet das Spiel mit der aktuellen Konfiguration.

## Folgen für gespeicherte Abenteuer {#saves}
Wenn ein regulärer Zwischenstand oder ein Zwischenstand in BlockDim einen Mod benötigt, den du ändern willst, musst du das Verwerfen vorher bestätigen. Brich die Aktion ab und behalte die aktuelle Konfiguration, wenn du weiterspielen willst.
Wenn ein eigenständiger MME-Spielstand den Mod benötigt, kannst du die Konfiguration erst nach dem Verwerfen des Spielstands ändern. Prüfe den betreffenden Eintrag in der MME-Spielstandverwaltung. Verwirf ihn nur, wenn du das Abenteuer nicht mehr fortsetzen willst. In Mugen Jigen können die erreichte Ebene und der Fortschritt erhalten bleiben, während ein neuer Besuch erzeugt wird. [Mugen Jigen fortsetzen](article:mugen-jigen#resume)`
  }),
  music: Object.freeze({
    title: "Den Musikplayer verwenden",
    source: `Wähle während eines Abenteuers im Pausenmenü „Musik“ und öffne den Musikplayer.

## Eigene Musik wiedergeben {#player}
Füge in der Bibliothek Audiodateien hinzu oder verknüpfe einen Ordner, wenn dein Gerät den Zugriff erlaubt. Aktiviere im Player die eigene Musik und wähle ein Stück.
Du kannst die Stücke der Reihe nach oder in zufälliger Reihenfolge hören. Wenn der Player nur am Titelende weiterschaltet, bleibt die Musik beim Ebenenwechsel dieselbe. Wählst du Titelende und Ebenenwechsel, geht es in beiden Fällen zum nächsten Stück. Wenn die Musik nur beim Ebenenwechsel weiterschaltet, wiederholt der Player das gewählte Stück auf derselben Ebene. Schalte für die Standardmusik die eigene Musik im Pausenmenü unter „Musik“ aus.

Wähle in der „Bibliothek“ einen Titel aus der Liste und verschiebe ihn mit „Titel nach oben“ oder „Titel nach unten“. „Ausgewählten Titel entfernen“ nimmt nur den gewählten Titel aus der Liste. Um die Titel eines Ordners aus der Liste zu nehmen, wähle „Ordnerliste öffnen“, markiere den Ordner und wähle „Ausgewählten Ordner trennen“. „Alle Verknüpfungen lösen“ löst alle Ordnerverknüpfungen und leert die Titelliste. Dabei werden auch einzeln hinzugefügte Titel aus der Liste entfernt. Lies die Abfrage und bestätige erneut oder gehe zurück, um abzubrechen. Die ursprünglichen Audiodateien bleiben auf deinem Gerät.

## Klang einstellen {#effects}
In den Klangeinstellungen verändert der Equalizer die Lautstärke einzelner Frequenzbereiche. Der De-Esser dämpft scharfe Höhen. Lautstärkeanpassung und Limiter mindern Lautstärkeunterschiede und plötzlich auftretende Spitzen. Übernimm die Einstellungen beim Zurückkehren.
In der Android-App musst du die Musikdateien unter Umständen erneut auswählen. Wenn das Spiel deine Dateien nicht findet, sieh unter [Probleme beheben](article:troubleshooting#problems) nach.

## Lautheit der Titel analysieren {#analyze}
Öffne im Musikplayer „Klang“ → „Lautstärkeanpassung und Limiter“ → „Erweiterte Einstellungen öffnen“, um die Lautheit der Titel für die Normalisierung zu messen. „Ausgewählten Titel analysieren“ misst den ausgewählten Titel. „Wiedergabe stoppen und übrige Titel analysieren“ misst Titel ohne gespeichertes Ergebnis. „Wiedergabe stoppen und alle Titel analysieren“ misst auch bereits analysierte Titel erneut. Beide Optionen für mehrere Titel stoppen die Wiedergabe. Mit „Analyse abbrechen“ kannst du die Analyse beenden.

Um gespeicherte Ergebnisse zu löschen, wähle „Analyse-Cache leeren“. Wenn „Zum Bestätigen erneut auswählen“ erscheint, wähle denselben Eintrag noch einmal. Deine Titelliste, die ursprünglichen Audiodateien und die Klangeinstellungen bleiben erhalten.

„Normalisierung und Leveler zurücksetzen“ setzt Normalisierung und Leveler auf ihre Standardwerte zurück. Wähle diesen Eintrag und wähle ihn erneut, sobald „Zum Bestätigen erneut auswählen“ erscheint. Speichere diese Einstellungen mit „Anwenden und zurück“.`
  }),
  settings: Object.freeze({
    title: "Einstellungen und Spielstände",
    source: `Öffne die „Einstellungen“ im Titelmenü oder im Pausenmenü.

## Einstellungen ändern {#options}
| Bereich | Wichtige Einstellungen |
| --- | --- |
| Spiel | Automatischer Angriff, automatischer Kampf und Verhalten nach Abschluss eines regulären Abenteuers. |
| Steuerung | Zeigersteuerung, Zielhilfe, Vibration und Umkehrung der vertikalen Achse am rechten Stick. |
| Anzeige | Größe von Text und Oberfläche, Bildschirmwackeln und Weglinien zu Gegnern oder Treppen. |
| Ton | Gesamtlautstärke, Musik, Effekte, Umgebungsgeräusche und Ton während der Pause. |
| Mods und Sichtbarkeit | Qualität von Umgebungseffekten, Partikel und Abschwächung von Dunkelheit, Blinken und Leuchten. |
| Daten | Fortschritt exportieren und importieren. |

## Spielstände übertragen {#saves}
Öffne im Titelmenü des bisherigen Geräts oder Browsers die „Einstellungen“, wechsle zu „Daten“ und wähle „Spielstände exportieren“. Die JSON-Datei bündelt den Fortschritt der Spielfigur, die Abenteuerspielstände der einzelnen Modi und die Einstellungen. Wähle am Ziel im selben Menü „Spielstände importieren“ und öffne die Datei. Mit der Bestätigung überschreibst du die dortige Spielfigur, die Abenteuerspielstände und die Einstellungen. Exportiere vorher die Spielstände, die du behalten möchtest, und prüfe in der Bestätigung, welche Daten ersetzt werden.

Projekte aus „Meine Welten“, die Musikbibliothek und Mod-Pakete liegen außerhalb dieser JSON-Datei. Übertrage Projekte als .yuworld.json-Dateien und installiere am Ziel die benötigten Mod-Versionen. Füge in der „Bibliothek“ die ursprünglichen Audiodateien erneut hinzu. Falls das Gerät oder der Browser es unterstützt, kannst du auch den Ordner erneut verknüpfen.

## Pausieren und fortsetzen {#continue}
Wenn du ein Abenteuer unterbrechen möchtest, kehre im Pausenmenü unter „System“ zum Titelmenü zurück. Das Hauptspiel setzt du mit „Fortsetzen“ fort. Die Herausforderung, MME und andere Modi haben eigene Menüs zum Fortsetzen. Öffne für gewöhnliche lokale Spielstände das Spiel im selben Browser unter derselben Adresse wie beim Speichern.`
  }),
  troubleshooting: Object.freeze({
    title: "Probleme beheben",
    source: `Lies die Meldung auf dem Bildschirm und prüfe, welches Abenteuer du öffnen wolltest, bevor du Einstellungen oder Spielstände änderst.

## Häufige Probleme {#problems}
| Problem | Das kannst du prüfen |
| --- | --- |
| Der Spielstand fehlt | Verwende dieselbe App, denselben Browser und dieselbe Adresse wie beim Speichern. Prüfe in MME und der Herausforderung auch das eigene Menü zum Fortsetzen. |
| Die Welt ist nicht verfügbar | Prüfe bei der Weltauswahl, welche Mods fehlen. Aktiviere die benötigten Pakete in der „Mod-Verwaltung“ im Titelmenü. |
| Ein Mod lässt sich nicht deaktivieren | Sieh nach, welcher Spielstand den Mod benötigt. Wenn du das Abenteuer fortsetzen willst, behalte die bisherige Konfiguration. |
| Musik wird nicht abgespielt | Wähle die Dateien oder Ordner in der Bibliothek erneut aus und prüfe, ob die eigene Musik aktiviert ist. Manche Ebenen lassen sich zunächst mit der Standardmusik starten. |
| Der Bildschirm ist zu dunkel oder Lichteffekte sind zu stark | In den Einstellungen für Mods und Sichtbarkeit kannst du Dunkelheit, Blinken und Leuchten abschwächen. |
| Das Gamepad reagiert nicht | Prüfe die Verbindung und drücke eine Taste im Spielfenster. Ist das Spiel pausiert, wähle „Fortsetzen“. |

Wenn Laden oder Fortsetzen fehlschlägt, notiere den angezeigten Grund, das betroffene Abenteuer und die verwendeten Mods. Prüfe vor dem Import oder Verwerfen eines Spielstands, welche Daten davon betroffen sind und welche erhalten bleiben.
[Einstellungen und Spielstände](article:settings#saves)`
  }),
  glossary: Object.freeze({
    title: "Glossar",
    source: `Hier stehen Begriffe aus dem Spiel und dem Handbuch.

## Begriffe zum Abenteuer {#play-terms}
| Begriff | Bedeutung |
| --- | --- |
| HP | Lebenspunkte der Spielfigur oder der Gegner. Bei 0 HP kann die Spielfigur den aktuellen Kampf nicht fortsetzen. |
| EXP | Erfahrungspunkte. Mit genügend EXP steigt die Spielfigur eine Stufe auf. |
| Stufe | Maß für den Fortschritt deiner Spielfigur und die Stärke eines Gegners. |
| Startwert | Die Zahl, mit der das Spiel eine Welt generiert. Oft auch Seed genannt. |
| Fortsetzen | Ein gespeichertes Abenteuer wieder öffnen. |
| Erkundungsmodus | Starte ohne Gegner, um das Gelände zu erkunden. |
| Mod | Ein Paket, das Gelände, Materialien oder andere Inhalte hinzufügt. |
| Vanilla | Die Konfiguration mit deaktivierten zusätzlichen Mods. |

## Begriffe zum Bauen {#create-terms}
| Begriff | Bedeutung |
| --- | --- |
| Gottmodus | Bearbeitungsmodus in „Meine Welten“. Feindliche Angriffe treffen deine Spielfigur dort nicht. |
| Popit | Menü für Werkzeuge und Materialien. |
| Popit-Cursor | Zeiger zum Auswählen, Greifen und Platzieren von Gegenständen. |
| Direktes Testspiel | Spiele die Welt direkt während der Bearbeitung. |
| Komplettspiel | Probiere das Projekt aus. Der Stand vor dem Test bleibt erhalten und wird bei der Rückkehr zur Bearbeitung wiederhergestellt. |

[In einer eigenen Welt spielen](article:workshop#playtest)`
  })
});
