/*
 * Tableaux de bord prêts : reconnaît les tables installées par les autres widgets (projets, réunions, budget,
 * consultation, management) ou une enquête, et propose des blocs déjà réglés.
 * Rien n'est créé dans Grist : un modèle n'est qu'un jeu de réglages, à ajuster ensuite comme les autres.
 *
 * Modeles.lister(schema) → [{ id, titre, texte, tables, blocs, filtres }] : seulement les modèles dont les tables existent.
 */
(function (global) {
  "use strict";
  var FINI = ["Fait", "Abandonné"];

  function lister(schema) {
    var T = schema.tables, out = [];
    function a(t, cols) { return !!T[t] && cols.every(function (c) { return !!T[t].colonnes[c]; }); }
    // Un bloc n'est proposé que si toutes les colonnes dont il a besoin existent.
    function collecteur() {
      var blocs = [];
      return { blocs: blocs, si: function (t, cols, b) { if (a(t, cols)) { b.table = t; blocs.push(b); } return this; } };
    }
    function nb(titre, lib, filtres, plus) { return Object.assign({ type: "indicateur", titre: titre, largeur: 3, mesures: [{ fonction: "nombre" }], libelleValeur: lib, filtres: filtres || [] }, plus || {}); }
    function somme(titre, col, lib, filtres, plus) { return Object.assign({ type: "indicateur", titre: titre, largeur: 3, mesures: [{ fonction: "somme", colonne: col }], libelleValeur: lib, filtres: filtres || [], format: { unite: "€", decimales: 0 } }, plus || {}); }
    function graphe(forme, titre, largeur, axe, plus) { return Object.assign({ type: "graphique", forme: forme, titre: titre, largeur: largeur, axe: axe, mesures: [{ fonction: "nombre" }] }, plus || {}); }
    function modele(m, c) { if (c.blocs.length >= 3) { m.blocs = c.blocs; m.tables = c.blocs.map(function (b) { return b.table; }).filter(function (t, i, l) { return l.indexOf(t) === i; }); out.push(m); } }
    var retard = [{ colonne: "Etat", operateur: "hors", valeur: FINI }], c;

    // Projets
    c = collecteur();
    var vivants = a("Projets", ["Archive"]) ? [{ colonne: "Archive", operateur: "faux" }] : [];
    c.si("Projets", ["Etat"], nb("Projets en cours", "projets", vivants.concat([{ colonne: "Etat", operateur: "parmi", valeur: ["En cours"] }])))
      .si("Actions", ["Etat", "Fin"], nb("Actions en retard", "date de fin passée", retard.concat([{ colonne: "Fin", operateur: "periode", valeur: "passe" }]), { sensFavorable: "baisse", accent: "#B34000" }))
      .si("Projets", ["Jours_sans_activite", "Phase"], nb("Projets sans nouvelle", "sans activité depuis 60 jours", vivants.concat([{ colonne: "Jours_sans_activite", operateur: "supEgal", valeur: 60 }, { colonne: "Phase", operateur: "hors", valeur: ["Clos"] }]), { sensFavorable: "baisse" }))
      .si("Actions", ["Etat"], { type: "indicateur", titre: "Actions faites", largeur: 3, mesures: [{ fonction: "taux", condition: { colonne: "Etat", operateur: "parmi", valeur: ["Fait"] } }], format: { unite: "%", decimales: 0 }, libelleValeur: "des actions" })
      .si("Projets", ["Phase"], graphe("barres", "Projets par phase", 8, { colonne: "Phase", tri: "choix" }, { filtres: vivants, etiquettes: true }))
      .si("Actions", ["Etat"], graphe("anneau", "Actions par état", 4, { colonne: "Etat", tri: "choix" }))
      .si("Projets", ["Structure_porteuse"], graphe("barres-h", "Projets par structure porteuse", 6, { colonne: "Structure_porteuse", limite: 8 }, { filtres: vivants, etiquettes: true }))
      .si("Projets", ["Thematiques"], graphe("barres-h", "Projets par thématique", 6, { colonne: "Thematiques", limite: 8 }, { filtres: vivants, etiquettes: true }));
    if (a("Projets", ["Titre", "Phase"])) {
      modele({ id: "projets", dessin: "barres", titre: "Suivi des projets", texte: "Projets par phase, actions en retard, charge par structure, projets sans nouvelle.",
        filtres: [["Phase", "Phase"], ["Structure_porteuse", "Structure"]].filter(function (f) { return a("Projets", [f[0]]); }).map(function (f) { return { colonne: f[0], libelle: f[1] }; }) }, c);
    }

    // Réunions
    c = collecteur();
    c.si("Reunions", ["Date"], nb("Réunions", "cette année", [], { comparaison: { colonne: "Date", periode: "annee" } }))
      .si("Decisions", ["Reunion"], nb("Décisions", "enregistrées"))
      .si("Actions_reunion", ["Etat", "Echeance"], nb("Actions en retard", "échéance passée", retard.concat([{ colonne: "Echeance", operateur: "periode", valeur: "passe" }]), { sensFavorable: "baisse", accent: "#B34000" }))
      .si("Points", ["Statut"], nb("Points reportés", "à reprendre", [{ colonne: "Statut", operateur: "parmi", valeur: ["Reporté"] }], { sensFavorable: "baisse" }))
      .si("Avis_reunion", ["Note"], { type: "indicateur", titre: "Utilité des réunions", largeur: 3, mesures: [{ fonction: "moyenne", colonne: "Note" }], format: { unite: "/ 5", decimales: 1 }, libelleValeur: "note moyenne" })
      .si("Reunions", ["Date"], graphe("barres", "Réunions par mois", 8, { colonne: "Date", pas: "mois" }))
      .si("Actions_reunion", ["Etat"], graphe("anneau", "Actions par état", 4, { colonne: "Etat", tri: "choix" }))
      .si("Reunions", ["Instance"], graphe("barres-h", "Réunions par instance", 6, { colonne: "Instance", limite: 8 }, { etiquettes: true }))
      .si("Points", ["Type"], graphe("barres-h", "Points par type", 6, { colonne: "Type" }, { etiquettes: true }));
    if (a("Reunions", ["Titre", "Date"])) { modele({ id: "reunions", dessin: "barres-h", titre: "Vie des réunions", texte: "Actions faites et en retard, décisions, points reportés, rythme par mois et par instance.", filtres: [{ colonne: "Date", libelle: "Période" }] }, c); }

    // Budget
    c = collecteur();
    var valides = a("Budget_lignes", ["Annule"]) ? [{ colonne: "Annule", operateur: "faux" }] : [];
    var depenses = a("Budget_lignes", ["Nature"]) ? valides.concat([{ colonne: "Nature", operateur: "parmi", valeur: ["Dépense"] }]) : valides;
    c.si("Budgets", ["Montant_alloue"], somme("Enveloppe", "Montant_alloue", "allouée"))
      .si("Budget_lignes", ["Montant_engage"], somme("Engagé", "Montant_engage", "de dépenses", depenses))
      .si("Budget_lignes", ["Montant_paye"], somme("Payé", "Montant_paye", "de dépenses", depenses))
      .si("Budgets", ["Reste"], somme("Reste", "Reste", "à engager"))
      .si("Budget_lignes", ["Date", "Montant_engage"], graphe("lignes", "Engagé cumulé", 8, { colonne: "Date", pas: "mois" }, { mesures: [{ fonction: "somme", colonne: "Montant_engage", libelle: "Engagé" }], cumul: true, filtres: depenses, format: { unite: "€", decimales: 0 } }))
      .si("Budget_lignes", ["Categorie", "Montant_engage"], graphe("anneau", "Répartition par catégorie", 4, { colonne: "Categorie", limite: 6 }, { mesures: [{ fonction: "somme", colonne: "Montant_engage" }], filtres: depenses, format: { unite: "€", decimales: 0 }, pourcentage: true }))
      .si("Budgets", ["Intitule", "Montant_alloue", "Engage"], graphe("barres-h", "Alloué et engagé par budget", 12, { colonne: "Intitule", limite: 10 }, { mesures: [{ fonction: "somme", colonne: "Montant_alloue", libelle: "Alloué" }, { fonction: "somme", colonne: "Engage", libelle: "Engagé" }], format: { unite: "€", decimales: 0 } }));
    if (a("Budgets", ["Intitule", "Montant_alloue"])) { modele({ id: "budget", dessin: "lignes", titre: "Exécution du budget", texte: "Enveloppe, engagé et payé, courbe cumulée par mois, répartition par catégorie.", filtres: a("Budgets", ["Exercice"]) ? [{ colonne: "Exercice", libelle: "Exercice" }] : [] }, c); }

    // Consultations
    c = collecteur();
    c.si("Propositions", ["Titre"], nb("Propositions", "déposées"))
      .si("Votes", ["Proposition"], nb("Votes", "exprimés"))
      .si("Propositions", ["Statut"], nb("Propositions retenues", "retenues, en cours ou réalisées", [{ colonne: "Statut", operateur: "parmi", valeur: ["Retenue", "En cours", "Réalisée"] }]))
      .si("Propositions", ["Deposee_le"], graphe("lignes", "Dépôts par semaine", 8, { colonne: "Deposee_le", pas: "semaine" }))
      .si("Propositions", ["Statut"], graphe("anneau", "Suite donnée", 4, { colonne: "Statut", tri: "choix" }))
      .si("Propositions", ["Theme"], graphe("barres-h", "Propositions par thème", 6, { colonne: "Theme", limite: 8 }, { etiquettes: true }))
      .si("Propositions", ["Consultation"], graphe("barres-h", "Propositions par consultation", 6, { colonne: "Consultation", limite: 8 }, { etiquettes: true }));
    if (a("Consultations", ["Titre"]) && a("Propositions", ["Titre"])) { modele({ id: "consultations", dessin: "anneau", titre: "Participation", texte: "Propositions déposées, votes, suite donnée et rythme des dépôts.", filtres: a("Propositions", ["Consultation"]) ? [{ colonne: "Consultation", libelle: "Consultation" }] : [] }, c); }

    // Management
    c = collecteur();
    c.si("Signalements", ["Statut"], nb("Signalements ouverts", "à traiter", [{ colonne: "Statut", operateur: "hors", valeur: ["Résolu"] }], { sensFavorable: "baisse" }))
      .si("Signalements", ["Statut", "Gravite"], nb("Bloquants", "non résolus", [{ colonne: "Statut", operateur: "hors", valeur: ["Résolu"] }, { colonne: "Gravite", operateur: "parmi", valeur: ["Bloquante"] }], { sensFavorable: "baisse", accent: "#B34000" }))
      .si("Meteo", ["Date", "Statut"], graphe("barres", "Météo par semaine", 8, { colonne: "Date", pas: "semaine" }, { series: { colonne: "Statut" }, empile: "100" }))
      .si("Signalements", ["Rubrique"], graphe("barres-h", "Signalements par rubrique", 4, { colonne: "Rubrique" }, { etiquettes: true }))
      .si("Tensions_charge", ["Semaine", "Tension"], graphe("barres", "Tension de la charge", 12, { colonne: "Semaine", pas: "semaine" }, { series: { colonne: "Tension" }, empile: "oui" }));
    if (a("Meteo", ["Statut", "Rubrique"])) { modele({ id: "management", dessin: "barres", titre: "Management visuel", texte: "Signalements ouverts et bloquants, météo de l'équipe semaine par semaine, tension de la charge.", filtres: [] }, c); }

    // Enquêtes : des colonnes de choix qui partagent la même échelle de réponses.
    Object.keys(T).forEach(function (t) {
      var g = questionsDe(T[t].colonnes);
      if (g.length < 2) { return; }
      var date = Object.keys(T[t].colonnes).filter(function (k) { return /^Date/.test(T[t].colonnes[k].type); })[0];
      c = collecteur();
      c.si(t, [], nb("Réponses", "reçues", [], { largeur: date ? 4 : 12 }));
      if (date) { c.si(t, [date], graphe("barres", "Réponses par mois", 8, { colonne: date, pas: "mois" }, { hauteur: 220 })); }
      c.si(t, g, { type: "graphique", forme: "satisfaction", titre: "Satisfaction", largeur: 12, questions: g });
      out.push({ id: "enquete-" + t, dessin: "satisfaction", titre: "Résultats d'enquête", texte: g.length + " questions qui partagent la même échelle, comparées d'un coup d'œil.", tables: [t], blocs: c.blocs, filtres: date ? [{ colonne: date, libelle: "Période" }] : [] });
    });
    return out;
  }

  // Le plus grand groupe de colonnes de choix ayant les mêmes réponses, toutes reconnues comme une échelle.
  function questionsDe(colonnes) {
    var groupes = {}, F = global.FormesLab;
    Object.keys(colonnes).forEach(function (k) {
      var c = colonnes[k];
      if (c.type !== "Choice" || !c.choix || c.choix.length < 3 || c.choix.length > 8 || !F.estEchelle(c.choix)) { return; }
      var cle = c.choix.slice().sort().join("|");
      (groupes[cle] = groupes[cle] || []).push(k);
    });
    return Object.keys(groupes).map(function (k) { return groupes[k]; }).sort(function (a, b) { return b.length - a.length; })[0] || [];
  }

  global.Modeles = { lister: lister, questionsDe: questionsDe };
})(typeof window !== "undefined" ? window : globalThis);
