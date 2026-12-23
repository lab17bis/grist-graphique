/*
 * Formes de graphiques ajoutées à celles de tableau.js :
 *   satisfaction  échelle de réponses de part et d'autre d'une ligne centrale
 *   tranches      répartition d'un nombre par tranches, médiane marquée
 *   departements  carte colorée par département, avec son tableau
 * et repères datés (lignes, périodes) sur les graphiques dont l'axe est une date.
 *
 * Chaque fonction reçoit le bloc, ses lignes et la description de la table ; elle renvoie l'option ECharts
 * et les données du tableau qui l'accompagne. `kit` : fonctions communes fournies par tableau.js.
 */
(function (global) {
  "use strict";
  var C = global.Calcul;

  /* ---------- Échelle de satisfaction ---------- */

  // De la réponse la plus négative à la plus positive. L'ordre proposé se corrige dans les réglages du bloc.
  var NOTES = [
    [/pas du tout|tres (insatisf|mauvais|difficile|negati|peu)|^jamais|fortement en desaccord|inutile/, -2],
    [/plutot (pas|non|insatisf|mauvais|negati|en desaccord|difficile)|^peu |peu (satisf|utile|clair)|insatisf|mauvais|^non\b|rarement|pas (vraiment|assez|satisf|d.accord)|desaccord|difficile|negati/, -1],
    [/tout a fait|tres (satisf|bien|bon|utile|facile|positi|clair)|excellent|^toujours|^parfait|totalement|entierement/, 2],
    [/neutre|^ni |moyen|parfois|sans avis|indifferent/, 0],
    [/plutot|satisf|\bbien\b|\bbon|souvent|^oui|d.accord|utile|facile|positi|clair/, 1]
  ];
  var HORS = /ne (sais|se prononce|souhaite)|sans (reponse|opinion|objet)|non concern|^nsp$|^sans objet/;
  function plat(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").trim(); }
  function noteReponse(v) {
    var s = plat(v);
    for (var i = 0; i < NOTES.length; i++) { if (NOTES[i][0].test(s)) { return NOTES[i][1]; } }
    return null;
  }
  function ordrePropose(valeurs) {
    var l = valeurs.filter(function (v) { return v !== C.VIDE && !HORS.test(plat(v)); });
    if (l.length && l.every(function (v) { return /^-?\d+([.,]\d+)?$/.test(String(v).trim()); })) {
      return l.slice().sort(function (a, b) { return Number(String(a).replace(",", ".")) - Number(String(b).replace(",", ".")); });
    }
    var notes = l.map(noteReponse);
    if (notes.some(function (n) { return n === null; })) { return l; }
    return l.map(function (v, i) { return [v, notes[i], i]; }).sort(function (a, b) { return a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[0]; });
  }
  function lireOrdre(b, valeurs) {
    var l = String(b.ordreReponses || "").split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    return l.length ? l : ordrePropose(valeurs);
  }
  // Rouge vers bleu, sans vert : l'opposition reste visible pour les personnes daltoniennes.
  var COTES = {
    1: { non: ["#C9191E"], oui: ["#000091"] },
    2: { non: ["#C9191E", "#F0A890"], oui: ["#8BB4F2", "#000091"] },
    3: { non: ["#C9191E", "#E0705F", "#F0A890"], oui: ["#8BB4F2", "#417DC4", "#000091"] }
  };
  var CLAIRES = ["#F0A890", "#8BB4F2", "#D6D6D6"];
  function couleursEchelle(n) {
    var cote = Math.floor(n / 2), imp = n % 2, k = COTES[Math.min(3, Math.max(1, cote))];
    function serie(l, inverse) {
      var o = [];
      for (var i = 0; i < cote; i++) { o.push(l[cote <= 3 ? i : Math.round(i * (l.length - 1) / (cote - 1))]); }
      return o;
    }
    return serie(k.non).concat(imp ? ["#D6D6D6"] : [], serie(k.oui));
  }

  function satisfaction(b, lignes, t, kit) {
    var questions = (b.questions || []).filter(function (c) { return t.colonnes[c]; });
    var parColonne = b.lignesSelon !== "categorie";
    var colRep = parColonne ? questions[0] : (b.series || {}).colonne;
    if (!colRep || !t.colonnes[colRep]) { return { manque: parColonne ? "Choisissez au moins une question dans les réglages du bloc." : "Choisissez la colonne qui contient les réponses." }; }
    var ren = kit.renommeur(b), vues = {}, valeurs = [];
    (t.colonnes[colRep].choix || []).forEach(function (v) { vues[v] = 1; valeurs.push(v); });
    var rangs = {}, noms = [];
    function noter(nom, r, col) {
      if (!rangs[nom]) { rangs[nom] = {}; noms.push(nom); }
      C.cles(r[col], t.colonnes[col].type).forEach(function (k) {
        if (k === C.VIDE) { return; }
        if (!vues[k]) { vues[k] = 1; valeurs.push(k); }
        rangs[nom][k] = (rangs[nom][k] || 0) + 1;
      });
    }
    lignes.forEach(function (r) {
      if (parColonne) { questions.forEach(function (c) { noter(t.colonnes[c].libelle || c, r, c); }); }
      else { C.clesAxe(r, b.axe || {}, t.colonnes).forEach(function (k) { noter((b.axe || {}).colonne ? k.libelle : "Ensemble", r, colRep); }); }
    });
    var ordre = lireOrdre(b, valeurs), n = ordre.length;
    if (n < 2) { return { manque: "Il faut au moins deux réponses différentes pour dessiner l'échelle." }; }
    var cote = Math.floor(n / 2), milieu = n % 2 ? cote : -1, cols = couleursEchelle(n), hors = 0;
    var L = noms.map(function (nom) {
      var c = rangs[nom], total = ordre.reduce(function (a, v) { return a + (c[v] || 0); }, 0);
      Object.keys(c).forEach(function (v) { if (ordre.indexOf(v) < 0) { hors += c[v]; } });
      var p = ordre.map(function (v) { return total ? 100 * (c[v] || 0) / total : 0; });
      return { nom: nom, n: ordre.map(function (v) { return c[v] || 0; }), p: p, total: total, oui: p.slice(n - cote).reduce(function (a, x) { return a + x; }, 0) };
    }).filter(function (l) { return l.total; });
    if (!L.length) { return { manque: "Aucune réponse pour cette sélection." }; }
    if (b.triSatisfaction === "favorable") { L.sort(function (a, b2) { return b2.oui - a.oui; }); }
    var pc = { unite: "%", decimales: 0 };
    var gauche = Math.max.apply(null, L.map(function (l) { return l.p.slice(0, cote).reduce(function (a, x) { return a + x; }, 0) + (milieu >= 0 ? l.p[milieu] / 2 : 0); }));
    var droite = Math.max.apply(null, L.map(function (l) { return l.oui + (milieu >= 0 ? l.p[milieu] / 2 : 0); }));
    function serie(i, signe, part) {
      return {
        name: ren(ordre[i]), type: "bar", stack: "echelle", barMaxWidth: 34, itemStyle: { color: cols[i], borderColor: "#fff", borderWidth: 0.5 },
        data: L.map(function (l) { return { value: signe * l.p[i] * part, reel: l.p[i], nb: l.n[i] }; }),
        label: { show: true, position: "inside", fontFamily: kit.POLICE, fontWeight: 700, fontSize: 12, color: CLAIRES.indexOf(cols[i]) >= 0 ? "#161616" : "#fff",
          formatter: function (p) { return part === 1 && p.data.reel >= 9 ? C.format(p.data.reel, pc) : ""; } },
        emphasis: { focus: "none" }
      };
    }
    var series = [];
    if (milieu >= 0) { series.push(serie(milieu, -1, 0.5)); }
    for (var i = cote - 1; i >= 0; i--) { series.push(serie(i, -1, 1)); }
    if (milieu >= 0) { series.push(serie(milieu, 1, 0.5)); }
    for (var j = n - cote; j < n; j++) { series.push(serie(j, 1, 1)); }
    series[series.length - 1].markLine = { symbol: "none", silent: true, label: { show: false }, lineStyle: { color: "#161616", type: "dashed", width: 1.5 }, data: [{ xAxis: 0 }] };
    var o = kit.base(b);
    o.legend = b.legende === "aucune" ? { show: false } : { show: true, top: 0, left: 0, type: "plain", itemWidth: 14, itemHeight: 14, itemGap: 16, selectedMode: false, textStyle: { fontFamily: kit.POLICE, color: "#3a3a3a" }, data: ordre.map(function (v) { return ren(v); }) };
    o.grid = { left: 4, right: 78, top: 64, bottom: 8, containLabel: true };
    o.tooltip.trigger = "item";
    o.tooltip.formatter = function (p) { return kit.esc(p.name) + "<br>" + kit.esc(p.seriesName) + " : <strong>" + C.format(p.data.reel, pc) + "</strong> (" + C.format(p.data.nb) + ")"; };
    o.xAxis = { type: "value", min: -Math.ceil(gauche), max: Math.ceil(droite), axisLabel: { show: false }, splitLine: { show: false }, axisTick: { show: false } };
    o.yAxis = [
      { type: "category", inverse: true, data: L.map(function (l) { return ren(l.nom); }), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#3a3a3a", fontFamily: kit.POLICE, fontSize: 13, width: 230, overflow: "break", lineHeight: 16 } },
      { type: "category", inverse: true, position: "right", name: "Total\nfavorable", nameLocation: "start", nameGap: 8, nameTextStyle: { color: "#666666", fontFamily: kit.POLICE, align: "left", lineHeight: 14 }, data: L.map(function (l) { return C.format(l.oui, pc); }), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#3a3a3a", fontFamily: kit.POLICE, fontSize: 14, fontWeight: 700 } }
    ];
    o.series = series;
    return {
      option: o, sansMotifs: true, etroit: function (large) {
        // Étroit : la question passe au-dessus de sa barre, sinon il ne reste plus de place pour l'échelle.
        if (large >= 520) { return o; }
        var c = Object.assign({}, o, { grid: { left: 4, right: 56, top: 96, bottom: 8, containLabel: false } });
        c.yAxis = [Object.assign({}, o.yAxis[0], { axisLabel: Object.assign({}, o.yAxis[0].axisLabel, { inside: true, verticalAlign: "bottom", padding: [0, 4, 16, -8], width: large - 70 }), z: 10 }), o.yAxis[1]];
        c.series = o.series.map(function (s) {
          // La ligne centrale est atténuée : elle passe derrière le texte des questions.
          return Object.assign({}, s, { barMaxWidth: 20 }, s.markLine ? { markLine: Object.assign({}, s.markLine, { lineStyle: Object.assign({}, s.markLine.lineStyle, { opacity: 0.35 }) }) } : {});
        });
        return c;
      },
      hauteur: 76 + L.length * 48,
      hauteurEtroite: 110 + L.length * 66,
      entetes: [parColonne ? "Question" : kit.libCol(t, (b.axe || {}).colonne) || "Ensemble"].concat(ordre.map(ren), ["Total favorable", "Réponses"]),
      lignes: L.map(function (l) { return [ren(l.nom)].concat(l.p.map(function (x) { return C.format(x, pc); }), [C.format(l.oui, pc), C.format(l.total)]); }),
      brutes: L.map(function (l) { return [ren(l.nom)].concat(l.n, [Math.round(l.oui * 10) / 10, l.total]); }),
      note: "À droite de la ligne pointillée, les avis favorables." + (milieu >= 0 ? " « " + ren(ordre[milieu]) + " » est réparti de part et d'autre." : "") + (hors ? " " + C.format(hors) + (hors > 1 ? " réponses hors échelle ne sont pas comptées." : " réponse hors échelle n'est pas comptée.") : "")
    };
  }

  /* ---------- Répartition par tranches ---------- */

  function valeursNombres(lignes, col) { return lignes.map(function (r) { return C.nombre(r[col]); }).filter(function (x) { return x !== null; }).sort(function (a, b) { return a - b; }); }
  function mediane(v) { var m = Math.floor(v.length / 2); return v.length ? (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) : null; }

  function tranches(b, lignes, t, kit) {
    var col = (b.axe || {}).colonne;
    if (!col || !t.colonnes[col]) { return { manque: "Choisissez la colonne de nombres à répartir." }; }
    var v = valeursNombres(lignes, col);
    if (!v.length) { return { manque: "Aucune valeur pour cette sélection." }; }
    var bornes = C.lireBornes(b.bornes); if (!bornes.length) { bornes = C.proposerBornes(kit.toutes ? valeursNombres(kit.toutes, col) : v); }
    var axe = { colonne: col, bornes: bornes }, comptes = {}, med = mediane(v), moy = v.reduce(function (a, x) { return a + x; }, 0) / v.length;
    function rang(x) { var i = -1; bornes.forEach(function (y, k) { if (x >= y) { i = k; } }); return i; }
    v.forEach(function (x) { var k = rang(x); comptes[k] = (comptes[k] || 0) + 1; });
    var cats = [], seuil = b.seuilTranche === undefined || b.seuilTranche === "" ? null : Number(b.seuilTranche), im = rang(med);
    if (comptes[-1]) { cats.push(-1); }
    bornes.forEach(function (_, i) { cats.push(i); });
    var pal = kit.PALETTES[b.palette] || kit.PALETTES.dsfr, f = Object.assign({}, b.format || {}), un = f.unite ? f : {};
    var libs = cats.map(function (i) { return C.libelleTranche(bornes, i); });
    var o = kit.base(b);
    o.grid.top = 40; o.grid.bottom = f.unite ? 34 : 12;
    o.tooltip.trigger = "item";
    o.tooltip.formatter = function (p) { return kit.esc(p.name) + (f.unite ? " " + kit.esc(f.unite) : "") + "<br><strong>" + C.format(p.value) + "</strong> (" + C.format(100 * p.value / v.length, { unite: "%", decimales: 0 }) + ")"; };
    o.xAxis = { type: "category", data: libs, name: f.unite || "", nameLocation: "middle", nameGap: 28, nameTextStyle: { color: "#666666", fontFamily: kit.POLICE }, axisLabel: Object.assign({}, kit.axeLibelle(libs.length > 9 ? 30 : 0), { interval: 0, hideOverlap: false }), axisLine: { lineStyle: { color: "#929292" } }, axisTick: { alignWithLabel: true } };
    o.yAxis = { type: "value", minInterval: 1, boundaryGap: [0, "14%"], axisLabel: { color: "#666666" }, splitLine: { lineStyle: { color: "#dddddd" } } };
    o.series = [{
      type: "bar", barCategoryGap: "6%", data: cats.map(function (i) { var h = seuil !== null && i >= 0 && bornes[i] >= seuil; return { value: comptes[i] || 0, itemStyle: { color: h ? "#C9191E" : pal[0] } }; }),
      label: { show: true, position: "top", fontFamily: kit.POLICE, color: "#3a3a3a", fontWeight: 700, lineHeight: 15, formatter: function (p) { var m = p.dataIndex === cats.indexOf(im) ? "Médiane" : ""; return [m, b.etiquettes === false ? "" : C.format(p.value)].filter(Boolean).join("\n"); } }
    }];
    function fx(x) { return C.format(x, Object.assign({ decimales: Math.round(x * 10) % 10 ? 1 : 0 }, un)); }
    var auDela = seuil === null ? 0 : v.filter(function (x) { return x >= seuil; }).length;
    return {
      option: o, sansMotifs: true, hauteur: 320, hauteurEtroite: 320, etroit: function (large) { return large >= 520 || libs.length > 9 ? o : Object.assign({}, o, { xAxis: Object.assign({}, o.xAxis, { nameGap: 44, axisLabel: Object.assign({}, o.xAxis.axisLabel, { rotate: 35 }) }), series: [Object.assign({}, o.series[0], { label: Object.assign({}, o.series[0].label, { formatter: function (p) { return (p.dataIndex === cats.indexOf(im) ? "Méd.\n" : "") + (b.etiquettes === false ? "" : C.format(p.value)); } }) })], grid: Object.assign({}, o.grid, { bottom: f.unite ? 24 : 4 }) }); },
      groupes: { categories: cats.map(function (i, k) { return { cle: i, libelle: libs[k] }; }) }, axeClic: axe,
      entetes: [kit.libCol(t, col), "Nombre", "Part"],
      lignes: cats.map(function (i, k) { return [libs[k], C.format(comptes[i] || 0), C.format(100 * (comptes[i] || 0) / v.length, { unite: "%", decimales: 0 })]; }),
      brutes: cats.map(function (i, k) { return [libs[k], comptes[i] || 0, Math.round(1000 * (comptes[i] || 0) / v.length) / 10]; }),
      note: "La moitié des " + C.format(v.length) + " valeurs sont à " + fx(med) + " ou moins (médiane). La moyenne est de " + fx(moy) + "." +
        (seuil !== null ? " En rouge, à partir de " + C.format(seuil, un) + " : " + C.format(auDela) + ", soit " + C.format(100 * auDela / v.length, { unite: "%", decimales: 0 }) + "." : "")
    };
  }

  /* ---------- Carte des départements ---------- */

  var CONTOURS = null, attente = null;
  var RACINE = (function () { var s = global.document && document.currentScript && document.currentScript.src; return s ? s.replace(/js\/formes\.js.*$/, "") : ""; })();
  function chargerContours() {
    if (CONTOURS) { return Promise.resolve(CONTOURS); }
    attente = attente || fetch(RACINE + "vendor/ign/departements.json").then(function (r) { if (!r.ok) { throw new Error("contours introuvables"); } return r.json(); }).then(function (g) { CONTOURS = g; return g; }, function (e) { attente = null; throw e; });
    return attente;
  }
  function regions() { var o = {}; if (CONTOURS) { CONTOURS.features.forEach(function (f) { (o[f.properties.region] = o[f.properties.region] || []).push(f.properties.code); }); } return o; }
  var REGIONS = ["Auvergne-Rhône-Alpes", "Bourgogne-Franche-Comté", "Bretagne", "Centre-Val de Loire", "Corse", "Grand Est", "Guadeloupe", "Guyane", "Hauts-de-France", "Île-de-France", "La Réunion", "Martinique", "Mayotte", "Normandie", "Nouvelle-Aquitaine", "Occitanie", "Pays de la Loire", "Provence-Alpes-Côte d'Azur"];
  var TEINTES = ["#ECECFE", "#CACAFB", "#8686F5", "#000091"];

  // Quatre classes au plus, à seuils ronds, d'effectifs proches.
  function classes(valeurs) {
    var v = valeurs.slice().sort(function (a, b) { return a - b; }), uniques = v.filter(function (x, i) { return !i || x !== v[i - 1]; });
    if (uniques.length <= 4) { return uniques; }
    var s = [v[0]];
    [0.25, 0.5, 0.75].forEach(function (q) {
      var x = v[Math.floor(q * v.length)], p = Math.pow(10, Math.max(0, Math.floor(Math.log(Math.abs(x) || 1) / Math.LN10) - 1)), r = Math.round(x / p) * p;
      if (r > s[s.length - 1] && r <= v[v.length - 1]) { s.push(r); }
    });
    return s;
  }

  function departements(b, lignes, t, kit) {
    var col = (b.axe || {}).colonne;
    if (!col || !t.colonnes[col]) { return { manque: "Choisissez la colonne qui contient le nom ou le numéro du département." }; }
    var axe = { colonne: col, territoire: "departement" }, m = (b.mesures || [])[0] || { fonction: "nombre" };
    var g = C.grouper(lignes, { axe: axe, mesures: [m] }, t.colonnes, kit.ctx), f = kit.fmt(b);
    var s = g.series[0] || { valeurs: [] }, vals = {}, inconnus = 0;
    var L = g.categories.map(function (c, i) { return { cle: c.cle, nom: c.libelle, v: s.valeurs[i], n: (g.lignes[i] || []).length }; });
    L = L.filter(function (l) { if (l.cle === "~") { inconnus = l.n; return false; } vals[l.cle] = l.v; return l.v !== null && l.v !== undefined; });
    if (!L.length) { return { manque: "Aucun département reconnu dans « " + kit.libCol(t, col) + " ». La colonne doit contenir un nom ou un numéro de département." }; }
    L.sort(function (a, b2) { return b2.v - a.v; });
    var reg = regions(), zone = b.zone;
    if (!zone) {
      zone = "France";
      Object.keys(reg).forEach(function (r) { if (L.every(function (l) { return reg[r].indexOf(l.cle) >= 0; })) { zone = r; } });
    }
    var traits = CONTOURS.features.filter(function (x) { return zone === "France" || x.properties.region === zone; });
    if (!traits.length) { traits = CONTOURS.features; zone = "France"; }
    var carte = "departements-" + zone;
    if (global.echarts && !global.echarts.getMap(carte)) { global.echarts.registerMap(carte, { type: "FeatureCollection", features: traits }); }
    var sl = classes(L.map(function (l) { return l.v; })), decal = 4 - sl.length;
    function classe(v) { var i = 0; sl.forEach(function (x, k) { if (v >= x) { i = k; } }); return i; }
    var montrer = b.etiquettes !== false && traits.length <= 20;
    var pas = Object.keys(vals).length && sl.length ? sl.map(function (x, i) {
      var entier = sl.every(function (y) { return y % 1 === 0; }) && L.every(function (l) { return l.v % 1 === 0; });
      var lib = i === sl.length - 1 ? (sl.length === 1 ? C.format(x, f) : C.format(x, f) + " et plus") : i === 0 ? "moins de " + C.format(sl[1], f) : entier ? C.format(x) + " à " + C.format(sl[i + 1] - 1, f) : C.format(x) + " à moins de " + C.format(sl[i + 1], f);
      return { rang: i + decal, lib: lib };
    }) : [];
    var o = {
      textStyle: { fontFamily: kit.POLICE }, tooltip: { confine: true, trigger: "item", textStyle: { fontFamily: kit.POLICE }, formatter: function (p) { return kit.esc(p.name) + "<br><strong>" + (p.data && p.data.reel !== undefined ? kit.esc(C.format(p.data.reel, f)) : "Aucune donnée") + "</strong>"; } },
      series: [{
        type: "map", map: carte, roam: false, selectedMode: false, aspectScale: zone === "France" || traits[0].geometry.coordinates[0][0][0][1] > 40 ? 0.7 : 1, layoutCenter: ["50%", "50%"], layoutSize: "98%", boundingCoords: undefined,
        itemStyle: { areaColor: "#F6F6F6", borderColor: "#929292", borderWidth: 0.6 }, emphasis: { itemStyle: { areaColor: null, borderColor: "#161616", borderWidth: 2 }, label: { show: montrer } },
        label: { show: montrer, fontFamily: kit.POLICE, fontWeight: 700, fontSize: 14, color: "#161616", formatter: function (p) { return p.data && p.data.reel !== undefined ? C.format(p.data.reel, Object.assign({}, f, { compact: true, unite: "" })) : ""; } },
        data: L.map(function (l) { var i = classe(l.v) + decal; return { name: l.nom, value: l.v, reel: l.v, itemStyle: { areaColor: TEINTES[i] }, label: { color: i === 3 ? "#fff" : "#161616" } }; })
      }]
    };
    return {
      option: o, sansMotifs: true, axeClic: axe, groupes: { categories: L.map(function (l) { return { cle: l.cle, libelle: l.nom }; }) }, sansCategorieParIndice: true,
      entetes: ["Département", C.libelleMesure(m, t.colonnes)], lignes: L.map(function (l) { return [l.nom, C.format(l.v, f)]; }), brutes: L.map(function (l) { return [l.nom, l.v]; }),
      cote: { legende: pas, lignes: L.map(function (l) { return { cle: l.cle, nom: l.nom, texte: C.format(l.v, f) }; }), entetes: ["Département", C.libelleMesure(m, t.colonnes)] },
      hauteur: 420, hauteurEtroite: 280, etroit: function () { return o; },
      note: (inconnus ? C.format(inconnus) + (inconnus > 1 ? " lignes n'ont pas de département reconnu. " : " ligne n'a pas de département reconnu. ") : "") + (zone === "France" ? "Outre-mer rapproché et agrandi. " : "") + "Contours : IGN, Admin Express."
    };
  }

  /* ---------- Repères datés ---------- */

  function enDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 1000 : null; }
  function reperes(b) { return (b.reperes || []).filter(function (r) { return enDate(r.date) !== null && String(r.libelle || "").trim(); }).slice(0, 4); }
  function couper(s, n) { var l = [""]; String(s).split(/\s+/).forEach(function (m) { var d = l.length - 1; if ((l[d] + " " + m).length > n && l[d]) { l.push(m); } else { l[d] = (l[d] + " " + m).trim(); } }); return l.join("\n"); }
  // Ajoute les repères à un graphique en catégories de dates. Renvoie le texte équivalent.
  function poserReperes(o, b, g, axe) {
    var R = reperes(b), PAS = ["jour", "semaine", "mois", "trimestre", "annee"], pas = (axe || {}).pas || "mois";
    if (!R.length || PAS.indexOf(pas) < 0 || b.forme === "barres-h" || !o.series || !o.series[0]) { return ""; }
    var cles = g.categories.map(function (c) { return String(c.cle); }), lignes = [], zones = [], dits = [];
    function indice(s) {
      var k = String(C.regrouperDate(s, pas, axe.moisDebut).cle), i = cles.indexOf(k);
      return i;
    }
    R.forEach(function (r) {
      var a = enDate(r.date), z = enDate(r.fin), i = indice(a), j = z !== null && z > a ? indice(z) : -1;
      if (z !== null && z > a && i < 0 && j < 0) { return; }
      if (z !== null && z > a) {
        if (i < 0) { i = 0; } if (j < 0) { j = cles.length - 1; }
        zones.push([{ xAxis: i, name: couper(r.libelle, 16) }, { xAxis: j }]);
        dits.push(r.libelle + " : du " + C.formatDate(a) + " au " + C.formatDate(z));
      } else if (i >= 0) {
        lignes.push({ xAxis: i, name: couper(r.libelle, 18) });
        dits.push(r.libelle + " : " + C.formatDate(a));
      }
    });
    if (!dits.length) { return ""; }
    var police = o.textStyle.fontFamily;
    o.series.push({ name: "", type: "line", data: [], silent: true, tooltip: { show: false },
      markLine: { symbol: "none", silent: true, lineStyle: { color: "#161616", type: "dashed", width: 1.5 }, label: { formatter: "{b}", position: "end", color: "#161616", fontFamily: police, fontWeight: 700, fontSize: 12, lineHeight: 14 }, data: lignes },
      markArea: { silent: true, itemStyle: { color: "#6A6AF4", opacity: 0.14 }, label: { position: "insideBottom", color: "#3a3a3a", fontFamily: police, fontSize: 12, lineHeight: 14 }, data: zones } });
    if (o.legend && o.legend.show && !o.legend.data) { o.legend.data = o.series.slice(0, -1).map(function (s) { return s.name; }); }
    o.grid.top = Math.max(o.grid.top + 0, (o.legend && o.legend.show && o.legend.bottom === undefined ? 48 : 0) + 20 + 14 * Math.max.apply(null, lignes.map(function (l) { return l.name.split("\n").length; }).concat([1])));
    return "Repères : " + dits.join(" ; ") + ".";
  }

  global.FormesLab = {
    AJOUTS: [["satisfaction", "Échelle de satisfaction"], ["tranches", "Répartition par tranches"], ["departements", "Carte des départements"]],
    satisfaction: satisfaction, tranches: tranches, departements: departements, poserReperes: poserReperes, reperes: reperes,
    ordrePropose: ordrePropose,
    estEchelle: function (choix) { var n = choix.filter(function (v) { return !HORS.test(plat(v)); }).map(noteReponse); return n.length > 2 && n.every(function (x) { return x !== null; }) && n.some(function (x) { return x < 0; }) && n.some(function (x) { return x > 0; }); },
    valeursTriees: valeursNombres, chargerContours: chargerContours, contoursPrets: function () { return !!CONTOURS; }, REGIONS: REGIONS
  };
})(typeof window !== "undefined" ? window : globalThis);
