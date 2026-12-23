# grist-graphique

> **Widget de mise en page pour Grist, clé en main.** Il transforme les tables d'un document Grist en tableaux de bord au Système de design de l'État (DSFR) : indicateurs chiffrés, graphiques, tableaux croisés, filtres et données croisées d'un clic.

Tout se règle dans Grist, sans toucher au code. Le dépôt ne contient que le code : aucune donnée, aucun contenu propre à un usage.

## À quoi ça sert

Les graphiques intégrés à Grist offrent peu de types, peu de calculs et se règlent difficilement. Ce widget répond à un besoin plus large : **suivre une activité avec des indicateurs**, présenter des statistiques et les diffuser, en interne ou au public.

| Vous avez | Vous obtenez |
| --- | --- |
| Une ou plusieurs tables Grist (demandes, actions, inscriptions, dépenses, projets…) | Un ou plusieurs tableaux de bord, dans Grist ou en page web publique |
| Des dates | Des évolutions par jour, semaine, mois, trimestre ou année (année civile ou scolaire) |
| Des choix, des listes, des références | Des répartitions, des classements, des croisements |
| Des nombres | Des sommes, moyennes, médianes, minimums, maximums, parts en pourcentage |

Un graphique seul est un tableau de bord d'un seul bloc : un même outil couvre les deux usages.

Démonstration avec des données fictives : <https://lab17bis.github.io/grist-graphique/v1/?demo>

## Ce que le widget sait faire

- **Quatre types de blocs** :
  - **indicateur chiffré**, avec comparaison à la période précédente, objectif et barre de progression, petite courbe d'évolution ;
  - **graphique** ;
  - **tableau** : croisé avec totaux (que le lecteur peut **explorer** : choisir lui-même les lignes, les colonnes et la valeur des cases parmi celles que vous proposez), liste de lignes (les colonnes de choix y prennent la forme de pastilles aux couleurs de Grist), ou **plusieurs mesures** (une colonne par mesure, avec sa condition propre, son unité, un écart au total au sens favorable réglable, une ligne de total calculée sur l'ensemble et un tri par clic sur les en-têtes) ;
  - **texte** de présentation ou de lecture.
- **13 graphiques** : barres verticales ou horizontales (côte à côte, empilées, à 100 %), courbes, aires, barres et courbe combinées sur deux axes, secteurs, anneau avec total, entonnoir, carte proportionnelle, radar, carte de chaleur, nuage de points, jauge.
- **Lisibilité** : chaque mesure d'un graphique combiné a sa propre unité et ses décimales (par exemple des % sur les barres, des jours sur la courbe), appliquées aux valeurs, aux infobulles et à l'axe. Les valeurs des barres et de la courbe ne se superposent pas. Dans une tuile étroite, secteurs et anneau passent en légende avec la valeur de chaque part. Les « libellés courts » (un `libellé=court` par ligne) remplacent un choix trop long dans les légendes, étiquettes et axes, sans modifier la table.
- **Calculs** : nombre de lignes, valeurs différentes, somme, moyenne, médiane, minimum, maximum, cellules remplies, part des lignes qui vérifient une condition. Cumul, pourcentage, N premiers et « Autres ».
- **Croisement des données** :
  - une deuxième colonne pour croiser (une couleur par valeur) ;
  - des conditions par bloc ;
  - des filtres communs au tableau de bord (période, valeurs à choix multiples), avec les bornes de la période écrites en clair ;
  - un **clic sur une barre ou une part filtre tout le tableau de bord**.
  - un bloc **valeur unique** (état d'une démarche, date de dernière mise à jour) et un bouton **Imprimer** qui ouvre une version complète, filtres écrits, au format choisi à l'impression ou toujours en A4 au choix de l'auteur, sans bloc coupé en bas de page.
- **Plusieurs tables** dans un même tableau de bord. Les filtres s'appliquent à toutes les tables qui ont la colonne, ou à la colonne correspondante choisie pour une table où elle porte un autre nom (une référence, par exemple). Les références sont affichées par leur libellé, et une liste de choix compte pour chacune de ses valeurs.
- **Proposition automatique** : à partir d'une table, l'éditeur propose des indicateurs, une évolution dans le temps et des répartitions, à ajuster ensuite.
- **Plusieurs tableaux de bord** par document, avec une navigation entre eux.
- **Charte de l'État** :
  - en-tête et pied de page configurables (bloc-marque, logo, titre, boutons, liens), communs aux autres outils de la famille ;
  - couleurs illustratives du DSFR, police Marianne ;
  - reprise des couleurs des choix définies dans Grist.
- **Couleurs du DSFR, contrastes vérifiés** : les palettes n'utilisent que des tokens du DSFR et chaque couleur atteint au moins 3:1 sur fond blanc (RGAA, éléments graphiques). Les teintes claires du DSFR (moutarde, tournesol, macaron, terre battue…) sont remplacées par leurs variantes foncées. Contrôle automatique : `node tests/contrastes.js`. Les couleurs libres (sélecteur de couleur, couleurs des choix reprises de Grist, filet supérieur) sont contrôlées à l’affichage : sous 3:1, la teinte est remplacée par la palette DSFR.
- **Seuils d'alerte** : un indicateur peut porter deux seuils (« À surveiller », « Critique ») et le sens favorable. Il affiche alors un statut vert, orange ou rouge, en texte et en couleur. Utile pour le management visuel ([grist-management](https://github.com/lab17bis/grist-management)).
- **Accessibilité** : chaque graphique a sa table de données (« Voir les données »), une description pour les lecteurs d'écran, et des motifs pour distinguer les couleurs sans se fier à la teinte (automatiques au-delà de 4 couleurs, réglables : automatique, toujours, jamais).
- **Alertes** : quand des indicateurs ont franchi leur seuil, une alerte du Système de design de l'État s'affiche en haut (une par gravité, avec un lien vers chaque indicateur). Elle suit les filtres choisis et se retire dans les réglages.
- **Exports** : un menu *Exporter ce bloc*, identique sur tous les blocs (graphique, tableau, indicateur, valeur unique, texte) : image PNG (téléchargée ou copiée), données CSV (téléchargées ou copiées en tabulé, prêtes à coller dans un tableur) ; impression du tableau de bord. Les entrées *image* et *données* se retirent séparément pour chaque tableau de bord (*Réglages › Blocs*, « Téléchargements proposés aux lecteurs »). Retirer un bouton ne protège pas les données (voir « Page publique » plus bas) : c'est un choix d'affichage.

## Le brancher en 5 minutes

1. **Partir du modèle** (recommandé) : téléchargez [`modele/modele-grist-graphique.grist`](modele/modele-grist-graphique.grist), puis importez-le dans Grist (*Ajouter › Importer un document*). Il contient une table d'exemple vide et les pages de l'éditeur et de la lecture. Vous pouvez aussi partir de votre propre document.
2. **Ajouter l'éditeur** : ajoutez une vue *Personnalisée* (sur n'importe quelle table : ses réglages y seront enregistrés), avec l'adresse `https://lab17bis.github.io/grist-graphique/v1/editeur.html`, et accordez l'**accès complet**.
3. **Composer** : cliquez sur *Proposer* pour partir d'une table, ou ajoutez vos blocs un à un. Chaque bloc ouvert montre son aperçu avec vos données. Cliquez sur *Enregistrer*.
4. **Consulter dans Grist** : avec la même adresse, chaque vue Grist affiche soit l'éditeur, soit la page d'usage (onglet *Publication*, rubrique *Affichage de cette vue Grist*, puis *Enregistrer* en haut à droite de la vue Grist pour garder le choix) ; en page d'usage, le lien *Éditer le widget*, en bas de page, rouvre l'éditeur. La page de lecture `https://lab17bis.github.io/grist-graphique/v1/index.html` (accès complet) reste disponible : son bouton *Configurer* ouvre l'éditeur, et *Fermer l'éditeur* y ramène. Chaque personne voit les données selon ses droits.
5. **Diffuser** (facultatif) : partagez le document en lecture publique. L'onglet *Publication* vérifie l'accès et donne le lien de la page :
   `https://lab17bis.github.io/grist-graphique/v1/?grist=<lien du document>&table=<table des réglages>`

## Le régler

| Onglet de l'éditeur | Ce qu'on y règle |
| --- | --- |
| Réglages › Blocs | Tableaux de bord (titre, introduction, début de l'année, téléchargements proposés aux lecteurs, format de la page imprimée), ajout, ordre, largeur et réglages de chaque bloc (dont, pour un tableau croisé, l'exploration par le lecteur), avec aperçu immédiat |
| Réglages › Filtres | Filtres affichés en haut du tableau de bord et valeur sélectionnée à l'ouverture |
| Réglages › Export et import | Réglages en JSON, à copier ou à reprendre dans un autre document (aucune donnée) |
| En-tête et pied | Logo, bloc-marque, titre, sous-titre, boutons, pied de page, mention d'accessibilité |
| Aperçu | Le tableau de bord complet, filtres et clics compris |
| Publication | Vue de lecture dans Grist, lien public, vérification de ce qui est lisible, code d'intégration |
| Statistiques | Visites des pages du document : par jour, par heure, par page (voir « Statistiques de visite ») |

Les réglages sont enregistrés en JSON dans la **description de la colonne `Config_graphique`** de la table où l'éditeur est placé. Ne supprimez pas cette colonne.

## Le reprendre et l'adapter

- **L'utiliser tel quel** : pointez vos documents Grist vers les adresses ci-dessus. Aucune installation n'est nécessaire.
- **L'héberger chez vous** : copiez le dépôt (*Fork*), activez GitHub Pages ou déposez les fichiers sur n'importe quel serveur web statique. Aucune compilation n'est nécessaire.
- **Réutiliser des tableaux de bord** : le sous-onglet *Export et import* de *Réglages* exporte et importe les réglages en JSON. Ils ne contiennent aucune donnée.
- **Modifier le code** :

| Fichier | Rôle |
| --- | --- |
| `index.html`, `js/lecture.js` | Page de lecture : publique, démonstration ou vue dans Grist |
| `editeur.html`, `js/editeur.js`, `css/editeur.css` | Éditeur (widget Grist) |
| `js/calcul.js` | Filtres, regroupements, agrégations, tableaux croisés, formats (sans accès réseau ni affichage) |
| `js/donnees.js` | Lecture des tables Grist : widget, API publique, démonstration |
| `js/tableau.js`, `css/tableau.css` | Rendu des tableaux de bord et des graphiques |
| `js/page-dsfr.js`, `js/page-editeur.js`, `css/page.css` | En-tête et pied de page configurables, communs aux outils `grist-*` |
| `exemples/demo.json` | Réglages et données fictives de la démonstration |
| `modele/` | Modèle de document Grist sans données, à importer |
| `vendor/` | DSFR 1.15.4 et [Apache ECharts](https://echarts.apache.org/) 6.1, embarqués |

## Fonctionnement et sécurité

```
Visiteur ──> page DSFR (ce dépôt, GitHub Pages)
         ──> Grist : tables lues avec les droits de la personne (widget) ou sans identifiant (page publique)
         ──> calculs et graphiques dans le navigateur
```

- Les calculs se font dans le navigateur, à partir des lignes que la personne a le droit de lire. Rien ne transite par GitHub.
- **Exploration d'un tableau croisé** : le réglage du bloc est l'affichage de départ. Les choix du lecteur (lignes, colonnes, valeur des cases) ne sont ni enregistrés ni partagés : ils servent à sa lecture et disparaissent au rechargement. Les colonnes proposées sont celles que vous cochez ; avec plus de 30 lignes ou 12 colonnes, le reste est regroupé dans « Autres » et les dates sont regroupées par année. L'exploration ne croise que les lignes d'**une seule table** : Grist ne relie pas des tables de documents différents. Pour croiser des données venues de plusieurs documents, rassemblez-les d'abord dans un seul document.
- **Page publique** : la page lit le document comme un visiteur anonyme. Toutes les lignes et colonnes lisibles des tables utilisées sont donc consultables par l'API, pas seulement les chiffres affichés. Pour ne diffuser que des chiffres agrégés, faites calculer le tableau de bord sur des **tables de synthèse** Grist et réservez la lecture publique à celles-ci avec les règles d'accès. L'onglet *Publication* indique ce qui est lisible.
- Paramètres d'adresse : `?demo` pour la démonstration, `&tableau=<id>` pour ouvrir un tableau de bord précis, `&integre=1` pour masquer l'en-tête et le pied de page (intégration dans un autre site).

## Autres formes de graphiques

- **Satisfaction** : pour une échelle de réponses (de « pas du tout d'accord » à « tout à fait d'accord », ou de 1 à 5). Les réponses défavorables partent vers la gauche, les favorables vers la droite, les neutres au centre.
- **Tranches** : pour une colonne de nombres (âge, montant, durée). Bornes proposées, modifiables ; la médiane est marquée.
- **Territoire** : une carte des départements, à partir d'un code postal, d'un code commune, d'un numéro ou d'un nom de département. Les contours (IGN, Admin Express, licence ouverte) sont dans le dépôt : rien n'est envoyé à l'extérieur. Le tableau des valeurs accompagne la carte.
- **Repères** : une date, une période ou une cible, avec son libellé, sur les courbes et les barres.
- **Partir d'un modèle** : l'éditeur reconnaît les tables des autres outils et prépare un tableau de bord, à ajuster ensuite.

## Statistiques de visite

L'onglet *Statistiques* de l'éditeur compte les affichages des pages du document : pages publiques et vues dans Grist. Il donne le nombre de visites par jour (ou par mois), les heures les plus fréquentées, le détail par page, et permet de filtrer par page et par type d'affichage.

- **Mise en route, une fois par document** : *Créer le compteur de visites* ajoute une table `Visites` (moment, outil, page, contexte) et une page « Formulaire des visites », publiée ; il reste à copier le lien de ce formulaire (bouton *Copier le lien* de la page) et à le coller dans l'onglet. Tous les widgets du document partagent ensuite ce compteur.
- **Rien d'identifiant** : ni adresse IP, ni cookie, ni identifiant, rien n'est gardé dans le navigateur. Le moment de la visite est posé par Grist à l'arrivée de la ligne. Chaque affichage passe par le formulaire publié (droit d'ajout seul) : il n'apparaît pas dans l'historique d'annulation des personnes connectées, et une personne en lecture seule est comptée.
- **Ce qui n'est pas compté** : les robots qui se déclarent, les navigateurs pilotés par un programme, les pages jamais affichées à l'écran (onglet en arrière-plan, préchargement) et celles restées moins de 3 secondes sans aucune action. Une page compte une fois par chargement ; une personne qui revient trois fois compte trois fois.
- **Réglages** : compter ou non les vues dans Grist ; effacer les visites de plus de 13 mois.
- C'est un indicateur, pas une mesure exacte : un robot qui imite un navigateur peut être compté, et une ligne peut être ajoutée à la main par le lien du formulaire. Le code est commun à tous les widgets (`commun/visites.js`).

## Limites

- Les données sont recalculées dans le navigateur : au-delà de quelques dizaines de milliers de lignes, préférez des tables de synthèse.
- Dans Grist, le tableau de bord se recalcule quand la table des réglages change, ou avec le bouton *Actualiser les données*.
- Les filtres communs relient les tables par le **nom** de la colonne, ou par la colonne correspondante choisie table par table (*Réglages › Filtres*).
- Aucun audit RGAA n'a été mené.

## Version stable et version en cours

Dans Grist, utilisez l'adresse de la **version stable** : `https://lab17bis.github.io/grist-graphique/v1/`. Elle ne change que pour corriger un défaut, sans toucher aux tables ni aux réglages. Une évolution qui les modifie paraît sous une nouvelle adresse (`v2/`) : les documents déjà en service restent sur `v1/` tant que vous ne changez pas l'adresse du widget.

### Annoncer une nouvelle version

Le fichier `versions.json`, à la racine du dépôt, permet d'annoncer une future version (`v2/`) aux documents en service. Tant que `proposer` vaut `false`, rien ne s'affiche. Une fois à `true`, les propriétaires d'un document voient un bandeau dans l'éditeur du widget : ils lisent les nouveautés, puis changent de version d'un clic, pour ce widget ou pour tous ceux du document. Seule l'adresse du widget change dans les vues ; les données, les tables, les réglages et les règles d'accès restent en place, et le retour en arrière est possible. Le format du fichier est décrit au début de `commun/migration.js`.

L'adresse sans numéro (`https://lab17bis.github.io/grist-graphique/`) suit la version en cours de développement. Elle sert à essayer les nouveautés ; ne l'utilisez pas pour un document en service.

Pour publier une nouvelle version stable : essayez d'abord à l'adresse sans numéro, puis lancez `sh outils/publier-version.sh 1` (ou `2` pour une version qui change les tables). Le script contrôle les pages, copie la version, pose une étiquette et publie. En cas de problème, `sh outils/revenir-version.sh <étiquette>` (ou `<commit> 1`) remet la version stable dans un état antérieur.

## Données partagées avec les autres outils

Plusieurs outils de la même famille peuvent travailler dans un même document Grist. Ils suivent une règle commune pour ne pas dupliquer les données :

- **Une seule table `Personnes`** par document. Colonne commune : `Nom`. Colonnes facultatives reconnues par tous : `Email` et `Structure` (référence à `Structures`). Un outil lit cette table si elle existe et la crée seulement si elle manque. Il n'y ajoute que ses propres colonnes.
- **Une seule table `Structures`** pour les équipes, services ou établissements : `Nom`, `Sigle`, `Type`, `Parent` (structure de rattachement).
- **Aucun outil ne supprime ni ne renomme** une table ou une colonne qu'il n'a pas créée.
- **Seul ou relié** : chaque outil fonctionne seul. Quand les tables d'un autre outil sont présentes dans le document, il propose des liens facultatifs (colonnes `…_fiche` calculées par Grist, passerelles d'un outil à l'autre) ; rien n'est ajouté sans un clic d'un propriétaire, et retirer un lien ne perd aucune donnée.
- **Les autres tables portent des noms propres à chaque outil**, pour éviter les collisions (par exemple `Actions` pour grist-projet, `Actions_reunion` pour grist-reunion). Les réglages sont rangés dans la description d'une colonne technique propre à l'outil (`Config_…`).
- **Identifier la personne connectée** : un widget ne connaît pas l'adresse de la personne connectée. Les colonnes « créé par » utilisent une formule `user.Email` calculée à la création. Seul un outil qui doit relier la personne connectée à sa fiche crée la table `Comptes`.

Ce que fait cet outil : Il ne crée aucune table : il lit celles du document, `Personnes` et `Structures` comprises, ce qui permet par exemple de compter des personnes par structure.

## Espaces clés en main

Ce widget est déjà assemblé, avec d'autres, dans des **espaces** : des documents Grist complets à importer en une fois, vides ou avec un exemple fictif.

- [espace-pilotage](https://github.com/lab17bis/espace-pilotage) : piloter une équipe : management visuel, réunions, projets et indicateurs.
- [espace-accompagnement](https://github.com/lab17bis/espace-accompagnement) : suivre les sollicitations : offre de service, fiches contact, satisfaction et indicateurs.
- [espace-sondage](https://github.com/lab17bis/espace-sondage) : mener une enquête : questionnaire, suivi des répondants et indicateurs.
- [espace-communaute](https://github.com/lab17bis/espace-communaute) : animer une communauté de pratique ou un réseau : membres, groupes, rencontres et présences, ressources partagées (proposées aussi par formulaire public), retours et indicateurs.
- [espace-contributions](https://github.com/lab17bis/espace-contributions) : faire participer : boîte à idées, valorisation des réalisations des équipes, votes et suites données.
- [espace-evenement](https://github.com/lab17bis/espace-evenement) : organiser un événement : programme, inscriptions avec places et liste d'attente, émargement, ressources, satisfaction et bilan.
- [espace-referentiel](https://github.com/lab17bis/espace-referentiel) : recenser des démarches, applications ou textes de référence, leurs responsables et leurs dates de révision.

## Autres outils de la même famille

- [grist-questionnaire](https://github.com/lab17bis/grist-questionnaire) : questionnaires au DSFR avec logique conditionnelle.
- [grist-catalogue](https://github.com/lab17bis/grist-catalogue) : catalogue public de fiches au DSFR.
- [grist-projet](https://github.com/lab17bis/grist-projet) : espace d'équipe pour gérer des projets.
- [grist-reunion](https://github.com/lab17bis/grist-reunion) : réunions : ordre du jour, séance, compte rendu et suivi des actions.
- [grist-management](https://github.com/lab17bis/grist-management) : écran de management visuel d'équipe.
- [grist-consultation](https://github.com/lab17bis/grist-consultation) : consultations : boîte à idées, valorisation des réalisations, votes et suites données.
- [grist-annuaire](https://github.com/lab17bis/grist-annuaire) : annuaire des personnes et des structures d'un document : recherche, fiches, doublons, import, protection des données.
- [grist-carte](https://github.com/lab17bis/grist-carte) : carte interactive des lignes d'une table, au fond de l'IGN.
- [grist-graphe](https://github.com/lab17bis/grist-graphe) : cartographie des acteurs et de leurs liens.

Les widgets qui ont un en-tête et un pied de page partagent les mêmes réglages.

## Écosystème

- **[Grist](https://grist.numerique.gouv.fr)** : tableur-base de données libre ([gristlabs/grist-core](https://github.com/gristlabs/grist-core)), proposé aux agents publics par la [DINUM](https://www.numerique.gouv.fr/) dans [La Suite numérique](https://lasuite.numerique.gouv.fr/).
- **[Système de design de l'État (DSFR)](https://www.systeme-de-design.gouv.fr/)** ([GouvernementFR/dsfr](https://github.com/GouvernementFR/dsfr)). Son usage est réservé aux sites des services de l'État.
- **[Apache ECharts](https://echarts.apache.org/)** : bibliothèque de graphiques libre (licence Apache 2.0).
- **[Communauté Grist francophone](https://forum.grist.libre.sh/)**.

## Mots-clés

Grist, widget Grist, widget de mise en page, tableau de bord, indicateurs, KPI, graphiques, statistiques, data visualisation, dataviz, tableau croisé, suivi d'activité, pilotage, DSFR, Système de design de l'État, La Suite numérique, DINUM, service public, administration, clé en main, logiciel libre.

## Licence

Code sous licence MIT (voir `LICENSE`). Le DSFR (`vendor/dsfr/`) et Apache ECharts (`vendor/echarts/`, licence Apache 2.0) conservent leurs licences.

Conçu par le Lab 17 bis, laboratoire d'innovation publique de l'académie de Reims. Contact : <lab17bis@ac-reims.fr>

Widget conçu par le Lab 17 bis, le laboratoire d'innovation publique de l'académie de Reims.
