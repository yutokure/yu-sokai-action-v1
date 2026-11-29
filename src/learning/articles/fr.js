export default [
  {
    "id": "combat-intro",
    "title": "À portée d’épée ou de tir ?",
    "source": "## Toucher l’ennemi une fois {#learn}\n\nTournez-vous vers l’ennemi et donnez un coup d’épée. Si vous frappez dans le vide, rapprochez-vous un peu et réessayez. Il suffit de toucher l’ennemi une fois pour atteindre l’objectif de l’exercice.\n\nL’épée atteint les ennemis tout près, devant vous. En passant à l’arme à feu, vous pouvez aussi toucher un ennemi à l’autre bout du couloir. Faites un pas en arrière depuis l’endroit où vous avez frappé. Arrivez-vous encore à l’atteindre ?\n\n## Changer d’arme pendant l’exercice {#try}\n\n[Lancer l’exercice des commandes de base](lesson:basic). Les objectifs se suivent dans cet ordre : marcher, sprinter, toucher à l’épée, changer d’arme, toucher avec un tir. Pour les deux attaques, « Réussi ! » apparaît quand l’ennemi perd des HP. Si vous cherchez une touche, consultez l’aide pendant l’exercice ou les [commandes de base](article:basic-controls#move).\n\nL’EXP gagnée en exercice s’arrête là. Pour réessayer les mêmes objectifs, choisissez « Recommencer cet exercice » dans le menu de pause.",
    "search": [
      "attaque",
      "épée",
      "arme à feu",
      "revolver",
      "changer d’arme",
      "coup dans le vide",
      "commandes de base"
    ],
    "sourceRevision": "65f85c03e02ecc6a683ae7ba366cd7fe8f5a9d5e14d48da9e968a396abe829a4"
  },
  {
    "id": "combat-use",
    "title": "Contourner un mur pour dégager le tir",
    "source": "## Dégager la ligne de tir {#learn}\n\nL’ennemi est tout proche et pourtant vos tirs ne lui font perdre aucun HP. Tracez mentalement une ligne droite entre vous et lui : c’est votre ligne de tir. Si elle traverse un mur, décalez-vous d’abord pour la dégager.\n\nQuand plusieurs ennemis vous attendent dans un couloir étroit, regardez ce qui se trouve après le passage. Dans un espace dégagé, un seul coup d’épée peut atteindre plusieurs ennemis proches regroupés devant vous. Avec l’arme à feu, vous touchez un ennemi à la fois en le visant.\n\n## Tirer depuis le côté du mur {#try}\n\n[Essayer la ligne de tir](lesson:combat-use). Visez l’ennemi derrière le mur et tirez une première fois. Longez ensuite le mur jusqu’à trouver un passage qui mène à lui. Tournez-vous vers l’ennemi et tirez de nouveau. Cherchez un endroit d’où vous pouvez lui faire perdre des HP sans trop vous rapprocher.\n\nSi le passage est dégagé et que le tir manque encore sa cible, vérifiez dans quel sens regarde votre personnage. Tournez-le vers l’ennemi et tirez à l’arrêt pour voir plus facilement le résultat.",
    "search": [
      "ligne de tir",
      "mur",
      "visée",
      "placement",
      "couloir",
      "plusieurs ennemis"
    ],
    "sourceRevision": "01ec3fb5f245fd67f3f70fba3f1a3b880c1e34d842831351bdad89a70eda4cfe"
  },
  {
    "id": "combat-analysis",
    "title": "Estimer les dégâts avant de tirer",
    "source": "## Que change la distance à elle seule ? {#try}\n\n[Comparer un tir de près et un tir de loin](lesson:combat-analysis). Votre personnage et l’ennemi sont tous deux de niveau 1. Dans un couloir sans mur entre vous, tirez une fois à 2 cases, puis une fois à 8 cases. Estimez à l’avance combien de HP chaque tir retirera. Pour chaque essai, partez d’un ennemi en pleine santé.\n\nDans ces conditions, le premier tir retire de 5 à 8 HP et le second de 1 à 2 HP. Depuis la même case, vous pouvez obtenir un autre résultat en retirant. Un seul tir à chaque distance ne suffit pas à repérer le maximum.\n\n## Garder la partie entière à la fin {#learn}\n\nPour un tir sur un ennemi du même niveau, retirez la moitié de la défense de l’ennemi de votre attaque. Multipliez ensuite le résultat par le coefficient de distance et par le coefficient aléatoire. Au niveau 1, votre attaque vaut 10 et sa défense 5. La soustraction donne 7,5. Avec l’arme à feu, le coefficient de distance vaut 0,9 à 2 cases et 0,3 à 8 cases. Le coefficient aléatoire va de 0,8 à 1,2. Gardez la partie entière après avoir tout multiplié.\n\nÀ 10 cases du même ennemi, le coefficient de distance vaut 0,1. Même avec le coefficient aléatoire maximal de 1,2, le produit 7,5 × 0,1 × 1,2 vaut 0,9. La ligne de tir est dégagée et l’ennemi est à portée, mais il ne perd aucun HP.\n\nUn autre ennemi peut avoir une défense ou un écart de niveau différents. Gardez la même arme et le même adversaire quand vous cherchez à isoler l’effet de la distance.\n\nEn combat, COMBO compte les coups qui s’enchaînent et TOTAL DAMAGE additionne les dégâts infligés. Un coup à zéro dégât du même camp augmente le compteur sans changer le total. Un coup à zéro dégât du camp adverse laisse le combo en cours intact. Si l’autre camp inflige des dégâts, son propre compteur repart à un. Quand le délai expire, le jeu remet le compteur et le total à zéro, puis l’affichage disparaît.",
    "search": [
      "dégâts",
      "baisse avec la distance",
      "coefficient",
      "attaque",
      "défense",
      "aléatoire",
      "partie entière",
      "COMBO",
      "TOTAL DAMAGE",
      "dégâts cumulés",
      "dégâts totaux",
      "zéro dégât"
    ],
    "sourceRevision": "b409dc91a49ddf51d4539bb853c5a388d544da6cc397eee790fd4601fe6c2c98"
  },
  {
    "id": "power-intro",
    "title": "Lire un milliard d’un coup d’œil",
    "source": "Les zéros s’allongent ? Changez le format du nombre. [Changer le format au niveau 71](lesson:power-intro) permet de regarder la même valeur sous plusieurs formes.\n\n## Lire par groupes plutôt que compter les zéros {#learn}\n1,000,000,000 J, 10億 J et 1.00×10⁹ J représentent la puissance de combat au niveau 71. Avec les virgules, lisez les chiffres par groupes de 3 en partant de la droite. Dans le format japonais, 1億 vaut cent millions et dix fois cette valeur s’écrit 10億.\n\n1.00×10⁹ se lit « un fois dix puissance neuf ». Le petit 9 est l’exposant. Ici, partez de 1 et multipliez-le 9 fois par 10. Un 1 suivi de 9 zéros tient ainsi en quelques signes.\n\n## Retrouver la puissance en cours d’aventure {#try}\nMettez l’aventure en pause et choisissez « Personnage » pour afficher la puissance de combat issue de son niveau. Au niveau 1, elle vaut 100 J. Le J accompagne cette valeur dans le jeu. Les dégâts sont calculés séparément, notamment à partir de l’attaque, de la défense et de l’arme.\n\nDans l’exercice, le format change. Le niveau et la puissance restent en place. Repérez « 10億 » dans le format japonais, puis revenez à la notation scientifique pour retrouver le 9 en exposant.",
    "search": [
      "puissance de combat",
      "chiffres",
      "virgules",
      "milliard",
      "numération décimale",
      "exposant",
      "J"
    ],
    "sourceRevision": "cc54dc8eb72cdac295c523263abfdd4c3b5a14172c6385330b844882e10f1666"
  },
  {
    "id": "power-use",
    "title": "À quel moment passe-t-on en notation scientifique ?",
    "source": "Au niveau 70, le format scientifique affiche encore 794,328,235 J. Au niveau 71, un petit 9 apparaît en exposant.\n\n## Le seuil d’affichage {#learn}\nDans ce jeu, le format scientifique affiche une valeur comme 1.00×10⁹ J dès que la puissance de combat atteint un milliard. Le 1.00 de gauche s’appelle le coefficient. On le multiplie par 10⁹. Par exemple, 2.5×10⁹ vaut 2,5 milliards.\n\nLes formats K/M/B/T et japonais raccourcissent eux aussi les grands nombres. B vaut un milliard et T mille milliards. 1 B représente donc la même quantité que 10億. Les sigles issus de l’anglais changent par multiples de mille. En japonais, des unités telles que 万, 億 et 兆 apparaissent par multiples de dix mille.\n\nAvec le format « Style jeu mobile », 10¹² s’affiche « 1T J » et 10¹⁵, mille fois plus grand, s’affiche « 1aa J ». Après T, le suffixe passe à aa, puis ab et ainsi de suite à chaque multiplication par mille. Le J final accompagne la puissance de combat affichée par le jeu.\n\n## Choisir le format qui aide à lire {#try}\n[Comparer les niveaux 70 et 71](lesson:power-use) en gardant le format scientifique. Vous pouvez l’utiliser quand le nombre de chiffres devient difficile à lire. Si vous vous repérez vite avec 億 ou 兆, essayez le format japonais. Pour communiquer une valeur, pensez au format que votre interlocuteur connaît.\n\nDans le format logarithmique du jeu, la même valeur au niveau 71 s’affiche « e9 J ». Ici, la lettre e signale ce format. Le logarithme en base 10 vaut 9, ce qui donne une puissance de 10⁹ J.",
    "search": [
      "puissance de combat",
      "notation scientifique",
      "coefficient",
      "exposant",
      "logarithme",
      "K/M/B/T",
      "milliard",
      "seuil",
      "Style jeu mobile",
      "notation pour jeu mobile",
      "1aa"
    ],
    "sourceRevision": "134e0aa9d0021098e868f84e31aebdc9e43d4c78c8a7653adc6f0df0c7a49d74"
  },
  {
    "id": "power-analysis",
    "title": "Peut-on retrouver le nombre à partir de sa forme abrégée ?",
    "source": "1.231×10¹⁵ et 1.234×10¹⁵ donnent tous deux 1.23×10¹⁵ dans le format scientifique du jeu. Ces deux exemples permettent d’examiner l’effet de l’arrondi.\n\n## Ce que révèle le coefficient arrondi {#learn}\nEn notation scientifique, un nombre positif s’écrit comme le produit d’un coefficient compris entre 1 inclus et 10 exclu par une puissance entière de 10. Le jeu affiche le coefficient avec 2 décimales. Dans le modèle idéal d’un arrondi décimal à l’exposant 15, un coefficient compris entre 1,225 inclus et 1,235 exclu s’affiche 1.23. Cette indication donne un intervalle pour la valeur d’origine. Le calcul du jeu utilise des nombres binaires à virgule flottante, dont l’erreur importe exactement aux bornes.\n\nComparez un entier positif aux puissances de 10 pour compter ses chiffres. Entre 10ⁿ inclus et 10ⁿ⁺¹ exclu, il y a n+1 positions, de celle de 10ⁿ jusqu’aux unités. Par exemple, 10⁹ s’écrit avec 10 chiffres : un 1 et 9 zéros.\n\n## La limite entre 512 et 513 chiffres {#try}\n[Vérifier la limite du format développé](lesson:power-analysis) avec les niveaux 5100 et 5101. Au niveau 5100, la puissance est comprise entre 10⁵¹¹ inclus et 10⁵¹² exclu et sa partie entière a 512 chiffres. Au niveau 5101, elle atteint 10⁵¹² et passe à 513 chiffres. Prévoyez le nombre de chiffres à partir de l’exposant, puis changez de format.\n\nEn format standard avec séparateurs, le jeu abrège les valeurs de plus de 512 chiffres. Au niveau 5101, il affiche « 1×9[512] ». Le 512 entre crochets vaut le nombre de chiffres décimaux moins 1. Les virgules comptent dans la longueur du texte. Le jeu abrège aussi la valeur dans le menu Personnage si l’écran manque de place, même avec 512 chiffres ou moins.\n\nPour une valeur aussi grande, le jeu représente une approximation à partir des quelque 15 premiers chiffres. Voir le nombre en entier ne rend pas chaque chiffre exact. L’exposant aide à comparer les ordres de grandeur. Pour étudier de petites différences, partez de la valeur avant arrondi.",
    "search": [
      "puissance de combat",
      "arrondi",
      "erreur",
      "chiffres significatifs",
      "coefficient",
      "virgule flottante",
      "512 chiffres",
      "513 chiffres",
      "format abrégé"
    ],
    "sourceRevision": "6e2c1f49d13bd07451c1954867d925e692d0391234f536b91c8910c9a5e6bff3"
  },
  {
    "id": "eq-intro",
    "title": "Deux sons. Lequel va s’effacer un peu ?",
    "source": "## Comparer deux sons très courts {#try}\n\nPour écouter, baissez le volume de votre appareil avant de lancer le son. Arrêtez-le s’il vous gêne. Vous pouvez aussi comparer les valeurs à l’écran, sans produire de son.\n\nUne note plus grave et une plus aiguë jouent ensemble. Comparez le son de départ avec la version où la note aiguë est atténuée. Les deux notes sont toujours là. Si vous avez du mal à les distinguer, suivez les deux valeurs à l’écran, une à la fois.\n\n[Comparer les deux sons](lesson:eq-intro)\n\n## Un réglage pour chaque zone du son {#learn}\n\nLe nombre de vibrations par seconde s’appelle la fréquence et se mesure en hertz (Hz). Ici, les deux notes sont à 700 Hz et 1 000 Hz. Si vous réduisez le niveau autour de 1 000 Hz, la note grave peut ressortir davantage, alors que la source est toujours la même.\n\nL’égaliseur (EQ) permet de régler l’intensité du son selon la fréquence. Vous le trouverez dans l’onglet « Son » du lecteur. Si une voix paraît étouffée dans un morceau, vous pouvez baisser un peu la bande qui vous gêne et réécouter avant de monter le volume général.\n\n[Onglet « Son » du lecteur](article:music#effects)",
    "search": [
      "égaliseur",
      "fréquence",
      "hertz",
      "qualité sonore",
      "grave",
      "aigu",
      "écoute",
      "EQ",
      "Hz"
    ],
    "sourceRevision": "6302e54946ed718c40530038d7776515c8e529550b417183c34f43b067db7d25"
  },
  {
    "id": "eq-use",
    "title": "Atténuer une fréquence sans trop toucher à sa voisine",
    "source": "## Choisir la largeur de l’égalisation {#learn}\n\nVous voulez réduire ce qui se passe autour de 1 000 Hz tout en gardant le plus de 700 Hz possible. Il faut choisir à la fois l’ampleur de la réduction et l’étendue de son effet.\n\nUn filtre en cloche amplifie ou atténue une zone autour de sa fréquence centrale. Dans cet exercice, cette fréquence est fixée à 1 000 Hz et son gain à −6 décibels (dB). Un Q plus élevé resserre la bande affectée et réduit l’effet sur les fréquences voisines. Un Q plus faible est pratique pour modifier une zone plus étendue.\n\n## Suivre le niveau à 700 Hz {#try}\n\nPour écouter, baissez d’abord le volume de votre appareil. Les valeurs suffisent pour comparer. Sur le même son court, essayez une bande large et une bande étroite. Vérifiez que la composante à 1 000 Hz diminue dans les deux cas. Regardez ensuite dans quel réglage il reste le plus de 700 Hz.\n\nDans cet essai, la bande étroite préserve davantage le 700 Hz. Le réglage que vous préférez à l’oreille dépend aussi du morceau et de vos goûts. Le niveau mesuré à 700 Hz répond à une question précise.\n\n[Comparer les largeurs d’égalisation](lesson:eq-use)",
    "search": [
      "bande de fréquences",
      "filtre en cloche",
      "fréquence centrale",
      "gain",
      "largeur de bande",
      "égaliseur",
      "Q",
      "EQ"
    ],
    "sourceRevision": "c4676dc6d88df92d6e0891d47ce34df3406dc7d907526334ea1fc29c8dc9be6d"
  },
  {
    "id": "eq-analysis",
    "title": "Mesurer l’effet de l’égaliseur sur la forme d’onde",
    "source": "## Isoler l’amplitude d’une fréquence {#learn}\n\nUn réglage de −6 dB à 1 000 Hz ramène l’amplitude de cette composante à environ 0,50 fois sa valeur initiale. Le maximum de la forme d’onde peut évoluer autrement, car la composante à 700 Hz s’y ajoute.\n\nPrenez le son de synthèse d’une seconde. Sur la même fenêtre de mesure, isolez les deux composantes à 700 Hz et 1 000 Hz. Quand la fenêtre contient un nombre entier de périodes, notez x[n] les N échantillons et θₙ = 2πfn/Fₛ la phase du sinus. f est la fréquence étudiée et Fₛ la fréquence d’échantillonnage. Calculez C en sommant les produits x[n] cos θₙ, puis S avec x[n] sin θₙ. L’amplitude A(f) vaut (2/N) × √(C² + S²).\n\nSi B est l’amplitude avec égalisation et A l’amplitude sans égalisation, la variation vaut 20 × log₁₀(B/A) dB. Avec A égal à 0, le rapport est indéfini. Avec B égal à 0, la valeur en dB n’est pas finie. Mesurer 0,50 seconde de la partie stable à 48 kHz donne 24 000 échantillons. La fréquence de 700 Hz y accomplit 350 périodes, celle de 1 000 Hz en accomplit 500. Quand les périodes ne tombent pas juste dans la fenêtre, les composantes proches se mélangent et cette mesure perd en précision.\n\n## Vérifier les prévisions {#try}\n\nLa mesure peut se faire sans aucun son. Pour écouter aussi, réglez d’abord votre appareil à faible volume. Gardez la fréquence centrale à 1 000 Hz et le gain à −6 dB. Faites varier seulement Q. À 1 000 Hz, le rapport attendu reste proche de 0,50. À 700 Hz, il se rapproche de 1 quand la bande devient plus étroite.\n\nVérifiez les deux rapports à l’écran. Les dB affichent ici un rapport d’amplitudes numériques à la même fréquence. Pour évaluer la pression acoustique à l’oreille ou le volume perçu du morceau, il faut d’autres conditions de mesure.\n\n[Mesurer les amplitudes par fréquence](lesson:eq-analysis)",
    "search": [
      "rapport d’amplitudes",
      "réponse en fréquence",
      "fenêtre de mesure",
      "fréquence d’échantillonnage",
      "décibel",
      "logarithme décimal",
      "spectre",
      "dB",
      "EQ"
    ],
    "sourceRevision": "f587379ff5f7bab677d53c69f724464735d3f3b23b0f611cddfa519eb4c6e8ee"
  },
  {
    "id": "maze-intro",
    "title": "Retrouver le même labyrinthe",
    "source": "Vous vous souvenez de cette impasse ? Recréez la carte pour voir si le mur tombe au même endroit.\n\n## Recréer la carte {#try}\nGénérez un labyrinthe de 15 cases sur 15 avec la graine 27. Repérez un virage, puis recréez le labyrinthe avec la même graine. Devinez où se trouvera le virage avant de comparer les deux cartes.\n[Recréer le même labyrinthe](lesson:maze-intro)\n\n## La graine de génération {#learn}\nLe jeu se sert d’une suite de nombres pour choisir dans quel sens creuser les passages. La graine est la valeur de départ utilisée pour produire cette suite. Dans cet exercice, la même graine, la même méthode et les mêmes dimensions donnent les mêmes murs et passages aux mêmes endroits.\nPour recréer un terrain en aventure, notez aussi le type de génération, la taille et les mods actifs. [Génération avancée en Jeu libre](article:free-play#generation)",
    "search": [
      "graine",
      "aléatoire",
      "même labyrinthe",
      "reproduire un terrain",
      "carte",
      "seed"
    ],
    "sourceRevision": "7b8a7ced6a28e4211012bf3845b814c64abbae340e5337b219233b8d40baa617"
  },
  {
    "id": "maze-use",
    "title": "Même surface, autre trajet",
    "source": "Deux labyrinthes, un départ et une arrivée aux mêmes endroits. Si vous êtes pressé, le nombre de cases accessibles suffit-il à choisir le trajet le plus court ?\n\n## Ne changer qu’un paramètre {#learn}\nLes deux labyrinthes font 15 cases sur 15. Gardez la méthode et la taille, puis passez de la graine 27 à la graine 28. La zone accessible compte toutes les cases que vous pouvez atteindre depuis le départ, départ compris. La distance minimale est le nombre de déplacements nécessaires pour arriver au but avec le moins de pas possible. Passer à la case d’en haut, d’en bas, de gauche ou de droite compte pour un pas. À surface égale, la disposition des murs peut changer ce trajet.\nImaginez que vous voyez la gare de l’autre côté d’une rivière. Elle semble tout près, mais il faut parfois remonter jusqu’au pont. Dans le labyrinthe, c’est l’ouverture dans le mur qui dicte le détour.\n\n## Comparer la zone et la distance {#try}\nGénérez une carte avec chacune des graines, 27 et 28. Comparez depuis le même départ les zones accessibles et les distances minimales jusqu’à la même arrivée. Après avoir choisi le trajet le plus court, cherchez sur la carte où commence le détour.\n[Comparer les deux labyrinthes](lesson:maze-use)",
    "search": [
      "comparer des labyrinthes",
      "zone accessible",
      "cases accessibles",
      "distance minimale",
      "graine 27",
      "graine 28",
      "détour"
    ],
    "sourceRevision": "bec2aa4d78b45bf15dc0b2c9981d7aecee2197f03f377e2376bf300fe792d747"
  },
  {
    "id": "maze-analysis",
    "title": "Compter les distances par couches",
    "source": "Donnez le numéro 0 au départ et le numéro 1 aux cases à un pas de là. Poursuivez avec 2 et 3 sur les cases encore sans numéro. Le numéro attribué à l’arrivée indique la distance minimale.\n\n## Comment fonctionne le parcours en largeur {#learn}\nChaque case accessible est un sommet. Reliez par une arête les sommets voisins à la verticale ou à l’horizontale. Chaque arête a un coût de 1. Dans ce graphe, placez chaque case découverte à la fin d’une file et retirez les cases à l’autre bout, une par une. C’est le parcours en largeur (BFS).\nLes cases sortent de la file par distance croissante. À un voisin découvert pour la première fois depuis une case à distance d, attribuez d＋1. S’il existait un chemin plus court vers ce voisin, l’avant-dernière case de ce chemin aurait été traitée plus tôt et le voisin aurait déjà un numéro. Le premier numéro attribué est donc la distance minimale.\nAvec des listes d’adjacence et un graphe de V sommets et E arêtes, la recherche prend au pire O(V＋E). Pour la grille du jeu, on prépare aussi un tableau de distances couvrant tout le plateau avant la recherche. Si le coût varie selon les arêtes, on compare les trajets par la somme de leurs coûts.\n\n## Peut-on rejoindre la case en diagonale ? {#try}\nSur une grille de 2×2 cases, le départ est en haut à gauche et l’arrivée en bas à droite. Le haut à droite et le bas à gauche sont des murs. Prévoyez si l’arrivée est atteignable en vous déplaçant uniquement à l’horizontale et à la verticale, puis vérifiez le résultat. On compte ici les pas dans la grille. En aventure, le temps écoulé dépend de la vitesse de déplacement et des commandes.\n[Tester les deux murs en diagonale](lesson:maze-analysis)",
    "search": [
      "parcours en largeur",
      "BFS",
      "graphe",
      "sommet",
      "arête",
      "plus court chemin",
      "quatre voisins",
      "diagonale",
      "distance minimale"
    ],
    "sourceRevision": "2c35b7496589060867c8456aec8a138991c2467fcc0ff3fe30521d5298497862"
  },
  {
    "id": "growth-intro",
    "title": "Les deux orbes qui restent après le combat",
    "source": "## Les orbes bleus viennent à vous {#learn}\n\nAprès avoir vaincu un ennemi, arrêtez-vous un instant. Les orbes bleus d’EXP mettent un peu de temps à rejoindre votre personnage. EXP signifie « points d’expérience ». En accumulant ces points, vous gagnez des niveaux qui renforcent votre attaque et votre défense.\n\nSi vous repérez un orbe vert de soin, allez le chercher. Le ramasser vous rend des PV. Les ennemis continuent à bouger pendant ce temps. Regardez autour de vous avant de vous déplacer.\n\n## Comparer les deux orbes {#try}\n\nDans l’[exercice des commandes de base](lesson:basic), après les attaques, vous apprendrez à récupérer les deux types d’orbes. Attendez l’orbe d’EXP et approchez-vous de celui de soin. Quand chacun disparaît, regardez comment bougent les valeurs d’EXP et de PV à l’écran.\n\nAu fil de l’aventure, ouvrez « Personnage » dans le menu de pause pour consulter votre niveau et vos PV. [Armes et progression](article:combat#growth)",
    "search": [
      "progression",
      "niveau",
      "orbe d’EXP",
      "orbe de soin",
      "PV",
      "commandes de base"
    ],
    "sourceRevision": "ba8e42e5ec7ea062487b14ee39b1a2764447442a77700f3cfee6024df2fba0d5"
  },
  {
    "id": "growth-use",
    "title": "Quel adversaire affronter ensuite ?",
    "source": "## Calculer l’écart de niveau {#learn}\n\nUn ennemi ordinaire de votre niveau rapporte 150 EXP. S’il a un niveau de plus, il en rapporte 300. S’il a un niveau de moins, 100. Le même ennemi peut donc rapporter une quantité différente d’EXP après votre montée de niveau.\n\nUn boss rapporte deux fois l’EXP d’un ennemi ordinaire du même niveau. Pour progresser plus vite, regardez aussi vos PV et le chemin qui mène à l’adversaire avant de viser beaucoup plus haut. Il est parfois plus facile de se rétablir là où l’on peut circuler pour ramasser des orbes de soin que dans un couloir étroit.\n\n## Comparer les récompenses à conditions égales {#try}\n\nComparez d’abord un ennemi ordinaire et un boss du même niveau. Gardez ensuite des ennemis ordinaires et faites varier l’écart de niveau avec votre personnage. [Comparer l’EXP des adversaires](lesson:growth-use)\n\nÀ récompense égale, le temps passé à esquiver les attaques annoncées d’un boss ou à se déplacer pour se soigner peut varier. Utilisez les valeurs d’EXP pour choisir vos prochains combats.",
    "search": [
      "progression",
      "écart de niveau",
      "EXP",
      "expérience",
      "boss",
      "soins",
      "récompense"
    ],
    "practice": {
      "cases": [
        "Ennemi ordinaire du même niveau",
        "Boss du même niveau",
        "Ennemi ordinaire un niveau au-dessus",
        "Ennemi ordinaire un niveau en dessous"
      ],
      "fields": [
        "Niveau du personnage",
        "Niveau de l’ennemi",
        "EXP"
      ],
      "question": "À niveau égal, combien de fois plus d’EXP le boss rapporte-t-il qu’un ennemi ordinaire ?",
      "choices": [
        "Autant",
        "Deux fois",
        "Trois fois"
      ],
      "correct": 1,
      "hint": "Comparez les deux cas où le personnage et l’ennemi sont au même niveau.",
      "explanation": "L’ennemi ordinaire rapporte 150 EXP et le boss 300 EXP."
    },
    "sourceRevision": "ae7061375af0d24a308fcf5ecbafa4b0eb1cde8924a794469511b284774b0f87"
  },
  {
    "id": "growth-analysis",
    "title": "L’EXP à ramasser compte déjà",
    "source": "## Prévoir l’EXP du deuxième ennemi {#try}\n\nVous êtes au niveau 1 avec 900 EXP et battez deux ennemis ordinaires de niveau 1 de suite. Si vous battez le second avant de ramasser le premier orbe, vous rapportera-t-il lui aussi 150 EXP ? [Vérifier l’ordre des victoires et le calcul](lesson:growth-analysis)\n\nLe premier rapporte 150 EXP. En les comptant pour la récompense suivante, on dépasse le seuil de 1 000 EXP et on arrive à un niveau estimé de 2. Le deuxième ennemi a donc un niveau de moins et rapporte 100 EXP. Après avoir ramassé les deux orbes, l’écran affiche le niveau 2 et 150 EXP.\n\n## Niveau estimé et niveau acquis {#learn}\n\nPour calculer la récompense d’un ennemi, le jeu estime le niveau en comptant l’EXP de l’aventure qui reste à recevoir. Le niveau réel ne monte qu’une fois cette EXP confirmée, par exemple en la ramassant. Le surplus au-delà de 1 000 passe au niveau suivant.\n\nEn jeu libre, dans Mugen Jigen, en BlockDim normal et en Défi, le personnage partage sa progression. Une montée en niveau d’entraînement reste dans l’exercice. Lorsque vous observez l’éveil qui change l’apparence au niveau 1001 ou la [puissance de combat](article:power-intro#learn) calculée à partir du niveau, vérifiez de quel personnage il s’agit.",
    "search": [
      "EXP en attente",
      "expérience",
      "montée de niveau",
      "progression commune",
      "éveil",
      "calcul d’EXP"
    ],
    "practice": {
      "cases": [
        "Premier ennemi",
        "Deuxième ennemi",
        "Ramasser toute l’EXP"
      ],
      "fields": [
        "Niveau acquis",
        "Niveau estimé",
        "EXP de cette étape",
        "EXP après ramassage"
      ],
      "question": "Combien d’EXP rapporte le deuxième ennemi avant le ramassage du premier orbe ?",
      "choices": [
        "100 EXP",
        "150 EXP",
        "300 EXP"
      ],
      "correct": 0,
      "hint": "Estimez le niveau du personnage avec l’EXP laissée par le premier ennemi.",
      "explanation": "Avec les 150 EXP à recevoir, le niveau estimé est 2. Le deuxième ennemi a un niveau de moins et rapporte 100 EXP."
    },
    "sourceRevision": "cd614c22700eaba83ac8f5620dec5178215fb6b8425e809d6ce641b45a3f6026"
  },
  {
    "id": "explore-intro",
    "title": "Un coup d’œil à la carte avant de tourner",
    "source": "## Se repérer sur la carte {#learn}\n\nDeux virages qui se ressemblent suffisent pour perdre le fil. Repérez le marqueur de votre personnage sur la minicarte en haut à droite, puis les murs et les passages autour. Pour voir plus loin, ouvrez « Carte » dans le menu de pause et choisissez « Ouvrir la carte générale ».\n\nPour découvrir le terrain sans ennemis, choisissez le « Mode exploration » avant de partir en jeu libre ou en BlockDim. Prenez le temps de suivre une bifurcation et de regarder quelle partie de la carte se dévoile.\n\n## De la carte à l’escalier {#try}\n\nDans la seconde moitié de l’[exercice des commandes de base](lesson:basic), ouvrez la carte générale. L’objectif suivant vous fait monter sur un escalier. Vous retrouverez les commandes dans la [section sur la carte](article:basic-controls#map). À l’étage suivant, regardez où vous ouvrez la carte et comparez la zone visible avec celle de l’étage précédent.",
    "search": [
      "minicarte",
      "carte générale",
      "position",
      "escalier",
      "mode exploration",
      "commandes"
    ],
    "sourceRevision": "1110f7c796738d66912ef47535665fd3691813c7f53cfc48733949e005432568"
  },
  {
    "id": "explore-use",
    "title": "Par où passer pour rejoindre cet escalier ?",
    "source": "## Proximité et passages sur la carte {#try}\n\nMême si l’escalier est juste derrière un mur, il faut parfois le contourner pour y arriver. Dans [Compter les pas d’un détour](lesson:explore-use), choisissez le passage direct, puis celui qui est bloqué au milieu. Comparez le nombre minimal de pas. Avant de regarder le résultat, imaginez les pas nécessaires pour quitter le trajet direct et y revenir.\n\nDans l’aventure, vous pouvez agrandir la carte générale et consulter les informations d’un emplacement avec « Détails ». Si vous avez du mal à vous orienter, zoomez autour de votre position et repérez à la fois l’ouverture du passage et le symbole de l’escalier.\n\n## Suivre un itinéraire sur la minicarte {#learn}\n\nDans les paramètres, choisissez les indications d’ennemis et d’itinéraire sur la minicarte, ainsi que le chemin vers l’escalier. Ce dernier apparaît lorsque l’escalier est utilisable. Si aucune ligne ne s’affiche encore, vérifiez les ennemis et l’objectif de l’étage.\n\nLes conditions varient. On peut devoir vaincre des ennemis à un étage de combat ordinaire ou remplir un objectif propre au lieu. Les indications de carte ne changent pas la condition de progression. [Utiliser les escaliers](article:exploration#stairs)",
    "search": [
      "escalier",
      "chemin le plus court",
      "itinéraire",
      "zoom",
      "détails",
      "mur",
      "carte"
    ],
    "practice": {
      "cases": [
        "Passage en ligne droite",
        "Passage qui contourne le mur"
      ],
      "fields": [
        "Nombre minimal de pas jusqu’à l’arrivée"
      ],
      "question": "Quel est le nombre minimal de pas sur la carte où il faut contourner le mur ?",
      "choices": [
        "4 pas",
        "5 pas",
        "6 pas"
      ],
      "correct": 2,
      "hint": "Comptez les pas pour remonter ou descendre autour du mur.",
      "explanation": "Le mur barre la ligne droite. Contourner par le haut ou le bas ajoute 2 pas aux 4 en ligne droite, soit 6 pas."
    },
    "sourceRevision": "e22af9f340662c36eef670398184f70afeff839017f8a5d95a01ed4fe979a068"
  },
  {
    "id": "explore-analysis",
    "title": "Quels sols comptent dans le taux d’exploration ?",
    "source": "## Calculer la part du sol découvert {#learn}\n\nSi vous avez découvert 12 cases de sol sur les 20 qui comptent, le taux d’exploration est de 60 %. Le jeu divise le nombre de cases découvertes dans la zone retenue par le total des cases de sol de cette zone. Le pourcentage est arrondi à l’unité. Le numérateur ne compte que le sol déjà découvert.\n\nSi l’étage définit une zone de sol accessible, le dénominateur repose sur cette zone du terrain prévu. Sinon, il compte tout le sol de la grille. Le décor peut se prolonger beaucoup plus loin que la zone utilisée pour ce calcul.\n\n## Examiner la découverte et l’accès à l’arrivée {#try}\n\n[Examiner le terrain et les chemins](lesson:explore-analysis). Comparez un passage fermé par un mur et le même passage ouvert. Regardez où vous pouvez aller depuis le départ et combien de déplacements conduisent à l’arrivée. Les cases accessibles de l’exercice et le sol déjà découvert qui sert au taux d’exploration ont chacun leur propre définition.\n\nLe taux indique quelle part de la carte a été découverte. Chaque étage a un objectif et des règles pour l’escalier. Vérifiez ces règles pour savoir s’il faut atteindre 100 %. [Comment les pas sont comptés](article:maze-analysis#learn)",
    "search": [
      "taux d’exploration",
      "découverte",
      "accessible",
      "zone",
      "dénominateur",
      "carte générale",
      "arrondi"
    ],
    "practice": {
      "cases": [
        "Mur central fermé",
        "Ouvrir le mur central"
      ],
      "fields": [
        "Cases de sol accessibles",
        "Nombre minimal de pas"
      ],
      "question": "Quand le centre est ouvert, peut-on atteindre 9 cases depuis le départ ?",
      "choices": [
        "Oui",
        "Seulement 4 cases",
        "Seulement 8 cases"
      ],
      "correct": 0,
      "hint": "Ouvrir le mur donne accès au sol de droite et à la case où se trouvait le mur.",
      "explanation": "Avec le mur, seules les 4 cases de gauche sont accessibles. L’ouverture ajoute les 4 de droite et la case centrale."
    },
    "sourceRevision": "0a3d96afb2ae9472219ddb80f8a1c5215816ce2f6775ac1c881c6c67a98ab6aa"
  },
  {
    "id": "challenge-play-intro",
    "title": "Entrer dans la Forêt des débutants",
    "source": "## Lire les détails du donjon avant de partir {#learn}\n\nDepuis le titre, ouvrez « Jouer », puis « Défi ». Choisissez « Forêt des débutants » dans « Monde de la nature (monde A) ». Après le choix du donjon, la fiche montre le niveau conseillé et le nombre d’étages. Le niveau conseillé vous donne une idée de la force des ennemis qui vous attendent.\n\nVous partez avec le personnage que vous avez fait progresser dans l’aventure. Pour marcher un peu et essayer les commandes, un donjon au niveau conseillé bas est plus facile à aborder. Quel que soit le donjon, sa fiche est consultable avant le départ.\n\n## Regarder les premiers et derniers étages {#try}\n\n[Comparer les étages de la Forêt des débutants](lesson:challenge-play-intro). Avant l’expédition, regardez les conditions près de l’entrée et au dernier étage. La forêt a 10 étages, et un boss attend à la fin. L’exercice permet cette comparaison depuis le guide. [Choisir un défi](article:challenge#select)",
    "search": [
      "Défi",
      "Monde de la nature",
      "monde A",
      "Forêt des débutants",
      "niveau conseillé",
      "départ"
    ],
    "practice": {
      "cases": [
        "Forêt des débutants, 1F",
        "Forêt des débutants, 10F"
      ],
      "fields": [
        "Étage actuel",
        "Nombre d’étages",
        "Boss",
        "Niveau de l’ennemi"
      ],
      "question": "À quel étage le boss de la Forêt des débutants attend-il ?",
      "choices": [
        "1F",
        "10F",
        "25F"
      ],
      "correct": 1,
      "hint": "Regardez le nombre total d’étages et celui où le boss est présent.",
      "explanation": "La forêt a 10 étages. Au 10F, le boss est de niveau 15."
    },
    "sourceRevision": "77b6fd46bd1b8e2f29da2886aa19df69b03f4aa7af45426afe22d3ce9434fb70"
  },
  {
    "id": "challenge-play-use",
    "title": "Distinguer les étages des donjons ordinaires et mixtes",
    "source": "## Se repérer avec le numéro d’étage du Défi {#learn}\n\nUn donjon ordinaire génère le terrain avec une méthode adaptée au donjon. Dans un donjon mixte, à chaque étape, le jeu tire au sort une destination parmi les générateurs ou mondes actifs. S’il tire un monde à plusieurs étages, il utilise l’un d’eux comme terrain du Défi. Le numéro d’origine peut différer de celui du Défi actuel.\n\nPour reprendre dans un donjon, ouvrez « Reprendre un défi » à l’écran de sélection du monde et vérifiez le nom du donjon et l’étage côté Défi. Votre personnage est partagé, tandis que les victoires et la progression du Défi sont enregistrées dans ses propres emplacements.\n\n## Quel numéro correspond à quel étage ? {#try}\n\n[Comparer les conditions des étages du Défi](lesson:challenge-play-use). Comparez un donjon ordinaire et un donjon mixte du monde A. Observez comment le type change le choix du terrain. La comparaison affiche l’étage du Défi. Si un donjon mixte du jeu affiche aussi l’étage du monde d’origine, repérez le numéro qui sert à reprendre.\n\nLes couleurs reflètent l’attribut du monde choisi en Défi. Pour comprendre les passages et les ennemis, consultez aussi les détails et le terrain lui-même. [Donjons ordinaires et mixtes](article:challenge#layouts)",
    "search": [
      "Défi",
      "ordinaire",
      "mixte",
      "étage interne",
      "étage du Défi",
      "reprendre",
      "sauvegarde"
    ],
    "practice": {
      "cases": [
        "Forêt des débutants, 1F",
        "Tour du crépuscule, 1F"
      ],
      "fields": [
        "Type de donjon",
        "Étage actuel",
        "Nombre d’étages"
      ],
      "question": "Dans quel donjon tire-t-on au sort un monde d’origine à visiter ?",
      "choices": [
        "Forêt des débutants",
        "Tour du crépuscule",
        "Dans les deux"
      ],
      "correct": 1,
      "hint": "Repérez le type ordinaire ou mixte dans les détails.",
      "explanation": "La Tour du crépuscule est mixte. Dans les deux cas au 1F, le numéro utilisé pour reprendre est celui du Défi."
    },
    "sourceRevision": "5713ee80d006ea55dbbc95f79bdc47f6495cdee11198fd2c1ed66195893ed7d9"
  },
  {
    "id": "challenge-play-analysis",
    "title": "Du boss à la fin du défi, que reste-t-il à faire ?",
    "source": "## Comparer les derniers étages {#learn}\n\nChacun des mondes A à J compte 10 donjons et le dernier monde, X, en compte un, soit 101 donjons. Les donjons des mondes A à J se terminent au 10F, celui de X au 25F. Dans la Forêt des débutants du monde A, par exemple, le dernier boss est de niveau 15. Au dernier étage de X, le niveau de base est 1025 et le boss est de niveau 1054.\n\nPour terminer un Défi, il faut vaincre tous les ennemis présents, vaincre le boss du dernier étage et monter vivant sur l’escalier ouvert. Le jeu comptabilise aussi l’EXP restante avant de valider le résultat. Si vous vous arrêtez après le boss, sauvegardez, reprenez et repérez le chemin vers l’escalier.\n\n## Quatre moments après avoir vaincu le boss {#try}\n\n[Vérifier quand la victoire est comptée](lesson:challenge-play-analysis). Le boss du dernier étage de la Forêt des débutants est à terre. Comparez ces situations. Vous êtes loin de l’escalier, vous êtes sur l’escalier avec 0 HP, vous y arrivez en vie avant le décompte de l’EXP, puis après le décompte. À quel moment le compteur augmente-t-il ? Regardez le résultat de l’exercice.\n\nDans un donjon mixte, la restauration d’une visite vérifie la configuration des mods actifs. Si le jeu vous demande d’abandonner une progression après un changement, vérifiez quelle sauvegarde est concernée. Pour un ancien format où les personnages progressaient séparément, vous pouvez transférer vos résultats avant de repartir. [Reprendre un défi](article:challenge#resume)",
    "search": [
      "Défi",
      "boss",
      "conditions de victoire",
      "escalier",
      "vaincre tous les ennemis",
      "monde X",
      "compatibilité des sauvegardes"
    ],
    "practice": {
      "cases": [
        "Loin de l’escalier",
        "Sur l’escalier avec 0 HP",
        "Arrivée à l’escalier, EXP en attente",
        "Arrivée à l’escalier, EXP comptabilisée"
      ],
      "fields": [
        "Personnage en vie",
        "Escalier ouvert atteint en vie",
        "EXP en attente",
        "Défis terminés"
      ],
      "question": "Une fois le boss vaincu, quand le compteur de l’exercice augmente-t-il ?",
      "choices": [
        "Loin de l’escalier",
        "Sur l’escalier en vie, avec de l’EXP en attente",
        "Sur l’escalier en vie, une fois l’EXP comptabilisée"
      ],
      "correct": 2,
      "hint": "Vérifiez si le personnage est en vie, s’il est sur l’escalier ouvert et s’il reste de l’EXP en attente.",
      "explanation": "Le compteur passe à 1 lorsque le personnage arrive en vie sur l’escalier ouvert et que l’EXP restante a été comptabilisée. La défaite du boss seule ne suffit pas."
    },
    "sourceRevision": "f4d994e3da55c02ca8d389b76c3f7b2a5a09dc14ab02cd0be046095ff8b6097e"
  },
  {
    "id": "generation-intro",
    "title": "Quel terrain avez-vous envie d’explorer ?",
    "source": "## Choisir d’après la forme de la carte {#try}\n\nDe petites salles reliées entre elles, une grotte sinueuse ou un labyrinthe de passages étroits. Quel terrain vous tente aujourd’hui ? [Comparer des exemples de génération](lesson:generation-intro) montre une petite carte pour chaque méthode. Cherchez les bifurcations et les endroits où vous pouvez avancer tout droit.\n\n## Choisir sa première destination {#learn}\n\nSur l’écran titre, ouvrez « Jouer », puis « Jeu libre ». Vous pourrez choisir le monde, le donjon et la génération, c’est-à-dire la méthode qui crée le terrain. Pour regarder les différences de relief à votre rythme, activez le « Mode exploration » avant de partir. Désactivez-le si vous voulez combattre.\n\nSi vous avez une partie en cours en Jeu libre, « Continuer » indique la destination et l’étage. Si le jeu vous prévient qu’un nouveau départ affecte la sauvegarde en cours, vérifiez quelle aventure vous souhaitez conserver avant de confirmer. [Partir en Jeu libre](article:free-play#depart)",
    "search": [
      "Jeu libre",
      "génération",
      "terrain",
      "salles",
      "grotte",
      "labyrinthe",
      "mode exploration"
    ],
    "practice": {
      "cases": [
        "Salles et couloirs",
        "Grotte",
        "Labyrinthe"
      ],
      "fields": [
        "Méthode de génération",
        "Graine",
        "Carte",
        "Cases de sol accessibles"
      ]
    },
    "sourceRevision": "9503c6a684f41bfb28a21e3e3132aa18b4e915c8007070e0ad57240b72f8596d"
  },
  {
    "id": "generation-use",
    "title": "Modifier les poids et noter la graine",
    "source": "## Choisir les terrains du tirage {#learn}\n\nDans « Génération détaillée · candidats, poids et favoris » du Jeu libre, réglez les candidats et leurs chances de sortir. Les poids vont de 0 à 10. Un poids de 0 retire le candidat du tirage. Après avoir vérifié les réglages, ajoutez vos combinaisons habituelles aux favoris pour les retrouver facilement.\n\nPour revoir le même terrain, utilisez la même taille, la même méthode, la même graine et la même configuration de mods. La graine est le nombre qui sert à créer le terrain. Avec la même graine, changer les candidats ou leurs poids peut faire sortir une autre méthode.\n\n## Gardez la graine et changez les poids {#try}\n\n[Comparer les poids avec la même graine](lesson:generation-use). La graine du tirage est 27 et deux options sont en lice, les salles reliées et la grotte. Commencez avec un poids de 3 pour chacune, puis passez la grotte seule à 7. La part des salles reliées passe de 3÷6 à 3÷10. Que donne ce tirage ? Enfin, passez le poids des salles reliées à 0 pour les retirer du tirage.\n\nPour comparer les méthodes de WorldGen, ouvrez « Autres » → « Mes mondes » → « Créer à partir d’un monde généré » → « Laboratoire de recherche » depuis l’écran titre. Dans Fantasy Realms, repérez aussi la différence entre un monde fixe fourni avec le jeu et un monde généré à partir de réglages. [Régénérer le terrain en cours de création](article:workshop#regenerate)",
    "search": [
      "génération détaillée",
      "candidats",
      "poids",
      "favoris",
      "géographie",
      "WorldGen",
      "Fantasy Realms",
      "Laboratoire de recherche",
      "Research Lab"
    ],
    "practice": {
      "cases": [
        "Les deux poids à 3",
        "Grotte seule à 7",
        "Salles reliées à 0"
      ],
      "fields": [
        "Poids des salles reliées",
        "Poids de la grotte",
        "Graine du tirage",
        "Méthode tirée"
      ],
      "question": "Les salles reliées gardent un poids de 3 et la grotte passe de 3 à 7. Quelle méthode sort avec la graine 27 ?",
      "choices": [
        "Salles reliées",
        "Grotte",
        "Aucune des deux"
      ],
      "correct": 1,
      "hint": "La graine est la même, mais la part des salles reliées passe de 3÷6 à 3÷10.",
      "explanation": "Ce tirage donne les salles reliées avec deux poids de 3 et la grotte avec les poids de 3 et 7. À 0, les salles reliées sortent du tirage et il ne reste que la grotte."
    },
    "sourceRevision": "6db25b994bc2b25c5c2dbb440c209a7766d5f1fe42e2d31da0f5c28d63ee4221"
  },
  {
    "id": "generation-analysis",
    "title": "Les conditions à réunir pour refaire le même terrain",
    "source": "## La version et les candidats comptent aussi {#learn}\n\nLa même graine peut donner un autre résultat si la méthode qui la transforme en terrain change. Les versions Realm 1.1 et 1.2 de Fantasy Realms en sont un exemple. Pour ouvrir une ancienne sauvegarde, le jeu vérifie la composition des packs à la sauvegarde. Pour un nouveau départ, il utilise la composition actuelle.\n\nLa couche de compatibilité ajoute parfois des effets d’eau ou de lave à d’anciens générateurs. Pour savoir où vous pouvez marcher et ce qui vous blesse, vérifiez les règles du sol. Certains effets laissent en place le relief, les collisions et les règles de combat d’origine.\n\n## Changer une seule condition à la fois {#try}\n\n[Tester la recréation et comparer les méthodes](lesson:generation-analysis). Refaites une petite carte avec les mêmes données et vérifiez si les murs et les passages se superposent. Changez ensuite seulement la méthode. Pour WorldGen, qui compose les biomes et la géographie, notez aussi le terrain, la recette et la version utilisée.\n\nLe laboratoire de recherche permet de comparer les algorithmes et d’inspecter la chaîne de génération et la géographie. Vous pouvez essayer un résultat dans une création ou partir à l’aventure dans un monde MME certifié. Ces deux parcours ont chacun leur propre entrée. [Choisir un monde et lire ses conditions](article:generated-worlds#select)",
    "search": [
      "reproductibilité",
      "générateur",
      "configuration des mods",
      "version",
      "biome",
      "Fantasy Realms",
      "ancien générateur",
      "collisions"
    ],
    "practice": {
      "cases": [
        "Refaire le labyrinthe avec les mêmes entrées",
        "Créer une grotte avec la même graine"
      ],
      "fields": [
        "Méthode de génération",
        "Graine",
        "Carte",
        "Cases de sol accessibles"
      ],
      "question": "Avec la même graine, la grotte et le labyrinthe ont-ils les mêmes murs et passages ?",
      "choices": [
        "Ils coïncident tous",
        "La disposition change avec la méthode",
        "Ils sont toujours symétriques"
      ],
      "correct": 1,
      "hint": "Les dimensions et la graine sont identiques. Quelle condition a changé ?",
      "explanation": "Dans cet exemple, changer de méthode change la disposition. Répéter la même méthode avec les mêmes entrées permet de retrouver cette disposition."
    },
    "sourceRevision": "45d375e1478ea821658349967679a588e5028694baf859155d1969fc8543b6da"
  },
  {
    "id": "world-visits-intro",
    "title": "Choisir un monde ou en visiter plusieurs",
    "source": "## Préparer le départ {#learn}\n\nPour marcher dans le décor de votre choix, ouvrez « Jouer », puis « MME ». Dans « Choisir un monde », filtrez par catégorie ou cherchez par nom. Avec le tirage au sort, le jeu choisit selon le thème ou la géographie souhaités.\n\nDans Mugen Jigen, vous visitez d’autres mondes au fil de votre progression. Si le monde choisi compte plusieurs étages, la visite se déroule sur l’un de ses étages jouables. L’écran indique à la fois l’étage atteint dans Mugen Jigen et celui que vous visitez dans le monde d’origine.\n\n## Lire les deux numéros d’étage {#try}\n\n[Comparer les indications d’une visite](lesson:world-visits-intro). Repérez dans l’exemple l’étage atteint dans Mugen Jigen et celui qui appartient au monde d’origine. Si vous ouvrez un monde autonome de MME, la structure des étages de ce monde vous guide au départ. [Visiter des mondes dans Mugen Jigen](article:mugen-jigen#visits)",
    "search": [
      "MME",
      "Mugen Jigen",
      "monde",
      "tirage",
      "choisir un monde",
      "étage externe",
      "étage interne"
    ],
    "practice": {
      "cases": [
        "Choisir directement le monde",
        "Visiter dans Mugen Jigen"
      ],
      "fields": [
        "Étage externe",
        "Étage du monde d’origine"
      ],
      "question": "Dans « Mugen Jigen 120F / Monde d’origine 2F/3F », que représente 120F ?",
      "choices": [
        "L’étage atteint dans le monde visité",
        "L’étage atteint dans Mugen Jigen",
        "Le nombre d’étages du monde"
      ],
      "correct": 1,
      "hint": "À côté de quel nom voyez-vous 120F ?",
      "explanation": "120F est l’étage atteint dans Mugen Jigen. Vous visitez le 2F sur les 3 étages du monde d’origine."
    },
    "sourceRevision": "257f14c4e26da7bd11345c214c2808dbbdb839d5230a70d7e06cba24c91cf556"
  },
  {
    "id": "world-visits-use",
    "title": "Affiner les candidats du tirage au sort",
    "source": "## Choisir une géographie ou un thème {#try}\n\n[Comparer les conditions de tirage](lesson:world-visits-use). Avec la même graine, comparez le résultat d’un tirage à thème fixe et celui d’un tirage à géographie fixe. La fiche du monde choisi vous aide à lire le critère fixé d’avance. Cette comparaison laisse votre destination de départ intacte.\n\nTheme Random tire un monde dans le thème choisi. Geography Random cherche dans la géographie sélectionnée. Mega Discovery laisse au jeu le thème et la géographie, tandis que Mega Chaos a son propre tirage.\n\n## Vérifier si le départ est possible {#learn}\n\nLa fiche de « Choisir un monde » indique la géographie, la charge et les mods requis. Vous pouvez aussi inclure les mondes gourmands en ressources ou expérimentaux. Si un mod ou un terrain requis manque, la fiche indique ce qui empêche d’ouvrir le monde.\n\nPour retrouver la destination en Jeu libre, envoyez-la dans ce mode. Pour reprendre un monde MME, passez par « Gestion des sauvegardes ». Si la sauvegarde ne s’ouvre pas, vérifiez les mods requis et identifiez la sauvegarde avant de la supprimer. [Gestion des sauvegardes MME](article:generated-worlds#resume)",
    "search": [
      "MME",
      "thème",
      "géographie",
      "Theme Random",
      "Geography Random",
      "charge",
      "Jeu libre"
    ],
    "practice": {
      "cases": [
        "Theme Random",
        "Geography Random"
      ],
      "fields": [
        "Mode",
        "Thème",
        "Géographie",
        "Monde"
      ],
      "question": "Dans quel mode choisissez-vous la géographie avant le tirage ?",
      "choices": [
        "Theme Random",
        "Geography Random",
        "Dans les deux"
      ],
      "correct": 1,
      "hint": "Vérifiez quel critère est choisi à l’avance pour chaque mode.",
      "explanation": "Theme Random fixe le thème. Geography Random fixe la géographie."
    },
    "sourceRevision": "1dbbb90a7972a0a4c72d319d018334da8521be178cbdc143deb2487aae33c6a7"
  },
  {
    "id": "world-visits-analysis",
    "title": "Le tirage d’une visite et la reprise en cours de route",
    "source": "## Comment Mugen Jigen tire une destination {#learn}\n\nMugen Jigen répartit les candidats jouables en familles d’expériences. Il en existe pour les générateurs intégrés ou fournis par des mods, les anciens générateurs, les biomes, les recettes, Fantasy Realms, WorldGen 4.5 et MME. Le jeu tire chaque famille disponible avec la même probabilité, puis choisit un candidat et un de ses étages internes.\n\nSi le même contenu jouable apparaît sous plusieurs noms ou présentations, il compte comme un seul candidat. Le tirage MME autonome utilise le thème et la géographie choisis sur les candidats MME. Il consulte le catalogue distribué et ce que les mods actifs permettent de lancer.\n\n## Reprendre quand la configuration change {#try}\n\n[Comparer la progression externe et les conditions de visite](lesson:world-visits-analysis). L’exercice calcule l’étage de départ pour deux points de reprise préparés. Dans le jeu, si vous changez les mods pendant votre visite au 120F, une nouvelle visite commence au même étage. Si vous avez déjà terminé le 120F, le nouvel itinéraire commence à l’étage externe suivant. Dans les deux cas, l’étage atteint et la progression du personnage sont conservés.\n\nPour reprendre une ancienne sauvegarde Mugen Jigen, vérifiez son format et son étage à l’écran. Si des donjons supplémentaires apparaissent sous « Autres donjons spéciaux », utilisez la sauvegarde de celui que vous avez choisi. Les mods requis pour reprendre MME et la procédure pour isoler une sauvegarde figurent dans [Mods et sauvegardes](article:mods#saves).",
    "search": [
      "Mugen Jigen",
      "familles de tirage",
      "étage interne",
      "reprise",
      "configuration des mods",
      "victoire",
      "isolation",
      "donjons spéciaux"
    ],
    "practice": {
      "cases": [
        "Visite au 120F en cours",
        "120F terminé"
      ],
      "fields": [
        "Étage externe de la sauvegarde",
        "Étage de départ après modification"
      ],
      "question": "À quel étage crée-t-on une nouvelle visite si la configuration des mods change après la victoire au 120F ?",
      "choices": [
        "119F",
        "120F",
        "121F"
      ],
      "correct": 2,
      "hint": "Le résultat de la visite qui s’est achevée au 120F est déjà enregistré.",
      "explanation": "Après avoir terminé l’étage, la nouvelle visite part du 121F. En plein 120F, elle reprend à ce même étage."
    },
    "sourceRevision": "dea967403cd3caf3b9f794500d92e544050509cc6ce82aad00b50d27d9a13730"
  },
  {
    "id": "block-combine-intro",
    "title": "Choisir quatre ingrédients pour le donjon",
    "source": "## Remplacer un bloc {#try}\n\n[Composer dans BlockDim](lesson:block-dim). Commencez par choisir une entrée dans chacun des quatre champs. Changez seulement le bloc 1st et ouvrez le détail de la combinaison. La même dimension peut donner un autre donjon. Qu’est-ce qui a changé à vos yeux : le niveau, la profondeur ou les types de terrain ?\n\n## À quoi servent les quatre champs ? {#learn}\n\nLa dimension fixe le niveau de base. Les blocs 1st, 2nd et 3rd contiennent des valeurs qui modifient le niveau, la largeur ou la profondeur. Leurs types de génération influencent aussi la forme des étages.\n\nNESTED se règle séparément. Gardez la dimension et les trois blocs identiques, puis changez NESTED pour voir le niveau évoluer. Quand vous souhaiterez partir, consultez le [départ dans BlockDim](article:block-dim#launch).",
    "search": [
      "BlockDim",
      "dimension",
      "1st",
      "2nd",
      "3rd",
      "NESTED",
      "détail de la combinaison"
    ],
    "sourceRevision": "66e0db0ef3ecec5c6a2f6bd86bdeb3e9961f1b946d74c703e303074a8e77f191"
  },
  {
    "id": "block-combine-use",
    "title": "Choisir entre deux tirages avant de partir",
    "source": "## Que souhaitez-vous faire varier ? {#learn}\n\nLe tirage de combinaison avec conditions permet de viser une somme de modificateurs de niveau pour les trois blocs. Essayez-le si la dimension vous plaît et que vous voulez d’autres terrains. Avec le tirage uniforme, chaque candidat du champ a la même chance. Dans les deux cas, vous pouvez consulter le détail avant de partir.\n\nPour partir directement dans un donjon proche de votre niveau, utilisez le tirage adapté au niveau actuel. Le jeu sélectionne d’abord NESTED et la tranche de dimension, puis cherche une combinaison proche à l’intérieur de cette tranche. Cette commande lance une expédition.\n\n## Garder le même niveau et changer de terrain {#try}\n\n[Comparer les trois modificateurs](lesson:block-combine-use). Gardez la dimension et NESTED et comparez les modificateurs, le niveau final et les méthodes de génération. Certaines combinaisons conservent le même total et changent les terrains possibles.\n\nL’historique et les sauvegardes donnent accès aux expéditions et aux favoris. Ajoutez une combinaison aux favoris, même avant le départ, puis restaurez-la dans la sélection. Si un candidat exige un mod absent, installez le pack indiqué ou choisissez un autre candidat. [Historique et départ](article:block-dim#launch)",
    "search": [
      "conditions",
      "tirage uniforme",
      "modificateur de niveau",
      "niveau actuel",
      "type préféré",
      "historique",
      "restaurer la sélection"
    ],
    "practice": {
      "cases": [
        "Oublié (忘却の)",
        "Avenue rouille (錆色アベニュー)"
      ],
      "fields": [
        "Somme des modificateurs",
        "Niveau final",
        "Type de génération",
        "Profondeur"
      ],
      "question": "Avec la dimension A et NESTED 1, que change le remplacement du bloc 1st ?",
      "choices": [
        "Seulement le niveau final",
        "Les terrains possibles et la profondeur",
        "Rien"
      ],
      "correct": 1,
      "hint": "Le modificateur du bloc 1st vaut 0 dans les deux cas.",
      "explanation": "Le niveau final reste à 1. Les terrains possibles changent et la profondeur passe de 3 à 2."
    },
    "sourceRevision": "5b74e4f11b45ebb3643225220fe9318f5acc352f36042549b9880f843472fe57"
  },
  {
    "id": "block-combine-analysis",
    "title": "Prévoir le tirage à la frontière entre les niveaux 2600 et 2601",
    "source": "## Calculer la combinaison et la recherche séparément {#learn}\n\nLe niveau affiché est le niveau de base de la dimension, plus les trois modificateurs et 2600 × (NESTED − 1), avec un minimum de 1. La profondeur est 1 plus les trois modificateurs de profondeur, dans les limites de 1 à 15. Si aucun étage de boss indiqué ne se trouve dans ces limites, le boss attend au fond. Les types de génération en double sont regroupés.\n\nPour le tirage adapté au niveau, la dimension standard place le niveau 2600 dans NESTED 1 et la dimension Z. Le niveau 2601 passe à NESTED 2 et à la dimension A. Dans cette tranche, le jeu cherche le plus petit écart absolu avec le niveau du personnage avant d’appliquer le minimum de 1. Il trie les sommes des blocs 2nd et 3rd. Pour chaque bloc 1st, il regarde les sommes juste au-dessous et au-dessus de la cible restante. L’une de ces valeurs est la plus proche, ce qui donne le même minimum que l’examen de toutes les combinaisons de la tranche. Le tirage tient compte des blocs différents qui portent le même modificateur.\n\n## Faire une prévision et franchir la frontière {#try}\n\n[Vérifier la frontière de niveau](lesson:block-combine-analysis). Essayez les niveaux 2600 et 2601 avec le même tirage que « Tirer au niveau actuel et partir ». Pour faciliter la comparaison, l’exercice fixe la valeur aléatoire du tirage. Vous choisissez le niveau du personnage. Les deux premiers résultats donnent le NESTED et la dimension du tirage. Votre personnage et vos sauvegardes restent en l’état.\n\nLes quatre autres résultats viennent d’une combinaison manuelle. Reprenez le NESTED du tirage, puis gardez la dimension A standard et les blocs Oublié (忘却の), Sol huileux (油膜の床) et Forêt dense (樹海). Les trois modificateurs de niveau valent 0. Avec NESTED 1, cette combinaison en dimension A donne le niveau 1. Et avec NESTED 2 ? La profondeur reste de 3 et le boss reste au 3e étage. La graine par défaut reste aussi la même, car les quatre identifiants sont identiques.",
    "search": [
      "formule de combinaison",
      "écart absolu",
      "niveau 2600",
      "niveau 2601",
      "dimension Z",
      "étage du boss",
      "graine"
    ],
    "practice": {
      "cases": [
        "Personnage niv. 2600",
        "Personnage niv. 2601"
      ],
      "fields": [
        "NESTED du tirage",
        "Dimension du tirage",
        "Niveau combiné en dimension A",
        "Profondeur de la combinaison manuelle",
        "Étage du boss de la combinaison manuelle",
        "Graine par défaut de la combinaison manuelle"
      ],
      "question": "Au niveau 2601 du personnage, quelle tranche est tirée et quel niveau obtient-on en combinant à la main en dimension A avec ce NESTED ?",
      "choices": [
        "NESTED 2, dimension Z / niveau combiné 2601",
        "NESTED 2, dimension A / niveau combiné 1",
        "NESTED 2, dimension A / niveau combiné 2601"
      ],
      "correct": 2,
      "hint": "Vérifiez la dimension tirée au niveau 2601. Dans le calcul manuel, reprenez le NESTED et ajoutez son apport au niveau de base 1 de la dimension A.",
      "explanation": "Le tirage donne NESTED 1 et dimension Z au niveau 2600, puis NESTED 2 et dimension A au niveau 2601. Dans la combinaison manuelle, la dimension A reste fixe. Son niveau de base 1, augmenté de 2600, donne 2601."
    },
    "sourceRevision": "195f5ccda93dad4892be58ea3eeb34c2ba8985dcd07635c33bf6541fa048b20f"
  },
  {
    "id": "create-world-intro",
    "title": "Ouvrir le Popit et déménager un drapeau",
    "source": "## Sortir les outils {#learn}\n\nOuvrez le Popit en mode Dieu dans « Mes mondes ». La « Boîte à outils » contient les sols et murs. Le « Sac à trésors » contient les ennemis et les objets. Les « Décorations » ajoutent des ornements. Pour commencer, un drapeau suffit.\n\nLe « Curseur du Popit » au double anneau permet de saisir un drapeau déjà posé. S’il n’est pas au bon endroit, reposez-le ou choisissez « Annuler ». Essayez aussi « Rétablir » pour réappliquer une modification annulée. Les commandes pour chaque appareil se trouvent dans [Modifier le monde avec le Popit](article:workshop#edit).\n\n## Poser, puis déplacer d’une case {#try}\n\n[S’exercer à créer un monde](lesson:workshop). Après avoir créé un sol et un mur, essayez de saisir l’ennemi posé avec le curseur. Comparez l’aperçu avant placement avec l’objet confirmé dans le monde. En changeant d’outil, regardez aussi ce que vous poserez ensuite.",
    "search": [
      "Mes mondes",
      "Popit",
      "boîte à outils",
      "sac à trésors",
      "curseur",
      "saisir",
      "annuler"
    ],
    "sourceRevision": "80b2c8953c647a34fb85d1555b3961a904904a0eccaec6990315512690ba7618"
  },
  {
    "id": "create-world-use",
    "title": "Relier les chemins visibles et praticables",
    "source": "## Dessiner un passage sur l’image {#learn}\n\nChanger la couleur du sol ou ajouter une lumière peut rendre l’entrée plus facile à repérer. Modifiez l’arrière-plan ou l’éclairage, puis testez : en changeant une seule chose, vous verrez ce qui aide. Un drapeau ou un motif de sol peut servir de repère en plus de la couleur.\n\nDans une création sur image fixe, l’image et les réglages de passage se modifient séparément. Un dessin de porte peut être bloqué par l’outil de passage et un mur dessiné peut être praticable. Marchez du départ jusqu’à l’escalier, en vérifiant aussi les coins, pour découvrir d’éventuelles impasses.\n\n## Changer le passage sans toucher au dessin {#try}\n\n[Comparer les réglages de passage](lesson:create-world-use). Choisissez « Fermer le passage », puis « Ouvrir le passage ». Voyez si l’ouverture d’une case permet d’atteindre l’escalier. Le dessin de la porte reste le même. Pour poser des repères ou parcourir le trajet dans votre propre création, consultez [Enregistrer le projet](article:workshop#projects) et ses conseils sur les images fixes.\n\nSi seul un objet entouré de vert reste immobile pendant l’édition, son temps local est arrêté. Pour arrêter aussi ce qui l’entoure, utilisez la commande du temps mondial.",
    "search": [
      "image fixe",
      "passage",
      "arrière-plan",
      "éclairage",
      "couleur",
      "peinture",
      "temps local"
    ],
    "practice": {
      "cases": [
        "Fermer le passage",
        "Ouvrir le passage"
      ],
      "fields": [
        "Réglage de passage",
        "Accès à l’escalier"
      ],
      "question": "Si la porte dessinée est impraticable, quel réglage permet d’ouvrir un chemin ?",
      "choices": [
        "Couleur de l’arrière-plan",
        "Réglage de passage",
        "Luminosité"
      ],
      "correct": 1,
      "hint": "Examinez séparément le dessin de la porte et les endroits praticables.",
      "explanation": "Le réglage de passage détermine où marcher sur une image fixe. Les couleurs d’arrière-plan et d’éclairage servent de repères."
    },
    "sourceRevision": "fd355cb9c8eb4180f4ece6444a768e2fd0ddaecb8e9e43cb14f41315e9c5f897"
  },
  {
    "id": "create-world-analysis",
    "title": "Rejouer le même passage difficile dans les mêmes conditions",
    "source": "## Préparer son essai {#learn}\n\nLe « Test en direct » permet de vérifier un changement sur place. Quand vous revenez au mode Dieu, les changements intervenus pendant le test restent dans le monde. « Partie complète » prépare un essai à partir de l’état initial du projet. « Reprendre la modification » restaure cet état. Servez-vous de ce mode pour examiner la même scène depuis le départ sans déranger la disposition des ennemis.\n\nLe projet peut définir le niveau de départ du personnage, le niveau des ennemis et la condition de victoire. Avec « Escalier », prévoyez un chemin du départ jusqu’à l’escalier. Avec « Boss », vérifiez l’ennemi visé. Dans une partie complète, changer le niveau de départ modifie la difficulté sans changer le terrain. Garder le même départ et la même condition de victoire aide à comprendre ce qui a changé.\n\n## Se déplacer, combattre et revenir à l’édition {#try}\n\n[Vérifier ce que la partie complète restaure](lesson:create-world-analysis). L’exercice commence dans l’éditeur avec une création réservée à l’exercice et un seul ennemi. Ouvrez « Aperçu » dans le menu de pause et choisissez « Partie complète ». Éloignez-vous d’au moins une case du départ et battez l’ennemi, dans l’ordre de votre choix. Dans le menu de pause, rouvrez « Aperçu » et choisissez « Reprendre la modification ». Comparez la position du personnage et le nombre d’ennemis en vie avant la partie, pendant celle-ci et après le retour.\n\nLe retour restaure l’état d’édition conservé au début de la partie complète. Il suffit de garder le projet ouvert, sans enregistrement. Consultez [les deux modes d’essai](article:workshop#playtest) pour comparer avec le test en direct.\n\nPour continuer l’édition, utilisez le fichier de projet. Pour en faire une destination de l’aventure principale, exportez un mod pour l’aventure. La validation de l’export vous indique si les matériaux et règles peuvent être exportés.",
    "search": [
      "partie complète",
      "test en direct",
      "revenir à l’édition",
      "point de départ",
      "condition de victoire",
      "niveau des ennemis",
      "export du projet"
    ],
    "practice": {
      "cases": [
        "Édition avant la partie complète",
        "Pendant la partie complète",
        "Édition après le retour"
      ],
      "fields": [
        "Position du personnage (cases)",
        "Ennemis en vie"
      ],
      "question": "Que deviennent la position du personnage et le nombre d’ennemis en vie quand vous choisissez « Reprendre la modification » ?",
      "choices": [
        "Le personnage reste à l’endroit atteint et l’ennemi reste vaincu",
        "Le personnage retrouve sa case de départ et il y a de nouveau un ennemi en vie",
        "Seul le personnage retrouve sa position initiale"
      ],
      "correct": 1,
      "hint": "Comparez les résultats de l’édition avant la partie et après le retour.",
      "explanation": "La partie complète se déroule dans un état séparé. Le retour restaure l’état d’édition conservé au début, avec la position du personnage et l’ennemi. Il n’est pas nécessaire de rouvrir un projet enregistré."
    },
    "sourceRevision": "38bafe8aab3a967e1e85966d1d9001065fd1d6a9d000d843bf8e8ad5d2256f0f"
  },
  {
    "id": "mod-workflow-intro",
    "title": "Regarder le nom et la version du pack avant de jouer",
    "source": "## Trois renseignements avant l’installation {#learn}\n\nUn mod est un pack qui ajoute par exemple du terrain, des éléments visuels ou des sons. Une création peut dépendre d’un mod précis. Vérifiez d’abord la provenance du fichier, le nom du pack et sa version.\n\nDans « Gestion des mods » sur l’écran titre, choisissez « Vérifier et importer », puis le fichier .yuactionmod. Une fois activé, le pack rejoint les candidats du jeu. Si le jeu demande un autre pack, procurez-vous la version requise et vérifiez les instructions d’installation. Par exemple, un donjon créé et le matériau de son sol peuvent être répartis entre deux packs.\n\n## Lire l’état du fichier d’exercice {#try}\n\n[Installer le mod d’exercice](lesson:mod-workflow-intro). Ensuite, vérifiez le nom, la version et si le pack est prêt à servir. L’exercice fournit ses propres fichiers et son aventure. En cas de blocage pendant une installation ordinaire, consultez [Installer un mod et ses dépendances](article:mods#dependencies).",
    "search": [
      "gestion des mods",
      "pack",
      "version",
      "installation",
      "importation",
      ".yuactionmod",
      "activation"
    ],
    "practice": {
      "cases": [
        "Avant l’installation",
        "Installer le mod d’exercice"
      ],
      "fields": [
        "ID du pack",
        "Version",
        "Packs actifs"
      ],
      "question": "Après avoir installé le fichier d’exercice, où vérifier que le pack est utilisable ?",
      "choices": [
        "Dans le seul nom de fichier",
        "Dans la liste des packs actifs",
        "Dans le niveau du personnage"
      ],
      "correct": 1,
      "hint": "Après avoir choisi le fichier, regardez le résultat de la vérification et de l’activation.",
      "explanation": "Une fois le pack vérifié, retrouvez son ID et sa version dans la liste des packs actifs."
    },
    "sourceRevision": "a1ffe78c4a1d45980c8c65c45b3914382d6795665e7a55c848917c7b4784e60f"
  },
  {
    "id": "mod-workflow-use",
    "title": "Désactiver, remplacer ou supprimer",
    "source": "## Choisir l’action qui correspond au besoin {#learn}\n\nPour jouer temporairement sans un pack, utilisez « Désactiver ». Le fichier reste disponible pour une prochaine activation. Pour mettre à jour les mods actifs distribués, utilisez leur commande de mise à jour vers la dernière version. « Supprimer » retire le fichier que vous avez installé manuellement. Un autre pack peut en avoir besoin et empêcher sa suppression.\n\nPour modifier les mods au prochain lancement, programmez l’opération dans les actions au démarrage. Vous pouvez annuler l’opération si vous changez d’avis. Si le changement exige de supprimer une sauvegarde même s’il a été programmé, il s’arrête au démarrage et apparaît comme incomplet. Pour un changement immédiat, vérifiez les emplacements de reprise concernés avant de confirmer.\n\n## Vérifier ce qui se passe après l’annulation {#try}\n\n[Comparer les changements avec un mod d’exercice](lesson:mod-workflow-use). Comparez programmer, annuler et désactiver pour voir quand les packs actifs changent. Revenir au jeu de base désactive les mods ajoutés. Vérifiez séparément les packs conservés et la possibilité de reprendre une aventure. [Mods et données de reprise](article:mods#saves)",
    "search": [
      "mise à jour",
      "désactivation",
      "suppression",
      "programmation",
      "annulation",
      "jeu de base",
      "reprise"
    ],
    "practice": {
      "cases": [
        "Programmer le changement",
        "Annuler le changement prévu",
        "Désactiver un pack actif"
      ],
      "fields": [
        "Action au prochain lancement",
        "Packs actifs",
        "Packs conservés"
      ],
      "question": "Quelle action permet d’écarter un pack temporairement et de réutiliser la même version plus tard ?",
      "choices": [
        "Supprimer",
        "Désactiver",
        "Annuler le changement prévu"
      ],
      "correct": 1,
      "hint": "Le but est seulement d’écarter le pack pour le moment.",
      "explanation": "La désactivation retire le pack des candidats et conserve son fichier. La programmation concerne le prochain lancement."
    },
    "sourceRevision": "eff5b4c15f6d7ec910097adf82441e6673e1f4fc7115dfe66c07a3f0a90dee16"
  },
  {
    "id": "mod-workflow-analysis",
    "title": "Suivre les références entre deux versions qui se ressemblent",
    "source": "## Lire les flèches entre packs {#learn}\n\nSi le projet A utilise un matériau du pack de terrain B, tracez une flèche de A vers B. Ces relations forment un graphe de dépendances. Avec MOD 3.0, il faut respecter l’ID et la plage de versions, la règle export du pack qui expose le matériau et la règle allow du pack qui l’utilise. Une seule version d’un même ID peut être active à la fois.\n\nSi la version requise manque, examinez la plage acceptée par A puis ce que B exporte. Un cycle qui ramène au point de départ peut également empêcher le chargement dans le bon ordre. Si une dépendance facultative a un remplacement, ce dernier doit respecter les mêmes conditions d’utilisation.\n\n## Comparer deux états apparemment identiques {#try}\n\n[Comparer la version active du pack d’exercice](lesson:mod-workflow-analysis). Notez l’ID, la version et la combinaison active, puis comparez avant et après la mise à jour. Dans le jeu, lorsqu’une version est référencée par une reprise, lisez l’objet de la confirmation avant de retirer le pack. Une sauvegarde MME autonome bloque la modification d’un mod qu’elle référence.\n\nDeux fichiers du même nom et de la même version peuvent avoir un contenu différent. Une sauvegarde d’expédition identifie sa configuration avec les ID, les versions et des valeurs de vérification du contenu. Vérifiez aussi dans le jeu la version et les matériaux requis par un ancien format ou un projet exporté. [Vérifier l’installation](article:mods#dependencies)",
    "search": [
      "graphe de dépendances",
      "ID de pack",
      "export",
      "allow",
      "compatibilité",
      "cycle",
      "valeur de vérification"
    ],
    "practice": {
      "cases": [
        "Installer la première version",
        "Installer la nouvelle version"
      ],
      "fields": [
        "ID du pack",
        "Version",
        "Packs actifs"
      ],
      "question": "Quand la nouvelle version d’un ID est active, que devient l’ancienne ?",
      "choices": [
        "Les deux sont actives",
        "L’ancienne devient inactive",
        "L’ID de l’ancienne change"
      ],
      "correct": 1,
      "hint": "Une seule version par ID peut être active.",
      "explanation": "La nouvelle version retire l’ancienne de la configuration active. Consultez séparément les anciennes versions conservées."
    },
    "sourceRevision": "d722daecc1d88ce8545eb276da2a88618ab1792fdce8f0911c367adf8917cc4f"
  },
  {
    "id": "play-setup-intro",
    "title": "Trouver des commandes confortables et un texte lisible",
    "source": "## Faire un premier pas pour vérifier les réglages {#learn}\n\nAu clavier et à la souris, essayez les touches de déplacement et le pointeur. Sur écran tactile, utilisez le stick en bas à gauche, et à la manette le stick gauche. Changez ensuite d’arme, ouvrez le menu de pause et revenez au jeu. Les [commandes de base](article:basic-controls#move) indiquent les boutons par appareil.\n\nSi les lettres sont trop petites, réglez la taille du texte. Pour les boutons et les indications, réglez la taille de l’interface. Partez d’un volume bas, puis ajustez-le à votre goût. Pour reprendre une aventure, choisissez « Jouer » depuis l’écran titre, puis « Continuer » ou la reprise de votre mode.\n\n## Essayer les mêmes actions avec un autre appareil {#try}\n\n[Essayer les commandes de base](lesson:basic). Déplacez-vous, changez d’arme et mettez en pause avec votre méthode habituelle. Si vous avez un autre appareil, essayez d’y retrouver les mêmes actions. Avec un seul, il suffit de repérer comment avancer et revenir.",
    "search": [
      "clavier",
      "souris",
      "tactile",
      "manette",
      "taille du texte",
      "interface",
      "continuer"
    ],
    "sourceRevision": "4cc56e94c80bd58231723aeb0542b9b6023f83f588b6ca4de235994e9a6a2797"
  },
  {
    "id": "play-setup-use",
    "title": "Tirer automatiquement ou rejoindre le prochain ennemi ?",
    "source": "## Garder la main sur les actions que vous préférez {#learn}\n\nVous voulez choisir le chemin et laisser le jeu attaquer quand il peut toucher ? Essayez l’attaque automatique. Elle vise un ennemi à portée de l’arme et dans une ligne de tir dégagée. Le combat automatique peut en plus repérer un ennemi et s’en approcher. Le déplacement automatique se suspend pendant une direction manuelle, ce qui permet d’éviter un endroit par vous-même.\n\nLe mode du pointeur change le comportement lorsque vous indiquez un point à la souris ou au toucher. Si la visée est délicate à la manette, réglez l’aide à la visée du stick droit. Testez le réglage avec le mode d’entrée que vous utilisez d’habitude.\n\n## Choisir l’aide qui correspond à la situation {#try}\n\n[Comparer les aides aux commandes](lesson:play-setup-use). Pensez à un couloir étroit où vous choisissez vous-même le trajet et à une situation où vous le déléguez. Quel réglage convient à chacune ? Si vous entendez mal la musique ou repérez mal les indications à l’écran, ajustez un élément à la fois dans [les paramètres](article:settings#options).",
    "search": [
      "attaque automatique",
      "combat automatique",
      "mode du pointeur",
      "aide à la visée",
      "stick droit",
      "déplacement manuel"
    ],
    "practice": {
      "cases": [
        "Me déplacer et déléguer l’attaque",
        "Rejoindre automatiquement le prochain ennemi"
      ],
      "fields": [
        "Aide à l’attaque",
        "Aide au déplacement"
      ],
      "question": "Quelle aide attaque un ennemi à portée si vous choisissez vous-même votre destination ?",
      "choices": [
        "Attaque automatique",
        "Combat automatique",
        "Taille de l’interface"
      ],
      "correct": 0,
      "hint": "Faut-il que le jeu recherche l’ennemi et marche jusqu’à lui ?",
      "explanation": "L’attaque automatique vise un ennemi à portée et dans une ligne dégagée. Le combat automatique aide aussi au déplacement."
    },
    "sourceRevision": "d9bf782a8a72f9b023631803dba4cb5a92f405078639959f4ac75da5942ff2c7"
  },
  {
    "id": "play-setup-analysis",
    "title": "Trois pistes quand une ancienne partie ne s’ouvre plus",
    "source": "## Séparer l’aventure, les projets et l’appareil {#learn}\n\nImporter une sauvegarde d’aventure remplace à destination le personnage, les reprises de chaque mode et les paramètres. Exportez d’abord les aventures à conserver. Transférez les projets séparément avec .yuworld.json et ajoutez à nouveau les fichiers d’origine à la bibliothèque musicale de destination. Préparez aussi les bonnes versions des mods requis. [Transférer des sauvegardes](article:settings#saves)\n\nChaque mode sauvegarde ses aventures séparément. Si la version de mod requise par une sauvegarde MME autonome est indisponible, retirer une autre sauvegarde ne la fera pas revenir. Les modes traitent les anciens formats différemment. Avant d’isoler une sauvegarde, vérifiez comment récupérer les données d’origine.\n\n## Choisir une méthode de récupération {#try}\n\n[Tester l’importation avec les données d’exercice](lesson:play-setup-analysis). Comparez annuler et confirmer l’importation. Si l’aventure revient mais que la liste des créations est vide, consultez [la procédure pour les fichiers de projet](article:workshop#projects) avant de réimporter le fichier d’aventure.\n\nPour jouer hors ligne dans le navigateur, ouvrez d’abord le jeu en ligne et vérifiez les écrans ou mondes qui vous intéressent. Une mise à jour peut rester sur l’ancienne version si la connexion ou l’espace libre manque. Certains mondes et sons n’ont peut-être pas encore été téléchargés. Essayez un démarrage connecté, puis consultez [l’aide en cas de problème](article:troubleshooting#problems).",
    "search": [
      "JSON de sauvegarde",
      "export",
      "remplacement",
      "sauvegarde isolée",
      "hors ligne",
      "PWA",
      "espace libre"
    ],
    "practice": {
      "cases": [
        "Annuler la confirmation",
        "Confirmer l’importation"
      ],
      "fields": [
        "Niveau du personnage",
        "Données de reprise",
        "Projets conservés"
      ],
      "question": "Que deviennent les créations de Mes mondes quand on confirme l’importation du JSON d’aventure ?",
      "choices": [
        "Elles sont ajoutées avec l’aventure",
        "Il faut ouvrir à part le fichier de projet",
        "Elles sont ajoutées après deux confirmations"
      ],
      "correct": 1,
      "hint": "L’aventure et les projets modifiables sont enregistrés séparément.",
      "explanation": "Le JSON rétablit le personnage, l’aventure et les paramètres. Pour un projet, utilisez .yuworld.json."
    },
    "sourceRevision": "0c309356d92875114fba9a34c837fc56e52cce13428d50a6084d5281ad1b3385"
  },
  {
    "id": "math-log-intro",
    "title": "L’exposant compte les multiplications par 10",
    "source": "10, 100, 1 000. En partant de 1, chaque multiplication par 10 ajoute un zéro à droite. Écrire le nombre de multiplications en petit évite de recompter les zéros.\n\n## Combien de fois par 10 ? {#learn}\nMultiplier deux fois 1 par 10 donne 100, que l’on écrit 10². Le 2 en haut est l’exposant. Pour obtenir 1, on n’a encore multiplié par 10 aucune fois. Donc 10⁰ vaut 1.\n\nDans le jeu, la notation avec flèches peut afficher 10² sous la forme « 10↑2 ». La puissance de combat de niveau 1 vaut 100 J et s’affiche « 10↑2 J ». Le J accompagne cette valeur d’affichage. Les dégâts des attaques font l’objet d’un autre calcul.\n\n## Retrouver 100 {#try}\nDans [Lire à droite de la flèche](lesson:math-log-intro), comparez les deux écritures du niveau 1. Comptez d’abord sur vos doigts combien de fois on multiplie 1 par 10, puis choisissez le résultat.\n\nOn pourrait s’attendre à voir la puissance croître à chaque niveau. Dans le jeu, les niveaux 5 et 6 valent tous les deux 200 J. À l’écran, repérez séparément le niveau et l’exposant.",
    "search": [
      "puissance de combat",
      "exposant",
      "puissance de dix",
      "flèche",
      "100 J"
    ],
    "practice": {
      "cases": [
        "Niveau 1",
        "Niveau 5",
        "Niveau 6"
      ],
      "fields": [
        "Notation scientifique (J)",
        "Notation avec flèches (J)",
        "Logarithme décimal"
      ],
      "question": "Quelle valeur correspond à 10↑2 J au niveau 1 ?",
      "choices": [
        "20 J",
        "100 J",
        "1 000 J"
      ],
      "correct": 1,
      "hint": "Partez de 1 et ajoutez un zéro à chaque multiplication par 10.",
      "explanation": "1×10×10=100. Le 2 à droite indique deux multiplications par 10."
    },
    "sourceRevision": "e8252bb2d41d890a96b87cae5154a3c4e0f373f9fc22361dd0e5912724a238a1"
  },
  {
    "id": "math-log-use",
    "title": "Soustraire deux logarithmes pour comparer les valeurs",
    "source": "En divisant deux puissances de dix, on peut simplifier les facteurs 10 communs. Pour diviser dix mille par mille, nul besoin d’écrire tous les zéros.\n\n## Comparer dix mille et mille {#learn}\nÀ quelle puissance faut-il élever 10 pour obtenir un nombre positif ? L’exposant est le logarithme en base 10, ou logarithme décimal. Celui de mille vaut 3, celui de dix mille vaut 4. Comme 10⁴ ÷ 10³ = 10¹, dix mille vaut dix fois mille.\n\nPour deux nombres positifs A et B, le logarithme de A/B vaut celui de A moins celui de B. Une différence de 0 correspond à des valeurs égales. Une différence de 1 signifie un facteur 10 et une différence de 0,1 donne 10 à la puissance 0,1, soit environ 1,26.\n\n## Du niveau 11 au niveau 21 {#try}\nDans [Comparer deux puissances de combat](lesson:math-log-use), les deux niveaux donnent 1 000 J et 10 000 J. Déduisez le facteur de la différence de leurs logarithmes.\n\nUn facteur 10 représente 1 000 % de la valeur de départ. Pour exprimer l’augmentation, retranchez les 100 % de départ : la hausse est de 900 %. On utilise aussi le logarithme décimal pour [lire un rapport d’amplitudes en dB](article:eq-analysis#learn).",
    "search": [
      "logarithme décimal",
      "règles des exposants",
      "facteur",
      "pourcentage de hausse",
      "dB"
    ],
    "practice": {
      "cases": [
        "Niveau 11",
        "Niveau 21"
      ],
      "fields": [
        "Notation scientifique (J)",
        "Notation avec flèches (J)",
        "Logarithme décimal"
      ],
      "question": "Combien de fois la puissance du niveau 21 contient-elle celle du niveau 11 ?",
      "choices": [
        "Une fois",
        "Dix fois",
        "Cent fois"
      ],
      "correct": 1,
      "hint": "Soustrayez les deux logarithmes : vous obtenez l’exposant du rapport.",
      "explanation": "4−3=1. Le rapport vaut 10¹, soit dix."
    },
    "sourceRevision": "9645d9037bcc214d68af40a975962edde5c3dd9fd61fbdc39b41cb6927a6cb09"
  },
  {
    "id": "math-log-analysis",
    "title": "Comparer même au-delà de la plus grande valeur finie",
    "source": "Au niveau 3063, la puissance de combat affiche environ 1.58×10³⁰⁸ J. Au niveau 3064, elle affiche environ 2.00×10³⁰⁸ J. Les deux tiennent à l’écran. La limite de ce que le calculateur peut conserver comme valeur entière ou réelle se situe pourtant entre les deux.\n\n## Mettre le terme le plus grand en facteur {#learn}\nLe jeu peut conserver le total de très gros dégâts sous forme de logarithme décimal. Si les logarithmes de deux valeurs positives valent m et s avec m ≥ s, leur somme vaut 10^m × (1 + 10^(s−m)). Son logarithme vaut donc m + log₁₀(1 + 10^(s−m)). En sortant le plus grand terme, on limite la puissance dans la parenthèse à 1 au plus.\n\nDans un exemple construit, deux coups de 10¹⁵ donnent un logarithme de 15 + log₁₀(2) ≈ 15,30103 et un total affiché de 2.00×10¹⁵. Si on ajoute un coup de 1, le total mathématique est 2 000 000 000 000 001. La précision du logarithme stocké ne permet pas de distinguer cette unité et l’affichage reste identique. Le total des dégâts et la puissance de combat calculée à partir du niveau sont deux valeurs distinctes.\n\n## Quand peut-on retrouver la valeur ? {#try}\nDans [Repérer la limite de conversion](lesson:math-log-analysis), comparez les logarithmes 308,2 et 308,3. La plus grande valeur finie en virgule flottante binaire double précision vaut environ 1,79769×10³⁰⁸. Son logarithme est proche de 308,25472. Cherchez laquelle des deux puissances de dix dépasse cette limite.\n\nLa notation scientifique du jeu tire le coefficient et l’exposant du logarithme directement. Elle donne donc un affichage court au-delà de la limite de conversion. Pour étudier de petits écarts, considérez à la fois [l’arrondi de l’affichage](article:power-analysis#learn) et la précision du logarithme stocké.",
    "search": [
      "calcul logarithmique",
      "dépassement",
      "double précision",
      "virgule flottante",
      "dégâts cumulés",
      "addition"
    ],
    "practice": {
      "cases": [
        "Niveau 3063",
        "Niveau 3064"
      ],
      "fields": [
        "Logarithme décimal",
        "Notation scientifique (J)",
        "Conversion en valeur finie possible"
      ],
      "question": "Quelle valeur dépasse la limite de la double précision quand on la reconstitue ?",
      "choices": [
        "Le niveau 3063 seulement",
        "Le niveau 3064 seulement",
        "Les deux"
      ],
      "correct": 1,
      "hint": "Comparez chaque logarithme à la limite, environ 308,25472.",
      "explanation": "308,2 est sous la limite. 308,3 la dépasse."
    },
    "sourceRevision": "d73fb36f79ac822ab75ca3a042d793e3d9d2ede11c3c49188b3af502bb6a3141"
  },
  {
    "id": "math-towers-intro",
    "title": "Cent zéros en un mot",
    "source": "Un 1 suivi de cent zéros. Un zéro en trop ou en moins change tout le nombre. Pourtant, il existe un nom tout court pour cette valeur.\n\n## Qu’est-ce qu’un gogol ? {#learn}\n10¹⁰⁰, soit 1 multiplié cent fois par 10, s’appelle un gogol. En comptant le 1 en tête, il a 101 chiffres. Le nombre de chiffres donne sa longueur et l’exposant permet de l’écrire en peu de place.\n\n## Entre les niveaux 980 et 981 {#try}\n[Observer la puissance atteindre un gogol](lesson:math-towers-intro). Au niveau 980, elle est encore inférieure à 10¹⁰⁰. Au niveau 981, la notation scientifique affiche 1.00×10¹⁰⁰ J. En notation des grands nombres japonais, vous voyez « 1グーゴル J ».\n\nDistinguez le nombre de zéros du nombre total de chiffres. Dans 10³, ou 1 000, il y a trois zéros et quatre chiffres au total. Pour tester une valeur plus courte, revenez à [la comparaison d’un milliard](article:power-intro#learn).",
    "search": [
      "gogol",
      "10 puissance 100",
      "grands nombres",
      "notation japonaise",
      "101 chiffres"
    ],
    "practice": {
      "cases": [
        "Niveau 980",
        "Niveau 981"
      ],
      "fields": [
        "Notation scientifique (J)",
        "Grands nombres japonais (J)",
        "Chiffres de la partie entière"
      ],
      "question": "Combien de chiffres compte la partie entière de la puissance au niveau 981 ?",
      "choices": [
        "100 chiffres",
        "101 chiffres",
        "102 chiffres"
      ],
      "correct": 1,
      "hint": "L’exposant donne le nombre de zéros. Comptez aussi le 1 de tête.",
      "explanation": "Le 1 et les cent zéros forment 101 chiffres. C’est un gogol."
    },
    "sourceRevision": "8cbc84fca44a6d044b664263498a059159e3cf62dae37ca6f99da406da3edc9e"
  },
  {
    "id": "math-towers-use",
    "title": "Lire une tour de puissances par le sommet",
    "source": "Quatre 2 sont empilés dans une même expression. Par où commencer ? Les mêmes chiffres donnent des résultats bien différents selon les parenthèses.\n\n## Essayer les deux placements {#try}\n[Comparer les deux placements de parenthèses](lesson:math-towers-use). Calculez dans les deux sens et vérifiez le résultat. Lorsque vous avez trouvé celui qui vient d’un calcul depuis la droite, repérez « 2↑↑4 », la notation d’une tour de quatre 2.\n\nLa notation avec flèches de la puissance de combat affiche parfois un exposant décimal, comme « 10↑2.3 ». Le jeu présente ici un exposant réel arrondi. Les tours à exposants entiers suivent la convention indiquée ci-dessous.\n\n## Que change un regroupement par la droite ? {#learn}\nDans 2^(2^(2^2)), calculez d’abord 2^2 = 4, puis 2^4 = 16. Enfin, 2^16 vaut 65 536. Regroupé à gauche, ((2^2)^2)^2 vaut 256. Sans parenthèses, on lit une tour de puissances de la droite vers la gauche.\n\nUne flèche exprime une puissance, donc 10↑100 vaut 10¹⁰⁰. Le gogolplex vaut 10^(10^100). C’est le nombre obtenu en prenant le gogol comme exposant de 10.",
    "search": [
      "tour de puissances",
      "association à droite",
      "parenthèses",
      "flèche",
      "gogolplex",
      "exposant"
    ],
    "practice": {
      "cases": [
        "Regrouper par la gauche",
        "Regrouper par la droite"
      ],
      "fields": [
        "Valeur calculée",
        "Notation de tétration"
      ],
      "question": "Que valent quatre 2 empilés et regroupés par la droite ?",
      "choices": [
        "16",
        "256",
        "65 536"
      ],
      "correct": 2,
      "hint": "Commencez à droite : 2² vaut 4. Ce 4 devient l’exposant du 2 suivant.",
      "explanation": "2^(2^(2²))=2¹⁶=65 536. Avec les parenthèses à gauche, on obtient 256."
    },
    "sourceRevision": "4ae74476127b06e7768c758c60f983e834a6eb764af3456d004b067d0d2b9c39"
  },
  {
    "id": "math-towers-analysis",
    "title": "Combien de chiffres ajoute un étage à la tour ?",
    "source": "2↑↑4 vaut 65 536. Avec un étage de plus, 65 536 devient l’exposant. Calculons d’abord combien de chiffres il faudrait pour l’écrire en entier.\n\n## Ajouter une nouvelle base sous la tour {#learn}\nDéfinissons la tétration de hauteur entière pour une base entière b au moins égale à 2. À hauteur zéro, T(0)=1. Ajouter un étage donne T(n+1)=b^(T(n)). En base 2, la hauteur 3 vaut 16, la hauteur 4 vaut 65 536 et la hauteur 5 vaut 2^65536. Avec une flèche de plus, 2↑↑↑3=2↑↑(2↑↑2)=65 536. Pour 2↑↑↑4, on obtient 2↑↑65536, une expression que l’on garde sous forme symbolique.\n\nLe logarithme décimal de 2^65536 est 65 536×log₁₀(2), environ 19 728,3018. Pour compter les chiffres d’un entier positif, prenez la partie entière de son logarithme décimal et ajoutez 1. On obtient 19 729 chiffres.\n\n## Hauteurs entières et décimales {#try}\nDans [Vérifier le nombre de chiffres à hauteur 5](lesson:math-towers-analysis), la hauteur est obtenue d’après le logarithme. Examinez ensuite une valeur de 100, affichée « 2↑↑3.45 ». Elle est bien entre les hauteurs 3 et 4. La hauteur décimale vient de l’interpolation du jeu.\n\nLe jeu relie les hauteurs 0 et 1 par T(r)=1+r, puis prolonge avec T(h+1)=2^(T(h)). En remontant cette relation à l’envers, on retrouve une hauteur à partir d’une valeur. À hauteur 0,5, la valeur est 1,5. Si on remplaçait le premier segment par 1+r², les hauteurs entières resteraient identiques et celle de 0,5 donnerait 1,25. La convention aux hauteurs entières et le choix d’une interpolation décimale répondent à deux questions différentes.",
    "search": [
      "tétration",
      "flèches de Knuth",
      "hyperopération",
      "tour de puissances",
      "récurrence",
      "chiffres",
      "interpolation"
    ],
    "practice": {
      "cases": [
        "100",
        "2↑↑5"
      ],
      "fields": [
        "Notation de tétration",
        "Logarithme décimal",
        "Nombre de chiffres"
      ],
      "question": "Combien de chiffres compte 2↑↑5 en base dix ?",
      "choices": [
        "19 728 chiffres",
        "19 729 chiffres",
        "65 536 chiffres"
      ],
      "correct": 1,
      "hint": "2↑↑5 vaut 2 puissance 65 536. Ajoutez 1 à la partie entière du logarithme décimal.",
      "explanation": "65 536×log₁₀(2) ≈ 19 728,30. Il faut donc 19 729 chiffres."
    },
    "sourceRevision": "eb6179104f5e30f9bcdb58375e11cce438c8abf499b916f6ca5883e6f0421330"
  },
  {
    "id": "math-chance-intro",
    "title": "Un même tirage donne-t-il toujours les mêmes résultats ?",
    "source": "Tirez 16 fois parmi les mêmes candidats, avec les mêmes règles. Si vous recommencez avec une autre graine, obtiendrez-vous les mêmes quantités ? Avec 16 tirages, la comparaison se fait vite.\n\n## Comparer deux petites séries {#try}\nDans [Tirer 16 fois avec deux graines](lesson:math-chance-intro), gardez les mêmes poids et comparez 27 et 28. La recette sort 9 fois dans un cas et 14 dans l’autre. Les candidats et les règles sont les mêmes. La graine change la suite de nombres utilisée pour tirer.\n\nPour reproduire le résultat, sélectionnez la même graine. Quand on [recrée un labyrinthe à partir d’une graine](article:maze-intro#learn), on fixe aussi la valeur de départ et les conditions de génération.\n\n## Qu’est-ce qui a le plus de chances de sortir ? {#learn}\nDans l’exercice, le choix du terrain comporte un groupe « générateurs » et un groupe « recettes » de poids 2 et 6. Sur un total de 8, le groupe recettes reçoit une part de 6. À chaque tirage, sa probabilité vaut donc 6÷8, soit 75 %.\n\nCette part indique la chance de sortie pour un tirage. Pour savoir combien de recettes sont sorties en 16 tirages, comptez les résultats. Un poids nul exclut le groupe du tirage.",
    "search": [
      "probabilité",
      "proportion",
      "tirage",
      "hasard",
      "poids",
      "graine",
      "recette"
    ],
    "practice": {
      "cases": [
        "Graine 27",
        "Graine 28"
      ],
      "fields": [
        "Nombre de tirages",
        "Générateur 1",
        "Générateur 2",
        "Recette",
        "Probabilité théorique de la recette (%)"
      ],
      "question": "Sur ces 16 tirages, quelle graine a donné le plus de recettes ?",
      "choices": [
        "Graine 27",
        "Graine 28",
        "Le même nombre"
      ],
      "correct": 1,
      "hint": "Les poids sont identiques. Comparez les résultats dans la colonne recette.",
      "explanation": "La graine 27 donne 9 recettes et la 28 en donne 14. La même probabilité peut donner des nombres différents."
    },
    "sourceRevision": "285aef56269b0af97c492b194fe14ab3e521afc4f75093f1237fb4ed444edfdc"
  },
  {
    "id": "math-chance-use",
    "title": "Quelle part des chances revient à chaque candidat ?",
    "source": "Deux générateurs et une recette. Si vous comptez simplement ces trois candidats, vous pourriez prévoir une recette sur trois. Ce tirage choisit d’abord une catégorie.\n\n## Séparer les groupes et leurs candidats {#learn}\nAvec un poids de 2 pour les générateurs et de 6 pour la recette, les générateurs ensemble reçoivent 2÷8, soit 25 %, et la recette 6÷8, soit 75 %. Les deux générateurs se partagent leurs 25 % à égalité : 12,5 % chacun. Avec des poids de 4 et 4, chaque générateur reçoit 25 % et la recette 50 %.\n\nImaginons un score par tirage : 0 et 1 pour les générateurs, 6 pour la recette. Avec les poids 2 et 6, l’espérance vaut 0×0,125 + 1×0,125 + 6×0,75 = 4,625 points. C’est une moyenne à long terme. Un seul tirage donne 0, 1 ou 6 points.\n\n## Changer uniquement les poids {#try}\nDans [Tirer avec deux jeux de poids](lesson:math-chance-use), gardez les candidats et la graine, puis essayez 2 et 6, puis 4 et 4. Calculez d’abord la part théorique de la recette, puis comparez avec la fréquence observée. Le [réglage des poids en Jeu libre](article:free-play#generation) permet aussi d’ajuster les candidats individuellement.\n\nPour savoir ce qui se passe d’habitude, vous pouvez comparer moyenne et médiane. Dans 0, 1, 1, 2 et 12, la moyenne vaut 3,2 et la valeur centrale, la médiane, vaut 1. La moyenne intègre le gros résultat et permet de suivre le total. La médiane donne directement la valeur du milieu.",
    "search": [
      "tirage pondéré",
      "probabilité conditionnelle",
      "espérance",
      "moyenne",
      "médiane",
      "générateur",
      "recette"
    ],
    "practice": {
      "cases": [
        "Poids 2 et 6",
        "Poids 4 et 4"
      ],
      "fields": [
        "Nombre de tirages",
        "Générateur 1",
        "Générateur 2",
        "Recette",
        "Probabilité théorique de la recette (%)"
      ],
      "question": "Avec le poids 2 pour les générateurs et 6 pour la recette, quelle est la probabilité théorique de la recette ?",
      "choices": [
        "25 %",
        "50 %",
        "75 %"
      ],
      "correct": 2,
      "hint": "Divisez le poids de la recette par la somme des poids.",
      "explanation": "6÷(2+6)=0,75. La probabilité théorique est de 75 %."
    },
    "sourceRevision": "b8d76a4d70f79638e30890e03fe658dfd10a134c9e7ad876a1f156d5445fb0fa"
  },
  {
    "id": "math-chance-analysis",
    "title": "Sur 128 tirages, combien de recettes attendre ?",
    "source": "Avec les mêmes poids et 128 tirages, une graine donne 90 recettes et l’autre 101. Pour comparer ces nombres aux 96 prévus par le calcul, il est utile de connaître aussi la dispersion.\n\n## Estimer le nombre avec la loi binomiale {#learn}\nSupposons une probabilité de succès constante p et des tirages indépendants. La variable I vaut 1 en cas de succès et 0 sinon. Sa moyenne vaut p et sa variance p(1−p). I² donne le même résultat que I, d’où p−p² pour la variance. Le nombre K de succès en n tirages est la somme de ces variables. Avec l’indépendance, les variances s’ajoutent. On obtient une loi binomiale de moyenne np et de variance np(1−p).\n\nSi une recette compte comme succès, avec p=0,75 et n=128, la moyenne vaut 96 et la variance 24. L’écart type, racine carrée de la variance, vaut environ 4,90 tirages. Le mot « succès » désigne ce que l’on compte, sans préférence de terrain.\n\n## Allonger la série sans modifier les poids {#try}\nDans [Comparer des séries de 16 et 128 tirages](lesson:math-chance-analysis), essayez les graines 27 et 28. Avec la même graine, la suite de 16 est le début de celle de 128. Calculez la moyenne pour les poids 2 et 6, puis regardez de combien chaque résultat s’en écarte.\n\nLe jeu utilise un hasard simulé déterminé par la graine. L’indépendance du modèle et la dispersion observée avec deux graines sont deux types de résultats. Noter le choix des graines et la taille des séries aide à examiner les écarts.",
    "search": [
      "loi binomiale",
      "espérance",
      "écart type",
      "variance",
      "pseudo-aléatoire",
      "essais",
      "observations"
    ],
    "practice": {
      "cases": [
        "Graine 27, 16 tirages",
        "Graine 27, 128 tirages",
        "Graine 28, 128 tirages"
      ],
      "fields": [
        "Nombre de tirages",
        "Générateur 1",
        "Générateur 2",
        "Recette",
        "Probabilité théorique de la recette (%)"
      ],
      "question": "Combien de recettes attend-on sur 128 tirages avec une probabilité de 75 % ?",
      "choices": [
        "90 recettes",
        "96 recettes",
        "101 recettes"
      ],
      "correct": 1,
      "hint": "Multipliez 128 par la probabilité d’un tirage, écrite comme nombre décimal.",
      "explanation": "128×0,75=96. Les 90 et 101 recettes sont les résultats réellement observés avec les deux graines."
    },
    "sourceRevision": "af893700df14d4b124695cb04a7fcd3f3dcb5da79086440adf4261c7d5d02ede"
  },
  {
    "id": "math-combinations-intro",
    "title": "Combiner trois modificateurs pour fixer le niveau du donjon",
    "source": "Dans BlockDim, on choisit une dimension et trois blocs. Remplacer un seul bloc peut changer le niveau du donjon. Essayez de prévoir ce qui arrivera avant de partir.\n\n## Ajouter les modificateurs au niveau de base {#learn}\nLa dimension A de l’exercice a un niveau de base de 1. Avec les modificateurs 20, 10 et 18 et NESTED à 1, on obtient 1+20+10+18, soit 49. En remplaçant celui du milieu par 12, on ajoute 2 et on arrive à 51.\n\nNESTED commence à 1. On ajoute 2 600 par niveau de NESTED au-dessus de 1. Avec la même combinaison et NESTED 2, on atteint 2 651. Si la somme du niveau de base et des modificateurs tombe en dessous de 1, le niveau vaut 1.\n\n## Remplacer uniquement le bloc du milieu {#try}\nDans [Changer un modificateur de bloc](lesson:math-combinations-intro), gardez la dimension et les blocs des deux extrémités. Comparez 10 et 12 au milieu. À NESTED 1, vérifiez le niveau obtenu avec 12.\n\nLa [combinaison de BlockDim](article:block-dim#dimensions) peut aussi modifier la profondeur et le terrain. Commencez par regarder le niveau seul pour suivre l’effet de chaque modificateur.",
    "search": [
      "BlockDim",
      "combinaison",
      "modificateur",
      "dimension",
      "niveau de base",
      "NESTED"
    ],
    "practice": {
      "cases": [
        "Modificateur central 10",
        "Modificateur central 12"
      ],
      "fields": [
        "Niveau à NESTED 1",
        "Niveau à NESTED 2"
      ],
      "question": "À NESTED 1, quel niveau donne le modificateur central de 12 ?",
      "choices": [
        "Niveau 49",
        "Niveau 51",
        "Niveau 2 651"
      ],
      "correct": 1,
      "hint": "Ajoutez 20, 12 et 18 au niveau de base 1 de la dimension A.",
      "explanation": "1+20+12+18=51. À NESTED 2 on ajoute 2 600."
    },
    "sourceRevision": "2b2efa130501f5137cf2faadf038020f3be99a833142a962d26f676aa67e29d0"
  },
  {
    "id": "math-combinations-use",
    "title": "Compter toutes les combinaisons possibles",
    "source": "Trois candidats dans le premier champ, deux dans le deuxième, trois dans le troisième. Avant de tout lister, gardez un candidat du premier champ et comptez les choix qui restent.\n\n## À chaque choix, de nouvelles branches {#learn}\nPour un choix fixé dans le premier champ, chacun des 2 choix du deuxième se combine avec chacun des 3 du troisième : 2×3, soit 6. En prenant les trois choix du premier, on obtient 3×6=18. Lorsque le nombre de choix suivants est toujours le même, on peut multiplier les nombres de candidats des champs.\n\nDans le premier champ de l’exercice, deux blocs ont le modificateur 20. Ils comptent comme deux choix distincts même si leur niveau final peut être identique.\n\n## Compter les choix et les résultats séparément {#try}\nDans [Compter les combinaisons des trois champs](lesson:math-combinations-use), vérifiez les nombres de candidats. Combien de façons de choisir un bloc par champ ? Si vous comptez les niveaux finaux différents, regroupez les résultats identiques.\n\nLe choix de la mesure compte aussi dans un labyrinthe. Pour un écart de 3 cases d’un côté et de 4 de l’autre, la distance en ligne droite est 5 d’après le théorème de Pythagore. Sans mur et avec des déplacements dans les quatre directions, il faut 3+4, soit 7 pas. Dans [le plus court chemin d’un labyrinthe](article:maze-use#learn), les murs interviennent aussi. À l’épée, on vérifie la distance, un angle de 60° de chaque côté de l’axe et la présence de murs.",
    "search": [
      "principe multiplicatif",
      "produit cartésien",
      "combinaisons",
      "candidats",
      "Pythagore",
      "distance",
      "angle",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Compter les candidats"
      ],
      "fields": [
        "Candidats du premier champ",
        "Candidats du deuxième champ",
        "Candidats du troisième champ",
        "Nombre de combinaisons"
      ],
      "question": "Combien de possibilités si vous choisissez un bloc par champ ?",
      "choices": [
        "8 possibilités",
        "12 possibilités",
        "18 possibilités"
      ],
      "correct": 2,
      "hint": "Comptez séparément les deux candidats au modificateur 20.",
      "explanation": "Pour chaque candidat du premier champ, il y a 2×3 choix. Au total, 3×2×3=18."
    },
    "sourceRevision": "1e399a854fbbe229e5215fe594af39fda52c4a940815b34278692620dc6d8c1c"
  },
  {
    "id": "math-combinations-analysis",
    "title": "Trouver la combinaison la plus proche du niveau 50",
    "source": "Vous visez le niveau 50. Dans la dimension A d’exercice, les candidats les plus proches sont 49 et 51. Mesurés par le nombre de niveaux qui les sépare de la cible, ils sont à égalité.\n\n## Trier les sommes des deux derniers champs {#learn}\nLe tirage adapté au niveau fixe d’abord NESTED et la tranche de dimension d’après le niveau actuel. Il retranche le niveau de base de la dimension et la contribution de NESTED pour obtenir la cible des trois modificateurs.\n\nEnsuite, il trie les sommes des deuxième et troisième champs. Après avoir retranché le premier modificateur, la cible restante tombe quelque part dans cette liste. Examinez les deux valeurs qui l’encadrent, ou une seule à une extrémité. Répéter cette comparaison pour chaque premier modificateur suffit à conserver le plus petit écart sans énumérer tous les triplets.\n\nDans l’exercice, les sommes distinctes sont 18, 20, 28, 30 et 32. En retirant 1 et 20 de la cible 50, on obtient 29 : comparez 28 et 30. Une recherche dichotomique divise la zone à inspecter par deux à chaque étape pour trouver le point d’insertion et ses voisins.\n\n## Égalité et solutions hors de la tranche {#try}\nDans [Chercher le plus petit écart dans une dimension](lesson:math-combinations-analysis), visez le niveau 50. Parmi les 18 combinaisons, aucune ne donne 50. Deux donnent 49 et quatre donnent 51. En changeant la valeur du tirage, le niveau choisi peut varier. Les deux écarts absolus valent 1. Le jeu donne un poids qui tient compte du nombre de combinaisons portant les mêmes modificateurs.\n\nPour mesurer l’effet de la contrainte, prenez deux dimensions de base 1 et 101 et les seuls modificateurs −1, 0 et 0. Au niveau 100, la tranche fixe la dimension A et donne 1 après application du minimum. Avec B choisie à la main, on obtient 100. Le tirage au niveau cherche donc dans la tranche choisie, avec ses contraintes.",
    "search": [
      "optimisation sous contrainte",
      "recherche dichotomique",
      "somme de paires",
      "écart absolu",
      "niveau actuel",
      "égalité",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Valeur de tirage 0",
        "Valeur de tirage 0,75"
      ],
      "fields": [
        "Niveau choisi",
        "Écart à la cible",
        "Écart absolu"
      ],
      "question": "Quel est le plus petit écart absolu au niveau 50 dans la dimension fixée ?",
      "choices": [
        "0",
        "1",
        "2"
      ],
      "correct": 1,
      "hint": "Comptez seulement la distance à la cible, que le niveau soit au-dessus ou en dessous.",
      "explanation": "49 et 51 sont tous deux à un niveau de la cible. Aucune combinaison de cette dimension ne donne 50."
    },
    "sourceRevision": "59b8a057cac7617d0c8bc58232ab7c9d9f22bfa8157519afe38ff6ccd2d2676e"
  },
  {
    "id": "audio-wave-intro",
    "title": "Compter les oscillations pour lire la hauteur d’un son",
    "source": "## Deux sons de même durée {#try}\n\nSi vous écoutez, baissez d’abord le volume de l’appareil. Arrêtez si le son vous gêne. Vous pouvez comparer les formes des ondes sans lancer la lecture.\n\nLe son grave et le son aigu ont la même durée. Pour lequel la distance entre deux crêtes est-elle la plus courte ? Comparez d’abord le même intervalle de chaque forme d’onde.\n\n[Comparer deux ondes](lesson:audio-wave-intro)\n\n## Combien d’oscillations par seconde ? {#learn}\n\nPincez un élastique et il oscille autour de sa position de repos. Les vibrations d’un instrument ou d’un haut-parleur se propagent aussi dans l’air jusqu’à l’oreille. Le nombre d’oscillations par seconde est la fréquence, en hertz (Hz).\n\nIci, le son grave est à 500 Hz et l’aigu à 1 000 Hz. L’aigu oscille deux fois plus dans le même temps. Le rapport de fréquences de deux à un correspond à une octave. La hauteur de l’onde est son amplitude, qui peut changer sans modifier la fréquence.",
    "search": [
      "hauteur",
      "fréquence",
      "hertz",
      "vibration",
      "octave",
      "sinusoïde"
    ],
    "practice": {
      "cases": [
        "500 Hz",
        "1 000 Hz"
      ],
      "fields": [
        "Fréquence (Hz)",
        "Période (ms)",
        "Forme d’onde (amplitude de −0,12 à +0,12)"
      ]
    },
    "sourceRevision": "38b0440218c5c595acea703c15090275595f50cd4050489c35ebee5b26f39866"
  },
  {
    "id": "audio-wave-use",
    "title": "Pourquoi deux instruments à la même hauteur sonnent différemment",
    "source": "## Les ondes qui se superposent dans un son {#learn}\n\nÀ la même hauteur, on distingue tout de même une flûte d’un instrument à cordes. Le timbre dépend notamment des composantes de fréquence qui se mélangent et de leurs amplitudes.\n\nAjoutons des ondes de 1 000 Hz et 1 500 Hz à une onde de 500 Hz. 500 Hz est la fréquence fondamentale. Les deux autres sont des harmoniques, avec des fréquences deux et trois fois plus élevées. L’onde combinée reprend la même forme à chaque période de 500 Hz. Le timbre dépend aussi de la façon dont le son démarre.\n\nUn son numérique consiste en mesures de l’onde à intervalles réguliers. On choisit les instants par échantillonnage et on arrondit les hauteurs mesurées à des valeurs enregistrables par quantification.\n\n## Changer le son en gardant 500 Hz {#try}\n\nSi vous écoutez, baissez d’abord le volume de l’appareil. Sur le graphique, suivez le 500 Hz et les deux autres fréquences. Après l’ajout des harmoniques, comment changent les indices de hauteur et la forme d’onde ? Le niveau global du signal peut aussi changer. Vous êtes libre de noter le son que vous préférez.\n\n[Comparer l’onde avec et sans harmoniques](lesson:audio-wave-use)\n[Mesurer des composantes de fréquence](article:eq-analysis#learn)",
    "search": [
      "harmoniques",
      "fondamentale",
      "timbre",
      "spectre",
      "échantillonnage",
      "quantification"
    ],
    "practice": {
      "cases": [
        "Onde fondamentale",
        "Onde avec harmoniques"
      ],
      "fields": [
        "Fondamentale (Hz)",
        "Amplitude à 500 Hz",
        "Amplitude à 1 000 Hz",
        "Amplitude à 1 500 Hz",
        "Forme d’onde (amplitude de −0,12 à +0,12)"
      ],
      "question": "Qu’est-ce qui est identique avant et après l’ajout d’harmoniques ?",
      "choices": [
        "Fréquence fondamentale",
        "Toutes les fréquences",
        "Forme de l’onde"
      ],
      "correct": 0,
      "hint": "Regardez la valeur à 500 Hz puis celles à 1 000 et 1 500 Hz.",
      "explanation": "La fondamentale est à 500 Hz dans les deux cas. Les harmoniques changent la forme de l’onde."
    },
    "sourceRevision": "b41b1ae8a8d00e01b51a015af789fb5a1d2a936c293ad174c5889c95605ebca4"
  },
  {
    "id": "audio-wave-analysis",
    "title": "Peut-on retrouver la fréquence d’après les seuls échantillons ?",
    "source": "## En inversant le signe, les points se superposent {#try}\n\nÉchantillonnez une sinusoïde à 30 kHz à la fréquence de 48 kHz. D’après les seuls échantillons, on croirait voir une autre fréquence. Comparez les graphiques à 30 kHz et 18 kHz sur le même intervalle. Le trait représente l’onde continue et les points marquent les échantillons. À chaque instant échantillonné, les points se reflètent de part et d’autre de l’axe horizontal. L’expérience reste silencieuse.\n\n[Examiner une fréquence repliée](lesson:audio-wave-analysis)\n\n## Ce que 48 000 mesures par seconde ne saisissent pas {#learn}\n\nAvec 48 000 mesures par seconde, l’échantillon n est pris à n/48000 seconde. Comme 30 000 = 48 000−18 000, sin(2π×30000n/48000) s’écrit sin(2πn−2π×18000n/48000). Pour n entier, cela vaut −sin(2π×18000n/48000). En examinant la magnitude, les deux apparaissent sous la forme d’une composante à 18 kHz.\n\nCe changement apparent de fréquence lors de l’échantillonnage est le repliement de spectre, ou aliasing. La fréquence de Nyquist est la moitié de la fréquence d’échantillonnage, ici 24 kHz. À l’enregistrement, un filtre atténue les composantes au-delà de la limite avant de prélever les échantillons. Cette limite de mesure est distincte de la plage audible.",
    "search": [
      "repliement",
      "aliasing",
      "Nyquist",
      "échantillonnage",
      "Fourier",
      "30 kHz",
      "18 kHz"
    ],
    "practice": {
      "cases": [
        "Échantillonner 30 kHz",
        "Comparer à l’onde de 18 kHz"
      ],
      "fields": [
        "Fréquence lue dans les échantillons (Hz)",
        "Écart maximal après inversion du signe",
        "Sinusoïde et points d’échantillonnage"
      ],
      "question": "À quelle fréquence se replie 30 kHz lorsqu’on échantillonne à 48 kHz ?",
      "choices": [
        "6 kHz",
        "18 kHz",
        "24 kHz"
      ],
      "correct": 1,
      "hint": "Réécrivez 30 000 sous la forme 48 000−18 000. Que reste-t-il aux instants d’échantillonnage ?",
      "explanation": "Les échantillons à 30 kHz coïncident avec ceux d’une sinusoïde à 18 kHz dont on inverse le signe."
    },
    "sourceRevision": "81d9641fddbe86b8478ba50c8d5d78a268364e55cbf8fbba33ad1bae7a6182bb"
  },
  {
    "id": "audio-level-intro",
    "title": "Comment le son change si l’onde grandit",
    "source": "## Comparer la taille des ondes {#try}\n\nBaissez le volume de l’appareil avant d’écouter. Arrêtez si le son vous gêne. Vous pouvez comparer les formes d’onde ou les chiffres sans lancer la lecture.\n\nLes deux sons courts ont la même hauteur, 1 000 Hz. Comparez les graphiques à la même échelle. Les crêtes arrivent au même instant, mais l’une est plus haute.\n\n[Observer le niveau sur la forme d’onde](lesson:audio-level-intro)\n\n## De la hauteur de l’onde au volume {#learn}\n\nL’amplitude indique de combien l’onde s’éloigne de sa position de référence. Ici les amplitudes sont 0,05 et 0,10. Le second signal est plus grand, ce qui peut se remarquer à l’écoute quand la fréquence reste identique.\n\nPour baisser uniquement la musique, utilisez le volume du lecteur. Pour réduire aussi les effets de l’aventure, utilisez le volume général. [Commandes du lecteur](article:music#player) · [Réglages de volume](article:settings#options)",
    "search": [
      "amplitude",
      "volume",
      "forme d’onde",
      "son faible",
      "crête",
      "écoute"
    ],
    "practice": {
      "cases": [
        "Amplitude 0,05",
        "Amplitude 0,10"
      ],
      "fields": [
        "Fréquence (Hz)",
        "Amplitude maximale de l’onde",
        "Forme d’onde (amplitude de −0,12 à +0,12)"
      ]
    },
    "sourceRevision": "65b2ca6a4398c3dc2e176cfcdb36c44f6f5dba31ca52335cf01c8464f0b0c20e"
  },
  {
    "id": "audio-level-use",
    "title": "Combien de décibels quand l’amplitude double ?",
    "source": "## Comparer les crêtes d’une même onde {#try}\n\nAvec le son de 1 000 Hz, comparez 0,10 à l’amplitude de référence 0,05. Lisez les crêtes et calculez le rapport. Si vous écoutez aussi, commencez par baisser le volume de l’appareil.\n\n[Mesurer le rapport de deux amplitudes](lesson:audio-level-use)\n\n## D’où viennent 6 dB et 3 dB ? {#learn}\n\nPour exprimer un rapport en décibels (dB), identifiez la référence et la quantité comparée. Le rapport des amplitudes vaut 0,10 ÷ 0,05 = 2. On obtient 20 × log₁₀(2) ≒ 6,02 dB. Le signe positif indique que l’amplitude dépasse la référence.\n\nPour des ondes acoustiques de même forme dans le même milieu, l’intensité est proportionnelle au carré de l’amplitude de pression. Doubler l’amplitude quadruple l’intensité : 10 × log₁₀(4) ≒ 6,02 dB. En doublant seulement l’intensité, on obtient 10 × log₁₀(2) ≒ 3,01 dB.\n\nDans le menu de pause, les réglages de musique du jeu ou de l’utilisateur permettent de baisser le son ou d’arrêter la lecture. Observez séparément le son que l’on entend et la position dans le morceau. [Réglages de volume et de pause](article:settings#options)",
    "search": [
      "décibels",
      "dB",
      "rapport d’amplitudes",
      "rapport d’intensités",
      "maximum",
      "atténuation"
    ],
    "practice": {
      "cases": [
        "Amplitude 0,05",
        "Amplitude 0,10"
      ],
      "fields": [
        "Amplitude du signal d’origine",
        "Écart à la référence (dB)",
        "Forme d’onde (amplitude de −0,12 à +0,12)"
      ],
      "question": "Avec 0,05 comme référence, de combien de dB l’amplitude 0,10 est-elle plus grande ?",
      "choices": [
        "+3,01 dB",
        "+6,02 dB",
        "−6,02 dB"
      ],
      "correct": 1,
      "hint": "Calculez le rapport d’amplitudes et multipliez son logarithme décimal par 20.",
      "explanation": "Le rapport vaut 2. 20 × log₁₀(2) ≒ 6,02 dB."
    },
    "sourceRevision": "dff10d92453ce53261e1b684805522a33f3686262f0c70364be22fd361d12820"
  },
  {
    "id": "audio-level-analysis",
    "title": "Un niveau numérique donne-t-il la pression au niveau de l’oreille ?",
    "source": "## Les décibels n’ont pas tous la même référence {#learn}\n\nLa crête d’échantillon est l’échantillon de plus grande amplitude absolue. Avec 1 comme référence, une crête de 0,10 vaut 20 × log₁₀(0,10) = −20 dBFS. Les dBFS se réfèrent à l’amplitude maximale du signal numérique, dite pleine échelle. Pour la pression acoustique au niveau de l’oreille, les dB SPL utilisent dans l’air une référence de 20 µPa. Les LUFS mesurent la sonie numérique d’après une pondération des fréquences et une durée de mesure.\n\nPour un même fichier, changer de matériel ou de volume change la pression atteignant l’oreille. Pour l’estimer à partir d’un signal numérique, il faut connaître les conditions de restitution et le point où l’on mesure.\n\n## Examiner une onde dont le sommet est plat {#try}\n\nDans un exemple schématique, on borne une onde d’amplitude 0,12 à ±0,10. Comparez les deux formes et localisez les zones aplaties. C’est l’écrêtage. Il peut produire des composantes qui n’existaient pas dans l’onde d’origine. On examine cette onde sans la diffuser.\n\n[Examiner les limites de l’onde et les unités](lesson:audio-level-analysis)\n[Une crête entre les échantillons](article:audio-dynamics-analysis#learn)",
    "search": [
      "dBFS",
      "dB SPL",
      "LUFS",
      "écrêtage",
      "pression acoustique",
      "sonie",
      "crête"
    ],
    "practice": {
      "cases": [
        "Forme d’onde d’origine",
        "Schéma écrêté à ±0,10"
      ],
      "fields": [
        "Amplitude maximale de l’onde",
        "Crête d’échantillon (dBFS)",
        "Forme d’onde (amplitude de −0,12 à +0,12)"
      ],
      "question": "−20 dBFS suffit-il pour connaître les dB SPL au niveau de l’oreille ?",
      "choices": [
        "Il faut le matériel et le point de mesure",
        "Toujours −20 dB SPL",
        "Toujours 20 dB SPL"
      ],
      "correct": 0,
      "hint": "Avec le même signal, que change le réglage de volume de l’appareil ?",
      "explanation": "Les dBFS sont référencés à la pleine échelle. La pression acoustique dépend du matériel, du volume et du point de mesure."
    },
    "sourceRevision": "0ad2c0de41c3fdcda18f0813967eb63d6cd83789fd6cd01810d6b0f4ee0472b3"
  },
  {
    "id": "audio-deesser-intro",
    "title": "Repérer un aigu qui ressort un instant",
    "source": "## L’instant où l’aigu prend le dessus {#try}\n\nBaissez le volume de l’appareil avant la lecture. Arrêtez si le son vous gêne. Vous pouvez aussi regarder sans écouter comment varie la composante aiguë.\n\nUn son grave se prolonge et un aigu s’y superpose brièvement. Activez ou non le traitement et repérez où apparaît la différence. En séparant les deux composantes, vous verrez que le grave reste présent.\n\n[Comparer l’aigu avant et après traitement](lesson:audio-deesser-intro)\n\n## Adoucir les « s » du chant {#learn}\n\nDans une voix chantée, un « s » ou un « ch » peut ressortir. Ce sont des sibilantes. Le déesseur atténue une bande aiguë ciblée quand elle devient dominante. Le son synthétique de l’exercice sert à observer un aigu bref au milieu d’un grave.\n\nDans le jeu, le déesseur est dans les réglages du son du lecteur. Si le problème ne dure qu’un instant, repérez la bande et le moment concernés avant de baisser tout le morceau. [Réglages du son du lecteur](article:music#effects)",
    "search": [
      "déesseur",
      "sibilantes",
      "aigu",
      "écoute",
      "bande de fréquences"
    ],
    "practice": {
      "cases": [
        "Sans traitement",
        "Avec déesseur"
      ],
      "fields": [
        "Variation à 650 Hz (dB)",
        "Variation à 6 500 Hz (dB)"
      ]
    },
    "sourceRevision": "311acebfaf52fe6fcc2876f9efc529dfb225942999c87b8beea1f795eb2fee9e"
  },
  {
    "id": "audio-deesser-use",
    "title": "Atténuer l’aigu lorsqu’il apparaît",
    "source": "## Choisir quand le traitement agit {#learn}\n\nSi une bande est forte tout le long du morceau, on peut la baisser avec l’égaliseur. Si seuls quelques instants gênent, un déesseur peut agir quand l’énergie augmente dans la bande ciblée.\n\nChoisissez la fréquence à détecter, le seuil où le traitement démarre et la réduction maximale. Un seuil plus bas réagit à des sons plus faibles. En baissant le mixage, on mélange davantage de signal d’origine. Les aigus peuvent avoir leur place dans un morceau : la réduction la plus agréable dépend de ce que vous écoutez.\n\n## Vérifier que le grave reste présent {#try}\n\nSi vous voulez écouter, baissez d’abord le volume de l’appareil. Le son d’exercice superpose à un son de 650 Hz deux aigus à 6 500 Hz de durées différentes. Gardez le dé-esseur actif et faites passer le seuil de −27 dB à −20 dB. Les valeurs indiquent l’écart avec le signal sans traitement pendant l’aigu le plus long. Regardez ce qui change dans l’aigu et dans le grave. À l’écoute, vous pouvez choisir le réglage qui vous plaît.\n\n[Vérifier l’atténuation dans la bande cible](lesson:audio-deesser-use)\n[Comparer la largeur de l’égaliseur](article:eq-use#learn)",
    "search": [
      "déesseur",
      "EQ",
      "bande",
      "seuil",
      "réduction maximale",
      "mixage"
    ],
    "practice": {
      "cases": [
        "Seuil à −27 dB",
        "Seuil à −20 dB"
      ],
      "fields": [
        "Variation à 650 Hz (dB)",
        "Variation à 6 500 Hz (dB)"
      ],
      "question": "Quel seuil atténue davantage la composante à 6 500 Hz ?",
      "choices": [
        "Seuil à −27 dB",
        "Seuil à −20 dB",
        "Les deux donnent le même résultat"
      ],
      "correct": 0,
      "hint": "Cherchez la variation la plus négative à 6 500 Hz.",
      "explanation": "Avec le seuil à −27 dB, la composante à 6 500 Hz baisse d’environ 6 dB. À −20 dB, elle baisse d’environ 2,55 dB. Dans les deux cas, la variation à 650 Hz reste de l’ordre de 0,01 dB ou moins."
    },
    "sourceRevision": "a17a1f432f56f6bab8e633588c8061d694533cfe0af60bf8be1120bfbff142fc"
  },
  {
    "id": "audio-deesser-analysis",
    "title": "La durée d’un aigu change son atténuation",
    "source": "## De la détection à la réduction {#learn}\n\nLe déesseur du jeu isole d’abord la bande visée et suit l’évolution de son niveau. Ce niveau lissé est l’enveloppe. Quand le niveau détecté dépasse le seuil, la réduction demandée vaut « dépassement × (1−1/ratio) », jusqu’à la réduction maximale. Avec un niveau de −16 dB, un seuil de −27 dB, un ratio de 4:1 et un maximum de 6 dB, on calcule 11 × (1−1/4) = 8,25 dB. La demande est donc limitée à 6 dB.\n\nLa réduction augmente pendant le temps d’attaque et revient progressivement pendant le relâchement lorsque le niveau baisse. Le traitement dynamique du jeu pilote un filtre en cloche près de la bande visée. D’autres déesseurs réduisent tout le signal à la détection ou séparent les bandes pour n’en réduire qu’une. Si l’appareil ne prend pas en charge le traitement dynamique, le jeu applique une correction de bande statique.\n\n## Comparer un aigu long et un aigu bref {#try}\n\nDans les deux sons d’exercice, un aigu de 6 500 Hz de même amplitude maximale se superpose à un son grave de 650 Hz. L’aigu de 300 ms commence 450 ms après le début du signal, avec une montée et une descente de 10 ms chacune. L’aigu de 10 ms commence à 960 ms, avec une montée et une descente de 2 ms chacune. Sélectionnez l’une des durées pour mesurer en silence les amplitudes avant et après traitement et lire leur variation.\n\nPour écouter, baissez d’abord le volume de votre appareil, puis comparez « Écouter avant traitement » et « Écouter après traitement ». Vous pouvez interrompre l’écoute avec « Arrêter ». Le traitement réduit l’aigu long d’environ 6 dB et l’aigu bref isolé d’environ 0,41 dB. Sur un son aussi bref, la différence est difficile à entendre. Regardez aussi la mesure à 6 500 Hz. Juste après un aigu long, l’atténuation peut persister et réduire davantage le suivant.\n\n[Mesurer et écouter deux durées](lesson:audio-deesser-analysis)",
    "search": [
      "enveloppe",
      "attaque",
      "relâchement",
      "ratio",
      "plage",
      "réduction de gain",
      "bandes séparées"
    ],
    "practice": {
      "cases": [
        "Aigu de 300 ms",
        "Aigu de 10 ms"
      ],
      "fields": [
        "Amplitude avant traitement",
        "Amplitude après traitement",
        "Variation à 6 500 Hz (dB)"
      ],
      "question": "Sans réduction héritée d’un son précédent, quel aigu est le plus atténué ?",
      "choices": [
        "Aigu de 300 ms",
        "Aigu de 10 ms",
        "Les deux autant"
      ],
      "correct": 0,
      "hint": "L’attaque est le temps de montée de la réduction. Comparez la variation à 6 500 Hz dans les deux résultats.",
      "explanation": "L’aigu long approche la réduction maximale. L’aigu bref se termine avant."
    },
    "sourceRevision": "48c8a2c9eacc1dea50b8442016c2f143c365df30f10214689a7f31093b5be368"
  },
  {
    "id": "audio-dynamics-intro",
    "title": "Le volume change-t-il entre deux morceaux ou en plein morceau ?",
    "source": "## Distinguer trois situations {#learn}\n\nLe morceau précédent était discret, mais le suivant paraît fort dès la première note. Pour les écarts entre morceaux, on peut mesurer chaque morceau dans son ensemble et appliquer une correction fixe de volume.\n\nPour les passages calmes et forts d’un même morceau, le niveleur ajuste le volume en cours de lecture. Le limiteur maintient les pics brefs sous la limite réglée. Choisissez le traitement selon le moment où le son devient fort.\n\nUn compresseur freine la montée du niveau sonore au-delà d’un seuil. Dans un exemple simple avec un ratio de 4 pour 1, un signal qui dépasse le seuil de 4 dB à l’entrée ne le dépasse plus que de 1 dB à la sortie. Quand on active le limiteur du jeu, un compresseur Web Audio travaille avec la protection contre les crêtes du jeu. Le niveleur règle le volume en cours de lecture, séparément. Ces deux réglages sont facultatifs.\n\n## Observer les écarts de niveau {#try}\n\nLes crêtes sont mesurées sans son. Sélectionnez chaque cas et comparez les deux valeurs affichées. Observez l’écart entre deux extraits, entre les deux moitiés du même signal, puis avant et après le traitement d’une crête brève.\n\n[Distinguer trois changements de niveau](lesson:audio-dynamics-intro)\n[Ouvrir les réglages du son](article:music#effects)",
    "search": [
      "correction de volume",
      "niveleur",
      "limiteur",
      "changement de morceau",
      "crête",
      "dynamique",
      "compresseur",
      "compression",
      "seuil",
      "taux de compression",
      "compressor"
    ],
    "practice": {
      "cases": [
        "Écart entre morceaux",
        "Début et fin du morceau",
        "Pic bref"
      ],
      "fields": [
        "Crête de référence",
        "Crête comparée"
      ]
    },
    "sourceRevision": "3543cc09ff51374958d35dd841f63f7200d553952c2bcabe962a5ed49e44bd99"
  },
  {
    "id": "audio-dynamics-use",
    "title": "Correction fixe ou correction en cours de lecture",
    "source": "## Comparer les deux moitiés d’un morceau {#try}\n\nLes deux mesures utilisent la même sinusoïde de 1 kHz pendant trois secondes. Son amplitude passe de 0,025 à 0,10 à mi-parcours. Choisissez tour à tour la correction fixe par morceau et le niveleur en temps réel, puis comparez les gains affichés pour les deux moitiés.\n\n[Observer l’évolution des deux corrections](lesson:audio-dynamics-use)\n\n## Quand se décide la correction ? {#learn}\n\nLa correction par morceau choisit un gain d’après la sonie du morceau entier. Tant que l’analyse et les réglages restent identiques, le gain ne change pas au cours du morceau. Un morceau que le jeu ne peut pas analyser ou qui est silencieux ne reçoit aucun gain issu de l’analyse.\n\nLe niveleur en temps réel adapte le gain à ce qu’il mesure pendant la lecture. Si le signal passe sous le seuil de la porte, la correction cible revient vers 0 dB. Suivez le gain dans les deux moitiés de l’extrait. Pour laisser un début calme, vous pouvez préférer le traitement qui le modifie le moins.",
    "search": [
      "gain fixe",
      "LUFS intégré",
      "normalisation",
      "niveleur",
      "porte",
      "silence"
    ],
    "practice": {
      "cases": [
        "Correction fixe par morceau",
        "Niveleur en temps réel"
      ],
      "fields": [
        "Gain de la première moitié (dB)",
        "Gain de la seconde moitié (dB)"
      ],
      "question": "Quel traitement donne la même correction aux deux moitiés du morceau ?",
      "choices": [
        "Correction par morceau",
        "Niveleur en temps réel",
        "Toujours les deux"
      ],
      "correct": 0,
      "hint": "L’un utilise l’analyse du morceau. L’autre suit le signal en cours de lecture.",
      "explanation": "Le gain fixe reste constant à analyse et réglages identiques. Le niveleur suit le signal."
    },
    "sourceRevision": "384757afca690b7d952c75926daaaa96748ed03751d5e7a418a8d9ea95a83c72"
  },
  {
    "id": "audio-dynamics-analysis",
    "title": "Une crête peut se cacher entre deux échantillons",
    "source": "## Échantillonner une sinusoïde à 12 kHz {#learn}\n\nÀ 48 kHz, mesurer une onde à 12 kHz donne quatre points par période. Si la phase de départ est π/4, la valeur absolue de chaque point vaut 1/√2 de l’amplitude. Avec 0,08, la crête de l’onde continue idéale vaut environ −21,94 dB par rapport à 1. Le plus grand échantillon vaut environ −24,95 dBFS, car le sommet de l’onde se trouve entre les points.\n\nLa crête vraie est une estimation obtenue en se rapprochant de l’onde continue. L’analyse du jeu donne ici environ −21,94 dBTP. Le limiteur final du jeu vérifie sa limite sur les échantillons de sortie. Chaque valeur correspond à une mesure bien définie.\n\n## Comparer deux crêtes sans écouter {#try}\n\nSur la même sinusoïde de 12 kHz, comparez la crête d’échantillon (dBFS) et la crête vraie estimée par interpolation (dBTP).\n\n[Comparer la crête d’échantillon et la crête vraie estimée](lesson:audio-dynamics-analysis)\n\nPrenons un exemple chiffré de correction par morceau. De −24 LUFS à la cible de −18 LUFS, il faudrait +6 dB. Avec une crête estimée à −4 dBTP et un plafond de −1 dBTP, le gain est limité à +3 dB. Comparez aussi le gain maximal autorisé de +12 dB. On retient la plus petite des trois valeurs, +3 dB.\n\nAu cours de la lecture, la correction par morceau précède l’égaliseur, le déesseur, le niveleur et le limiteur. Pour connaître l’effet des traitements suivants et du volume de l’appareil, mesurez à chaque étape. La sonie est aussi définie par des normes de diffusion. L’analyse de ce jeu concerne la mono et la stéréo, avec une cible de correction par défaut de −18 LUFS.",
    "search": [
      "crête vraie",
      "dBTP",
      "dBFS",
      "limiteur",
      "attaque",
      "sonie",
      "interpolation"
    ],
    "practice": {
      "cases": [
        "Crête d’échantillon (dBFS)",
        "Crête estimée par interpolation (dBTP)"
      ],
      "fields": [
        "Crête (dB)"
      ],
      "question": "Dans l’exemple à 12 kHz, quelle crête est la plus proche de la référence 1 ?",
      "choices": [
        "Crête d’échantillon",
        "Crête estimée par interpolation",
        "Les deux coïncident"
      ],
      "correct": 1,
      "hint": "La phase décale-t-elle les points d’échantillonnage du sommet de l’onde ?",
      "explanation": "Le sommet est entre les échantillons. La crête estimée vaut environ −21,94 dBTP."
    },
    "sourceRevision": "a1dadeab5415fb9af8f30d956c60728afb3fa6c09ee3257d7e63129c82152fb6"
  },
  {
    "id": "audio-playback-intro",
    "title": "Choisir un morceau, l’écouter puis l’arrêter",
    "source": "## Essayer les deux morceaux d’exercice {#try}\n\nChoisissez le morceau A ou B. L’exercice utilise un morceau synthétique et vérifie automatiquement la lecture, la pause, la reprise et l’arrêt. Lisez le titre et le résultat de chaque vérification.\n\nVous pouvez aussi lancer et arrêter un court extrait du morceau choisi. Baissez le volume de l’appareil avant de le lancer et arrêtez-le si le son vous gêne.\n\n[Choisir un morceau d’exercice et le contrôler](lesson:audio-playback-intro)\n\n## Ouvrir le lecteur en pleine aventure {#learn}\n\nEn pause, ouvrez « Musique », puis le lecteur. Ajoutez des fichiers à la bibliothèque ou associez un dossier si votre appareil le permet, puis choisissez un morceau. Retrouvez aussi la musique du jeu dans « Musique » en pause. L’exercice se fait avec ses propres morceaux.\n\n[Bibliothèque et commandes de lecture](article:music#player)",
    "search": [
      "lecteur de musique",
      "choisir un morceau",
      "lecture",
      "pause",
      "reprise",
      "arrêt",
      "musique du jeu"
    ],
    "practice": {
      "cases": [
        "Morceau A",
        "Morceau B"
      ],
      "fields": [
        "Morceau en cours",
        "Lecture réussie",
        "Pause réussie",
        "Reprise réussie",
        "Arrêt réussi"
      ]
    },
    "sourceRevision": "83b19ae20bfb1d74d424bef7e130eda1170b0270dfa4fd8e08009eb0c1b8bc55"
  },
  {
    "id": "audio-playback-use",
    "title": "Écouter le même morceau à cet étage",
    "source": "## Fin de morceau et changement d’étage {#learn}\n\nVous pouvez changer de morceau seulement quand vous entrez dans un nouvel étage. Le réglage de passage au morceau suivant détermine ce qui déclenche le changement.\n\n- « Fin de morceau » avance à la fin de la lecture. Un changement d’étage laisse la musique continuer.\n- « Fin de morceau et changement d’étage » avance dans les deux cas.\n- « Changement d’étage uniquement » répète le même morceau tant que vous restez à l’étage.\n\nLa lecture dans l’ordre ou en mode aléatoire détermine quel morceau vient ensuite. Le déclencheur et l’ordre se règlent séparément.\n\n## Comparer les deux déclencheurs {#try}\n\nSélectionnez chaque réglage et lisez quel morceau apparaît à la fin du morceau et juste après la confirmation du changement d’étage. La comparaison se déroule sans son. Cherchez le réglage qui garde le morceau A au même étage et passe au morceau B à l’étage suivant.\n\n[Comparer les réglages de passage au morceau suivant](lesson:audio-playback-use)",
    "search": [
      "morceau suivant",
      "changement d’étage",
      "fin de morceau",
      "lecture aléatoire",
      "ordre",
      "répétition"
    ],
    "practice": {
      "cases": [
        "Fin de morceau",
        "Fin de morceau et changement d’étage",
        "Changement d’étage uniquement"
      ],
      "fields": [
        "Juste après la fin du morceau",
        "Juste après le changement d’étage confirmé"
      ],
      "question": "Quel réglage répète le même morceau à l’étage actuel et change de morceau à l’étage suivant ?",
      "choices": [
        "Fin de morceau",
        "Fin de morceau et changement d’étage",
        "Changement d’étage uniquement"
      ],
      "correct": 2,
      "hint": "Examinez séparément la fin du morceau et le passage d’un étage à l’autre.",
      "explanation": "Le changement d’étage uniquement répète le même morceau au même étage et avance à l’étage suivant."
    },
    "sourceRevision": "453145854ca62115f7e96c05d11f8f22dae768be889d720fdd5bde1d72976bea"
  },
  {
    "id": "audio-playback-analysis",
    "title": "Que devient le morceau suivant si vous renoncez à prendre l’escalier ?",
    "source": "## Le morceau prévu et le morceau en cours {#learn}\n\nQuand la musique change d’un étage à l’autre, le lecteur peut préparer le morceau suivant à l’avance. Si le changement est annulé, la réservation n’avance pas l’ordre des morceaux. Tant que la réservation est active, la fin d’un morceau ne déclenche pas un second choix. Quand la transition est confirmée, le lecteur passe au morceau réservé.\n\nSi un morceau manque, vérifiez l’autorisation du dossier associé et la présence du fichier d’origine. Le JSON de l’aventure ne transfère pas la bibliothèque musicale sur un autre appareil. Gardez les fichiers et préparez un moyen de les ajouter à destination. [Sauvegarder et transférer une aventure](article:settings#saves)\n\n## Essayer l’annulation et la confirmation {#try}\n\nL’exercice utilise le réglage « Changement d’étage uniquement ». Choisissez tour à tour d’annuler et de confirmer le changement pour comparer les résultats lorsque le prochain étage est proposé pendant le morceau A. Les vérifications se font sans son. Comparez le morceau prévu, le morceau en cours et le nombre de morceaux ajoutés à l’historique. Les autorisations de vos fichiers restent intactes.\n\n[Examiner la sélection du morceau suivant](lesson:audio-playback-analysis)",
    "search": [
      "morceau suivant",
      "réservation",
      "annulation",
      "changement confirmé",
      "fichier audio",
      "hors ligne",
      "transfert",
      "autorisation"
    ],
    "practice": {
      "cases": [
        "Annuler le changement d’étage",
        "Confirmer le changement d’étage"
      ],
      "fields": [
        "Morceau prévu",
        "Morceau en cours",
        "Morceaux ajoutés à l’historique"
      ],
      "question": "Avec le changement d’étage uniquement, quel morceau reste-t-il si vous annulez au milieu du morceau A ?",
      "choices": [
        "Morceau A",
        "Morceau B réservé",
        "Aucun des deux"
      ],
      "correct": 0,
      "hint": "La réservation prépare un choix. Vérifiez si le changement d’étage a été confirmé.",
      "explanation": "L’annulation ne consomme pas le morceau B réservé. Le morceau A continue au même étage."
    },
    "sourceRevision": "d18162280b530801de6ed1fb1b0200696526d229c0a3b8a40903ea5d141e342d"
  },
  {
    "id": "image-collision-intro",
    "title": "Tenter de traverser un pont dessiné",
    "source": "## Changer le passage en gardant le dessin {#try}\n\nLes deux cas utilisent la même image du pont. Choisissez le passage ouvert puis le passage bloqué et vérifiez si vous pouvez rejoindre l’escalier depuis le départ. Les cartes indiquent les cases franchissables et celles que vous pouvez atteindre.\n\n[Comparer les cartes du pont](lesson:image-collision-intro)\n\n## Séparer l’image du passage {#learn}\nAvec une image fixe, vous pouvez poser un dessin de votre choix sur le terrain. Pour afficher le garde-corps d’un pont ou des feuilles par-dessus les objets, utilisez le premier plan. Les réglages de passage déterminent les cases accessibles au personnage. C’est le rôle des collisions.\nPour modifier un chemin dans votre projet, utilisez l’outil de passage de la « Boîte à outils » du Popit. Essayez ensuite de traverser le pont. [Créer avec une image](article:workshop#projects)",
    "search": [
      "image fixe",
      "premier plan",
      "passage",
      "image",
      "pont",
      "collision"
    ],
    "practice": {
      "cases": [
        "Pont praticable",
        "Pont bloqué"
      ],
      "fields": [
        "Cases accessibles",
        "Déplacements jusqu’à l’escalier",
        "Carte des passages (■ mur, · sol accessible, × sol inaccessible, S départ, G escalier)"
      ],
      "question": "Avec le même dessin, quel réglage a changé la possibilité de passer ?",
      "choices": [
        "La couleur de l’image",
        "Le réglage de passage",
        "La position du premier plan"
      ],
      "correct": 1,
      "hint": "L’image du pont ne change pas. Comparez le réglage du sol.",
      "explanation": "Avec le même dessin, autoriser ou bloquer une case change l’accès à l’escalier."
    },
    "sourceRevision": "112b32d9b600c58f4338af69fcb551ae7c7036e8ec1d89f49b4923c428afebb9"
  },
  {
    "id": "image-collision-use",
    "title": "Découper une image par groupes de 8 pixels",
    "source": "## Superposer une grille à l’image {#learn}\nUne image de 64 par 56 pixels découpée en cases de 8 pixels donne 8 colonnes et 7 lignes. Avec des cases de 7 pixels, on obtient 10 colonnes et 8 lignes. Il ne reste qu’un pixel d’image dans la dernière colonne. Si le passage vient d’un autre fichier, faites correspondre ses dimensions à celles de la grille calculée à partir de l’image.\n\n## Ouvrir une case de l’autre côté du mur {#try}\n\nL’image d’essai couvre 8 colonnes et 7 lignes à partir de (0,0) en haut à gauche. Les colonnes se comptent vers la droite, les lignes vers le bas. Le départ est en (2,3) et l’escalier en (6,3). Comparez la colonne x=4 fermée et la même colonne avec une ouverture à la ligne y=2. Il faut au moins 6 déplacements dans les quatre directions pour atteindre l’escalier par cette ouverture.\n\n[Relier le passage dans la grille](lesson:image-collision-use)",
    "search": [
      "image fixe",
      "pixel",
      "grille",
      "8 pixels",
      "escalier",
      "coordonnées"
    ],
    "practice": {
      "cases": [
        "Grille sans mur",
        "Fermer la colonne centrale",
        "Ouvrir une case à la ligne 2"
      ],
      "fields": [
        "Cases accessibles",
        "Déplacements jusqu’à l’escalier",
        "Carte des passages (■ mur, · sol accessible, × sol inaccessible, S départ, G escalier)"
      ],
      "question": "Après avoir ouvert une case à la ligne 2, combien de déplacements faut-il au minimum ?",
      "choices": [
        "4 déplacements",
        "6 déplacements",
        "Impossible"
      ],
      "correct": 1,
      "hint": "Pour franchir la colonne fermée, remontez jusqu’à la ligne 2 depuis la ligne de l’escalier.",
      "explanation": "Avancez, passez par l’ouverture de la ligne 2 puis revenez sur la ligne de l’escalier. Le minimum est de 6 déplacements."
    },
    "sourceRevision": "a51e339750eb4ad66ade1ccd4782348d1cad36d15f3f664ef830dc17958fd953"
  },
  {
    "id": "image-collision-analysis",
    "title": "Quelles couleurs deviennent praticables ?",
    "source": "## Transformer le PNG de passage en zéros et en uns {#learn}\nÀ l’importation d’un PNG de passage, le jeu combine R, G et B avec (299R＋587G＋114B)÷1000. Par défaut, si cette valeur et l’opacité α sont toutes deux au moins égales à 128, la case reçoit 0, praticable. Sinon elle reçoit 1, bloquée. Un autre PNG peut indiquer les zones : en niveaux de gris et avec α=255, la valeur de la case devient son identifiant de zone.\n\n## Chercher un blanc qui bloque le passage {#try}\nExaminez un masque de 3×3. La case centrale du haut est blanche avec α127 et celle du bas blanche avec α128. Prévoyez les résultats, puis comparez les valeurs importées : 1 en haut, 0 en bas.\nLe codage RLE enregistre combien de cases d’affilée portent la même valeur. Si on retrouve les neuf valeurs à la lecture, seule leur écriture a changé. Après avoir modifié le passage, vérifiez aussi le bord de la grille et les entrées et sorties.\n[Examiner le masque de passage](lesson:image-collision-analysis)",
    "search": [
      "PNG de collision",
      "RGBA",
      "luminance",
      "seuil",
      "RLE",
      "zone",
      "alpha"
    ],
    "practice": {
      "cases": [
        "Blanc avec α127",
        "Blanc avec α128"
      ],
      "fields": [
        "Valeur du masque"
      ],
      "question": "Quel blanc devient praticable après l’importation ?",
      "choices": [
        "Blanc avec α127",
        "Blanc avec α128",
        "Les deux"
      ],
      "correct": 1,
      "hint": "Les valeurs RGB sont les mêmes. Le seuil d’opacité est 128, inclus.",
      "explanation": "Il faut une opacité et une valeur calculée depuis RGB d’au moins 128 pour obtenir 0, praticable. Même blanc, α127 donne 1, bloqué."
    },
    "sourceRevision": "cc5c20d3ff9c3d06e9466bc9cbd2d3157bdfff737b59870b251de04954a1929e"
  },
  {
    "id": "visual-materials-intro",
    "title": "Rendre un même orange transparent",
    "source": "## Mettre un motif sous l’orange {#try}\n\nChoisissez les deux échantillons orange et comparez ce que vous voyez du motif en dessous. Les six premiers chiffres du code sont identiques. Que remarquez-vous à la fin du code et dans la valeur d’opacité ?\n\n[Essayer une couleur et son opacité](lesson:visual-materials-intro)\n\n## Trois valeurs composent la couleur {#learn}\nDans #FF8000, le rouge vaut FF, le vert 80 et le bleu 00, soit 255, 128 et 0 en décimal. RGB désigne ces composantes, et HEX le code en hexadécimal. Dans #FF800080, le dernier 80 règle l’opacité. Avec 255, la couleur est opaque, et avec 0, totalement transparente.\nLe Popit permet de peindre le sol ou une partie d’un objet. Pour modifier la scène entière, ajustez l’arrière-plan ou l’éclairage. [Outils du Popit](article:workshop#edit)",
    "search": [
      "couleur",
      "RGB",
      "HEX",
      "transparence",
      "peinture",
      "alpha"
    ],
    "practice": {
      "cases": [
        "Orange, α255",
        "Orange, α128"
      ],
      "fields": [
        "HEX",
        "Opacité α"
      ],
      "question": "Quelle composante change quand l’orange devient transparent ?",
      "choices": [
        "Rouge",
        "Bleu",
        "Opacité"
      ],
      "correct": 2,
      "hint": "Comparez séparément les six premiers chiffres du code et les deux derniers ajoutés.",
      "explanation": "Les composantes RGB restent 255, 128 et 0. L’opacité passe de 255 à 128."
    },
    "sourceRevision": "291b93e1d172d64316a6b6319feeeb61d6d6a9f62001cfb120e587e9f89f4419"
  },
  {
    "id": "visual-materials-use",
    "title": "Changer la teinte en gardant la même valeur",
    "source": "## Quel réglage faut-il modifier ? {#learn}\nQuelle composante RGB changer pour aller vers le bleu ? Essayez plutôt H, la teinte dans HSV. H indique la teinte, S la saturation et V le maximum des composantes RGB ramenées à l’intervalle de 0 à 1.\n\n## Passer de l’orange au bleu {#try}\n\nChoisissez les échantillons orange et bleu pour voir ce qui arrive quand H passe d’environ 30° à 210°, tandis que S et V restent à 1. Le code passe de #FF8000 à #0080FF. À V égal, les deux couleurs peuvent sembler plus ou moins claires. Si vous colorez une flèche, vérifiez que sa forme et son orientation suffisent à indiquer le chemin.\n\n[Changer seulement la teinte](lesson:visual-materials-use)\n[Régler la lisibilité de l’écran](article:settings#options)",
    "search": [
      "HSV",
      "teinte",
      "saturation",
      "valeur",
      "affichage",
      "matériau",
      "lisibilité"
    ],
    "practice": {
      "cases": [
        "Orange, H proche de 30°",
        "Bleu, H à 210°"
      ],
      "fields": [
        "HEX",
        "Teinte H",
        "Saturation S",
        "Valeur V"
      ],
      "question": "Quelle composante diffère entre les deux exemples si la saturation et la valeur restent identiques ?",
      "choices": [
        "H (teinte)",
        "S (saturation)",
        "V (valeur)"
      ],
      "correct": 0,
      "hint": "Dans les deux exemples, S et V restent à 1.",
      "explanation": "Avec S et V à 1 et H à 210 degrés, on obtient RGB (0,128,255)."
    },
    "sourceRevision": "5297796e6f85df8e3cf6adacf0679198fdcc67ce4362e06aef138920ca09214c"
  },
  {
    "id": "visual-materials-analysis",
    "title": "Quand les motifs se rejoignent dans un coin",
    "source": "## Enregistrer les directions avec des bits {#learn}\nLes motifs se rejoignent quand des tuiles voisines appartiennent au même groupe. Le nord vaut 1, le nord-est 2 et l’est 4. On ajoute les valeurs des directions où se trouve un voisin du groupe. Le coin nord-est reste si le nord et l’est sont tous deux présents. Appliquer cette règle aux quatre coins ramène les 256 configurations à huit directions à 47.\nLes couleurs subissent aussi un traitement d’affichage. Pour le gris #808080, les trois composantes RGB valent 128, S vaut 0 et V vaut 128÷255. En cours d’édition, le réglage peut se souvenir de la dernière teinte H. Quand on repasse à RGB sur 8 bits, on arrondit à l’entier le plus proche.\n\n## Examiner une tuile au nord-est {#try}\nSi seul le nord-est est présent, supprimer le coin donne 0. Avec le nord et l’est, on obtient 1＋2＋4=7. Comparez cette règle à huit directions aux [déplacements dans les quatre directions du labyrinthe](article:maze-analysis#learn).\n[Relier un coin de tuile](lesson:visual-materials-analysis)",
    "search": [
      "tuiles connectées",
      "huit voisins",
      "Blob47",
      "bit",
      "teinte",
      "gris",
      "passage"
    ],
    "practice": {
      "cases": [
        "Nord-est seul",
        "Nord et nord-est",
        "Nord, nord-est et est"
      ],
      "fields": [
        "Valeur de la configuration",
        "Valeur après traitement des coins"
      ],
      "question": "Quelle configuration conserve le coin nord-est ?",
      "choices": [
        "Nord-est seul",
        "Nord et nord-est",
        "Nord, nord-est et est"
      ],
      "correct": 2,
      "hint": "Pour conserver le nord-est, il faut le nord et l’est.",
      "explanation": "Nord-est seul passe de 2 à 0. Nord et nord-est passent de 3 à 1. Avec les trois directions, 7 est conservé."
    },
    "sourceRevision": "ce506920e04c27ed336fa8c9c2d9a72c01654a771d0e9d3addd93214c39b5cee"
  },
  {
    "id": "generation-compute-intro",
    "title": "Créer un autre terrain avec la même graine",
    "source": "## Changer la méthode de génération {#try}\nAvec la même graine 27 que pour le labyrinthe, créez des salles et des couloirs. Gardez le format 15×15. Sur les deux cartes côte à côte, trouvez un couloir sans embranchement et une salle un peu large.\n[Comparer deux terrains de même graine](lesson:generation-compute-intro)\n\n## Noter la méthode et la graine {#learn}\nLa graine est le point de départ des nombres utilisés pour créer le terrain. Une méthode place des pièces et les relie par des couloirs. Une autre creuse des chemins dans une grille entourée de murs. Pour retrouver un terrain qui vous plaît, notez la méthode et la taille avec la graine.\n[Conditions pour retrouver le même labyrinthe](article:maze-intro#learn) · [Génération détaillée en Jeu libre](article:free-play#generation)",
    "search": [
      "génération de terrain",
      "graine",
      "salle",
      "grotte",
      "plaine",
      "labyrinthe"
    ],
    "practice": {
      "cases": [
        "Labyrinthe, graine 27",
        "Salles, graine 27"
      ],
      "fields": [
        "Cases de sol totales",
        "Cases accessibles",
        "Carte du terrain (■ mur, · sol accessible, × sol inaccessible, S départ)"
      ],
      "question": "Avec la graine 27 et deux méthodes, qu’est-il arrivé aux deux terrains ?",
      "choices": [
        "Même forme",
        "Formes différentes",
        "Les salles ne se créent pas"
      ],
      "correct": 1,
      "hint": "À taille égale, creuser des couloirs et placer des pièces donnent des sols différents.",
      "explanation": "En 15×15, le labyrinthe a 97 cases de sol et les salles 70. Le sol est aussi disposé différemment."
    },
    "sourceRevision": "218a8aadfd4b8f628abab7e3cc51cd19ebd607dbf4574bcd3dc898795aaa32bf"
  },
  {
    "id": "generation-compute-use",
    "title": "Choisir le terrain par sa surface accessible",
    "source": "## Comparer les terrains de graine 27 {#learn}\nSur une grille de 15×15, les cases accessibles depuis le centre ou ses abords sont 70 pour les salles, 38 pour la grotte et 158 pour la plaine. Le centre des salles étant un mur, le départ était la case praticable la plus proche. Avec la graine 28, on obtient 30, 88 et 162 respectivement. Une autre graine peut changer la surface même si la méthode reste identique.\n\n## Choisir un terrain à parcourir {#try}\n\nCommencez par les salles, la grotte et la plaine de graine 27. Repérez les espaces larges et les virages étroits sur les cartes. Gardez ensuite le même type et choisissez la graine 28 pour comparer le nombre de cases de sol accessibles. La grotte passe par exemple de 38 à 88 cases.\n\n[Comparer les terrains de deux graines](lesson:generation-compute-use)\n[Choix des mondes et charge](article:generated-worlds#select)",
    "search": [
      "type de génération",
      "surface accessible",
      "visibilité",
      "grotte",
      "plaine",
      "comparaison"
    ],
    "practice": {
      "cases": [
        "Salles, graine 27",
        "Grotte, graine 27",
        "Plaine, graine 27",
        "Salles, graine 28",
        "Grotte, graine 28",
        "Plaine, graine 28"
      ],
      "fields": [
        "Cases de sol totales",
        "Cases accessibles",
        "Carte du terrain (■ mur, · sol accessible, × sol inaccessible, S départ)"
      ],
      "question": "Avec la graine 27, quel terrain offre le plus de cases accessibles depuis le départ ?",
      "choices": [
        "Salles",
        "Grotte",
        "Plaine"
      ],
      "correct": 2,
      "hint": "Comparez les cases accessibles, et non toutes les cases de sol.",
      "explanation": "Les salles en ont 70, la grotte 38 et la plaine 158. C’est le résultat pour la graine 27 et le format 15×15."
    },
    "sourceRevision": "06fc37e0ebb46d0ca4126def337a24cc19b1591b1b899921a172724c99f4a09c"
  },
  {
    "id": "generation-compute-analysis",
    "title": "Sur 158 cases de sol, l’une reste hors d’atteinte",
    "source": "## Compter le sol puis les cases accessibles {#try}\n\nLa plaine de 15 × 15 issue de la graine 4 compte 158 cases de sol. En partant du centre et en vous déplaçant dans les quatre directions, vous pouvez en atteindre 157. Comparez les cartes des graines 27 et 4, puis repérez la seule case de sol marquée × sur la seconde carte.\n\n[Compter deux choses sur la même grille](lesson:generation-compute-analysis)\n\n## Comparer plusieurs méthodes à entrées égales {#learn}\nPour générer le labyrinthe, le jeu creuse tant qu’il reste une direction possible, puis revient à la bifurcation précédente. C’est le parcours en profondeur. Pour la grotte, il met à jour toute la grille à la fois selon le nombre de murs dans le voisinage 3×3, case centrale comprise. Après cinq mises à jour, il examine les connexions du sol. Le travail d’une mise à jour est proportionnel à la surface de la grille.\nUne suite déterminée à partir d’une graine est pseudo-aléatoire. Pour reproduire le résultat, notez aussi la méthode, sa version, la taille, les entrées et la configuration des mods. Pour un terrain fixe ou une autre méthode, vérifiez comment le monde utilise sa graine. [Indiquer la graine dans MME](article:generated-worlds#seed)",
    "search": [
      "accessibilité",
      "parcours en profondeur",
      "pseudo-aléatoire",
      "version de génération",
      "règle locale",
      "complexité"
    ],
    "practice": {
      "cases": [
        "Plaine, graine 27",
        "Plaine, graine 4"
      ],
      "fields": [
        "Cases de sol totales",
        "Cases accessibles",
        "Carte du terrain (■ mur, · sol accessible, × sol inaccessible, S départ)"
      ],
      "question": "Avec la graine 4, combien de cases de sol restent hors d’atteinte du départ ?",
      "choices": [
        "0 case",
        "1 case",
        "4 cases"
      ],
      "correct": 1,
      "hint": "Soustrayez les cases accessibles du total de cases de sol.",
      "explanation": "Sur 158 cases de sol, 157 sont accessibles. Aucun chemin ne mène à la case restante."
    },
    "sourceRevision": "581d0b7320f13d51c591b6941ed197df4025c74632c9fa7bf16e39ac8a0c3d86"
  },
  {
    "id": "dependency-graph-intro",
    "title": "Ce qu’un pack emprunte à un autre",
    "source": "## Préparer les packs nécessaires {#learn}\nUn pack de terrain peut utiliser des murs ou des sols fournis par un autre pack. Quand le premier ne fonctionne pas sans le second, c’est une dépendance obligatoire. Dans la fiche du pack, regardez les mods requis et vérifiez que ceux que vous possédez sont actifs. Désactiver conserve le fichier, supprimer le retire.\n\n## Combiner deux packs d’exercice {#try}\nAddon 1.0.0 a besoin de Base. Comparez Addon seul et Addon avec Base 1.0.0. Une fois les packs rangés dans l’ordre de chargement, regardez le premier.\n[Réunir les packs nécessaires](lesson:dependency-graph-intro)\n[Gérer les mods dans l’aventure](article:mods#dependencies)",
    "search": [
      "mod",
      "dépendance",
      "pack de matériaux",
      "activer",
      "désactiver",
      "exemple"
    ],
    "practice": {
      "cases": [
        "Addon 1.0.0 seul",
        "Addon et Base 1.0.0"
      ],
      "fields": [
        "Résultat de la vérification",
        "Ordre de chargement"
      ],
      "question": "Quand vous utilisez les deux packs, lequel se charge en premier ?",
      "choices": [
        "Addon",
        "Base"
      ],
      "correct": 1,
      "hint": "Quel est le nom du pack dont Addon a besoin ?",
      "explanation": "Addon dépend de Base. La vérification passe lorsque Base peut être chargé en premier."
    },
    "sourceRevision": "e20b9b93c1400b31982f525e584dc596b65bcbce45e5270345cc7b1df4a4c752"
  },
  {
    "id": "dependency-graph-use",
    "title": "Une version plus récente n’est pas toujours compatible",
    "source": "## Examiner Base 1.0.0 et 2.0.0 {#try}\nL’exercice propose Base 1.0.0 et Base 2.0.0. Pour Addon 1.0.0, il faut une version stable de Base à partir de 1.0.0 et en dessous de 2.0.0. Passez de l’une à l’autre pour voir laquelle est acceptée. Notez-la pour retrouver la combinaison plus tard.\n[Essayer les deux versions](lesson:dependency-graph-use)\n\n## Vérifier avant de changer les packs {#learn}\nPour reprendre une aventure, regardez d’abord les mods requis par la sauvegarde. Revenir au jeu de base désactive les mods ajoutés. Une action programmée au prochain lancement est tentée une fois au démarrage.\nPour modifier un monde sur un autre appareil, utilisez le fichier de projet. Pour en faire une destination, utilisez le mod pour l’aventure. [Mods et sauvegardes](article:mods#saves) · [Exporter un projet](article:workshop#projects)",
    "search": [
      "compatibilité",
      "version",
      "mods requis",
      "mise à jour",
      "jeu de base",
      "fichier de projet"
    ],
    "practice": {
      "cases": [
        "Addon et Base 1.0.0",
        "Addon et Base 2.0.0"
      ],
      "fields": [
        "Résultat de la vérification",
        "Ordre de chargement"
      ],
      "question": "Quelle version de Base convient à Addon 1.0.0 ?",
      "choices": [
        "1.0.0",
        "2.0.0",
        "Les deux conviennent"
      ],
      "correct": 0,
      "hint": "Base doit être au moins à 1.0.0 et au-dessous de 2.0.0.",
      "explanation": "Base 2.0.0 est hors de l’intervalle. Base 1.0.0 est compatible avec Addon."
    },
    "sourceRevision": "6e51c535cfc2dc6810bfca8b96afe183fabc7b5e9800680de071ef462f04c186"
  },
  {
    "id": "dependency-graph-analysis",
    "title": "Quand aucun pack ne peut se charger en premier",
    "source": "## Placer les packs sur un graphe {#learn}\nÉcrivez les noms des packs et tracez une flèche de celui qui utilise un contenu vers celui qui le fournit. C’est un graphe de dépendances. Pour charger chaque dépendance d’abord, suivez les flèches et commencez par les packs qui n’en ont plus. Si A exige B et B exige A, aucun ne peut passer en premier. Le jeu refuse ce cycle à la vérification.\nPour les versions stables, « ^1.0.0 » veut dire de 1.0.0 inclus à 2.0.0 exclu. S’il manque une dépendance facultative, la définition du pack peut préciser une autre génération ou laisser certains matériaux de côté.\n\n## Distinguer un cycle d’une dépendance facultative absente {#try}\nVérifiez la dépendance réciproque de A et B, puis l’exemple où manque un pack facultatif. Le second remplace la forêt par la grotte intégrée et omet le bruit de la pluie. Lisez le motif fourni pour choisir quoi faire.\n[Vérifier l’ordre et les remplacements](lesson:dependency-graph-analysis)",
    "search": [
      "graphe de dépendances",
      "cycle",
      "remplacement",
      "solution de repli",
      "ordre de chargement",
      "SemVer"
    ],
    "practice": {
      "cases": [
        "A et B se demandent mutuellement",
        "Pack facultatif absent"
      ],
      "fields": [
        "Résultat de la vérification",
        "Génération de remplacement",
        "Matériau omis"
      ],
      "question": "Dans quel exemple l’ordre reste impossible même avec les deux packs ?",
      "choices": [
        "A et B se demandent mutuellement",
        "Pack facultatif absent"
      ],
      "correct": 0,
      "hint": "Suivez les flèches et demandez-vous quel pack doit passer en premier.",
      "explanation": "Pour A comme pour B, l’autre doit passer avant. En cas d’absence du pack facultatif, on peut choisir la grotte et omettre le bruit de la pluie."
    },
    "sourceRevision": "2f2279a02d1609264f686f82d1820f0f46f6e548921c9b8090d9affc31d6b45b"
  },
  {
    "id": "game-design-intro",
    "title": "Poser un chemin, puis aller l’essayer",
    "source": "## Poser quelques cases sur le trajet {#try}\n\nComparez une création au chemin ouvert et une autre barrée par un mur au milieu. Sur la carte, cherchez un chemin praticable du départ à l’escalier. Si le chemin tourne à l’approche de l’escalier, à quel endroit pensez-vous l’apercevoir ?\n\n[Examiner le passage d’une petite création](lesson:game-design-intro)\n\n## Construire, puis parcourir {#learn}\nEn mode Dieu dans Mes mondes, utilisez les pinceaux à murs et à sols de la boîte à outils du Popit. Placez un ennemi avec le sac à trésors, puis passez au test en direct et marchez. Dans un coin où vous vous égarez, un ornement ou un repère peut rendre le trajet plus clair.\n[Les commandes du Popit](article:workshop#edit) · [S’exercer à créer un monde](lesson:workshop)",
    "search": [
      "Mes mondes",
      "Popit",
      "création",
      "conception",
      "pinceau à sol",
      "test en direct"
    ],
    "practice": {
      "cases": [
        "Passage ouvert",
        "Fermer le passage avec un mur"
      ],
      "fields": [
        "Accès à l’escalier",
        "Nombre minimal de déplacements",
        "Carte de la création (■ mur, · sol accessible, × sol inaccessible, S départ, G escalier, E ennemi)"
      ],
      "question": "Dans quel état essayeriez-vous ce parcours pour atteindre l’escalier ?",
      "choices": [
        "Passage ouvert",
        "Passage fermé par le mur"
      ],
      "correct": 0,
      "hint": "Examinez le mur entre le départ et l’escalier.",
      "explanation": "Quand le passage est ouvert, 6 déplacements suffisent. Si un mur ferme toute la colonne, l’escalier est inaccessible."
    },
    "sourceRevision": "af8ce2eb467d9f659bf9e4681ae8964a3073948ea7fd905a540dee6e29043b69"
  },
  {
    "id": "game-design-use",
    "title": "Même un détour peut mener à la sortie",
    "source": "## Modifier le trajet vers le même escalier {#learn}\nL’exemple fait 9×7 cases. Le départ est en (1,3), l’escalier en (7,3) et un ennemi de niveau 1 en (5,3). En ligne droite, 6 déplacements suffisent. Fermez l’intérieur de la colonne x=4 et l’escalier se retrouve séparé du départ. Ouvrez une case sur la ligne y=1 pour retrouver un trajet en 10 déplacements. Dans ce détour, la visibilité des coins et le moment où l’ennemi apparaît changent aussi.\n\n## Choisir un tournant {#try}\n\nChoisissez le chemin direct, le mur fermé puis le mur ouvert d’une case en haut. Suivez le trajet du départ à l’escalier sur les cartes. L’ennemi reste au même endroit. Si l’escalier est l’objectif, prévoyez un chemin qui y mène même si cela oblige à faire un détour.\n\n[Ouvrir un détour](lesson:game-design-use)\n[Utiliser les escaliers](article:exploration#stairs)",
    "search": [
      "itinéraire",
      "escalier",
      "condition de victoire",
      "passage",
      "visibilité",
      "level design"
    ],
    "practice": {
      "cases": [
        "Parcours en ligne droite",
        "Fermer le mur central",
        "Ouvrir la ligne du haut"
      ],
      "fields": [
        "Accès à l’escalier",
        "Nombre minimal de déplacements",
        "Carte de la création (■ mur, · sol accessible, × sol inaccessible, S départ, G escalier, E ennemi)"
      ],
      "question": "Après avoir ouvert une case sur la ligne du haut, combien de déplacements faut-il au minimum ?",
      "choices": [
        "6 déplacements",
        "10 déplacements",
        "Impossible"
      ],
      "correct": 1,
      "hint": "Combien de déplacements verticaux ajoute le détour jusqu’à l’ouverture et retour ?",
      "explanation": "Aux 6 déplacements horizontaux s’ajoutent 4 pour monter jusqu’à l’ouverture puis redescendre, soit 10."
    },
    "sourceRevision": "75213292adcfbb748e69e52661c9ada44878ce5403f37497736861a5cbdd6b15"
  },
  {
    "id": "game-design-analysis",
    "title": "Tester une règle à la fois quand un niveau bloque",
    "source": "## Décider ce que l’on teste {#learn}\nSi le but est l’escalier, vérifiez qu’un chemin y mène. Si c’est le boss, vérifiez sa position. Selon la condition, il peut aussi falloir éliminer tous les ennemis ou survivre pendant une durée fixée. En modifiant à la fois le chemin et la force des ennemis, vous perdez la possibilité de distinguer leurs effets. Fixez un seul changement à vérifier, par exemple le trajet.\n\n## Regarder ce qui reste après la disparition d’un ennemi {#try}\n\nCette comparaison commence avec une création contenant un ennemi et fournit un état d’après-combat préparé où cet ennemi a disparu. Comparez le nombre d’ennemis après le retour de l’essai en direct au mode Dieu, puis après l’annulation dans l’historique. Ouvrez l’exercice de création pour essayer les commandes. Dans une création ordinaire, lancer « Partie complète » puis revenir à l’édition restaure l’état d’avant l’essai.\n\n[Comparer l’état de la création après la disparition de l’ennemi](lesson:game-design-analysis)\n[Les modes d’essai en jeu](article:workshop#playtest)\n[Essayer les commandes en créant un monde](lesson:workshop)",
    "search": [
      "partie complète",
      "test en direct",
      "restauration du projet",
      "level design",
      "victoire",
      "annuler"
    ],
    "practice": {
      "cases": [
        "Avant l’essai",
        "Retour en mode Dieu avec l’état d’après-combat préparé",
        "Annuler dans l’historique"
      ],
      "fields": [
        "Ennemis dans le projet"
      ],
      "question": "Après la disparition de l’ennemi en test en direct, combien en reste-t-il de retour en mode Dieu ?",
      "choices": [
        "0 ennemi",
        "1 ennemi",
        "2 ennemis"
      ],
      "correct": 0,
      "hint": "Pour retrouver la disposition initiale, utilisez l’historique ou essayez une partie complète.",
      "explanation": "Les changements du test en direct restent en mode Dieu. Il y a 0 ennemi. Annuler dans l’historique en rétablit un."
    },
    "sourceRevision": "1a06c5f32fd6950b89ab19aa0735e218aeea7f8c8d358a1a85fbc1b49133a745"
  }
];
