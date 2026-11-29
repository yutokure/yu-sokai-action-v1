export default [
  {
    "id": "combat-intro",
    "title": "Wie weit reichen Schwert und Schusswaffe?",
    "source": "## Der erste Treffer {#learn}\n\nDreh dich zum Gegner und schwing das Schwert. Geht der Schlag ins Leere, geh einen Schritt näher und versuch es noch einmal. Ein Treffer reicht für dieses Übungsziel.\n\nDas Schwert trifft im Nahbereich vor dir. Mit der Schusswaffe erreichst du auch einen Gegner weiter hinten im Gang. Probier in der nächsten Übung mal aus, ob du noch triffst, wenn du einen Schritt hinter der Stelle stehst, an der du das Schwert geschwungen hast.\n\n## Beide Waffen ausprobieren {#try}\n\nUnter [Grundsteuerung üben](lesson:basic) gehst du zuerst ein Stück, sprintest, landest einen Schwerttreffer, wechselst die Waffe und triffst mit einem Schuss. Bei den beiden Trefferzielen erscheint „Geschafft!“, sobald du dem Gegner HP abziehst. Falls du eine Taste vergessen hast, lies den Hinweis in der Übung oder öffne die [Grundsteuerung](article:basic-controls#move).\n\nDie in der Übung verdienten Erfahrungspunkte bleiben im Tutorial. Wähle im Pausenmenü „Übung neu starten“, um dasselbe Ziel noch einmal zu versuchen.",
    "search": [
      "Angriff",
      "Schwert",
      "Schusswaffe",
      "Waffe wechseln",
      "Fehlschlag",
      "Grundsteuerung"
    ],
    "sourceRevision": "65f85c03e02ecc6a683ae7ba366cd7fe8f5a9d5e14d48da9e968a396abe829a4"
  },
  {
    "id": "combat-use",
    "title": "Auf der Suche nach freier Schussbahn",
    "source": "## Eine freie Schussbahn finden {#learn}\n\nDer Gegner steht gleich da drüben, und trotzdem ziehen ihm deine Schüsse keine HP ab. Stell dir eine gerade Linie von deiner Spielfigur zum Gegner vor. Das ist deine Schussbahn. Führt sie durch eine Wand, geh so weit zur Seite, bis die Bahn frei ist.\n\nTriffst du in einem schmalen Gang auf mehrere Gegner, schau auch, wo sich der Gang öffnet. Wenn sich die Gegner vor dir in Reichweite sammeln, kannst du mit einem Schwerthieb mehrere erwischen. Die Schusswaffe trifft jeweils einen Gegner in Zielrichtung.\n\n## Neben der Wand schießen {#try}\n\n[Schussbahn ausprobieren](lesson:combat-use). Ziele auf den Gegner auf der anderen Seite der Wand und feuere einmal. Geh zur Seite, bis du freie Bahn hast. Dreh dich dann zum Gegner und schieß noch einmal. Schau, von wo du ihm HP abziehen kannst, ohne ganz nah heranzugehen.\n\nWenn du trotz freier Bahn daneben schießt, achte darauf, wohin deine Spielfigur schaut. Dreh dich zum Gegner und bleib beim Schießen stehen. So siehst du leichter, was passiert.",
    "search": [
      "Schussbahn",
      "Sichtlinie",
      "Wand",
      "zielen",
      "Position",
      "Gang",
      "mehrere Gegner"
    ],
    "sourceRevision": "01ec3fb5f245fd67f3f70fba3f1a3b880c1e34d842831351bdad89a70eda4cfe"
  },
  {
    "id": "combat-analysis",
    "title": "Den Schaden vor dem Schuss abschätzen",
    "source": "## Was ändert sich auf größere Entfernung? {#try}\n\n[Aus der Nähe und aus der Ferne schießen](lesson:combat-analysis). Deine Spielfigur und der Gegner sind beide auf Stufe 1. Schieß in einem freien Gang einmal aus 2 und einmal aus 8 Feldern Entfernung. Schätz vorher, wie viele HP der Gegner jeweils verliert. Beginne beide Versuche mit vollen Gegner-HP.\n\nUnter diesen Bedingungen kostet der Schuss aus der Nähe 5–8 HP, der aus der Ferne 1–2 HP. Ein weiterer Schuss vom selben Punkt kann einen anderen Wert ergeben. Mit je einem Schuss lässt sich der maximale Schaden noch nicht ermitteln.\n\n## Erst am Ende abrunden {#learn}\n\nBei einem Schuss auf einen Gegner derselben Stufe zieht das Spiel die Hälfte der gegnerischen Verteidigung vom Angriffswert ab und multipliziert das Ergebnis mit einem Entfernungs- und einem Zufallsfaktor. Deine Spielfigur auf Stufe 1 hat Angriff 10, der Gegner Verteidigung 5. Das ergibt zunächst 7,5. Der Entfernungsfaktor der Schusswaffe beträgt bei 2 Feldern 0,9 und bei 8 Feldern 0,3. Der Zufallsfaktor liegt zwischen 0,8 und 1,2. Am Ende fallen die Nachkommastellen weg.\n\nAuf 10 Felder Entfernung beträgt der Entfernungsfaktor 0,1. Selbst beim höchsten Zufallsfaktor, 1,2, ergibt 7,5 × 0,1 × 1,2 nur 0,9. Der Gegner behält seine HP auch bei freier Schussbahn und ausreichender Reichweite.\n\nBei einem anderen Gegner kann sich der Wert durch die Verteidigung oder den Stufenunterschied ändern. Behalte für den Vergleich dieselbe Waffe und denselben Gegner bei. So kannst du das Ergebnis der geänderten Entfernung zuordnen.\n\nIm Kampf zählt COMBO die aufeinanderfolgenden Treffer. TOTAL DAMAGE zeigt den dabei verursachten Gesamtschaden. Ein Treffer ohne Schaden erhöht für dieselbe Seite nur den Zähler. Ein solcher Treffer der Gegenseite lässt den laufenden Combo unverändert. Sobald die Gegenseite Schaden verursacht, beginnt ihre eigene Serie bei eins. Läuft die Zeit ab, wird die Zählung zurückgesetzt und die Anzeige blendet aus.",
    "search": [
      "Schaden",
      "Schadensabfall",
      "Entfernung",
      "Multiplikator",
      "Angriff",
      "Verteidigung",
      "Zufallsfaktor",
      "abrunden",
      "COMBO",
      "Combo-Zähler",
      "Kombo",
      "TOTAL DAMAGE",
      "Gesamtschaden",
      "Null Schaden"
    ],
    "sourceRevision": "b409dc91a49ddf51d4539bb853c5a388d544da6cc397eee790fd4601fe6c2c98"
  },
  {
    "id": "power-intro",
    "title": "Eine Milliarde auf einen Blick",
    "source": "Wenn dir lauter Nullen entgegenkommen, gib der Zahl eine neue Form. [Wechsle die Schreibweise auf Stufe 71](lesson:power-intro) und schau dir dieselbe Zahl in mehreren Varianten an.\n\n## Wenn sich die Nullen häufen {#learn}\n1,000,000,000 J, 10億 J und 1.00×10⁹ J sind dieselbe Kampfkraft auf Stufe 71. Die Kommas in der Spielanzeige trennen von rechts jeweils 3 Ziffern. In der japanischen Schreibweise steht 1億 für hundert Millionen. Zehn davon sind 10億, also eine Milliarde.\n\n1.00×10⁹ liest du als „eins mal zehn hoch neun“. Die hochgestellte 9 heißt Exponent. Hier bedeutet sie: Multipliziere 1 neunmal mit 10. Die kleine 9 erspart dir eine ganze Reihe Nullen.\n\n## Im Abenteuer nachsehen {#try}\nWähle im Pausenmenü „Spielfigur“, um die Kampfkraft zu sehen, die das Spiel aus deiner aktuellen Stufe berechnet. Auf Stufe 1 steht dort 100 J. J ist die Einheit, die das Spiel bei der Kampfkraft anzeigt. Der Schaden im Kampf wird gesondert aus Angriff, Verteidigung, Waffe und weiteren Faktoren berechnet.\n\nWenn du in der Übung die Schreibweise änderst, bleiben Stufe und Kampfkraft gleich. Such „10億“ unter „Japanische Zahleneinheiten“ und wechsle zurück zur wissenschaftlichen Schreibweise, um die hochgestellte 9 wiederzufinden.",
    "search": [
      "Kampfkraft",
      "Ziffern",
      "Komma",
      "Milliarde",
      "10億",
      "Dezimalsystem",
      "Exponent",
      "J"
    ],
    "sourceRevision": "cc54dc8eb72cdac295c523263abfdd4c3b5a14172c6385330b844882e10f1666"
  },
  {
    "id": "power-use",
    "title": "Wann beginnt die wissenschaftliche Schreibweise?",
    "source": "In der wissenschaftlichen Schreibweise steht auf Stufe 70 noch 794,328,235 J. Wechsle zur Stufe 71, und eine kleine 9 erscheint hochgestellt.\n\n## Koeffizient und Zehnerpotenz lesen {#learn}\nAb einer Milliarde zeigt das Spiel die Kampfkraft in der wissenschaftlichen Schreibweise als 1.00×10⁹ J an. Die 1.00 links heißt Koeffizient. Multipliziere sie mit 10⁹ rechts. 2.5×10⁹ sind zum Beispiel das 2,5-Fache einer Milliarde, also 2,5 Milliarden (25億).\n\nMit K/M/B/T und den japanischen Zahleneinheiten bekommst du ebenfalls kürzere Angaben. B steht für eine Milliarde (10億) und T für eine Billion (1兆). 1 B und 10億 sind dieselbe Menge. Die englischen Kürzel wechseln bei jedem Faktor 1.000. Die japanischen Einheiten 万, 億 und 兆 wechseln bei jedem Faktor 10.000. Die Namen setzen also bei unterschiedlichen Zehnerpotenzen ein.\n\nMit der Schreibweise „Wie in Handyspielen“ erscheint 10¹² als „1T J“ und der tausendfache Wert 10¹⁵ als „1aa J“. Nach T wechselt das Kürzel bei jeder weiteren Vertausendfachung zu aa, ab und so weiter. Das J am Ende gehört zur Anzeige der Kampfkraft im Spiel.\n\n## Eine gut lesbare Schreibweise wählen {#try}\n[Vergleiche Stufe 70 mit Stufe 71](lesson:power-use), während die wissenschaftliche Schreibweise ausgewählt ist. Sie hilft dir, bei langen Zahlen die Stellenzahl zu erkennen. Wenn du Angaben wie 億 und 兆 schneller liest, verwende die japanischen Zahleneinheiten. Willst du deine Kampfkraft jemandem zeigen, wähle eine Schreibweise, die der Person vertraut ist.\n\nIn der logarithmischen Schreibweise wird derselbe Wert auf Stufe 71 als e9 J angezeigt. Das vorangestellte e kennzeichnet diese Spielanzeige. Der Zehnerlogarithmus ist 9. Die Kampfkraft beträgt also 10⁹ J.",
    "search": [
      "Kampfkraft",
      "wissenschaftliche Schreibweise",
      "Koeffizient",
      "Exponent",
      "Logarithmus",
      "K/M/B/T",
      "億",
      "兆",
      "Schwelle",
      "Wie in Handyspielen",
      "Handyspiel-Schreibweise",
      "Smartphone-Zahlenformat",
      "1aa"
    ],
    "sourceRevision": "134e0aa9d0021098e868f84e31aebdc9e43d4c78c8a7653adc6f0df0c7a49d74"
  },
  {
    "id": "power-analysis",
    "title": "Lässt sich die ursprüngliche Zahl aus der Anzeige ablesen?",
    "source": "1.231×10¹⁵ und 1.234×10¹⁵ erscheinen in der wissenschaftlichen Schreibweise des Spiels beide als 1.23×10¹⁵. An diesem Paar kannst du sehen, wie die Rundung wirkt.\n\n## Ein gerundeter Koeffizient verrät einen Bereich {#learn}\nIn wissenschaftlicher Schreibweise wird eine positive Zahl als Koeffizient von 1 bis unter 10 mal eine ganzzahlige Potenz von 10 geschrieben. Das Spiel zeigt zwei Nachkommastellen des Koeffizienten an. Bei festem Exponenten 15 und idealem dezimalem Runden ergeben Koeffizienten von 1,225 bis unter 1,235 die Anzeige 1.23. Daraus lässt sich ein Bereich für die ursprüngliche Zahl ablesen. Das Spiel rechnet binär mit Gleitkommazahlen. Genau an einer Rundungsgrenze spielt daher auch der Rechenfehler eine Rolle.\n\nVergleiche eine positive ganze Zahl mit Zehnerpotenzen, um ihre dezimale Stellenzahl zu bestimmen. Eine Zahl von 10ⁿ bis unter 10ⁿ⁺¹ hat n+1 Stellen, von der 10ⁿ-Stelle bis zur Einerstelle. 10⁹ hat zum Beispiel 10 Stellen, eine 1 mit neun Nullen.\n\n## Die Grenze zwischen 512 und 513 Stellen {#try}\n[Prüfe die Grenze der ausgeschriebenen Anzeige](lesson:power-analysis) mit Stufe 5100 und Stufe 5101. Auf Stufe 5100 liegt die Kampfkraft bei mindestens 10⁵¹¹ und unter 10⁵¹². Ihr ganzzahliger Anteil hat 512 Stellen. Auf Stufe 5101 erreicht sie 10⁵¹² und hat 513 Stellen. Sag die Stellenzahl anhand des Exponenten voraus, bevor du die Anzeige umstellst.\n\n„Standard (mit Kommas)“ wechselt bei mehr als 512 Stellen zur Kurzanzeige des Spiels. Auf Stufe 5101 steht dann „1×9[512]“. Die 512 in eckigen Klammern ist die Gesamtzahl der Ziffern im Dezimalsystem minus 1. Die Länge mit Kommas und die verfügbare Breite in der Detailansicht der Spielfigur sind eigene Grenzen. Bei zu wenig Platz kann die Kurzanzeige schon bei 512 Stellen oder weniger erscheinen.\n\nBei Zahlen dieser Größe zeigt die Kommaschreibweise eine Näherung anhand der ersten etwa 15 Stellen. Auch bei einer vollständig ausgeschriebenen Anzeige bleibt der Wert eine Näherung. Für die Größenordnung hilft der Exponent. Bei kleinen Unterschieden schau dir die Werte vor dem Runden an.",
    "search": [
      "Kampfkraft",
      "Rundung",
      "Fehler",
      "signifikante Stellen",
      "Koeffizient",
      "Gleitkomma",
      "512 Stellen",
      "513 Stellen",
      "Kurzanzeige"
    ],
    "sourceRevision": "6e2c1f49d13bd07451c1954867d925e692d0391234f536b91c8910c9a5e6bff3"
  },
  {
    "id": "eq-intro",
    "title": "Zwei Töne. Welcher wird leiser?",
    "source": "## Höre dir denselben kurzen Klang zweimal an {#try}\n\nWenn du reinhören möchtest, stell die Lautstärke am Gerät vorher leise. Stoppe die Wiedergabe, falls dich der Klang stört. Du kannst die Werte auf dem Bildschirm auch ohne Ton vergleichen.\n\nEin tieferer und ein höherer Ton erklingen zusammen. Vergleiche den ursprünglichen Klang mit der Variante, in der der höhere Ton leiser ist. Im Signal sind weiterhin beide Töne enthalten. Kannst du sie schwer auseinanderhalten, verfolge die Anzeigen für die beiden Töne einzeln.\n\n[Die beiden Töne vergleichen](lesson:eq-intro)\n\n## Ein Regler fürs Klanggleichgewicht {#learn}\n\nDie Frequenz sagt, wie oft sich eine Schwingung in 1 Sekunde wiederholt. Sie wird in Hertz (Hz) angegeben. Die beiden Töne hier haben 700 Hz und 1.000 Hz. Wenn du den Bereich um 1.000 Hz leiser stellst, kann der tiefere Ton bei derselben Quelle deutlicher hervortreten.\n\nEin Equalizer (EQ) passt die Stärke einzelner Frequenzbereiche an. Im Musikplayer findest du ihn unter „Klangqualität“. Klingt eine Stimme in einem Stück dumpf, senke den störenden Bereich ein wenig ab und hör noch einmal hin, bevor du das ganze Stück lauter stellst.\n\n[Klangqualität im Musikplayer](article:music#effects)",
    "search": [
      "Equalizer",
      "Frequenz",
      "Hertz",
      "Klangqualität",
      "tiefer Ton",
      "hoher Ton",
      "Hörprobe",
      "EQ",
      "Hz"
    ],
    "sourceRevision": "6302e54946ed718c40530038d7776515c8e529550b417183c34f43b067db7d25"
  },
  {
    "id": "eq-use",
    "title": "Wie breit soll die Absenkung sein?",
    "source": "## Die Bandbreite des EQ wählen {#learn}\n\nDu möchtest den Klang um 1.000 Hz abschwächen und möglichst viel vom nahen 700-Hz-Ton behalten. Dazu stellst du ein, wie stark und wie weit die Absenkung wirken soll.\n\nEin Peakfilter hebt oder senkt den Bereich um eine Mittenfrequenz. In dieser Übung bleiben die Mitte bei 1.000 Hz und die Verstärkung dort bei −6 Dezibel (dB). Ein höherer Q-Wert macht den betroffenen Bereich schmaler. Etwas weiter entfernte Frequenzen verändern sich dadurch weniger. Mit einem niedrigeren Q-Wert kannst du einen breiteren Bereich um die Mitte bearbeiten.\n\n## Die Veränderung bei 700 Hz verfolgen {#try}\n\nStell die Lautstärke am Gerät vor der Hörprobe leise. Du kannst auch nur die Messwerte vergleichen. Verwende beim gleichen kurzen Klang ein schmales und ein breites Band. Prüfe, ob der Anteil bei 1.000 Hz in beiden Fällen abnimmt. Schau dann bei 700 Hz nach, welche Einstellung mehr davon übrig lässt.\n\nUnter diesen Bedingungen erhält das schmalere Band mehr vom 700-Hz-Anteil. Welche Einstellung angenehmer klingt, hängt vom Stück und deinem Geschmack ab. Der Messwert bei 700 Hz beantwortet eine konkrete Frage zur Einstellung.\n\n[EQ-Bandbreiten vergleichen](lesson:eq-use)",
    "search": [
      "Frequenzbereich",
      "Peakfilter",
      "Mittenfrequenz",
      "Verstärkung",
      "Bandbreite",
      "Equalizer",
      "Q",
      "EQ"
    ],
    "sourceRevision": "c4676dc6d88df92d6e0891d47ce34df3406dc7d907526334ea1fc29c8dc9be6d"
  },
  {
    "id": "eq-analysis",
    "title": "Die Wirkung des EQ in der Wellenform messen",
    "source": "## Die Amplitude einer Frequenz herauslösen {#learn}\n\nBei einer Einstellung von −6 dB bei 1.000 Hz beträgt die Amplitude dieses Anteils ungefähr das 0,50-Fache des Ausgangswerts. In der gesamten Wellenform kommt der 700-Hz-Anteil dazu. Ihr Spitzenwert kann sich daher um einen anderen Faktor ändern.\n\nTrenne die Anteile bei 700 Hz und 1.000 Hz in einem synthetischen Ton von 1 Sekunde mit gleich langen Messfenstern. Passen ganze Perioden der gesuchten Frequenz ins Fenster, setze für die N Abtastwerte x[n] den Winkel θₙ = 2πfn/Fₛ an. Dabei ist f die gesuchte Frequenz und Fₛ die Abtastrate. Summiere die Produkte von x[n] mit cos θₙ zu C und die Produkte mit sin θₙ zu S. Die Amplitude A(f) ist (2/N) × √(C² + S²).\n\nSei B die Amplitude mit EQ und A die Amplitude ohne EQ. Die Änderung beträgt 20 × log₁₀(B/A) dB. Bei A = 0 ist das Verhältnis nicht definiert. Bei B = 0 gibt es keinen endlichen dB-Wert. Misst du einen gleichbleibenden Abschnitt von 0,50 Sekunden bei 48 kHz, erhältst du 24.000 Abtastwerte mit 350 Perioden bei 700 Hz und 500 Perioden bei 1.000 Hz. Passen keine ganzen Perioden ins Fenster, können benachbarte Anteile in die Messung einfließen und sie ungenauer machen.\n\n## Die Vorhersage an den Messwerten prüfen {#try}\n\nDie Messung geht auch ohne Ton. Möchtest du zusätzlich hören, stell zuerst die Lautstärke am Gerät leise. Lass die Mitte bei 1.000 Hz und die Verstärkung bei −6 dB. Verändere nur Q. Deine Vorhersage: Das Amplitudenverhältnis bei 1.000 Hz bleibt ungefähr 0,50, und bei 700 Hz liegt es mit dem schmaleren Band näher an 1.\n\nPrüfe anhand der Messwerte beides. Der dB-Wert beschreibt hier das digitale Amplitudenverhältnis desselben Frequenzanteils. Den Schalldruck am Ohr oder die empfundene Lautheit eines Lieds bestimmst du mit einem anderen Messaufbau.\n\n[Amplituden einzelner Frequenzen messen](lesson:eq-analysis)",
    "search": [
      "Amplitudenverhältnis",
      "Frequenzgang",
      "Fenster",
      "Abtastrate",
      "Dezibel",
      "Zehnerlogarithmus",
      "Spektrum",
      "dB",
      "EQ"
    ],
    "sourceRevision": "f587379ff5f7bab677d53c69f724464735d3f3b23b0f611cddfa519eb4c6e8ee"
  },
  {
    "id": "maze-intro",
    "title": "Dasselbe Labyrinth noch einmal bauen",
    "source": "Weißt du noch, wo die Sackgasse war? Erzeuge das Labyrinth noch einmal und sieh nach, ob die Wand an derselben Stelle steht.\n\n## Ein Labyrinth nachbauen {#try}\nErzeuge mit Startwert 27 ein Labyrinth von 15 mal 15 Feldern. Merk dir eine Kurve und erzeuge es mit demselben Startwert erneut. Sag voraus, wo die Kurve liegt, bevor du die 2 Karten vergleichst.\n[Das gleiche Labyrinth erzeugen](lesson:maze-intro)\n\n## Womit die Karte anfängt {#learn}\nDas Spiel nutzt eine Zahlenfolge, um zu entscheiden, in welche Richtung es Gänge gräbt. Der Startwert, auch Seed genannt, setzt diese Folge in Gang. Bei dieser Übung ergibt derselbe Startwert mit demselben Verfahren und denselben Feldmaßen dieselben Wände und Gänge.\nMöchtest du Gelände aus einem Abenteuer nachbauen, notiere neben dem Startwert die Generierungsart, die Größe und die aktiven Mods. [Erweiterte Generierung im Freien Spiel](article:free-play#generation)",
    "search": [
      "Startwert",
      "Seed",
      "Zufallszahlen",
      "gleiches Labyrinth",
      "Gelände nachbauen",
      "Karte erzeugen"
    ],
    "sourceRevision": "7b8a7ced6a28e4211012bf3845b814c64abbae340e5337b219233b8d40baa617"
  },
  {
    "id": "maze-use",
    "title": "Gleich viel Platz, unterschiedlich lange Wege",
    "source": "Zwei Labyrinthe haben denselben Start und dasselbe Ziel. Wenn du es eilig hast, verrät die Anzahl der erreichbaren Felder, welcher Weg kürzer ist?\n\n## Eine Bedingung ändern {#learn}\nBeide Labyrinthe sind 15 mal 15 Felder groß. Verfahren und Größe bleiben gleich. Ändere nur den Startwert von 27 auf 28. Zu den erreichbaren Feldern zählen alle Felder, zu denen du vom Start gelangst, einschließlich des Startfelds. Der kürzeste Weg erfordert möglichst wenige Schritte zum Ziel. Jede Bewegung auf ein benachbartes Feld nach oben, unten, links oder rechts zählt als 1 Schritt. Auch bei gleicher Fläche können die Wände dich auf einen längeren Weg führen.\nStell dir einen Bahnhof auf der anderen Seite eines Flusses vor. Er ist in Sichtweite, und trotzdem musst du erst zur Brücke. Auch im Labyrinth führt der Weg zum Ziel hinter der Wand über die nächste passende Öffnung.\n\n## Erreichbare Felder und Weglänge vergleichen {#try}\nErzeuge die Labyrinthe mit den Startwerten 27 und 28. Vergleiche, welche Felder du vom selben Start aus erreichst und wie lang der kürzeste Weg zum selben Ziel ist. Wenn du dich für den kürzeren Weg entschieden hast, such in der anderen Karte die Stelle, an der der Umweg beginnt.\n[Die beiden Labyrinthe vergleichen](lesson:maze-use)",
    "search": [
      "Labyrinthe vergleichen",
      "erreichbarer Bereich",
      "erreichbare Felder",
      "kürzester Weg",
      "Startwert 27",
      "Startwert 28",
      "Umweg"
    ],
    "sourceRevision": "bec2aa4d78b45bf15dc0b2c9981d7aecee2197f03f377e2376bf300fe792d747"
  },
  {
    "id": "maze-analysis",
    "title": "Entfernungen im Labyrinth Schicht für Schicht zählen",
    "source": "Gib dem Startfeld die Nummer 0. Alle Felder, die du in einem Schritt erreichst, bekommen eine 1. Markiere weitere, noch unnummerierte Felder jeweils mit 2, 3 und so weiter. Die Nummer am Ziel gibt seine kürzeste Entfernung an.\n\n## Warum die Breitensuche funktioniert {#learn}\nBegehbare Felder sind die Knoten eines Graphen. Kanten verbinden jeweils benachbarte Felder über, unter, links und rechts davon. Jede Kante kostet 1 Schritt. Die Breitensuche (BFS) hängt neu entdeckte Felder hinten an eine Warteschlange. Sie untersucht jeweils das vorderste Feld.\nAus der Warteschlange kommen zuerst die Felder mit den kleinsten Entfernungen. Entdeckst du von einem Feld mit Abstand d aus ein neues Feld, gib ihm d＋1. Bei einem kürzeren Weg wäre das Feld unmittelbar davor schon früher untersucht worden und hätte dem Nachbarn bereits eine Nummer gegeben. Die erste Nummer ist also die kürzeste Entfernung.\nBei einem Graphen mit Nachbarschaftslisten braucht die Suche im ungünstigsten Fall O(V＋E) Zeit. V ist die Anzahl der Knoten und E die Anzahl der Kanten. Für das Spielfeld legt unser Verfahren vor der Suche außerdem einen Speicherplatz für die Entfernung jedes Felds an. Bei unterschiedlichen Kantenkosten vergleichst du Wege über die Summe ihrer Kantenkosten.\n\n## Ist das diagonale Feld erreichbar? {#try}\nIn einem Gitter aus 2×2 Feldern liegt der Start links oben und das Ziel rechts unten. Die anderen beiden Felder sind Wände. Sag voraus, ob du nur mit Schritten nach oben, unten, links und rechts zum Ziel kommst. Prüfe deine Antwort mit der Suche. Die Übung zählt Schritte im Gitter. Wie viele Sekunden du im Abenteuer brauchst, hängt vom Tempo und von der Steuerung ab.\n[Den diagonalen Fall untersuchen](lesson:maze-analysis)",
    "search": [
      "Breitensuche",
      "BFS",
      "Graph",
      "Knoten",
      "Kante",
      "kürzester Weg",
      "Vierernachbarschaft",
      "diagonal",
      "Entfernung"
    ],
    "sourceRevision": "2c35b7496589060867c8456aec8a138991c2467fcc0ff3fe30521d5298497862"
  },
  {
    "id": "growth-intro",
    "title": "Zwei Kugeln bleiben nach dem Kampf zurück",
    "source": "## Blaue Kugeln kommen zu dir {#learn}\n\nBleib nach einem Sieg kurz stehen. Die blauen EXP-Kugeln kommen nach einem Moment von selbst zur Spielfigur. EXP sind Erfahrungspunkte. Sammelst du genug davon, steigt deine Stufe. Damit werden auch Angriff und Verteidigung stärker.\n\nBei einer grünen HP-Heilkugel machst du dich selbst auf den Weg. Nähere dich ihr zum Einsammeln. So füllst du verlorene HP auf. Gegner bewegen sich dabei weiter. Schau dich also zuerst um.\n\n## Schau, wie sich die Kugeln bewegen {#try}\n\nNach den Angriffen folgen in der [Grundübung](lesson:basic) Aufgaben zu EXP- und HP-Heilkugeln. Warte bei den blauen Kugeln kurz und geh bei der grünen selbst hin. Achte beim Einsammeln darauf, wie sich EXP und HP auf dem Bildschirm verändern.\n\nWenn du im Hauptspiel etwas stärker geworden bist, kannst du unter „Spielfigur“ im Pausenmenü deine Stufe und HP nachsehen. [Waffen und Entwicklung](article:combat#growth)",
    "search": [
      "Entwicklung",
      "Stufe",
      "EXP-Kugel",
      "HP-Heilkugel",
      "Heilung",
      "Grundsteuerung"
    ],
    "sourceRevision": "ba8e42e5ec7ea062487b14ee39b1a2764447442a77700f3cfee6024df2fba0d5"
  },
  {
    "id": "growth-use",
    "title": "Welchen Gegner nimmst du dir als Nächstes vor?",
    "source": "## Rechne den Stufenunterschied aus {#learn}\n\nEin normaler Gegner auf deiner Stufe bringt 150 EXP. Liegt er eine Stufe höher, sind es 300. Liegt er eine Stufe niedriger, sind es 100. Derselbe Gegner kann nach deinem nächsten Stufenaufstieg weniger EXP bringen.\n\nEin Boss bringt doppelt so viele EXP wie ein normaler Gegner seiner Stufe. Wenn du schnell EXP sammeln willst, schau bei einem deutlich stärkeren Gegner auch auf deine verbleibenden HP und den Weg zu ihm. Mit Platz für einen Abstecher zu den Heilkugeln erholst du dich womöglich leichter als in einem engen Gang.\n\n## Vergleiche die Belohnungen unter gleichen Bedingungen {#try}\n\nVergleiche erst einen normalen Gegner mit einem Boss derselben Stufe. Wähle danach nur normale Gegner und ändere den Stufenunterschied. [EXP verschiedener Gegner vergleichen](lesson:growth-use)\n\nSelbst bei gleicher Belohnung kann es länger dauern, einem Bossangriff auszuweichen oder zur nächsten Heilkugel zu laufen. Nutze die EXP-Zahl als Anhaltspunkt für die nächste Begegnung.",
    "search": [
      "Entwicklung",
      "Stufenunterschied",
      "EXP",
      "Erfahrungspunkte",
      "Boss",
      "Heilung",
      "Belohnung"
    ],
    "practice": {
      "cases": [
        "Normaler Gegner auf gleicher Stufe",
        "Boss auf gleicher Stufe",
        "Normaler Gegner eine Stufe höher",
        "Normaler Gegner eine Stufe niedriger"
      ],
      "fields": [
        "Stufe der Spielfigur",
        "Stufe des Gegners",
        "EXP"
      ],
      "question": "Wie viele EXP bringt ein Boss im Vergleich zu einem normalen Gegner derselben Stufe?",
      "choices": [
        "Gleich viele",
        "Doppelt so viele",
        "Dreimal so viele"
      ],
      "correct": 1,
      "hint": "Vergleiche zwei Fälle mit gleichen Stufen für Spielfigur und Gegner.",
      "explanation": "Ein normaler Gegner auf derselben Stufe bringt 150 EXP, ein Boss 300 EXP."
    },
    "sourceRevision": "ae7061375af0d24a308fcf5ecbafa4b0eb1cde8924a794469511b284774b0f87"
  },
  {
    "id": "growth-analysis",
    "title": "Auch noch nicht eingesammelte EXP zählen schon mit",
    "source": "## Schätze die EXP für den zweiten Gegner {#try}\n\nAuf Stufe 1 mit 900 EXP besiegst du nacheinander zwei normale Gegner der Stufe 1. Die erste Kugel liegt noch da. Bringt der zweite Gegner ebenfalls 150 EXP? [Reihenfolge und EXP-Berechnung prüfen](lesson:growth-analysis)\n\nDer erste Gegner bringt 150 EXP. Für die nächste Belohnung rechnet das Spiel diese bereits ein. Du hast damit die Grenze von 1.000 EXP überschritten und voraussichtlich Stufe 2 erreicht. Weil der zweite Gegner eine Stufe niedriger liegt, bringt er 100 EXP. Nach dem Einsammeln beider Kugeln zeigt das Spiel Stufe 2 mit 150 EXP an.\n\n## Voraussichtliche und bestätigte Stufe {#learn}\n\nFür die Belohnung eines Gegners rechnet das Spiel auch noch ausstehende EXP aus diesem Abenteuer ein. Die Stufe steigt erst, wenn die EXP tatsächlich gutgeschrieben werden, etwa beim Einsammeln. Was über 1.000 hinausgeht, zählt zur nächsten Stufe.\n\nIm Hauptspiel teilen sich Freies Spiel, Mugen Jigen, reguläres BlockDim und Herausforderung denselben Figurenfortschritt. Ein Stufenaufstieg in der Übung bleibt in der Übung. Achte auch beim Erwachen auf Stufe 1001 oder beim Lesen der [Kampfkraft](article:power-intro#learn) darauf, welche Spielfigur du gerade betrachtest.",
    "search": [
      "ausstehende EXP",
      "Erfahrungspunkte",
      "Stufenaufstieg",
      "gemeinsamer Fortschritt",
      "Erwachen",
      "EXP-Berechnung"
    ],
    "practice": {
      "cases": [
        "Erster Gegner",
        "Zweiter Gegner",
        "Beide EXP-Kugeln eingesammelt"
      ],
      "fields": [
        "Bestätigte Stufe",
        "Voraussichtliche Stufe",
        "EXP für diesen Gegner",
        "EXP nach dem Einsammeln"
      ],
      "question": "Wie viele EXP bringt der zweite Gegner, wenn du die erste Kugel noch nicht eingesammelt hast?",
      "choices": [
        "100 EXP",
        "150 EXP",
        "300 EXP"
      ],
      "correct": 0,
      "hint": "Berechne deine voraussichtliche Stufe mit den EXP des ersten Gegners.",
      "explanation": "Mit den erwarteten 150 EXP ergibt sich Stufe 2. Der zweite normale Gegner liegt damit eine Stufe niedriger und bringt 100 EXP."
    },
    "sourceRevision": "cd614c22700eaba83ac8f5620dec5178215fb6b8425e809d6ce641b45a3f6026"
  },
  {
    "id": "explore-intro",
    "title": "Vor der nächsten Ecke ein Blick auf die Karte",
    "source": "## Finde deinen Standort {#learn}\n\nNach zwei ähnlichen Ecken kann man schon einmal die Orientierung verlieren. Finde die Markierung der Spielfigur oben rechts auf der Minikarte und schau dir die nahen Wände und Gänge an. Für mehr Überblick öffnest du im Pausenmenü unter „Karte“ die Gesamtkarte.\n\nWenn du das Gelände in Ruhe ansehen willst, wähle vor dem Aufbruch in Freies Spiel oder BlockDim den Erkundungsmodus. Dort gibt es keine Gegner. Geh an einer Abzweigung ein Stück weiter und sieh nach, welcher Teil der Karte dazukommt.\n\n## Mit der Karte zur Treppe {#try}\n\nIn der zweiten Hälfte der [Grundübung](lesson:basic) öffnest du die Gesamtkarte und gehst danach zur Treppe. Die Bedienung steht auch unter [Karte in der Grundsteuerung](article:basic-controls#map). Wenn du eine Ebene weiter bist, vergleiche den Standort und den sichtbaren Bereich mit denen auf der vorigen Ebene.",
    "search": [
      "Minikarte",
      "Gesamtkarte",
      "Standort",
      "Treppe",
      "Erkundungsmodus",
      "Grundsteuerung"
    ],
    "sourceRevision": "1110f7c796738d66912ef47535665fd3691813c7f53cfc48733949e005432568"
  },
  {
    "id": "explore-use",
    "title": "Die Treppe ist nah. Wo geht es zur Öffnung?",
    "source": "## Luftlinie und begehbaren Weg vergleichen {#try}\n\nSelbst wenn die Treppe gleich hinter einer Wand liegt, führt dein Weg vielleicht erst um die Ecke. Wähle in [Schritte für den Umweg vergleichen](lesson:explore-use) den geraden Gang und den Gang mit einem Hindernis in der Mitte. Vergleiche die kleinste Schrittzahl. Schätze zuerst, wie viele Schritte du für das Ausweichen und die Rückkehr in dieselbe Reihe brauchst.\n\nDie Gesamtkarte im Hauptspiel lässt sich vergrößern. Unter „Details“ kannst du den ausgewählten Ort ansehen. Zoome bei Bedarf an deinem Standort heran und suche gleichzeitig nach offenen Gängen und der Treppenmarkierung.\n\n## Die Routenanzeige der Minikarte nutzen {#learn}\n\nIn den Einstellungen kannst du die Minikartenanzeige für Gegner und Routen sowie die Route zur Treppe wählen. Die Treppenroute erscheint, sobald du die Treppe benutzen kannst. Wenn sie fehlt, schau nach Gegnern und nach dem Ziel der Ebene.\n\nAuf einer gewöhnlichen Kampfebene musst du die Gegner besiegen. Auf einer Ebene mit einem besonderen Ziel gilt dieses Ziel. Das Umschalten der Routenanzeige ändert keine dieser Bedingungen. [So benutzt du Treppen](article:exploration#stairs)",
    "search": [
      "Treppe",
      "kürzester Weg",
      "Routenanzeige",
      "Zoom",
      "Details",
      "Wand",
      "Karte"
    ],
    "practice": {
      "cases": [
        "Freier gerader Gang",
        "Umweg um eine Wand"
      ],
      "fields": [
        "Wenigste Schritte bis zum Ziel"
      ],
      "question": "Wie viele Schritte braucht der kürzeste Weg um die Wand?",
      "choices": [
        "4 Schritte",
        "5 Schritte",
        "6 Schritte"
      ],
      "correct": 2,
      "hint": "Zähle die zusätzlichen Schritte nach oben oder unten, die dich um die Wand führen.",
      "explanation": "Der direkte Weg ist blockiert. Zu den 4 geraden Schritten kommen 2 dazu. Das ergibt 6."
    },
    "sourceRevision": "e22af9f340662c36eef670398184f70afeff839017f8a5d95a01ed4fe979a068"
  },
  {
    "id": "explore-analysis",
    "title": "Welche Bodenfelder zählen für den Erkundungsgrad?",
    "source": "## Entdeckte Felder als Anteil lesen {#learn}\n\nBei 12 entdeckten und 20 berücksichtigten Bodenfeldern beträgt der Erkundungsgrad 60 %. Das Spiel teilt entdeckte Felder im ausgewerteten Bereich durch alle Felder dieses Bereichs und rundet den Prozentsatz auf eine ganze Zahl. Im Zähler liegen nur entdeckte Felder.\n\nWenn die Ebene einen erreichbaren Bodenbereich vorgibt, bestimmt dessen Anteil im Zielgelände den Nenner. Fehlt eine Bereichsvorgabe, zählen alle Bodenfelder der Karte. Auch eine weitläufige Kulisse verrät dir den Nenner nicht.\n\n## Entdecken und Erreichen untersuchen {#try}\n\n[Gelände und Wegbedingungen untersuchen](lesson:explore-analysis). Vergleiche einen geschlossenen Durchgang mit demselben geöffneten Durchgang. Überlege, welche Felder du vom Start erreichst und wie viele Schritte das Ziel entfernt ist. Die begehbaren Felder der Vergleichskarte sind eine andere Größe als die bereits entdeckten Felder im Erkundungsgrad des Spiels.\n\nDer Erkundungsgrad gibt an, wie viel du gesehen hast. Ob du bis 100 % warten musst, hängt vom Ziel der Ebene und vom Zustand der Treppe ab. [Wie Schritte gezählt werden](article:maze-analysis#learn)",
    "search": [
      "Erkundungsgrad",
      "entdeckt",
      "erreichbar",
      "Zielbereich",
      "Nenner",
      "Gesamtkarte",
      "Rundung"
    ],
    "practice": {
      "cases": [
        "Wand in der Mitte geschlossen",
        "Wand in der Mitte geöffnet"
      ],
      "fields": [
        "Erreichbare Bodenfelder",
        "Wenigste Schritte"
      ],
      "question": "Sind vom Start aus 9 Felder erreichbar, wenn die Mitte offen ist?",
      "choices": [
        "Ja, 9 Felder",
        "Höchstens 4 Felder",
        "Höchstens 8 Felder"
      ],
      "correct": 0,
      "hint": "Mit der Öffnung erreichst du den Boden rechts und das Feld der früheren Wand.",
      "explanation": "Geschlossen sind links 4 Felder erreichbar. Offen kommen rechts 4 und in der Mitte 1 dazu."
    },
    "sourceRevision": "0a3d96afb2ae9472219ddb80f8a1c5215816ce2f6775ac1c881c6c67a98ab6aa"
  },
  {
    "id": "challenge-play-intro",
    "title": "Vom Anfängerwald ins Verlies",
    "source": "## Die Verliesdetails vor dem Start lesen {#learn}\n\nÖffne im Titelmenü unter „Spielen“ die „Herausforderung“. Wähle in der „Welt der Natur (Welt A)“ den „Anfängerwald“. Nach dem Auswählen zeigen die Details die empfohlene Stufe und die Zahl der Ebenen an. Die Empfehlung hilft einzuschätzen, wie stark die Gegner sind.\n\nDu startest mit der Spielfigur, die du im Hauptspiel entwickelt hast. Für einen ersten Rundgang ist ein Verlies mit niedriger empfohlener Stufe gut geeignet. Du kannst vor jedem Aufbruch die Details ansehen.\n\n## Die erste und letzte Ebene vergleichen {#try}\n\n[Ebenen im Anfängerwald vergleichen](lesson:challenge-play-intro). Lies die Bedingungen der Ebene am Eingang und der letzten Ebene. Der Wald hat 10 Ebenen. Am Ende wartet der Boss. Für den Vergleich brauchst du das Abenteuer im Hauptspiel nicht zu starten. [Herausforderung auswählen](article:challenge#select)",
    "search": [
      "Herausforderung",
      "Welt der Natur",
      "Welt A",
      "Anfängerwald",
      "empfohlene Stufe",
      "Aufbruch"
    ],
    "practice": {
      "cases": [
        "Anfängerwald 1F",
        "Anfängerwald 10F"
      ],
      "fields": [
        "Aktuelle Ebene",
        "Ebenen insgesamt",
        "Boss",
        "Gegnerstufe"
      ],
      "question": "Auf welcher Ebene des Anfängerwalds wartet der Boss?",
      "choices": [
        "1F",
        "10F",
        "25F"
      ],
      "correct": 1,
      "hint": "Achte auf die Zahl der Ebenen und darauf, wo ein Boss steht.",
      "explanation": "Der Wald hat 10 Ebenen. Auf 10F wartet der Boss der Stufe 15."
    },
    "sourceRevision": "77b6fd46bd1b8e2f29da2886aa19df69b03f4aa7af45426afe22d3ce9434fb70"
  },
  {
    "id": "challenge-play-use",
    "title": "Ebenennummern in regulären und gemischten Verliesen",
    "source": "## Orientiere dich an der Nummer der Herausforderung {#learn}\n\nEin reguläres Verlies nutzt eine Generierung, die zu seinem Typ passt. In einem gemischten Verlies wird beim Weitergehen unter aktiven Generatoren und Welten ausgelost. Hat die gezogene Welt mehrere Ebenen, dient eine davon als Gelände für die Herausforderung. Die Ebenennummer der ursprünglichen Welt kann also von der Nummer deiner Herausforderung abweichen.\n\nWenn du ein Verlies fortsetzen willst, achte bei der Weltenauswahl auf den Namen des Verlieses und auf die Ebene der Herausforderung. Auch mit der gemeinsamen Spielfigur bleiben Fortschritt und Abschlussverlauf der Herausforderung in einem eigenen Speicherbereich.\n\n## Welche Nummer zeigt welche Ebene? {#try}\n\n[Ebenenbedingungen der Herausforderung vergleichen](lesson:challenge-play-use). Vergleiche den regulären und den gemischten Fall aus Welt A und überlege, wie ihr Gelände gewählt wird. Der Vergleich zeigt die Ebene der Herausforderung. Wenn ein gemischter Dungeon im Hauptspiel auch die Ebene der ursprünglichen Welt anzeigt, prüfe, welche Nummer zum Fortsetzen zählt.\n\nDie Farben greifen das Thema der gewählten Herausforderungswelt auf. Für Gänge und Gegner schau zusätzlich in die Verliesdetails und ins tatsächliche Gelände. [Reguläre und gemischte Verliese](article:challenge#layouts)",
    "search": [
      "Herausforderung",
      "regulär",
      "gemischt",
      "innere Ebene",
      "äußere Ebene",
      "Fortsetzen",
      "Spielstand"
    ],
    "practice": {
      "cases": [
        "Anfängerwald 1F",
        "Turm des Untergangs 1F"
      ],
      "fields": [
        "Verliestyp",
        "Aktuelle Ebene",
        "Ebenen insgesamt"
      ],
      "question": "In welchem Verlies wird der Besuchsort aus einer anderen Welt ausgelost?",
      "choices": [
        "Anfängerwald",
        "Turm des Untergangs",
        "In beiden gleich"
      ],
      "correct": 1,
      "hint": "Unterscheide in den Details reguläre und gemischte Verliese.",
      "explanation": "Der Turm des Untergangs ist gemischt. Bei beiden 1F-Ebenen zählt zum Fortsetzen die Ebene der Herausforderung."
    },
    "sourceRevision": "5713ee80d006ea55dbbc95f79bdc47f6495cdee11198fd2c1ed66195893ed7d9"
  },
  {
    "id": "challenge-play-analysis",
    "title": "Was fehlt nach dem Boss noch zum Abschluss?",
    "source": "## Die letzten Ebenen vergleichen {#learn}\n\nIn den Welten A bis J gibt es je 10 Verliese, in Welt X eins. Zusammen sind es 101. Die Verliese A bis J enden auf 10F, das in X auf 25F. Der letzte Boss im Anfängerwald aus A hat Stufe 15. In Welt X hat die letzte Ebene die Grundstufe 1025 und der Boss Stufe 1054.\n\nFür einen Abschluss besiegst du alle vorgesehenen Gegner und auf der letzten Ebene auch den Boss. Dann musst du lebend auf die geöffnete Treppe treten. Erst wenn die übrigen EXP gutgeschrieben sind, wird der Abschluss vermerkt. Wenn du direkt nach dem Boss aufgehört hast, speichere und prüfe nach dem Fortsetzen den Weg zur Treppe.\n\n## Vier Momente nach dem Bosskampf {#try}\n\n[Prüfe, wann der Abschluss zählt](lesson:challenge-play-analysis). Der Boss auf der letzten Ebene des Anfängerwalds ist besiegt. Vergleiche vier Situationen. Du bist noch von der Treppe entfernt, stehst mit 0 HP auf der Treppe, erreichst sie lebend mit offenen EXP oder hast die EXP bereits gutgeschrieben bekommen. Wann steigt der Zähler? Schau in den Übungsergebnissen nach.\n\nEin gemischtes Verlies prüft die aktive Mod-Zusammenstellung, bevor es einen ausgelosten Besuch wiederherstellt. Wenn eine Änderung verlangt, den Zwischenstand zu verwerfen, kontrolliere zuerst den betroffenen Spielstand. Alte Formate mit eigener Figurenentwicklung können ihre Abschlussdaten übernehmen und danach neu starten. [Herausforderung fortsetzen](article:challenge#resume)",
    "search": [
      "Herausforderung",
      "Boss",
      "Abschlussbedingungen",
      "Treppe",
      "alle Gegner",
      "Welt X",
      "Speicherkompatibilität"
    ],
    "practice": {
      "cases": [
        "Von der Treppe entfernt",
        "Mit 0 HP auf der Treppe",
        "Treppe erreicht, EXP offen",
        "Treppe erreicht, EXP gutgeschrieben"
      ],
      "fields": [
        "Figur am Leben",
        "Geöffnete Treppe lebend erreicht",
        "Offene EXP",
        "Anzahl der Abschlüsse"
      ],
      "question": "Wann steigt der Zähler in der Übung nach dem Bosskampf?",
      "choices": [
        "Wenn die Figur von der Treppe entfernt ist",
        "Wenn die Figur lebend auf der Treppe steht und EXP noch offen sind",
        "Wenn die Figur lebend auf der Treppe steht und die EXP gutgeschrieben sind"
      ],
      "correct": 2,
      "hint": "Prüfe, ob die Figur lebt, die geöffnete Treppe erreicht hat und noch EXP offen sind.",
      "explanation": "Der Zähler steigt auf 1, wenn die Figur lebend die geöffnete Treppe erreicht und die übrigen EXP gutgeschrieben wurden. Der Sieg über den Boss allein ändert den Zähler nicht."
    },
    "sourceRevision": "f4d994e3da55c02ca8d389b76c3f7b2a5a09dc14ab02cd0be046095ff8b6097e"
  },
  {
    "id": "generation-intro",
    "title": "Welches Gelände möchtest du heute erkunden?",
    "source": "## Entscheide nach der Kartenform {#try}\n\nKleine Räume mit Gängen, eine gewundene Höhle oder ein Labyrinth mit schmalen Wegen. Worauf hast du Lust? [Beispiele für die Generierungsarten vergleichen](lesson:generation-intro) zeigt dir kleine Karten. Suche Abzweigungen und Stellen, an denen du lange geradeaus gehen kannst.\n\n## Das erste Ziel wählen {#learn}\n\nÖffne im Titelmenü unter „Spielen“ das „Freie Spiel“. Dort wählst du Welt, Verlies und Generierung. Die Generierung legt fest, wie das Gelände entsteht. Aktiviere vor dem Aufbruch den Erkundungsmodus für einen ruhigen Rundgang. Für Kämpfe lässt du ihn ausgeschaltet.\n\nWenn noch ein Freies Spiel läuft, findest du unter „Fortsetzen“ das Ziel und die Ebene. Warnt die Bestätigung beim Neustart vor Änderungen an deinem Zwischenstand, kontrolliere zuerst, welches Abenteuer du behalten möchtest. [Im Freien Spiel aufbrechen](article:free-play#depart)",
    "search": [
      "Freies Spiel",
      "Generierung",
      "Gelände",
      "Räume",
      "Höhle",
      "Labyrinth",
      "Erkundungsmodus"
    ],
    "practice": {
      "cases": [
        "Räume und Gänge",
        "Höhle",
        "Labyrinth"
      ],
      "fields": [
        "Generierungsart",
        "Seed",
        "Karte",
        "Erreichbarer Boden"
      ]
    },
    "sourceRevision": "9503c6a684f41bfb28a21e3e3132aa18b4e915c8007070e0ad57240b72f8596d"
  },
  {
    "id": "generation-use",
    "title": "Gewichte die Kandidaten und notiere den Seed",
    "source": "## Wähle Gelände für die Auslosung {#learn}\n\nIn der erweiterten Generierung des Freien Spiels kannst du Kandidaten, ihre Gewichte und Lesezeichen verwalten. Die Gewichte reichen von 0 bis 10. Mit 0 fällt ein Kandidat aus dieser Auslosung heraus. Prüfe eine Kombination, die du öfter verwendest, und speichere sie als Lesezeichen.\n\nFür dasselbe Gelände brauchst du dieselbe Größe, Generierungsart, denselben Seed und dieselben Mods. Der Seed ist die Zahl, mit der die Generierung beginnt. Ändere Kandidaten oder Gewichte, und die Auslosung kann auch mit demselben Seed ein anderes Verfahren wählen.\n\n## Ändere die Gewichte und behalte den Seed {#try}\n\n[Gewichte mit demselben Seed vergleichen](lesson:generation-use). Mit Seed 27 kommen zwei Verfahren in die Auslosung, verbundene Räume und Höhle. Starte mit Gewicht 3 für beide und erhöhe dann nur die Höhle auf 7. Der Anteil der verbundenen Räume sinkt von 3÷6 auf 3÷10. Was ändert sich bei dieser Auslosung? Setze die verbundenen Räume zum Schluss auf 0, damit sie aus der Auslosung fallen.\n\nUm die Methoden von WorldGen zu vergleichen, öffne auf dem Titelbildschirm „Sonstiges“ → „Meine Welten“ → „Mit einer generierten Welt beginnen“ → „Forschungslabor“. Bei Fantasy Realms lohnt der Blick darauf, welche Welten fest vorliegen und welche aus Einstellungen erzeugt werden. [Gelände beim Erstellen neu generieren](article:workshop#regenerate)",
    "search": [
      "erweiterte Generierung",
      "Kandidat",
      "Gewichtung",
      "Lesezeichen",
      "Geografie",
      "WorldGen",
      "Fantasy Realms",
      "Generierung",
      "Forschungslabor",
      "Research Lab"
    ],
    "practice": {
      "cases": [
        "Beide Gewichte auf 3",
        "Nur die Höhle auf 7",
        "Verbundene Räume auf 0"
      ],
      "fields": [
        "Gewicht der verbundenen Räume",
        "Gewicht der Höhle",
        "Seed der Auslosung",
        "Ausgelostes Verfahren"
      ],
      "question": "Lass das Gewicht der verbundenen Räume bei 3 und erhöhe das der Höhle von 3 auf 7. Welches Verfahren ergibt die Auslosung mit Seed 27?",
      "choices": [
        "Verbundene Räume",
        "Höhle",
        "Keines der beiden"
      ],
      "correct": 1,
      "hint": "Der Seed bleibt gleich, aber der Anteil der verbundenen Räume sinkt von 3÷6 auf 3÷10.",
      "explanation": "Bei zweimal 3 ergeben sich in dieser Auslosung verbundene Räume, bei 3 und 7 eine Höhle. Mit Gewicht 0 scheiden die verbundenen Räume aus und nur die Höhle bleibt."
    },
    "sourceRevision": "6db25b994bc2b25c5c2dbb440c209a7766d5f1fe42e2d31da0f5c28d63ee4221"
  },
  {
    "id": "generation-analysis",
    "title": "Was muss für dasselbe Gelände gleich bleiben?",
    "source": "## Auch Version und Kandidaten festhalten {#learn}\n\nDerselbe Seed führt zu einem anderen Gelände, wenn ein anderes Verfahren die Zahl verarbeitet. Realm 1.1 und 1.2 aus Fantasy Realms sind ein Beispiel. Beim Öffnen eines alten Spielstands gleicht das Spiel die damaligen Pakete ab. Für einen Neustart verwendet es die aktuelle Zusammenstellung.\n\nBei älteren Generatoren kann die Kompatibilitätsschicht Wasser, Lava oder andere Effekte ergänzen. Ob eine Stelle begehbar ist oder Schaden verursacht, geht aus der Dekoration allein nicht hervor. In manchen Fällen bleiben Gelände, Kollision und Kampfregeln erhalten und nur die Darstellung kommt dazu.\n\n## Eine Bedingung nach der anderen ändern {#try}\n\n[Reproduktion und Verfahrenswechsel untersuchen](lesson:generation-analysis). Erzeuge dieselbe kleine Karte noch einmal und vergleiche Wände und Gänge. Wechsle anschließend nur das Verfahren. Wenn du im WorldGen Biome und Geografie untersuchst, halte auch Gelände, Rezept und ausgeführte Version fest.\n\nIm Forschungslabor kannst du Algorithmen, Verarbeitungsschritte und Geografie untersuchen. Ein Ergebnis im eigenen Projekt auszuprobieren und zu einer geprüften MME-Welt aufzubrechen sind verschiedene Wege. [Welten und Voraussetzungen](article:generated-worlds#select)",
    "search": [
      "Reproduzierbarkeit",
      "Generierungsart",
      "Mod-Zusammenstellung",
      "Version",
      "Biom",
      "Fantasy Realms",
      "alte Generatoren",
      "Kollision"
    ],
    "practice": {
      "cases": [
        "Labyrinth mit gleichen Eingaben erzeugen",
        "Höhle mit demselben Seed erzeugen"
      ],
      "fields": [
        "Generierungsart",
        "Seed",
        "Karte",
        "Erreichbarer Boden"
      ],
      "question": "Liegen Wände und Gänge bei gleichem Seed in Labyrinth und Höhle übereinander?",
      "choices": [
        "Alles liegt übereinander",
        "Mit dem Verfahren ändert sich die Anordnung",
        "Die Karte wird immer spiegelsymmetrisch"
      ],
      "correct": 1,
      "hint": "Halte Größe und Seed gleich. Welche Bedingung hast du geändert?",
      "explanation": "In diesem Beispiel ändert das Verfahren die Anordnung. Bei gleichem Verfahren und gleichen Eingaben lässt sie sich wiederherstellen."
    },
    "sourceRevision": "45d375e1478ea821658349967679a588e5028694baf859155d1969fc8543b6da"
  },
  {
    "id": "world-visits-intro",
    "title": "Heute eine Welt wählen oder viele bereisen",
    "source": "## Vor dem Aufbruch {#learn}\n\nWenn du selbst eine Gegend aussuchen willst, öffne „MME“ unter „Spielen“. Bei der direkten Weltwahl kannst du nach Namen oder Kategorie suchen. Mit der Zufallsauswahl lässt du das Ziel anhand deines gewünschten Themas oder der Geografie bestimmen.\n\nIn Mugen Jigen besuchst du unterwegs andere Welten. Hat die ausgeloste Welt mehrere Ebenen, findet der Besuch auf einer ihrer spielbaren Ebenen statt. Die Anzeige zeigt dir die erreichte Ebene in Mugen Jigen und die Ebene, die du in der ursprünglichen Welt gerade besuchst.\n\n## Zwei Ebenennummern lesen {#try}\n\n[Anzeigen für Weltbesuche vergleichen](lesson:world-visits-intro). Unterscheide in den Beispielen den Fortschritt in Mugen Jigen von der Ebene in der besuchten Welt. Bei einer direkten MME-Reise hilft dir die Ebenenstruktur der gewählten Welt vor dem Aufbruch. [Welten in Mugen Jigen bereisen](article:mugen-jigen#visits)",
    "search": [
      "MME",
      "Mugen Jigen",
      "Welt",
      "Zufallsauswahl",
      "Welt auswählen",
      "äußere Ebene",
      "innere Ebene"
    ],
    "practice": {
      "cases": [
        "Welt direkt wählen",
        "Welt in Mugen Jigen besuchen"
      ],
      "fields": [
        "Äußere Ebene",
        "Ebene der ursprünglichen Welt"
      ],
      "question": "Wofür steht 120F in „Mugen Jigen 120F / Ursprungswelt 2F/3F“?",
      "choices": [
        "Fortschritt innerhalb der besuchten Welt",
        "Fortschritt in Mugen Jigen",
        "Anzahl der Ebenen der Welt"
      ],
      "correct": 1,
      "hint": "Steht 120F neben Mugen Jigen oder neben der Ursprungswelt?",
      "explanation": "120F ist dein Fortschritt in Mugen Jigen. In der Ursprungswelt besuchst du 2F von 3 Ebenen."
    },
    "sourceRevision": "257f14c4e26da7bd11345c214c2808dbbdb839d5230a70d7e06cba24c91cf556"
  },
  {
    "id": "world-visits-use",
    "title": "Die Zufallsauswahl auf passende Welten begrenzen",
    "source": "## Geografie oder Thema vorgeben? {#try}\n\n[Die Bedingungen der Zufallsauswahl vergleichen](lesson:world-visits-use). Verwende denselben Seed und beobachte eine Auslosung mit festem Thema und eine mit fester Geografie. Lies an den Ergebnissen ab, welche Bedingung jeweils vorgegeben war. Der Vergleich ändert dein echtes Reiseziel nicht.\n\nTheme Random sucht innerhalb eines gewählten Themas. Geography Random geht von der gewählten Geografie aus. Bei Mega Discovery überlässt du beides der Auslosung. Mega Chaos verwendet eine eigene Auswahl.\n\n## Vor dem Aufbruch Voraussetzungen prüfen {#learn}\n\nBei der direkten Weltwahl zeigen die Details Geografie, Leistungsbedarf und erforderliche Mods. Aufwendige und experimentelle Welten kannst du in die Auslosung aufnehmen. Fehlt passendes Gelände oder ein erforderlicher Mod, zeigt das Spiel den Grund an, warum die Welt nicht geöffnet werden kann.\n\nWenn du das Ziel im Freien Spiel verwenden möchtest, übernimm es dorthin. Angefangene MME-Abenteuer findest du in der Speicherverwaltung. Prüfe die benötigten Mods und den ausgewählten Spielstand, bevor du einen unzugänglichen Stand verwirfst. [MME-Spielstände verwalten](article:generated-worlds#resume)",
    "search": [
      "MME",
      "Thema",
      "Geografie",
      "Theme Random",
      "Geography Random",
      "Leistung",
      "Freies Spiel"
    ],
    "practice": {
      "cases": [
        "Theme Random",
        "Geography Random"
      ],
      "fields": [
        "Verfahren",
        "Thema",
        "Geografie",
        "Welt"
      ],
      "question": "Bei welchem Verfahren legst du vor der Auslosung die Geografie fest?",
      "choices": [
        "Theme Random",
        "Geography Random",
        "Bei beiden gleich"
      ],
      "correct": 1,
      "hint": "Achte darauf, was bei jedem Verfahren zuerst ausgewählt wurde.",
      "explanation": "Bei Theme Random gibst du ein Thema vor. Bei Geography Random gibst du die Geografie vor."
    },
    "sourceRevision": "1dbbb90a7972a0a4c72d319d018334da8521be178cbdc143deb2487aae33c6a7"
  },
  {
    "id": "world-visits-analysis",
    "title": "Besuche auslosen und später fortsetzen",
    "source": "## Wie Mugen Jigen auslost {#learn}\n\nMugen Jigen teilt ausführbare Kandidaten in Erlebnisgruppen ein. Dazu zählen eingebaute Generatoren und Mods, ältere Generatoren, Biome, Rezepte, Fantasy Realms, WorldGen 4.5 und MME. Es wählt zunächst gleichmäßig unter verfügbaren Gruppen, dann unter ihren Kandidaten und schließlich unter den inneren Ebenen.\n\nUnterschiedliche Namen oder Anzeigen für denselben Ablauf zählen zusammen als ein Kandidat. Die MME-Auslosung für eine einzelne Reise verwendet die dort gewählten Bedingungen wie Thema und Geografie. Dafür gleicht sie auch den Auslieferungskatalog und die mit der aktuellen Zusammenstellung verfügbaren Ziele ab.\n\n## Nach einer Änderung fortsetzen {#try}\n\n[Äußeren Fortschritt und Besuchsbedingungen vergleichen](lesson:world-visits-analysis). Die Übung berechnet die Startetage für zwei vorbereitete Spielstände. Änderst du im Hauptspiel die Mods mitten in 120F, beginnst du dieselbe Ebene mit einem neuen Besuch. Hast du 120F abgeschlossen, beginnt die nächste äußere Ebene mit einem neuen Besuch. Erreichter Fortschritt und Entwicklung der Spielfigur bleiben in beiden Fällen erhalten.\n\nGibt es einen älteren Speicherplatz für Mugen Jigen, prüfe Format und Ebenennummer auf dem Bildschirm. Werden zusätzliche Sonderverliese angeboten, haben sie den zu ihrem Ziel gehörigen Speicherplatz. Unter [Mods und Spielstände](article:mods#saves) findest du erforderliche MME-Mods und den Umgang mit einem isolierten Spielstand.",
    "search": [
      "Mugen Jigen",
      "Auslosung",
      "innere Ebene",
      "Fortsetzen",
      "Mod-Zusammenstellung",
      "CLEAR",
      "Isolation",
      "Sonderverliese"
    ],
    "practice": {
      "cases": [
        "Laufender Besuch auf 120F",
        "Abgeschlossene Ebene 120F"
      ],
      "fields": [
        "Gespeicherte äußere Ebene",
        "Startebene nach Änderung"
      ],
      "question": "Für welche Ebene wird nach Abschluss von 120F und einer Mod-Änderung ein neuer Besuch erzeugt?",
      "choices": [
        "119F",
        "120F",
        "121F"
      ],
      "correct": 2,
      "hint": "Das Ergebnis des Besuchs auf 120F ist bereits gespeichert.",
      "explanation": "Nach dem Abschluss geht es auf 121F weiter. Eine Änderung mitten in 120F startet den Besuch auf 120F neu."
    },
    "sourceRevision": "dea967403cd3caf3b9f794500d92e544050509cc6ce82aad00b50d27d9a13730"
  },
  {
    "id": "block-combine-intro",
    "title": "Vier Bausteine für ein Verlies",
    "source": "## Einen Block austauschen {#try}\n\n[Blöcke in BlockDim kombinieren](lesson:block-dim). Wähle für jedes der vier Felder einen Eintrag. Ändere nur 1st und öffne die Kombinationsdetails. Aus derselben Dimension kann ein anderes Verlies entstehen. Was fällt dir zuerst auf: die Stufe, die Tiefe oder die möglichen Geländearten?\n\n## Was die vier Felder bestimmen {#learn}\n\nDie Dimension liefert die Grundstufe. Die Blöcke 1st, 2nd und 3rd können die Stufe, die Größe und die Tiefe verändern. Ihre Generierungsarten beeinflussen ebenfalls, welche Ebenen entstehen können.\n\nNESTED stellst du getrennt ein. Lass die Dimension und die drei Blöcke gleich und ändere NESTED. Dann siehst du, wie sich die Stufe verschiebt. Wenn du loslegen möchtest, findest du hier die [Aufbruchsschritte für BlockDim](article:block-dim#launch).",
    "search": [
      "BlockDim",
      "Dimension",
      "1st",
      "2nd",
      "3rd",
      "NESTED",
      "Kombinationsdetails"
    ],
    "sourceRevision": "66e0db0ef3ecec5c6a2f6bd86bdeb3e9961f1b946d74c703e303074a8e77f191"
  },
  {
    "id": "block-combine-use",
    "title": "Vor dem Aufbruch die passende Auslosung wählen",
    "source": "## Was möchtest du als Nächstes festlegen? {#learn}\n\nBei der bedingten Kombinationsauslosung kannst du eine Summe für die Stufenboni der drei Blöcke vorgeben. Das ist praktisch, wenn du dieselbe Dimension behalten und anderes Gelände ausprobieren willst. Bei der gleichmäßigen Auslosung haben die Kandidaten in jedem Feld dieselbe Wahrscheinlichkeit. Die Kombinationsdetails kannst du in beiden Fällen vor dem Aufbruch ansehen.\n\nWenn du gleich in ein Verlies nahe deiner aktuellen Stufe möchtest, starte die Auslosung nach Figurenstufe. Das Spiel wählt zuerst NESTED und den Dimensionsbereich und sucht darin eine passende Kombination. Diese Aktion startet das Abenteuer.\n\n## Was sich bei gleichem Ziel verändert {#try}\n\n[Die Boni der drei Blöcke vergleichen](lesson:block-combine-use). Lass Dimension und NESTED gleich und vergleiche die einzelnen Boni, die Kombinationsstufe und die Generierungsarten. Suche zwei Kombinationen, die bei gleicher Stufe anderes Gelände liefern.\n\nIn Verlauf und Speicherung findest du bisherige Aufbrüche und Lesezeichen. Du kannst eine Kombination schon vor dem Aufbruch als Lesezeichen ablegen und sie später wiederherstellen. Fehlt ein benötigter Mod, installiere das angezeigte Paket oder wechsle zu einem anderen Kandidaten. [Verlauf und erneuter Aufbruch](article:block-dim#launch)",
    "search": [
      "bedingte Auslosung",
      "gleiche Wahrscheinlichkeit",
      "Stufenbonus",
      "aktuelle Stufe",
      "bevorzugte Typen",
      "Verlauf und Speicherung",
      "Auswahl wiederherstellen"
    ],
    "practice": {
      "cases": [
        "Block „Vergessen“",
        "Block „Rostfarbene Allee“"
      ],
      "fields": [
        "Summe der Stufenboni",
        "Kombinationsstufe",
        "Generierungsarten",
        "Tiefe"
      ],
      "question": "Was ändert sich, wenn Dimension A und NESTED 1 gleich bleiben und du nur 1st austauschst?",
      "choices": [
        "Nur die Kombinationsstufe",
        "Mögliche Geländearten und Tiefe",
        "Nichts"
      ],
      "correct": 1,
      "hint": "Der Stufenbonus der beiden 1st-Blöcke ist jeweils 0.",
      "explanation": "Die Kombinationsstufe bleibt 1. Die möglichen Geländearten ändern sich und die Tiefe sinkt von 3 auf 2."
    },
    "sourceRevision": "5b74e4f11b45ebb3643225220fe9318f5acc352f36042549b9880f843472fe57"
  },
  {
    "id": "block-combine-analysis",
    "title": "Die Auslosung an der Grenze zwischen Stufe 2600 und 2601",
    "source": "## Kombination und Suche getrennt berechnen {#learn}\n\nDie angezeigte Stufe ergibt sich aus Grundstufe der Dimension + Summe der drei Boni + 2600 × (NESTED−1). Werte unter 1 werden auf 1 gesetzt. Die Tiefe ist 1 plus die Summe der drei Tiefenboni, begrenzt auf 1 bis 15. Falls in diesem Bereich keine Bossebene vorgegeben ist, wartet der Boss ganz unten. Doppelte Generierungsarten zählen einmal.\n\nBei der Auslosung nach aktueller Stufe fällt Stufe 2600 im Standard auf NESTED 1 und Dimension Z. Stufe 2601 fällt auf NESTED 2 und Dimension A. Innerhalb dieses Bereichs sucht das Spiel den kleinsten absoluten Abstand zwischen Figurenstufe und Kombinationsstufe vor der Untergrenze. Es sortiert die Summen aus 2nd und 3rd. Zu jedem 1st-Block prüft es die Summe knapp unter und die knapp über dem verbleibenden Ziel. Eine davon liegt am nächsten. So ergibt sich derselbe Mindestabstand wie beim Durchsuchen aller Kombinationen im gewählten Bereich. Haben mehrere Blöcke denselben Bonus, zählt auch die Zahl ihrer Kombinationen bei der Auslosung.\n\n## Erst vorhersagen, dann die Grenze überqueren {#try}\n\n[Die Stufengrenze prüfen](lesson:block-combine-analysis). Probiere die Figurenstufen 2600 und 2601 mit derselben Auslosung wie bei „Für aktuelles Level auslosen und starten“. Für den Vergleich verwendet die Übung in beiden Fällen dieselbe Zufallszahl. Du wählst die Figurenstufe. Die ersten beiden Ergebnisse zeigen das ausgeloste NESTED und die Dimension. Deine Spielfigur und deine Spielstände bleiben unverändert.\n\nDie übrigen vier Ergebnisse stammen aus einer manuellen Kombination. Übernimm das ausgeloste NESTED und behalte Standarddimension A und die drei Blöcke „Vergessen“, „Ölfilmboden“ und „Waldmeer“ bei. Alle drei Stufenboni sind 0. Bei NESTED 1 ergibt die Kombination in Dimension A Stufe 1. Was ergibt sich bei NESTED 2? Die Tiefe bleibt bei 3, der Boss auf Ebene 3. Weil alle vier Auswahl-IDs gleich bleiben, ändert sich auch der Standard-Seed nicht.",
    "search": [
      "Kombinationsformel",
      "Absolutbetrag",
      "Stufe 2600",
      "Stufe 2601",
      "Dimension Z",
      "Bossebene",
      "Seed"
    ],
    "practice": {
      "cases": [
        "Figurenstufe 2600",
        "Figurenstufe 2601"
      ],
      "fields": [
        "Ausgelostes NESTED",
        "Ausgeloste Dimension",
        "Kombinationsstufe in Dimension A",
        "Tiefe der manuellen Kombination",
        "Bossebene der manuellen Kombination",
        "Standard-Seed der manuellen Kombination"
      ],
      "question": "Welcher Bereich wird bei Figurenstufe 2601 ausgelost und welche Stufe ergibt die manuelle Kombination in Dimension A mit diesem NESTED?",
      "choices": [
        "NESTED 2, Dimension Z / Kombinationsstufe 2601",
        "NESTED 2, Dimension A / Kombinationsstufe 1",
        "NESTED 2, Dimension A / Kombinationsstufe 2601"
      ],
      "correct": 2,
      "hint": "Sieh nach, welche Dimension bei Stufe 2601 ausgelost wird. Für die manuelle Kombination addierst du den NESTED-Anteil zur Grundstufe 1 der Dimension A.",
      "explanation": "Bei Stufe 2600 ergibt die Auslosung NESTED 1 und Dimension Z, bei Stufe 2601 NESTED 2 und Dimension A. In der manuellen Kombination bleibt Dimension A fest. Zur Grundstufe 1 kommen 2600 hinzu, also ergibt sich Stufe 2601."
    },
    "sourceRevision": "195f5ccda93dad4892be58ea3eeb34c2ba8985dcd07635c33bf6541fa048b20f"
  },
  {
    "id": "create-world-intro",
    "title": "Popit öffnen und eine Flagge umziehen lassen",
    "source": "## Ein Werkzeug auswählen {#learn}\n\nÖffne Popit im Gottmodus von „Meine Welten“. Böden und Wände findest du im „Werkzeugkasten“, Gegner und Gegenstände in der „Wundertüte“, Verzierungen unter „Dekorationen“. Zum Einstieg reicht eine einzige Flagge.\n\nMit dem „Popit-Cursor“, dessen Spitze aus einem Doppelkreis besteht, kannst du die Flagge erneut greifen. Setze sie anderswo hin oder nutze „Rückgängig“. Eine rückgängig gemachte Änderung kannst du auch wiederherstellen. [Mit Popit bearbeiten](article:workshop#edit) erklärt das Greifen für jedes Eingabegerät.\n\n## Etwas platzieren und um ein Feld versetzen {#try}\n\n[Das Erstellen einer Welt üben](lesson:workshop). Baue Boden oder Wände und probiere danach, den platzierten Gegner zu greifen. Vergleiche seine Vorschau am Cursor mit dem Objekt, das nach dem Bestätigen in der Welt bleibt. Wenn du das Werkzeug wechselst, prüfe, welches Objekt du als Nächstes platzieren würdest.",
    "search": [
      "Meine Welten",
      "Popit",
      "Werkzeugkasten",
      "Wundertüte",
      "Cursor",
      "Greifen",
      "Rückgängig"
    ],
    "sourceRevision": "80b2c8953c647a34fb85d1555b3961a904904a0eccaec6990315512690ba7618"
  },
  {
    "id": "create-world-use",
    "title": "Sichtbare und begehbare Wege aufeinander abstimmen",
    "source": "## Einen Weg über das Bild legen {#learn}\n\nEin anderer Bodenanstrich oder mehr Licht kann einen Eingang im selben Raum leichter erkennbar machen. Ändere zunächst Hintergrund oder Beleuchtung einzeln und teste die Wirkung. Neben Farben sind auch Flaggen oder unterschiedliche Bodenmuster gute Wegmarken.\n\nBei Projekten mit einem festen Bild stellst du Aussehen und Begehbarkeit getrennt ein. Ist ein Feld mit dem Werkzeug gesperrt, bleibt es auch mit einer gezeichneten Tür unpassierbar. Eine gezeichnete Wand kann dagegen begehbar sein. Geh im Test vom Start bis zur Treppe und probiere auch die Ecken. So findest du unerwartete Sackgassen.\n\n## Das Türbild bleibt, der Durchgang ändert sich {#try}\n\n[Begehbarkeit vergleichen](lesson:create-world-use). Wähle „Gang versperrt“ und „Gang geöffnet“. Schau, ob das eine offene Feld den Weg zur Treppe freigibt. Das Türbild bleibt gleich. In deinem eigenen Projekt kannst du Markierungen setzen und den Weg abgehen. Mehr über feste Bilder steht unter [Projekte speichern](article:workshop#projects).\n\nBleibt nur ein grün umrandetes Objekt stehen, ist bei diesem Objekt die Zeit während der Bearbeitung angehalten. Mit der Einstellung für die Weltzeit kannst du auch die Umgebung anhalten.",
    "search": [
      "festes Bild",
      "Begehbarkeit",
      "Hintergrund",
      "Beleuchtung",
      "Farbe",
      "Malen",
      "lokaler Zeitstopp"
    ],
    "practice": {
      "cases": [
        "Gang versperrt",
        "Gang geöffnet"
      ],
      "fields": [
        "Begehbarkeit",
        "Treppe erreichbar"
      ],
      "question": "Was musst du ändern, damit sich eine gezeichnete Tür im Hintergrund durchqueren lässt?",
      "choices": [
        "Hintergrundfarbe",
        "Begehbarkeit",
        "Helligkeit"
      ],
      "correct": 1,
      "hint": "Untersuche das Türbild und die begehbaren Felder getrennt.",
      "explanation": "Bei einem festen Bild bestimmt die Begehbarkeit den Weg. Hintergrund und Beleuchtung können ihn markieren."
    },
    "sourceRevision": "fd355cb9c8eb4180f4ece6444a768e2fd0ddaecb8e9e43cb14f41315e9c5f897"
  },
  {
    "id": "create-world-analysis",
    "title": "Eine schwierige Stelle unter denselben Bedingungen wiederholen",
    "source": "## Einen Test vorbereiten {#learn}\n\nMit dem „Direkten Testspiel“ probierst du Änderungen sofort aus. Auch nach der Rückkehr in den Gottmodus bleiben die Änderungen aus dem Test erhalten. Das „Komplettspiel“ im Pausenmenü erstellt dagegen einen Teststand aus dem aktuellen Projekt. Bei der Rückkehr zur Bearbeitung gilt wieder der Stand vor dem Test. So kannst du dieselbe Stelle erneut prüfen, ohne die Gegner neu aufzustellen.\n\nDu kannst Startstufe, Gegnerstufen und Abschlussbedingung festlegen. Beim Ziel „Treppe“ prüfe den Weg vom Start bis zur Treppe. Beim Ziel „Boss“ prüfe den vorgesehenen Gegner. Im Komplettspiel kann eine andere Startstufe dieselbe Anordnung leichter oder schwerer machen. Lass zunächst das Ziel und den Startpunkt gleich, damit du die Ursache einer Änderung erkennst.\n\n## Gehen, kämpfen und zur Bearbeitung zurückkehren {#try}\n\n[Prüfe, was das Komplettspiel wiederherstellt](lesson:create-world-analysis). Du beginnst in einem Übungsprojekt mit einem Gegner. Öffne im Pausenmenü die „Übersicht“ und wähle „Komplettspiel“. Entferne dich mindestens ein Feld vom Startpunkt und besiege den Gegner. Die Reihenfolge spielt keine Rolle. Öffne wieder die „Übersicht“ im Pausenmenü und wähle „Zurück zur Bearbeitung“. Vergleiche die Position deiner Figur und die Anzahl lebender Gegner vor, während und nach dem Komplettspiel.\n\nBei der Rückkehr wird der Bearbeitungsstand vom Beginn des Komplettspiels wiederhergestellt. Die Übung hat ein eigenes Projekt. Du brauchst es weder zu speichern noch erneut zu öffnen. Unter [den beiden Testarten](article:workshop#playtest) kannst du nachlesen, wie sich das direkte Testspiel unterscheidet.\n\nFür weitere Bearbeitung behältst du die Projektdatei. Soll die Welt ein Ziel im Hauptspiel werden, exportiere sie als Abenteuer-Mod. Beim Export prüft das Spiel, ob sich die verwendeten Materialien und Regeln mitgeben lassen.",
    "search": [
      "Komplettspiel",
      "Direktes Testspiel",
      "zur Bearbeitung zurück",
      "Startpunkt",
      "Abschlussbedingungen",
      "Gegnerstufe",
      "Projektexport"
    ],
    "practice": {
      "cases": [
        "Bearbeitung vor dem Komplettspiel",
        "Während des Komplettspiels",
        "Bearbeitung nach der Rückkehr"
      ],
      "fields": [
        "Position der Spielfigur (Felder)",
        "Lebende Gegner"
      ],
      "question": "Was passiert mit der Position deiner Figur und der Anzahl lebender Gegner, wenn du „Zurück zur Bearbeitung“ wählst?",
      "choices": [
        "Die Figur bleibt an der Spielposition und der Gegner bleibt besiegt",
        "Die Figur kehrt zum ursprünglichen Feld zurück und ein Gegner lebt wieder",
        "Nur die Figur kehrt an ihre ursprüngliche Position zurück"
      ],
      "correct": 1,
      "hint": "Vergleiche den Bearbeitungsstand vor dem Komplettspiel mit dem Stand nach der Rückkehr.",
      "explanation": "Das Komplettspiel läuft in einem eigenen Zustand. Bei der Rückkehr wird der vorherige Bearbeitungsstand mit Figurenposition und Gegner wiederhergestellt. Dazu wird kein gespeichertes Projekt geöffnet."
    },
    "sourceRevision": "38bafe8aab3a967e1e85966d1d9001065fd1d6a9d000d843bf8e8ad5d2256f0f"
  },
  {
    "id": "mod-workflow-intro",
    "title": "Vor neuem Gelände den Paketnamen und die Version prüfen",
    "source": "## Drei Dinge vor der Installation ansehen {#learn}\n\nEin Mod ist ein Paket, das etwa Gelände, Grafik oder Ton ergänzt. Auch ein Projekt kann bestimmte Mods benötigen. Prüfe, wer die Datei anbietet, wie das Paket heißt und welche Version es hat.\n\nWähle in der „Mod-Verwaltung“ im Titelmenü die .yuactionmod-Datei zum Prüfen und Importieren aus. Nach der Aktivierung steht das Paket dem Spiel zur Verfügung. Wird ein weiteres Paket benötigt, besorge zuerst die angegebene Version und folge der Installationsanzeige. Ein erstelltes Verlies kann zum Beispiel in einem Paket liegen, sein Bodenmaterial in einem anderen.\n\n## Den Zustand der Übungsdatei ablesen {#try}\n\n[Übungs-Mod installieren](lesson:mod-workflow-intro). Prüfe danach Namen, Version und Aktivierungszustand. Du brauchst für diese Übung keine eigene Datei und kein eigenes Abenteuer. Falls die reguläre Installation nicht weitergeht, hilft [Installation und Abhängigkeiten](article:mods#dependencies).",
    "search": [
      "Mod-Verwaltung",
      "Paket",
      "Version",
      "Installation",
      "Importprüfung",
      ".yuactionmod",
      "Aktivierung"
    ],
    "practice": {
      "cases": [
        "Vor der Installation",
        "Übungs-Mod installieren"
      ],
      "fields": [
        "Paket-ID",
        "Version",
        "Aktive Pakete"
      ],
      "question": "Wo siehst du nach der Installation der Übungsdatei, ob sie verwendbar ist?",
      "choices": [
        "Nur im Dateinamen",
        "In der Liste aktiver Pakete",
        "Bei der Figurenstufe"
      ],
      "correct": 1,
      "hint": "Prüfe nach der Dateiauswahl das Ergebnis der Prüfung und Aktivierung.",
      "explanation": "Nach der Prüfung findest du die Paket-ID und Version in der Liste der aktivierten Pakete."
    },
    "sourceRevision": "a1ffe78c4a1d45980c8c65c45b3914382d6795665e7a55c848917c7b4784e60f"
  },
  {
    "id": "mod-workflow-use",
    "title": "Einen Mod aussetzen, austauschen oder löschen",
    "source": "## Die Aktion passend zum Ziel wählen {#learn}\n\nWähle „Deaktivieren“, wenn du zeitweise ohne das Paket spielen möchtest. Es bleibt gespeichert und lässt sich erneut aktivieren. Mit „Aktive Mods aktualisieren“ holst du die aktuellen Versionen der aktiven Mods aus der Bezugsquelle. „Löschen“ entfernt ein manuell installiertes Paket. Wenn ein anderes Paket es braucht, kann der Löschvorgang abgelehnt werden.\n\nWenn der Wechsel erst beim nächsten Start stattfinden soll, kannst du ihn vormerken und bei Bedarf zurücknehmen. Müsste dafür ein Spielstand verworfen werden, führt das Spiel die vorgemerkte Aktion beim Start nicht aus und meldet sie als unvollständig. Beim sofortigen Wechsel zeigt die Bestätigung, welche Spielstände nicht mehr fortgesetzt werden können. Prüfe sie vor dem Bestätigen.\n\n## Eine Vormerkung wieder zurücknehmen {#try}\n\n[Änderungen mit dem Übungs-Mod vergleichen](lesson:mod-workflow-use). Plane eine Aktion, nimm sie zurück und deaktiviere danach das Paket. Beobachte, wann sich die aktive Zusammenstellung ändert. Der Wechsel zu Vanilla deaktiviert zusätzliche Mods. Prüfe getrennt, ob deine Paketdateien noch da sind und ob du einen Spielstand fortsetzen kannst. [Mods und Fortsetzungsdaten](article:mods#saves)",
    "search": [
      "Aktualisierung",
      "Deaktivierung",
      "Löschen",
      "Planen",
      "Vormerkung zurücknehmen",
      "Vanilla",
      "Fortsetzen"
    ],
    "practice": {
      "cases": [
        "Wechsel für den nächsten Start planen",
        "Planung zurücknehmen",
        "Aktives Paket deaktivieren"
      ],
      "fields": [
        "Geplanter Vorgang",
        "Aktive Pakete",
        "Aufbewahrte Pakete"
      ],
      "question": "Was wählst du, wenn du das Paket später in derselben Version wieder nutzen willst?",
      "choices": [
        "Löschen",
        "Deaktivieren",
        "Vormerkung zurücknehmen"
      ],
      "correct": 1,
      "hint": "Du möchtest es nur vorübergehend nicht verwenden.",
      "explanation": "Beim Deaktivieren wird die Version nicht mehr verwendet. Das Paket bleibt erhalten. Eine Vormerkung betrifft den nächsten Start."
    },
    "sourceRevision": "eff5b4c15f6d7ec910097adf82441e6673e1f4fc7115dfe66c07a3f0a90dee16"
  },
  {
    "id": "mod-workflow-analysis",
    "title": "Zwei ähnliche Versionen und ihre Abhängigkeiten",
    "source": "## Die Pfeile zwischen Paketen lesen {#learn}\n\nBraucht Projekt A Materialien aus Paket B, zeichnest du einen Pfeil von A nach B. Mehrere solche Beziehungen bilden einen Abhängigkeitsgraphen. In Mod 3.0 zählen Paket-ID und Versionsbereich sowie export beim Anbieter und allow beim Paket, das das Material verwendet. Pro ID ist gleichzeitig nur eine Version aktiv.\n\nFehlt die erforderliche Version, prüfe zuerst den von A geforderten Bereich und die von B tatsächlich veröffentlichten Materialien. Ein Zyklus, bei dem dich die Pfeile zum Anfang zurückführen, kann die benötigte Ladereihenfolge verhindern. Für eine Ausweichoption bei einer optionalen Abhängigkeit gelten dieselben Nutzungsbedingungen.\n\n## Zwei ähnlich aussehende Zustände vergleichen {#try}\n\n[Aktive Version des Übungspakets vergleichen](lesson:mod-workflow-analysis). Notiere ID, Version und die tatsächlich aktive Zusammenstellung vor und nach der Aktualisierung. Willst du im Hauptspiel eine von einem Spielstand benötigte Version entfernen, lies die betroffenen Einträge im Bestätigungsfenster. Änderungen an Mods, die ein eigenständiger MME-Spielstand verwendet, werden abgelehnt.\n\nAuch bei gleichem Namen und gleicher Version kann sich der Inhalt ändern. Normale Spielstände erkennen die Mod-Zusammenstellung unter anderem an ID, Version und einem Prüfwert des Inhalts. Alte Formate und exportierte Projekte solltest du in der Umgebung prüfen, in der du spielen willst. [Installation prüfen](article:mods#dependencies)",
    "search": [
      "Abhängigkeitsgraph",
      "Paket-ID",
      "export",
      "allow",
      "Kompatibilität",
      "Zyklus",
      "Prüfwert"
    ],
    "practice": {
      "cases": [
        "Erste Version installieren",
        "Neue Version installieren"
      ],
      "fields": [
        "Paket-ID",
        "Version",
        "Aktive Pakete"
      ],
      "question": "Wenn die neue Version mit derselben Paket-ID aktiv wird, was geschieht mit der alten?",
      "choices": [
        "Beide bleiben aktiv",
        "Die alte wird inaktiv",
        "Die alte ID ändert sich automatisch"
      ],
      "correct": 1,
      "hint": "Pro Paket-ID kann eine Version aktiv sein.",
      "explanation": "Die neue aktive Version ersetzt die alte in der Zusammenstellung. Eine aufbewahrte alte Version lässt sich gesondert prüfen."
    },
    "sourceRevision": "d722daecc1d88ce8545eb276da2a88618ab1792fdce8f0911c367adf8917cc4f"
  },
  {
    "id": "play-setup-intro",
    "title": "Passende Steuerung und gut lesbare Schrift",
    "source": "## Schon beim ersten Schritt ausprobieren {#learn}\n\nGeh mit den Bewegungstasten und dem Mauszeiger, mit dem linken Touch-Stick unten oder mit dem linken Stick des Gamepads. Wechsle danach die Waffe und öffne und schließe das Pausenmenü. Die passenden Tasten stehen unter [Grundsteuerung](article:basic-controls#move).\n\nIst der Text zu klein, ändere die Schriftgröße. Für Schaltflächen und Bedienhinweise gibt es die Oberflächengröße. Stell den Ton zunächst leise ein und passe ihn danach an. Für ein früheres Abenteuer findest du im Titelmenü unter „Spielen“ „Fortsetzen“ und die Einträge der einzelnen Modi.\n\n## Dieselbe Aktion mit einer anderen Eingabe finden {#try}\n\n[Grundsteuerung ausprobieren](lesson:basic). Geh los, wechsle die Waffe und öffne die Pause mit der vertrauten Steuerung. Hast du ein weiteres Eingabegerät, versuch dieselben Schritte damit. Mit einem Gerät reicht es, Bewegung und Rückkehr zu prüfen.",
    "search": [
      "Tastatur",
      "Maus",
      "Touch",
      "Gamepad",
      "Schriftgröße",
      "Oberflächengröße",
      "Fortsetzen"
    ],
    "sourceRevision": "4cc56e94c80bd58231723aeb0542b9b6023f83f588b6ca4de235994e9a6a2797"
  },
  {
    "id": "play-setup-use",
    "title": "Nur automatisch angreifen oder auch zum Gegner laufen?",
    "source": "## Selbst entscheiden, was du steuern willst {#learn}\n\nWenn du laufen willst und Angriffe in Reichweite abgeben möchtest, probiere den automatischen Angriff. Er zielt mit der aktuellen Waffe auf Gegner in Reichweite, sofern keine Wand dazwischenliegt. Der Autokampf sucht auch Gegner und läuft zu ihnen. Eine eigene Richtungseingabe pausiert die automatische Bewegung, damit du Hindernissen ausweichen kannst.\n\nDer Zeigermodus bestimmt, was beim Antippen oder Anklicken eines Punkts passiert. Mit dem Gamepad kannst du bei Bedarf die Zielhilfe für den rechten Stick anpassen. Vergleiche die Einstellung mit deiner üblichen Eingabemethode.\n\n## Die Hilfe passend zur Situation wählen {#try}\n\n[Steuerungshilfen vergleichen](lesson:play-setup-use). Überlege, welche Hilfe passt, wenn du im engen Gang selbst lenken willst und wenn der Weg automatisch gewählt werden darf. Auch leise Musik oder schwer erkennbare Markierungen lassen sich einzeln über die [Einstellungen](article:settings#options) anpassen.",
    "search": [
      "automatischer Angriff",
      "Autokampf",
      "Zeigermodus",
      "Zielhilfe",
      "rechter Stick",
      "manuelle Bewegung"
    ],
    "practice": {
      "cases": [
        "Selbst laufen und Angriffe abgeben",
        "Automatisch zum nächsten Gegner gehen"
      ],
      "fields": [
        "Angriffshilfe",
        "Bewegungshilfe"
      ],
      "question": "Welche Hilfe greift Gegner in Reichweite an, während du selbst deinen Weg bestimmst?",
      "choices": [
        "Automatischer Angriff",
        "Autokampf",
        "Oberflächengröße"
      ],
      "correct": 0,
      "hint": "Soll die Figur überhaupt selbst zum nächsten Gegner laufen?",
      "explanation": "Der automatische Angriff zielt auf Gegner in Reichweite und mit freier Linie. Der Autokampf unterstützt auch die Bewegung."
    },
    "sourceRevision": "d9bf782a8a72f9b023631803dba4cb5a92f405078639959f4ac75da5942ff2c7"
  },
  {
    "id": "play-setup-analysis",
    "title": "Drei Gründe, warum sich ein Spielstand nicht öffnen lässt",
    "source": "## Abenteuer, Projekte und Gerät getrennt prüfen {#learn}\n\nBeim Import eines Abenteuers überschreibst du Spielfigur, Modus-Spielstände und Einstellungen am Zielgerät. Exportiere dort vorher, was du behalten möchtest. Übertrage Projekte separat als .yuworld.json und füge Musikdateien am Ziel neu hinzu. Halte auch die passenden Mod-Versionen bereit. [Spielstand übertragen](article:settings#saves)\n\nJeder Modus hat eigene Speicherorte. Wenn die passende Mod-Version für einen eigenständigen MME-Spielstand fehlt, bringt das Löschen eines anderen Spielstands die Version nicht zurück. Der Umgang mit älteren Spielständen hängt vom Modus ab. Prüfe beim Isolieren zuerst, wie du die Daten wieder herausbekommst.\n\n## Die passende Wiederherstellung wählen {#try}\n\n[Import mit Übungsdaten ausprobieren](lesson:play-setup-analysis). Vergleiche Abbruch und Bestätigung beim Import. Wenn das Abenteuer wieder da ist, aber die Projektliste leer bleibt, folge der Anleitung für [Projektdateien](article:workshop#projects).\n\nStarte die Browserversion zunächst online und prüfe, ob die benötigten Ansichten und Welten verfügbar sind. Fehlt beim Aktualisieren Speicherplatz oder eine Verbindung, bleibt eventuell die ältere Version aktiv. Manche Welten und Audioinhalte wurden vielleicht noch nicht geladen. Probiere den Start mit Verbindung und sieh bei Bedarf unter [Probleme lösen](article:troubleshooting#problems) nach.",
    "search": [
      "Spielstand-JSON",
      "Sicherung",
      "Überschreiben",
      "isolierter Spielstand",
      "Offline",
      "PWA",
      "freier Speicher"
    ],
    "practice": {
      "cases": [
        "Bei der Bestätigung abbrechen",
        "Import bestätigen"
      ],
      "fields": [
        "Figurenstufe",
        "Fortsetzungsdaten",
        "Gespeichertes Projekt"
      ],
      "question": "Was passiert beim Import der Abenteuer-JSON mit Projekten aus „Meine Welten“?",
      "choices": [
        "Sie werden mit übernommen",
        "Öffne die Projektdatei separat",
        "Zweimaliges Bestätigen übernimmt sie"
      ],
      "correct": 1,
      "hint": "Abenteuer und bearbeitbare Projekte haben getrennte Speicherorte.",
      "explanation": "Die Abenteuer-JSON stellt Spielfigur, Abenteuer und Einstellungen wieder her. Projekte verwenden .yuworld.json."
    },
    "sourceRevision": "0c309356d92875114fba9a34c837fc56e52cce13428d50a6084d5281ad1b3385"
  },
  {
    "id": "math-log-intro",
    "title": "Eine Hochzahl zählt, wie oft du mit 10 multiplizierst",
    "source": "10, 100, 1.000. Fang bei 1 an und multipliziere mit 10. Jedes Mal kommt rechts eine Null dazu. Eine kleine Hochzahl verrät dir, wie oft du multipliziert hast. So sparst du dir das Abzählen all der Nullen.\n\n## Wie oft hast du mit 10 multipliziert? {#learn}\n\n100 entsteht, wenn du zweimal mit 10 multiplizierst. Kurz geschrieben heißt das 10². Die 2 oben rechts heißt „Exponent“. Bei 1 hast du noch kein einziges Mal mit 10 multipliziert. Deshalb ist 10⁰ gleich 1.\n\nIn der Pfeilschreibweise des Spiels kann 10² als „10↑2“ erscheinen. Auf Lv1 beträgt die Kampfkraft 100 J, also „10↑2 J“. J ist die Einheit in der Anzeige für die Kampfkraft. Wie viel Schaden ein Angriff verursacht, berechnet das Spiel gesondert.\n\n## Lies den Pfeil als 100 {#try}\n\nVergleiche bei [Lies die Zahl rechts vom Pfeil](lesson:math-log-intro) die Pfeilschreibweise und den Zahlenwert auf Lv1. Fang bei 1 an, zähle an den Fingern, wie oft du mit 10 multiplizierst, und wähle dann das Ergebnis.\n\nMan würde erwarten, dass mit dem Lv auch die Kampfkraft steigt. Im Spiel steht jedoch bei Lv5 und Lv6 jeweils 200 J. Schau dir die Stufe und den Exponenten auf dem Bildschirm getrennt an.",
    "search": [
      "Kampfkraft",
      "Exponent",
      "Potenz",
      "Zehnerpotenz",
      "Pfeilschreibweise",
      "100 J"
    ],
    "practice": {
      "cases": [
        "Lv1",
        "Lv5",
        "Lv6"
      ],
      "fields": [
        "Wissenschaftliche Schreibweise (J)",
        "Pfeilschreibweise (J)",
        "Zehnerlogarithmus"
      ],
      "question": "Was bedeutet die Spielanzeige „10↑2 J“ auf Lv1 als Zahl in J?",
      "choices": [
        "20 J",
        "100 J",
        "1.000 J"
      ],
      "correct": 1,
      "hint": "Fang bei 1 an. Jedes Mal, wenn du mit 10 multiplizierst, kommt rechts eine Null dazu.",
      "explanation": "1×10×10=100. Die 2 rechts bedeutet, dass du zweimal mit 10 multiplizierst."
    },
    "sourceRevision": "e8252bb2d41d890a96b87cae5154a3c4e0f373f9fc22361dd0e5912724a238a1"
  },
  {
    "id": "math-log-use",
    "title": "Mit Logarithmen herausfinden, wie viel größer etwas ist",
    "source": "Beim Teilen von Potenzen mit bekannter Hochzahl kannst du gemeinsame Faktoren 10 kürzen. Um Zehntausend durch Tausend zu teilen, brauchst du also gar keine Nullen auszuschreiben.\n\n## Vergleiche Zehntausend und Tausend {#learn}\n\nIn welche Potenz musst du 10 erheben, um eine bestimmte positive Zahl zu erhalten? Die gesuchte Hochzahl heißt Logarithmus zur Basis 10 oder Zehnerlogarithmus. Der Zehnerlogarithmus von Tausend ist 3, der von Zehntausend ist 4. Es gilt 10⁴ ÷ 10³ = 10¹, also ist Zehntausend das Zehnfache von Tausend.\n\nWenn du eine positive Zahl A durch eine positive Zahl B teilst, ergibt „Logarithmus von A − Logarithmus von B“ den Zehnerlogarithmus des Verhältnisses. Eine Differenz von 0 bedeutet gleiche Werte, eine Differenz von 1 den Faktor 10. Bei einer Differenz von 0,1 ergibt 10 hoch 0,1 ungefähr den Faktor 1,26.\n\n## Von Lv11 auf Lv21 {#try}\n\nVergleiche bei [Ermittle den Faktor der Kampfkraft](lesson:math-log-use) Lv11 und Lv21. Die Anzeige zeigt 1.000 J und 10.000 J. Berechne aus der Differenz der Logarithmen, um welchen Faktor die Kampfkraft gestiegen ist.\n\nDer Faktor 10 entspricht 1.000 % des ursprünglichen Wertes. Für den prozentualen Zuwachs ziehst du die ursprünglichen 100 % ab und kommst auf 900 %. Achte darauf, wonach gefragt ist. Zehnerlogarithmen helfen auch dabei, [Amplitudenverhältnisse in dB zu lesen](article:eq-analysis#learn).",
    "search": [
      "Logarithmus",
      "Zehnerlogarithmus",
      "Potenzgesetze",
      "Faktor",
      "Zuwachs",
      "dB",
      "Anteil"
    ],
    "practice": {
      "cases": [
        "Lv11",
        "Lv21"
      ],
      "fields": [
        "Wissenschaftliche Schreibweise (J)",
        "Pfeilschreibweise (J)",
        "Zehnerlogarithmus"
      ],
      "question": "Um welchen Faktor ist die Kampfkraft auf Lv21 größer als auf Lv11?",
      "choices": [
        "Faktor 1",
        "Faktor 10",
        "Faktor 100"
      ],
      "correct": 1,
      "hint": "Zieh die beiden Zehnerlogarithmen voneinander ab. Die Differenz ist der Exponent des Verhältnisses.",
      "explanation": "4−3=1. Aus 10¹ folgt der Faktor 10."
    },
    "sourceRevision": "9645d9037bcc214d68af40a975962edde5c3dd9fd61fbdc39b41cb6927a6cb09"
  },
  {
    "id": "math-log-analysis",
    "title": "Vergleichen geht auch jenseits der größten Zahl",
    "source": "Die Kampfkraft auf Lv3063 beträgt in wissenschaftlicher Schreibweise ungefähr 1,58×10³⁰⁸ J. Auf der nächsten Stufe, Lv3064, sind es ungefähr 2,00×10³⁰⁸ J. Auf dem Bildschirm ist Platz für beide. Die Grenze dessen, was der Rechner als Zahl speichern kann, liegt genau dazwischen.\n\n## Klammere beim Addieren den größeren Summanden aus {#learn}\n\nDas Spiel kann eine riesige Schadenssumme als ihren Zehnerlogarithmus speichern. Sind m und s die Zehnerlogarithmen zweier positiver Werte mit m ≥ s, ist die Summe der ursprünglichen Werte 10^m × (1 + 10^(s−m)). Der Zehnerlogarithmus dieser Summe ist m + log₁₀(1 + 10^(s−m)). Dank des Ausklammerns bleibt die Zehnerpotenz in der Klammer höchstens 1.\n\nAddieren wir in einem Rechenbeispiel zweimal 10¹⁵ Schaden, ist der Zehnerlogarithmus 15 + log₁₀(2) ≈ 15,30103 und auf dem Bildschirm steht 2,00×10¹⁵. Addieren wir noch 1, lautet die mathematisch exakte Summe 2.000.000.000.000.001. Bei der Genauigkeit der Logarithmusrechnung geht diese 1 im Spiel verloren und die Anzeige ändert sich nicht. Die Schadenssumme und die aus dem Lv berechnete Kampfkraftanzeige sind eigenständige Werte.\n\n## Wo die Zahl selbst zu groß wird {#try}\n\nVergleiche bei [Finde die Grenze für die Rückrechnung](lesson:math-log-analysis) die Zehnerlogarithmen 308,2 und 308,3 auf Lv3063 und Lv3064. Die größte endliche Zahl im binären Gleitkommaformat doppelter Genauigkeit ist ungefähr 1,79769×10³⁰⁸. Ihr Zehnerlogarithmus ist etwa 308,25472. Welche der beiden Zehnerpotenzen überschreitet die Grenze?\n\nFür die wissenschaftliche Schreibweise liest das Spiel Koeffizient und Exponent direkt aus dem Logarithmus ab. Die Anzeige bleibt damit auch jenseits der Grenze für die ganze Zahl kompakt. Wenn dich kleine Unterschiede interessieren, achte sowohl auf die [Rundung der Anzeige](article:power-analysis#learn) als auch auf die Genauigkeit des gespeicherten Logarithmus.",
    "search": [
      "Logarithmischer Bereich",
      "Überlauf",
      "Doppelte Genauigkeit",
      "Gleitkomma",
      "TOTAL DAMAGE",
      "Addition",
      "Größter endlicher Wert"
    ],
    "practice": {
      "cases": [
        "Lv3063",
        "Lv3064"
      ],
      "fields": [
        "Zehnerlogarithmus",
        "Wissenschaftliche Schreibweise (J)",
        "Die Zahl selbst lässt sich als endlicher Wert darstellen"
      ],
      "question": "Welche Stufe überschreitet beim Zurückrechnen die Grenze der doppelten Genauigkeit?",
      "choices": [
        "Nur Lv3063",
        "Nur Lv3064",
        "Beide"
      ],
      "correct": 1,
      "hint": "Der Zehnerlogarithmus des größten endlichen Werts ist ungefähr 308,25472. Vergleiche die beiden Logarithmen mit diesem Wert.",
      "explanation": "Die 308,2 von Lv3063 liegen im darstellbaren Bereich. Die 308,3 von Lv3064 überschreiten die Grenze."
    },
    "sourceRevision": "d73fb36f79ac822ab75ca3a042d793e3d9d2ede11c3c49188b3af502bb6a3141"
  },
  {
    "id": "math-towers-intro",
    "title": "Ein Wort für 100 Nullen",
    "source": "Eine 1 mit 100 Nullen. Eine einzige Null zu viel oder zu wenig, und schon steht da eine andere Zahl. Zum Glück gibt es ein Wort für diese lange Reihe.\n\n## Was ist ein Googol? {#learn}\n\nWenn du 1 genau 100-mal mit 10 multiplizierst, erhältst du 10¹⁰⁰, ein „Googol“. Mit der 1 am Anfang kommt die Zahl auf 101 Stellen. Die Stellenzahl sagt dir, wie lang die Zahl ausgeschrieben wäre. Mit dem Exponenten bringst du ihre Größe kurz auf den Punkt.\n\n## Schau dir Lv980 und Lv981 an {#try}\n\n[Finde heraus, wann die Kampfkraft ein Googol erreicht](lesson:math-towers-intro). Auf Lv980 liegt die Kampfkraft noch unter 10¹⁰⁰. Bei Lv981 zeigt die wissenschaftliche Schreibweise 1,00×10¹⁰⁰ J. In der Anzeige für japanische Riesenzahlen steht „1 Googol J“.\n\nBestimme die Anzahl der Nullen und die Anzahl der Stellen einzeln. Bei 10³ oder 1.000 hast du zum Beispiel drei Nullen und insgesamt vier Stellen. Für ein Beispiel mit einer kürzeren Zahl kannst du [verschiedene Schreibweisen für eine Milliarde vergleichen](article:power-intro#learn).",
    "search": [
      "Googol",
      "10 hoch 100",
      "Riesenzahlen",
      "Japanische Riesenzahlen",
      "101 Stellen",
      "Kampfkraft"
    ],
    "practice": {
      "cases": [
        "Lv980",
        "Lv981"
      ],
      "fields": [
        "Wissenschaftliche Schreibweise (J)",
        "Japanische Riesenzahlen (J)",
        "Stellen vor dem Komma"
      ],
      "question": "Wie viele Stellen vor dem Komma hat die Kampfkraft auf Lv981?",
      "choices": [
        "100 Stellen",
        "101 Stellen",
        "102 Stellen"
      ],
      "correct": 1,
      "hint": "Auf die 1 folgen so viele Nullen, wie der Exponent angibt. Vergiss die 1 am Anfang nicht.",
      "explanation": "Eine 1 und 100 Nullen ergeben 101 Stellen. Das ist ein Googol."
    },
    "sourceRevision": "8cbc84fca44a6d044b664263498a059159e3cf62dae37ca6f99da406da3edc9e"
  },
  {
    "id": "math-towers-use",
    "title": "Lies Potenztürme von der Spitze aus",
    "source": "Schau dir einen Turm aus vier Zweien an. Wo würdest du anfangen zu rechnen? Die vier Zahlen bleiben dieselben. Wo du die Klammern setzt, macht aber einen gewaltigen Unterschied.\n\n## Setze die Klammern um und vergleiche {#try}\n\n[Vergleiche beide Klammerungen](lesson:math-towers-use) und schau dir die Ergebnisse an. Wenn du weißt, welches beim Klammern von rechts entsteht, wirf auch einen Blick auf „2↑↑4“, den Turm aus vier Zweien.\n\nIn der Pfeilschreibweise für die Kampfkraft findest du auch Dezimalzahlen wie 10↑2,3. Dort zeigt das Spiel die Kampfkraft mit einem gerundeten reellen Exponenten an. Bei einem gewöhnlichen Potenzturm aus ganzen Zahlen gelten eigene Leseregeln für die Pfeile.\n\n## Was ändert sich beim Klammern von rechts? {#learn}\n\nBei 2^(2^(2^2)) rechnest du zuerst ganz oben 2^2 = 4, dann eine Stufe tiefer 2^4 = 16 und schließlich 2^16 = 65.536. Von links geklammert entsteht ((2^2)^2)^2 = 256. Ohne Klammern liest man einen Potenzturm üblicherweise von rechts.\n\nEin Pfeil steht für eine Potenz, also ist 10↑100 gleich 10¹⁰⁰. Eine weitere große Zahl mit Basis 10 ist der „Googolplex“, 10^(10^100). Hier ist das Googol der Exponent der unteren 10.",
    "search": [
      "Potenzturm",
      "Rechtsassoziativität",
      "Klammern",
      "Pfeilschreibweise",
      "Googolplex",
      "Potenz"
    ],
    "practice": {
      "cases": [
        "Von links klammern",
        "Von rechts klammern"
      ],
      "fields": [
        "Ergebnis",
        "Tetrationsschreibweise"
      ],
      "question": "Welcher Wert entsteht, wenn vier Zweien von rechts geklammert sind?",
      "choices": [
        "16",
        "256",
        "65.536"
      ],
      "correct": 2,
      "hint": "Ganz rechts ergibt 2² den Wert 4. Die 4 wird zum Exponenten der nächsten 2.",
      "explanation": "2^(2^(2²))=2¹⁶=65.536. Von links geklammert ergibt der Ausdruck 256."
    },
    "sourceRevision": "4ae74476127b06e7768c758c60f983e834a6eb764af3456d004b067d0d2b9c39"
  },
  {
    "id": "math-towers-analysis",
    "title": "Wie viele Stellen bringt eine Stufe mehr im Potenzturm?",
    "source": "2↑↑4 ergibt 65.536. Mit einer weiteren Stufe wird aus 65.536 ein Exponent. Rechne zuerst aus, wie viele Stellen die nächste Zahl ausgeschrieben hätte.\n\n## Setze unten eine neue Basis ein {#learn}\n\nDefiniere Tetration für ganzzahlige Höhen und eine ganzzahlige Basis b von mindestens 2. Auf Höhe 0 gilt T(0)=1. Jede weitere Stufe entsteht durch T(n+1)=b^(T(n)). Bei der Basis 2 erhältst du auf Höhe 3 den Wert 16, auf Höhe 4 den Wert 65.536 und auf Höhe 5 den Wert 2^65.536. Mit einem Pfeil mehr gilt 2↑↑↑3=2↑↑(2↑↑2)=65.536. Dagegen ist 2↑↑↑4 gleich 2↑↑65536. Hier kannst du direkt mit dem Ausdruck arbeiten, ohne die ganze Zahl auszuschreiben.\n\nDer Zehnerlogarithmus von 2^65.536 ist 65.536×log₁₀(2), also ungefähr 19.728,3018. Für die Stellenzahl einer positiven ganzen Zahl rundest du ihren Zehnerlogarithmus ab und addierst 1. Hier sind das 19.729 Stellen.\n\n## Ganze Höhen und Höhen dazwischen {#try}\n\n[Bestimme die Stellenzahl für Höhe 5](lesson:math-towers-analysis). Die Übung verwendet den Logarithmus für die Anzeige. Schau dir anschließend die Kampfkraft 100 an. Dort steht „2↑↑3,45“. 100 liegt zwischen den Werten für Höhe 3 und 4. Auf die Höhe mit Nachkommastellen kommt das Spiel durch Interpolation.\n\nDas Spiel verbindet Höhe 0 und 1 mit T(r)=1+r. Die höheren Stufen folgen per T(h+1)=2^(T(h)). Rückwärts angewandt ergibt das aus einer Zahl ihre Höhe. Auf Höhe 0,5 ist der Wert 1,5. Nimmst du als Ausgangskurve 1+r², bleiben die Werte für ganze Höhen gleich. Bei 0,5 ergibt sich dagegen 1,25. Die Definition an ganzzahligen Stellen und die Wahl für die Zwischenwerte sind zwei verschiedene Entscheidungen.",
    "search": [
      "Tetration",
      "Knuth-Pfeilnotation",
      "Hyperoperation",
      "Potenzturm",
      "Superlogarithmus",
      "Rekursion",
      "Stellenzahl",
      "Interpolation"
    ],
    "practice": {
      "cases": [
        "100",
        "2↑↑5"
      ],
      "fields": [
        "Tetrationsschreibweise",
        "Zehnerlogarithmus",
        "Anzahl der Dezimalstellen"
      ],
      "question": "Wie viele Stellen hat 2↑↑5 als ganze Dezimalzahl?",
      "choices": [
        "19.728 Stellen",
        "19.729 Stellen",
        "65.536 Stellen"
      ],
      "correct": 1,
      "hint": "2↑↑5 ist 2 hoch 65.536. Addiere 1 zum ganzzahligen Teil des Zehnerlogarithmus.",
      "explanation": "65.536×log₁₀(2) ≈ 19.728,30. Die Zahl hat 19.729 Stellen."
    },
    "sourceRevision": "eb6179104f5e30f9bcdb58375e11cce438c8abf499b916f6ca5883e6f0421330"
  },
  {
    "id": "math-chance-intro",
    "title": "Fällt dieselbe Ziehung immer gleich aus?",
    "source": "16 Ziehungen mit denselben Kandidaten und denselben Regeln. Gibt es bei einem anderen Seed genauso viele Treffer? Bei 16 Ziehungen kannst du die Ergebnisse direkt abzählen und vergleichen.\n\n## Vergleiche zwei kleine Ziehungsreihen {#try}\n\n[Ziehe je 16-mal mit unterschiedlichen Seeds](lesson:math-chance-intro). Vergleiche Seed 27 und 28 bei gleichen Gewichten. Das Rezept kommt einmal 9-mal vor, einmal 14-mal. Mit dem Seed ändert sich die Zahlenfolge für die Ziehung, obwohl die Kandidaten und Regeln gleich bleiben.\n\nMöchtest du das Ergebnis wiederholen, wähle denselben Seed erneut. Auch wenn du [mit einem Seed ein Labyrinth erneut erzeugst](article:maze-intro#learn), müssen der Startwert und die Bedingungen für die Erzeugung übereinstimmen.\n\n## Was kommt wahrscheinlich häufiger vor? {#learn}\n\nIn der Übung gibt es bei der Auswahl des Geländes die Gruppen „Generator“ und „Rezept“ mit den Gewichten 2 und 6. Von einem Gesamtgewicht von 8 entfallen 6 auf das Rezept. Bei einer Ziehung beträgt seine Wahrscheinlichkeit also 6÷8 oder 75 %.\n\nDas ist die Wahrscheinlichkeit für eine einzelne Ziehung. Wie oft das Rezept bei 16 Ziehungen vorkommt, findest du erst durch Ziehen und Zählen heraus. Mit Gewicht 0 scheidet eine Gruppe aus der Ziehung aus.",
    "search": [
      "Wahrscheinlichkeit",
      "Anteil",
      "Ziehung",
      "Zufallszahlen",
      "Gewicht",
      "Seed",
      "Rezept"
    ],
    "practice": {
      "cases": [
        "Seed 27",
        "Seed 28"
      ],
      "fields": [
        "Anzahl der Versuche",
        "Generator 1",
        "Generator 2",
        "Rezept",
        "Theoretische Wahrscheinlichkeit des Rezepts (%)"
      ],
      "question": "Bei welchem Seed kam das Rezept in den 16 Ziehungen häufiger vor?",
      "choices": [
        "Seed 27",
        "Seed 28",
        "Gleich oft"
      ],
      "correct": 1,
      "hint": "Die Gewichte sind in beiden Fällen gleich. Schau dir nur an, wie oft das Rezept gezogen wurde.",
      "explanation": "Bei Seed 27 kam das Rezept 9-mal vor, bei Seed 28 waren es 14-mal. Auch bei gleicher Wahrscheinlichkeit können die einzelnen Ergebnisse anders verteilt sein."
    },
    "sourceRevision": "285aef56269b0af97c492b194fe14ab3e521afc4f75093f1237fb4ed444edfdc"
  },
  {
    "id": "math-chance-use",
    "title": "Wie viel Wahrscheinlichkeit bekommt jede Gruppe?",
    "source": "Zwei Generatoren, ein Rezept. Bei drei Kandidaten könnte man erwarten, dass das Rezept bei jeder dritten Ziehung vorkommt. Bei dieser Ziehung wird jedoch zuerst die Gruppe gewählt.\n\n## Erst die Gruppe, dann der Kandidat {#learn}\n\nHat die Gruppe der Generatoren Gewicht 2 und das Rezept Gewicht 6, entfallen 2÷8 oder 25 % auf die Generatoren zusammen und 6÷8 oder 75 % auf das Rezept. Teilen sich zwei Generatoren die 25 %, bekommt jeder 12,5 %. Bei Gewichten 4 zu 4 sind es für jeden Generator 25 % und für das Rezept 50 %.\n\nGib nun den beiden Generatoren 0 und 1 Punkt und dem Rezept 6 Punkte. Bei Gewichten 2 zu 6 lautet der Erwartungswert 0×0,125 + 1×0,125 + 6×0,75 = 4,625 Punkte. Das ist ein Richtwert für den Durchschnitt nach vielen Ziehungen. Bei einer einzelnen Ziehung kannst du 0, 1 oder 6 Punkte erhalten.\n\n## Ändere nur die Gewichte {#try}\n\n[Ziehe mit zwei verschiedenen Gewichtungen](lesson:math-chance-use). Lass Kandidaten und Seed gleich, während du die Gewichte 2 zu 6 und 4 zu 4 ausprobierst. Berechne erst die Wahrscheinlichkeit des Rezepts und vergleiche sie dann mit seinem beobachteten Anteil. Bei den [Gewichten im Freien Spiel](article:free-play#generation) lassen sich Kandidaten auch einzeln einstellen.\n\nWenn du wissen möchtest, wie etwas gewöhnlich ausfällt, kannst du Mittelwert und Median gezielt einsetzen. Bei fünf Werten 0, 1, 1, 2 und 12 ist der Durchschnitt 3,2. Der Median, also der mittlere Wert in der sortierten Liste, ist 1. Für die Bilanz mitsamt einem großen Ausschlag hilft der Mittelwert. Möchtest du den mittleren Versuch kennen, beantwortet der Median diese Frage direkt.",
    "search": [
      "Gewichtete Ziehung",
      "Bedingte Wahrscheinlichkeit",
      "Wahrscheinlichkeit",
      "Erwartungswert",
      "Durchschnitt",
      "Median",
      "Generator",
      "Rezept"
    ],
    "practice": {
      "cases": [
        "Gewichte 2 zu 6",
        "Gewichte 4 zu 4"
      ],
      "fields": [
        "Anzahl der Versuche",
        "Generator 1",
        "Generator 2",
        "Rezept",
        "Theoretische Wahrscheinlichkeit des Rezepts (%)"
      ],
      "question": "Der Generator hat Gewicht 2, das Rezept Gewicht 6. Wie hoch ist die theoretische Wahrscheinlichkeit des Rezepts?",
      "choices": [
        "25 %",
        "50 %",
        "75 %"
      ],
      "correct": 2,
      "hint": "Addiere die Gewichte und teile das Gewicht des Rezepts durch die Summe.",
      "explanation": "6÷(2+6)=0,75. Die theoretische Wahrscheinlichkeit des Rezepts beträgt 75 %."
    },
    "sourceRevision": "b8d76a4d70f79638e30890e03fe658dfd10a134c9e7ad876a1f156d5445fb0fa"
  },
  {
    "id": "math-chance-analysis",
    "title": "Wie viele Treffer gibt es bei 128 Ziehungen?",
    "source": "Bei 128 Ziehungen mit denselben Gewichten kommt das Rezept mit einem Seed 90-mal vor, mit einem anderen 101-mal. Um beide Ergebnisse mit den rechnerischen 96 Treffern zu vergleichen, interessiert uns neben dem Mittelwert auch die Streuung.\n\n## Mit der Binomialverteilung Treffer abschätzen {#learn}\n\nNimm an, die Erfolgswahrscheinlichkeit p bleibt gleich und die Ziehungen sind unabhängig. Die Variable I ist 1 bei einem Treffer und 0 sonst. Ihr Mittelwert ist p und ihre Varianz p(1−p). Da I² denselben Wert wie I hat, lässt sich die Varianz als p−p² berechnen. Die Trefferzahl K bei n Ziehungen ist die Summe dieser I. Bei unabhängigen Ziehungen addieren sich auch die Varianzen. Es ergibt sich eine Binomialverteilung mit Mittelwert np und Varianz np(1−p).\n\nZählst du das Rezept als Treffer, ergeben p=0,75 und n=128 einen Mittelwert von 96 und eine Varianz von 24. Die Standardabweichung ist die Wurzel aus der Varianz, also etwa 4,90 Treffer. „Treffer“ ist hier der Name der gezählten Kategorie. Daraus folgt kein Vorteil für das Rezept.\n\n## Gleiche Bedingungen, unterschiedlich viele Ziehungen {#try}\n\n[Vergleiche die Reihen mit 16 und 128 Ziehungen](lesson:math-chance-analysis) bei Seed 27 und 28. Die ersten 16 Ziehungen eines Seeds stimmen mit dem Anfang seiner 128 Ziehungen überein. Berechne bei den Gewichten 2 zu 6 zuerst den theoretischen Mittelwert und prüfe dann den Abstand der angezeigten Trefferzahlen.\n\nDas Spiel verwendet vom Seed abhängige Pseudozufallszahlen. Die Unabhängigkeit ist eine Annahme des idealisierten Modells. Die Schwankung bei den beiden Seeds stammt aus einer Beobachtung. Wenn du notierst, warum du bestimmte Seeds gewählt hast und wie oft du gezogen hast, lassen sich Abweichungen leichter untersuchen.",
    "search": [
      "Binomialverteilung",
      "Erwartungswert",
      "Standardabweichung",
      "Varianz",
      "Pseudozufall",
      "Anzahl der Versuche",
      "Messwerte"
    ],
    "practice": {
      "cases": [
        "Seed 27, 16 Ziehungen",
        "Seed 27, 128 Ziehungen",
        "Seed 28, 128 Ziehungen"
      ],
      "fields": [
        "Anzahl der Versuche",
        "Generator 1",
        "Generator 2",
        "Rezept",
        "Theoretische Wahrscheinlichkeit des Rezepts (%)"
      ],
      "question": "Wie viele Rezepte sind bei 128 Ziehungen und einer Wahrscheinlichkeit von 75 % rechnerisch zu erwarten?",
      "choices": [
        "90 Treffer",
        "96 Treffer",
        "101 Treffer"
      ],
      "correct": 1,
      "hint": "Schreib die Wahrscheinlichkeit einer Ziehung als Dezimalzahl und multipliziere sie mit 128.",
      "explanation": "128×0,75=96. Die 90 und 101 Treffer sind die beobachteten Ergebnisse bei den beiden Seeds."
    },
    "sourceRevision": "af893700df14d4b124695cb04a7fcd3f3dcb5da79086440adf4261c7d5d02ede"
  },
  {
    "id": "math-combinations-intro",
    "title": "Drei Zuschläge ergeben die Stufe des Labyrinths",
    "source": "In BlockDim wählst du zuerst eine Dimension und kombinierst dann drei Blöcke. Schon ein getauschter Block verändert die Stufe des Labyrinths. Die neue Stufe kannst du dir ausrechnen, bevor du aufbrichst.\n\n## Addiere die Zuschläge zum Basis-Lv {#learn}\n\nDimension A hat in der Übung Basis-Lv1. Mit den Zuschlägen 20, 10 und 18 ergibt 1+20+10+18 bei NESTED 1 die Stufe Lv49. Tausche den mittleren Zuschlag gegen 12. Die Summe steigt um 2 auf Lv51.\n\nNESTED beginnt bei 1. Jede weitere Stufe erhöht das Lv um 2.600. Bei NESTED 2 ergibt dieselbe Kombination Lv2.651. Falls der Basiswert samt Zuschlägen unter 1 fällt, gilt Lv1.\n\n## Tausche nur den mittleren Block {#try}\n\n[Ändere den Zuschlag eines Blocks](lesson:math-combinations-intro). Lass die Dimension sowie den linken und rechten Block gleich und vergleiche in der Mitte 10 und 12. Prüfe bei NESTED 1, welche Stufe du mit der 12 erreichst.\n\nBei den [BlockDim-Kombinationen](article:block-dim#dimensions) auf dem Startbildschirm ändern sich neben dem Lv auch Tiefe und Gelände. Beobachte zuerst das Lv. Dann siehst du leichter, welcher Zuschlag den Unterschied gemacht hat.",
    "search": [
      "BlockDim",
      "Kombination",
      "Zuschlag",
      "Dimension",
      "Basis-Lv",
      "NESTED"
    ],
    "practice": {
      "cases": [
        "Mittlerer Zuschlag 10",
        "Mittlerer Zuschlag 12"
      ],
      "fields": [
        "Lv bei NESTED 1",
        "Lv bei NESTED 2"
      ],
      "question": "Welche Stufe ergibt sich bei NESTED 1, wenn du den mittleren Zuschlag auf 12 setzt?",
      "choices": [
        "Lv49",
        "Lv51",
        "Lv2.651"
      ],
      "correct": 1,
      "hint": "Addiere die Zuschläge 20, 12 und 18 zum Basis-Lv1 von Dimension A.",
      "explanation": "1+20+12+18=51. Bei NESTED 2 kommen weitere 2.600 dazu."
    },
    "sourceRevision": "2b2efa130501f5137cf2faadf038020f3be99a833142a962d26f676aa67e29d0"
  },
  {
    "id": "math-combinations-use",
    "title": "Zähle, wie viele Kombinationen es gibt",
    "source": "Drei Kandidaten für den ersten Platz, zwei für die Mitte und drei für den letzten. Bevor du alles aufschreibst, wähle einen Kandidaten für den ersten Platz und zähle, wie viele Möglichkeiten für den Rest bleiben.\n\n## Jede Wahl verzweigt sich {#learn}\n\nIst der erste Kandidat gewählt, passen zum mittleren Platz jeweils 2 Optionen, zu denen sich wiederum 3 Optionen für den letzten Platz kombinieren lassen. Das ergibt 2×3 oder 6 Möglichkeiten. Für alle drei ersten Kandidaten sind es also 3×6 oder 18. Wenn nach jeder Wahl gleich viele Möglichkeiten folgen, kannst du die Anzahlen der einzelnen Plätze multiplizieren.\n\nFür den ersten Platz der Übung gibt es zwei Blöcke mit Lv-Zuschlag 20. Es sind zwei verschiedene Blöcke und damit zwei mögliche Entscheidungen. Wenn dich dagegen die Zahl verschiedener Endstufen interessiert, kann bei beiden dieselbe Stufe herauskommen.\n\n## Zähle Kandidaten und Ergebnisse getrennt {#try}\n\n[Zähle die Kombinationen für drei Plätze](lesson:math-combinations-use) und prüfe, wie viele Kandidaten es jeweils gibt. Wie viele Kombinationen kannst du bilden, wenn du für jeden Platz einen Kandidaten auswählst? Zählst du die möglichen Endstufen, fasse gleiche Lv zu einem Ergebnis zusammen.\n\nAuch im Labyrinth entscheidet die Situation darüber, wie du zählst. Zwei Gitterpunkte mit waagerechtem Abstand 3 und senkrechtem Abstand 4 liegen nach dem Satz des Pythagoras in Luftlinie 5 Einheiten auseinander. Auf einem Gitter ohne Wände brauchst du bei waagerechten und senkrechten Schritten 3+4 oder 7 Schritte. Beim [kürzesten Weg durch das Labyrinth](article:maze-use#learn) spielt die Lage der Wände mit hinein. Für die Reichweite eines Schwerts zählen außerdem die Wände und der Winkel von je 60 Grad links und rechts der Blickrichtung.",
    "search": [
      "Produktregel",
      "Kartesisches Produkt",
      "Kombination",
      "Anzahl der Kandidaten",
      "Satz des Pythagoras",
      "Abstand",
      "Winkel",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Die drei Plätze auszählen"
      ],
      "fields": [
        "Kandidaten für Platz 1",
        "Kandidaten für Platz 2",
        "Kandidaten für Platz 3",
        "Anzahl der Kombinationen"
      ],
      "question": "Wie viele Kombinationen gibt es, wenn du für jeden der drei Plätze einen Kandidaten wählst?",
      "choices": [
        "8 Kombinationen",
        "12 Kombinationen",
        "18 Kombinationen"
      ],
      "correct": 2,
      "hint": "Zähle die beiden Blöcke mit Zuschlag 20 als zwei Kandidaten.",
      "explanation": "Zu jedem Kandidaten auf Platz 1 kommen 2×3 Varianten. Insgesamt sind es 3×2×3=18 Kombinationen."
    },
    "sourceRevision": "1e399a854fbbe229e5215fe594af39fda52c4a940815b34278692620dc6d8c1c"
  },
  {
    "id": "math-combinations-analysis",
    "title": "Welche Kombination kommt Ziel-Lv50 am nächsten?",
    "source": "Die Zielstufe ist 50. In Dimension A kommen Lv49 und Lv51 am nächsten heran. Egal, welche Stufe gezogen wird, sie ist genau ein Lv vom Ziel entfernt.\n\n## Sortiere zuerst die Summen zweier Plätze {#learn}\n\nFür die Anpassung an das aktuelle Lv legt das Spiel zunächst aus dieser Stufe die NESTED-Stufe und den Dimensionsbereich fest. Innerhalb dieses Bereichs zieht es Basis-Lv und NESTED-Beitrag vom Ziel ab. Der Rest ist der Zielwert für die drei Zuschläge.\n\nSortiere dann die Summen der Zuschläge für den zweiten und dritten Platz. Stell dir vor, der Rest nach Abzug des ersten Zuschlags liegt zwischen zwei dieser Summen. Vergleiche die beiden direkten Nachbarn. Einer von ihnen hat den kleinsten Abstand. Außerhalb der Liste genügt der nächstgelegene Randwert. Wiederholst du diesen Vergleich für jeden Kandidaten des ersten Platzes, kannst du die kleinste Differenz finden, ohne alle Dreierkombinationen aufzulisten.\n\nIn der Übung sind die verschiedenen Paarsummen 18, 20, 28, 30 und 32. Von Ziel-Lv50 bleibt nach Abzug des Basis-Lv1 und des ersten Zuschlags 20 noch 29. Schau dir also 28 und 30 an. Bei der Binärsuche halbierst du den Suchbereich an seiner Mitte, bis du die Nachbarn der Einfügestelle gefunden hast.\n\n## Gleichstände und Lösungen außerhalb der gewählten Dimension {#try}\n\n[Suche in einer festen Dimension den kleinsten Abstand](lesson:math-combinations-analysis). In den 18 Kombinationen der Übung kommt Lv50 nicht vor. Zwei Kombinationen ergeben Lv49, vier ergeben Lv51. Mit einem anderen Ziehungswert kann sich das gewählte Lv ändern. Beide Stufen haben die absolute Differenz 1. Im Spiel kommt es für die Gewichtung der Ziehung darauf an, wie viele Kombinationen dieselben Zuschläge ergeben.\n\nBetrachte für die Wirkung der Dimensionswahl einen anderen Übungskatalog. Dimension A und B haben die Basiswerte 1 und 101. Als Zuschläge gibt es nur −1, 0 und 0. Bei Ziel-Lv100 kommst du in A auf Lv1, die Untergrenze. Wählst du B von Hand, bekommst du Lv100. Lies die Anpassung an das aktuelle Lv deshalb als Ergebnis innerhalb der zuerst festgelegten Dimension.",
    "search": [
      "Optimierung mit Nebenbedingungen",
      "Binärsuche",
      "Paarsumme",
      "Absolute Differenz",
      "An aktuelle Stufe anpassen",
      "Gleichstand",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Ziehungswert 0",
        "Ziehungswert 0,75"
      ],
      "fields": [
        "Gewähltes Lv",
        "Differenz zum Ziel",
        "Absolute Differenz"
      ],
      "question": "Wie klein ist in dieser festgelegten Dimension die absolute Differenz zu Ziel-Lv50?",
      "choices": [
        "0",
        "1",
        "2"
      ],
      "correct": 1,
      "hint": "Zähle den Abstand zum Ziel unabhängig davon, ob das gewählte Lv darüber oder darunter liegt.",
      "explanation": "Lv49 und Lv51 liegen beide 1 Stufe vom Ziel entfernt. In dieser Dimension gibt es keine Kombination für Lv50."
    },
    "sourceRevision": "59b8a057cac7617d0c8bc58232ab7c9d9f22bfa8157519afe38ff6ccd2d2676e"
  },
  {
    "id": "audio-wave-intro",
    "title": "Die Tonhöhe steckt in der Welle",
    "source": "## Zwei gleich lange Töne {#try}\n\nStell vor dem Anhören die Lautstärke an deinem Gerät niedrig ein. Wenn dir der Ton unangenehm ist, stoppe ihn. Die Wellenformen kannst du auch stumm vergleichen.\n\nHier stehen ein tiefer und ein hoher Ton nebeneinander. Bei welcher Welle liegen zwei aufeinanderfolgende Wellenberge näher beieinander? Schau dir bei beiden denselben Zeitabschnitt an.\n\n[Zwei Wellen vergleichen](lesson:audio-wave-intro)\n\n## Wie oft schwingt die Welle pro Sekunde? {#learn}\n\nZupfst du an einem Gummiband, schwingt es um seine Ruhelage. Auch Instrumente und Lautsprecher versetzen die Luft in Schwingung. Die Zahl der Wiederholungen pro Sekunde heißt Frequenz und wird in Hertz (Hz) gemessen.\n\nIm Versuch hat der tiefere Ton 500 Hz, der höhere 1.000 Hz. Die höhere Schwingung wiederholt sich in derselben Zeit doppelt so oft. Eine Verdopplung der Frequenz entspricht einer Oktave. Die Höhe der Welle heißt Amplitude. Sie lässt sich unabhängig von der Frequenz verändern.",
    "search": [
      "Tonhöhe",
      "Frequenz",
      "Hertz",
      "Schwingung",
      "Oktave",
      "Sinuswelle"
    ],
    "practice": {
      "cases": [
        "500 Hz",
        "1.000 Hz"
      ],
      "fields": [
        "Frequenz (Hz)",
        "Periodendauer (ms)",
        "Wellenform (Amplitude −0,12 bis +0,12)"
      ]
    },
    "sourceRevision": "38b0440218c5c595acea703c15090275595f50cd4050489c35ebee5b26f39866"
  },
  {
    "id": "audio-wave-use",
    "title": "Gleiche Tonhöhe, andere Klangfarbe",
    "source": "## Mehrere Wellen in einem Ton {#learn}\n\nEine Flöte und ein Saiteninstrument kannst du auch dann unterscheiden, wenn beide denselben Ton spielen. Für die Klangfarbe kommt es unter anderem darauf an, welche Frequenzen im Ton zusammenkommen und wie stark sie sind.\n\nNimm eine Grundschwingung mit 500 Hz und addiere Wellen mit 1.000 Hz und 1.500 Hz. Diese beiden Obertöne haben die zwei- und dreifache Grundfrequenz. In der zusammengesetzten Welle wiederholt sich die Form weiterhin im Rhythmus von 500 Hz. Zur Klangfarbe trägt auch bei, wie sich ein Ton beim Einsetzen entwickelt.\n\nDigitaler Ton besteht aus Messwerten in gleichmäßigen Abständen. Diese Messung heißt Abtastung. Bei der Quantisierung wird der gemessene Wert auf eine darstellbare Stufe gerundet.\n\n## 500 Hz beibehalten und den Klang ändern {#try}\n\nDreh vor dem Anhören die Lautstärke herunter. Für den stummen Vergleich schau auf den Wert bei 500 Hz und auf die beiden anderen Frequenzen. Was hat sich an der Wellenform verändert? Was bleibt als Anhaltspunkt für die Tonhöhe erhalten? Auch der Gesamtpegel kann sich ändern. Welcher Klang dir gefällt, bleibt dir überlassen.\n\n[Die Welle mit und ohne Obertöne vergleichen](lesson:audio-wave-use)\n[Amplituden nach Frequenz messen](article:eq-analysis#learn)",
    "search": [
      "Oberton",
      "Grundfrequenz",
      "Klangfarbe",
      "Spektrum",
      "Abtastung",
      "Quantisierung"
    ],
    "practice": {
      "cases": [
        "Grundschwingung",
        "Mit Obertönen"
      ],
      "fields": [
        "Grundfrequenz (Hz)",
        "Amplitude bei 500 Hz",
        "Amplitude bei 1.000 Hz",
        "Amplitude bei 1.500 Hz",
        "Wellenform (Amplitude −0,12 bis +0,12)"
      ],
      "question": "Was bleibt gleich, wenn du die beiden Obertöne hinzufügst?",
      "choices": [
        "Grundfrequenz",
        "Alle Frequenzanteile",
        "Wellenform"
      ],
      "correct": 0,
      "hint": "Schau zuerst auf 500 Hz und vergleiche dann 1.000 und 1.500 Hz.",
      "explanation": "Die Grundfrequenz bleibt bei 500 Hz. Mit den Obertönen ändert sich die Wellenform."
    },
    "sourceRevision": "b41b1ae8a8d00e01b51a015af789fb5a1d2a936c293ad174c5889c95605ebca4"
  },
  {
    "id": "audio-wave-analysis",
    "title": "Verraten die Abtastwerte den ursprünglichen Ton?",
    "source": "## Wechsle das Vorzeichen und die Abtastpunkte decken sich {#try}\n\nBei einer Abtastrate von 48 kHz sehen die Messwerte einer 30-kHz-Sinuswelle aus, als stammten sie von einer anderen Frequenz. Vergleiche die Kurven für 30 kHz und 18 kHz im selben Zeitabschnitt. Die Linien zeigen die fortlaufenden Wellen, die Punkte die Messwerte. Zum selben Zeitpunkt liegen die Punkte spiegelbildlich zur waagerechten Achse. Der Versuch bleibt stumm.\n\n[Die Spiegelfrequenz untersuchen](lesson:audio-wave-analysis)\n\n## Was 48.000 Messungen pro Sekunde offenlassen {#learn}\n\nBei 48.000 Abtastungen pro Sekunde liegt die n-te Messung bei n/48000 Sekunden. Weil 30.000 = 48.000−18.000 gilt, lässt sich sin(2π×30000n/48000) als sin(2πn−2π×18000n/48000) schreiben. Für ganzzahliges n ergibt das −sin(2π×18000n/48000). Betrachtet man die Beträge der Frequenzanteile, erscheint in beiden Fällen ein Anteil bei 18 kHz.\n\nWenn eine kontinuierliche Frequenz in den Abtastwerten als andere Frequenz erscheint, spricht man von Aliasing. Die halbe Abtastrate ist die Nyquist-Frequenz, hier also 24 kHz. Bei Aufnahmen dämpft ein Filter höhere Frequenzen vor der Abtastung. Das ist eine Grenze der Messung. Der Hörbereich ist eine eigene Frage.",
    "search": [
      "Aliasing",
      "Spiegelfrequenz",
      "Nyquist-Frequenz",
      "Abtastrate",
      "Fourier",
      "30 kHz",
      "18 kHz"
    ],
    "practice": {
      "cases": [
        "30 kHz abtasten",
        "Mit der 18-kHz-Welle vergleichen"
      ],
      "fields": [
        "Frequenz in den Abtastwerten (Hz)",
        "Größte Abweichung nach Vorzeichenwechsel",
        "Sinuswelle und Abtastpunkte"
      ],
      "question": "Als welche Frequenz erscheinen 30 kHz bei einer Abtastrate von 48 kHz?",
      "choices": [
        "6 kHz",
        "18 kHz",
        "24 kHz"
      ],
      "correct": 1,
      "hint": "Schreib 30.000 als 48.000−18.000. Was bleibt an den Abtastpunkten übrig?",
      "explanation": "Die Abtastwerte der 30-kHz-Welle stimmen mit denen der 18-kHz-Welle überein, wenn du das Vorzeichen umkehrst."
    },
    "sourceRevision": "81d9641fddbe86b8478ba50c8d5d78a268364e55cbf8fbba33ad1bae7a6182bb"
  },
  {
    "id": "audio-level-intro",
    "title": "Was passiert, wenn die Welle höher wird?",
    "source": "## Zwei Pegel im Vergleich {#try}\n\nStell die Lautstärke am Gerät vor dem Anhören niedrig ein. Stoppe den Ton, wenn er dich stört. Du kannst auch nur die Wellenformen und Zahlen betrachten.\n\nBeide kurzen Töne haben 1.000 Hz. Vergleiche die Wellen mit derselben Skala. Die Berge liegen zeitlich übereinander, reichen bei einer Welle aber höher.\n\n[Die Lautstärke an der Welle ablesen](lesson:audio-level-intro)\n\n## Schwingungshöhe und Lautstärke {#learn}\n\nDie Amplitude gibt an, wie weit eine Welle von ihrer Ruhelage ausschlägt. Hier sind die Amplituden 0,05 und 0,10. Das zweite Signal ist stärker. Weil beide dieselbe Frequenz haben, kannst du beim Anhören den Lautstärkeunterschied vergleichen.\n\nSoll nur dein Musiktitel leiser werden, nimm den Lautstärkeregler im Musikplayer. Wenn auch die Effekte leiser werden sollen, nutze die Gesamtlautstärke im Spiel. [Musikplayer bedienen](article:music#player) · [Toneinstellungen des Spiels](article:settings#options)",
    "search": [
      "Amplitude",
      "Lautstärke",
      "Wellenform",
      "leiser Ton",
      "Spitzenwert",
      "Anhören"
    ],
    "practice": {
      "cases": [
        "Amplitude 0,05",
        "Amplitude 0,10"
      ],
      "fields": [
        "Frequenz (Hz)",
        "Maximale Amplitude",
        "Wellenform (Amplitude −0,12 bis +0,12)"
      ]
    },
    "sourceRevision": "65b2ca6a4398c3dc2e176cfcdb36c44f6f5dba31ca52335cf01c8464f0b0c20e"
  },
  {
    "id": "audio-level-use",
    "title": "Doppelte Amplitude. Wie viele Dezibel sind das?",
    "source": "## Dieselbe Welle in Zahlen {#try}\n\nVergleiche beim 1.000-Hz-Ton 0,10 mit dem Bezugswert 0,05. Lies bei beiden den höchsten Punkt der Welle ab und bilde das Verhältnis. Wenn du auch hören möchtest, dreh vorher die Lautstärke herunter.\n\n[Das Amplitudenverhältnis messen](lesson:audio-level-use)\n\n## Wann 6 dB und wann 3 dB herauskommen {#learn}\n\nDezibel (dB) beschreiben ein Verhältnis. Dafür musst du festlegen, welche Größe du vergleichst und welcher Wert der Bezug ist. Für die Amplituden gilt 0,10 ÷ 0,05 = 2 und damit 20 × log₁₀(2) ≈ 6,02 dB. Das Pluszeichen zeigt, dass die Amplitude gegenüber dem Bezugswert größer ist.\n\nFür gleichartige Schallwellen im selben Medium ist die Intensität proportional zum Quadrat der Schalldruckamplitude. Doppelte Amplitude bedeutet vierfache Intensität. Dann gilt 10 × log₁₀(4) ≈ 6,02 dB. Bei doppelter Intensität erhältst du 10 × log₁₀(2) ≈ 3,01 dB.\n\nIn der Spielpause kannst du die Standardmusik und deine eigene Musik leiser stellen oder anhalten lassen. Beobachte getrennt, ob der Ton verstummt und ob die Wiedergabeposition stehen bleibt. [Ton bei einer Spielpause einstellen](article:settings#options)",
    "search": [
      "Dezibel",
      "dB",
      "Amplitudenverhältnis",
      "Intensitätsverhältnis",
      "Spitzenwert",
      "Absenkung"
    ],
    "practice": {
      "cases": [
        "Amplitude 0,05",
        "Amplitude 0,10"
      ],
      "fields": [
        "Amplitude im Ausgangssignal",
        "Änderung gegenüber dem Bezugswert (dB)",
        "Wellenform (Amplitude −0,12 bis +0,12)"
      ],
      "question": "Um wie viele dB liegt 0,10 ungefähr über der Amplitude 0,05?",
      "choices": [
        "+3,01 dB",
        "+6,02 dB",
        "−6,02 dB"
      ],
      "correct": 1,
      "hint": "Berechne das Amplitudenverhältnis und nimm den Zehnerlogarithmus mal 20.",
      "explanation": "Das Verhältnis ist 2. Es gilt 20 × log₁₀(2) ≈ 6,02 dB."
    },
    "sourceRevision": "dff10d92453ce53261e1b684805522a33f3686262f0c70364be22fd361d12820"
  },
  {
    "id": "audio-level-analysis",
    "title": "Zeigt der digitale Pegel den Schalldruck am Ohr?",
    "source": "## Dezibel mit unterschiedlichen Bezugswerten {#learn}\n\nDer Sample-Spitzenwert ist der größte Betrag unter den Abtastwerten. Bei einer Bezugsamplitude von 1 ergibt ein Spitzenwert von 0,10 genau 20 × log₁₀(0,10) = −20 dBFS. Bezugsgröße für dBFS ist die digitale Vollaussteuerung. Der Schalldruckpegel dB SPL bezieht sich in Luft auf 20 µPa. LUFS beschreiben die Lautheit eines digitalen Signals anhand festgelegter Frequenzgewichtungen und Messzeiträume.\n\nDieselbe Datei kann je nach Wiedergabegerät und Lautstärkeeinstellung am Ohr unterschiedlichen Schalldruck erzeugen. Um ihn aus einem digitalen Signal abzuschätzen, brauchst du Angaben zur Wiedergabe und zum Messort.\n\n## Warum die Wellenberge flach werden {#try}\n\nIn einem Schaubild begrenzen wir eine Welle der Amplitude 0,12 auf ±0,10. Vergleiche die ursprüngliche Form mit den abgeflachten Spitzen. Dieses Abschneiden heißt Clipping. Durch die neue Form entstehen Frequenzanteile, die vorher fehlten. Schau dir dieses Beispiel ohne Ton an.\n\n[Wellenbegrenzung und Einheiten untersuchen](lesson:audio-level-analysis)\n[Spitzen zwischen zwei Samples](article:audio-dynamics-analysis#learn)",
    "search": [
      "dBFS",
      "dB SPL",
      "LUFS",
      "Clipping",
      "Schalldruck",
      "Lautheit",
      "Spitzenpegel"
    ],
    "practice": {
      "cases": [
        "Ursprüngliche Wellenform",
        "Schema mit Begrenzung bei ±0,10"
      ],
      "fields": [
        "Größte Amplitude der Wellenform",
        "Sample-Spitzenpegel (dBFS)",
        "Wellenform (Amplitude −0,12 bis +0,12)"
      ],
      "question": "Lässt sich aus −20 dBFS allein der Wert in dB SPL am Ohr bestimmen?",
      "choices": [
        "Nur mit Angaben zur Wiedergabe und Messposition",
        "Immer −20 dB SPL",
        "Immer 20 dB SPL"
      ],
      "correct": 0,
      "hint": "Was passiert am Ohr, wenn du bei derselben Datei die Lautstärke am Gerät änderst?",
      "explanation": "Der Bezugswert für dBFS ist die digitale Vollaussteuerung. Der Schalldruck hängt vom Gerät, von der Lautstärke und vom Messort ab."
    },
    "sourceRevision": "0ad2c0de41c3fdcda18f0813967eb63d6cd83789fd6cd01810d6b0f4ee0472b3"
  },
  {
    "id": "audio-deesser-intro",
    "title": "Ein hoher Ton blitzt kurz auf",
    "source": "## Wann sich der hohe Ton bemerkbar macht {#try}\n\nDreh vor dem Abspielen die Lautstärke deines Geräts herunter. Wenn dich der Ton stört, kannst du sofort stoppen. Den höheren Frequenzanteil kannst du auch stumm anhand der Messwerte verfolgen.\n\nZu einem durchgehenden tiefen Ton kommt kurz ein hoher hinzu. Schalte die Bearbeitung um und beobachte, an welcher Stelle sich etwas ändert. Getrennt betrachtet zeigt sich: Der tiefe Ton bleibt erhalten.\n\n[Den kurzen hohen Ton vergleichen](lesson:audio-deesser-intro)\n\n## Zischlaute im Gesang abmildern {#learn}\n\nBeim Singen können S- und Sch-Laute besonders auffallen. Diese Laute heißen Zischlaute. Ein De-Esser dämpft einen gewählten hohen Frequenzbereich, wenn er deutlich hervortritt. Der Versuch mit dem künstlichen Ton zeigt, wie sich dieser Bereich in einem ansonsten laufenden Signal bemerkbar macht.\n\nIm Musikplayer findest du den De-Esser im Reiter „Klang“. Stört dich nur ein kurzer Moment, kannst du zunächst hören oder messen, welcher Bereich dort auffällt. [Klangeinstellungen des Musikplayers](article:music#effects)",
    "search": [
      "De-Esser",
      "Zischlaut",
      "S-Laut",
      "hoher Ton",
      "Anhören",
      "Frequenzband"
    ],
    "practice": {
      "cases": [
        "Ohne Bearbeitung",
        "Mit De-Esser"
      ],
      "fields": [
        "Änderung bei 650 Hz (dB)",
        "Änderung bei 6.500 Hz (dB)"
      ]
    },
    "sourceRevision": "311acebfaf52fe6fcc2876f9efc529dfb225942999c87b8beea1f795eb2fee9e"
  },
  {
    "id": "audio-deesser-use",
    "title": "Nur den hervorstechenden hohen Ton absenken",
    "source": "## Entscheiden, wann die Bearbeitung einsetzen soll {#learn}\n\nIst ein Frequenzbereich den ganzen Titel über zu stark, kannst du ihn mit dem EQ absenken. Stören nur ein paar kurze Stellen, kommt ein De-Esser infrage. Er reagiert, wenn der Anteil im gewählten Bereich hervortritt.\n\nWähle die Frequenz, die erkannt werden soll, dann den Schwellenwert und die maximale Absenkung. Bei niedrigerer Schwelle spricht die Bearbeitung auch auf schwächere Töne an. Wenn du den Mix verringerst, bleibt mehr vom Originalsignal erhalten. Hohe Frequenzen können dem Titel auch guttun. Welche Absenkung passt, hängt vom Musikstück ab.\n\n## Prüfen, ob der tiefe Ton erhalten bleibt {#try}\n\nDreh vor dem Anhören die Lautstärke am Gerät herunter. Im Übungsklang liegen zwei unterschiedlich lange hohe Töne mit 6.500 Hz über einem Ton mit 650 Hz. Lass den De-Esser eingeschaltet und wechsle nur die Schwelle von −27 dB auf −20 dB. Die Messwerte zeigen die Änderung gegenüber dem unbearbeiteten Signal während des längeren hohen Tons. Untersuche, wie sich der hohe und der tiefe Anteil verändern. Beim Anhören kannst du entscheiden, welche Einstellung dir besser gefällt.\n\n[Absenkung im Zielbereich prüfen](lesson:audio-deesser-use)\n[Die Bandbreite des EQ vergleichen](article:eq-use#learn)",
    "search": [
      "De-Esser",
      "EQ",
      "Frequenzband",
      "Schwellenwert",
      "maximale Absenkung",
      "Mix"
    ],
    "practice": {
      "cases": [
        "Schwelle −27 dB",
        "Schwelle −20 dB"
      ],
      "fields": [
        "Änderung bei 650 Hz (dB)",
        "Änderung bei 6.500 Hz (dB)"
      ],
      "question": "Bei welcher Schwelle wird der Anteil bei 6.500 Hz stärker abgesenkt?",
      "choices": [
        "Schwelle −27 dB",
        "Schwelle −20 dB",
        "Beide wirken gleich"
      ],
      "correct": 0,
      "hint": "Suche bei 6.500 Hz die am stärksten negative Änderung.",
      "explanation": "Bei −27 dB sinkt der Anteil bei 6.500 Hz um etwa 6 dB, bei −20 dB um etwa 2,55 dB. Bei 650 Hz ändert sich in beiden Fällen höchstens rund 0,01 dB."
    },
    "sourceRevision": "a17a1f432f56f6bab8e633588c8061d694533cfe0af60bf8be1120bfbff142fc"
  },
  {
    "id": "audio-deesser-analysis",
    "title": "Wie die Dauer eines hohen Tons seine Absenkung verändert",
    "source": "## Vom Erkennen zur Absenkung {#learn}\n\nDer De-Esser des Spiels filtert zuerst den Zielbereich heraus und verfolgt, wie sich seine Stärke über die Zeit ändert. Der geglättete Verlauf heißt Hüllkurve. Liegt der erkannte Pegel über der Schwelle, steigt die gewünschte Absenkung um den Betrag über der Schwelle × (1−1/Verhältnis). Sie endet am eingestellten Maximum. Beispiel: Bei −16 dB, einer Schwelle von −27 dB und einem Verhältnis von 4:1 ergibt 11 × (1−1/4) zunächst 8,25 dB. Bei einer Obergrenze von 6 dB bleiben 6 dB als gewünschte Absenkung.\n\nDie Absenkung baut sich über die Attack-Zeit auf. Sinkt der Pegel, nimmt sie in der Release-Zeit wieder ab. Das Spiel bewegt dafür einen Glockenfilter um den Zielbereich. Andere De-Esser senken bei Bedarf das gesamte Signal oder nur einen getrennten Frequenzbereich ab. Kann dein Gerät die dynamische Bearbeitung des Spiels nicht ausführen, bleibt eine statische Bandbearbeitung.\n\n## Einen langen und einen kurzen hohen Ton vergleichen {#try}\n\nIn beiden Übungsklängen liegt über einem tiefen Ton von 650 Hz ein hoher Ton von 6.500 Hz mit gleicher Spitzenamplitude. Der 300 ms lange hohe Ton setzt 450 ms nach Beginn des Übungsklangs ein und wird je 10 ms ein- und ausgeblendet. Der 10 ms lange hohe Ton setzt nach 960 ms ein und wird je 2 ms ein- und ausgeblendet. Wähle eine Dauer, um die Amplituden vor und nach der Verarbeitung und ihre Änderung ohne Ton zu messen.\n\nStell zum Anhören zuerst die Lautstärke deines Geräts niedrig ein. Vergleiche „Vor der Verarbeitung abspielen“ und „Nach der Verarbeitung abspielen“. Mit „Stopp“ kannst du jederzeit aufhören. Der lange hohe Ton wird um etwa 6 dB abgeschwächt, der kurze allein um etwa 0,41 dB. Beim kurzen Ton ist der Unterschied schwer zu hören. Schau dir deshalb auch den Messwert bei 6.500 Hz an. Direkt nach einem langen hohen Ton kann noch eine Absenkung anliegen und den kurzen Ton stärker abschwächen.\n\n[Zwei Tondauern messen und anhören](lesson:audio-deesser-analysis)",
    "search": [
      "Hüllkurve",
      "Attack",
      "Release",
      "Verhältnis",
      "Range",
      "Pegelreduktion",
      "Bandaufteilung"
    ],
    "practice": {
      "cases": [
        "Hoher Ton mit 300 ms",
        "Hoher Ton mit 10 ms"
      ],
      "fields": [
        "Amplitude vorher",
        "Amplitude nachher",
        "Änderung bei 6.500 Hz (dB)"
      ],
      "question": "Du beginnst jedes Mal ohne Absenkung aus einem früheren Ton. Wo steigt die Absenkung stärker an?",
      "choices": [
        "Beim 300-ms-Ton",
        "Beim 10-ms-Ton",
        "Bei beiden gleich"
      ],
      "correct": 0,
      "hint": "Die Absenkung braucht Zeit, um sich aufzubauen. Vergleiche die Änderung bei 6.500 Hz in beiden Ergebnissen.",
      "explanation": "Beim längeren Ton nähert sich die Absenkung ihrer Obergrenze. Der kürzere Ton endet schon vorher."
    },
    "sourceRevision": "48c8a2c9eacc1dea50b8442016c2f143c365df30f10214689a7f31093b5be368"
  },
  {
    "id": "audio-dynamics-intro",
    "title": "Springt die Lautstärke beim Titelwechsel oder mittendrin?",
    "source": "## Drei Situationen unterscheiden {#learn}\n\nEin leiser Titel endet und der nächste kommt dir plötzlich viel lauter vor. Die Normalisierung pro Titel kann solche Unterschiede verringern. Sie analysiert den ganzen Titel und bestimmt einen Korrekturwert.\n\nInnerhalb eines Titels hilft der „Wiedergabe-Leveler“: Er passt die Lautstärke während der Wiedergabe an. Ein Limiter hält kurze Spitzen unter einer eingestellten Grenze. Welche Bearbeitung passt, erkennst du daran, wann der Unterschied auftritt.\n\nEin Kompressor bremst den Pegelanstieg oberhalb eines Schwellenwerts. In einem einfachen Beispiel mit einem Verhältnis von 4:1 wird aus 4 dB über der Schwelle am Eingang 1 dB über der Schwelle am Ausgang. Wenn du den Limiter einschaltest, arbeitet der Web-Audio-Kompressor mit dem spieleigenen Spitzenschutz zusammen. Der Leveler gleicht den Pegel während der Wiedergabe separat aus. Beide Einstellungen sind optional.\n\n## Pegelunterschiede beobachten {#try}\n\nDie Spitzenwerte werden ohne Ton gemessen. Wähle jeden Fall und vergleiche die beiden Anzeigen. Schau auf den Unterschied zwischen zwei Ausschnitten, zwischen den Hälften desselben Signals und vor und nach der Bearbeitung einer kurzen Spitze.\n\n[Drei Arten von Pegelunterschieden vergleichen](lesson:audio-dynamics-intro)\n[Klangeinstellungen öffnen](article:music#effects)",
    "search": [
      "Normalisierung",
      "Leveler",
      "Limiter",
      "Titelwechsel",
      "Spitze",
      "Dynamik",
      "Kompressor",
      "Kompression",
      "Schwellenwert",
      "Kompressionsverhältnis",
      "compressor"
    ],
    "practice": {
      "cases": [
        "Unterschied zwischen Titeln",
        "Erste und zweite Titelhälfte",
        "Kurze Spitze"
      ],
      "fields": [
        "Spitzenwert zum Vergleich",
        "Spitzenwert im zweiten Fall"
      ]
    },
    "sourceRevision": "3543cc09ff51374958d35dd841f63f7200d553952c2bcabe962a5ed49e44bd99"
  },
  {
    "id": "audio-dynamics-use",
    "title": "Ein fester Wert pro Titel oder eine laufende Korrektur?",
    "source": "## Die erste und zweite Titelhälfte vergleichen {#try}\n\nBeide Messungen verwenden dieselbe drei Sekunden lange Sinuswelle mit 1 kHz. In der Mitte steigt die Amplitude von 0,025 auf 0,10. Wähle nacheinander die feste Korrektur pro Titel und den Echtzeit-Leveler. Vergleiche die angezeigten Verstärkungswerte für beide Hälften.\n\n[Die beiden Korrekturen vergleichen](lesson:audio-dynamics-use)\n\n## Wann der Korrekturwert feststeht {#learn}\n\nDie Normalisierung pro Titel berechnet die Verstärkung aus der Lautheit des gesamten Titels. Solange Analyse und Einstellung gleich bleiben, hält sie diesen Wert während des Titels. Bei Stille oder fehlender Analyse fügt das Spiel keine analysebasierte Verstärkung hinzu.\n\nDer Echtzeit-Leveler passt die Verstärkung an den Pegel während der Wiedergabe an. Fällt das Signal unter die Gate-Schwelle, geht die angestrebte Korrektur gegen 0 dB. Verfolge den Verlauf in beiden Abschnitten. Wenn eine leise Einleitung leise bleiben soll, kannst du auch eine Einstellung mit weniger Veränderung ausprobieren.",
    "search": [
      "feste Verstärkung",
      "Integrated LUFS",
      "Lautheitsnormalisierung",
      "Leveler",
      "Gate",
      "Stille"
    ],
    "practice": {
      "cases": [
        "Feste Korrektur pro Titel",
        "Echtzeit-Leveler"
      ],
      "fields": [
        "Verstärkung in der ersten Hälfte (dB)",
        "Verstärkung in der zweiten Hälfte (dB)"
      ],
      "question": "Welche Bearbeitung wendet dieselbe Korrektur auf beide Hälften der Audiodatei an?",
      "choices": [
        "Normalisierung pro Titel",
        "Echtzeit-Leveler",
        "Beide in jedem Fall"
      ],
      "correct": 0,
      "hint": "Eine Bearbeitung nutzt die Analyse des Titels. Die andere folgt dem laufenden Signal.",
      "explanation": "Die feste Korrektur bleibt bei gleichen Analysewerten und Einstellungen bestehen. Der Leveler passt sich dem Signal an."
    },
    "sourceRevision": "384757afca690b7d952c75926daaaa96748ed03751d5e7a418a8d9ea95a83c72"
  },
  {
    "id": "audio-dynamics-analysis",
    "title": "Ein Wellenberg zwischen zwei Samples",
    "source": "## Vier Punkte pro Periode einer 12-kHz-Welle {#learn}\n\nBei 48 kHz Abtastrate liegen in jeder Periode eines 12-kHz-Sinus vier Messpunkte. Beginnt die Welle um π/4 phasenverschoben, entspricht der Betrag jedes Messpunkts dem 1/√2-Fachen der Wellenamplitude. Bei einer Amplitude von 0,08 hat die kontinuierliche Welle eine Spitze von etwa −21,94 dB bezogen auf 1. Der größte Sample-Wert entspricht ungefähr −24,95 dBFS. Die Wellenberge liegen zwischen den Messpunkten.\n\nDie geschätzte Spitze der rekonstruierten Welle heißt True Peak. Die Analyse des Spiels ergibt hier ungefähr −21,94 dBTP. Beim letzten Limiter des Spiels wird die Begrenzung anhand der tatsächlich ausgegebenen Samples geprüft. Achte darauf, welchen Spitzenwert du jeweils vor dir hast.\n\n## Zwei Spitzenwerte ohne Ton vergleichen {#try}\n\nVergleiche für dieselbe 12-kHz-Sinuswelle die Sample-Spitze (dBFS) und den durch Interpolation geschätzten True Peak (dBTP).\n\n[Sample-Spitze und geschätzten True Peak vergleichen](lesson:audio-dynamics-analysis)\n\nEin Rechenbeispiel zeigt, wie die Normalisierung pro Titel den Pegel bestimmt. Von −24 LUFS zum Ziel −18 LUFS fehlen +6 dB. Liegt der geschätzte Spitzenpegel bei −4 dBTP und die Obergrenze bei −1 dBTP, bleiben +3 dB Spielraum. Vergleiche das mit der maximalen Anhebung von +12 dB. Der kleinste der drei Werte ist +3 dB.\n\nNach der Normalisierung für den Titel folgen EQ, De-Esser, Leveler und Limiter. Wie sich die späteren Stufen und die Lautstärke am Gerät auswirken, lässt sich dort gesondert untersuchen. Für Rundfunklautheit gelten eigene Messvorschriften. Die Auswertung im Spiel ist für Mono und Stereo ausgelegt und hat als Voreinstellung −18 LUFS.",
    "search": [
      "True Peak",
      "dBTP",
      "dBFS",
      "Limiter",
      "Attack",
      "Lautheit",
      "Interpolation"
    ],
    "practice": {
      "cases": [
        "Sample-Spitze (dBFS)",
        "Interpolierte Spitzenschätzung (dBTP)"
      ],
      "fields": [
        "Spitzenpegel (dB)"
      ],
      "question": "Welcher Spitzenwert der 12-kHz-Welle liegt näher an der Bezugsamplitude 1?",
      "choices": [
        "Spitze der Samples",
        "Interpolierter Schätzwert",
        "Beide sind gleich"
      ],
      "correct": 1,
      "hint": "Liegt ein Messpunkt genau oben auf dem Wellenberg? Achte auf die Phasenverschiebung.",
      "explanation": "Die Spitze liegt zwischen zwei Samples. Die Interpolation ergibt ungefähr −21,94 dBTP."
    },
    "sourceRevision": "a1dadeab5415fb9af8f30d956c60728afb3fa6c09ee3257d7e63129c82152fb6"
  },
  {
    "id": "audio-playback-intro",
    "title": "Einen Titel auswählen, anhören und wieder stoppen",
    "source": "## Mit zwei Übungstiteln ausprobieren {#try}\n\nWähle Titel A oder B. Die Übung prüft mit einem synthetischen Titel automatisch den Start, die Pause, das Fortsetzen und das Stoppen der Wiedergabe. Lies den Titelnamen und das Ergebnis jeder Prüfung ab.\n\nDu kannst auch eine kurze Hörprobe des gewählten Titels abspielen und stoppen. Dreh vorher die Gerätelautstärke herunter und stoppe die Probe, wenn dich der Ton stört.\n\n[Einen Übungstitel auswählen und bedienen](lesson:audio-playback-intro)\n\n## Den Musikplayer im Abenteuer öffnen {#learn}\n\nÖffne im Pausenmenü „Musik“, um zum Musikplayer zu kommen. In der Bibliothek kannst du Dateien hinzufügen oder auf geeigneten Geräten einen Ordner verknüpfen. Wenn du zur Standardmusik zurückwechseln möchtest, findest du die Option ebenfalls unter „Musik“. Für die Übung brauchst du keine eigenen Dateien oder Ordner.\n\n[Bibliothek und Wiedergabe](article:music#player)",
    "search": [
      "Musikplayer",
      "Titel wählen",
      "Wiedergabe",
      "Pause",
      "Fortsetzen",
      "Stopp",
      "Standardmusik"
    ],
    "practice": {
      "cases": [
        "Titel A",
        "Titel B"
      ],
      "fields": [
        "Aktiver Titel",
        "Wiedergabe gestartet",
        "Pausiert",
        "Fortgesetzt",
        "Gestoppt"
      ]
    },
    "sourceRevision": "83b19ae20bfb1d74d424bef7e130eda1170b0270dfa4fd8e08009eb0c1b8bc55"
  },
  {
    "id": "audio-playback-use",
    "title": "Auf dieser Ebene soll derselbe Titel laufen",
    "source": "## Titelende und Ebenenwechsel {#learn}\n\nManchmal soll ein neuer Titel erst einsetzen, wenn du eine neue Ebene betrittst. Die Einstellung für den Titelwechsel im Musikplayer bestimmt, wann der nächste Titel beginnt.\n\n- Bei „Am Titelende“ geht es am Ende des Titels weiter. Ein Ebenenwechsel löst keinen Titelwechsel aus.\n- „Am Titelende und beim Ebenenwechsel“ reagiert auf beide Ereignisse.\n- Bei „Nur beim Ebenenwechsel“ hörst du den Titel auf derselben Ebene nach dem Ende erneut.\n\nOb nach Reihenfolge oder zufällig ausgewählt wird, ist eine eigene Einstellung. Damit legst du fest, welcher Titel als Nächstes kommt.\n\n## Zwei Auslöser vergleichen {#try}\n\nWähle nacheinander die drei Einstellungen und lies ab, welcher Titel nach dem Titelende und nach dem bestätigten Ebenenwechsel ausgewählt ist. Der Vergleich läuft ohne Ton. Suche die Einstellung, bei der Titel A auf derselben Ebene bleibt und Titel B auf der nächsten Ebene folgt.\n\n[Die Regeln für den Titelwechsel ausprobieren](lesson:audio-playback-use)",
    "search": [
      "Titelwechsel",
      "Nur Ebenenwechsel",
      "Titelende",
      "Zufallswiedergabe",
      "Reihenfolge",
      "Wiederholung"
    ],
    "practice": {
      "cases": [
        "Am Titelende",
        "Am Titelende und beim Ebenenwechsel",
        "Nur beim Ebenenwechsel"
      ],
      "fields": [
        "Direkt nach dem Titelende",
        "Direkt nach dem Ebenenwechsel"
      ],
      "question": "Welche Einstellung wiederholt den Titel auf derselben Ebene und wechselt ihn erst beim Ebenenwechsel?",
      "choices": [
        "Am Titelende",
        "Am Titelende und beim Ebenenwechsel",
        "Nur beim Ebenenwechsel"
      ],
      "correct": 2,
      "hint": "Beobachte getrennt, was am Ende des Titels und was beim Ebenenwechsel passiert.",
      "explanation": "Bei „Nur beim Ebenenwechsel“ wird der Titel auf derselben Ebene wiederholt. Auf der nächsten Ebene folgt ein anderer."
    },
    "sourceRevision": "453145854ca62115f7e96c05d11f8f22dae768be889d720fdd5bde1d72976bea"
  },
  {
    "id": "audio-playback-analysis",
    "title": "Was passiert mit dem nächsten Titel, wenn du umkehrst?",
    "source": "## Vorgemerkter Titel und laufender Titel {#learn}\n\nWechselt die Musik beim Übergang zur nächsten Ebene, kann der nächste Titel vorab vorgemerkt werden. Brichst du den Übergang ab, bleibt die Ebene dieselbe und der vorgemerkte Titel wird nicht verbraucht. Solange eine Vormerkung gilt, stößt das Titelende keinen weiteren Wechsel an. Erst wenn der Übergang feststeht, spielt der vorgemerkte Titel.\n\nIst ein Titel nicht auffindbar, prüfe die Freigabe für den verknüpften Ordner und den Speicherort der Originaldatei. Der JSON-Export des Abenteuers überträgt die Musikbibliothek nicht. Bewahre die Audiodateien auf und füge sie am Zielgerät über den passenden Weg wieder hinzu. [Spielstand speichern und übertragen](article:settings#saves)\n\n## Abbruch und Bestätigung getrennt ausprobieren {#try}\n\nDie Übung verwendet „Nur beim Ebenenwechsel“. Wähle nacheinander Abbrechen und Bestätigen, um ohne Ton zu vergleichen, was beim Wechselvorschlag während Titel A geschieht. Achte auf den vorgemerkten Titel, den aktiven Titel und die Zahl der neuen Titel im Verlauf. Die Berechtigungen deiner Dateien bleiben erhalten.\n\n[Untersuchen, wann der nächste Titel feststeht](lesson:audio-playback-analysis)",
    "search": [
      "Titelwechsel",
      "Vormerkung",
      "Abbruch",
      "Ebenenwechsel",
      "Audiodatei",
      "Offline",
      "Übertragung",
      "Dateiberechtigung"
    ],
    "practice": {
      "cases": [
        "Ebenenwechsel abbrechen",
        "Ebenenwechsel bestätigen"
      ],
      "fields": [
        "Vorgemerkter Titel",
        "Aktiver Titel",
        "Neue Titel im Verlauf"
      ],
      "question": "Titel A läuft. Du hast „Nur beim Ebenenwechsel“ gewählt und brichst den Ebenenwechsel ab. Welcher Titel bleibt?",
      "choices": [
        "Titel A",
        "Vorgemerkter Titel B",
        "Kein Titel"
      ],
      "correct": 0,
      "hint": "Die Vormerkung ist nur ein Vorschlag für den nächsten Titel. Wurde der Ebenenwechsel bestätigt?",
      "explanation": "Der Abbruch lässt die Vormerkung für B ungenutzt. Titel A läuft auf derselben Ebene weiter."
    },
    "sourceRevision": "d18162280b530801de6ed1fb1b0200696526d229c0a3b8a40903ea5d141e342d"
  },
  {
    "id": "image-collision-intro",
    "title": "Trau dich über die gemalte Brücke",
    "source": "## Dasselbe Bild, ein anderer Weg {#try}\n\nBeide Fälle nutzen dasselbe Bild der Brücke. Wähle den offenen und den blockierten Übergang und prüfe, ob du vom Start aus die Treppe erreichen kannst. Die Karte zeigt begehbare Felder und welche davon erreichbar sind.\n\n[Vergleiche die Karten der Brücke](lesson:image-collision-intro)\n\n## Bild und Wege haben eigene Einstellungen {#learn}\n\nMit einem festen Bild kannst du dein Gelände frei gestalten. Wenn das Brückengeländer oder ein Blätterdach Dinge verdecken soll, kommt es in den Vordergrund. Welche Felder deine Spielfigur betreten kann, hängt von der Begehbarkeit ab. Diese Prüfung heißt Kollisionsprüfung.\n\nUm die Wege im eigenen Projekt zu ändern, öffne in Popit den „Werkzeugkasten“ und wähle das Werkzeug für die Wege. Probiere zum Schluss im Testspiel aus, ob du über die Brücke kommst. [Projekte mit Bildern](article:workshop#projects)",
    "search": [
      "Festes Bild",
      "Vordergrund",
      "Begehbarkeit",
      "Bild",
      "Brücke",
      "Kollision"
    ],
    "practice": {
      "cases": [
        "Brückenfeld begehbar",
        "Brückenfeld gesperrt"
      ],
      "fields": [
        "Erreichbare Felder",
        "Kürzester Weg zur Treppe (Schritte)",
        "Begehbarkeitskarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start, G Treppe)"
      ],
      "question": "Was entscheidet bei demselben Brückenbild, ob du auf die andere Seite kommst?",
      "choices": [
        "Die Farbe des Bildes",
        "Die Begehbarkeit der Felder",
        "Die Position des Vordergrunds"
      ],
      "correct": 1,
      "hint": "Das Bild bleibt gleich. Vergleiche die Einstellungen für den Boden.",
      "explanation": "Das Brückenbild bleibt gleich. Welche Felder begehbar sind, entscheidet darüber, ob du die Treppe erreichst."
    },
    "sourceRevision": "112b32d9b600c58f4338af69fcb551ae7c7036e8ec1d89f49b4923c428afebb9"
  },
  {
    "id": "image-collision-use",
    "title": "Teile dein Bild in Felder zu 8 Pixeln auf",
    "source": "## Lege ein Raster über das Bild {#learn}\n\nEin Bild mit 64 Pixeln Breite und 56 Pixeln Höhe ergibt bei 8 Pixeln je Feld ein Raster aus 8 Spalten und 7 Zeilen. Bei 7 Pixeln sind es 10 Spalten und 8 Zeilen. Ganz rechts bleibt nur ein Pixel Bildbreite übrig. Wenn du die Begehbarkeit aus einer eigenen Datei importierst, müssen Breite und Höhe zu dem Raster passen, das die Pixelmaße des Bildes ergeben.\n\n## Öffne eine Lücke in der Wand {#try}\n\nDas Übungsbild misst 8 Spalten mal 7 Zeilen. Oben links liegt (0,0), die Spalten zählen nach rechts und die Zeilen nach unten. Der Start liegt bei (2,3), die Treppe bei (6,3). Vergleiche die geschlossene Spalte x=4 mit der Öffnung in Zeile y=2. Durch die Öffnung brauchst du in den vier Richtungen mindestens 6 Schritte bis zur Treppe.\n\n[Verbinde die Wege im Raster](lesson:image-collision-use)",
    "search": [
      "Festes Bild",
      "Pixel",
      "Kollisionsraster",
      "8 Pixel",
      "Treppe",
      "Koordinaten"
    ],
    "practice": {
      "cases": [
        "Raster ohne Wand",
        "Mittlere Spalte gesperrt",
        "Ein Feld in Zeile 2 offen"
      ],
      "fields": [
        "Erreichbare Felder",
        "Kürzester Weg zur Treppe (Schritte)",
        "Begehbarkeitskarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start, G Treppe)"
      ],
      "question": "Wie viele Schritte brauchst du vom Start mindestens zur Treppe, wenn ein Feld in Zeile 2 offen ist?",
      "choices": [
        "4 Schritte",
        "6 Schritte",
        "Unerreichbar"
      ],
      "correct": 1,
      "hint": "Um die geschlossene Spalte zu überqueren, gehst du von der Zeile der Treppe erst nach oben in Zeile 2.",
      "explanation": "Geh vom Start seitwärts, durch die Lücke in Zeile 2 und zurück zur Zeile mit der Treppe. Mit waagerechten und senkrechten Schritten ist der kürzeste Weg 6 Schritte lang."
    },
    "sourceRevision": "a51e339750eb4ad66ade1ccd4782348d1cad36d15f3f664ef830dc17958fd953"
  },
  {
    "id": "image-collision-analysis",
    "title": "Welche Pixel werden zu begehbaren Feldern?",
    "source": "## Ein Kollisions-PNG in Nullen und Einsen umwandeln {#learn}\n\nBeim Import eines Kollisions-PNG berechnet das Spiel (299R+587G+114B)÷1000 aus den Werten R, G und B. In der Standardeinstellung ergeben ein berechneter Wert und eine Deckkraft α von jeweils mindestens 128 die 0 für begehbar. Alle anderen Felder bekommen die 1 für gesperrt. Das gilt für den Import. Ein separat angegebenes Gebiets-PNG verwendet Graustufen mit α255. Der Grauwert jedes Feldes dient als Gebiets-ID.\n\n## Finde das weiße Feld, das gesperrt bleibt {#try}\n\nSchau dir eine Maske aus 3×3 Feldern an. Das obere mittlere Feld ist weiß mit α127, das untere mittlere weiß mit α128. Überlege, welches Feld begehbar wird, und vergleiche die Werte nach dem Import. Oben in der Mitte steht eine 1, unten in der Mitte eine 0.\n\nBei der Lauflängencodierung, kurz RLE, speichert man, für wie viele aufeinanderfolgende Felder derselbe Wert gilt. Stimmen nach dem Lesen alle neun Werte überein, hat sich nur die Schreibweise geändert. Prüfe nach Änderungen an der Begehbarkeit auch den Rand, die Ein- und die Ausgänge.\n\n[Untersuche die Kollisionsmaske](lesson:image-collision-analysis)",
    "search": [
      "Kollisions-PNG",
      "RGBA",
      "Helligkeitswert",
      "Schwellenwert",
      "RLE",
      "Gebiets-ID",
      "Alpha"
    ],
    "practice": {
      "cases": [
        "Weiß mit α127",
        "Weiß mit α128"
      ],
      "fields": [
        "Wert der Kollisionsmaske"
      ],
      "question": "Welches weiße Feld ist nach dem Import begehbar?",
      "choices": [
        "Weiß mit α127",
        "Weiß mit α128",
        "Beide"
      ],
      "correct": 1,
      "hint": "Beide Felder haben dasselbe RGB-Weiß. Die Mindestdeckkraft ist 128, einschließlich 128 selbst.",
      "explanation": "Der aus RGB berechnete Wert und die Deckkraft müssen mindestens 128 betragen. Dann steht die 0 für begehbar. Weiß mit α127 ist gesperrt und ergibt 1."
    },
    "sourceRevision": "cc5c20d3ff9c3d06e9466bc9cbd2d3157bdfff737b59870b251de04954a1929e"
  },
  {
    "id": "visual-materials-intro",
    "title": "Lass das Muster durch dasselbe Orange schimmern",
    "source": "## Lege ein Muster unter das Orange {#try}\n\nWähle beide orangefarbenen Muster und vergleiche, wie viel vom Hintergrund durchscheint. Die ersten sechs Stellen des Farbcodes sind gleich. Was ändert sich am Ende des Codes und bei der Deckkraft?\n\n[Probiere Farbe und Deckkraft aus](lesson:visual-materials-intro)\n\n## Drei Werte ergeben eine Farbe {#learn}\n\n#FF8000 bedeutet Rot FF, Grün 80 und Blau 00. Als Dezimalzahlen sind das 255, 128 und 0. RGB setzt eine Farbe aus Rot, Grün und Blau zusammen. In einem HEX-Farbcode stehen die Werte als Hexadezimalzahlen hintereinander. Die 80 am Ende von #FF800080 gibt die Deckkraft an. Bei 255 ist die Farbe undurchsichtig, bei 0 ganz durchsichtig.\n\nMit Popit kannst du Teile des Bodens oder einzelner Objekte bemalen. Wenn die ganze Szene anders aussehen soll, passe den Hintergrund oder die Beleuchtung an. [Die Werkzeuge in Popit](article:workshop#edit)",
    "search": [
      "Farbe",
      "RGB",
      "HEX",
      "Transparenz",
      "Malen",
      "Alpha"
    ],
    "practice": {
      "cases": [
        "Orange mit α255",
        "Orange mit α128"
      ],
      "fields": [
        "HEX",
        "Deckkraft α"
      ],
      "question": "Welcher Wert hat sich geändert, als die Farbprobe durchsichtig wurde?",
      "choices": [
        "Rot",
        "Blau",
        "Deckkraft"
      ],
      "correct": 2,
      "hint": "Vergleiche die ersten 6 Stellen des Farbcodes und dann die 2 zusätzlichen Stellen am Ende.",
      "explanation": "RGB lautet beide Male 255, 128 und 0. Die Deckkraft sinkt von 255 auf 128."
    },
    "sourceRevision": "291b93e1d172d64316a6b6319feeeb61d6d6a9f62001cfb120e587e9f89f4419"
  },
  {
    "id": "visual-materials-use",
    "title": "Ändere den Farbton bei gleichem Helligkeitswert",
    "source": "## Welcher Regler hilft dir? {#learn}\n\nWelchen RGB-Wert müsstest du ändern, um mehr Blau zu sehen? Eine Abkürzung ist der Farbton H in HSV. H steht für den Farbton, S für die Sättigung und V für den größten der RGB-Werte, wenn sie auf den Bereich 0 bis 1 umgerechnet sind.\n\n## Mach aus Orange Blau {#try}\n\nWähle das orangefarbene und das blaue Muster. Nur H ändert sich von etwa 30° auf 210°, S und V bleiben bei 1. Der Farbcode wechselt von #FF8000 zu #0080FF. Die Farben können bei gleichem V verschieden hell wirken. Prüfe beim Färben eines Wegweisers, ob schon Form und Richtung des Pfeils den Weg zeigen.\n\n[Ändere nur den Farbton](lesson:visual-materials-use)\n[Mach die Anzeige leichter lesbar](article:settings#options)",
    "search": [
      "HSV",
      "Farbton",
      "Sättigung",
      "Helligkeitswert",
      "Anzeige",
      "Material",
      "Sichtbarkeit"
    ],
    "practice": {
      "cases": [
        "Orange, H ungefähr 30 Grad",
        "Blau, H 210 Grad"
      ],
      "fields": [
        "HEX",
        "Farbton H",
        "Sättigung S",
        "Helligkeitswert V"
      ],
      "question": "Welcher Wert unterscheidet sich, wenn Sättigung und Helligkeitswert gleich bleiben?",
      "choices": [
        "H (Farbton)",
        "S (Sättigung)",
        "V (Helligkeitswert)"
      ],
      "correct": 0,
      "hint": "In beiden Beispielen bleiben S und V bei 1.",
      "explanation": "S und V bleiben bei 1. Mit H auf 210 Grad entsteht RGB (0,128,255)."
    },
    "sourceRevision": "5297796e6f85df8e3cf6adacf0679198fdcc67ce4362e06aef138920ca09214c"
  },
  {
    "id": "visual-materials-analysis",
    "title": "So schließen die Muster an den Ecken an",
    "source": "## Speichere Richtungen als Bits {#learn}\n\nKacheln aus derselben Verbindungsgruppe schließen ihre Muster aneinander an. Norden steht für 1, Nordosten für 2 und Osten für 4. Addiere die Werte der Richtungen, in denen dieselbe Gruppe angrenzt. Die nordöstliche Ecke bleibt erhalten, wenn es auch nördlich und östlich einen Nachbarn gibt. Gilt die Regel an jeder Ecke, bleiben von 256 Anordnungen in 8 Richtungen noch 47 übrig.\n\nAuch bei Farben gibt es Schritte für die Darstellung. In Grau #808080 sind alle drei RGB-Werte 128. S ist 0 und V ist 128÷255. Beim Bearbeiten kann der Farbregler den vorherigen Farbton H behalten. Für die Umrechnung zurück in 8-Bit-RGB wird auf die nächste ganze Zahl gerundet.\n\n## Untersuche die Kachel im Nordosten {#try}\n\nBei Nordost allein bleibt nach dem Entfernen der Ecke der Wert 0. Mit den Nachbarn im Norden und Osten ergibt 1+2+4 den Wert 7. Vergleiche diese Regel für Materialanschlüsse in 8 Richtungen mit den Bedingungen für [waagerechte und senkrechte Schritte im Labyrinth](article:maze-analysis#learn).\n\n[Verbinde die Ecken von Kacheln](lesson:visual-materials-analysis)",
    "search": [
      "Verbundkacheln",
      "8er-Nachbarschaft",
      "Blob47",
      "Bit",
      "Farbton",
      "Unbunte Farbe",
      "Kollision"
    ],
    "practice": {
      "cases": [
        "Nur Nordost",
        "Nord und Nordost",
        "Nord, Nordost und Ost"
      ],
      "fields": [
        "Wert für die Anordnung der Nachbarn",
        "Wert nach der Eckprüfung"
      ],
      "question": "Bei welcher Anordnung bleibt die nordöstliche Ecke erhalten?",
      "choices": [
        "Nur Nordost",
        "Nord und Nordost",
        "Nord, Nordost und Ost"
      ],
      "correct": 2,
      "hint": "Nordost braucht sowohl Nord als auch Ost.",
      "explanation": "Bei Nordost allein wird aus 2 eine 0. Bei Nord und Nordost wird aus 3 eine 1. Mit Nord, Nordost und Ost bleibt die 7 erhalten."
    },
    "sourceRevision": "ce506920e04c27ed336fa8c9c2d9a72c01654a771d0e9d3addd93214c39b5cee"
  },
  {
    "id": "generation-compute-intro",
    "title": "Erzeuge ein anderes Gelände mit demselben Seed",
    "source": "## Wechsle die Erzeugungsmethode {#try}\n\nBenutze den Seed 27 vom Labyrinth und erzeuge diesmal Räume mit Verbindungsgängen. Die Größe bleibt bei 15×15 Feldern. Lege die Karten nebeneinander und suche einen schmalen Gang und einen etwas größeren Raum.\n\n[Vergleiche Gelände mit demselben Seed](lesson:generation-compute-intro)\n\n## Notiere Methode und Seed {#learn}\n\nDer Seed ist der Startwert für die Zahlenfolge, die beim Erzeugen der Karte verwendet wird. Eine Methode platziert Räume und verbindet sie mit Gängen. Eine andere gräbt Wege aus einem Feld voller Wände. Wenn du später zu einer gelungenen Karte zurückkehren möchtest, notiere neben dem Seed auch Methode und Größe.\n\n[So entsteht wieder dasselbe Labyrinth](article:maze-intro#learn) · [Erweiterte Erzeugung im Freien Spiel](article:free-play#generation)",
    "search": [
      "Geländegenerierung",
      "Seed",
      "Räume",
      "Höhle",
      "Ebene",
      "Labyrinth"
    ],
    "practice": {
      "cases": [
        "Labyrinth, Seed 27",
        "Räume, Seed 27"
      ],
      "fields": [
        "Bodenfelder insgesamt",
        "Erreichbare Felder",
        "Geländekarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start)"
      ],
      "question": "Was geschah mit den beiden Geländen, als du bei Seed 27 die Erzeugungsmethode geändert hast?",
      "choices": [
        "Dieselbe Form",
        "Unterschiedliche Formen",
        "Räume lassen sich nicht erzeugen"
      ],
      "correct": 1,
      "hint": "Die Karten sind gleich groß. Beim Graben von Gängen entstehen andere Bodenflächen als beim Platzieren von Räumen.",
      "explanation": "Auf 15×15 Feldern hat das Labyrinth 97 Bodenfelder, die Raumkarte 70. Die Böden liegen auch an anderen Stellen."
    },
    "sourceRevision": "218a8aadfd4b8f628abab7e3cc51cd19ebd607dbf4574bcd3dc898795aaa32bf"
  },
  {
    "id": "generation-compute-use",
    "title": "Wie viel Boden kannst du tatsächlich betreten?",
    "source": "## Leg die Karten von Seed 27 nebeneinander {#learn}\n\nAuf 15×15 Feldern erreichst du aus der Nähe der Mitte in einer Raumkarte 70 Bodenfelder, in einer Höhle 38 und in der Ebene 158. Weil bei der Raumkarte eine Wand in der Mitte stand, hat die Messung auf dem nächstgelegenen Weg begonnen. Mit Seed 28 sind es in derselben Reihenfolge 30, 88 und 162 Felder. Ein anderer Seed kann bei derselben Methode die begehbare Fläche verändern.\n\n## Wähle eine Landschaft, auf die du Lust hast {#try}\n\nWähle zuerst die Räume, die Höhle und die Ebene mit Seed 27. Suche auf den Karten weite Flächen und enge Kurven. Behalte dann den Geländetyp bei und wähle Seed 28, um die Zahl erreichbarer Bodenfelder zu vergleichen. In der Höhle steigt sie etwa von 38 auf 88.\n\n[Vergleiche Gelände mit zwei Seeds](lesson:generation-compute-use)\n[Weltauswahl und Systemlast](article:generated-worlds#select)",
    "search": [
      "Generierungstyp",
      "Erreichbarkeit",
      "Sichtweite",
      "Höhle",
      "Ebene",
      "Vergleich"
    ],
    "practice": {
      "cases": [
        "Räume, Seed 27",
        "Höhle, Seed 27",
        "Ebene, Seed 27",
        "Räume, Seed 28",
        "Höhle, Seed 28",
        "Ebene, Seed 28"
      ],
      "fields": [
        "Bodenfelder insgesamt",
        "Erreichbare Felder",
        "Geländekarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start)"
      ],
      "question": "Auf welchem Gelände mit Seed 27 erreichst du vom Start aus die meisten Bodenfelder?",
      "choices": [
        "Räume",
        "Höhle",
        "Ebene"
      ],
      "correct": 2,
      "hint": "Schau dir den Gesamtwert an und dann die erreichbaren Felder. Für diese Frage brauchst du die erreichbaren Felder.",
      "explanation": "Bei den Räumen waren es 70 Felder, in der Höhle 38 und in der Ebene 158. Gemessen wurde mit Seed 27 auf einer Karte von 15×15 Feldern."
    },
    "sourceRevision": "06fc37e0ebb46d0ca4126def337a24cc19b1591b1b899921a172724c99f4a09c"
  },
  {
    "id": "generation-compute-analysis",
    "title": "158 Bodenfelder, doch eines bleibt außer Reichweite",
    "source": "## Zähle alle Böden und dann die erreichbaren {#try}\n\nDie 15 × 15 Felder große Ebene mit Seed 4 hat 158 Bodenfelder. Von der Mitte aus erreichst du 157, wenn du nur nach oben, unten, links und rechts gehst. Vergleiche die Karten zu Seed 27 und 4 und suche auf der zweiten Karte das einzige mit × markierte Bodenfeld.\n\n[Zähle dieselbe Karte auf zwei Arten](lesson:generation-compute-analysis)\n\n## Vergleiche verschiedene Methoden bei derselben Eingabe {#learn}\n\nBeim Labyrinth gräbt der Generator so weit wie möglich weiter und kehrt bei einer Sackgasse zur letzten Abzweigung zurück. Diese Reihenfolge heißt Tiefensuche. In einer Höhle richtet sich die gleichzeitige Aktualisierung aller Felder nach der Anzahl der Wände im 3×3-Umfeld einschließlich des mittleren Feldes. Nach 5 Durchgängen prüft der Generator, welche Bodenfelder zusammenhängen. Die Arbeit bei einem Durchgang wächst proportional zur Rasterfläche.\n\nEin Verfahren, das aus dem Seed eine feste Zahlenfolge erzeugt, liefert Pseudozufallszahlen. Wenn du ein Ergebnis nachvollziehen möchtest, notiere auch Methode und Version, Größe, Eingaben und MOD-Konfiguration. Prüfe bei festem Gelände und anderen Erzeugungsmethoden für jede Welt, wo der Seed verwendet wird. [Einen Seed in MME angeben](article:generated-worlds#seed)",
    "search": [
      "Erreichbarkeit",
      "Tiefensuche",
      "Pseudozufall",
      "Generatorversion",
      "Lokale Regeln",
      "Komplexität"
    ],
    "practice": {
      "cases": [
        "Ebene, Seed 27",
        "Ebene, Seed 4"
      ],
      "fields": [
        "Bodenfelder insgesamt",
        "Erreichbare Felder",
        "Geländekarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start)"
      ],
      "question": "Wie viele Bodenfelder kannst du mit Seed 4 vom Start aus nicht erreichen?",
      "choices": [
        "0 Felder",
        "1 Feld",
        "4 Felder"
      ],
      "correct": 1,
      "hint": "Zieh die Zahl der erreichbaren Bodenfelder von der Gesamtzahl der Bodenfelder ab.",
      "explanation": "Von 158 Bodenfeldern sind 157 vom Start aus erreichbar. Zum letzten Feld führt kein Weg."
    },
    "sourceRevision": "581d0b7320f13d51c591b6941ed197df4025c74632c9fa7bf16e39ac8a0c3d86"
  },
  {
    "id": "dependency-graph-intro",
    "title": "Was sich ein Zusatzpaket ausleiht",
    "source": "## Hol zuerst das Paket, das etwas beisteuert {#learn}\n\nEin Paket für neues Gelände kann Wände und Böden aus einem anderen Paket verwenden. Ohne dieses zweite Paket funktioniert es nicht. Dann spricht man von einer erforderlichen Abhängigkeit. Schau in die Beschreibung des Pakets, welche MODs erforderlich sind. Prüfe bei vorhandenen Paketen auch, ob sie aktiv sind. Beim Deaktivieren bleiben die Dateien erhalten. Beim Löschen werden sie entfernt.\n\n## Kombiniere zwei Beispielpakete {#try}\n\nDas Beispielpaket Addon 1.0.0 braucht Base. Wähle einmal nur Addon und einmal zusätzlich Base 1.0.0. Wenn die Pakete in Ladereihenfolge erscheinen, sieh nach, welcher Name vorne steht.\n\n[Stelle die benötigten Pakete zusammen](lesson:dependency-graph-intro)\n\n[Verwalte MODs im Hauptspiel](article:mods#dependencies)",
    "search": [
      "MOD",
      "Abhängigkeit",
      "Materialpaket",
      "Aktivieren",
      "Deaktivieren",
      "Beispiel"
    ],
    "practice": {
      "cases": [
        "Nur Addon 1.0.0",
        "Addon und Base 1.0.0"
      ],
      "fields": [
        "Prüfergebnis",
        "Ladereihenfolge"
      ],
      "question": "Wenn beide Pakete zum Einsatz kommen, welches lädt zuerst?",
      "choices": [
        "Addon",
        "Base"
      ],
      "correct": 1,
      "hint": "Schau nach, welches Paket Addon benötigt.",
      "explanation": "Für Addon ist Base erforderlich. Die Prüfung geht durch, wenn Base zuerst geladen werden kann."
    },
    "sourceRevision": "e20b9b93c1400b31982f525e584dc596b65bcbce45e5270345cc7b1df4a4c752"
  },
  {
    "id": "dependency-graph-use",
    "title": "Neuer heißt bei Paketen nicht immer kompatibel",
    "source": "## Prüfe Base 1.0.0 und 2.0.0 {#try}\n\nIn der Übung stehen Base 1.0.0 und 2.0.0 bereit. Addon 1.0.0 braucht eine stabile Version von Base ab 1.0.0 und unter 2.0.0. Wechsle zwischen den beiden und schau, welche die Prüfung besteht. Notiere die funktionierende Kombination, damit du sie später wieder zusammenstellen kannst.\n\n[Prüfe, welche Version passt](lesson:dependency-graph-use)\n\n## Was du vor einer Änderung der Konfiguration prüfen kannst {#learn}\n\nWenn du ein Abenteuer fortsetzen möchtest, schau zuerst nach, welche MODs der Spielstand braucht. Beim Wechsel zu Vanilla werden zusätzliche MODs deaktiviert. Wenn du den Wechsel für den nächsten Start vormerkst, versucht das Spiel ihn einmal beim nächsten Start.\n\nUm dein Projekt auf einem anderen Gerät zu bearbeiten, nimm die Projektdatei. Wenn dasselbe Gelände als Ziel im Hauptspiel erscheinen soll, verwende eine MOD für das Hauptspiel. [MODs und Spielstände](article:mods#saves) · [Projekt exportieren](article:workshop#projects)",
    "search": [
      "Kompatibilität",
      "Version",
      "Erforderliche MODs",
      "Update",
      "Vanilla",
      "Projektdatei"
    ],
    "practice": {
      "cases": [
        "Addon und Base 1.0.0",
        "Addon und Base 2.0.0"
      ],
      "fields": [
        "Prüfergebnis",
        "Ladereihenfolge"
      ],
      "question": "Welche Version von Base lässt sich mit Addon 1.0.0 kombinieren?",
      "choices": [
        "1.0.0",
        "2.0.0",
        "Beide Versionen"
      ],
      "correct": 0,
      "hint": "Base muss mindestens Version 1.0.0 haben und unter 2.0.0 liegen.",
      "explanation": "Base 2.0.0 liegt außerhalb des Bereichs. Base 1.0.0 lässt sich mit Addon kombinieren."
    },
    "sourceRevision": "6e51c535cfc2dc6810bfca8b96afe183fabc7b5e9800680de071ef462f04c186"
  },
  {
    "id": "dependency-graph-analysis",
    "title": "Wenn kein Paket zuerst geladen werden kann",
    "source": "## Mach aus Paketen die Knoten eines Graphen {#learn}\n\nSchreib die Paketnamen auf und zeichne einen Pfeil von jedem Paket zu denen, die es braucht. Das ergibt einen Abhängigkeitsgraphen. Folge den Pfeilen und beginne die Ladereihenfolge bei den Paketen ohne weitere Abhängigkeiten. Wenn A von B und B von A abhängt, führt der Weg im Kreis. Keines der beiden kann zuerst geladen werden. Die Prüfung im Spiel lehnt so einen Zyklus ab.\n\nDie Versionsangabe „^1.0.0“ umfasst stabile Versionen ab 1.0.0 und unter 2.0.0. Fehlt eine optionale Abhängigkeit, kann das Spiel je nach Paketdefinition einen anderen Generator verwenden oder Teile des Materials weglassen.\n\n## Unterscheide einen Zyklus von einem fehlenden optionalen Paket {#try}\n\nPrüfe zuerst die gegenseitige Abhängigkeit von A und B und anschließend das Beispiel ohne optionales Paket. Im zweiten Beispiel wird statt des Waldes eine Höhle aus dem Grundspiel erzeugt und der Regenton weggelassen. Schau dir bei einem Problem mit den Paketen die angegebene Ursache an. Sie hilft dir bei der nächsten Entscheidung.\n\n[Prüfe Ladereihenfolge und Ersatz](lesson:dependency-graph-analysis)",
    "search": [
      "Abhängigkeitsgraph",
      "Zyklus",
      "Ersatz",
      "Fallback",
      "Ladereihenfolge",
      "SemVer"
    ],
    "practice": {
      "cases": [
        "A und B brauchen einander",
        "Ein optionales Paket fehlt"
      ],
      "fields": [
        "Prüfergebnis",
        "Ersatzgenerator",
        "Ausgelassenes Material"
      ],
      "question": "Bei welchem Beispiel lässt sich selbst mit beiden Paketen keine Ladereihenfolge festlegen?",
      "choices": [
        "A und B brauchen einander",
        "Ein optionales Paket fehlt"
      ],
      "correct": 0,
      "hint": "Folge den Pfeilen von beiden Paketen aus. Welches Paket müsste zuerst bereitstehen?",
      "explanation": "Egal, ob du mit A oder B anfängst, zuerst wäre immer das jeweils andere nötig. Fehlt das optionale Paket, kann der Generator eine Höhle erzeugen und der Regenton entfallen."
    },
    "sourceRevision": "2f2279a02d1609264f686f82d1820f0f46f6e548921c9b8090d9affc31d6b45b"
  },
  {
    "id": "game-design-intro",
    "title": "Lege einen Weg an und geh ihn gleich selbst",
    "source": "## Lege einen kurzen Weg an {#try}\n\nVergleiche ein Projekt mit offenem Weg und eines mit einer Wand in der Mitte. Suche auf der Karte einen begehbaren Weg vom Start zur Treppe. Wenn der Weg kurz vor der Treppe abbiegt, wo könntest du sie zum ersten Mal sehen?\n\n[Untersuche die Wege in einem kleinen Projekt](lesson:game-design-intro)\n\n## Zeit zum Bauen und Zeit zum Loslaufen {#learn}\n\nIm Gottmodus von „Meine Welten“ kannst du mit Wand- und Bodenpinsel im „Werkzeugkasten“ von Popit dein Gelände gestalten. Setz mit der „Wundertüte“ einen Gegner hinein und geh im direkten Testspiel selbst durch deine Karte. An einer Ecke, an der du die Orientierung verloren hast, kann später eine Dekoration oder ein Wegzeichen weiterhelfen.\n\n[Die Grundlagen von Popit](article:workshop#edit) · [Übe das Bauen in einem Projekt](lesson:workshop)",
    "search": [
      "Meine Welten",
      "Popit",
      "Gestaltung",
      "Leveldesign",
      "Bodenpinsel",
      "Direktes Testspiel"
    ],
    "practice": {
      "cases": [
        "Weg offen",
        "Weg durch Wand gesperrt"
      ],
      "fields": [
        "Treppe erreichbar",
        "Kürzester Weg (Schritte)",
        "Projektkarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start, G Treppe, E Gegner)"
      ],
      "question": "Mit welcher Einstellung würdest du das Testspiel beginnen, um die Treppe zu erreichen?",
      "choices": [
        "Weg offen",
        "Weg durch Wand gesperrt"
      ],
      "correct": 0,
      "hint": "Schau dir die Wand zwischen Start und Treppe an.",
      "explanation": "Bei offenem Weg erreichst du die Treppe vom Start aus in 6 Schritten. Wenn eine Wand die Spalte vollständig versperrt, ist die Treppe unerreichbar."
    },
    "sourceRevision": "af8ce2eb467d9f659bf9e4681ae8964a3073948ea7fd905a540dee6e29043b69"
  },
  {
    "id": "game-design-use",
    "title": "Auch ein Umweg kann zum Ausgang führen",
    "source": "## Gestalte den Weg zu derselben Treppe um {#learn}\n\nDie Beispielkarte ist 9×7 Felder groß. Der Start ist bei (1,3), die Treppe bei (7,3). Bei (5,3) steht ein Gegner auf Lv1. Auf geradem Weg erreichst du die Treppe in 6 Schritten. Sperrst du das Innere der Spalte x=4, liegen Start und Treppe in getrennten Bereichen. Mit einer Öffnung in Zeile y=1 beträgt der kürzeste Weg 10 Schritte. Beim Ausprobieren merkst du auch, wie weit du um die Kurve siehst und wann du den Gegner bemerkst.\n\n## Wähle eine Ecke für den Weg {#try}\n\nWähle den direkten Weg, die geschlossene Wand und die Wand mit einer Öffnung oben. Verfolge auf jeder Karte den Weg vom Start zur Treppe. Der Gegner bleibt am selben Ort. Soll die Treppe das Ziel sein, lass einen begehbaren Weg frei, auch wenn er einen Umweg macht.\n\n[Lege einen begehbaren Umweg an](lesson:game-design-use)\n[So benutzt du Treppen](article:exploration#stairs)",
    "search": [
      "Wegeführung",
      "Treppe",
      "Siegbedingung",
      "Durchgang",
      "Sichtweite",
      "Leveldesign"
    ],
    "practice": {
      "cases": [
        "Gerader Weg",
        "Mittlere Wand geschlossen",
        "Obere Zeile geöffnet"
      ],
      "fields": [
        "Treppe erreichbar",
        "Kürzester Weg (Schritte)",
        "Projektkarte (■ Wand, · erreichbarer Boden, × unerreichbarer Boden, S Start, G Treppe, E Gegner)"
      ],
      "question": "Wie viele Schritte brauchst du mindestens bis zur Treppe, wenn oben ein Feld geöffnet ist?",
      "choices": [
        "6 Schritte",
        "10 Schritte",
        "Unerreichbar"
      ],
      "correct": 1,
      "hint": "Überlege, wie viele zusätzliche Schritte nach oben und unten du für den Weg durch die Öffnung brauchst.",
      "explanation": "Zu den 6 waagerechten Schritten kommen 4 Schritte hinauf zur Öffnung und zurück. Zusammen sind es 10 Schritte."
    },
    "sourceRevision": "75213292adcfbb748e69e52661c9ada44878ce5403f37497736861a5cbdd6b15"
  },
  {
    "id": "game-design-analysis",
    "title": "Wenn etwas hakt, prüfe im Testspiel eine Regel nach der anderen",
    "source": "## Entscheide, worauf du beim Testen achten willst {#learn}\n\nWenn die Treppe das Ziel ist, prüfe den Weg vom Start. Geht es um den Boss, prüfe seine Platzierung. Bei einer Siegbedingung durch Besiegen aller Gegner müssen alle Gegner verschwinden. Beim Überleben musst du die vorgegebene Zeit durchhalten. Änderst du Weglänge und Gegnerstärke gleichzeitig, ist schwer zu erkennen, was das Projekt leichter oder schwerer gemacht hat. Nimm dir also vor dem Test vor, diesmal beispielsweise nur den Weg zu ändern.\n\n## Schau dir das Projekt an, nachdem der Gegner verschwunden ist {#try}\n\nDer Vergleich beginnt mit einem Projekt mit einem Gegner und verwendet einen vorbereiteten Zustand nach dem Kampf ohne den Gegner. Vergleiche die Gegnerzahl nach der Rückkehr vom direkten Testspiel in den Gottmodus und nach dem Rückgängigmachen im Verlauf. Öffne die Werkstattübung, um die Steuerung selbst auszuprobieren. In einem regulären Projekt stellt die Rückkehr zur Bearbeitung nach einem Komplettspiel den Zustand vor dem Test wieder her.\n\n[Vergleiche den Bearbeitungsstand nach dem Verschwinden des Gegners](lesson:game-design-analysis)\n[Testspiele im Hauptspiel](article:workshop#playtest)\n[Probiere die Steuerung in der Werkstattübung aus](lesson:workshop)",
    "search": [
      "Komplettspiel",
      "Direktes Testspiel",
      "Projekt wiederherstellen",
      "Leveldesign",
      "Siegbedingung",
      "Rückgängig"
    ],
    "practice": {
      "cases": [
        "Vor dem Testspiel",
        "Mit vorbereitetem Zustand nach dem Kampf in den Gottmodus zurückkehren",
        "Über den Verlauf rückgängig machen"
      ],
      "fields": [
        "Gegner im Projekt"
      ],
      "question": "Wie viele Gegner hat das Projekt nach der Rückkehr in den Gottmodus, wenn der Gegner im direkten Testspiel verschwunden ist?",
      "choices": [
        "0 Gegner",
        "1 Gegner",
        "2 Gegner"
      ],
      "correct": 0,
      "hint": "Für die ursprüngliche Aufstellung kannst du den Verlauf nutzen oder mit „Komplettspiel“ testen.",
      "explanation": "Änderungen im direkten Testspiel bleiben bei der Rückkehr in den Gottmodus erhalten. In diesem Beispiel sind es 0 Gegner. Über den Verlauf stellst du den einen Gegner wieder her."
    },
    "sourceRevision": "1a06c5f32fd6950b89ab19aa0735e218aeea7f8c8d358a1a85fbc1b49133a745"
  }
];
