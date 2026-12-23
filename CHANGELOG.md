# Journal des modifications

Les adresses `/v1/` ne changent pas : chaque version ajoute ou corrige, sans retirer ce qui existe.

## Version 2, 2026-12-23

- Version 2 : une nouvelle adresse, `v2/`. La version 1 reste en service, inchangée. Pour changer, remplacez `v1` par `v2` dans l'adresse du widget ; tables et réglages sont repris tels quels.
- Satisfaction : une échelle de réponses devient des barres centrées, défavorables à gauche, favorables à droite.
- Tranches et médiane : une colonne de nombres se répartit en tranches réglables, avec la médiane.
- Carte par département : contours de l'IGN embarqués, valeurs en couleur et en tableau ; aucune adresse n'est envoyée.
- Repères : une date ou une période annotée sur une courbe, une cible sur des barres.
- Tableaux de bord prêts à l'emploi : projets, réunions, budget, consultations, management, enquêtes. Le widget propose seulement ceux dont les tables existent.
- Bandeau de chiffres harmonisé dans tous les widgets : même présentation, mêmes repères au téléphone et en thème sombre.

## 2026-12-23

- Tableau plus large que l'écran : il défile aussi au clavier dans Safari.
- Réglages d'un bloc : titre, type et données ouverts, le reste replié, avec un rappel de ce qui est déjà réglé.
- Graphiques lisibles en thème sombre ; les images exportées restent sur fond clair.
- Clavier et lecteurs d'écran : à chaque changement d'écran, le titre reçoit le focus ; il est repris dans le titre de l'onglet du navigateur. Seuls les messages courts sont annoncés, pas la page entière.
- Thème clair, sombre ou automatique : un seul choix dans le pied de page, commun à tous les widgets.
- Bouton « Exporter », le même dans tous les widgets : tableau (CSV), image, impression ou PDF, copie. Les fichiers sont fabriqués dans le navigateur, avec les filtres en cours.
- Pied de page : liens obligatoires (mentions légales, données personnelles, cookies) et déclaration d'accessibilité à renseigner dans « En-tête et pied » ; la déclaration suit le modèle officiel et s'affiche depuis la mention du pied de page. L'onglet Publication signale ce qui manque pour une page publique.
- Volets dépliants : présentation de l'accordéon du DSFR.
- Navigation principale du DSFR, sur une seule ligne, y compris sur téléphone.
- Éditeur : la barre et ses rubriques suivent le DSFR (navigation principale, puis onglets posés sur le panneau) ; « Enregistrer » est centré dans sa ligne ; sur un écran étroit, la navigation passe dessous et défile.
- Réglages : « Dupliquer » a une icône lisible (deux feuilles) à la place d'un carré plein.

## 2026-12-22 (corrections issues de l'audit)
- Impression : le format du papier est de nouveau au choix de la personne qui imprime. L'A4 imposé le 18 décembre masquait ce choix dans certains navigateurs ; il reste disponible dans *Format de la page imprimée* (toujours en A4 portrait, toujours en A4 paysage).
- Données exportées (CSV et copie) : une cellule qui commence par `=`, `+`, `-` ou `@` n'est plus lue comme une formule par un tableur ; les nombres signés restent des nombres.
- Filtres à choix multiples : le nom annoncé aux lecteurs d'écran comprend la valeur choisie.
- Correction : plus d'erreur au redimensionnement après avoir quitté l'aperçu.
- Téléphone : les sous-rubriques des réglages s'affichent sous les onglets, et non plus au-dessus ; plus de débordement en largeur.
- Pages publiques : un bandeau prévient quand le document affiché est hébergé sur un serveur qui n'est pas reconnu comme un serveur de l'administration (`commun/instances.js`). Rien n'est bloqué. Copie hébergée ailleurs : ajoutez votre serveur à la liste.
- La page ne charge plus rien depuis jsDelivr : styles et icônes du DSFR sont dans `vendor/dsfr/`.
- Publication : contrôle rapide des pages (`tests/test_fumee.py`), étiquette à chaque version stable (`outils/publier-version.sh`) et retour arrière (`outils/revenir-version.sh`).

## 2026-12-18 (impression A4 et tableaux)
- Impression : la copie imprimable demande le format **A4 portrait** (marges 12 mm) au lieu de laisser le navigateur choisir, souvent Letter US. Réglage *Format de la page imprimée* (*Réglages › Tableau de bord*) : A4 portrait (par défaut), A4 paysage ou « celui du navigateur » pour retrouver l'ancien comportement.
- Impression : un bloc qui ne tient pas en fin de page passe en entier sur la page suivante, tableaux compris ; un tableau plus long qu'une page se poursuit sur la suivante, en-tête répété. Le titre ne reste plus seul en bas de page.
- Impression : le texte des filtres appliqués garde une taille lisible (12 pt) malgré la réduction de la page.
- Tableaux : réglage *Alignement des nombres* (à gauche, au centre, à droite), pour le tableau à plusieurs mesures et le tableau croisé. Sans réglage, rien ne change (à gauche).
- Tableau à plusieurs mesures : les titres de colonnes passent à la ligne, ce qui réduit la largeur et évite souvent le défilement horizontal.
- Tableaux : la barre de défilement horizontale est plus épaisse, de couleur et toujours visible.
- Nouveau test : `tests/test_impression_a4.py`.

## 2026-12-18 (détail du compteur de visites)
- Compteur de visites : `commun/visites.js` recopié (nouvel appel facultatif `VisitesLab.evenement()` pour compter une action sur un élément ; colonnes `Action` et `Element` de la table `Visites`, ajoutées par le bouton *Activer le suivi détaillé* de l'onglet Statistiques ; un document sans ces colonnes continue de fonctionner tel quel). Cet outil ne compte aucun élément : rien ne change pour lui ; la case du détail se règle dans l'onglet Statistiques quand il en a un.

## 2026-12-17 (menu Exporter)
- Le bouton d'export garde la taille de son icône et n'affiche plus de texte : il tourne pendant l'export, puis une coche (ou une croix en cas d'échec) apparaît 2 secondes. Le résultat reste annoncé aux lecteurs d'écran.
- Un menu *Exporter ce bloc* (icône en haut à droite), le même sur tous les blocs : télécharger l'image (PNG), copier l'image, télécharger les données (CSV), copier les données (collage direct dans un tableur). Les tableaux, indicateurs et valeurs uniques ont désormais leur image ; l'image reprend la police Marianne.
- Correction : l'ancien bouton *Image* d'un graphique téléchargeait un fichier SVG nommé « .png ». C'est maintenant un vrai PNG.
- Le titre d'un bloc étroit laisse la place à l'icône d'export, sur la même ligne.
- Les réglages « Téléchargements proposés » restent valables (retirer l'image ou les données retire les deux entrées correspondantes).

## 2026-12-17 (impression et valeur unique)
- Impression : le bouton de la page ouverte fonctionne (une fois la fenêtre d'impression fermée, un bouton *Imprimer* permet de relancer). La répartition choisie à l'écran est respectée : un bloc d'un quart de largeur reste un quart de la page.
- Valeur unique : suit désormais les filtres du tableau de bord (période, listes, clics sur les graphiques), comme les autres blocs.

## 2026-12-16 (retrait du partage de filtres)
- Le bouton *Partager les filtres*, publié plus tôt le même jour, est retiré : usage trop limité dans Grist. Rien d'autre ne change.

## 2026-12-16 (alertes de dérive)
- Alerte DSFR en haut du tableau de bord quand des indicateurs sont « Critique » ou « À surveiller » (selon leurs seuils et les filtres choisis) : une alerte par gravité, chaque indicateur est un lien qui mène au bloc. Rien ne s'affiche quand tout est conforme. Réglable (*Réglages › Blocs*, « Alertes »). Rien ne change pour les tableaux de bord existants sans seuil.

## 2026-12-16 (impression et valeur unique)
- Bouton *Imprimer le tableau de bord* : ouvre une version complète, avec les filtres choisis écrits en tête, les tableaux sans coupure ni défilement et le texte des cellules à la ligne. Réglage *Bouton « Imprimer »* dans *Blocs*, pour le retirer.
- Nouveau bloc *Valeur unique* : affiche une seule cellule d'une table (état d'une démarche, date de dernière mise à jour, plus grande date ou valeur…). Dates en toutes lettres, choix avec la couleur de Grist, nombres formatés. Les filtres du tableau de bord ne la modifient pas ; les conditions du bloc, oui.
- Alignement : champs des lignes à deux colonnes de l'éditeur (marge DSFR qui les décalait de 24 px) ; filtres (période et listes à choix multiples) sur la même ligne de départ ; boutons « Actualiser les données » et « Configurer » alignés.
- Nouveaux tests : `tests/test_valeur_impression.py`, `tests/test_editeur_valeur.py`.

## 2026-12-16 (filtres et comparaison)
- Indicateur avec comparaison : le chiffre affiché reste celui des filtres choisis. Avec la période « Toutes les dates », il n'est plus réduit à l'année en cours ; l'évolution précise alors la période comparée (« Année en cours (n) vs année précédente (m) »).
- Filtres de valeurs : choix multiples (cases à cocher), libellé choisi affiché en entier sur plusieurs lignes. Réglage `multiple: false` sur un filtre pour revenir au choix unique.
- Filtre de période : début et fin écrits en clair sous la liste (« Du 1 janvier 2026 au 31 décembre 2026 »), ou étendue des données pour « Toutes les dates ».
- Liste à choix multiples : présentation alignée sur les autres sélecteurs.
- Nouveau test : `tests/test_filtres_multiples.py`.

## 2026-12-15 (Alignement)
- Éditeur : champs d'une même ligne alignés par le bas

## 2026-12-15 (modèle)
- Modèle `.grist` : les widgets pointent vers l'adresse stable `…/v1/` (au lieu de la version en cours à la racine du dépôt).

## 2026-12-14 (exports réglables, exploration du tableau croisé)
- Téléchargements : *Réglages › Blocs* propose, pour chaque tableau de bord, de retirer le bouton *Image* (PNG des graphiques) et le bouton *Données* (CSV des blocs). Par défaut tout reste proposé : les tableaux de bord existants ne changent pas. Retirer un bouton ne protège pas les données (la page publique lit le document comme un visiteur anonyme) ; le tableau « Voir les données » sous chaque graphique reste affiché, pour l'accessibilité.
- Tableau croisé : nouvelle option *Exploration par le lecteur*. L'auteur coche les colonnes proposées pour les lignes et pour les colonnes et ajoute d'autres valeurs possibles pour les cases (nombre, somme, moyenne…, avec un libellé). Le lecteur choisit sans rien enregistrer ; choisir pour les colonnes ce qui sert de lignes (ou l'inverse) permute les deux ; le bouton *Affichage de départ* rétablit le réglage de l'auteur ; un message annonce la mise à jour aux lecteurs d'écran ; l'export CSV suit l'affichage courant. Sans l'option, rien ne change.
- Nouveaux tests : `tests/test_exploration_exports.py` (lecture) et `tests/test_editeur_exploration.py` (éditeur).

## 2026-12-09 (espacement et débordements)
- Mise en page : correction d'un défaut qui collait ou faisait chevaucher les champs, cases à cocher et boutons. Dans un volet repliable (`<details>`), Chrome récent faisait déborder chaque champ de 2 rem sur son voisin ; les champs gardent maintenant leur largeur. Les cases à cocher qui se suivent, un champ suivi d'un bouton et les grilles de champs ont un espacement régulier (fichier partagé `commun/espacement.css`).
- Écrans étroits (520 px et moins) : plus de défilement horizontal de la page ; les onglets de la barre passent sur leur propre ligne et défilent, les tableaux défilent dans leur cadre.
- Graphiques : boutons de l'en-tête d'un bloc et boutons Image et Données espacés.


## 2026-12-03 (statistiques de visite)
- Démonstration : deuxième table (`Interventions`) reliée aux filtres Période et Territoire par ses colonnes correspondantes (`exemples/demo.json` et document de démonstration). Nouveau test `tests/test_csp.py` (empreintes de sécurité des scripts de page).
- Onglet *Statistiques* dans l'éditeur : visites des pages du document (pages publiques et vues dans Grist) par jour ou par mois, par heure et par page. Compteur commun à tous les widgets (`commun/visites.js`) : une table `Visites` et un formulaire publié (droit d'ajout seul), créés d'un clic ; rien qui identifie une personne (ni adresse, ni cookie) ; robots déclarés, navigateurs pilotés et pages restées moins de 3 secondes sans action non comptés. Facultatif : sans mise en route, rien ne change. Le formulaire technique créé porte un titre explicite (« Compteur de visites », à ne pas remplir).

## 2026-12-03 (filtres communs par colonne correspondante)
- Réglages › Filtres : pour chaque autre table du tableau de bord, on peut choisir la colonne qui porte la même information sous un autre nom (par exemple une référence `Groupe_fiche` vers la table dont le filtre propose les noms). Le filtre s'applique alors aussi à cette table, et ses valeurs y sont prises. Facultatif : sans choix, rien ne change (le filtre suit le nom de la colonne).

## 2026-12-02 (passerelles entre outils)
- README : principe « seul ou relié » dans les données partagées.

## 2026-12-02 (choix en pastilles colorées)
- Bloc Tableau en « liste de lignes » : les colonnes de choix (Choice, ChoiceList) s'affichent en pastilles colorées avec la couleur de remplissage définie dans Grist ; le texte passe en noir ou en blanc selon le meilleur contraste. Une valeur sans couleur reçoit une pastille grise. L'export CSV garde le texte.
- Case « Afficher les colonnes de choix en pastilles colorées » dans l'éditeur (cochée par défaut ; décochée, le tableau affiche du texte simple).

## 2026-12-02 (tableau à plusieurs mesures)
- Bloc Tableau, nouveau type « Plusieurs mesures » : une ligne par valeur d'un regroupement, une colonne par mesure (nombre, somme, moyenne, médiane, taux…), chacune avec son libellé, son unité et ses décimales.
- Chaque mesure peut avoir sa propre condition (« ne compter que les lignes dont… »), en plus des conditions du bloc.
- Chaque mesure peut ajouter une colonne « Écart au total » : valeur de la ligne moins la valeur de la mesure sur l'ensemble des lignes filtrées, avec le signe + ou − écrit et une couleur (vert ou rouge) selon le sens favorable choisi.
- Ligne de total calculée avec la même mesure sur l'ensemble des lignes (une moyenne globale, pas une somme de moyennes).
- Tri par clic sur l'en-tête d'une colonne (croissant, décroissant, ordre d'origine), conservé quand les filtres changent.
- Le tableau suit comme les autres blocs les filtres communs et le clic sur un graphique ; l'export CSV reprend ses colonnes.

## 2026-12-01 (carte proportionnelle, démonstration)
- Carte proportionnelle : un mot n'est plus coupé au milieu dans une case étroite (retour à la ligne entre les mots, « … » sinon).
- Démonstration : le graphique combiné montre l'unité par mesure (satisfaction « / 5 » sur l'axe de droite).

## 2026-12-01 (lisibilité des graphiques)
- Barres et courbe combinées : valeurs des barres à l'intérieur, valeurs de la courbe sur pastille blanche au-dessus ; les valeurs ne se chevauchent plus et les plus grandes ne sont plus coupées (marge en haut des axes).
- Chaque mesure peut avoir sa propre unité et ses décimales (par exemple % sur les barres, rien sur la courbe) : valeurs, infobulles et axe de chaque côté.
- Secteurs et anneau dans une tuile étroite : plus d'étiquettes tronquées autour du graphique, la légende devient une liste avec la valeur de chaque part.
- Carte proportionnelle : les libellés passent à la ligne dans leur case.
- Nouveau réglage « Libellés courts » : un libellé affiché à la place d'un choix long (légendes, étiquettes, axes), sans modifier la table.

## 2026-11-30 (comparaison avec la période précédente)
- Correction : un indicateur « vs année précédente » comparait les chiffres filtrés (territoire, type…) à l'année précédente non filtrée, d'où des écarts trompeurs. La période précédente garde désormais les autres filtres actifs, sauf celui de la date comparée.

## 2026-11-27 (accès au document)
- Barre de l'éditeur : le nom du widget et son statut restent sur une ligne ; la barre ne change plus de hauteur quand le statut passe à « non enregistré ».
- Fichier commun `commun/barre.js` mis à jour (contrôle d'accès des autres widgets) ; cet éditeur garde son propre message en cas de lecture impossible.

## 2026-11-27 (export et import dans Réglages)
- L'export et l'import des réglages en JSON quittent l'onglet Publication : ils forment le sous-onglet « Export et import » de Réglages. Le contenu et le fonctionnement ne changent pas.

## 2026-11-27 (barre commune de l'éditeur)
- Barre commune à tous les widgets (fichier partagé `commun/barre.js` et `commun/barre.css`) : nom du widget et statut à gauche, onglets Réglages, En-tête et pied, Aperçu, Publication au centre, Enregistrer à droite ; barre collante en haut de l'écran.
- Les rubriques propres à l'éditeur deviennent des sous-onglets de Réglages.
- Bouton « Voir le … » retiré (l'Aperçu le remplace) ; arrivé depuis la page de lecture, un bouton « Fermer l'éditeur » y ramène.
- Même lien, deux affichages : chaque vue Grist choisit, dans Publication, l'éditeur du widget ou la page d'usage (l'Aperçu en pleine page, sans barre, avec un lien « Éditer le widget »). Le choix est une option de la vue Grist ; par défaut, rien ne change.
- Affichage de la vue : après « Appliquer à cette vue », un texte rappelle de cliquer sur Enregistrer en haut de la vue Grist pour garder le choix (vérifié dans Grist).

## 2026-11-27 (message d'accès)
- Lecture impossible : le message distingue la personne qui gère le document (accorder l'accès complet au widget) et la personne sans droit de lecture (demander un accès).

## 2026-11-27 (adresse refusée)
- Publication : une adresse de page contenant l'identifiant long du document est refusée avec un message qui explique quoi copier (Grist ignore la page dans ce cas).

## 2026-11-27 (publication réservée)

### Ajouté

- Onglet Publication : section « Lien réservé aux personnes invitées » (collez l'adresse de la page Grist, le lien en consultation plein écran se construit) et rappel de la différence entre page publique et lien réservé.

## 2026-11-27 (parts et pourcentages)

### Corrigé
- Secteurs, anneau, entonnoir et treemap avec « Étiquettes en pourcentage » : le tableau « Voir les données » affichait les effectifs suivis d'un « % » (19 devenait « 19 % » au lieu de 70 %). Il montre maintenant l'effectif et, dans une colonne « Part », sa part du total, avec les décimales du réglage. L'infobulle, l'entonnoir, le treemap et le total au centre de l'anneau affichent l'effectif sans « % » collé ; seules les parts portent le « % ». Les tables et réglages ne changent pas.

## 2026-11-25 (mention de conception)

### Ajouté
- Mention discrète en pied de page, sur l'outil comme sur ses pages publiques : « Widget conçu par le Lab 17 bis, le laboratoire d'innovation publique de l'académie de Reims ».

## 2026-11-25 (audit de sécurité)

### Sécurité
- Les liens venant des données ou des réglages sont vérifiés par le navigateur lui-même : une adresse déguisée (« java⇥script: » avec tabulation, retour à la ligne ou caractère de contrôle) n'est plus acceptée. Elle permettait, sur le portail, d'exécuter du script au clic depuis une adresse fabriquée.
- Politique de sécurité de contenu stricte : seuls les scripts du site, l'API Grist et les scripts de la page connus par leur empreinte peuvent s'exécuter. L'évaluation de texte (« unsafe-eval ») reste permise : l'API officielle de Grist en a besoin (sans elle, les widgets restaient bloqués sur « Chargement… » dans Grist le 25/11 au matin). Un script injecté (lien javascript:, attribut onerror…) est bloqué même si un filtre le laissait passer.
- Feuilles de style du DSFR chargées depuis le CDN : empreinte d'intégrité (SRI), le navigateur refuse un fichier modifié.
- Code d'intégration (iframe) : le titre est échappé, un guillemet ne casse plus le code collé sur un autre site.

## 2026-11-24 (durcissement)

### Sécurité
- Les pages ajoutent une politique de sécurité de contenu minimale (pas d'objets embarqués, pas de balise base).

## 2026-11-24 (documentation)

### Modifié
- Documentation : l'outil de consultation s'appelle désormais `grist-consultation` (ancien nom `grist-decision`).

## 2026-11-24

### Ajouté
- Page de lecture (`index.html`) dans Grist : bouton « Configurer » qui ouvre l'éditeur, à côté de « Actualiser les données ».
- Éditeur (`editeur.html`) : bouton « Voir le tableau de bord » dans la barre du haut.

### Modifié
- Quand le document n'a pas encore de tableau de bord, la page de lecture ne montre plus seulement un message : elle propose le bouton « Configurer le tableau de bord ». Un seul widget suffit pour commencer.
- L'éditeur garde ses cinq onglets (Blocs, Filtres, En-tête et pied, Aperçu, Publication) et les adresses `editeur.html` et `index.html` restent valables.

## Versions antérieures

Voir l'historique des commits.
