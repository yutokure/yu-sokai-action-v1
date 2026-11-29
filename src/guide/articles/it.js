export const italianGuideArticles = Object.freeze({
  "basic-controls": {
    title: "Comandi di base",
    source: `Impara a muoverti, attaccare e aprire la mappa. [Prova i comandi di base](lesson:basic)

## Movimento e attacco {#move}
| Comandi | Movimento | Scatto | Mira | Attacco | Cambio arma |
| --- | --- | --- | --- | --- | --- |
| Tastiera e mouse | \`WASD\` o frecce | Tieni premuto \`Shift\` | Mouse | Tieni premuto \`Space\`, \`J\` o il tasto sinistro del mouse | \`F\`, \`1\`/\`2\`, \`Q\`/\`E\` |
| Gamepad | Levetta sinistra | Premi la levetta sinistra | Levetta destra | Pulsante di attacco indicato a schermo | Pulsante per cambiare arma indicato a schermo |
| Touch | Levetta in basso a sinistra | Tieni premuto «DASH» | Automatica | Tieni premuto «Attacco» | Pulsante dell’arma, «Spada» o «Pistola» |

Nella scheda «Comandi» delle impostazioni, imposta il puntatore su «Spostamento verso un punto». Seleziona il terreno per indicare dove andare, oppure un nemico per inseguirlo. Per le opzioni di attacco automatico, vedi [Armi e crescita del personaggio](article:combat#combat).

![](image:adventure-overview)

## Pausa e mappa {#map}
Per mettere in pausa, premi \`P\` o \`Esc\` su PC, tocca «Ⅱ» sullo schermo o usa il pulsante del menu sul gamepad. Per aprire direttamente la mappa completa, usa \`M\` su PC, «MAP» sullo schermo o il pulsante di visualizzazione sul gamepad. Puoi anche fare clic o toccare la minimappa.
[Esplorazione e mappe](article:exploration#map)

## Come usare questa guida {#guide-navigation}
Con il gamepad, scegli un articolo premendo su o giù sulla croce direzionale. Scorri il testo con la levetta destra. Se l’articolo contiene pulsanti, premi destra o conferma per raggiungerli. Usa su e giù per sceglierne uno, quindi conferma. Premi sinistra o indietro per tornare all’indice. Dall’indice, premi di nuovo indietro per chiudere la guida.
Su PC puoi scegliere articoli e pulsanti con il mouse e scorrere con la rotella. Su uno schermo stretto, passa da «Indice» a «Leggi l’articolo» e scorri con il dito.`
  },
  introduction: {
    title: "La prima volta che giochi",
    source: `Yuソーカイアクション è un gioco d’azione con visuale dall’alto. Esplora i dungeon, affronta i nemici con una spada o un’arma da fuoco e fai crescere il tuo personaggio. Puoi anche creare un mondo con il tuo terreno e i tuoi nemici.

## La prima avventura {#first-adventure}
- Per provare i comandi, apri «Come giocare» dalla schermata iniziale, quindi «Tutorial pratico» e «Esercizio sui comandi di base».
- Per iniziare un’avventura, vai su «Gioca» e «Sfida», poi scegli «Bosco dei principianti» in «Mondo della natura (mondo A)».
- Per esplorare il terreno senza combattere, vai su «Gioca», apri «Gioco libero» e attiva la modalità esplorazione prima di entrare.

Per imparare a muoverti e combattere, leggi [Comandi di base](article:basic-controls#move) e [Armi e crescita del personaggio](article:combat#combat). Consulta gli altri articoli quando ne hai bisogno.

## Scegli una modalità {#modes}
| Cosa vuoi fare | Menu |
| --- | --- |
| Affrontare un dungeon con difficoltà prestabilita | [Sfida](article:challenge#select) |
| Scegliere mondo, dungeon e tipo di generazione | [Gioco libero](article:free-play#depart) |
| Viaggiare tra mondi diversi avanzando di piano | [Mugen Jigen](article:mugen-jigen#visits) |
| Scegliere un mondo in base al terreno o al paesaggio | [MME](article:generated-worlds#select) |
| Combinare una dimensione e diversi blocchi | [BlockDim](article:block-dim#dimensions) |
| Posizionare terreno e nemici e giocare nel tuo mondo | [I miei mondi](article:workshop#edit) |

Se in «Gioca» compaiono altri dungeon speciali, puoi accedervi da lì. Ognuno conserva i propri progressi.`
  },
  exploration: {
    title: "Esplorazione e mappe",
    source: `Apri la minimappa o la mappa completa se perdi l’orientamento o vuoi trovare i nemici e le scale.

## Leggere la mappa {#map}
La minimappa in alto a destra mostra la tua posizione e il terreno. Per vedere un’area più ampia, apri «Mappa» nel menu di pausa e scegli «Apri mappa completa». Seleziona un punto e usa «Dettagli» per esaminarlo.
Nelle impostazioni puoi mostrare o nascondere i percorsi verso nemici e scale. Le condizioni per usare le scale rimangono le stesse.

## Usare le scale {#stairs}
Sconfiggi i nemici o completa l’obiettivo del piano per proseguire. Raggiungi le scale per passare al piano successivo. All’ultimo piano, soddisfare le condizioni conclude il dungeon. Controlla l’obiettivo indicato e lo stato delle scale.
In Gioco libero e BlockDim, la modalità esplorazione ti fa entrare senza nemici. Disattivala prima di entrare se vuoi combattere e ottenere EXP.
[Torna ai comandi di base](article:basic-controls#map)`
  },
  combat: {
    title: "Armi e crescita del personaggio",
    source: `Scegli l’arma in base alla distanza dal nemico per colpirlo più facilmente.

## Usare la spada o l’arma da fuoco {#combat}
| Arma | Come funziona | Quando usarla |
| --- | --- | --- |
| Spada | Colpisce davanti a te a distanza ravvicinata. Può colpire più nemici insieme. | Quando i nemici sono vicini o raggruppati. |
| Arma da fuoco | Colpisce un singolo nemico nella direzione di mira. La potenza cala con la distanza. | Per colpire per primo un nemico in fondo a un corridoio. |

Gli attacchi si fermano ai muri. Quando un boss segnala un attacco, esci dall’area indicata prima di contrattaccare.
«Attacco automatico» attacca i nemici a portata dell’arma attuale. «Combattimento automatico» si avvicina ai nemici e va verso le scale dopo il combattimento. Puoi attivare entrambe le funzioni nella scheda «Gioco» delle impostazioni.

## Sfere EXP e sfere curative {#growth}
I nemici sconfitti rilasciano sfere EXP blu che, dopo un po’, convergono sul personaggio. Accumula EXP per salire di livello e diventare più forte. Le sfere curative verdi ripristinano HP quando ti avvicini e le raccogli. Se ti restano pochi HP, fai attenzione ai nemici vicini mentre vai a raccoglierle.

Nel menu di pausa, «Personaggio» mostra livello, HP, EXP, equipaggiamento e totale delle uccisioni. La sezione di dettaglio indica la potenza di combattimento in base al livello attuale. Al livello 1001 il personaggio si risveglia e cambia aspetto. I progressi fatti negli esercizi e nelle prove dei tuoi progetti rimangono in quelle sessioni.

## Quando termina il combattimento {#battle-end}
Quando sconfiggi l’ultimo nemico di un combattimento, senti il suono di fine battaglia. Con la musica standard, dopo il suono riparte il brano del livello. Se usi il lettore musicale, si applicano le tue impostazioni di riproduzione.`
  },
  challenge: {
    title: "I dungeon della modalità Sfida",
    source: `Dalla schermata iniziale, apri «Gioca» e «Sfida», poi scegli un mondo e un dungeon. Puoi scegliere tra 11 mondi e 101 dungeon.

## Scegliere un dungeon {#select}
Tutti i dungeon sono disponibili fin dall’inizio. Per la prima sfida puoi scegliere «Bosco dei principianti» in «Mondo della natura (mondo A)». I nomi tra parentesi, come «mondo A», sono gli identificativi usati in Yu Roguelike.
Prima di entrare, apri i dettagli per vedere il livello consigliato e il numero di piani. Il dungeon determina la forza dei nemici. Il personaggio entra con il livello e l’equipaggiamento ottenuti nel gioco principale. Anche l’EXP e i livelli guadagnati in Sfida valgono nel gioco principale.

## Tipi normali e misti {#layouts}
Nei dungeon normali il tipo del dungeon determina il terreno. Nei dungeon misti il gioco estrae un tipo di generazione o un mondo a ogni piano. Se è un mondo con più piani, il gioco ne sceglie uno da usare. Anche il tema del mondo della Sfida cambia l’aspetto del piano.

## Riprendere una sfida {#resume}
Dalla scelta del mondo, usa il comando di ripresa per tornare al piano salvato. I risultati e il salvataggio in corso di Sfida sono separati da Gioco libero e dalle altre modalità. Se il salvataggio proviene dalla versione con progressi separati del personaggio, conservi i risultati, ma devi ricominciare il dungeon.
Per il suono di fine battaglia e la ripresa della musica standard, vedi [Quando termina il combattimento](article:combat#battle-end).`
  },
  "free-play": {
    title: "Entrare in Gioco libero",
    source: `Dalla schermata iniziale, apri «Gioca» e «Gioco libero» per scegliere il tipo di generazione e il dungeon.

## Iniziare una partita {#depart}
Imposta mondo, dungeon e generazione. Controlla la scelta e avvia una nuova partita dal primo piano. I mondi da A a J hanno dieci dungeon ciascuno. Il mondo X ne ha uno. Per esplorare senza nemici, attiva la modalità esplorazione prima di entrare.

## Generazione avanzata {#generation}
Nella schermata di generazione avanzata puoi scegliere quali tipi partecipano all’estrazione e con quale peso. Qui trovi anche le dimensioni del terreno e il seed. Salva nei preferiti le combinazioni che vuoi richiamare.
Per riprodurre un terreno, annota il tipo di generazione, il seed, le dimensioni, le altre impostazioni e l’elenco delle mod attive.

## Riprendere una partita {#resume}
Se compare «Continua», verifica destinazione e piano prima di scegliere. Se una nuova partita modifica il salvataggio in corso, la schermata di conferma indica cosa cambierà. Per conservare la partita, annulla e usa «Continua».`
  },
  "mugen-jigen": {
    title: "Viaggiare tra i mondi in Mugen Jigen",
    source: `Dalla schermata iniziale, apri «Gioca» e «Mugen Jigen». A ogni nuovo piano il gioco estrae il mondo che visiterai.

## Visitare i mondi {#visits}
All’inizio dell’avventura, il gioco estrae la prima destinazione. Il terreno e le condizioni per usare le scale dipendono dal luogo scelto. Alcuni piani prevedono scontri, altri solo esplorazione. Leggi le indicazioni all’ingresso.
Se viene estratto un mondo su più piani, un suo piano diventa il prossimo piano di Mugen Jigen.

## Riprendere un’avventura {#resume}
Riprendi le avventure salvate dalla schermata di Mugen Jigen. Con le stesse mod attive riprenderai la visita in corso. Se la configurazione è cambiata, conservi il piano raggiunto e i progressi del personaggio e visiti un nuovo luogo a quel piano.
Per esempio, se cambi una mod durante il piano 120, riparti da un nuovo piano 120. [Mod e salvataggi](article:mods#saves) spiega come vengono gestiti i diversi salvataggi.`
  },
  "generated-worlds": {
    title: "Scegliere un mondo in MME",
    source: `Dalla schermata iniziale, apri «Gioca» e «MME» per scegliere un terreno o un paesaggio. Combattimenti, mappe e obiettivi cambiano da mondo a mondo.

## Scegliere un mondo {#select}
- Con la scelta casuale, imposta metodo di estrazione, tema o geografia e avvia la partita.
- Con la scelta diretta, cerca per nome o categoria e avvia la partita nel mondo indicato. Nei dettagli puoi vedere il carico previsto e le mod richieste.
- Puoi anche usare il mondo scelto come destinazione di Gioco libero.

Per evitare mondi particolarmente pesanti, disattiva l’opzione che include nell’estrazione i mondi sperimentali o ad alto carico.

## Riprodurre un terreno {#seed}
Il seed è il numero usato per scegliere il terreno. Per ritrovare lo stesso terreno nello stesso mondo, usa lo stesso seed, le stesse condizioni di generazione e le stesse mod. Dopo aver scelto il mondo, inserisci il seed nel campo apposito e avvia la partita.

## Riprendere MME {#resume}
In «Gestione salvataggi» scegli di riprendere una partita MME. Prima di ripartire, verifica che la configurazione attuale abbia il mondo e le mod richiesti. Se la partita non si apre, consulta [Mod e salvataggi](article:mods#saves).`
  },
  "block-dim": {
    title: "Avventure in BlockDim",
    source: `Dalla schermata iniziale, apri «Gioca» e «BlockDim». La dimensione e tre blocchi determinano il dungeon. [Prova i comandi di BlockDim](lesson:block-dim)

## Scegliere la combinazione {#dimensions}
| Campo | Cosa impostare |
| --- | --- |
| Dimensione | Una delle 26 dimensioni. Determina il livello di base e altri parametri di partenza. |
| 1st, 2nd, 3rd | Un blocco per campo. I blocchi combinano tipo di generazione, dimensioni, profondità e modificatori di livello. |
| NESTED | Valore separato da dimensione e blocchi. Controlla il risultato nei dettagli di composizione dopo una modifica. |

Scegli i quattro elementi nella scheda di configurazione. Nei dettagli puoi vedere livello consigliato, profondità, seed e opzioni di generazione mista. Puoi anche estrarre la combinazione.

## Iniziare e salvare combinazioni {#launch}
Puoi entrare con la combinazione selezionata o estrarne una vicina al livello attuale del personaggio.
La schermata di cronologia e salvataggi conserva le partenze e i preferiti. Salva una combinazione per ripristinarla nei campi di selezione. Se manca una mod necessaria, installala o scegli un’altra combinazione.`
  },
  workshop: {
    title: "Creare un progetto in I miei mondi",
    source: `Dalla schermata iniziale, apri «Altro» e «I miei mondi». In modalità Dio puoi posizionare terreno e nemici e provare subito il mondo. [Esercitati a costruire](lesson:workshop)

## Modificare con il Popit {#edit}
Apri il Popit con \`Tab\`, con il pulsante sullo schermo o con il pulsante dei dettagli indicato per il gamepad. Scegli lo strumento in base a quello che vuoi fare.

| Obiettivo | Voce del Popit |
| --- | --- |
| Creare muri o pavimento | Pennello per muri o pavimento nella cassetta degli attrezzi |
| Posizionare nemici e oggetti | Borsa dei tesori |
| Aggiungere frecce, altri ornamenti, adesivi o colori | Decorazioni |
| Spostare o modificare un oggetto posizionato | Cursore Popit |

La punta del cursore Popit è un doppio cerchio. Con il mouse o il touch, trascina l’oggetto. Con il gamepad, porta il cursore sull’oggetto e conferma per afferrarlo. Spostalo e conferma di nuovo per posarlo. L’anteprima segue lo strumento o il materiale selezionato. Puoi mantenere la stessa selezione e posare più oggetti di seguito.
In modalità Dio i nemici non feriscono il personaggio. Avvia o ferma il tempo con il comando sullo schermo, \`T\` su PC o il tasto su della croce direzionale. Un contorno verde indica che l’oggetto in modifica è fermo. Per sbloccarlo, termina le modifiche su PC o touch, oppure chiudi completamente il Popit con il gamepad.

## Generare di nuovo il mondo {#regenerate}
Nella cassetta degli attrezzi del Popit, scegli «Genera un mondo» e leggi la conferma. La generazione sostituisce il terreno e rimuove gli oggetti posizionati. Se vuoi conservare il progetto, salvalo prima dal menu di pausa.
Alla conferma, il Popit si chiude. Quando la generazione termina, riprendi i comandi nella modalità Dio. Se annulli, puoi continuare a modificare il mondo attuale.

## Provare subito o giocare dall’inizio {#playtest}
| Modalità | Come iniziare | Cosa trovi al ritorno |
| --- | --- | --- |
| Prova in tempo reale | Usa il comando dedicato, \`G\` su PC o il tasto giù della croce direzionale. | Torna alla modalità Dio dal relativo comando o quando arrivi a 0 HP. Restano le modifiche avvenute durante la prova. |
| Partita completa | Scegli «Partita completa» in «Riepilogo» nel menu di pausa. | Dalla stessa schermata, scegli «Torna alle modifiche» per recuperare il progetto com’era prima della prova. |

Puoi impostare il livello del personaggio e dei nemici nel progetto. Il livello automatico dei nemici si basa sul livello del personaggio all’inizio della prova. La musica standard passa alla musica di battaglia durante un combattimento di prova. In modalità Dio, posare nemici lascia proseguire la musica di esplorazione.

## Salvare il progetto {#projects}
Salva il progetto dal menu di pausa. Usa «Salva con nome» per conservarne una versione separata. Puoi riaprire le versioni dal selettore dei progetti. Se usi un’immagine fissa, importala, delimita le zone percorribili con gli strumenti di passaggio e prova il percorso.
Per trasferire un progetto su un altro dispositivo o browser, aprilo nell’ambiente di origine. Metti in pausa il gioco, apri «Personaggio», poi «Informazioni ed esportazione del progetto», e scegli «Esporta progetto» per salvare un file .yuworld.json. A destinazione, apri «Altro» e poi «I miei mondi» dalla schermata iniziale. Scegli «Apri un file di progetto» e seleziona il file. Una volta aperto, scegli «Salva il progetto» dal menu di pausa per conservarlo nell’elenco. Se il gioco indica che servono delle mod, installa le versioni richieste.

Per usare il mondo come destinazione nell’avventura principale, scegli «Esporta come mod per l’avventura». Importa il file .yuactionmod in «Gestione mod» dalla schermata iniziale.`
  },
  mods: {
    title: "Gestire le mod",
    source: `Le mod aggiungono risorse come tipi di terreno, grafica e audio. Prima di cambiare configurazione, termina l’avventura e apri «Gestione mod» dalla schermata iniziale.

## Installare mod e dipendenze {#dependencies}
Per aggiungere una mod locale, usa il comando di verifica e importazione e scegli il file .yuactionmod. Se la mod richiede un altro pacchetto, installa e attiva prima quello. Dall’elenco puoi attivare o disattivare i pacchetti singolarmente.

| Operazione di gruppo | Effetto |
| --- | --- |
| Installa o aggiorna tutte le mod disponibili | Installa e attiva le versioni correnti della distribuzione. |
| Aggiorna le mod attive | Aggiorna le mod distribuite che hai attivato. |
| Disattiva tutte le mod aggiuntive (gioco base) | Disattiva i pacchetti aggiuntivi. I file restano sul dispositivo. |

All’avvio normale viene ripristinata l’ultima configurazione applicata. Per tornare al gioco base, scegli di disattivare le mod aggiuntive e leggi la conferma. In «Mod al prossimo avvio» puoi programmare un’operazione. Il gioco prova a eseguirla una volta. Se comporta l’eliminazione di un salvataggio, il gioco si avvia con la configurazione attuale.

## Quando una mod influisce sui salvataggi {#saves}
Se una partita normale salvata o un salvataggio di BlockDim usa una mod che stai cambiando, il gioco ti chiede se vuoi scartare il salvataggio. Annulla per mantenerlo e continuare con la configurazione attuale.
Se un salvataggio MME indipendente richiede la mod, non puoi cambiarla singolarmente. Se la partita non ti serve più, individua il salvataggio in «Gestione salvataggi» di MME e verifica quale stai eliminando. Se un’operazione di gruppo richiede di scartare un salvataggio, controlla quale prima di confermare. In Mugen Jigen il gioco può conservare il piano raggiunto e i progressi e generare una nuova visita. [Riprendere Mugen Jigen](article:mugen-jigen#resume)`
  },
  music: {
    title: "Usare il lettore musicale",
    source: `Durante un’avventura, metti in pausa, scegli «Musica» e apri il lettore musicale.

## Ascoltare i tuoi brani {#player}
Nella libreria aggiungi file audio o collega una cartella, se il dispositivo lo permette. Nel lettore attiva la musica personale e scegli un brano.
Puoi ascoltare i brani in ordine o in riproduzione casuale. Se imposti il passaggio a fine brano, cambiare piano non fa avanzare la riproduzione. Se abiliti entrambi gli eventi, si passa al brano successivo a fine brano o quando cambia il piano. Se scegli solo il cambio di piano, il brano si ripete sullo stesso piano. Per ripristinare la musica standard, spegni la musica personale dal menu «Musica» in pausa.

In «Libreria», seleziona un brano dall’elenco e usa «Sposta il brano in alto» o «Sposta il brano in basso» per cambiarne la posizione. Per togliere un solo brano, scegli «Rimuovi il brano selezionato». Per togliere i brani di una cartella dall’elenco, scegli «Apri l’elenco delle cartelle», seleziona la cartella e premi «Scollega la cartella selezionata». «Rimuovi tutti i collegamenti» scollega tutte le cartelle e svuota l’elenco, compresi i brani aggiunti singolarmente. Leggi l’avviso e conferma di nuovo, oppure torna indietro per annullare. I file audio originali restano sul dispositivo.

## Regolare il suono {#effects}
Nelle impostazioni audio del lettore trovi l’equalizzatore per bilanciare le frequenze, il de-esser per attenuare gli acuti più striduli e il livellatore con limitatore per controllare le differenze di volume e i picchi. Applica le modifiche quando torni al lettore.
Nell’app Android potresti dover selezionare di nuovo i file audio. Se il lettore non trova i brani, consulta [Risoluzione dei problemi](article:troubleshooting#problems).

## Analizzare la sonorità dei brani {#analyze}
Nel lettore musicale, apri «Suono» → «Correzione del volume e limiter» → «Apri le impostazioni avanzate» per misurare la sonorità dei brani prima di correggerla. «Analizza il brano selezionato» misura il brano selezionato. «Interrompi la riproduzione e analizza i brani rimanenti» misura i brani ancora senza risultato e «Interrompi la riproduzione e analizza tutti i brani» misura di nuovo anche quelli già analizzati. Entrambe le opzioni per più brani interrompono la riproduzione. Per fermare l’analisi, scegli «Annulla l’analisi».

Per cancellare i risultati salvati, scegli «Svuota la cache di analisi». Quando compare «Seleziona di nuovo per confermare», seleziona di nuovo la stessa voce. L’elenco dei brani, i file audio originali e le impostazioni del suono restano disponibili.

«Ripristina normalizzazione e livellatore» ripristina i valori predefiniti della normalizzazione e del livellatore. Scegli questa voce e selezionala di nuovo quando compare «Seleziona di nuovo per confermare». Per salvare le impostazioni, scegli «Applica e torna indietro».`
  },
  settings: {
    title: "Impostazioni e salvataggi",
    source: `Apri «Impostazioni» dalla schermata iniziale o dal menu di pausa.

## Trovare l’impostazione giusta {#options}
| Scheda | Impostazioni principali |
| --- | --- |
| Gioco | Attacco automatico, combattimento automatico e cosa succede al completamento di un’esplorazione normale. |
| Comandi | Puntatore, mira assistita, vibrazione e inversione verticale della levetta destra. |
| Schermo | Dimensione del testo e dell’interfaccia, vibrazioni dello schermo e percorsi verso nemici e scale. |
| Audio | Volume generale, musica, effetti sonori, suoni ambientali e audio in pausa. |
| Mod e visibilità | Qualità ambientale, particelle e riduzione di oscurità, lampeggi e bagliori. |
| Dati | Esportazione e importazione dei progressi. |

## Trasferire un salvataggio {#saves}
Sul dispositivo o nel browser di origine, apri «Impostazioni» dalla schermata iniziale, vai su «Dati» e scegli «Esporta salvataggi». Il file JSON contiene i progressi del personaggio, i salvataggi delle avventure di ogni modalità e le impostazioni. Sul dispositivo o nel browser di destinazione, scegli «Importa salvataggi» nella stessa schermata e seleziona il file. Una volta confermato, i dati del personaggio, i salvataggi delle avventure e le impostazioni già presenti verranno sostituiti. Esporta prima i progressi che vuoi tenere e verifica nella conferma che cosa verrà sostituito.

I progetti di «I miei mondi», la libreria musicale e i pacchetti delle mod restano fuori da questo file JSON. Trasferisci i progetti come file .yuworld.json e installa a destinazione le versioni delle mod che ti servono. Nella «Libreria», aggiungi di nuovo i file audio originali o ricollega la cartella, se il dispositivo o il browser lo permette.

## Mettere in pausa e riprendere {#continue}
Per interrompere un’avventura, torna alla schermata iniziale da «Sistema» nel menu di pausa. Usa «Continua» per riprendere la partita normale. Sfida e MME hanno menu di ripresa dedicati. Per aprire un salvataggio normale conservato dal browser, usa lo stesso browser e lo stesso indirizzo.`
  },
  troubleshooting: {
    title: "Risoluzione dei problemi",
    source: `Prima di cambiare impostazioni o salvataggi, controlla il messaggio sullo schermo e la destinazione selezionata.

## Problemi e controlli {#problems}
| Problema | Cosa controllare |
| --- | --- |
| Non trovo il salvataggio | Apri la stessa app o lo stesso indirizzo nel browser usato per salvare. Controlla anche i menu di ripresa di MME e Sfida. |
| Un mondo non è disponibile | Controlla le mod richieste nella scelta diretta del mondo. Attiva i pacchetti necessari in «Gestione mod». |
| Non riesco a rimuovere una mod | Controlla quale salvataggio la usa. Per riprendere quella partita, mantieni la configurazione. |
| La musica non si sente | Seleziona di nuovo file o cartella nella libreria e controlla l’opzione della musica personale. In alcuni casi puoi far partire la musica standard per il piano attuale. |
| Lo schermo è scuro o le luci sono intense | In «Impostazioni», alla voce relativa a mod e visibilità, riduci oscurità, lampeggi e bagliori. |
| Il gamepad non risponde | Controlla il collegamento e premi un pulsante sulla schermata di gioco. Se il gioco è in pausa, scegli di riprendere. |

Se il caricamento o la ripresa non riescono, annota il motivo indicato, la destinazione e le mod in uso. Controlla cosa verrà modificato o rimosso prima di importare dati o eliminare un salvataggio.
[Impostazioni e salvataggi](article:settings#saves)`
  },
  glossary: {
    title: "Glossario",
    source: `Definizioni dei termini che trovi nel gioco e in questa guida.

## Avventura {#play-terms}
| Termine | Significato |
| --- | --- |
| HP | Salute del personaggio o di un nemico. A 0 HP il personaggio non può proseguire il combattimento della partita. |
| EXP | Punti esperienza che fanno salire di livello. |
| Liv. | Livello. Indica la crescita del personaggio o la forza dei nemici. |
| Seed | Numero usato per generare un mondo. |
| Continua | Comando per riprendere un’avventura salvata. |
| Modalità esplorazione | Impostazione di partenza per esplorare senza nemici. |
| Mod | Pacchetto che aggiunge terreno, risorse o altri contenuti. |
| Configurazione originale | Configurazione con le mod aggiuntive disattivate. |

## Creazione {#create-terms}
| Termine | Significato |
| --- | --- |
| Modalità Dio | Stato di modifica in I miei mondi. Il personaggio non subisce attacchi ostili. |
| Popit | Menu per scegliere strumenti e materiali. |
| Cursore Popit | Cursore per selezionare, afferrare e posare gli oggetti. |
| Prova in tempo reale | Sessione di gioco nel mondo in corso di modifica. |
| Partita completa | Prova che conserva il progetto iniziale e lo ripristina quando torni alle modifiche. |

[Giocare nel mondo che hai creato](article:workshop#playtest)`
  }
});
