export default [
  {
    "id": "combat-intro",
    "title": "A portata di spada o di tiro?",
    "source": "## Vai a segno una volta {#learn}\n\nVoltati verso il nemico e sferra un colpo di spada. Se colpisci a vuoto, avvicinati un po’ e riprova. Un colpo a segno basta per raggiungere l’obiettivo dell’esercizio.\n\nLa spada arriva poco lontano, davanti a te. Con l’arma da fuoco puoi raggiungere anche un nemico dall’altra parte del corridoio. Prova a fare un passo indietro dal punto in cui hai usato la spada. Riesci ancora a colpire?\n\n## Cambia arma nell’esercizio {#try}\n\n[Inizia l’esercizio dei comandi di base](lesson:basic). Gli obiettivi sono in quest’ordine: cammina, scatta, colpisci con la spada, cambia arma e vai a segno con un tiro. Per entrambe le armi, compare «Fatto!» quando il nemico perde HP. Se hai un dubbio sui pulsanti, consulta le indicazioni dell’esercizio o i [comandi di base](article:basic-controls#move).\n\nI punti EXP guadagnati nell’esercizio restano lì. Per riprovare gli stessi obiettivi, scegli «Ricomincia l’esercizio» dal menu di pausa.",
    "search": [
      "attacco",
      "spada",
      "arma da fuoco",
      "pistola",
      "cambio arma",
      "colpo a vuoto",
      "comandi di base"
    ],
    "sourceRevision": "65f85c03e02ecc6a683ae7ba366cd7fe8f5a9d5e14d48da9e968a396abe829a4"
  },
  {
    "id": "combat-use",
    "title": "Aggira il muro per liberare il tiro",
    "source": "## Libera la linea di tiro {#learn}\n\nHai un nemico a due passi eppure, quando spari, i suoi HP non calano. Immagina di tracciare una linea dritta tra te e il nemico: è la linea di tiro. Se attraversa un muro, spostati di lato finché il tiro è libero.\n\nQuando incontri più nemici in uno stretto corridoio, guarda che cosa c’è oltre il passaggio. In un punto più ampio, se i nemici si stringono davanti a te, puoi colpirne più di uno con una sola spadata. L’arma da fuoco colpisce un nemico alla volta, quando entra nel mirino.\n\n## Spara di lato al muro {#try}\n\n[Prova la linea di tiro](lesson:combat-use). Mira al nemico dietro il muro e spara una volta. Gira intorno al muro finché trovi un passaggio che porta al nemico. Voltati verso di lui e spara di nuovo. Cerca un punto da cui fargli perdere HP senza avvicinarti troppo.\n\nSe il passaggio è libero ma il colpo va a vuoto, controlla dove guarda il personaggio. Voltati verso il nemico e spara da fermo, così vedrai meglio il risultato.",
    "search": [
      "linea di tiro",
      "muro",
      "mira",
      "posizione",
      "corridoio",
      "più nemici"
    ],
    "sourceRevision": "01ec3fb5f245fd67f3f70fba3f1a3b880c1e34d842831351bdad89a70eda4cfe"
  },
  {
    "id": "combat-analysis",
    "title": "Prevedi i danni prima di sparare",
    "source": "## Cosa cambia quando varia solo la distanza? {#try}\n\n[Confronta un tiro da vicino e uno da lontano](lesson:combat-analysis). Il personaggio e il nemico sono entrambi di livello 1. In un corridoio senza muri in mezzo, spara una volta da 2 caselle e una da 8 caselle. Prima di sparare, stima quanti HP perderà il nemico. Per ogni prova il nemico parte con tutti i HP.\n\nIn queste condizioni, perderà da 5 a 8 HP nel primo caso e da 1 a 2 nel secondo. Sparando ancora dallo stesso punto, potresti ottenere un valore diverso. Per scoprire il massimo servono più prove di un semplice tiro per distanza.\n\n## Tieni la parte intera alla fine {#learn}\n\nPer un colpo d’arma da fuoco contro un nemico del tuo stesso livello, sottrai dall’attacco la metà della difesa del nemico. Moltiplica il risultato per il fattore di distanza e per quello casuale. Al livello 1, l’attacco del personaggio è 10 e la difesa del nemico è 5, quindi la differenza è 7,5. Il fattore di distanza per l’arma da fuoco vale 0,9 a 2 caselle e 0,3 a 8 caselle. Il fattore casuale va da 0,8 a 1,2. Tieni la parte intera dopo tutte le moltiplicazioni.\n\nA 10 caselle dallo stesso nemico, il fattore di distanza è 0,1. Anche con il fattore casuale al massimo, 1,2, ottieni 7,5 × 0,1 × 1,2 = 0,9. La linea di tiro è libera e il nemico è a portata, ma i suoi HP restano intatti.\n\nCambiando nemico, possono variare la difesa e la differenza di livello. Per capire l’effetto della distanza, tieni fissi il nemico e l’arma, come in questa prova.\n\nIn battaglia, COMBO conta i colpi consecutivi e TOTAL DAMAGE somma i danni inflitti durante la serie. Un colpo a danno zero dello stesso schieramento aumenta solo il contatore. Un colpo a danno zero dell’altro schieramento lascia intatta la combo in corso. Quando l’altro schieramento infligge danni, il suo contatore parte da uno. Allo scadere del tempo, il conteggio si azzera e l’indicatore scompare.",
    "search": [
      "danni",
      "calo con la distanza",
      "moltiplicatore",
      "attacco",
      "difesa",
      "casualità",
      "parte intera",
      "COMBO",
      "TOTAL DAMAGE",
      "danni totali",
      "danno cumulativo",
      "danno zero"
    ],
    "sourceRevision": "b409dc91a49ddf51d4539bb853c5a388d544da6cc397eee790fd4601fe6c2c98"
  },
  {
    "id": "power-intro",
    "title": "Leggi un miliardo a colpo d’occhio",
    "source": "Troppi zeri in fila? Cambia il formato del numero. [Cambia il formato al livello 71](lesson:power-intro) per vedere lo stesso valore scritto in modi diversi.\n\n## Leggi le cifre senza contare tutti gli zeri {#learn}\n1,000,000,000 J, 10億 J e 1.00×10⁹ J indicano tutti la potenza di combattimento al livello 71. Nel formato con le virgole puoi leggere le cifre a gruppi di 3, a partire da destra. Nel formato giapponese, 1億 vale cento milioni e dieci volte quella quantità si scrive 10億.\n\n1.00×10⁹ si legge «uno per dieci alla nona». Il piccolo 9 è l’esponente. Qui prendi 1 e lo moltiplichi per 10 per 9 volte. Così bastano pochi segni per scrivere un 1 seguito da 9 zeri.\n\n## Guarda il valore durante l’avventura {#try}\nMetti in pausa e seleziona «Personaggio». Vedrai la potenza di combattimento calcolata a partire dal livello attuale. Al livello 1 vale 100 J. La J è l’unità che accompagna questo valore nel gioco. I danni hanno un calcolo separato che tiene conto di attacco, difesa, arma e altre condizioni.\n\nSe cambi formato nell’esercizio, il livello e la potenza restano gli stessi. Trova «10億» nel formato giapponese, poi torna al formato scientifico e guarda il 9 in alto.",
    "search": [
      "potenza di combattimento",
      "cifre",
      "virgole",
      "miliardo",
      "sistema decimale",
      "esponente",
      "J"
    ],
    "sourceRevision": "cc54dc8eb72cdac295c523263abfdd4c3b5a14172c6385330b844882e10f1666"
  },
  {
    "id": "power-use",
    "title": "Quando scatta la notazione scientifica?",
    "source": "Al livello 70, il formato scientifico mostra ancora 794,328,235 J. Passa al livello 71 e vedrai comparire un piccolo 9 in alto.\n\n## La soglia del cambio di formato {#learn}\nIn questo gioco, il formato scientifico comincia a mostrare valori come 1.00×10⁹ J quando la potenza di combattimento raggiunge un miliardo. Il numero a sinistra, 1.00, si chiama coefficiente. Va moltiplicato per 10⁹. Per esempio, 2.5×10⁹ sono 2,5 miliardi.\n\nAnche le sigle K/M/B/T e il formato giapponese rendono più brevi i numeri grandi. B vale un miliardo e T mille miliardi, perciò 1 B e 10億 hanno lo stesso valore. Le sigle di origine inglese cambiano di mille in mille. Le unità giapponesi come 万, 億 e 兆 cambiano ogni diecimila.\n\nCon «Stile gioco per smartphone», 10¹² appare come «1T J» e 10¹⁵, che è mille volte più grande, come «1aa J». Dopo T, le sigle passano ad aa, ab e così via a ogni moltiplicazione per mille. La J finale accompagna la potenza di combattimento mostrata nel gioco.\n\n## Scegli il formato più leggibile {#try}\n[Confronta i livelli 70 e 71](lesson:power-use) mantenendo il formato scientifico. È comodo quando ci sono troppe cifre in fila. Se leggi meglio i valori espressi in 億 o 兆, prova i grandi numeri giapponesi. Per comunicare una potenza, puoi scegliere il formato che conosce chi la leggerà.\n\nCon la notazione logaritmica del gioco, al livello 71 leggerai «e9 J». Qui la e iniziale indica il formato. Il logaritmo in base 10 vale 9, quindi la potenza di combattimento è 10⁹ J.",
    "search": [
      "potenza di combattimento",
      "notazione scientifica",
      "coefficiente",
      "esponente",
      "logaritmo",
      "K/M/B/T",
      "miliardo",
      "soglia",
      "Stile gioco per smartphone",
      "notazione per smartphone",
      "1aa"
    ],
    "sourceRevision": "134e0aa9d0021098e868f84e31aebdc9e43d4c78c8a7653adc6f0df0c7a49d74"
  },
  {
    "id": "power-analysis",
    "title": "Dal numero abbreviato si può risalire all’originale?",
    "source": "1.231×10¹⁵ e 1.234×10¹⁵ diventano entrambi 1.23×10¹⁵ con il formato scientifico del gioco. Questi due esempi mostrano che cosa cambia con l’arrotondamento.\n\n## Che cosa rivela il coefficiente arrotondato {#learn}\nLa notazione scientifica esprime un numero positivo come il prodotto di un coefficiente tra 1 incluso e 10 escluso per una potenza intera di 10. Il gioco mostra il coefficiente con 2 decimali. Con l’esponente fisso a 15 e l’arrotondamento decimale ideale, i coefficienti da 1,225 incluso a 1,235 escluso vengono mostrati come 1.23. Dal valore sullo schermo puoi ricavare un intervallo per l’originale. Il gioco usa numeri binari a virgola mobile, perciò esattamente ai confini dell’intervallo può contare anche l’errore di rappresentazione.\n\nConfronta un intero positivo con le potenze di 10 per contarne le cifre. Da 10ⁿ incluso a 10ⁿ⁺¹ escluso, le posizioni sono n+1, da 10ⁿ alle unità. Per esempio, 10⁹ ha 10 cifre: un 1 e 9 zeri.\n\n## Il confine tra 512 e 513 cifre {#try}\n[Verifica il limite delle cifre estese](lesson:power-analysis) confrontando il livello 5100 con il 5101. Al livello 5100, la potenza è compresa tra 10⁵¹¹ incluso e 10⁵¹² escluso, quindi la parte intera ha 512 cifre. Al livello 5101 raggiunge 10⁵¹² e passa a 513 cifre. Deduci il numero di cifre dall’esponente, poi cambia formato.\n\nNel formato standard con virgole, oltre 512 cifre il gioco abbrevia il numero. Al livello 5101 appare «1×9[512]». Il 512 tra parentesi quadre è il numero di cifre decimali meno 1. Le virgole allungano il testo. Nella schermata Personaggio, se manca spazio il valore viene abbreviato anche con 512 cifre o meno.\n\nNel formato con virgole, a queste grandezze il gioco costruisce un valore approssimato a partire dalle prime 15 cifre circa. Vedere tutte le posizioni non rende esatta ogni cifra. L’esponente aiuta a confrontare gli ordini di grandezza. Per trovare una piccola differenza, usa il valore prima dell’arrotondamento.",
    "search": [
      "potenza di combattimento",
      "arrotondamento",
      "errore",
      "cifre significative",
      "coefficiente",
      "virgola mobile",
      "512 cifre",
      "513 cifre",
      "forma abbreviata"
    ],
    "sourceRevision": "6e2c1f49d13bd07451c1954867d925e692d0391234f536b91c8910c9a5e6bff3"
  },
  {
    "id": "eq-intro",
    "title": "Due note. Quale si farà sentire di meno?",
    "source": "## Ascolta due suoni brevi {#try}\n\nPer l’ascolto, abbassa il volume del dispositivo prima di avviare la riproduzione. Se il suono ti dà fastidio, fermalo. Puoi anche confrontare i valori sullo schermo in silenzio.\n\nSentirai una nota più grave e una più acuta insieme. Confronta il suono com’è all’inizio con quello in cui la nota acuta è attenuata. Ci sono ancora entrambe. Se fatichi a distinguerle, guarda prima il valore della nota grave e poi quello dell’acuta.\n\n[Confronta i due suoni](lesson:eq-intro)\n\n## Un controllo per ogni zona del suono {#learn}\n\nIl numero di vibrazioni al secondo si chiama frequenza e si esprime in hertz (Hz). Qui le due note sono a 700 Hz e 1.000 Hz. Abbassando il livello attorno a 1.000 Hz, la nota più grave può risaltare anche se la sorgente è la stessa.\n\nL’equalizzatore (EQ) regola il livello del suono nelle varie zone di frequenza. Lo trovi nella scheda «Suono» del lettore musicale. Se la voce in un brano ti sembra ovattata, prova ad abbassare un po’ la banda che dà fastidio e riascolta prima di alzare il volume generale.\n\n[«Suono» nel lettore musicale](article:music#effects)",
    "search": [
      "equalizzatore",
      "frequenza",
      "hertz",
      "qualità del suono",
      "gravi",
      "acuti",
      "ascolto",
      "EQ",
      "Hz"
    ],
    "sourceRevision": "6302e54946ed718c40530038d7776515c8e529550b417183c34f43b067db7d25"
  },
  {
    "id": "eq-use",
    "title": "E se volessi lasciare in pace la nota vicina?",
    "source": "## Scegli quanto allargare l’intervento {#learn}\n\nVuoi abbassare il suono attorno a 1.000 Hz, salvando più possibile la componente a 700 Hz. Oltre al livello da togliere, devi scegliere quanto allargare l’intervento attorno al centro.\n\nUn filtro a campana amplifica o attenua una zona attorno alla frequenza centrale. Nell’esercizio il centro è fisso a 1.000 Hz e il guadagno al centro a −6 decibel (dB). Un Q più alto restringe la banda interessata e riduce l’effetto sulle frequenze vicine. Un Q più basso serve quando vuoi intervenire su una zona più ampia.\n\n## Segui la componente a 700 Hz {#try}\n\nSe vuoi ascoltare, abbassa il volume prima della riproduzione. Puoi anche usare solo i valori. Prova una banda larga e una stretta sullo stesso suono breve. Verifica che in entrambi i casi la componente a 1.000 Hz si attenui. Poi guarda con quale impostazione si conserva di più quella a 700 Hz.\n\nIn questa prova, la banda stretta lascia più intatta la componente a 700 Hz. L’impostazione che trovi più gradevole dipende anche dal brano e dal tuo gusto. Il confronto dei livelli a 700 Hz risponde a una domanda precisa.\n\n[Confronta le larghezze dell’equalizzatore](lesson:eq-use)",
    "search": [
      "banda di frequenze",
      "filtro a campana",
      "frequenza centrale",
      "guadagno",
      "larghezza di banda",
      "equalizzatore",
      "Q",
      "EQ"
    ],
    "sourceRevision": "c4676dc6d88df92d6e0891d47ce34df3406dc7d907526334ea1fc29c8dc9be6d"
  },
  {
    "id": "eq-analysis",
    "title": "Misura l’effetto dell’EQ dalla forma d’onda",
    "source": "## Isola l’ampiezza di una frequenza {#learn}\n\nCon un’impostazione di −6 dB a 1.000 Hz, l’ampiezza di quella componente diventa circa 0,50 volte quella di partenza. Il picco dell’intera forma d’onda può cambiare in un altro modo perché si somma anche la componente a 700 Hz.\n\nPrendi il suono sintetico di un secondo e isola, nella stessa finestra di misura, le componenti a 700 Hz e 1.000 Hz. Quando la finestra contiene un numero intero di periodi, indica con x[n] gli N campioni e con θₙ = 2πfn/Fₛ la fase. f è la frequenza cercata, Fₛ quella di campionamento. Somma i prodotti x[n] cos θₙ per ottenere C e i prodotti x[n] sin θₙ per ottenere S. L’ampiezza A(f) vale (2/N) × √(C² + S²).\n\nDati B, l’ampiezza con EQ, e A, quella senza EQ, la variazione è 20 × log₁₀(B/A) dB. Se A vale 0, il rapporto non è definito. Se B vale 0, il valore in dB non è finito. Un tratto stabile di 0,50 secondi a 48 kHz contiene 24.000 campioni: 350 periodi a 700 Hz e 500 a 1.000 Hz. Quando la finestra non contiene periodi interi, le componenti vicine si mescolano e questo metodo perde precisione.\n\n## Verifica quello che ti aspetti {#try}\n\nPuoi misurare senza riprodurre il suono. Se vuoi anche ascoltare, abbassa prima il volume del dispositivo. Lascia il centro a 1.000 Hz e il guadagno a −6 dB, poi varia solo Q. Il rapporto a 1.000 Hz dovrebbe restare circa 0,50. Quello a 700 Hz dovrebbe avvicinarsi a 1 man mano che la banda si restringe.\n\nVerifica entrambi i risultati nei valori a schermo. Qui i dB esprimono un rapporto di ampiezze digitali alla stessa frequenza. La pressione sonora all’orecchio e il volume percepito di un brano richiedono altre misure e altre condizioni.\n\n[Misura le ampiezze per frequenza](lesson:eq-analysis)",
    "search": [
      "rapporto di ampiezze",
      "risposta in frequenza",
      "finestra di misura",
      "frequenza di campionamento",
      "decibel",
      "logaritmo decimale",
      "spettro",
      "dB",
      "EQ"
    ],
    "sourceRevision": "f587379ff5f7bab677d53c69f724464735d3f3b23b0f611cddfa519eb4c6e8ee"
  },
  {
    "id": "maze-intro",
    "title": "Ritrova lo stesso labirinto",
    "source": "Ti ricordi dove finiva quel vicolo cieco? Ricrea la mappa e guarda se il muro è ancora lì.\n\n## Ricrea la mappa {#try}\nGenera un labirinto di 15 caselle per 15 con il seed 27. Memorizza una svolta e genera di nuovo il labirinto con lo stesso seed. Prima di guardare le due mappe, prova a dire dove sarà la svolta.\n[Genera lo stesso labirinto](lesson:maze-intro)\n\n## Da dove parte la generazione {#learn}\nIl gioco si serve di una sequenza di numeri per scegliere in che direzione scavare i passaggi. Il valore iniziale da cui ricava la sequenza si chiama seed. In questo esercizio, se il seed, il metodo e le dimensioni sono uguali, muri e passaggi ricompaiono negli stessi punti.\nPer riprodurre un terreno durante l’avventura, annota anche tipo di generazione, dimensioni e mod attive. [Generazione avanzata in Gioco libero](article:free-play#generation)",
    "search": [
      "seed",
      "seme",
      "casualità",
      "stesso labirinto",
      "riprodurre un terreno",
      "mappa"
    ],
    "sourceRevision": "7b8a7ced6a28e4211012bf3845b814c64abbae340e5337b219233b8d40baa617"
  },
  {
    "id": "maze-use",
    "title": "Stessa superficie, percorsi diversi",
    "source": "Due labirinti con gli stessi punti di partenza e arrivo. Se hai fretta di arrivare, basta contare le caselle raggiungibili per capire dove la strada è più corta?\n\n## Cambia una sola condizione {#learn}\nEntrambi i labirinti misurano 15 caselle per 15. Tieni fissi il metodo e le dimensioni. Cambia solo il seed, da 27 a 28. L’area raggiungibile conta tutte le caselle a cui puoi arrivare dalla partenza, compresa la casella di partenza. La distanza minima è il minor numero di mosse per arrivare alla meta. Vale una mossa ogni passaggio alla casella sopra, sotto, a destra o a sinistra. A parità di area, bastano muri in punti diversi a cambiare la distanza.\nÈ come vedere la stazione dall’altra sponda di un fiume: è a due passi in linea d’aria, ma prima devi raggiungere un ponte. Nel labirinto, cerchi un passaggio nel muro.\n\n## Confronta area raggiungibile e distanza {#try}\nGenera una mappa con il seed 27 e una con il 28. Confronta le caselle accessibili dallo stesso punto di partenza e il percorso minimo verso lo stesso arrivo. Scegli il più breve, poi cerca sulla mappa dove comincia la deviazione.\n[Confronta le due mappe](lesson:maze-use)",
    "search": [
      "confronto tra labirinti",
      "area raggiungibile",
      "caselle accessibili",
      "distanza minima",
      "seed 27",
      "seed 28",
      "deviazione"
    ],
    "sourceRevision": "bec2aa4d78b45bf15dc0b2c9981d7aecee2197f03f377e2376bf300fe792d747"
  },
  {
    "id": "maze-analysis",
    "title": "Conta le distanze a strati",
    "source": "Assegna 0 alla partenza e 1 alle caselle raggiungibili con una mossa. Continua con 2 e 3, sempre sulle caselle ancora senza numero. Il numero assegnato all’arrivo è la distanza minima.\n\n## Come funziona la ricerca in ampiezza {#learn}\nOgni casella percorribile è un vertice. Un arco collega una coppia di caselle vicine in orizzontale o verticale e ha costo 1. In questo grafo, aggiungi alla fine di una coda ogni casella appena scoperta e preleva dalla testa, un elemento alla volta. Questo metodo è la ricerca in ampiezza (BFS).\nLe caselle escono dalla coda in ordine di distanza crescente. Se scopri una vicina per la prima volta partendo da una casella a distanza d, le assegni d＋1. Se esistesse un percorso più corto, la penultima casella di quel percorso sarebbe già stata esaminata e la vicina avrebbe già un numero. Quindi il primo numero assegnato è la distanza minima.\nPer un grafo con V vertici ed E archi rappresentato con liste di adiacenza, nel caso peggiore servono O(V＋E) operazioni. Nella griglia del gioco, prima della ricerca si prepara anche una tabella delle distanze per tutta la mappa. Con archi di costo diverso, confronti i percorsi in base alla somma dei costi.\n\n## Si può raggiungere la casella in diagonale? {#try}\nIn una griglia di 2×2 caselle, parti in alto a sinistra e vuoi arrivare in basso a destra. Le altre due caselle sono muri. Prevedi se puoi raggiungere la meta muovendoti solo orizzontalmente e verticalmente, poi confronta il risultato della ricerca. Qui misuri gli spostamenti nella griglia. Nell’avventura, i secondi effettivi dipendono dalla velocità e dai comandi.\n[Prova la griglia con i muri in diagonale](lesson:maze-analysis)",
    "search": [
      "ricerca in ampiezza",
      "BFS",
      "grafo",
      "vertice",
      "arco",
      "percorso minimo",
      "quattro vicini",
      "diagonale",
      "distanza minima"
    ],
    "sourceRevision": "2c35b7496589060867c8456aec8a138991c2467fcc0ff3fe30521d5298497862"
  },
  {
    "id": "growth-intro",
    "title": "Le due sfere dopo il combattimento",
    "source": "## Le sfere blu vengono da te {#learn}\nDopo aver sconfitto un nemico, fermati e guarda. Le sfere blu si avvicinano da sole al personaggio. Contengono punti esperienza, o EXP. Accumulandoli sali di livello e aumenti attacco e difesa.\nPer le sfere verdi, muoviti invece tu. Avvicinati per raccoglierle e recuperare HP. Nel frattempo i nemici continuano a muoversi, quindi guarda che cosa c’è intorno prima di andare a prenderle.\n\n## Confronta come si muovono le sfere {#try}\nNella [pratica dei comandi di base](lesson:basic), dopo gli attacchi, ti verrà chiesto di raccogliere sfere EXP e sfere curative. Aspetta per le blu e vai incontro alle verdi. Quando una sfera scompare, osserva come cambia l’indicatore EXP o HP.\nDurante l’avventura puoi controllare livello e HP in «Personaggio» nel menu di pausa. [Armi e crescita](article:combat#growth)",
    "search": [
      "EXP",
      "HP",
      "sfere",
      "crescita",
      "guarigione"
    ],
    "sourceRevision": "ba8e42e5ec7ea062487b14ee39b1a2764447442a77700f3cfee6024df2fba0d5"
  },
  {
    "id": "growth-use",
    "title": "Quale nemico affrontare dopo?",
    "source": "## Confronta il tuo livello con quello del nemico {#learn}\nUn nemico normale del tuo livello vale 150 EXP. Se è un livello sopra di te vale 300, se è un livello sotto ne vale 100. Puoi quindi ricevere una quantità diversa di EXP dallo stesso nemico dopo essere salito di livello.\nUn boss vale il doppio di un nemico normale dello stesso livello. Se vuoi accumulare EXP in fretta e punti a un nemico molto più forte, controlla prima gli HP rimasti e il percorso. In uno spazio dove puoi raggiungere le sfere curative, riprenderti può essere più facile che in un corridoio stretto.\n\n## Confronta le ricompense a parità di livello {#try}\nComincia con un nemico normale e un boss allo stesso livello. Poi confronta solo nemici normali e cambia la differenza di livello. [Confronta gli EXP dei nemici](lesson:growth-use)\nA parità di ricompensa, schivare un attacco annunciato dal boss o andare a curarti può richiedere più tempo. Tienilo presente quando scegli il prossimo nemico.",
    "search": [
      "EXP",
      "livello",
      "nemico",
      "boss",
      "ricompensa"
    ],
    "practice": {
      "cases": [
        "Nemico normale dello stesso livello",
        "Boss dello stesso livello",
        "Nemico normale un livello sopra",
        "Nemico normale un livello sotto"
      ],
      "fields": [
        "Livello del personaggio",
        "Livello del nemico",
        "EXP"
      ],
      "question": "Quante volte gli EXP di un normale nemico dello stesso livello dà il boss?",
      "choices": [
        "Uguali",
        "Il doppio",
        "Il triplo"
      ],
      "correct": 1,
      "hint": "Confronta i due casi a parità di livello del personaggio e del nemico.",
      "explanation": "Allo stesso livello, il nemico normale dà 150 EXP e il boss 300 EXP."
    },
    "sourceRevision": "ae7061375af0d24a308fcf5ecbafa4b0eb1cde8924a794469511b284774b0f87"
  },
  {
    "id": "growth-analysis",
    "title": "Anche gli EXP ancora a terra entrano nel calcolo",
    "source": "## Prevedi gli EXP del secondo nemico {#try}\nSei al livello 1, hai 900 EXP e sconfiggi due nemici normali di livello 1. Se sconfiggi il secondo prima di raccogliere la prima sfera, prenderai altri 150 EXP? [Verifica l’ordine delle sconfitte e il calcolo degli EXP](lesson:growth-analysis)\nIl primo nemico vale 150 EXP. Sommando quei punti nel calcolo della ricompensa successiva, superi 1.000 EXP e il livello previsto sale a 2. Il secondo nemico è un livello sotto e vale 100 EXP. Dopo aver raccolto entrambi, avrai livello 2 e 150 EXP.\n\n## Distingui livello previsto e livello effettivo {#learn}\nIl gioco stima il livello includendo gli EXP dell’avventura che devi ancora ricevere. Il passaggio di livello avviene quando gli EXP sono confermati, per esempio raccogliendo la sfera. I punti oltre 1.000 passano al livello successivo.\nGioco libero, Mugen Jigen, BlockDim normale e Sfida condividono i progressi del personaggio. I livelli guadagnati in pratica valgono solo lì. Controlla a quale personaggio si riferisce il livello anche per il risveglio al livello 1001 e per la [potenza di combattimento](article:power-intro#learn).",
    "search": [
      "EXP da raccogliere",
      "livello previsto",
      "livello effettivo",
      "ricompensa",
      "risveglio"
    ],
    "practice": {
      "cases": [
        "Primo nemico",
        "Secondo nemico",
        "Raccolta di entrambe le sfere"
      ],
      "fields": [
        "Livello effettivo",
        "Livello previsto",
        "EXP ottenuti",
        "EXP dopo la raccolta"
      ],
      "question": "Quanti EXP dà il secondo nemico se la prima sfera è ancora a terra?",
      "choices": [
        "100 EXP",
        "150 EXP",
        "300 EXP"
      ],
      "correct": 0,
      "hint": "Aggiungi gli EXP del primo nemico per stimare il livello del personaggio.",
      "explanation": "Con 150 EXP in più, il livello previsto è 2. Il secondo nemico è un livello sotto e dà 100 EXP."
    },
    "sourceRevision": "cd614c22700eaba83ac8f5620dec5178215fb6b8425e809d6ce641b45a3f6026"
  },
  {
    "id": "explore-intro",
    "title": "Prima della prossima svolta, guarda la mappa",
    "source": "## Trova la tua posizione sulla mappa {#learn}\nDopo due svolte simili è facile perdere l’orientamento. Cerca il simbolo del personaggio nella minimappa in alto a destra e guarda i muri e i passaggi vicini. Per vedere più lontano, metti in pausa e scegli il comando per aprire la mappa completa nella sezione «Mappa».\nPer guardarti intorno senza nemici, attiva la modalità esplorazione prima di partire in Gioco libero o BlockDim. Prova a prendere strade diverse e guarda quali zone appaiono sulla mappa.\n\n## Usa la mappa per arrivare alle scale {#try}\nNella seconda parte della [pratica dei comandi di base](lesson:basic), apri la mappa completa e poi raggiungi le scale. Trovi i comandi nella [sezione sulla mappa](article:basic-controls#map). Al piano successivo, confronta il punto in cui apri la mappa e l’area già visibile con quelli del piano precedente.",
    "search": [
      "mappa",
      "minimappa",
      "explorazione",
      "scale",
      "posizione"
    ],
    "sourceRevision": "1110f7c796738d66912ef47535665fd3691813c7f53cfc48733949e005432568"
  },
  {
    "id": "explore-use",
    "title": "Le scale sono vicine. Da dove ci arrivi?",
    "source": "## Confronta la mappa con i passaggi aperti {#try}\nAnche se la scala è appena dietro un muro, a volte devi girarci intorno per raggiungerla. In [Conta i passi della deviazione](lesson:explore-use), scegli il passaggio diretto e quello interrotto da un muro al centro. Confronta il numero minimo di passi. Prima di leggere il risultato, immagina quanti passi servono per uscire dalla fila e rientrarci.\nNella mappa completa del gioco puoi ingrandire e usare i dettagli per esaminare un punto. Se perdi l’orientamento, ingrandisci la zona attorno al personaggio e cerca insieme l’apertura del passaggio e il simbolo delle scale.\n\n## Segui le indicazioni della minimappa {#learn}\nLe impostazioni della minimappa permettono di mostrare i nemici e le indicazioni di percorso, oppure il tragitto verso le scale. Il tragitto verso le scale appare quando sono utilizzabili. Se manca, controlla i nemici rimasti e l’obiettivo del piano.\nNei piani di combattimento normali devi sconfiggere i nemici. Nei piani con un obiettivo specifico devi soddisfare quello. Le impostazioni della mappa cambiano le indicazioni, mentre le condizioni del piano rimangono le stesse. [Usare le scale](article:exploration#stairs)",
    "search": [
      "scale",
      "minimappa",
      "percorso",
      "muro",
      "distanza"
    ],
    "practice": {
      "cases": [
        "Passaggio diretto",
        "Passaggio attorno al muro"
      ],
      "fields": [
        "Minimo di mosse fino alla meta"
      ],
      "question": "Quante mosse servono come minimo per aggirare il muro e arrivare alla meta?",
      "choices": [
        "4 mosse",
        "5 mosse",
        "6 mosse"
      ],
      "correct": 2,
      "hint": "Conta le mosse in verticale necessarie per aggirare il muro.",
      "explanation": "Il muro costringe a passare sopra o sotto. Aggiungi 2 mosse alle 4 del percorso diretto e ottieni 6."
    },
    "sourceRevision": "e22af9f340662c36eef670398184f70afeff839017f8a5d95a01ed4fe979a068"
  },
  {
    "id": "explore-analysis",
    "title": "Quale pavimento conta nella percentuale di esplorazione?",
    "source": "## Calcola la percentuale di pavimento scoperto {#learn}\nSe hai scoperto 12 delle 20 caselle da contare, hai esplorato il 60%. Il gioco divide il pavimento scoperto per il totale di riferimento e arrotonda la percentuale all’intero più vicino. Al numeratore ci sono le sole caselle già scoperte.\nQuando un piano definisce un’area di pavimento raggiungibile, usa quella come riferimento entro la zona dell’obiettivo. Se il terreno non specifica un’area del genere, conta tutto il pavimento della mappa. Anche se il panorama si estende lontano, la sua estensione non fissa il denominatore.\n\n## Confronta esplorazione e possibilità di raggiungere la meta {#try}\nIn [Esamina le condizioni del terreno e del percorso](lesson:explore-analysis), confronta il passaggio chiuso e quello aperto. Conta da dove parti le caselle raggiungibili e valuta quante mosse servono per arrivare alla meta. Le caselle raggiungibili in questo confronto e quelle già scoperte dal personaggio sono misure diverse.\nLa percentuale indica quanto hai visto. Per sapere se devi arrivare al 100%, controlla l’obiettivo e lo stato delle scale del piano. [Come si calcola la distanza](article:maze-analysis#learn)",
    "search": [
      "percentuale",
      "esplorazione",
      "denominatore",
      "pavimento",
      "raggiungibilità"
    ],
    "practice": {
      "cases": [
        "Passaggio centrale chiuso",
        "Passaggio centrale aperto"
      ],
      "fields": [
        "Pavimento raggiungibile",
        "Minimo di mosse"
      ],
      "question": "Quando apri il passaggio centrale, dalla partenza riesci a raggiungere 9 caselle?",
      "choices": [
        "Sì",
        "Solo 4 caselle",
        "Solo 8 caselle"
      ],
      "correct": 0,
      "hint": "Aprendo il passaggio raggiungi anche il pavimento a destra e la casella del muro.",
      "explanation": "A passaggio chiuso raggiungi 4 caselle a sinistra. Aprendolo si aggiungono 4 a destra e 1 al centro."
    },
    "sourceRevision": "0a3d96afb2ae9472219ddb80f8a1c5215816ce2f6775ac1c881c6c67a98ab6aa"
  },
  {
    "id": "challenge-play-intro",
    "title": "Entra nel Bosco dei principianti",
    "source": "## Leggi i dettagli prima di entrare {#learn}\nDalla schermata iniziale apri «Gioca», poi «Sfida». Nel «Mondo della natura (mondo A)» scegli «Bosco dei principianti». I dettagli riportano il livello consigliato e il numero di piani. Il livello consigliato indica a grandi linee che nemici ti aspettano.\nEntra lo stesso personaggio che hai fatto crescere nell’avventura. Per fare i primi passi, può essere comodo scegliere un dungeon dal livello consigliato basso. Puoi consultare i dettagli di ogni dungeon prima di entrare.\n\n## Confronta il primo e l’ultimo piano {#try}\n[Confronta i piani del Bosco dei principianti](lesson:challenge-play-intro) per leggere le condizioni vicino all’ingresso e quelle dell’ultimo piano. Il bosco ha 10 piani e il boss ti aspetta in fondo. Il confronto non richiede di entrare nel dungeon dell’avventura. [Come scegliere una Sfida](article:challenge#select)",
    "search": [
      "Sfida",
      "Bosco dei principianti",
      "Mondo della natura",
      "piano",
      "livello consigliato"
    ],
    "practice": {
      "cases": [
        "Bosco dei principianti, 1F",
        "Bosco dei principianti, 10F"
      ],
      "fields": [
        "Piano attuale",
        "Numero di piani",
        "Boss",
        "Livello dei nemici"
      ],
      "question": "A quale piano del Bosco dei principianti ti aspetta il boss?",
      "choices": [
        "1F",
        "10F",
        "25F"
      ],
      "correct": 1,
      "hint": "Controlla il numero di piani e dove compare il boss.",
      "explanation": "Il bosco ha 10 piani. Il boss del 10F è al livello 15."
    },
    "sourceRevision": "77b6fd46bd1b8e2f29da2886aa19df69b03f4aa7af45426afe22d3ce9434fb70"
  },
  {
    "id": "challenge-play-use",
    "title": "Leggi i piani di un dungeon normale o misto",
    "source": "## Usa come riferimento il piano di Sfida {#learn}\nUn dungeon normale genera il terreno secondo le proprie regole. In uno misto, man mano che avanzi il gioco sceglie fra i generatori e i mondi disponibili. Se esce un mondo a più piani, usa uno dei suoi piani come terreno per la Sfida. Il piano del mondo originario può avere un numero diverso da quello della Sfida.\nPer riprendere, apri il comando di ripresa in Sfida dalla scelta del mondo e controlla dungeon e piano. I progressi del personaggio sono condivisi. Risultati e salvataggi intermedi di Sfida hanno uno spazio separato.\n\n## Capisci a quale mondo appartiene il numero {#try}\n[Confronta i piani di Sfida](lesson:challenge-play-use). Guarda un dungeon normale e uno misto del mondo A e confronta come scelgono il terreno. Il confronto mostra il piano della Sfida. Se un dungeon misto del gioco mostra anche il piano del mondo originario, prova a capire quale numero serve per riprendere.\nI colori richiamano l’elemento del mondo scelto. Per sapere come sono i passaggi e quali nemici troverai, controlla i dettagli e il terreno. [Dungeon normali e misti](article:challenge#layouts)",
    "search": [
      "Sfida",
      "dungeon normale",
      "misto",
      "piano originario",
      "ripresa"
    ],
    "practice": {
      "cases": [
        "Bosco dei principianti, 1F",
        "Torre della fine, 1F"
      ],
      "fields": [
        "Tipo di dungeon",
        "Piano attuale",
        "Numero di piani"
      ],
      "question": "Quale dungeon sceglie un mondo originario tramite sorteggio?",
      "choices": [
        "Bosco dei principianti",
        "Torre della fine",
        "Entrambi"
      ],
      "correct": 1,
      "hint": "Distingui i tipi normale e misto nei dettagli.",
      "explanation": "La Torre della fine è mista. Per riprendere dal 1F di entrambi si usa il numero di piano di Sfida."
    },
    "sourceRevision": "5713ee80d006ea55dbbc95f79bdc47f6495cdee11198fd2c1ed66195893ed7d9"
  },
  {
    "id": "challenge-play-analysis",
    "title": "Dopo il boss, che cosa manca per concludere la Sfida?",
    "source": "## Confronta gli ultimi piani {#learn}\nI mondi da A a J hanno 10 dungeon ciascuno. Il mondo X ne ha uno, per un totale di 101. Il 10F è l’ultimo piano nei mondi da A a J, il 25F nel mondo X. Il boss finale del Bosco dei principianti è al livello 15. All’ultimo piano del mondo X il livello base è 1025 e quello del boss è 1054.\nPer concludere la Sfida devi sconfiggere tutti i nemici previsti e il boss dell’ultimo piano e raggiungere le scale aperte mentre sei ancora in vita. Il risultato diventa definitivo dopo il conteggio degli EXP rimasti. Se ti fermi dopo il boss, salva, riprendi e controlla la strada verso le scale.\n\n## Quattro momenti dopo aver sconfitto il boss {#try}\n[Verifica quando si registra il successo](lesson:challenge-play-analysis). Il boss dell’ultimo piano del Bosco dei principianti è già a terra. Confronta quattro situazioni. Sei lontano dalle scale, sei sulle scale a 0 HP, le hai raggiunte da vivo con EXP da accreditare o hai già ricevuto gli EXP. Quando sale il contatore? Controlla il risultato della prova.\nPer riprendere una visita estratta in modalità mista, il gioco verifica le mod attive. Se un cambio di configurazione richiede di scartare un salvataggio intermedio, controlla quale. I vecchi salvataggi con un personaggio separato permettono di conservare i risultati prima di ricominciare il dungeon. [Riprendere una Sfida](article:challenge#resume)",
    "search": [
      "Sfida",
      "boss",
      "ultimo piano",
      "EXP",
      "completamento"
    ],
    "practice": {
      "cases": [
        "Lontano dalle scale",
        "Sulle scale a 0 HP",
        "Scale raggiunte, EXP da accreditare",
        "Scale raggiunte, EXP accreditati"
      ],
      "fields": [
        "Personaggio in vita",
        "Scale aperte raggiunte in vita",
        "EXP da accreditare",
        "Sfide completate"
      ],
      "question": "Dopo aver sconfitto il boss, quando aumenta il contatore della prova?",
      "choices": [
        "Quando il personaggio è lontano dalle scale",
        "Quando raggiunge le scale in vita con EXP da accreditare",
        "Quando raggiunge le scale in vita e gli EXP sono stati accreditati"
      ],
      "correct": 2,
      "hint": "Controlla se il personaggio è vivo, se ha raggiunto le scale aperte e se rimangono EXP da accreditare.",
      "explanation": "Il contatore passa a 1 quando il personaggio raggiunge le scale aperte in vita e gli EXP rimanenti sono stati accreditati. La sola sconfitta del boss non fa salire il contatore."
    },
    "sourceRevision": "f4d994e3da55c02ca8d389b76c3f7b2a5a09dc14ab02cd0be046095ff8b6097e"
  },
  {
    "id": "generation-intro",
    "title": "Che terreno vuoi esplorare?",
    "source": "## Parti dalla forma della mappa {#try}\nStanze collegate, una grotta piena di curve o un labirinto di passaggi stretti. Quale vuoi percorrere oggi? Guarda le [mappe di esempio dei generatori](lesson:generation-intro) e cerca biforcazioni e tratti rettilinei.\n\n## Scegli la destinazione {#learn}\nDalla schermata iniziale, apri «Gioca» e «Gioco libero» per scegliere mondo, dungeon e generazione. Alla voce Generazione scegli come viene creato il terreno. Attiva la modalità esplorazione prima di partire se vuoi passeggiare senza nemici. Lasciala disattivata per combattere.\nSe hai una partita di Gioco libero in corso, controlla destinazione e piano in «Continua». Se l’avvio di una partita nuova può incidere sul salvataggio, controlla quale avventura vuoi conservare prima di confermare. [Entrare in Gioco libero](article:free-play#depart)",
    "search": [
      "generazione",
      "Gioco libero",
      "stanze",
      "grotta",
      "labirinto"
    ],
    "practice": {
      "cases": [
        "Stanze e corridoi",
        "Grotta",
        "Labirinto"
      ],
      "fields": [
        "Metodo di generazione",
        "Seme",
        "Mappa",
        "Pavimento raggiungibile"
      ]
    },
    "sourceRevision": "9503c6a684f41bfb28a21e3e3132aa18b4e915c8007070e0ad57240b72f8596d"
  },
  {
    "id": "generation-use",
    "title": "Regola i pesi e annota il seme",
    "source": "## Scegli i terreni che possono uscire {#learn}\nIn Generazione avanzata di Gioco libero imposti candidati e pesi fra 0 e 10. Un peso di 0 esclude il candidato dal sorteggio. Se usi spesso una configurazione, controlla le condizioni e salvala nei preferiti.\nPer ritrovare un terreno, tieni fissi dimensioni, metodo, seme e mod attive. Il seme è un numero usato per generare il terreno. Se cambi candidati o pesi del sorteggio, puoi ottenere un altro metodo anche con lo stesso seme.\n\n## Tieni fisso il seme e cambia i pesi {#try}\n[Confronta i pesi con lo stesso seme](lesson:generation-use). Il sorteggio usa il seme 27 e due candidati, stanze collegate e grotta. Parti con entrambi i pesi a 3, poi alza a 7 solo il peso della grotta. La quota delle stanze collegate scende da 3÷6 a 3÷10. Come cambia l’esito di questo sorteggio? Infine porta il peso delle stanze a 0 per escluderle.\nPer confrontare i metodi di WorldGen, dalla schermata del titolo apri «Altro» → «I miei mondi» → «Crea da un mondo generato» → «Laboratorio di ricerca». In Fantasy Realms, distingui un mondo fisso già predisposto da uno che genera il terreno secondo le impostazioni. [Rigenerare il terreno durante la creazione](article:workshop#regenerate)",
    "search": [
      "peso",
      "seme",
      "sorteggio",
      "preferiti",
      "generazione avanzata",
      "Laboratorio di ricerca",
      "Research Lab"
    ],
    "practice": {
      "cases": [
        "Entrambi i pesi a 3",
        "Solo la grotta sale a 7",
        "Stanze collegate a 0"
      ],
      "fields": [
        "Peso delle stanze collegate",
        "Peso della grotta",
        "Seme del sorteggio",
        "Metodo estratto"
      ],
      "question": "Lascia a 3 le stanze collegate e alza da 3 a 7 il peso della grotta. Quale metodo esce con il seme 27?",
      "choices": [
        "Stanze collegate",
        "Grotta",
        "Nessuno dei due"
      ],
      "correct": 1,
      "hint": "Il seme resta lo stesso, ma la quota delle stanze collegate scende da 3÷6 a 3÷10.",
      "explanation": "In questo sorteggio escono le stanze collegate con entrambi i pesi a 3 e la grotta con i pesi a 3 e 7. Con peso 0 le stanze escono dal sorteggio e rimane solo la grotta."
    },
    "sourceRevision": "6db25b994bc2b25c5c2dbb440c209a7766d5f1fe42e2d31da0f5c28d63ee4221"
  },
  {
    "id": "generation-analysis",
    "title": "Che cosa serve per ricreare un terreno?",
    "source": "## Annota anche la versione e i candidati {#learn}\nLo stesso seme può dare un altro risultato se cambia il metodo che lo trasforma in terreno. Realm 1.1 e 1.2 di Fantasy Realms ne sono un esempio. Per aprire un vecchio salvataggio viene verificata la configurazione dei pacchetti usata allora. Una nuova partita usa quella attuale.\nLa compatibilità con i vecchi generatori può aggiungere effetti visivi come acqua o lava. Per sapere se un punto è percorribile o infligge danni, controlla le regole del terreno e del combattimento. In alcuni casi la grafica cambia mentre quelle regole restano le stesse.\n\n## Controlla una sola variazione per volta {#try}\n[Ripeti la generazione e confronta i metodi](lesson:generation-analysis). Ricrea la mappa con gli stessi input e verifica se muri e passaggi coincidono. Poi cambia solo il metodo. In WorldGen, annota anche il terreno scelto, la ricetta e la versione usata per generare biomi e geografia.\nNel laboratorio puoi confrontare algoritmi, pipeline e geografia. Provarne il risultato in un progetto segue un percorso diverso dall’entrare in un mondo MME convalidato. [Scelta del mondo e condizioni](article:generated-worlds#select)",
    "search": [
      "seme",
      "versione",
      "riproducibilità",
      "generazione precedente",
      "WorldGen"
    ],
    "practice": {
      "cases": [
        "Genera il labirinto con gli stessi input",
        "Genera una grotta con lo stesso seme"
      ],
      "fields": [
        "Metodo di generazione",
        "Seme",
        "Mappa",
        "Pavimento raggiungibile"
      ],
      "question": "Con lo stesso seme, muri e passaggi di labirinto e grotta coincidono?",
      "choices": [
        "Coincidono tutti",
        "Cambiando metodo cambia la disposizione",
        "Sono sempre simmetrici"
      ],
      "correct": 1,
      "hint": "Seme e dimensioni restano fissi. Individua la condizione che cambia.",
      "explanation": "Qui, cambiando metodo, cambia la disposizione. Ripetendo il metodo con gli stessi input puoi ricrearla."
    },
    "sourceRevision": "45d375e1478ea821658349967679a588e5028694baf859155d1969fc8543b6da"
  },
  {
    "id": "world-visits-intro",
    "title": "Due numeri per una visita",
    "source": "## Scegli prima di partire {#learn}\nPer esplorare un paesaggio a scelta, apri «Gioca» e poi MME. Nella selezione diretta puoi cercare per categoria o nome. Il sorteggio può scegliere la destinazione a partire dal tema o dalla geografia che preferisci.\nIn Mugen Jigen, avanzando visiti altri mondi. Se quello estratto ha più piani, la visita si svolge su uno dei piani giocabili. Sullo schermo vedi a che piano sei arrivato in Mugen Jigen e quale piano del mondo originario stai visitando.\n\n## Leggi i due numeri {#try}\n[Confronta gli indicatori di visita](lesson:world-visits-intro). Trova il piano raggiunto in Mugen Jigen e quello all’interno del mondo. Quando entri direttamente in un mondo MME, i suoi piani ti aiutano a capire cosa ti aspetta. [Visitare mondi in Mugen Jigen](article:mugen-jigen#visits)",
    "search": [
      "MME",
      "Mugen Jigen",
      "piano",
      "mondo",
      "visita"
    ],
    "practice": {
      "cases": [
        "Scegli il mondo direttamente",
        "Visitalo in Mugen Jigen"
      ],
      "fields": [
        "Piano esterno",
        "Piano del mondo originario"
      ],
      "question": "Che cosa indica 120F in «Mugen Jigen 120F / mondo originario 2F/3F»?",
      "choices": [
        "Il piano raggiunto nel mondo visitato",
        "Il piano raggiunto in Mugen Jigen",
        "Il numero di piani del mondo"
      ],
      "correct": 1,
      "hint": "Controlla se 120F è accanto a Mugen Jigen o al mondo originario.",
      "explanation": "Il 120F è il piano raggiunto in Mugen Jigen. Del mondo a 3 piani stai visitando il 2F."
    },
    "sourceRevision": "257f14c4e26da7bd11345c214c2808dbbdb839d5230a70d7e06cba24c91cf556"
  },
  {
    "id": "world-visits-use",
    "title": "Preferisci una geografia o un tema?",
    "source": "## Confronta le condizioni del sorteggio {#try}\n[Confronta le opzioni di sorteggio](lesson:world-visits-use). Usa lo stesso seme e confronta un sorteggio a tema fisso con uno a geografia fissa. Leggi le informazioni del mondo scelto per capire quale condizione era stata fissata. La prova non cambia la destinazione vera.\nTheme Random sceglie nel tema indicato e Geography Random nella geografia indicata. Mega Discovery sceglie sia tema sia geografia. Mega Chaos usa un sorteggio dedicato.\n\n## Controlla se puoi entrare adesso {#learn}\nNella scelta diretta del mondo trovi geografia, carico di elaborazione e mod richieste. C’è anche un’opzione per includere mondi pesanti o sperimentali. Se manca una mod o il terreno necessario, il gioco spiega perché non può aprire il mondo.\nPuoi usare il mondo come destinazione di Gioco libero o riprendere una partita MME dalla gestione dei salvataggi. Se un salvataggio non si apre, controlla le mod richieste e quale salvataggio sarebbe eliminato prima di confermare. [Salvataggi MME](article:generated-worlds#resume)",
    "search": [
      "MME",
      "Theme Random",
      "Geography Random",
      "sorteggio",
      "mondi"
    ],
    "practice": {
      "cases": [
        "Theme Random",
        "Geography Random"
      ],
      "fields": [
        "Modalità",
        "Tema",
        "Geografia",
        "Mondo"
      ],
      "question": "Quale modalità fissa prima la geografia?",
      "choices": [
        "Theme Random",
        "Geography Random",
        "Entrambe"
      ],
      "correct": 1,
      "hint": "Leggi la condizione fissata in ciascuna modalità.",
      "explanation": "In Theme Random scegli il tema e in Geography Random la geografia."
    },
    "sourceRevision": "1dbbb90a7972a0a4c72d319d018334da8521be178cbdc143deb2487aae33c6a7"
  },
  {
    "id": "world-visits-analysis",
    "title": "Come viene scelta la prossima visita in Mugen Jigen?",
    "source": "## Dal gruppo al piano da visitare {#learn}\nMugen Jigen raggruppa i candidati disponibili per tipo di esperienza. Fra gli altri ci sono generatori del gioco e delle mod, vecchi generatori, biomi, ricette, Fantasy Realms, WorldGen 4.5 e MME. Sceglie con uguale probabilità uno dei gruppi disponibili, poi il candidato e il piano interno.\nNomi alternativi e voci con lo stesso contenuto contano come un solo candidato. Nel sorteggio di MME come modalità separata si applicano tema, geografia e altre condizioni al gruppo dei mondi MME. Vengono verificati il catalogo distribuito e le destinazioni utilizzabili con la configurazione attiva.\n\n## Prevedi come riprendere dopo una modifica {#try}\n[Confronta la progressione e le condizioni di visita](lesson:world-visits-analysis). L’esercizio calcola il piano di partenza per due stati di prova. Nel gioco, se cambi mod durante la visita al 120F, riparti da quel piano con una nuova destinazione. Se avevi già completato il 120F, viene creata una visita dal piano esterno successivo. In entrambi i casi conservi la progressione raggiunta e la crescita del personaggio.\nPer riprendere vecchi salvataggi Mugen Jigen, controlla formato e piano. Se sono disponibili dungeon speciali, consulta il salvataggio della destinazione corrispondente. Per riprendere MME come modalità separata o isolare un salvataggio, consulta [Configurazione delle mod e salvataggi](article:mods#saves).",
    "search": [
      "Mugen Jigen",
      "famiglia",
      "pool",
      "mod",
      "piano esterno"
    ],
    "practice": {
      "cases": [
        "Visita al 120F in corso",
        "Visita al 120F completata"
      ],
      "fields": [
        "Piano esterno al salvataggio",
        "Piano da cui riparti dopo la modifica"
      ],
      "question": "Dopo aver completato il 120F e cambiato le mod, a quale piano viene creata una nuova visita?",
      "choices": [
        "119F",
        "120F",
        "121F"
      ],
      "correct": 2,
      "hint": "Il risultato della visita conclusa al 120F è già stato salvato.",
      "explanation": "Se hai completato il piano, passi al 121F. Se cambi mod durante il 120F, riparti dallo stesso piano con una nuova visita."
    },
    "sourceRevision": "dea967403cd3caf3b9f794500d92e544050509cc6ce82aad00b50d27d9a13730"
  },
  {
    "id": "block-combine-intro",
    "title": "Cambia un blocco e guarda che cosa cambia",
    "source": "## Sostituisci un blocco {#try}\n[Combina i blocchi in BlockDim](lesson:block-dim). Scegli una voce in ognuno dei quattro campi. Cambia solo 1st e apri i dettagli della combinazione per ottenere un dungeon diverso partendo dalla stessa dimensione. Quale differenza hai notato prima: livello, profondità o terreno?\n\n## Che cosa decidono i quattro campi? {#learn}\nLa dimensione dà il livello base. I blocchi 1st, 2nd e 3rd contengono valori che possono aumentare o ridurre il livello e modificare ampiezza e profondità. I tipi di generazione nei blocchi contribuiscono a scegliere il terreno.\nNESTED si imposta a parte. Cambialo mantenendo la dimensione e i tre blocchi e osserva il livello. Per entrare leggi [come partire in BlockDim](article:block-dim#launch).",
    "search": [
      "BlockDim",
      "dimensione",
      "blocco",
      "combinazione",
      "NESTED"
    ],
    "sourceRevision": "66e0db0ef3ecec5c6a2f6bd86bdeb3e9961f1b946d74c703e303074a8e77f191"
  },
  {
    "id": "block-combine-use",
    "title": "Scegli che cosa lasciare al sorteggio",
    "source": "## Quale condizione vuoi fissare? {#learn}\nNel sorteggio con condizioni puoi indicare come obiettivo la somma dei modificatori di livello dei tre blocchi. Serve quando ti piace la dimensione e vuoi cambiare il terreno. Con il sorteggio uniforme ogni opzione di un campo ha la stessa probabilità. In entrambi i casi puoi vedere i dettagli prima di partire.\nPer entrare in un dungeon vicino al livello attuale, usa il sorteggio con partenza al livello del personaggio. Dal livello, il gioco sceglie prima NESTED e la fascia delle dimensioni, poi cerca una combinazione vicina. Questo comando avvia la partita.\n\n## Confronta i blocchi a parità di obiettivo {#try}\n[Confronta i tre modificatori di livello](lesson:block-combine-use). Tieni fissi dimensione e NESTED e confronta modificatori, livello risultante e tipi di generazione. Con la stessa somma, puoi trovare un altro terreno mantenendo il livello.\nIn «Cronologia e salvataggi» trovi le partenze e i preferiti. Salva una combinazione tra i preferiti prima di entrare e ripristinala quando vuoi riusarla. Se manca una mod, installa il pacchetto richiesto o scegli un altro candidato. [Registri e partenza](article:block-dim#launch)",
    "search": [
      "BlockDim",
      "sorteggio",
      "livello",
      "preferiti",
      "NESTED"
    ],
    "practice": {
      "cases": [
        "Dell’oblio",
        "Viale color ruggine"
      ],
      "fields": [
        "Somma dei modificatori di livello",
        "Livello risultante",
        "Tipo di generazione",
        "Profondità"
      ],
      "question": "Con dimensione A e NESTED 1, che cosa cambia sostituendo solo 1st?",
      "choices": [
        "Solo il livello risultante",
        "Terreni candidati e profondità",
        "Nulla"
      ],
      "correct": 1,
      "hint": "Il modificatore 1st è 0 in entrambi i casi.",
      "explanation": "Il livello è sempre 1. Cambiano i terreni candidati e la profondità passa da 3 a 2."
    },
    "sourceRevision": "5b74e4f11b45ebb3643225220fe9318f5acc352f36042549b9880f843472fe57"
  },
  {
    "id": "block-combine-analysis",
    "title": "Prevedi la fascia al confine tra 2600 e 2601",
    "source": "## Calcola la combinazione e la ricerca separatamente {#learn}\nIl livello mostrato è il livello base della dimensione più la somma dei tre modificatori più 2600 × (NESTED − 1), con minimo 1. La profondità è 1 più la somma dei tre modificatori di profondità, da 1 a 15. Senza un piano del boss valido, il gioco sceglie il più profondo. I tipi di generazione ripetuti contano una sola volta.\nNel sorteggio con partenza al livello attuale, il livello 2600 ricade nella fascia NESTED 1 e dimensione Z, mentre il 2601 passa a NESTED 2 e dimensione A. Nella fascia, il gioco minimizza la differenza assoluta fra il livello del personaggio e il livello combinato prima del minimo. Ordina le somme dei modificatori 2nd e 3rd. Per ogni 1st, controlla la somma subito sopra e quella subito sotto il valore mancante. Il più vicino è uno dei due, come in una ricerca esaustiva della fascia. Se più blocchi hanno lo stesso modificatore, nel sorteggio conta quante combinazioni lo producono.\n\n## Prevedi il risultato oltre il confine {#try}\n[Verifica il passaggio di livello](lesson:block-combine-analysis). Prova i livelli 2600 e 2601 del personaggio con lo stesso sorteggio di «Estrai per il livello attuale e inizia». Per confrontare i risultati, l’esercizio mantiene fisso il valore casuale del sorteggio. Tu scegli il livello del personaggio. I primi due risultati mostrano il NESTED e la dimensione estratti. Il personaggio e i salvataggi restano com’erano.\nGli altri quattro risultati vengono da una combinazione manuale. Usa il NESTED estratto e tieni fissi la dimensione A standard e i blocchi «Dell’oblio», «Pavimento oleoso» e «Mare di alberi». I tre modificatori di livello valgono 0. Con NESTED 1, la combinazione in dimensione A dà livello 1. E con NESTED 2? In entrambi i casi la profondità è 3 e il boss è al terzo piano. Il seme predefinito resta uguale perché i quattro ID della selezione sono gli stessi.",
    "search": [
      "BlockDim",
      "combinazione",
      "NESTED",
      "fascia",
      "ricerca del livello"
    ],
    "practice": {
      "cases": [
        "Personaggio di livello 2600",
        "Personaggio di livello 2601"
      ],
      "fields": [
        "NESTED estratto",
        "Dimensione estratta",
        "Livello della combinazione in dimensione A",
        "Profondità della combinazione manuale",
        "Piano del boss nella combinazione manuale",
        "Seme predefinito della combinazione manuale"
      ],
      "question": "Al livello 2601 del personaggio, quale fascia esce e che livello ottieni combinando a mano in dimensione A con il NESTED estratto?",
      "choices": [
        "NESTED 2, dimensione Z / combinazione di livello 2601",
        "NESTED 2, dimensione A / combinazione di livello 1",
        "NESTED 2, dimensione A / combinazione di livello 2601"
      ],
      "correct": 2,
      "hint": "Controlla quale dimensione esce al livello 2601. Nella combinazione manuale, usa il NESTED estratto per calcolare quanto aggiungere al livello base 1 della dimensione A.",
      "explanation": "Al livello 2600 escono NESTED 1 e dimensione Z. Al livello 2601 escono NESTED 2 e dimensione A. La combinazione manuale tiene fissa la dimensione A. Al suo livello base 1 si aggiunge 2600, ottenendo il livello 2601."
    },
    "sourceRevision": "195f5ccda93dad4892be58ea3eeb34c2ba8985dcd07635c33bf6541fa048b20f"
  },
  {
    "id": "create-world-intro",
    "title": "Apri il Popit e sposta una bandiera",
    "source": "## Scegli lo strumento {#learn}\nIn modalità Dio di I miei mondi apri il Popit. Nella cassetta degli attrezzi trovi pavimenti e muri. Nella borsa dei tesori trovi nemici e oggetti. Per un ornamento, scegli Decorazioni. Per cominciare basta una bandiera.\nPuoi riprendere una bandiera già posata con il cursore Popit, la cui punta è un doppio cerchio. Se la posizione non va bene, spostala o annulla. «Ripeti» ripristina una modifica annullata. Per sapere come afferrare un oggetto con il tuo comando, vedi [Modificare con il Popit](article:workshop#edit).\n\n## Posa qualcosa e spostalo di una casella {#try}\n[Prova a costruire un progetto](lesson:workshop). Dopo aver creato pavimento e muri, prova ad afferrare il nemico posato con il cursore. Confronta l’anteprima sul cursore con l’oggetto confermato nel mondo. Quando cambi strumento, guarda che cosa potrai posare dopo.",
    "search": [
      "Popit",
      "bandiera",
      "cassetta degli attrezzi",
      "modifica",
      "annulla"
    ],
    "sourceRevision": "80b2c8953c647a34fb85d1555b3961a904904a0eccaec6990315512690ba7618"
  },
  {
    "id": "create-world-use",
    "title": "Fai coincidere il percorso visibile con quello praticabile",
    "source": "## Disegna un percorso sopra l’immagine {#learn}\nDipingere il pavimento o aggiungere luce può rendere riconoscibile un ingresso nella stessa stanza. Cambia lo sfondo o l’illuminazione una volta per volta, così in prova capisci cosa ti ha aiutato. Una bandiera o un motivo del pavimento possono fare da segnale insieme al colore.\nCon un’immagine fissa, aspetto e passaggi si regolano separatamente. Una porta disegnata è bloccata se lo strumento dei passaggi chiude la casella. Puoi rendere percorribile anche una casella che sembra un muro. Cammina dalla partenza alle scale per scoprire eventuali vicoli ciechi.\n\n## Cambia il passaggio e lascia com’è il disegno {#try}\n[Confronta le impostazioni di passaggio](lesson:create-world-use). Scegli «Blocca il passaggio» e «Apri il passaggio». Confronta i risultati per scoprire se basta aprire una casella per raggiungere le scale. Il disegno della porta resta uguale. Per aggiungere segnali o percorrere la strada nel tuo mondo, vedi come usare un’immagine fissa in [Salvare il progetto](article:workshop#projects).\nUn contorno verde indica che è fermo solo l’oggetto in modifica. Usa il comando del tempo del mondo per fermare insieme ciò che gli sta attorno.",
    "search": [
      "immagine fissa",
      "passaggio",
      "luci",
      "segnale",
      "tempo del mondo"
    ],
    "practice": {
      "cases": [
        "Blocca il passaggio",
        "Apri il passaggio"
      ],
      "fields": [
        "Impostazioni del passaggio",
        "Scale raggiungibili"
      ],
      "question": "Se la porta disegnata è bloccata, che cosa modifichi per attraversarla?",
      "choices": [
        "Colore dello sfondo",
        "Impostazioni del passaggio",
        "Intensità delle luci"
      ],
      "correct": 1,
      "hint": "Controlla l’immagine della porta e le zone percorribili separatamente.",
      "explanation": "Con un’immagine fissa, le impostazioni decidono dove si può passare. Sfondo e luci possono indicare il percorso."
    },
    "sourceRevision": "fd355cb9c8eb4180f4ece6444a768e2fd0ddaecb8e9e43cb14f41315e9c5f897"
  },
  {
    "id": "create-world-analysis",
    "title": "Prova lo stesso punto difficile alle stesse condizioni",
    "source": "## Prepara la prova {#learn}\nPer osservare i cambiamenti mentre costruisci, usa Prova in tempo reale. I cambiamenti avvenuti durante la prova restano quando torni alla modalità Dio. Partita completa, dal menu di pausa, crea uno stato di prova partendo dal progetto. Tornando alle modifiche recuperi lo stato iniziale. Puoi quindi riprovare dall’inizio con i nemici nelle stesse posizioni.\nPuoi scegliere livello iniziale del personaggio, livello dei nemici e condizione di vittoria. Per le scale verifica un percorso dalla partenza. Per un boss verifica la presenza del nemico richiesto. Cambiando il livello iniziale in Partita completa, la difficoltà può cambiare a terreno invariato. Tieni fissi la condizione di vittoria e il punto di partenza.\n\n## Spostati, combatti e torna alle modifiche {#try}\n[Verifica cosa ripristina la partita completa](lesson:create-world-analysis). Parti dall’editor con un progetto di prova che contiene un solo nemico. Nel menu di pausa apri «Riepilogo» e scegli «Partita completa». Allontanati di almeno una casella dalla partenza e sconfiggi il nemico, nell’ordine che preferisci. Poi seleziona «Torna alle modifiche» da «Riepilogo» nel menu di pausa. Confronta la posizione del personaggio e il numero di nemici vivi prima, durante e dopo la partita.\nIl ritorno ripristina lo stato dell’editor conservato all’inizio della partita completa. L’esercizio usa un progetto dedicato. Puoi lasciarlo aperto senza salvarlo. Vedi [i due modi di provare](article:workshop#playtest) per confrontare la prova in tempo reale.\nPer continuare a modificare usa il file di progetto. Per renderlo una destinazione dell’avventura usa la mod per l’avventura. La verifica nell’esportazione ti dice quali risorse e regole puoi includere.",
    "search": [
      "prova in tempo reale",
      "partita completa",
      "ripristino",
      "livello iniziale",
      "obiettivo"
    ],
    "practice": {
      "cases": [
        "Modifiche prima della partita completa",
        "Durante la partita completa",
        "Modifiche al ritorno"
      ],
      "fields": [
        "Posizione del personaggio (caselle)",
        "Nemici vivi"
      ],
      "question": "Che cosa succede alla posizione del personaggio e al numero di nemici vivi quando scegli «Torna alle modifiche»?",
      "choices": [
        "Il personaggio resta dove è arrivato e il nemico rimane sconfitto",
        "Il personaggio torna alla casella iniziale e c’è di nuovo un nemico vivo",
        "Solo il personaggio torna alla posizione iniziale"
      ],
      "correct": 1,
      "hint": "Confronta i risultati delle modifiche prima della partita e dopo il ritorno.",
      "explanation": "La partita completa si svolge in uno stato separato. Quando torni alle modifiche, ritrovi lo stato conservato all’inizio, con la posizione del personaggio e il nemico. L’esercizio non riapre un progetto salvato."
    },
    "sourceRevision": "38bafe8aab3a967e1e85966d1d9001065fd1d6a9d000d843bf8e8ad5d2256f0f"
  },
  {
    "id": "mod-workflow-intro",
    "title": "Controlla nome e versione prima di usare un terreno nuovo",
    "source": "## Controlla da dove arriva il pacchetto {#learn}\nUna mod aggiunge terreno, grafica, audio e altre risorse. Un progetto può richiederne una specifica. Controlla l’origine del file, il nome del pacchetto e la versione.\nApri «Gestione mod» dalla schermata iniziale, scegli il comando per verificare e importare e seleziona un file .yuactionmod. Attivando il pacchetto, le sue risorse entrano fra quelle disponibili. Se viene richiesto un altro pacchetto, procurati la versione richiesta e leggi le indicazioni. Per esempio, un dungeon progettato può usare un pacchetto di pavimenti a parte.\n\n## Leggi lo stato del file di pratica {#try}\n[Installa una mod di pratica](lesson:mod-workflow-intro). Dopo l’installazione, controlla nome, versione e stato. Puoi usare il file di pratica senza i tuoi salvataggi o le tue mod. Se non riesci a installare un pacchetto normale, leggi [Installare mod e dipendenze](article:mods#dependencies).",
    "search": [
      "mod",
      "pacchetto",
      "versione",
      "installazione",
      "dipendenze"
    ],
    "practice": {
      "cases": [
        "Prima di installare",
        "Installa la mod di pratica"
      ],
      "fields": [
        "ID del pacchetto",
        "Versione",
        "Pacchetti attivi"
      ],
      "question": "Dopo l’installazione, dove controlli se il pacchetto si può usare?",
      "choices": [
        "Solo nel nome del file",
        "Nell’elenco dei pacchetti attivi",
        "Nel livello del personaggio"
      ],
      "correct": 1,
      "hint": "Dopo aver scelto il file, leggi l’esito di verifica e attivazione.",
      "explanation": "Controlla ID e versione nell’elenco attivo dopo la verifica."
    },
    "sourceRevision": "a1ffe78c4a1d45980c8c65c45b3914382d6795665e7a55c848917c7b4784e60f"
  },
  {
    "id": "mod-workflow-use",
    "title": "Disattiva, aggiorna o elimina un pacchetto",
    "source": "## Scegli in base a cosa vuoi fare {#learn}\nPer giocare senza un pacchetto, disattivalo. Il file resta disponibile e potrai riattivarlo. Per aggiornare le mod distribuite che stai usando, scegli l’aggiornamento delle mod attive. Eliminare rimuove un file importato a mano. L’eliminazione può essere impedita se altri pacchetti ne hanno bisogno.\nProgramma il cambio per il prossimo avvio e annulla la programmazione se cambi idea. Se al prossimo avvio servirebbe scartare un salvataggio, l’operazione rimane incompleta. Se cambi ora, controlla nella conferma quali salvataggi non potresti più riprendere.\n\n## Guarda cosa resta dopo aver annullato {#try}\n[Confronta i cambiamenti su una mod di pratica](lesson:mod-workflow-use). Osserva quando cambiano le mod attive dopo programmazione, annullamento e disattivazione. Tornare alla configurazione di base disattiva le mod aggiuntive. Controlla separatamente quali pacchetti restano e quali salvataggi puoi riprendere. [Mod e partite da riprendere](article:mods#saves)",
    "search": [
      "mod",
      "disattivare",
      "annullare",
      "aggiornare",
      "prossimo avvio"
    ],
    "practice": {
      "cases": [
        "Programma il cambio",
        "Annulla la programmazione",
        "Disattiva il pacchetto attivo"
      ],
      "fields": [
        "Operazione al prossimo avvio",
        "Pacchetti attivi",
        "Pacchetti conservati"
      ],
      "question": "Che cosa fai per togliere un pacchetto ora e riusare la stessa versione dopo?",
      "choices": [
        "Elimina",
        "Disattiva",
        "Annulla la programmazione"
      ],
      "correct": 1,
      "hint": "Ti serve smettere di usarlo soltanto adesso.",
      "explanation": "La disattivazione lo toglie dai candidati ma conserva il file. Programmare riguarda il prossimo avvio."
    },
    "sourceRevision": "eff5b4c15f6d7ec910097adf82441e6673e1f4fc7115dfe66c07a3f0a90dee16"
  },
  {
    "id": "mod-workflow-analysis",
    "title": "Segui i riferimenti tra due versioni simili",
    "source": "## Leggi le frecce tra i pacchetti {#learn}\nSe un progetto A usa risorse del pacchetto B, puoi tracciare una freccia da A a B. L’insieme è un grafo delle dipendenze. In MOD 3.0, oltre all’ID del pacchetto e alle versioni ammesse, vanno rispettati l’export di chi fornisce la risorsa e l’allow di chi la usa. Per ogni ID può essere attiva una sola versione alla volta.\nSe manca una versione, controlla l’intervallo indicato da A e le risorse effettivamente esportate da B. Un ciclo di frecce impedisce il corretto ordine di caricamento. Se una dipendenza facoltativa prevede un’alternativa, anche quella deve rispettare le condizioni d’uso.\n\n## Confronta le due configurazioni {#try}\n[Confronta la versione attiva del pacchetto di prova](lesson:mod-workflow-analysis). Annota ID, versione e configurazione attiva prima e dopo l’aggiornamento. Nel gioco, se stai togliendo una versione usata da un salvataggio, controlla cosa indica la conferma. Un salvataggio MME separato impedisce di modificare le mod che usa.\nFile con nome e versione uguali possono avere contenuto diverso. Nei salvataggi delle partite normali, il gioco identifica la configurazione anche tramite valori di integrità del contenuto. Per file vecchi ed esportazioni di progetti, verifica versioni e risorse nell’ambiente in cui giocherai. [Controlli di installazione](article:mods#dependencies)",
    "search": [
      "grafo",
      "versione",
      "export",
      "allow",
      "integrità"
    ],
    "practice": {
      "cases": [
        "Installa la prima versione",
        "Installa la nuova versione"
      ],
      "fields": [
        "ID del pacchetto",
        "Versione",
        "Pacchetti attivi"
      ],
      "question": "Quando è attiva una nuova versione con lo stesso ID, in che stato è la precedente?",
      "choices": [
        "Entrambe attive",
        "La precedente è disattivata",
        "L’ID precedente cambia automaticamente"
      ],
      "correct": 1,
      "hint": "Può essere attiva una sola versione per ID.",
      "explanation": "La nuova versione attiva sostituisce la precedente nella configurazione. Puoi controllare a parte la versione conservata."
    },
    "sourceRevision": "d722daecc1d88ce8545eb276da2a88618ab1792fdce8f0911c367adf8917cc4f"
  },
  {
    "id": "play-setup-intro",
    "title": "Trova comandi comodi e testo leggibile",
    "source": "## Prova a fare il primo passo {#learn}\nProva a camminare con tastiera e mouse usando i tasti di movimento e il puntatore, con il touch usando lo stick in basso a sinistra o con lo stick sinistro del gamepad. Poi cambia arma, apri la pausa e torna al gioco. Per i simboli del tuo dispositivo vedi [Comandi di base](article:basic-controls#move).\nSe il testo è piccolo, aumenta le dimensioni del testo. Per i pulsanti e le indicazioni di gioco, cambia le dimensioni dell’interfaccia. Parti da un volume basso e regolalo a piacere. Per riprendere una partita, apri Gioca e scegli Continua o il comando di ripresa della modalità.\n\n## Cerca lo stesso comando su un altro dispositivo {#try}\n[Prova i comandi di base](lesson:basic). Verifica movimento, cambio arma e pausa con il metodo che conosci. Se hai un altro dispositivo, ripeti lo stesso obiettivo. Altrimenti basta sapere come muoverti e come tornare al gioco con quello che usi.",
    "search": [
      "comandi",
      "tastiera",
      "mouse",
      "touch",
      "gamepad",
      "testo"
    ],
    "sourceRevision": "4cc56e94c80bd58231723aeb0542b9b6023f83f588b6ca4de235994e9a6a2797"
  },
  {
    "id": "play-setup-use",
    "title": "Lascia al gioco il tiro o anche il movimento?",
    "source": "## Mantieni il controllo di ciò che ti interessa {#learn}\nVuoi camminare a mano e attaccare automaticamente appena un nemico è a portata? Prova «Attacco automatico», che colpisce i bersagli a portata con linea di tiro libera. «Combattimento automatico» cerca anche i nemici e si muove verso di loro. Quando impartisci una direzione, il movimento automatico si sospende e puoi fare una deviazione.\nLa modalità del puntatore cambia cosa succede quando indichi un punto col mouse o col touch. Se con il gamepad fai fatica a mirare, regola l’assistenza alla mira dello stick destro. Prova ogni impostazione con il dispositivo che usi di solito.\n\n## Scegli l’aiuto adatto alla situazione {#try}\n[Confronta gli aiuti ai comandi](lesson:play-setup-use). Confronta un corridoio in cui vuoi scegliere a mano il percorso con un punto in cui puoi delegare il movimento. Se senti poco la musica o fatichi a vedere un simbolo, cambia le [impostazioni](article:settings#options) una per volta.",
    "search": [
      "attacco automatico",
      "combattimento automatico",
      "mira",
      "puntatore",
      "comandi"
    ],
    "practice": {
      "cases": [
        "Muoviti a mano e delega gli attacchi",
        "Vai automaticamente al prossimo nemico"
      ],
      "fields": [
        "Assistenza all’attacco",
        "Assistenza al movimento"
      ],
      "question": "Se vuoi scegliere tu dove andare, che cosa può aiutarti ad attaccare i nemici a portata?",
      "choices": [
        "Attacco automatico",
        "Combattimento automatico",
        "Dimensioni dell’interfaccia"
      ],
      "correct": 0,
      "hint": "Ti serve che il gioco cerchi e raggiunga il nemico da solo?",
      "explanation": "Attacco automatico colpisce i nemici a portata con linea di tiro libera. Combattimento automatico aiuta anche a muoversi."
    },
    "sourceRevision": "d9bf782a8a72f9b023631803dba4cb5a92f405078639959f4ac75da5942ff2c7"
  },
  {
    "id": "play-setup-analysis",
    "title": "Tre controlli quando una partita non si apre",
    "source": "## Distingui avventura, progetti e preparazione del dispositivo {#learn}\nImportare un salvataggio dell’avventura sovrascrive il personaggio, le partite delle modalità e le impostazioni a destinazione. Esporta prima ciò che vuoi conservare. Trasferisci a parte i progetti con .yuworld.json e aggiungi di nuovo i file originali alla raccolta musicale. Procurati anche le versioni necessarie delle mod. [Trasferire i salvataggi](article:settings#saves)\nOgni modalità ha un proprio spazio di salvataggio. Eliminare una partita diversa non recupera una versione di una mod necessaria a MME. Il gioco gestisce i vecchi file in base alla modalità. Prima di isolare un salvataggio, controlla come estrarne i dati originali.\n\n## Scegli cosa ripristinare {#try}\n[Prova l’importazione sui dati di pratica](lesson:play-setup-analysis). Confronta l’annullamento con la conferma dell’importazione. Se ritrovi l’avventura ma l’elenco dei progetti è vuoto, consulta [il trasferimento dei file di progetto](article:workshop#projects).\nPer usare la versione nel browser senza rete, aprila prima online e controlla le schermate e i mondi che ti servono. Senza spazio o connessione, un aggiornamento può lasciare attiva la versione precedente. Alcuni mondi o audio potrebbero ancora mancare. Se hai problemi, prova ad avviare il gioco con una connessione e leggi [Risoluzione dei problemi](article:troubleshooting#problems).",
    "search": [
      "salvataggio",
      "trasferimento",
      "JSON",
      "offline",
      "ripristino"
    ],
    "practice": {
      "cases": [
        "Annulla dalla conferma",
        "Conferma l’importazione"
      ],
      "fields": [
        "Livello del personaggio",
        "Partita da riprendere",
        "Progetti conservati"
      ],
      "question": "Dopo aver confermato il trasferimento del JSON, che cosa succede ai progetti di I miei mondi?",
      "choices": [
        "Vengono aggiunti con l’avventura",
        "Devi aprire il file di progetto a parte",
        "Vengono aggiunti con due conferme"
      ],
      "correct": 1,
      "hint": "L’avventura e i progetti modificabili si salvano in posti diversi.",
      "explanation": "Il JSON recupera personaggio, avventure e impostazioni. Per i progetti usa .yuworld.json."
    },
    "sourceRevision": "0c309356d92875114fba9a34c837fc56e52cce13428d50a6084d5281ad1b3385"
  },
  {
    "id": "math-log-intro",
    "title": "L’esponente conta quante volte moltiplichi per dieci",
    "source": "10, 100, 1.000. Parti da 1 e ogni volta che moltiplichi per 10 aggiungi uno zero. Scrivere il numero di moltiplicazioni in piccolo evita di ricontarli tutti.\n\n## Quante volte hai moltiplicato per 10? {#learn}\nOttieni 100 moltiplicando per 10 due volte, quindi puoi scriverlo 10². Il 2 in alto è l’esponente. Se non hai ancora moltiplicato per 10, hai ancora 1. Per questo 10⁰ è 1.\nIl gioco può mostrare 10² come «10↑2». La potenza di combattimento al livello 1 è 100 J, cioè «10↑2 J». J è l’unità del valore mostrato. Il gioco calcola i danni con un’altra formula.\n\n## Ritrova 100 partendo dalla freccia {#try}\n[Leggi a destra della freccia](lesson:math-log-intro). Confronta il numero e la notazione a freccia al livello 1. Conta quante volte devi moltiplicare per 10 partendo da 1, poi scegli il risultato.\nÈ facile pensare che la potenza cresca a ogni livello. Nel gioco, invece, sia al livello 5 sia al 6 vale 200 J. Leggi il livello e l’esponente separatamente.",
    "search": [
      "esponente",
      "potenza",
      "base dieci",
      "freccia",
      "potenza di combattimento"
    ],
    "practice": {
      "cases": [
        "Liv. 1",
        "Liv. 5",
        "Liv. 6"
      ],
      "fields": [
        "Notazione scientifica (J)",
        "Notazione a freccia (J)",
        "Logaritmo decimale"
      ],
      "question": "Quanti J indica «10↑2 J» al livello 1?",
      "choices": [
        "20 J",
        "100 J",
        "1.000 J"
      ],
      "correct": 1,
      "hint": "Parti da 1 e aggiungi uno zero ogni volta che moltiplichi per 10.",
      "explanation": "1×10×10=100. Il 2 a destra indica due moltiplicazioni per 10."
    },
    "sourceRevision": "e8252bb2d41d890a96b87cae5154a3c4e0f373f9fc22361dd0e5912724a238a1"
  },
  {
    "id": "math-log-use",
    "title": "Sottrai i logaritmi per trovare il rapporto",
    "source": "Per dividere due potenze note puoi semplificare i fattori 10. Non serve scrivere tutti gli zeri di diecimila per dividerlo per mille.\n\n## Confronta diecimila e mille {#learn}\nIl logaritmo in base 10 di un numero positivo è l’esponente da dare a 10 per ottenere quel numero. Quello di mille è 3 e quello di diecimila è 4. Perciò 10⁴ ÷ 10³ = 10¹ e diecimila è dieci volte mille.\nPer A e B positivi, il logaritmo del rapporto è il logaritmo di A meno quello di B. Una differenza di 0 dà un rapporto di 1. Una differenza di 1 dà un rapporto di 10. Per 0,1 ottieni 10 elevato a 0,1, circa 1,26.\n\n## Dal livello 11 al 21 {#try}\n[Calcola il rapporto fra i valori di combattimento](lesson:math-log-use). Il gioco mostra 1,000 J e 10,000 J. Sottrai i logaritmi e scegli di quante volte è cambiato il valore.\nDieci volte il valore originale significa il 1.000% del valore di partenza. Per esprimere l’aumento, sottrai il 100% di partenza e ottieni un aumento del 900%. Il logaritmo decimale serve anche a [leggere i rapporti fra ampiezze in dB](article:eq-analysis#learn).",
    "search": [
      "logaritmo decimale",
      "rapporto",
      "esponente",
      "percentuale",
      "moltiplicatore"
    ],
    "practice": {
      "cases": [
        "Liv. 11",
        "Liv. 21"
      ],
      "fields": [
        "Notazione scientifica (J)",
        "Notazione a freccia (J)",
        "Logaritmo decimale"
      ],
      "question": "Di quante volte è maggiore la potenza di combattimento al livello 21 rispetto al livello 11?",
      "choices": [
        "Una volta",
        "10 volte",
        "100 volte"
      ],
      "correct": 1,
      "hint": "Sottrai i due logaritmi per ricavare l’esponente del rapporto.",
      "explanation": "4−3=1. Il rapporto è 10¹, cioè 10 volte."
    },
    "sourceRevision": "9645d9037bcc214d68af40a975962edde5c3dd9fd61fbdc39b41cb6927a6cb09"
  },
  {
    "id": "math-log-analysis",
    "title": "Confronta valori oltre il limite dei numeri finiti",
    "source": "Al livello 3063 la potenza è circa 1.58×10³⁰⁸ J nella notazione scientifica del gioco. Al livello 3064, circa 2.00×10³⁰⁸ J. Entrambi compaiono a schermo, ma il limite per rappresentare direttamente il numero cade tra i due.\n\n## Raccogli il termine maggiore per fare una somma {#learn}\nIl gioco può tenere il totale di danni enormi in scala logaritmica. Se m e s sono i logaritmi decimali di due valori positivi e m è il maggiore, la somma è 10^m × (1 + 10^(s−m)). Prendendo il logaritmo si ottiene m + log₁₀(1 + 10^(s−m)). Così la potenza di 10 tra parentesi è al massimo 1.\nCon due danni di esempio da 10¹⁵, il logaritmo totale è 15 + log₁₀(2) ≈ 15,30103. Lo schermo mostra 2.00×10¹⁵. Aggiungendo matematicamente 1 ottieni 2.000.000.000.000.001. La precisione del logaritmo nel gioco non distingue quell’unità e la visualizzazione resta uguale. Il totale dei danni e la potenza di combattimento calcolata dal livello sono valori distinti.\n\n## Trova il limite per rappresentare il numero direttamente {#try}\n[Verifica quando puoi tornare dal logaritmo al numero](lesson:math-log-analysis). Ai livelli 3063 e 3064 hai i logaritmi 308,2 e 308,3. Il valore finito massimo in virgola mobile binaria a doppia precisione è circa 1,79769×10³⁰⁸, con logaritmo decimale 308,25472 circa. Usa la soglia per capire quale potenza di 10 la supera.\nIl gioco ricava coefficiente ed esponente dal logaritmo, così può mostrare anche valori oltre il limite della rappresentazione diretta. Per differenze piccole, considera [l’arrotondamento a schermo](article:power-analysis#learn) e la precisione del logaritmo conservato.",
    "search": [
      "logaritmo",
      "overflow",
      "doppia precisione",
      "somma",
      "arrotondamento"
    ],
    "practice": {
      "cases": [
        "Liv. 3063",
        "Liv. 3064"
      ],
      "fields": [
        "Logaritmo decimale",
        "Notazione scientifica (J)",
        "Valore finito nella rappresentazione diretta"
      ],
      "question": "Ricostruendo il numero, quale livello supera il limite della doppia precisione?",
      "choices": [
        "Solo il 3063",
        "Solo il 3064",
        "Entrambi"
      ],
      "correct": 1,
      "hint": "Confronta i logaritmi con 308,25472 circa, il logaritmo del massimo finito.",
      "explanation": "Il 308,2 del livello 3063 rientra nel limite. Il 308,3 del 3064 lo supera."
    },
    "sourceRevision": "d73fb36f79ac822ab75ca3a042d793e3d9d2ede11c3c49188b3af502bb6a3141"
  },
  {
    "id": "math-towers-intro",
    "title": "Cento zeri in una parola",
    "source": "Un 1 seguito da cento zeri. Basta saltarne uno per cambiare il numero. Anche un numero così lungo ha un nome corto.\n\n## Che cos’è un googol? {#learn}\nSi chiama googol il numero 10¹⁰⁰, ottenuto moltiplicando 1 per 10 cento volte. Con l’1 iniziale sono 101 cifre. Le cifre dicono quanto è lungo il numero, mentre l’esponente ne esprime la grandezza in meno spazio.\n\n## Da 980 a 981 {#try}\n[Guarda quando la potenza raggiunge il googol](lesson:math-towers-intro). Al livello 980 è ancora sotto 10¹⁰⁰, al 981 il gioco mostra 1.00×10¹⁰⁰ J in notazione scientifica. Nelle unità giapponesi compare «1グーゴル J», cioè un googol.\nConta separatamente gli zeri e tutte le cifre. Per esempio 10³ è 1.000, con tre zeri e quattro cifre. Per cominciare con meno zeri, vedi [Come si legge un miliardo](article:power-intro#learn).",
    "search": [
      "googol",
      "cento zeri",
      "cifre",
      "notazione scientifica",
      "esponente"
    ],
    "practice": {
      "cases": [
        "Liv. 980",
        "Liv. 981"
      ],
      "fields": [
        "Notazione scientifica (J)",
        "Unità giapponesi (J)",
        "Cifre della parte intera"
      ],
      "question": "Quante cifre ha la parte intera della potenza al livello 981?",
      "choices": [
        "100 cifre",
        "101 cifre",
        "102 cifre"
      ],
      "correct": 1,
      "hint": "Dopo l’1 ci sono tanti zeri quanti ne indica l’esponente. Conta anche l’1.",
      "explanation": "Un 1 e 100 zeri fanno 101 cifre. È un googol."
    },
    "sourceRevision": "8cbc84fca44a6d044b664263498a059159e3cf62dae37ca6f99da406da3edc9e"
  },
  {
    "id": "math-towers-use",
    "title": "Leggi la torre di potenze dalla cima",
    "source": "Quattro 2 uno sopra l’altro. Da quale cominci? La posizione delle parentesi cambia parecchio il risultato.\n\n## Sposta le parentesi e leggi il risultato {#try}\n[Confronta i due modi di mettere le parentesi](lesson:math-towers-use). Individua il risultato con le parentesi da destra, poi confrontalo con «2↑↑4», quattro 2 in una torre.\nLa notazione a freccia della potenza di combattimento può mostrare anche un decimale, per esempio 10↑2.3. Il gioco sta mostrando un esponente reale arrotondato. Per una torre di potenze intere, controlla quale notazione si sta usando.\n\n## Che cosa cambia cominciando da destra? {#learn}\nPer 2^(2^(2^2)), calcola il 2^2 più alto e ottieni 4. Poi calcola 2^4, cioè 16. L’ultimo passaggio dà 2^16, cioè 65.536. Cominciando da sinistra, ((2^2)^2)^2 dà 256. Senza parentesi, una torre di potenze si legge normalmente da destra.\nUna freccia è una potenza. 10↑100 è 10¹⁰⁰. Il googolplex è 10^(10^100), cioè 10 elevato al googol.",
    "search": [
      "torre di potenze",
      "parentesi",
      "tetrazione",
      "freccia",
      "googolplex"
    ],
    "practice": {
      "cases": [
        "Parentesi da sinistra",
        "Parentesi da destra"
      ],
      "fields": [
        "Risultato",
        "Notazione di tetrazione"
      ],
      "question": "Quanto valgono quattro 2 in una torre con parentesi da destra?",
      "choices": [
        "16",
        "256",
        "65.536"
      ],
      "correct": 2,
      "hint": "Comincia dal 2² più a destra, che vale 4. Usalo come esponente del 2 successivo.",
      "explanation": "2^(2^(2²))=2¹⁶=65.536. Con parentesi da sinistra ottieni 256."
    },
    "sourceRevision": "4ae74476127b06e7768c758c60f983e834a6eb764af3456d004b067d0d2b9c39"
  },
  {
    "id": "math-towers-analysis",
    "title": "Quante cifre aggiunge un piano alla torre?",
    "source": "2↑↑4 vale 65.536. Aggiungi un piano e 65.536 diventa l’esponente. Prima di scrivere il risultato, calcola quante cifre servirebbero.\n\n## Aggiungi una base sotto la torre {#learn}\nPer definire la tetrazione ad altezza intera, scegli una base intera b di almeno 2. All’altezza 0, T(0)=1. Per ogni piano in più, T(n+1)=b^(T(n)). Con base 2 ottieni 16 all’altezza 3, 65.536 alla 4 e 2^65.536 alla 5. Con un’altra freccia, 2↑↑↑3=2↑↑(2↑↑2)=65.536. Invece 2↑↑↑4 è 2↑↑65536. Puoi lavorare con l’espressione senza sviluppare il numero.\nIl logaritmo decimale di 2^65.536 è 65.536×log₁₀(2), circa 19.728,3018. Troncando la parte decimale e aggiungendo 1, ottieni 19.729 cifre.\n\n## Altezze intere e decimali {#try}\n[Verifica le cifre dell’altezza 5](lesson:math-towers-analysis). Poi guarda la potenza 100, che il gioco mostra come «2↑↑3.45». Il valore è fra le altezze 3 e 4, e la parte decimale viene dall’interpolazione del gioco.\nTra 0 e 1 il gioco usa T(r)=1+r, poi estende la funzione con T(h+1)=2^(T(h)). Invertendo i passaggi ricava l’altezza. A 0,5 ottiene 1,5. Se sostituisci il tratto iniziale con 1+r², i valori interi coincidono, ma a 0,5 ottieni 1,25. Scegliere la definizione intera e interpolarla sono due decisioni distinte.",
    "search": [
      "tetrazione",
      "altezza",
      "logaritmo",
      "ricorsione",
      "interpolazione"
    ],
    "practice": {
      "cases": [
        "100",
        "2↑↑5"
      ],
      "fields": [
        "Notazione di tetrazione",
        "Logaritmo decimale",
        "Cifre in base dieci"
      ],
      "question": "Quante cifre ha l’intero 2↑↑5 in base dieci?",
      "choices": [
        "19.728 cifre",
        "19.729 cifre",
        "65.536 cifre"
      ],
      "correct": 1,
      "hint": "2↑↑5 è 2 elevato a 65.536. Aggiungi 1 alla parte intera del logaritmo decimale.",
      "explanation": "65.536×log₁₀(2) ≈ 19.728,30. Le cifre sono 19.729."
    },
    "sourceRevision": "eb6179104f5e30f9bcdb58375e11cce438c8abf499b916f6ca5883e6f0421330"
  },
  {
    "id": "math-chance-intro",
    "title": "Lo stesso sorteggio dà sempre gli stessi totali?",
    "source": "Stessi candidati, stesse regole, 16 estrazioni. Ripeti con un altro seme e conta quante volte esce ciascun risultato.\n\n## Confronta due serie brevi di estrazioni {#try}\n[Cambia seme ed estrai 16 volte](lesson:math-chance-intro). Tieni fissi i pesi e confronta i semi 27 e 28. In un caso la ricetta esce 9 volte, nell’altro 14. Il seme cambia la sequenza di numeri che guida il sorteggio.\nPer riprodurre lo stesso esito, rimetti il seme iniziale. Anche per [ricreare un labirinto](article:maze-intro#learn) si tengono fissi il valore di partenza e il metodo.\n\n## Quanto spesso può uscire una ricetta? {#learn}\nIn questa pratica, il peso dei generatori è 2 e quello delle ricette 6. Delle 8 parti totali, 6 spettano alle ricette. La probabilità di estrarre una ricetta una volta è 6÷8, cioè il 75%.\nQuesta è la probabilità di una sola estrazione. Per sapere quante ricette escono su 16, contale. Un peso di 0 esclude il gruppo dal sorteggio.",
    "search": [
      "sorteggio",
      "seme",
      "probabilità",
      "peso",
      "ricetta"
    ],
    "practice": {
      "cases": [
        "Seme 27",
        "Seme 28"
      ],
      "fields": [
        "Estrazioni",
        "Generatore 1",
        "Generatore 2",
        "Ricetta",
        "Probabilità teorica della ricetta (%)"
      ],
      "question": "In quali 16 estrazioni è uscita più spesso la ricetta?",
      "choices": [
        "Seme 27",
        "Seme 28",
        "Lo stesso numero di volte"
      ],
      "correct": 1,
      "hint": "I pesi sono uguali. Confronta soltanto il conteggio delle ricette.",
      "explanation": "Con il seme 27 esce 9 volte e con il 28, 14 volte. La stessa probabilità può dare conteggi diversi."
    },
    "sourceRevision": "285aef56269b0af97c492b194fe14ab3e521afc4f75093f1237fb4ed444edfdc"
  },
  {
    "id": "math-chance-use",
    "title": "Quanta probabilità assegna ciascun peso?",
    "source": "Due generatori e una ricetta. Potresti pensare che la ricetta esca una volta su tre. In questo sorteggio viene scelto prima il tipo.\n\n## Distingui il gruppo dai suoi candidati {#learn}\nCon pesi 2 e 6, ai generatori nel complesso va 2÷8, cioè il 25%, e alle ricette 6÷8, cioè il 75%. Dividi il 25% tra due generatori e ciascuno vale il 12,5%. Con pesi 4 e 4, ciascun generatore vale il 25% e la ricetta il 50%.\nSe ai generatori assegni 0 e 1 punto e alla ricetta 6, con pesi 2 e 6 il punteggio medio atteso è 0×0,125 + 1×0,125 + 6×0,75 = 4,625. Su una singola estrazione puoi ottenere soltanto 0, 1 o 6.\n\n## Cambia soltanto i pesi {#try}\n[Estrai con due coppie di pesi](lesson:math-chance-use). Tieni fissi seme e candidati e prova 2 contro 6 e 4 contro 4. Calcola prima la frazione attesa di ricette e poi confronta quella osservata. In [Generazione avanzata di Gioco libero](article:free-play#generation) puoi cambiare anche i pesi dei singoli candidati.\nPer descrivere valori tipici puoi scegliere media o mediana. Nei cinque valori 0, 1, 1, 2, 12, la media è 3,2. Quello centrale in ordine è 1, la mediana. La media tiene conto dell’uscita da 12 per descrivere il totale. La mediana ti dice direttamente qual è il valore centrale.",
    "search": [
      "peso",
      "probabilità teorica",
      "valore atteso",
      "media",
      "mediana"
    ],
    "practice": {
      "cases": [
        "Pesi 2 e 6",
        "Pesi 4 e 4"
      ],
      "fields": [
        "Estrazioni",
        "Generatore 1",
        "Generatore 2",
        "Ricetta",
        "Probabilità teorica della ricetta (%)"
      ],
      "question": "Con peso 2 per i generatori e 6 per le ricette, qual è la probabilità teorica della ricetta?",
      "choices": [
        "25%",
        "50%",
        "75%"
      ],
      "correct": 2,
      "hint": "Somma i pesi e dividi il peso della ricetta per il totale.",
      "explanation": "6÷(2+6)=0,75. La ricetta ha probabilità teorica del 75%."
    },
    "sourceRevision": "b8d76a4d70f79638e30890e03fe658dfd10a134c9e7ad876a1f156d5445fb0fa"
  },
  {
    "id": "math-chance-analysis",
    "title": "Quante ricette su 128 estrazioni?",
    "source": "Con gli stessi pesi e 128 estrazioni, due semi danno 90 e 101 ricette. Il calcolo ne prevede 96 in media. Per capire la differenza, guarda anche quanto possono variare i risultati.\n\n## Stima il totale con la binomiale {#learn}\nSupponi estrazioni indipendenti con probabilità di successo costante p. Se I vale 1 per un successo e 0 altrimenti, la sua media è p. Poiché I²=I, la varianza è p−p², cioè p(1−p). Il numero di successi K in n prove è la somma degli I. Nell’ipotesi di indipendenza si sommano anche le varianze. La distribuzione binomiale ha quindi media np e varianza np(1−p).\nContando la ricetta come successo e ponendo p=0,75 e n=128, ottieni media 96 e varianza 24. La deviazione standard è la radice della varianza, circa 4,90 estrazioni. «Successo» è solo il nome dell’evento contato.\n\n## Cambia la lunghezza a parità di condizioni {#try}\n[Confronta 16 e 128 estrazioni](lesson:math-chance-analysis) con i semi 27 e 28. Per lo stesso seme, le 16 estrazioni sono l’inizio della sequenza da 128. Calcola la media per i pesi 2 e 6 e osserva quanto se ne allontanano i risultati effettivi.\nIl gioco usa numeri pseudocasuali determinati dal seme. Due sequenze osservate e l’indipendenza del modello ideale sono evidenze diverse. Annota il motivo della scelta dei semi e il numero di prove per interpretare lo scarto.",
    "search": [
      "distribuzione binomiale",
      "varianza",
      "deviazione standard",
      "valore atteso",
      "estrazioni"
    ],
    "practice": {
      "cases": [
        "Seme 27, 16 estrazioni",
        "Seme 27, 128 estrazioni",
        "Seme 28, 128 estrazioni"
      ],
      "fields": [
        "Estrazioni",
        "Generatore 1",
        "Generatore 2",
        "Ricetta",
        "Probabilità teorica della ricetta (%)"
      ],
      "question": "Con probabilità del 75%, quante ricette ti aspetti in 128 estrazioni?",
      "choices": [
        "90",
        "96",
        "101"
      ],
      "correct": 1,
      "hint": "Scrivi la probabilità di una prova in decimale e moltiplica per 128.",
      "explanation": "128×0,75=96. 90 e 101 sono i conteggi osservati con i due semi."
    },
    "sourceRevision": "af893700df14d4b124695cb04a7fcd3f3dcb5da79086440adf4261c7d5d02ede"
  },
  {
    "id": "math-combinations-intro",
    "title": "Tre modificatori costruiscono il livello del dungeon",
    "source": "In BlockDim, dopo la dimensione scegli tre blocchi. Anche cambiandone uno soltanto, puoi prevedere il nuovo livello prima di entrare.\n\n## Aggiungi i modificatori al livello base {#learn}\nLa dimensione A di pratica parte da 1. Con modificatori 20, 10 e 18 e NESTED 1, 1+20+10+18 dà 49. Se al centro metti 12, la somma aumenta di 2 e arrivi a 51.\nNESTED parte da 1. Ogni aumento aggiunge 2.600. Con la stessa combinazione e NESTED 2, il livello diventa 2.651. Quando la somma scende sotto 1, il livello diventa 1.\n\n## Cambia solo il blocco centrale {#try}\n[Sostituisci un modificatore](lesson:math-combinations-intro). Tieni fissi dimensione e blocchi esterni e confronta 10 e 12 al centro. Con NESTED 1, controlla il livello con 12.\nNelle [combinazioni di BlockDim](article:block-dim#dimensions) cambiano anche profondità e terreno. Concentrati prima sul livello per vedere quale modificatore ha agito.",
    "search": [
      "BlockDim",
      "livello base",
      "modificatore",
      "NESTED",
      "combinazione"
    ],
    "practice": {
      "cases": [
        "Modificatore centrale 10",
        "Modificatore centrale 12"
      ],
      "fields": [
        "Livello con NESTED 1",
        "Livello con NESTED 2"
      ],
      "question": "Con NESTED 1, che livello ottieni mettendo 12 al centro?",
      "choices": [
        "Liv. 49",
        "Liv. 51",
        "Liv. 2.651"
      ],
      "correct": 1,
      "hint": "Al livello base 1 di A aggiungi i modificatori 20, 12 e 18.",
      "explanation": "1+20+12+18=51. Con NESTED 2, aggiungi altri 2.600."
    },
    "sourceRevision": "2b2efa130501f5137cf2faadf038020f3be99a833142a962d26f676aa67e29d0"
  },
  {
    "id": "math-combinations-use",
    "title": "Quante combinazioni si possono scegliere?",
    "source": "Tre opzioni nel primo campo, due nel secondo, tre nell’ultimo. Prima di scriverle tutte, fissa la prima e conta le scelte che restano.\n\n## Ogni scelta apre un ramo {#learn}\nFissato il primo candidato, ognuna delle 2 scelte centrali ha 3 possibili ultime scelte, cioè 2×3=6. Con tutte e 3 le prime scelte ottieni 3×6=18 combinazioni. Se a ogni scelta segue lo stesso numero di opzioni, puoi moltiplicare le quantità dei vari campi.\nNel primo campo di pratica ci sono due blocchi distinti con modificatore 20. Fanno due scelte, anche se il livello finale può coincidere.\n\n## Conta le scelte e i risultati separatamente {#try}\n[Conta le combinazioni dei tre campi](lesson:math-combinations-use). Controlla quante opzioni ci sono in ogni campo e trova il numero di modi di prenderne una per campo. Per contare i livelli risultanti, riunisci i risultati uguali.\nAnche nel labirinto la quantità dipende da cosa conti. Se due punti distano 3 in orizzontale e 4 in verticale, la distanza rettilinea è 5 per il teorema di Pitagora. Su una griglia priva di muri, camminando solo in orizzontale o in verticale fai 3+4=7 mosse. In [Distanza minima nel labirinto](article:maze-use#learn) contano anche i muri. Per la portata della spada controlla inoltre i 60 gradi da ciascun lato della direzione frontale e gli ostacoli.",
    "search": [
      "combinazioni",
      "principio del prodotto",
      "livello",
      "teorema di Pitagora",
      "distanza"
    ],
    "practice": {
      "cases": [
        "Conta le opzioni dei tre campi"
      ],
      "fields": [
        "Opzioni del primo campo",
        "Opzioni del secondo campo",
        "Opzioni del terzo campo",
        "Numero di combinazioni"
      ],
      "question": "Quante combinazioni ottieni prendendo un’opzione in ciascun campo?",
      "choices": [
        "8",
        "12",
        "18"
      ],
      "correct": 2,
      "hint": "Conta separatamente anche i due blocchi con modificatore 20.",
      "explanation": "Per ciascuna delle 3 prime opzioni hai 2×3 scelte, quindi 3×2×3=18."
    },
    "sourceRevision": "1e399a854fbbe229e5215fe594af39fda52c4a940815b34278692620dc6d8c1c"
  },
  {
    "id": "math-combinations-analysis",
    "title": "Cerca il livello più vicino a 50",
    "source": "L’obiettivo è 50. Nella dimensione A di pratica, 49 e 51 sono vicini allo stesso modo: entrambi distano un livello.\n\n## Ordina prima le somme di due campi {#learn}\nLa corrispondenza di livello sceglie prima NESTED e fascia delle dimensioni. All’interno della fascia sottrae il livello base e il contributo di NESTED dall’obiettivo, ottenendo la somma da cercare nei tre modificatori.\nPoi ordina le somme del secondo e terzo campo. Tolto il primo modificatore, confronta i valori subito sopra e sotto la somma mancante. Agli estremi basta il lato disponibile. Ripetendo per ogni primo candidato puoi trovare la differenza minima senza enumerare ogni terna.\nNella pratica le somme del secondo e terzo campo, senza ripetizioni, sono 18, 20, 28, 30 e 32. Togli da 50 il livello base 1 e il modificatore 20: resta 29. Controlla 28 e 30. La ricerca binaria dimezza l’intervallo a ogni passo e trova rapidamente dove inserire 29.\n\n## Parità e soluzioni fuori dal vincolo {#try}\n[Cerca la differenza minima nella dimensione fissata](lesson:math-combinations-analysis). Nelle 18 combinazioni, nessuna dà 50, 2 danno 49 e 4 danno 51. Cambiando il valore che guida il sorteggio può cambiare la scelta. La differenza assoluta resta 1 e il gioco pesa le scelte in base a quante combinazioni producono ogni risultato.\nProva a ragionare su un altro catalogo. A e B partono da 1 e 101, con modificatori −1, 0 e 0. Per l’obiettivo 100, A resta al minimo 1. Scegliendo B a mano ottieni 100. La corrispondenza di livello cerca nella dimensione fissata all’inizio.",
    "search": [
      "ottimizzazione",
      "ricerca binaria",
      "differenza assoluta",
      "vincoli",
      "livello obiettivo"
    ],
    "practice": {
      "cases": [
        "Valore del sorteggio 0",
        "Valore del sorteggio 0,75"
      ],
      "fields": [
        "Livello scelto",
        "Differenza dall’obiettivo",
        "Differenza assoluta"
      ],
      "question": "Nella dimensione fissata, qual è la differenza assoluta minima dall’obiettivo 50?",
      "choices": [
        "0",
        "1",
        "2"
      ],
      "correct": 1,
      "hint": "Conta soltanto quanto dista il livello scelto da 50, sopra o sotto.",
      "explanation": "49 e 51 distano entrambi 1. In questa dimensione nessuna combinazione dà 50."
    },
    "sourceRevision": "59b8a057cac7617d0c8bc58232ab7c9d9f22bfa8157519afe38ff6ccd2d2676e"
  },
  {
    "id": "audio-wave-intro",
    "title": "Conta le oscillazioni per capire l’altezza del suono",
    "source": "## Due suoni della stessa durata {#try}\nPrima di ascoltare abbassa il volume del dispositivo. Se il suono ti dà fastidio, interrompilo. Puoi confrontare le forme d’onda anche senza riprodurle.\nAbbiamo affiancato un tono grave e uno acuto, con la stessa durata. In quale dei due le creste sono più vicine? Confronta lo stesso intervallo delle due onde.\n[Confronta le due onde](lesson:audio-wave-intro)\n\n## Quante volte si ripete in un secondo? {#learn}\nPizzicando un elastico, lo vedi oscillare attorno alla posizione di partenza. Le vibrazioni degli strumenti o degli altoparlanti si propagano nell’aria fino alle orecchie. La frequenza è il numero di oscillazioni in un secondo e si misura in hertz (Hz).\nNella prova, il tono grave è a 500 Hz e quello acuto a 1.000 Hz. L’acuto oscilla il doppio delle volte nello stesso intervallo. Raddoppiare la frequenza alza il tono di un’ottava. L’ampiezza è l’altezza dell’onda rispetto alla linea di riferimento e può variare a frequenza invariata.",
    "search": [
      "frequenza",
      "altezza",
      "periodo",
      "onda",
      "ottava"
    ],
    "practice": {
      "cases": [
        "500 Hz",
        "1.000 Hz"
      ],
      "fields": [
        "Frequenza (Hz)",
        "Periodo (ms)",
        "Forma d’onda (ampiezza da −0,12 a +0,12)"
      ]
    },
    "sourceRevision": "38b0440218c5c595acea703c15090275595f50cd4050489c35ebee5b26f39866"
  },
  {
    "id": "audio-wave-use",
    "title": "Stessa nota, strumenti diversi",
    "source": "## Quando in un suono si sovrappongono più onde {#learn}\nAnche suonando la stessa nota, un flauto e uno strumento a corde si distinguono. Il timbro dipende, fra le altre cose, da quali frequenze sono presenti e quanto pesa ciascuna.\nSommiamo a un’onda di 500 Hz altre due a 1.000 Hz e 1.500 Hz. 500 Hz è la fondamentale. Le altre sono armoniche a frequenza doppia e tripla. Dopo la somma, l’onda si ripete ancora con il periodo della fondamentale. Al timbro contribuisce anche, per esempio, il modo in cui inizia la nota.\nL’audio digitale è una sequenza di misure a intervalli regolari. Il campionamento sceglie quando misurare l’onda. La quantizzazione arrotonda la misura a uno dei livelli registrabili.\n\n## Cambia il suono lasciando la fondamentale a 500 Hz {#try}\nPer ascoltare, abbassa prima il volume. Per confrontare i dati, guarda l’ampiezza a 500 Hz e alle altre due frequenze. Che cosa cambia nella forma d’onda e nell’indizio che usi per riconoscere l’altezza? Può cambiare anche l’intensità totale del segnale. Il suono che preferisci resta una tua scelta.\n[Confronta l’onda con e senza armoniche](lesson:audio-wave-use)  \n[Misurare le singole frequenze](article:eq-analysis#learn)",
    "search": [
      "armoniche",
      "frequenza fondamentale",
      "timbro",
      "campionamento",
      "quantizzazione"
    ],
    "practice": {
      "cases": [
        "Onda fondamentale",
        "Onda con armoniche"
      ],
      "fields": [
        "Fondamentale (Hz)",
        "Ampiezza a 500 Hz",
        "Ampiezza a 1.000 Hz",
        "Ampiezza a 1.500 Hz",
        "Forma d’onda (ampiezza da −0,12 a +0,12)"
      ],
      "question": "Che cosa resta uguale passando dall’onda originale a quella con armoniche?",
      "choices": [
        "Frequenza fondamentale",
        "Tutte le componenti in frequenza",
        "Forma d’onda"
      ],
      "correct": 0,
      "hint": "Guarda 500 Hz e confronta poi 1.000 e 1.500 Hz.",
      "explanation": "La fondamentale è a 500 Hz in entrambi i casi. Le armoniche cambiano la forma d’onda."
    },
    "sourceRevision": "b41b1ae8a8d00e01b51a015af789fb5a1d2a936c293ad174c5889c95605ebca4"
  },
  {
    "id": "audio-wave-analysis",
    "title": "Puoi risalire al tono originale dai soli campioni?",
    "source": "## Inverti il segno e i campioni coincidono {#try}\nSe campioni una sinusoide a 30 kHz con una frequenza di campionamento di 48 kHz, i punti sembrano appartenere a un’altra frequenza. Confronta i grafici da 30 kHz e 18 kHz sullo stesso intervallo. Le linee mostrano le onde continue e i punti indicano i campioni. A ogni istante di campionamento, i punti sono speculari rispetto all’asse orizzontale. L’esperimento è silenzioso.\n[Esamina l’onda dopo il ripiegamento](lesson:audio-wave-analysis)\n\n## Che cosa si perde con 48.000 misure al secondo {#learn}\nCon 48.000 misure al secondo, il campione n è preso al tempo n/48000 secondi. Poiché 30.000 = 48.000−18.000, sin(2π×30000n/48000) diventa sin(2πn−2π×18000n/48000). Per n intero coincide con −sin(2π×18000n/48000). Misurando il modulo dell’ampiezza, entrambi appaiono come componenti di 18 kHz.\nQuando una frequenza continua sembra diversa nei dati campionati, si parla di ripiegamento o aliasing. La frequenza di Nyquist è metà della frequenza di campionamento, qui 24 kHz. Nella registrazione si usa un filtro prima del campionamento per attenuare le componenti sopra il limite. È un limite della misura, distinto da quello dell’udito umano.",
    "search": [
      "aliasing",
      "campionamento",
      "Nyquist",
      "frequenza di campionamento",
      "sinusoide"
    ],
    "practice": {
      "cases": [
        "Campiona 30 kHz",
        "Confronta con 18 kHz"
      ],
      "fields": [
        "Frequenza rilevata dai campioni (Hz)",
        "Differenza massima dopo aver invertito il segno",
        "Sinusoide e punti di campionamento"
      ],
      "question": "A quale frequenza si ripiega 30 kHz campionato a 48 kHz?",
      "choices": [
        "6 kHz",
        "18 kHz",
        "24 kHz"
      ],
      "correct": 1,
      "hint": "Scrivi 30.000 come 48.000−18.000. Che cosa rimane ai tempi di campionamento?",
      "explanation": "I campioni a 30 kHz coincidono con quelli della sinusoide a 18 kHz con il segno invertito."
    },
    "sourceRevision": "81d9641fddbe86b8478ba50c8d5d78a268364e55cbf8fbba33ad1bae7a6182bb"
  },
  {
    "id": "audio-level-intro",
    "title": "Come cambia il suono se l’onda cresce?",
    "source": "## Confronta due ampiezze vicine {#try}\nPrima di ascoltare abbassa il volume del dispositivo. Interrompi subito se il suono ti dà fastidio. Puoi fare il confronto anche in silenzio, con forme d’onda e numeri.\nI due suoni brevi sono entrambi a 1.000 Hz. Confronta le forme d’onda sulla stessa scala. Le creste arrivano nello stesso momento, ma una è più alta.\n[Osserva il volume sulla forma d’onda](lesson:audio-level-intro)\n\n## L’altezza della cresta e il volume {#learn}\nL’ampiezza indica quanto l’onda si allontana dalla posizione di riferimento. I due suoni hanno ampiezza 0,05 e 0,10. Il secondo ha un segnale più ampio. Alla stessa frequenza, potresti sentire una differenza di volume.\nPer abbassare solo la musica usa il volume del lettore. Per ridurre insieme musica ed effetti durante l’avventura, usa il volume generale. [Comandi del lettore musicale](article:music#player) · [Impostazioni del volume](article:settings#options)",
    "search": [
      "ampiezza",
      "volume",
      "forma d’onda",
      "picco",
      "volume generale"
    ],
    "practice": {
      "cases": [
        "Ampiezza 0,05",
        "Ampiezza 0,10"
      ],
      "fields": [
        "Frequenza (Hz)",
        "Ampiezza massima dell’onda",
        "Forma d’onda (ampiezza da −0,12 a +0,12)"
      ]
    },
    "sourceRevision": "65b2ca6a4398c3dc2e176cfcdb36c44f6f5dba31ca52335cf01c8464f0b0c20e"
  },
  {
    "id": "audio-level-use",
    "title": "Quanti decibel aggiunge il raddoppio dell’ampiezza?",
    "source": "## Confronta la stessa onda con i numeri {#try}\nCon un tono a 1.000 Hz, prendi l’ampiezza 0,05 come riferimento e confrontala con 0,10. Leggi le creste più alte e calcola il rapporto. Se vuoi anche ascoltare, abbassa prima il volume del dispositivo.\n[Misura il rapporto fra le ampiezze](lesson:audio-level-use)\n\n## Perché compaiono 6 dB e 3 dB {#learn}\nPrima di esprimere un rapporto in decibel (dB), scegli che cosa misuri e il riferimento. Le due ampiezze stanno in rapporto 0,10 ÷ 0,05 = 2. Il rapporto in decibel è 20 × log₁₀(2) ≈ 6,02 dB. Un valore positivo indica un’ampiezza superiore al riferimento.\nPer onde sonore della stessa forma nello stesso mezzo, l’intensità è proporzionale al quadrato dell’ampiezza di pressione. Raddoppiare l’ampiezza quadruplica l’intensità: 10 × log₁₀(4) ≈ 6,02 dB. Raddoppiare invece l’intensità dà 10 × log₁₀(2) ≈ 3,01 dB.\nIn pausa puoi abbassare o interrompere musica standard e personale nelle relative impostazioni. Ascolta se il suono sparisce e guarda separatamente se si ferma la posizione di riproduzione. [Impostazioni del volume e della pausa](article:settings#options)",
    "search": [
      "ampiezza",
      "rapporto",
      "decibel",
      "intensità",
      "logaritmo"
    ],
    "practice": {
      "cases": [
        "Ampiezza 0,05",
        "Ampiezza 0,10"
      ],
      "fields": [
        "Ampiezza del segnale originale",
        "Differenza dal riferimento (dB)",
        "Forma d’onda (ampiezza da −0,12 a +0,12)"
      ],
      "question": "Rispetto a 0,05, di quanti dB è maggiore 0,10?",
      "choices": [
        "+3,01 dB",
        "+6,02 dB",
        "−6,02 dB"
      ],
      "correct": 1,
      "hint": "Calcola il rapporto fra le ampiezze e moltiplica il logaritmo decimale per 20.",
      "explanation": "Il rapporto è 2 e 20 × log₁₀(2) ≈ 6,02 dB."
    },
    "sourceRevision": "dff10d92453ce53261e1b684805522a33f3686262f0c70364be22fd361d12820"
  },
  {
    "id": "audio-level-analysis",
    "title": "Si può ricavare la pressione sonora dai valori digitali?",
    "source": "## I decibel dipendono da che cosa misuri {#learn}\nIl picco campionato è il massimo del valore assoluto dei campioni. Con ampiezza di riferimento 1, un picco di 0,10 vale 20 × log₁₀(0,10) = −20 dBFS. In dBFS il riferimento è l’ampiezza massima digitale, detta fondo scala. La pressione sonora in dB SPL può avere come riferimento 20 µPa nell’aria. LUFS misura la sonorità percepita del segnale digitale con pesi per frequenza e intervalli di misura stabiliti.\nLo stesso file può produrre pressioni diverse all’orecchio se cambi dispositivo o volume. Per stimare la pressione servono condizioni come il dispositivo di riproduzione e il punto di misura.\n\n## Esamina l’onda con le creste piatte {#try}\nNello schema, limitiamo un’onda di ampiezza 0,12 all’intervallo ±0,10. Confronta la forma iniziale con quella appiattita e individua dove cambiano i valori. Il taglio si chiama clipping e può introdurre frequenze assenti nell’onda iniziale. Puoi osservarlo senza riprodurre il suono.\n[Controlla il limite dell’onda e le unità](lesson:audio-level-analysis)  \n[Il picco fra i campioni](article:audio-dynamics-analysis#learn)",
    "search": [
      "dBFS",
      "dB SPL",
      "LUFS",
      "picco campionato",
      "clipping"
    ],
    "practice": {
      "cases": [
        "Onda originale",
        "Schema con taglio a ±0,10"
      ],
      "fields": [
        "Ampiezza massima della forma d’onda",
        "Picco campionato (dBFS)",
        "Forma d’onda (ampiezza da −0,12 a +0,12)"
      ],
      "question": "Dal solo valore −20 dBFS si può ricavare la pressione all’orecchio in dB SPL?",
      "choices": [
        "Servono dispositivo, punto di misura e altre condizioni",
        "Sempre −20 dB SPL",
        "Sempre 20 dB SPL"
      ],
      "correct": 0,
      "hint": "Che cosa succede se cambi il volume riproducendo lo stesso file?",
      "explanation": "Il riferimento del dBFS è l’ampiezza massima digitale. La pressione varia con dispositivo, volume e punto di misura."
    },
    "sourceRevision": "0ad2c0de41c3fdcda18f0813967eb63d6cd83789fd6cd01810d6b0f4ee0472b3"
  },
  {
    "id": "audio-deesser-intro",
    "title": "Trova l’acuto che spicca per un istante",
    "source": "## Quando l’acuto si fa notare {#try}\nAbbassa il volume del dispositivo prima della riproduzione. Puoi interrompere subito se un suono ti disturba, oppure controllare in silenzio il valore della componente acuta.\nMentre continua un tono grave, si aggiunge per poco un tono acuto. Attiva e disattiva l’elaborazione e cerca il punto in cui compare la differenza. Separando le due componenti, puoi verificare che resti anche quella grave.\n[Confronta il breve acuto con e senza elaborazione](lesson:audio-deesser-intro)\n\n## Come attenuare la «s» di una voce {#learn}\nIn una registrazione vocale, il soffio di suoni come «s» e «sc» può spiccare. Sono sibilanti. Il de-esser attenua una banda acuta quando diventa troppo presente. Il suono sintetico dell’esempio serve a vedere come emerge l’acuto mentre il grave continua.\nTrovi il de-esser nelle impostazioni audio del lettore musicale. Se ti disturba solo un istante, cerca prima in quale banda e in quale momento si sente di più. [Impostazioni audio del lettore](article:music#effects)",
    "search": [
      "de-esser",
      "sibilanti",
      "alti",
      "fascia",
      "voce"
    ],
    "practice": {
      "cases": [
        "Senza elaborazione",
        "De-esser attivo"
      ],
      "fields": [
        "Variazione a 650 Hz (dB)",
        "Variazione a 6.500 Hz (dB)"
      ]
    },
    "sourceRevision": "311acebfaf52fe6fcc2876f9efc529dfb225942999c87b8beea1f795eb2fee9e"
  },
  {
    "id": "audio-deesser-use",
    "title": "Attenua l’acuto solo quando emerge",
    "source": "## Scegli quando intervenire {#learn}\nSe una banda è forte per tutto il brano, puoi attenuarla con l’equalizzatore. Se il problema compare solo in alcuni punti, puoi provare il de-esser, che interviene quando rileva la componente della banda.\nDopo aver scelto la frequenza da rilevare, imposta la soglia di intervento e la riduzione massima. Abbassando la soglia, reagisce anche a suoni più deboli. Riducendo il mix, lasci una quota maggiore del suono originale. Anche gli acuti possono servire, quindi la riduzione più piacevole dipende dal brano.\n\n## Verifica che la componente grave rimanga {#try}\nPer ascoltare, abbassa prima il volume del dispositivo. Il suono di prova sovrappone a un tono di 650 Hz due acuti a 6.500 Hz di durata diversa. Lascia attivo il de-esser e cambia soltanto la soglia da −27 dB a −20 dB. I numeri indicano la variazione rispetto al segnale senza trattamento durante l’acuto più lungo. Verifica quanto cambiano l’acuto e il grave. All’ascolto puoi scegliere l’impostazione che preferisci.\n[Controlla l’attenuazione nella banda interessata](lesson:audio-deesser-use)  \n[Confrontare le bande dell’EQ](article:eq-use#learn)",
    "search": [
      "de-esser",
      "soglia",
      "riduzione",
      "mix",
      "EQ"
    ],
    "practice": {
      "cases": [
        "Soglia a −27 dB",
        "Soglia a −20 dB"
      ],
      "fields": [
        "Variazione a 650 Hz (dB)",
        "Variazione a 6.500 Hz (dB)"
      ],
      "question": "Quale soglia attenua di più la componente a 6.500 Hz?",
      "choices": [
        "Soglia a −27 dB",
        "Soglia a −20 dB",
        "Danno lo stesso risultato"
      ],
      "correct": 0,
      "hint": "A 6.500 Hz, cerca la variazione più negativa.",
      "explanation": "Con la soglia a −27 dB, 6.500 Hz calano di circa 6 dB. Con −20 dB, calano di circa 2,55 dB. La componente a 650 Hz varia di circa 0,01 dB o meno in entrambi i casi."
    },
    "sourceRevision": "a17a1f432f56f6bab8e633588c8061d694533cfe0af60bf8be1120bfbff142fc"
  },
  {
    "id": "audio-deesser-analysis",
    "title": "L’attenuazione cambia se l’acuto dura poco",
    "source": "## Dal rilevamento alla riduzione {#learn}\nIl de-esser del gioco estrae la banda da controllare e ne segue l’intensità nel tempo. Il profilo attenuato nelle sue variazioni rapide si chiama inviluppo. Quando il livello rilevato supera la soglia, la riduzione richiesta cresce secondo «eccedenza × (1−1/rapporto)», fino al limite. Con livello −16 dB, soglia −27 dB, rapporto 4:1 e limite 6 dB, arrivi a 11 × (1−1/4) = 8,25 dB, quindi la richiesta si ferma a 6 dB.\nIl tempo di attacco fa crescere la riduzione gradualmente. Se il livello scende, durante il rilascio la riduzione diminuisce. Il gioco usa un filtro a campana dinamico, mirato alla banda. Altri sistemi possono abbassare tutto il segnale o separare una banda per ridurre solo quella. Dove il trattamento dinamico non è disponibile, il gioco usa un filtro statico della banda.\n\n## Confronta un acuto lungo e uno breve {#try}\nEntrambi i suoni di prova sovrappongono a un tono grave di 650 Hz un acuto di 6.500 Hz con la stessa ampiezza di picco. L’acuto da 300 ms inizia a 450 ms nel suo campione, con 10 ms di salita e 10 ms di discesa. Quello da 10 ms inizia a 960 ms, con 2 ms di salita e 2 ms di discesa. Seleziona una durata per misurare in silenzio le ampiezze prima e dopo il trattamento e vedere quanto cambiano.\n\nPer ascoltare, abbassa prima il volume del dispositivo, poi confronta «Riproduci prima del trattamento» e «Riproduci dopo il trattamento». Con «Ferma» puoi interrompere l’ascolto. L’acuto lungo si riduce di circa 6 dB e quello breve isolato di circa 0,41 dB. Con un suono così breve, è difficile sentire la differenza. Guarda anche la misura a 6.500 Hz. Se un acuto breve segue subito quello lungo, l’attenuazione residua può ridurlo di più.\n[Misura e ascolta due durate](lesson:audio-deesser-analysis)",
    "search": [
      "de-esser",
      "inviluppo",
      "attacco",
      "rilascio",
      "rapporto"
    ],
    "practice": {
      "cases": [
        "Acuto da 300 ms",
        "Acuto da 10 ms"
      ],
      "fields": [
        "Ampiezza prima",
        "Ampiezza dopo",
        "Variazione a 6.500 Hz (dB)"
      ],
      "question": "Partendo senza attenuazione residua, quale acuto subisce più riduzione?",
      "choices": [
        "Acuto da 300 ms",
        "Acuto da 10 ms",
        "Uguale per entrambi"
      ],
      "correct": 0,
      "hint": "La riduzione sale durante l’attacco. Confronta la variazione a 6.500 Hz nei due risultati.",
      "explanation": "Il tono lungo si avvicina alla riduzione massima. Quello breve termina prima."
    },
    "sourceRevision": "48c8a2c9eacc1dea50b8442016c2f143c365df30f10214689a7f31093b5be368"
  },
  {
    "id": "audio-dynamics-intro",
    "title": "Il volume cambia fra due brani o nello stesso brano?",
    "source": "## Distingui tre situazioni {#learn}\nIl brano precedente era piano e quello nuovo parte più forte. Una correzione per brano può misurare il brano nel suo insieme e scegliere un solo valore da applicare.\nSe lo stesso brano alterna parti piano e forti, il livellatore può aggiustare il guadagno durante la riproduzione. Il limitatore serve a far rientrare un picco improvviso entro il limite scelto. Individua quando compare la differenza per decidere quale trattamento usare.\n\nUn compressore rallenta la crescita del livello oltre una soglia. In un esempio semplice con rapporto 4:1, se il segnale in ingresso supera la soglia di 4 dB, quello in uscita la supera di 1 dB. Se attivi il limitatore del gioco, un compressore Web Audio lavora insieme alla protezione dai picchi del gioco. Il livellatore regola l’intensità durante la riproduzione, separatamente. Entrambe le funzioni sono facoltative.\n\n## Osserva in che momento cambia il livello {#try}\nLa prova misura i picchi senza audio. Seleziona ogni caso e confronta i due valori sullo schermo. Osserva le differenze tra due estratti, tra le due metà dello stesso segnale e prima e dopo il trattamento di un picco breve.\n[Distingui tre differenze di volume](lesson:audio-dynamics-intro)  \n[Aprire le impostazioni audio](article:music#effects)",
    "search": [
      "sonorità",
      "livellatore",
      "limitatore",
      "normalizzazione",
      "picco",
      "compressore",
      "compressione",
      "soglia",
      "rapporto di compressione",
      "compressor"
    ],
    "practice": {
      "cases": [
        "Differenza tra brani",
        "Prima e seconda metà",
        "Picco breve"
      ],
      "fields": [
        "Picco di riferimento",
        "Picco confrontato"
      ]
    },
    "sourceRevision": "3543cc09ff51374958d35dd841f63f7200d553952c2bcabe962a5ed49e44bd99"
  },
  {
    "id": "audio-dynamics-use",
    "title": "Guadagno fisso per il brano o regolazione durante l’ascolto?",
    "source": "## Confronta la prima e la seconda metà {#try}\nLe due misurazioni usano la stessa sinusoide di tre secondi a 1 kHz. A metà, l’ampiezza sale da 0,025 a 0,10. Seleziona a turno la correzione fissa per brano e il livellatore in tempo reale, poi confronta i guadagni mostrati per le due metà.\n[Confronta come variano le due correzioni](lesson:audio-dynamics-use)\n\n## Quando si decide il guadagno {#learn}\nLa correzione per brano usa la sonorità dell’intero brano. Se analisi e impostazioni restano uguali, la correzione resta fissa. Il gioco non amplifica in base all’analisi quando il brano è silenzioso o l’analisi manca.\nIl livellatore in tempo reale cambia guadagno seguendo il segnale in riproduzione. Sotto la soglia del gate, la correzione obiettivo tende a 0 dB. Confronta le due metà. Se vuoi lasciare piano un’introduzione piano, puoi scegliere il trattamento che la modifica meno.",
    "search": [
      "correzione per brano",
      "livellatore",
      "guadagno",
      "LUFS",
      "gate"
    ],
    "practice": {
      "cases": [
        "Correzione fissa per brano",
        "Livellatore in tempo reale"
      ],
      "fields": [
        "Guadagno nella prima metà (dB)",
        "Guadagno nella seconda metà (dB)"
      ],
      "question": "Quale opzione dà la stessa correzione alle due metà dello stesso segnale?",
      "choices": [
        "Correzione per brano",
        "Livellatore in tempo reale",
        "Sempre entrambe"
      ],
      "correct": 0,
      "hint": "Una usa l’analisi del brano, l’altra segue il segnale durante la riproduzione.",
      "explanation": "A parità di analisi e impostazioni, la correzione fissa resta uguale nel brano. Il livellatore segue il segnale."
    },
    "sourceRevision": "384757afca690b7d952c75926daaaa96748ed03751d5e7a418a8d9ea95a83c72"
  },
  {
    "id": "audio-dynamics-analysis",
    "title": "Fra due campioni può esserci un altro picco",
    "source": "## Campiona una sinusoide di 12 kHz {#learn}\nMisurando 12 kHz a 48 kHz, raccogli quattro punti per ciclo. Con la fase iniziale spostata di π/4, il valore assoluto di ogni punto è 1/√2 dell’ampiezza. Con ampiezza 0,08, il picco della sinusoide continua vale circa −21,94 dB rispetto a 1, mentre il massimo dei campioni vale circa −24,95 dBFS. La cresta cade fra i punti.\nIl true peak stima il picco avvicinandosi alla forma continua. Il gioco stima circa −21,94 dBTP in questo esempio sintetico. Il limite del limitatore finale si verifica invece sui campioni effettivi in uscita. I due valori misurano aspetti distinti.\n\n## Confronta due picchi senza audio {#try}\nPer la stessa sinusoide a 12 kHz, confronta il picco campionato (dBFS) con la stima del picco reale ottenuta per interpolazione (dBTP).\n\n[Confronta il picco campionato e la stima del picco reale](lesson:audio-dynamics-analysis)\n\nEcco un esempio di calcolo per la correzione per brano. Per passare da −24 LUFS all’obiettivo di −18 LUFS servono +6 dB. Se il picco stimato è −4 dBTP e il tetto −1 dBTP, hai a disposizione solo +3 dB. Confronta anche il guadagno massimo +12 dB. Usa il minimo dei tre valori, cioè +3 dB.\nDopo la correzione per brano, la catena passa per EQ, de-esser, livellatore e limitatore. Per valutare gli effetti a valle e il volume del dispositivo, misura i vari stadi. Le norme per la sonorità radiotelevisiva stabiliscono unità e metodi. L’analisi del gioco è per mono e stereo, con obiettivo predefinito −18 LUFS.",
    "search": [
      "true peak",
      "dBTP",
      "dBFS",
      "interpolazione",
      "limitatore"
    ],
    "practice": {
      "cases": [
        "Picco campionato (dBFS)",
        "Picco stimato con interpolazione (dBTP)"
      ],
      "fields": [
        "Picco (dB)"
      ],
      "question": "Nell’esempio a 12 kHz, quale picco è più vicino al riferimento 1?",
      "choices": [
        "Picco campionato",
        "Picco stimato con interpolazione",
        "Sono uguali"
      ],
      "correct": 1,
      "hint": "Osserva lo sfasamento e chiediti se un campione cade proprio sulla cresta.",
      "explanation": "In questo segnale la cresta è fra i campioni. La stima interpolata vale circa −21,94 dBTP."
    },
    "sourceRevision": "a1dadeab5415fb9af8f30d956c60728afb3fa6c09ee3257d7e63129c82152fb6"
  },
  {
    "id": "audio-playback-intro",
    "title": "Scegli un brano e seguilo fino all’arresto",
    "source": "## Prova con i due brani di pratica {#try}\nScegli il brano A o B. Con un brano sintetico, la prova verifica in automatico l’avvio, la pausa, la ripresa e l’arresto della riproduzione. Sullo schermo trovi il nome del brano e l’esito di ogni verifica.\n\nPuoi anche riprodurre e fermare un breve estratto del brano scelto. Prima di avviarlo, abbassa il volume del dispositivo e fermalo se ti disturba.\n[Scegli un brano e prova i comandi](lesson:audio-playback-intro)\n\n## Apri il lettore durante l’avventura {#learn}\nApri il lettore dal menu «Musica» in pausa. Aggiungi file alla libreria o collega una cartella se il dispositivo lo permette, poi scegli un brano. Dallo stesso menu puoi tornare alla musica standard. La pratica usa brani propri e non richiede di aggiungere file o cartelle personali.\n[Libreria e riproduzione](article:music#player)",
    "search": [
      "lettore musicale",
      "riproduzione",
      "pausa",
      "riprendi",
      "libreria"
    ],
    "practice": {
      "cases": [
        "Brano A",
        "Brano B"
      ],
      "fields": [
        "Brano in riproduzione",
        "Riprodotto",
        "Messo in pausa",
        "Ripreso",
        "Arrestato"
      ]
    },
    "sourceRevision": "83b19ae20bfb1d74d424bef7e130eda1170b0270dfa4fd8e08009eb0c1b8bc55"
  },
  {
    "id": "audio-playback-use",
    "title": "Ripeti il brano finché resti sullo stesso piano",
    "source": "## Quando finisce il brano e quando cambi piano {#learn}\nA volte vuoi che la musica cambi solo quando entri su un altro piano. L’opzione per passare al brano successivo stabilisce che cosa fa partire la transizione.\n- Con «Fine brano», la traccia cambia al termine della riproduzione. Il cambio di piano non la fa avanzare.\n- Con «Fine brano e cambio di piano», la traccia cambia in entrambi i casi.\n- Con «Solo cambio di piano», lo stesso brano si ripete finché rimani sullo stesso piano.\nL’ordine o la riproduzione casuale determinano quale brano viene scelto. Puoi impostarlo a parte rispetto al momento del passaggio.\n\n## Confronta i due eventi {#try}\nSeleziona a turno le tre impostazioni e leggi quale brano compare dopo la fine di un brano e dopo la conferma del cambio di piano. Il confronto avviene senza audio. Cerca l’impostazione che mantiene il brano A sullo stesso piano e passa al brano B al cambio.\n[Confronta le condizioni per cambiare brano](lesson:audio-playback-use)",
    "search": [
      "fine brano",
      "cambio di piano",
      "ripetizione",
      "ordine",
      "riproduzione casuale"
    ],
    "practice": {
      "cases": [
        "Fine brano",
        "Fine brano e cambio di piano",
        "Solo cambio di piano"
      ],
      "fields": [
        "Dopo la fine del brano",
        "Dopo la conferma del piano"
      ],
      "question": "Quale impostazione ripete il brano sullo stesso piano e lo cambia al passaggio di piano?",
      "choices": [
        "Fine brano",
        "Fine brano e cambio di piano",
        "Solo cambio di piano"
      ],
      "correct": 2,
      "hint": "Considera la fine del brano e il cambio di piano come eventi separati.",
      "explanation": "Con «Solo cambio di piano», il brano si ripete sullo stesso piano e cambia al piano successivo."
    },
    "sourceRevision": "453145854ca62115f7e96c05d11f8f22dae768be889d720fdd5bde1d72976bea"
  },
  {
    "id": "audio-playback-analysis",
    "title": "Se rinunci a cambiare piano, che cosa succede al brano successivo?",
    "source": "## Distingui il brano preparato da quello in riproduzione {#learn}\nSe la musica cambia al passaggio di piano, il lettore può preparare in anticipo un brano. Annullando il passaggio, resti sullo stesso piano e la selezione preparata non consuma un turno. Finché è valida, la sola fine del brano non sovrappone una nuova selezione. Confermato il passaggio, viene riprodotto il brano preparato.\nSe manca un brano, controlla i permessi della cartella collegata e se hai spostato il file originale. Il JSON dell’avventura non trasferisce la libreria musicale. Conserva i brani originali e aggiungili nel nuovo ambiente col metodo disponibile. [Salvataggio e trasferimento](article:settings#saves)\n\n## Confronta annullamento e conferma {#try}\nLa prova usa l’impostazione «Solo cambio di piano». Scegli a turno «Annulla il cambio di piano» e «Conferma il cambio di piano» per confrontare senza audio gli esiti della proposta di passaggio mentre è in riproduzione il brano A. Guarda il brano preparato, quello in riproduzione e il numero di brani aggiunti alla cronologia. I permessi dei tuoi file restano invariati.\n[Verifica quando parte il brano successivo](lesson:audio-playback-analysis)",
    "search": [
      "cambio di piano",
      "annullamento",
      "selezione in attesa",
      "cronologia",
      "libreria musicale"
    ],
    "practice": {
      "cases": [
        "Annulla il cambio di piano",
        "Conferma il cambio di piano"
      ],
      "fields": [
        "Brano preparato",
        "Brano in riproduzione",
        "Brani aggiunti alla cronologia"
      ],
      "question": "Con «Solo cambio di piano», che brano resta se annulli mentre suona A?",
      "choices": [
        "Brano A",
        "Brano B preparato",
        "Nessun brano"
      ],
      "correct": 0,
      "hint": "Il brano preparato è un candidato. Controlla se il cambio di piano è confermato.",
      "explanation": "Annullando, il brano B in attesa non viene usato e sullo stesso piano continua A."
    },
    "sourceRevision": "d18162280b530801de6ed1fb1b0200696526d229c0a3b8a40903ea5d141e342d"
  },
  {
    "id": "image-collision-intro",
    "title": "Attraversa il ponte disegnato",
    "source": "## Cambia il passaggio sotto la stessa immagine {#try}\n\nI due casi usano la stessa immagine del ponte. Scegli il passaggio aperto e quello bloccato e verifica se dalla partenza puoi arrivare alla scala. Le mappe mostrano le caselle percorribili e quali di queste si possono raggiungere.\n\n[Confronta le mappe del ponte](lesson:image-collision-intro)\n\n## L’immagine e i passaggi sono dati separati {#learn}\nCon un’immagine fissa puoi disegnare il terreno. Metti in primo piano la ringhiera di un ponte o le foglie che devono coprire gli oggetti sottostanti. Le impostazioni dei passaggi stabiliscono in quali caselle può entrare il personaggio. Questo controllo si chiama collisione.\nPer cambiare un percorso nel tuo progetto, usa lo strumento per i passaggi nella cassetta degli attrezzi del Popit. Poi prova ad attraversare il ponte. [Progetti con un’immagine fissa](article:workshop#projects)",
    "search": [
      "immagine fissa",
      "primo piano",
      "passaggio",
      "ponte",
      "collisione",
      "percorso"
    ],
    "practice": {
      "cases": [
        "Passaggio sul ponte aperto",
        "Passaggio sul ponte chiuso"
      ],
      "fields": [
        "Caselle raggiungibili",
        "Minimo di mosse fino alle scale",
        "Mappa dei passaggi (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza, G scala)"
      ],
      "question": "Quale modifica cambia la possibilità di attraversare il ponte, a parità di immagine?",
      "choices": [
        "Colore del disegno",
        "Impostazioni dei passaggi",
        "Posizione del primo piano"
      ],
      "correct": 1,
      "hint": "Il ponte disegnato è lo stesso. Confronta le impostazioni delle caselle percorribili.",
      "explanation": "Con lo stesso disegno del ponte, rendere alcune caselle percorribili cambia la possibilità di raggiungere le scale."
    },
    "sourceRevision": "112b32d9b600c58f4338af69fcb551ae7c7036e8ec1d89f49b4923c428afebb9"
  },
  {
    "id": "image-collision-use",
    "title": "Dividi l’immagine in blocchi da 8 pixel",
    "source": "## Sovrapponi una griglia all’immagine {#learn}\nUn’immagine larga 64 e alta 56 pixel, divisa in blocchi da 8 pixel, forma una griglia di 8×7 caselle. Con blocchi da 7 pixel ottieni 10×8 caselle. Nell’ultima colonna rimane un solo pixel di immagine. Se importi i passaggi da un file separato, controlla che abbia la larghezza e l’altezza della griglia risultante.\n\n## Apri un varco nel muro {#try}\n\nL’immagine di prova misura 8 colonne per 7 righe. In alto a sinistra trovi (0,0), le colonne aumentano verso destra e le righe verso il basso. La partenza è a (2,3) e la scala a (6,3). Confronta la colonna x=4 chiusa con la stessa colonna aperta alla riga y=2. Muovendoti nelle quattro direzioni puoi arrivare alla scala in 6 mosse attraverso l’apertura.\n\n[Collega i passaggi nella griglia](lesson:image-collision-use)",
    "search": [
      "immagine fissa",
      "pixel",
      "griglia di collisione",
      "8 pixel",
      "scale",
      "coordinate"
    ],
    "practice": {
      "cases": [
        "Griglia senza muro",
        "Colonna centrale bloccata",
        "Varco di una casella sulla riga 2"
      ],
      "fields": [
        "Caselle raggiungibili",
        "Minimo di mosse fino alle scale",
        "Mappa dei passaggi (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza, G scala)"
      ],
      "question": "Aprendo una casella sulla riga 2, quante mosse servono almeno per arrivare alle scale?",
      "choices": [
        "4 mosse",
        "6 mosse",
        "Nessun percorso"
      ],
      "correct": 1,
      "hint": "Per oltrepassare il muro, dalla riga delle scale devi prima salire alla riga 2.",
      "explanation": "Avanza, passa per il varco sulla riga 2 e torna sulla riga delle scale. Il percorso più breve a quattro direzioni richiede 6 mosse."
    },
    "sourceRevision": "a51e339750eb4ad66ade1ccd4782348d1cad36d15f3f664ef830dc17958fd953"
  },
  {
    "id": "image-collision-analysis",
    "title": "Quali pixel diventano percorribili?",
    "source": "## Converti un PNG di collisione in zeri e uno {#learn}\nPer importare un PNG di collisione, il gioco calcola (299R＋587G＋114B)÷1000. Con le impostazioni predefinite, se questo valore e l’opacità α sono entrambi almeno 128, la casella è percorribile e vale 0. Negli altri casi vale 1 ed è bloccata. Il PNG delle aree è un file separato in scala di grigi con α pari a 255. Il valore di ogni casella diventa il suo ID di area.\n\n## Trova un pixel bianco che blocca il passaggio {#try}\nNel riquadro 3×3, i due pixel bianchi al centro della prima e dell’ultima riga hanno α127 e α128. Prevedi quale diventa percorribile e confronta la previsione con la conversione. Sopra ottieni 1 e sotto 0.\nLa codifica RLE registra quante caselle consecutive hanno lo stesso valore. Se dopo la lettura ritrovi gli stessi nove valori, è cambiata solo la rappresentazione. Dopo aver modificato i passaggi, controlla anche il bordo e le entrate e uscite.\n[Esamina una maschera di collisione](lesson:image-collision-analysis)",
    "search": [
      "PNG di collisione",
      "RGBA",
      "soglia",
      "RLE",
      "ID di area",
      "alfa"
    ],
    "practice": {
      "cases": [
        "Bianco con α127",
        "Bianco con α128"
      ],
      "fields": [
        "Valore della maschera"
      ],
      "question": "Dopo l’importazione, quale dei due pixel bianchi diventa percorribile?",
      "choices": [
        "Bianco con α127",
        "Bianco con α128",
        "Entrambi"
      ],
      "correct": 1,
      "hint": "I valori RGB sono uguali. Il valore minimo di opacità, incluso, è 128.",
      "explanation": "La maschera vale 0 quando sia l’opacità sia il valore ricavato dall’RGB sono almeno 128. Per il bianco con α127 vale 1 e il passaggio è bloccato."
    },
    "sourceRevision": "cc5c20d3ff9c3d06e9466bc9cbd2d3157bdfff737b59870b251de04954a1929e"
  },
  {
    "id": "visual-materials-intro",
    "title": "Prova lo stesso arancione con meno opacità",
    "source": "## Metti un motivo sotto l’arancione {#try}\n\nScegli i due campioni arancioni e confronta quanto si vede del motivo sottostante. Le prime sei cifre del codice sono uguali. Che cosa cambia alla fine del codice e nel valore dell’opacità?\n\n[Prova il colore e l’opacità](lesson:visual-materials-intro)\n\n## Tre valori formano un colore {#learn}\nIn #FF8000, il rosso vale FF, il verde 80 e il blu 00, cioè 255, 128 e 0 in base dieci. RGB indica la combinazione di rosso, verde e blu. Un codice HEX scrive quei valori in esadecimale. L’ultimo 80 di #FF800080 indica l’opacità. A 255 il colore è coprente e a 0 del tutto trasparente.\nUsa il Popit per dipingere una parte del pavimento o di un oggetto. Per cambiare l’aspetto dell’intera scena, regola lo sfondo o le luci. [Strumenti del Popit](article:workshop#edit)",
    "search": [
      "colore",
      "RGB",
      "HEX",
      "trasparenza",
      "vernice",
      "alfa"
    ],
    "practice": {
      "cases": [
        "Arancione con α255",
        "Arancione con α128"
      ],
      "fields": [
        "HEX",
        "Opacità α"
      ],
      "question": "Quale valore cambia quando rendi il campione più trasparente?",
      "choices": [
        "Rosso",
        "Blu",
        "Opacità"
      ],
      "correct": 2,
      "hint": "Confronta le prime sei cifre del codice con le due aggiunte in coda.",
      "explanation": "I valori RGB restano 255, 128 e 0. L’opacità passa da 255 a 128."
    },
    "sourceRevision": "291b93e1d172d64316a6b6319feeeb61d6d6a9f62001cfb120e587e9f89f4419"
  },
  {
    "id": "visual-materials-use",
    "title": "Cambia la tonalità mantenendo il valore V",
    "source": "## Quale cursore conviene muovere? {#learn}\nPer dare al colore una sfumatura più blu, prova il cursore H di HSV. H rappresenta la tonalità, S la saturazione e V il maggiore dei valori RGB dopo averli riportati tra 0 e 1.\n\n## Dall’arancione al blu {#try}\n\nScegli il campione arancione e quello blu per vedere cosa cambia quando H passa da circa 30° a 210°, con S e V fissi a 1. Il codice passa da #FF8000 a #0080FF. Una tinta può sembrare più chiara dell’altra anche se V è uguale. Se dai un colore a una freccia, controlla che forma e direzione bastino a indicare la strada.\n\n[Cambia solo la tonalità](lesson:visual-materials-use)\n[Regola la visibilità](article:settings#options)",
    "search": [
      "HSV",
      "tonalità",
      "saturazione",
      "valore",
      "materiale",
      "visibilità"
    ],
    "practice": {
      "cases": [
        "Arancione con H circa 30°",
        "Blu con H a 210°"
      ],
      "fields": [
        "HEX",
        "Tonalità H",
        "Saturazione S",
        "Valore V"
      ],
      "question": "Quale componente cambia tra i due esempi se saturazione e valore restano uguali?",
      "choices": [
        "H (tonalità)",
        "S (saturazione)",
        "V (valore)"
      ],
      "correct": 0,
      "hint": "Nei due campioni, S e V restano a 1.",
      "explanation": "Lasciando S e V a 1 e portando H a 210 gradi, ottieni i valori RGB (0,128,255)."
    },
    "sourceRevision": "5297796e6f85df8e3cf6adacf0679198fdcc67ce4362e06aef138920ca09214c"
  },
  {
    "id": "visual-materials-analysis",
    "title": "Quando si unisce il motivo in diagonale?",
    "source": "## Registra le direzioni con i bit {#learn}\nLe tessere adiacenti dello stesso gruppo di connessione possono unire i loro motivi. Il nord vale 1, il nord-est 2 e l’est 4. Somma i valori delle direzioni in cui c’è una tessera del gruppo. L’angolo a nord-est si conserva se ci sono tessere sia a nord sia a est. Applicando la regola a tutti gli angoli, le 256 combinazioni in otto direzioni si riducono a 47.\nAnche i colori subiscono trasformazioni per essere mostrati. Il grigio #808080 ha tutti e tre i canali RGB a 128, S a 0 e V pari a 128÷255. Durante la modifica, il cursore può conservare l’ultimo valore H. Nel ritorno all’RGB a 8 bit si arrotonda all’intero più vicino.\n\n## Esamina la tessera a nord-est {#try}\nCon la sola tessera a nord-est, eliminare l’angolo lascia 0. Aggiungi anche nord ed est e otterrai 1＋2＋4, cioè 7. Confronta questa regola grafica in otto direzioni con lo [spostamento solo in verticale e in orizzontale nel labirinto](article:maze-analysis#learn).\n[Collega l’angolo delle tessere](lesson:visual-materials-analysis)",
    "search": [
      "tessere connesse",
      "otto vicini",
      "Blob47",
      "bit",
      "tonalità",
      "grigio",
      "collisione"
    ],
    "practice": {
      "cases": [
        "Solo nord-est",
        "Nord e nord-est",
        "Nord, nord-est ed est"
      ],
      "fields": [
        "Valore della disposizione vicina",
        "Valore dopo il controllo degli angoli"
      ],
      "question": "In quale disposizione si conserva l’angolo a nord-est?",
      "choices": [
        "Solo nord-est",
        "Nord e nord-est",
        "Nord, nord-est ed est"
      ],
      "correct": 2,
      "hint": "Per conservare il nord-est servono sia nord sia est.",
      "explanation": "Solo nord-est dà 2, che diventa 0. Nord e nord-est danno 3, che diventa 1. Con nord, nord-est ed est il valore 7 rimane invariato."
    },
    "sourceRevision": "ce506920e04c27ed336fa8c9c2d9a72c01654a771d0e9d3addd93214c39b5cee"
  },
  {
    "id": "generation-compute-intro",
    "title": "Crea terreni diversi con lo stesso seme",
    "source": "## Cambia il metodo di generazione {#try}\nRiprendi il seme 27 del labirinto, ma stavolta genera stanze e corridoi. Lascia le dimensioni a 15×15 caselle. Affianca le mappe e cerca un passaggio stretto e una stanza più ampia.\n[Confronta due terreni con lo stesso seme](lesson:generation-compute-intro)\n\n## Annota il seme e il metodo {#learn}\nIl seme dà il via alla sequenza di numeri usata per generare il terreno. Un metodo può posare stanze e collegarle con corridoi. Un altro parte da una griglia chiusa da muri e scava i passaggi. Se trovi un terreno che vuoi ricreare, annota metodo e dimensioni insieme al seme.\n[Condizioni per ricreare lo stesso labirinto](article:maze-intro#learn) · [Generazione avanzata in Gioco libero](article:free-play#generation)",
    "search": [
      "generazione del terreno",
      "seme",
      "stanze",
      "grotta",
      "pianura",
      "labirinto"
    ],
    "practice": {
      "cases": [
        "Labirinto con seme 27",
        "Stanze con seme 27"
      ],
      "fields": [
        "Caselle di pavimento totali",
        "Caselle raggiungibili",
        "Mappa del terreno (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza)"
      ],
      "question": "Che cosa succede cambiando il metodo e mantenendo il seme 27?",
      "choices": [
        "I terreni sono uguali",
        "I terreni sono diversi",
        "Le stanze non vengono generate"
      ],
      "correct": 1,
      "hint": "A parità di dimensioni, scavare i passaggi e posare le stanze crea pavimenti diversi.",
      "explanation": "Con una griglia di 15×15, il labirinto ha 97 caselle di pavimento e le stanze 70. Anche la posizione delle caselle cambia."
    },
    "sourceRevision": "218a8aadfd4b8f628abab7e3cc51cd19ebd607dbf4574bcd3dc898795aaa32bf"
  },
  {
    "id": "generation-compute-use",
    "title": "Scegli il terreno in base allo spazio percorribile",
    "source": "## Confronta i terreni con il seme 27 {#learn}\nIn una griglia di 15×15 caselle puoi raggiungere 70 caselle nelle stanze, 38 nella grotta e 158 nella pianura. Nelle stanze, il centro cade su un muro, quindi la misura parte dal pavimento più vicino al centro. Con il seme 28 ottieni, nello stesso ordine, 30, 88 e 162 caselle. Anche con lo stesso metodo, lo spazio cambia in base al seme.\n\n## Scegli che paesaggio esplorare {#try}\n\nComincia da stanze, grotta e pianura con il seme 27. Cerca ampi spazi e strette svolte nelle mappe. Poi mantieni lo stesso tipo di terreno e scegli il seme 28 per confrontare il numero di caselle di pavimento raggiungibili. Nella grotta, per esempio, si passa da 38 a 88 caselle.\n\n[Confronta terreni generati con due semi](lesson:generation-compute-use)\n[Scelta del mondo e carico di elaborazione](article:generated-worlds#select)",
    "search": [
      "tipo di generazione",
      "area raggiungibile",
      "visibilità",
      "grotta",
      "pianura",
      "confronto"
    ],
    "practice": {
      "cases": [
        "Stanze con seme 27",
        "Grotta con seme 27",
        "Pianura con seme 27",
        "Stanze con seme 28",
        "Grotta con seme 28",
        "Pianura con seme 28"
      ],
      "fields": [
        "Caselle di pavimento totali",
        "Caselle raggiungibili",
        "Mappa del terreno (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza)"
      ],
      "question": "Con il seme 27, in quale terreno raggiungi più caselle dalla partenza?",
      "choices": [
        "Stanze",
        "Grotta",
        "Pianura"
      ],
      "correct": 2,
      "hint": "Il totale del pavimento e il numero di caselle raggiungibili sono due misure. Usa la seconda.",
      "explanation": "Con il seme 27 e una griglia di 15×15, raggiungi 70 caselle nelle stanze, 38 nella grotta e 158 nella pianura."
    },
    "sourceRevision": "06fc37e0ebb46d0ca4126def337a24cc19b1591b1b899921a172724c99f4a09c"
  },
  {
    "id": "generation-compute-analysis",
    "title": "Centocinquantotto caselle, una resta fuori portata",
    "source": "## Conta il pavimento e le caselle raggiungibili {#try}\n\nLa pianura di 15 × 15 con il seme 4 comprende 158 caselle di pavimento. Partendo dal centro puoi raggiungerne 157 muovendoti nelle quattro direzioni. Confronta le mappe dei semi 27 e 4 e cerca nella seconda l’unica casella di pavimento con il simbolo ×.\n\n[Conta due volte la stessa mappa](lesson:generation-compute-analysis)\n\n## Confronta due metodi a parità di input {#learn}\nPer scavare un labirinto si può avanzare finché c’è un passaggio e tornare all’ultima biforcazione quando le possibilità finiscono. È una ricerca in profondità. Nella grotta di questo gioco, si contano i muri nel quadrato 3×3 che include la casella centrale. La griglia viene aggiornata tutta insieme 5 volte, poi si controllano i collegamenti tra le zone di pavimento. Il lavoro di un singolo aggiornamento locale è proporzionale all’area della griglia.\nDa un seme si può ricavare una sequenza pseudocasuale. Per ricreare un risultato, annota anche il metodo, la versione, le dimensioni, gli input e le mod attive. Il ruolo del seme dipende dal mondo e dal tipo di generazione. [Impostare il seme in MME](article:generated-worlds#seed)",
    "search": [
      "raggiungibilità",
      "ricerca in profondità",
      "pseudocasuale",
      "versione di generazione",
      "regole locali",
      "complessità"
    ],
    "practice": {
      "cases": [
        "Pianura con seme 27",
        "Pianura con seme 4"
      ],
      "fields": [
        "Caselle di pavimento totali",
        "Caselle raggiungibili",
        "Mappa del terreno (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza)"
      ],
      "question": "Con il seme 4, quante caselle di pavimento restano fuori portata?",
      "choices": [
        "0 caselle",
        "1 casella",
        "4 caselle"
      ],
      "correct": 1,
      "hint": "Sottrai le caselle raggiungibili da quelle di pavimento totali.",
      "explanation": "Delle 158 caselle di pavimento, ne raggiungi 157 dalla partenza. L’unica restante è isolata."
    },
    "sourceRevision": "581d0b7320f13d51c591b6941ed197df4025c74632c9fa7bf16e39ac8a0c3d86"
  },
  {
    "id": "dependency-graph-intro",
    "title": "Che cosa prende in prestito una mod?",
    "source": "## Procurati prima il pacchetto necessario {#learn}\nUna mod del terreno può prendere muri o pavimenti da un altro pacchetto. Se le serve per funzionare, si parla di dipendenza obbligatoria. Guarda l’elenco delle mod richieste e controlla che quelle installate siano anche attive. Disattivare un pacchetto lascia intatto il file, mentre eliminarlo rimuove anche il file.\n\n## Combina i due pacchetti di pratica {#try}\nL’Addon 1.0.0 richiede Base. Prova a selezionare soltanto Addon, poi seleziona anche Base 1.0.0. Guarda il nome in testa quando appare l’ordine di caricamento.\n[Seleziona i pacchetti necessari](lesson:dependency-graph-intro)\n[Gestire le mod nel gioco](article:mods#dependencies)",
    "search": [
      "mod",
      "dipendenza",
      "pacchetto",
      "risorse",
      "attivare",
      "disattivare"
    ],
    "practice": {
      "cases": [
        "Solo Addon 1.0.0",
        "Addon con Base 1.0.0"
      ],
      "fields": [
        "Esito della verifica",
        "Ordine di caricamento"
      ],
      "question": "Quando usi entrambi, quale pacchetto viene caricato per primo?",
      "choices": [
        "Addon",
        "Base"
      ],
      "correct": 1,
      "hint": "Controlla il nome del pacchetto richiesto da Addon.",
      "explanation": "Base è la dipendenza obbligatoria di Addon. La verifica riesce quando Base può essere caricato per primo."
    },
    "sourceRevision": "e20b9b93c1400b31982f525e584dc596b65bcbce45e5270345cc7b1df4a4c752"
  },
  {
    "id": "dependency-graph-use",
    "title": "Quale versione funziona con la mod?",
    "source": "## Prova Base 1.0.0 e 2.0.0 {#try}\nLa pratica include Base 1.0.0 e 2.0.0. Per Addon 1.0.0 serve una versione stabile di Base da 1.0.0 in su, esclusa 2.0.0. Passa da una all’altra per vedere quale combinazione supera la verifica e annotala per poterla ricreare.\n[Prova le due versioni](lesson:dependency-graph-use)\n\n## Che cosa controllare prima di cambiare la configurazione {#learn}\nSe vuoi riprendere un’avventura, controlla prima quali mod richiede il salvataggio. Tornare alla configurazione di base disattiva le mod aggiuntive. Se programmi l’operazione all’avvio, il gioco la tenta una sola volta, al prossimo avvio.\nPer continuare a modificare un mondo su un altro dispositivo, usa un file di progetto. Per giocare lo stesso terreno come destinazione, esportalo come mod per l’avventura. [Mod e salvataggi](article:mods#saves) · [Esportare un progetto](article:workshop#projects)",
    "search": [
      "compatibilità",
      "versione",
      "mod richiesta",
      "aggiornamento",
      "vanilla",
      "file di progetto"
    ],
    "practice": {
      "cases": [
        "Addon con Base 1.0.0",
        "Addon con Base 2.0.0"
      ],
      "fields": [
        "Esito della verifica",
        "Ordine di caricamento"
      ],
      "question": "Quale versione di Base puoi abbinare ad Addon 1.0.0?",
      "choices": [
        "1.0.0",
        "2.0.0",
        "Entrambe"
      ],
      "correct": 0,
      "hint": "La versione di Base va da 1.0.0, inclusa, a 2.0.0, esclusa.",
      "explanation": "Base 2.0.0 è fuori dall’intervallo. Base 1.0.0 si può abbinare ad Addon."
    },
    "sourceRevision": "6e51c535cfc2dc6810bfca8b96afe183fabc7b5e9800680de071ef462f04c186"
  },
  {
    "id": "dependency-graph-analysis",
    "title": "Quando l’ordine di caricamento si blocca",
    "source": "## Metti i pacchetti ai vertici del grafo {#learn}\nDisegna una freccia da ogni pacchetto verso gli altri di cui ha bisogno. Il risultato è un grafo delle dipendenze. Seguendo le frecce puoi mettere prima i pacchetti senza ulteriori dipendenze. Se A richiede B e B richiede A, nessuno dei due può essere caricato per primo. Il gioco rifiuta il ciclo in fase di verifica.\nNelle versioni stabili, «^1.0.0» comprende 1.0.0 e le versioni successive fino a 2.0.0 esclusa. Se manca un pacchetto facoltativo, la definizione della mod può indicare un altro generatore o la possibilità di omettere una risorsa.\n\n## Distingui un ciclo da una dipendenza facoltativa mancante {#try}\nVerifica prima il caso in cui A e B si richiedono a vicenda, poi quello a cui manca un pacchetto facoltativo. Nel secondo caso è prevista la grotta di base al posto del generatore della foresta e si omette il suono della pioggia. Leggi il risultato della verifica per capire come procedere.\n[Verifica l’ordine e le alternative](lesson:dependency-graph-analysis)",
    "search": [
      "grafo delle dipendenze",
      "ciclo",
      "fallback",
      "risorsa alternativa",
      "ordine di caricamento",
      "SemVer"
    ],
    "practice": {
      "cases": [
        "A e B dipendono l’uno dall’altro",
        "Manca un pacchetto facoltativo"
      ],
      "fields": [
        "Esito della verifica",
        "Generatore alternativo",
        "Risorsa omessa"
      ],
      "question": "In quale caso non puoi stabilire l’ordine di caricamento nemmeno con entrambi i pacchetti?",
      "choices": [
        "A e B dipendono l’uno dall’altro",
        "Manca un pacchetto facoltativo"
      ],
      "correct": 0,
      "hint": "Per ciascuno dei due pacchetti, segui la freccia verso il pacchetto richiesto per primo.",
      "explanation": "A e B richiedono entrambi che l’altro venga caricato prima. Nell’altro esempio, si può generare la grotta e omettere il suono della pioggia."
    },
    "sourceRevision": "2f2279a02d1609264f686f82d1820f0f46f6e548921c9b8090d9affc31d6b45b"
  },
  {
    "id": "game-design-intro",
    "title": "Disegna un percorso e vallo a provare",
    "source": "## Traccia il passaggio {#try}\n\nConfronta un progetto in cui il passaggio è aperto e uno con un muro al centro. Cerca sulla mappa un percorso dalla partenza alla scala. Se la strada svolta poco prima della scala, da dove pensi di riuscire a vederla?\n\n[Esamina il percorso di un piccolo progetto](lesson:game-design-intro)\n\n## Prima costruisci, poi cammina {#learn}\nNella modalità Dio di I miei mondi, puoi costruire il terreno con i pennelli per muri e pavimento nella cassetta degli attrezzi del Popit. Posiziona un nemico dalla borsa dei tesori, passa a Prova in tempo reale e prova a percorrere la strada. Se una svolta ti disorienta, puoi renderla più chiara con un ornamento o un segnale.\n[Comandi di base del Popit](article:workshop#edit) · [Pratica di creazione](lesson:workshop)",
    "search": [
      "I miei mondi",
      "Popit",
      "creazione",
      "progettazione",
      "pennello per pavimento",
      "prova in tempo reale"
    ],
    "practice": {
      "cases": [
        "Percorso aperto",
        "Percorso bloccato da un muro"
      ],
      "fields": [
        "Scale raggiungibili",
        "Minimo di mosse",
        "Mappa del progetto (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza, G scala, E nemico)"
      ],
      "question": "Se vuoi raggiungere le scale, con quale configurazione inizi la prova?",
      "choices": [
        "Percorso aperto",
        "Percorso bloccato da un muro"
      ],
      "correct": 0,
      "hint": "Osserva il muro tra la partenza e le scale.",
      "explanation": "Con il percorso aperto arrivi alle scale in 6 mosse. Se blocchi tutta la colonna, diventa impossibile raggiungerle."
    },
    "sourceRevision": "af8ce2eb467d9f659bf9e4681ae8964a3073948ea7fd905a540dee6e29043b69"
  },
  {
    "id": "game-design-use",
    "title": "Anche un giro più lungo può portare all’uscita",
    "source": "## Cambia la strada verso le stesse scale {#learn}\nNel progetto di 9×7 caselle, parti da (1,3) e trovi le scale in (7,3). Il nemico di livello 1 si trova in (5,3). In linea retta bastano 6 mosse. Bloccando l’interno della colonna x=4, le scale e la partenza finiscono in zone separate. Se apri una casella sulla riga y=1, trovi un percorso di almeno 10 mosse. Camminandoci, noterai anche come cambia la visuale dopo ogni svolta e quando ti accorgi del nemico.\n\n## Scegli un punto in cui aprire il passaggio {#try}\n\nScegli il rettilineo, il muro chiuso e il muro con un’apertura in alto. Segui in ciascuna mappa il percorso dalla partenza alla scala. Il nemico rimane nello stesso punto. Se raggiungere la scala è l’obiettivo, lasciale un accesso anche se richiede un giro più lungo.\n\n[Apri un percorso più lungo](lesson:game-design-use)\n[Usare le scale](article:exploration#stairs)",
    "search": [
      "percorso",
      "scale",
      "condizione di vittoria",
      "corridoio",
      "visuale",
      "level design"
    ],
    "practice": {
      "cases": [
        "Tragitto in linea retta",
        "Muro centrale chiuso",
        "Varco nella riga superiore"
      ],
      "fields": [
        "Scale raggiungibili",
        "Minimo di mosse",
        "Mappa del progetto (■ muro, · pavimento raggiungibile, × pavimento irraggiungibile, S partenza, G scala, E nemico)"
      ],
      "question": "Aprendo una casella nella riga superiore, in quante mosse puoi arrivare alle scale come minimo?",
      "choices": [
        "6 mosse",
        "10 mosse",
        "Nessun percorso"
      ],
      "correct": 1,
      "hint": "Rispetto alla linea retta, conta quante mosse ti servono per salire al varco e ridiscendere.",
      "explanation": "Alle 6 mosse orizzontali, aggiungi le 4 per salire al varco e ridiscendere. In tutto sono 10 mosse."
    },
    "sourceRevision": "75213292adcfbb748e69e52661c9ada44878ce5403f37497736861a5cbdd6b15"
  },
  {
    "id": "game-design-analysis",
    "title": "Isola una regola alla volta quando provi il mondo",
    "source": "## Decidi che cosa verificare {#learn}\nPer un obiettivo alle scale, verifica la strada dalla partenza. Per un obiettivo con un boss, controlla dove l’hai posizionato. Se l’obiettivo è sconfiggere tutti i nemici, devi eliminarli tutti. Per la sopravvivenza, devi resistere per il tempo impostato. Se cambi sia la lunghezza della strada sia la forza del nemico, diventa difficile capire quale modifica abbia cambiato la difficoltà. Prima di una prova, decidi per esempio di cambiare soltanto la strada.\n\n## Controlla cosa succede al nemico quando torni a modificare {#try}\n\nIl confronto parte da un progetto con un nemico e usa uno stato preparato che rappresenta la fine dello scontro, con il nemico già scomparso. Confronta quanti nemici restano dopo il ritorno dalla Prova in tempo reale alla modalità Dio e dopo aver annullato il cambiamento dalla cronologia. Apri l’esercizio di creazione per provare i comandi. In un progetto normale, tornare a modificare dopo la Partita completa ripristina il progetto precedente alla prova.\n\n[Confronta lo stato del progetto dopo la scomparsa del nemico](lesson:game-design-analysis)\n[Comandi per le prove dei progetti](article:workshop#playtest)\n[Prova i comandi nell’esercizio di creazione](lesson:workshop)",
    "search": [
      "partita completa",
      "prova in tempo reale",
      "ripristino del progetto",
      "game design",
      "obiettivo",
      "annulla"
    ],
    "practice": {
      "cases": [
        "Prima della prova",
        "Torna alla modalità Dio con lo stato dopo lo scontro",
        "Ripristino dalla cronologia"
      ],
      "fields": [
        "Nemici rimasti nel progetto"
      ],
      "question": "Dopo aver eliminato il nemico in Prova in tempo reale ed essere tornato alla modalità Dio, quanti nemici ci sono nel progetto?",
      "choices": [
        "0 nemici",
        "1 nemico",
        "2 nemici"
      ],
      "correct": 0,
      "hint": "Per ritrovare la disposizione iniziale, puoi tornare indietro nella cronologia o provare con Partita completa.",
      "explanation": "La Prova in tempo reale conserva le modifiche anche al ritorno alla modalità Dio. Rimangono 0 nemici. Annullando la modifica dalla cronologia, torna il nemico iniziale."
    },
    "sourceRevision": "1a06c5f32fd6950b89ab19aa0735e218aeea7f8c8d358a1a85fbc1b49133a745"
  }
];
