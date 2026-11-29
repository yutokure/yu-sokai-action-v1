export const frenchGuideArticles = Object.freeze({
  "basic-controls": Object.freeze({
    title: "Commandes de base",
    source: `Retrouvez ici les commandes pour vous déplacer, attaquer et ouvrir la carte. [S’exercer aux commandes de base](lesson:basic)

## Se déplacer et attaquer {#move}
| Périphérique | Déplacement | Ruée | Visée | Attaque | Changement d’arme |
| --- | --- | --- | --- | --- | --- |
| Clavier et souris | \`WASD\` ou touches directionnelles | Maintenir \`Shift\` | Souris | Maintenir \`Space\` (barre d’espace), \`J\` ou le bouton gauche | \`F\`, \`1\` ou \`2\`, \`Q\` ou \`E\` |
| Manette | Stick gauche | Appuyer sur le stick gauche | Stick droit | Bouton d’attaque indiqué à l’écran | Bouton de changement d’arme indiqué à l’écran |
| Écran tactile | Stick en bas à gauche | Maintenir « DASH » | Automatique | Maintenir le bouton d’attaque | Bouton qui indique l’arme équipée |

Dans les paramètres de commande, choisissez le déplacement au pointeur pour désigner une destination au sol ou un ennemi à suivre. Pour régler l’attaque et le combat automatiques, consultez [Armes et progression du personnage](article:combat#combat).

![](image:adventure-overview)

## Mettre en pause et ouvrir la carte {#map}
Pour faire une pause, utilisez \`P\` ou \`Esc\` (Échap) au clavier, « Ⅱ » sur écran tactile ou le bouton de menu de la manette. Pour ouvrir directement la carte générale, utilisez \`M\`, « MAP » ou le bouton d’affichage de la manette. Vous pouvez aussi cliquer ou toucher la minicarte.
[Lire Exploration et carte](article:exploration#map)

## Utiliser ce guide {#guide-navigation}
À la manette, utilisez le haut et le bas de la croix directionnelle pour choisir un article. Le stick droit fait défiler le texte. Appuyez sur la droite ou sur le bouton de validation pour atteindre les boutons de l’article. Utilisez le haut et le bas pour en choisir un, puis validez. La gauche ou le bouton de retour vous ramène au sommaire. Depuis le sommaire, le bouton de retour ferme le guide.
À la souris, cliquez sur les rubriques et les boutons, puis utilisez la molette pour faire défiler le texte. Sur un petit écran, alternez entre « Sommaire » et « Lire l’article » et faites glisser le texte du doigt.`
  }),
  introduction: Object.freeze({
    title: "Premiers pas",
    source: `Dans Yuソーカイアクション, vous parcourez des donjons vus de dessus. Équipez-vous d’une épée ou d’une arme à feu et affrontez les ennemis pour faire progresser votre personnage. Vous pouvez aussi façonner le terrain et placer des ennemis pour créer votre propre monde.

## Votre première aventure {#first-adventure}
- Pour prendre en main les commandes, ouvrez « Comment jouer » sur l’écran titre, puis choisissez l’exercice de base dans le « Tutoriel pratique ».
- Pour partir à l’aventure, ouvrez « Jouer », puis « Défi ». Choisissez « Forêt des débutants » dans « Monde de la nature (monde A) ».
- Pour découvrir les terrains sans combattre, ouvrez « Jeu libre » dans « Jouer », activez le mode exploration, puis entrez dans le donjon.

Les [commandes de base](article:basic-controls#move) et le guide [Armes et progression du personnage](article:combat#combat) vous aideront à vous déplacer et à combattre. Revenez aux autres articles selon vos besoins.

## Choisir un mode {#modes}
| Vous voulez… | Menu |
| --- | --- |
| Affronter un donjon de difficulté fixe | [Défi](article:challenge#select) |
| Choisir le monde, le donjon et le type de génération | [Jeu libre](article:free-play#depart) |
| Visiter des mondes différents au fil des étages | [Mugen Jigen](article:mugen-jigen#visits) |
| Choisir un monde pour son relief ou son décor | [MME](article:generated-worlds#select) |
| Composer un donjon à partir d’une dimension et de blocs | [BlockDim](article:block-dim#dimensions) |
| Placer des éléments de terrain et des ennemis, puis jouer dans le monde créé | [Mes mondes](article:workshop#edit) |

Si le menu « Jouer » propose d’autres donjons spéciaux, vous pouvez aussi démarrer depuis cette liste. Chaque donjon spécial a sa propre sauvegarde.`
  }),
  exploration: Object.freeze({
    title: "Exploration et carte",
    source: `Si vous avez perdu votre chemin ou cherchez des ennemis ou un escalier, consultez la minicarte ou la carte générale.

## Lire la carte {#map}
La minicarte en haut à droite montre votre position et le terrain. Pour voir plus loin, ouvrez « Carte » dans le menu de pause, puis la carte générale. L’affichage détaillé donne des informations sur le point sélectionné.
Vous pouvez afficher ou masquer les chemins vers les ennemis ou les escaliers dans les paramètres. Leur affichage ne change pas les conditions d’accès aux escaliers.

## Emprunter un escalier {#stairs}
Éliminez les ennemis ou remplissez l’objectif propre à l’étage pour poursuivre. Rejoignez l’escalier pour passer à l’étage suivant. Si vous remplissez les conditions au dernier étage, le donjon est terminé. Vérifiez l’objectif affiché et si l’escalier est ouvert.
En jeu libre et dans BlockDim, le mode exploration vous permet de partir sans ennemis. Pour combattre et gagner de l’EXP, désactivez-le avant d’entrer.
[Revenir aux commandes de base](article:basic-controls#map)`
  }),
  combat: Object.freeze({
    title: "Armes et progression du personnage",
    source: `Choisissez votre arme selon la distance qui vous sépare de l’ennemi.

## Épée ou arme à feu {#combat}
| Arme | Effet | Quand l’utiliser |
| --- | --- | --- |
| Épée | Frappe devant vous à courte portée et peut toucher plusieurs ennemis. | Quand des ennemis sont proches ou groupés. |
| Arme à feu | Touche un ennemi dans l’axe de visée. Les dégâts diminuent avec la distance. | Pour frapper un ennemi au bout d’un couloir. |

Vos attaques ne traversent pas les murs. Lorsqu’un boss annonce son attaque, sortez de la zone visée avant de reprendre le combat.
L’attaque automatique frappe les ennemis à portée de l’arme équipée. Le combat automatique vous rapproche de l’ennemi et vous dirige vers l’escalier à la fin du combat. Vous pouvez activer ou désactiver ces deux aides dans la rubrique « Jeu » des paramètres.

## Orbes d’EXP et orbes de soin {#growth}
Les ennemis vaincus lâchent des orbes d’EXP bleus qui finissent par rejoindre votre personnage. Accumuler de l’EXP augmente votre niveau et vos capacités au combat. Approchez-vous des orbes verts pour récupérer des HP. Si vous manquez de HP, surveillez les ennemis proches avant de les ramasser.

Dans le menu de pause, la rubrique du personnage affiche votre niveau, vos HP, votre EXP, votre équipement et le total des ennemis vaincus. La puissance de combat affichée dans les détails reflète le niveau actuel. Au niveau 1 001, le personnage s’éveille et change d’apparence. La progression acquise dans le tutoriel ou dans un monde créé ne se reporte pas à l’aventure principale.

## Après le combat {#battle-end}
Quand vous battez le dernier ennemi d’un combat, un signal sonore retentit. Si vous utilisez la musique du jeu, le thème du niveau reprend ensuite. Si vous utilisez le lecteur de musique, vos réglages de lecture restent en vigueur.`
  }),
  challenge: Object.freeze({
    title: "Relever un défi dans un donjon",
    source: `Sur l’écran titre, ouvrez « Jouer », puis « Défi ». Choisissez votre destination parmi 101 donjons répartis dans 11 mondes.

## Choisir un donjon {#select}
Tous les donjons sont accessibles d’emblée. Si vous débutez, essayez « Forêt des débutants » dans « Monde de la nature (monde A) ». Les indications entre parenthèses, comme « monde A », reprennent les identifiants des mondes de Yu Roguelike.
Vérifiez le niveau conseillé et le nombre d’étages avant d’entrer. La force des ennemis dépend des règles du donjon. Vous entrez avec le niveau et l’équipement de votre personnage dans l’aventure principale. Vous y retrouvez ensuite l’EXP gagnée et les niveaux acquis dans le défi.

## Donjons standard et mixtes {#layouts}
Dans un donjon standard, le terrain suit le type du donjon. Dans un donjon mixte, le type de génération ou le monde est tiré à chaque étage. Si le monde retenu comporte plusieurs étages, un seul de ses étages est utilisé. L’apparence dépend aussi de l’élément du monde sélectionné dans le mode Défi.

## Reprendre une partie {#resume}
Reprenez l’étage sauvegardé depuis l’écran de sélection des mondes avec l’option de reprise du défi. Les records et les sauvegardes en cours sont distincts de ceux du jeu libre et des autres modes. Si votre ancienne sauvegarde utilisait un personnage propre au mode Défi, vous gardez vos records, mais vous devez repartir du début du donjon en cours.
Pour en savoir plus sur le signal sonore de victoire et la reprise de la musique du jeu, lisez [Après le combat](article:combat#battle-end).`
  }),
  "free-play": Object.freeze({
    title: "Partir en jeu libre",
    source: `Pour choisir le type de génération du terrain ou le donjon, ouvrez « Jouer », puis « Jeu libre » depuis l’écran titre.

## Lancer une partie {#depart}
Choisissez le monde, le donjon et le type de génération. Vérifiez ces choix, puis démarrez une nouvelle partie au premier étage. Les mondes A à J ont chacun dix donjons et le monde X en a un seul. Pour parcourir le terrain sans rencontrer d’ennemis, activez le mode exploration avant de partir.

## Réglages de génération {#generation}
Dans les réglages détaillés, choisissez les types de génération à inclure et leur poids dans le tirage. Vous y trouverez aussi la taille du terrain et la graine. Ajoutez vos combinaisons préférées aux favoris pour les retrouver facilement.
Pour recréer un terrain, notez le type de génération, la graine, la taille, les autres paramètres utilisés et la liste des mods actifs.

## Reprendre une partie {#resume}
Si « Continuer » est disponible, vérifiez la destination et l’étage sauvegardés avant de reprendre. Si une nouvelle partie risque de remplacer une sauvegarde, le jeu affiche les changements avant de les appliquer. Pour retrouver la partie précédente, annulez et choisissez « Continuer ».`
  }),
  "mugen-jigen": Object.freeze({
    title: "Visiter des mondes dans Mugen Jigen",
    source: `Sur l’écran titre, choisissez « Mugen Jigen » dans « Jouer » pour visiter un monde tiré au sort à chaque nouvel étage.

## Parcourir les mondes {#visits}
Lorsque vous lancez l’aventure, le jeu tire une destination parmi les types de génération disponibles. Le terrain et les conditions d’accès aux escaliers varient selon la destination. Certains étages comportent des combats, d’autres se prêtent à l’exploration. Lisez le message affiché à votre arrivée.
Si le monde tiré au sort comporte plusieurs étages, le jeu en choisit un comme nouvel étage de Mugen Jigen.

## Reprendre une aventure {#resume}
Vous pouvez reprendre une aventure sauvegardée depuis le menu Mugen Jigen. Si les mêmes mods sont encore actifs, vous reprenez la même visite. Si la configuration a changé, le jeu conserve l’étage atteint et la progression du personnage, puis génère une nouvelle destination à cet étage.
Par exemple, après une modification des mods au 120e étage, vous reprenez dans une nouvelle version de ce même étage. Consultez [Mods et sauvegardes](article:mods#saves) pour connaître l’effet de ces changements sur les autres modes.`
  }),
  "generated-worlds": Object.freeze({
    title: "Choisir un monde dans MME",
    source: `Sur l’écran titre, ouvrez « Jouer », puis « MME » pour choisir un terrain ou un décor. Les combats, le relief et les objectifs varient d’un monde à l’autre.

## Choisir une destination {#select}
- Pour laisser le jeu choisir, réglez le mode de tirage, le thème et la géographie, puis lancez le tirage et entrez dans le monde retenu.
- Pour choisir vous-même, filtrez les mondes par catégorie ou utilisez la recherche, puis entrez dans le monde sélectionné. La fiche indique les mods requis et la charge estimée pour l’appareil.
- Vous pouvez envoyer la destination choisie dans le menu « Jeu libre » pour y partir ensuite.

Pour éviter les mondes gourmands en ressources, désactivez leur inclusion et celle des mondes expérimentaux avant le tirage.

## Recréer un terrain {#seed}
La graine est un nombre qui sert à générer le terrain. Pour retrouver un terrain, choisissez le même monde, la même graine, les mêmes conditions de génération et la même configuration de mods. Après avoir choisi le monde, modifiez le champ de la graine avant de partir.

## Reprendre une partie MME {#resume}
Dans la gestion des sauvegardes de MME, choisissez la reprise d’une partie sauvegardée. Vérifiez le monde de la sauvegarde et la présence des mods dont il a besoin. En cas de difficulté, consultez [Mods et sauvegardes](article:mods#saves).`
  }),
  "block-dim": Object.freeze({
    title: "Explorer BlockDim",
    source: `Sur l’écran titre, ouvrez « Jouer », puis « BlockDim ». Associez une dimension à trois blocs pour composer le donjon à explorer. [S’exercer à utiliser BlockDim](lesson:block-dim)

## Choisir une combinaison {#dimensions}
| Champ | Choix |
| --- | --- |
| Dimension | Choisissez parmi 26 dimensions. La dimension détermine notamment le niveau de base. |
| 1st, 2nd, 3rd | Chaque bloc agit sur le type de génération, la largeur, la profondeur ou le niveau. |
| NESTED | Cette valeur se règle séparément. Consultez les détails de la combinaison après l’avoir modifiée. |

Choisissez la dimension et les trois blocs, puis consultez le détail de la combinaison pour vérifier le niveau conseillé, la profondeur, la graine et les types de génération mixte possibles. Vous pouvez aussi tirer une combinaison au sort.

## Partir et enregistrer la combinaison {#launch}
Lancez l’aventure avec la combinaison affichée. Pour trouver une combinaison proche du niveau actuel du personnage, choisissez le tirage adapté à son niveau.
L’historique et les sauvegardes donnent accès aux parties passées et aux favoris. Enregistrez une combinaison pour retrouver ses réglages. Si elle demande un mod absent, installez-le ou choisissez une autre combinaison.`
  }),
  workshop: Object.freeze({
    title: "Créer un monde dans Mes mondes",
    source: `Sur l’écran titre, ouvrez « Autres », puis « Mes mondes ». En mode Dieu, placez le terrain et les ennemis, puis essayez le monde que vous avez créé. [S’exercer à créer un monde](lesson:workshop)

## Modifier le monde avec le Popit {#edit}
Ouvrez le Popit avec \`Tab\` au clavier, le bouton Popit à l’écran ou le bouton de détails indiqué sur l’aide de la manette. Choisissez l’outil adapté à ce que vous voulez faire.

| Pour… | Choisissez dans le Popit |
| --- | --- |
| Poser des murs ou des sols | « Pinceau à murs » ou « Pinceau à sols » dans la boîte à outils |
| Placer des ennemis ou des objets | « Sac à trésors » |
| Ajouter des flèches décoratives, des autocollants ou de la couleur | Les décorations |
| Déplacer ou modifier un objet | « Curseur du Popit » |

Deux cercles marquent la pointe du curseur du Popit. À la souris ou au doigt, faites glisser l’objet. À la manette, placez le curseur sur l’objet et validez pour le saisir. Déplacez-le, puis validez à nouveau pour le poser. L’aperçu change selon l’outil ou le matériau sélectionné. Gardez le même matériau sélectionné pour le placer plusieurs fois.
En mode Dieu, les ennemis ne vous blessent pas. Pour arrêter ou relancer le temps, utilisez le bouton à l’écran, \`T\` au clavier ou le haut de la croix directionnelle. Un contour vert indique qu’un objet est immobilisé pendant sa modification. Sur PC et sur écran tactile, choisissez « Terminer l’édition » pour le libérer. À la manette, fermez complètement le Popit.

## Régénérer le monde {#regenerate}
Dans la boîte à outils du Popit, choisissez « Générer un monde » et lisez la confirmation. Cette opération recrée le terrain et réinitialise les objets placés. Pour conserver votre création actuelle, sauvegardez le projet depuis le menu de pause avant de continuer.
Lorsque vous confirmez, le Popit se ferme. À la fin de la génération, vous retrouvez les commandes du mode Dieu. Si vous annulez, vous pouvez continuer à modifier le monde actuel.

## Essayer le monde sur place ou depuis le début {#playtest}
| Mode | Pour commencer | Au retour |
| --- | --- | --- |
| Test en direct | Choisissez ce mode à l’écran, appuyez sur \`G\` au clavier ou utilisez le bas de la croix directionnelle. | Le mode Dieu reprend si vous choisissez « Revenir au mode Dieu » ou si vos HP tombent à 0. Les changements survenus pendant le test restent dans le monde. |
| Partie complète | Dans le menu de pause, ouvrez « Aperçu » et choisissez « Partie complète ». | Dans « Aperçu », choisissez « Reprendre la modification » pour retrouver le projet d’avant le test. |

Vous pouvez régler le niveau du personnage et des ennemis dans le projet. En réglage automatique, le niveau des ennemis dépend de celui du personnage au début de l’essai. La musique du jeu change quand vous commencez un combat pendant l’essai. En mode Dieu, placer des ennemis laisse la musique d’exploration continuer.

## Conserver une création {#projects}
Pour garder vos modifications, ouvrez le menu de pause et sauvegardez le projet. Pour conserver une autre version, enregistrez-le sous un autre nom. Ouvrez une version sauvegardée depuis la liste de projets. Si votre monde utilise une image fixe, importez l’image, délimitez les zones praticables et impraticables, puis essayez les chemins en jeu.
Pour transférer un projet sur un autre appareil ou navigateur, ouvrez-le dans son environnement d’origine. Mettez le jeu en pause, ouvrez « Personnage », puis « Infos et export du projet », et choisissez « Exporter le projet » pour enregistrer un fichier .yuworld.json. À destination, passez par « Autres », puis « Mes mondes » depuis l’écran titre. Choisissez « Ouvrir un fichier de projet » et sélectionnez le fichier. Une fois le projet ouvert, choisissez « Enregistrer le projet » dans le menu de pause pour le conserver dans la liste. Si le jeu indique des mods requis, installez les versions demandées.

Pour faire de votre monde une destination dans l’aventure principale, choisissez « Exporter comme mod pour l’aventure ». Importez le fichier .yuactionmod obtenu depuis « Gestion des mods » sur l’écran titre.`
  }),
  mods: Object.freeze({
    title: "Gérer les mods",
    source: `Un mod est un pack qui ajoute, par exemple, des types de terrain, des graphismes ou des sons. Terminez votre partie avant de modifier les mods, puis ouvrez « Gestion des mods » sur l’écran titre.

## Installer un pack et ses dépendances {#dependencies}
Utilisez la commande de vérification et d’importation pour sélectionner un fichier .yuactionmod. Si ce pack en exige un autre, commencez par installer et activer la dépendance. Dans la liste, vous pouvez activer ou désactiver chaque pack séparément.

| Action groupée | Effet |
| --- | --- |
| Installer ou mettre à jour tous les mods disponibles | Installe et active les versions actuellement distribuées. |
| Mettre à jour les mods actifs | Met à jour les mods distribués déjà actifs. |
| Désactiver tous les mods (jeu de base) | Désactive les packs ajoutés en conservant leurs fichiers. |

Le jeu démarre avec la dernière configuration appliquée. Pour revenir au jeu de base, choisissez la désactivation de tous les mods et vérifiez ce que la confirmation indique. Si vous programmez une action dans « Mods au prochain lancement », le jeu essaie de l’exécuter une seule fois à la prochaine ouverture. Si elle exige d’abandonner une sauvegarde, le jeu démarre avec la configuration actuelle.

## Changements qui touchent une sauvegarde {#saves}
Si une sauvegarde de l’aventure principale ou de BlockDim utilise un mod concerné, le jeu vous demande de confirmer l’abandon de cette sauvegarde. Pour la reprendre, annulez le changement et gardez la configuration actuelle.
Vous ne pouvez pas modifier individuellement un mod requis par une sauvegarde MME indépendante. Si vous n’avez plus besoin de cette partie, vérifiez puis supprimez la sauvegarde depuis la gestion des sauvegardes de MME. Si une action groupée demande d’abandonner une sauvegarde, vérifiez laquelle avant de confirmer. Mugen Jigen peut créer une nouvelle visite en conservant votre étage et la progression du personnage. [Reprendre dans Mugen Jigen](article:mugen-jigen#resume)`
  }),
  music: Object.freeze({
    title: "Utiliser le lecteur de musique",
    source: `Mettez l’aventure en pause, ouvrez la rubrique « Musique » et choisissez d’ouvrir le lecteur.

## Écouter vos morceaux {#player}
Ajoutez des fichiers audio dans la bibliothèque ou associez un dossier si votre appareil le permet. Dans le lecteur, activez votre musique et choisissez le morceau à écouter.
Choisissez la lecture dans l’ordre ou en mode aléatoire. Avec le passage en fin de morceau, la musique continue au changement d’étage. Si vous activez les deux déclencheurs, le lecteur avance à la fin du morceau ou au changement d’étage. Si vous choisissez le changement d’étage uniquement, le morceau tourne en boucle à l’étage actuel. Pour retrouver la musique du jeu, ouvrez « Musique » dans le menu de pause et désactivez votre musique.

Dans « Bibliothèque », sélectionnez un morceau de la liste, puis choisissez « Remonter le morceau » ou « Descendre le morceau » pour le déplacer. Pour en retirer un seul, choisissez « Retirer le morceau sélectionné ». Pour retirer les morceaux d’un seul dossier, cliquez sur « Ouvrir la liste des dossiers », choisissez le dossier, puis sélectionnez « Dissocier le dossier sélectionné ». « Supprimer tous les liens » dissocie tous les dossiers et retire tous les morceaux de la liste, y compris ceux ajoutés un par un. Lisez le message, puis validez de nouveau ou revenez en arrière pour annuler. Les fichiers audio d’origine restent sur votre appareil.

## Régler le son {#effects}
Dans les réglages du son, l’égaliseur équilibre les fréquences, le déesseur adoucit les sons aigus agressifs et la correction de niveau avec limiteur réduit les écarts de volume et les pics. Appliquez les réglages avant de revenir au lecteur.
Dans l’application Android, vous devrez parfois sélectionner de nouveau les fichiers audio. Si un morceau est introuvable, consultez [Résoudre un problème](article:troubleshooting#problems).

## Analyser la sonie des morceaux {#analyze}
Dans le lecteur, ouvrez « Son » → « Correction de sonie et limiteur » → « Ouvrir les réglages avancés » pour mesurer les morceaux avant de corriger leur sonie. « Analyser le morceau sélectionné » mesure le morceau sélectionné. « Arrêter la lecture et analyser les morceaux restants » mesure les morceaux sans résultat et « Arrêter la lecture et analyser tous les morceaux » mesure aussi ceux déjà analysés. Les deux analyses par lots arrêtent la lecture. Pour interrompre l’analyse, choisissez « Annuler l’analyse ».

Pour effacer les résultats enregistrés, choisissez « Effacer le cache d’analyse ». Lorsque « Sélectionnez de nouveau pour confirmer » s’affiche, choisissez de nouveau le même élément. La liste des morceaux, vos fichiers audio d’origine et les réglages du son sont conservés.

« Réinitialiser la normalisation et le niveleur » rétablit les réglages d’origine de la normalisation et du niveleur. Choisissez cet élément, puis sélectionnez-le une seconde fois lorsque « Sélectionnez de nouveau pour confirmer » s’affiche. Pour les enregistrer, choisissez « Appliquer et revenir ».`
  }),
  settings: Object.freeze({
    title: "Paramètres et sauvegardes",
    source: `Ouvrez « Paramètres » depuis l’écran titre ou le menu de pause.

## Trouver un réglage {#options}
| Rubrique | Principaux réglages |
| --- | --- |
| Jeu | Attaque et combat automatiques, action après la réussite d’une exploration normale. |
| Commandes | Déplacement au pointeur, aide à la visée, vibrations, inversion verticale du stick droit. |
| Affichage | Taille du texte et de l’interface, secousses de l’écran, tracés vers les ennemis et les escaliers. |
| Son | Volume général, musique, effets, ambiance et son pendant la pause. |
| Mods et lisibilité | Qualité des effets d’ambiance, particules, réduction de l’obscurité, des clignotements et de la luminosité des effets. |
| Données | Exportation et importation de la progression. |

## Transférer une sauvegarde {#saves}
Sur l’appareil ou le navigateur d’origine, ouvrez « Paramètres » depuis l’écran titre, puis « Données », et choisissez « Exporter les sauvegardes ». Le fichier JSON regroupe la progression de votre personnage, les sauvegardes d’aventure de chaque mode et les paramètres. Sur l’appareil ou le navigateur de destination, ouvrez le même écran, choisissez « Importer les sauvegardes » et sélectionnez le fichier. La confirmation remplace le personnage, les sauvegardes d’aventure et les paramètres déjà présents à destination. Exportez d’abord toute progression que vous voulez conserver et vérifiez les éléments à remplacer dans la confirmation.

Les projets de « Mes mondes », la bibliothèque musicale et les fichiers des mods se gèrent à part. Transférez les projets au format .yuworld.json et installez les versions requises des mods à destination. Dans la « Bibliothèque », ajoutez de nouveau les fichiers audio d’origine ou reliez le dossier si l’appareil ou le navigateur le permet.

## Interrompre et reprendre une partie {#continue}
Pour interrompre l’aventure, retournez à l’écran titre depuis la rubrique « Système » du menu de pause. Pour reprendre l’aventure principale, choisissez « Continuer ». Pour un défi ou une partie MME, utilisez le menu de reprise du mode. Dans un navigateur, ouvrez la même adresse que lors de la sauvegarde locale.`
  }),
  troubleshooting: Object.freeze({
    title: "Résoudre un problème",
    source: `Avant de modifier un réglage ou une sauvegarde, vérifiez le message à l’écran et la destination de votre partie.

## Vérifier selon le problème {#problems}
| Problème | Que vérifier |
| --- | --- |
| Une sauvegarde est introuvable | Ouvrez la même application ou la même adresse dans le navigateur utilisé pour sauvegarder. Vérifiez aussi le menu de reprise de MME ou du mode Défi. |
| Un monde est indisponible | Vérifiez les mods requis sur la fiche du monde. Activez les packs nécessaires dans « Gestion des mods » depuis l’écran titre. |
| Un mod ne peut pas être désactivé | Vérifiez quelle sauvegarde dépend de ce mod. Pour reprendre cette partie, gardez la configuration actuelle. |
| La musique ne se lance pas | Sélectionnez à nouveau le fichier ou le dossier dans la bibliothèque et vérifiez que votre musique est activée. Selon le cas, vous pouvez utiliser la musique du jeu pour l’étage actuel. |
| L’image est sombre ou les effets lumineux sont trop forts | Dans « Paramètres », ajustez la réduction de l’obscurité, des clignotements et des effets lumineux dans la rubrique « Mods et lisibilité ». |
| La manette ne répond pas | Vérifiez sa connexion et appuyez sur un bouton sur l’écran de jeu. Si le jeu est en pause, choisissez « Reprendre ». |

Si le chargement ou la reprise échoue, notez le motif affiché, la destination et les mods utilisés. Pour garder les parties que vous pouvez reprendre, vérifiez ce qui sera remplacé ou supprimé avant d’importer des réglages ou d’abandonner une sauvegarde.
[Paramètres et sauvegardes](article:settings#saves)`
  }),
  glossary: Object.freeze({
    title: "Glossaire",
    source: `Retrouvez les termes employés dans les menus et dans le guide.

## Termes de l’aventure {#play-terms}
| Terme | Sens |
| --- | --- |
| HP | Points de vie du personnage ou d’un ennemi. À 0 HP, le personnage ne peut plus combattre dans cette partie. |
| EXP | Points d’expérience. Accumulez-les pour gagner des niveaux. |
| Niv. | Niveau. Indique la progression du personnage ou la force d’un ennemi. |
| Graine | Nombre utilisé pour générer un monde. |
| Continuer | Reprendre une aventure sauvegardée. |
| Mode exploration | Option de départ qui permet de parcourir le terrain sans ennemis. |
| Mod | Pack qui ajoute du terrain, des ressources ou d’autres contenus. |
| Jeu de base | Configuration dans laquelle les mods ajoutés sont désactivés. |

## Termes de la création {#create-terms}
| Terme | Sens |
| --- | --- |
| Mode Dieu | Mode d’édition dans Mes mondes. Les attaques ennemies ne blessent pas le personnage. |
| Popit | Menu de sélection des outils et des matériaux. |
| Curseur du Popit | Curseur pour sélectionner, saisir et placer les objets. |
| Test en direct | Jouer sur place dans le monde en cours de création. |
| Partie complète | Jouer une copie du projet et retrouver la version d’avant l’essai en revenant à l’édition. |

[Jouer dans un monde créé](article:workshop#playtest)`
  })
});
