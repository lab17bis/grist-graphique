/*
 * Rendu d'un tableau de bord au DSFR : indicateurs, graphiques (Apache ECharts), tableaux, textes.
 *
 * Tableau.monter(conteneur, { tableau, donnees, interactif, titreNiveau, surChangement })
 *   tableau  : réglages d'un tableau de bord (titre, introduction, filtres, blocs, moisDebut)
 *   donnees  : { NomTable: { lignes, colonnes } } (voir donnees.js)
 * Renvoie { rendre(), detruire(), etat }.
 *
 * Tableau.rendreBloc(element, bloc, donnees, options) : un seul bloc (aperçu de l'éditeur).
 */
(function (global) {
  "use strict";

  var C = global.Calcul;

  // Palettes construites uniquement avec des tokens du DSFR (valeurs lues dans vendor/dsfr/dsfr.min.css).
  // Règle : chaque couleur d'un graphique atteint au moins 3:1 sur fond blanc (RGAA 3.3, éléments graphiques).
  // Les teintes « main » trop claires du DSFR (moutarde, tournesol, macaron, terre battue, café crème,
  // opéra, caramel, tilleul) sont exclues, leurs variantes « sun » (foncées) sont utilisées à la place.
  // Le contrôle est automatisé : node tests/contrastes.js (échoue si une couleur passe sous 3:1).
  var PALETTES = {
    dsfr: ["#000091", "#CE614A", "#009081", "#A558A0", "#845D48", "#417DC4", "#66673D", "#A94645", "#006A6F", "#6A6156"],
    bleus: ["#000091", "#2F4077", "#3558A2", "#465F9D", "#417DC4", "#6A6AF4"],
    verts: ["#297254", "#447049", "#37635F", "#006A6F", "#00A95F", "#009081", "#009099", "#66673D"],
    chauds: ["#A94645", "#CE614A", "#E1000F", "#8D533E", "#845D48", "#716043", "#695240", "#755348"],
    contraste: ["#000091", "#E1000F", "#18753C", "#B34000", "#6E445A", "#0063CB", "#695240", "#3A3A3A", "#9C0000", "#007C7C"]
  };
  var PALETTES_LIBELLES = [["dsfr", "Couleurs du DSFR (variées)"], ["bleus", "Camaïeu de bleus"], ["verts", "Camaïeu de verts"], ["chauds", "Tons chauds"], ["contraste", "Contraste renforcé"]];

  var FORMES = [
    ["barres", "Barres verticales"], ["barres-h", "Barres horizontales"], ["lignes", "Courbes"], ["aires", "Aires"],
    ["combine", "Barres et courbe combinées"], ["secteurs", "Secteurs (camembert)"], ["anneau", "Anneau"],
    ["entonnoir", "Entonnoir"], ["treemap", "Carte proportionnelle (treemap)"], ["radar", "Radar"],
    ["carte-chaleur", "Carte de chaleur"], ["nuage", "Nuage de points"], ["jauge", "Jauge"]
  ].concat(global.FormesLab ? global.FormesLab.AJOUTS : []);

  var POLICE = "Marianne, arial, sans-serif";
  var GRIS = "#3a3a3a", GRIS_CLAIR = "#666666", TRAIT = "#dddddd";
  // Thème sombre : les couleurs sont choisies pour un fond blanc ; à l'affichage, les gris sont inversés et une teinte
  // trop foncée est éclaircie jusqu'à 3:1 sur le fond sombre. Les réglages enregistrés ne changent pas.
  var SOMBRE = { "#3a3a3a": "#cecece", "#666666": "#a8a8a8", "#dddddd": "#3a3a3a", "#eeeeee": "#343434", "#161616": "#ffffff", "#f5f5fe": "#21213f", "#000091": "#8585f6", "#c9191e": "#ff7a76", "#f0a890": "#a3574a", "#e0705f": "#d9695b", "#d6d6d6": "#5a5a5a", "#8bb4f2": "#4a5fb0", "#ececfe": "#2a2a4f", "#cacafb": "#45457f", "#8686f5": "#5c5cb8", "#f6f6f6": "#2a2a2a", "#fff": "#1e1e1e", "#ffffff": "#1e1e1e", "rgba(255,255,255,0.88)": "rgba(30,30,30,0.88)" };
  function estSombre() { return document.documentElement.getAttribute("data-fr-theme") === "dark"; }
  function versSombre(c) {
    var fixe = SOMBRE[c.toLowerCase()];
    if (fixe) { return fixe; }
    if (!/^#[0-9a-f]{6}$/i.test(c)) { return c; }
    var v = [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); });
    function hexa() { return "#" + v.map(function (x) { return ("0" + Math.round(x).toString(16)).slice(-2); }).join(""); }
    for (var n = 0; n < 12 && 16.67 / contrasteBlanc(hexa()) < 3; n++) { v = v.map(function (x) { return x + (255 - x) * 0.12; }); }
    return hexa();
  }
  function auTheme(o) {
    if (!estSombre()) { return o; }
    if (typeof o === "string") { return versSombre(o); }
    if (Array.isArray(o)) { return o.map(auTheme); }
    if (o && Object.getPrototypeOf(o) === Object.prototype) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = k === "data" && typeof o[k][0] === "string" || k === "name" || k === "text" ? o[k] : auTheme(o[k]); }); return r; }
    return o;
  }
  // Pose les réglages d'un graphique dans le thème courant ; ils sont gardés pour redessiner si le thème change.
  function poser(ch, o, tout) { ch.__brut = o; ch.setOption(auTheme(o), !!tout); }

  /* ---------- Utilitaires ---------- */

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (html !== undefined) { n.innerHTML = html; } return n; }
  function couleurSure(c) { return /^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : ""; }
  // Contraste d'une couleur contre le blanc (WCAG). Une teinte libre (sélecteur, couleur d'un choix Grist)
  // n'est retenue que si elle atteint 3:1, seuil des éléments graphiques ; sinon on retombe sur la palette DSFR.
  function contrasteBlanc(c) {
    var h = String(c || "").replace("#", "");
    if (h.length === 3) { h = h.replace(/(.)/g, "$1$1"); }
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) { return 0; }
    var l = [0, 2, 4].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 1.05 / (0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] + 0.05);
  }
  function couleurLisible(c) { return couleurSure(c) && contrasteBlanc(c) >= 3 ? c : ""; }
  var nId = 0;
  function uid(p) { return (p || "tb") + "-" + (++nId); }

  // Texte simple : paragraphes, **gras**, *italique*, listes « - », titres « ### », liens [texte](https://…).
  function texteRiche(t) {
    var html = "", liste = false;
    String(t || "").split(/\r?\n/).forEach(function (l) {
      var x = esc(l)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "<a href=\"$2\" target=\"_blank\" rel=\"noopener\">$1</a>");
      if (/^\s*[-•]\s+/.test(l)) {
        if (!liste) { html += "<ul>"; liste = true; }
        html += "<li>" + x.replace(/^\s*[-•]\s+/, "") + "</li>";
        return;
      }
      if (liste) { html += "</ul>"; liste = false; }
      if (/^###\s+/.test(l)) { html += "<h3 class=\"fr-h6\">" + x.replace(/^###\s+/, "") + "</h3>"; }
      else if (l.trim()) { html += "<p>" + x + "</p>"; }
    });
    if (liste) { html += "</ul>"; }
    return html;
  }

  function telecharger(nom, contenu, type) {
    var a = document.createElement("a");
    a.href = typeof contenu === "string" && (contenu.indexOf("data:") === 0 || contenu.indexOf("blob:") === 0) ? contenu : URL.createObjectURL(new Blob([contenu], { type: type || "text/plain" }));
    a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function nomFichier(s) { return String(s || "graphique").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "graphique"; }
  // Une cellule qui commence par = + - @ serait lue comme une formule par un tableur : une apostrophe la garde en texte.
  // Les nombres signés (« -5,2 », « +12 % ») restent des nombres.
  function celluleSure(s) {
    s = String(s === null || s === undefined ? "" : s);
    return s.length > 1 && /^[=+\-@\t\r]/.test(s) && !/^[+\-]\s?\d[\d\s\u00a0\u202f.,]*([%€]|[a-zA-Zé]{1,10})?$/.test(s.replace(/\s+(?=[%€a-zA-Z])/, "")) ? "'" + s : s;
  }
  function csv(lignes) {
    return "﻿" + lignes.map(function (l) {
      return l.map(function (v) { var s = celluleSure(v); return /[;"\n\r]/.test(s) ? "\"" + s.replace(/"/g, "\"\"") + "\"" : s; }).join(";");
    }).join("\r\n");
  }

  /* ---------- Réglages par défaut ---------- */

  function completerTableau(t) {
    t = JSON.parse(JSON.stringify(t || {}));
    t.titre = t.titre === undefined ? "Tableau de bord" : t.titre;
    t.filtres = t.filtres || [];
    t.blocs = t.blocs || [];
    t.blocs.forEach(function (b, i) { if (!b.id) { b.id = "b" + (i + 1) + "-" + Math.random().toString(36).slice(2, 6); } });
    return t;
  }

  /* ---------- Filtres du tableau de bord ---------- */

  // Applique les filtres globaux (sélecteurs, clics sur les graphiques) aux lignes d'un bloc.
  // `sauf` : colonne dont on ignore les filtres (la période comparée ne doit pas être bornée par le filtre de date).
  // `table` : nom de la table du bloc ; un filtre peut viser, dans une table donnée, une autre colonne que la sienne
  // (correspondances {Table: Colonne}), par exemple une référence vers la table dont il filtre les noms.
  function colonneFiltre(s, table) {
    var c = s.correspondances && table && s.correspondances[table];
    return c || s.colonne;
  }
  function filtresGlobaux(lignes, colonnes, etat, ctx, sauf, table) {
    var out = lignes;
    Object.keys(etat.selections).forEach(function (k) {
      var s = etat.selections[k];
      if (!s || s.colonne === sauf) { return; }
      var col = colonneFiltre(s, table);
      if (!colonnes[col]) { return; }
      if (s.periode) {
        out = C.filtrer(out, [{ colonne: col, operateur: "periode", valeur: s.periode, du: s.du, au: s.au }], colonnes, ctx);
      } else if (s.valeurs && s.valeurs.length) {
        out = C.filtrer(out, [{ colonne: col, operateur: "parmi", valeur: s.valeurs }], colonnes, ctx);
      }
    });
    etat.croises.forEach(function (f) {
      if (!colonnes[f.axe.colonne] || f.axe.colonne === sauf) { return; }
      out = out.filter(function (r) {
        return C.clesAxe(r, f.axe, colonnes).some(function (k) { return String(k.cle) === String(f.cle); });
      });
    });
    return out;
  }

  function lignesDuBloc(b, donnees, etat, ctx) {
    var t = donnees[b.table];
    if (!t) { return null; }
    var l = C.filtrer(t.lignes, b.filtres, t.colonnes, ctx);
    return etat ? filtresGlobaux(l, t.colonnes, etat, ctx, null, b.table) : l;
  }

  /* ---------- Couleurs ---------- */

  function couleurs(b, libelles, colonne, t) {
    var pal = PALETTES[b.palette] || PALETTES.dsfr;
    var perso = b.couleurs || {};
    var grist = b.couleursGrist !== false && t && t.colonnes[colonne] ? (t.colonnes[colonne].couleurs || {}) : {};
    var i = 0;
    return libelles.map(function (l) {
      if (couleurLisible(perso[l])) { return perso[l]; }
      if (couleurLisible(grist[l])) { return grist[l]; }
      if (l === C.VIDE || l === "Autres") { return "#929292"; }
      return pal[(i++) % pal.length];
    });
  }

  // Motifs : « Toujours » (true), « Jamais » (false), sinon automatiques dès que plus de 4 couleurs se distinguent.
  function motifsAuto(b, o) {
    if (b.motifs === false || b.motifs === "false" || b.motifs === true || b.motifs === "true") { return o; }
    var s = o.series || [], n = 0;
    if (s.length > 1) { n = s.length; }
    else if (s.length === 1 && Array.isArray(s[0].data) && (s[0].type === "pie" || (s[0].data[0] && s[0].data[0].itemStyle))) { n = s[0].data.length; }
    if (n > 4) { o.aria = o.aria || { enabled: true }; o.aria.decal = { show: true }; }
    return o;
  }

  /* ---------- Options ECharts ---------- */

  function base(b) {
    return {
      animationDuration: 400,
      textStyle: { fontFamily: POLICE, color: GRIS },
      aria: { enabled: true, decal: { show: b.motifs === true || b.motifs === "true" } },
      grid: { left: 12, right: 24, top: b.legende === "haut" ? 48 : 16, bottom: b.legende === "bas" ? 48 : 12, containLabel: true },
      tooltip: { confine: true, textStyle: { fontFamily: POLICE } },
      toolbox: { show: false }
    };
  }
  function legende(b, n) {
    if (b.legende === "aucune" || (b.legende === undefined && n < 2)) { return { show: false }; }
    var bas = b.legende === "bas" || b.legende === undefined;
    return { show: true, type: "plain", top: bas ? undefined : 0, bottom: bas ? 0 : undefined, textStyle: { fontFamily: POLICE, color: GRIS }, itemGap: 16 };
  }
  function fmt(b) {
    var f = Object.assign({}, b.format || {});
    if (b.pourcentage) { f.unite = "%"; if (f.decimales === undefined) { f.decimales = 0; } }
    return f;
  }
  // Format d'une mesure : celui du graphique, surchargé par l'unité et les décimales propres à la mesure.
  function fmtM(b, m) {
    var f = fmt(b), mf = (m && m.format) || {};
    if (mf.unite !== undefined && mf.unite !== "") { f.unite = mf.unite; }
    if (mf.decimales !== undefined && mf.decimales !== "" && mf.decimales !== null) { f.decimales = mf.decimales; }
    if (m && m.format && m.format.unite === "-") { f.unite = ""; }
    return f;
  }
  // Libellés courts : « libellé de la table = libellé affiché », un par ligne.
  function renommeur(b) {
    var map = {};
    String(b.libelles || "").split(/\n/).forEach(function (l) {
      var i = l.indexOf("=");
      if (i > 0 && l.slice(i + 1).trim()) { map[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
    });
    return function (x) { return Object.prototype.hasOwnProperty.call(map, x) ? map[x] : x; };
  }
  function etiquette(b, position, f) {
    return { show: !!b.etiquettes, position: position || "top", fontFamily: POLICE, color: GRIS, formatter: function (p) { return C.format(Array.isArray(p.value) ? p.value[p.value.length - 1] : p.value, f || fmt(b)); } };
  }

  function axeLibelle(rot) {
    return { color: GRIS, fontFamily: POLICE, hideOverlap: true, rotate: rot || 0, width: 140, overflow: "truncate" };
  }

  function optionCategories(b, g, t) {
    var f = fmt(b), ren = renommeur(b);
    var horizontal = b.forme === "barres-h";
    var empile = b.empile === "oui" || b.empile === "100";
    var noms = g.series.map(function (s) { return s.nom; });
    var cols = g.series.length > 1 || !b.couleurParCategorie ?
      couleurs(b, noms, b.series && b.series.colonne, t) : null;
    var colsCat = g.series.length === 1 && b.couleurParCategorie ? couleurs(b, g.categories.map(function (c) { return c.libelle; }), b.axe && b.axe.colonne, t) : null;
    var o = base(b);
    var catAxe = {
      type: "category", data: g.categories.map(function (c) { return ren(c.libelle); }),
      axisLabel: axeLibelle(!horizontal && g.categories.length > 8 ? 30 : 0), axisLine: { lineStyle: { color: "#929292" } }, axisTick: { alignWithLabel: true },
      inverse: horizontal, boundaryGap: b.forme !== "lignes" && b.forme !== "aires" ? true : false
    };
    var valAxes = [{ type: "value", name: b.titreAxe || "", nameTextStyle: { color: GRIS_CLAIR }, axisLabel: { color: GRIS_CLAIR, formatter: function (v) { return C.format(v, Object.assign({}, f, { compact: true })); } }, splitLine: { lineStyle: { color: TRAIT } }, max: b.empile === "100" ? 100 : undefined }];
    var combine = b.forme === "combine";
    var droit = combine && (b.mesures || []).some(function (m) { return m.axeDroit; });
    if (combine) {
      // Chaque axe prend l'unité de sa première mesure.
      var mG = (b.mesures || []).filter(function (m) { return !(droit && m.axeDroit); })[0], mD = (b.mesures || []).filter(function (m) { return m.axeDroit; })[0];
      var fG = fmtM(b, mG), fD = fmtM(b, mD);
      valAxes[0].axisLabel.formatter = function (v) { return C.format(v, Object.assign({}, fG, { compact: true })); };
      if (droit) { valAxes.push({ type: "value", position: "right", axisLabel: { color: GRIS_CLAIR, formatter: function (v) { return C.format(v, Object.assign({}, fD, { compact: true })); } }, splitLine: { show: false } }); }
    } else if (droit) { valAxes.push({ type: "value", position: "right", axisLabel: { color: GRIS_CLAIR }, splitLine: { show: false } }); }
    // Marge en haut de l'axe : les valeurs affichées au-dessus des plus grandes barres ne sont pas coupées.
    if (b.etiquettes && !b.empile) { valAxes.forEach(function (a) { a.boundaryGap = [0, "12%"]; }); }
    if (b.etiquettes && o.grid.top < 28) { o.grid.top = 28; }
    if (!horizontal && !catAxe.boundaryGap && catAxe.axisLabel.rotate) { o.grid.left = 32; }
    o.xAxis = horizontal ? valAxes : catAxe;
    o.yAxis = horizontal ? catAxe : valAxes;
    o.tooltip.trigger = "axis";
    o.tooltip.axisPointer = { type: b.forme === "lignes" || b.forme === "aires" ? "line" : "shadow" };
    o.tooltip.valueFormatter = function (v) { return C.format(v, f); };
    o.legend = legende(b, g.series.length);
    if (o.legend.show && o.legend.bottom === 0) { o.grid.bottom = Math.max(o.grid.bottom, 48); }
    if (g.categories.length > 30 && !horizontal) { o.dataZoom = [{ type: "inside" }, { type: "slider", height: 18, bottom: o.legend.show ? 32 : 4 }]; o.grid.bottom += 32; }
    o.series = g.series.map(function (s, i) {
      var m = (b.mesures || [])[i] || {};
      var type = b.forme === "lignes" || b.forme === "aires" ? "line" : "bar";
      if (b.forme === "combine") { type = m.forme === "lignes" || (i > 0 && m.forme !== "barres") ? "line" : "bar"; }
      var fm = combine ? fmtM(b, m) : f;
      var serie = {
        name: s.nom, type: type, data: s.valeurs.map(function (v, j) {
          return colsCat ? { value: v, itemStyle: { color: colsCat[j] } } : v;
        }),
        stack: empile && type === "bar" || (empile && b.forme === "aires") ? "pile" : undefined,
        label: etiquette(b, horizontal ? "right" : (empile ? "inside" : (combine && type === "bar" ? "insideBottom" : "top")), fm),
        labelLayout: { hideOverlap: true },
        tooltip: combine ? { valueFormatter: function (v) { return C.format(v, fm); } } : undefined,
        emphasis: { focus: "series" },
        barMaxWidth: 56,
        yAxisIndex: droit && m.axeDroit && !horizontal ? 1 : 0
      };
      if (cols) { serie.itemStyle = { color: cols[i] }; serie.lineStyle = { width: 3, color: cols[i] }; }
      if (type === "line") { serie.smooth = !!b.lisse; serie.symbolSize = 7; serie.connectNulls = true; }
      if (b.forme === "aires") { serie.areaStyle = { opacity: empile ? 0.85 : 0.25 }; }
      if (empile && b.etiquettes) { serie.label.color = "#fff"; }
      if (combine && b.etiquettes) {
        if (type === "bar") { serie.label.color = "#fff"; serie.label.fontWeight = 700; }
        else { serie.label.distance = 10; serie.label.backgroundColor = "rgba(255,255,255,0.88)"; serie.label.padding = [1, 4]; serie.label.borderRadius = 3; serie.label.color = "#161616"; }
      }
      return serie;
    });
    if (b.objectif !== undefined && b.objectif !== null && b.objectif !== "" && o.series[0]) {
      o.series[0].markLine = { symbol: "none", silent: true, lineStyle: { color: "#E1000F", type: "dashed", width: 2 }, label: { formatter: (b.libelleObjectif || "Objectif") + " : " + C.format(Number(b.objectif), f), color: "#E1000F", fontFamily: POLICE }, data: [horizontal ? { xAxis: Number(b.objectif) } : { yAxis: Number(b.objectif) }] };
    }
    return o;
  }

  // Secteurs et anneau dans une tuile étroite : pas d'étiquettes autour du graphique (elles seraient tronquées),
  // une légende en liste sous le graphique, avec la valeur de chaque part.
  function adapterParts(o, b, largeur) {
    if (largeur >= 460 || !o.series || !o.series[0] || o.series[0].type !== "pie") { return o; }
    var f = Object.assign({}, b.format || {}), fp = { unite: "%", decimales: f.decimales === undefined ? 0 : f.decimales };
    var data = o.series[0].data || [];
    var total = data.reduce(function (a, d) { return a + (d.value || 0); }, 0);
    var anneau = b.forme === "anneau";
    var se = Object.assign({}, o.series[0], { label: { show: false }, labelLine: { show: false }, radius: anneau ? ["32%", "52%"] : [0, "52%"], center: ["50%", "30%"] });
    var c = Object.assign({}, o, { series: [se] });
    c.legend = { show: b.legende !== "aucune", orient: "vertical", left: "center", bottom: 0, itemGap: 6, type: "plain",
      textStyle: { fontFamily: POLICE, color: GRIS, width: Math.max(80, largeur - 90), overflow: "break" },
      formatter: function (nom) {
        var d = data.filter(function (x) { return x.name === nom; })[0];
        if (!d) { return nom; }
        return nom + " : " + (b.pourcentage ? C.format(total ? 100 * d.value / total : 0, fp) : C.format(d.value, f));
      } };
    if (o.title) { c.title = Object.assign({}, o.title, { top: "22%" }); }
    return c;
  }

  function optionParts(b, g, t) {
    // Les valeurs d'un graphique en parts restent des effectifs : le pourcentage n'est qu'un affichage (parts calculées sur le total).
    var f = Object.assign({}, b.format || {});
    var fp = { unite: "%", decimales: f.decimales === undefined ? 0 : f.decimales };
    var s = g.series[0] || { valeurs: [] };
    var ren = renommeur(b);
    var libs = g.categories.map(function (c) { return c.libelle; });
    var cols = couleurs(b, libs, b.axe && b.axe.colonne, t);
    var data = g.categories.map(function (c, i) { return { name: ren(c.libelle), value: s.valeurs[i], itemStyle: { color: cols[i] } }; }).filter(function (d) { return d.value; });
    var total = data.reduce(function (a, d) { return a + (d.value || 0); }, 0);
    var o = base(b);
    o.tooltip.trigger = "item";
    o.tooltip.formatter = function (p) { return esc(p.name) + "<br><strong>" + esc(C.format(p.value, f)) + "</strong> (" + C.format(total ? 100 * p.value / total : 0, fp) + ")"; };
    o.legend = legende(Object.assign({}, b, { legende: b.legende || "bas" }), 2);
    if (b.forme === "entonnoir") {
      o.series = [{ type: "funnel", data: data, sort: "descending", gap: 2, left: "10%", width: "80%", top: 8, bottom: o.legend.show ? 40 : 8, label: { show: true, position: "inside", color: "#fff", fontFamily: POLICE, formatter: function (p) { return C.format(p.value, f); } } }];
      return o;
    }
    if (b.forme === "treemap") {
      o.legend = { show: false };
      o.series = [{ type: "treemap", data: data, roam: false, nodeClick: false, breadcrumb: { show: false }, top: 0, left: 0, right: 0, bottom: 0, label: { show: true, fontFamily: POLICE, overflow: "truncate", ellipsis: "…", lineHeight: 16, formatter: function (p) { var n = String(p.name); if (n.length > 14) { n = n.replace(/ +/g, "\n"); } return n + "\n" + C.format(p.value, f); } }, upperLabel: { show: false }, itemStyle: { borderColor: "#fff", borderWidth: 2, gapWidth: 2 } }];
      return o;
    }
    var anneau = b.forme === "anneau";
    o.series = [{
      type: "pie", data: data, radius: anneau ? ["45%", "72%"] : [0, "72%"], center: ["50%", o.legend.show ? "45%" : "50%"],
      avoidLabelOverlap: true, itemStyle: { borderColor: "#fff", borderWidth: 2 },
      label: { show: b.etiquettes !== false, fontFamily: POLICE, color: GRIS, formatter: function (p) { return p.name + " : " + C.format(b.pourcentage ? p.percent : p.value, b.pourcentage ? fp : f); } },
      labelLine: { length: 8, length2: 8 }
    }];
    if (anneau && b.totalAuCentre !== false) {
      o.title = { text: C.format(total, Object.assign({}, f, { compact: true })), subtext: b.libelleTotal || "au total", left: "center", top: o.legend.show ? "37%" : "42%", textStyle: { fontFamily: POLICE, fontSize: 24, fontWeight: 700, color: GRIS }, subtextStyle: { fontFamily: POLICE, color: GRIS_CLAIR } };
    }
    return o;
  }

  function optionRadar(b, g, t) {
    var f = fmt(b);
    var max = 0;
    g.series.forEach(function (s) { s.valeurs.forEach(function (v) { if (v > max) { max = v; } }); });
    var cols = couleurs(b, g.series.map(function (s) { return s.nom; }), b.series && b.series.colonne, t);
    var o = base(b);
    o.legend = legende(b, g.series.length);
    if (o.legend.show && o.legend.bottom === 0) { o.grid.bottom = Math.max(o.grid.bottom, 48); }
    o.tooltip.trigger = "item";
    o.radar = { indicator: g.categories.map(function (c) { return { name: c.libelle, max: b.empile === "100" ? 100 : (Number(b.max) || max * 1.1 || 1) }; }), axisName: { color: GRIS, fontFamily: POLICE }, splitLine: { lineStyle: { color: TRAIT } }, radius: "65%" };
    o.series = [{ type: "radar", data: g.series.map(function (s, i) { return { name: s.nom, value: s.valeurs.map(function (v) { return v || 0; }), itemStyle: { color: cols[i] }, lineStyle: { width: 2, color: cols[i] }, areaStyle: { opacity: 0.12 } }; }), tooltip: { valueFormatter: function (v) { return C.format(v, f); } } }];
    return o;
  }

  function optionChaleur(b, g) {
    var f = fmt(b);
    var data = [], max = 0;
    g.series.forEach(function (s, y) { s.valeurs.forEach(function (v, x) { data.push([x, y, v || 0]); if (v > max) { max = v; } }); });
    var o = base(b);
    o.tooltip.trigger = "item";
    o.tooltip.formatter = function (p) { return esc(g.categories[p.value[0]].libelle) + " · " + esc(g.series[p.value[1]].nom) + "<br><strong>" + esc(C.format(p.value[2], f)) + "</strong>"; };
    o.grid.bottom = 64;
    o.xAxis = { type: "category", data: g.categories.map(function (c) { return c.libelle; }), axisLabel: axeLibelle(g.categories.length > 8 ? 30 : 0), splitArea: { show: true } };
    o.yAxis = { type: "category", data: g.series.map(function (s) { return s.nom; }), axisLabel: axeLibelle(), splitArea: { show: true } };
    var pal = PALETTES[b.palette] || PALETTES.bleus;
    o.visualMap = { min: 0, max: max || 1, calculable: true, orient: "horizontal", left: "center", bottom: 0, itemHeight: 120, inRange: { color: ["#F5F5FE", b.palette && b.palette !== "dsfr" ? pal[0] : "#000091"] }, textStyle: { fontFamily: POLICE, color: GRIS_CLAIR } };
    o.series = [{ type: "heatmap", data: data, label: { show: b.etiquettes !== false, fontFamily: POLICE, formatter: function (p) { return C.format(p.value[2], Object.assign({}, f, { compact: true })); } }, itemStyle: { borderColor: "#fff", borderWidth: 1 } }];
    return o;
  }

  function optionNuage(b, lignes, t) {
    var f = fmt(b);
    var x = (b.nuage || {}).x, y = (b.nuage || {}).y, taille = (b.nuage || {}).taille, coul = (b.nuage || {}).couleur, lib = (b.nuage || {}).libelle;
    var groupes = {}, ordre = [];
    var maxT = 0;
    lignes.forEach(function (r) {
      var vx = C.nombre(r[x]), vy = C.nombre(r[y]);
      if (vx === null || vy === null) { return; }
      var k = coul ? C.cles(r[coul], (t.colonnes[coul] || {}).type)[0] : "Points";
      if (!groupes[k]) { groupes[k] = []; ordre.push(k); }
      var vt = taille ? C.nombre(r[taille]) || 0 : 0;
      if (vt > maxT) { maxT = vt; }
      groupes[k].push({ value: [vx, vy, vt], name: lib ? String(r[lib] === null || r[lib] === undefined ? "" : r[lib]) : "" });
    });
    var cols = couleurs(b, ordre, coul, t);
    var o = base(b);
    o.legend = legende(b, ordre.length);
    o.tooltip.trigger = "item";
    o.tooltip.formatter = function (p) {
      return (p.name ? "<strong>" + esc(p.name) + "</strong><br>" : "") + esc(libCol(t, x)) + " : " + esc(C.format(p.value[0])) + "<br>" + esc(libCol(t, y)) + " : " + esc(C.format(p.value[1], f)) + (taille ? "<br>" + esc(libCol(t, taille)) + " : " + esc(C.format(p.value[2])) : "");
    };
    var fy = Object.assign({}, f, { compact: true });
    o.xAxis = { type: "value", name: libCol(t, x), nameLocation: "middle", nameGap: 30, nameTextStyle: { color: GRIS_CLAIR, fontFamily: POLICE }, scale: true, axisLabel: { color: GRIS_CLAIR, formatter: function (v) { return C.format(v, { compact: true }); } }, splitLine: { lineStyle: { color: TRAIT } } };
    o.yAxis = { type: "value", name: libCol(t, y), nameTextStyle: { color: GRIS_CLAIR, fontFamily: POLICE, align: "left" }, scale: true, axisLabel: { color: GRIS_CLAIR, formatter: function (v) { return C.format(v, fy); } }, splitLine: { lineStyle: { color: TRAIT } } };
    if (o.legend.show) { o.legend.top = 0; o.legend.bottom = undefined; }
    o.grid.top = o.legend.show ? 56 : 32;
    o.grid.bottom = 36;
    o.series = ordre.map(function (k, i) {
      return { name: k, type: "scatter", data: groupes[k], itemStyle: { color: cols[i], opacity: 0.8 }, symbolSize: taille ? function (v) { return 6 + 34 * Math.sqrt((v[2] || 0) / (maxT || 1)); } : 10 };
    });
    return { option: o, donnees: ordre.reduce(function (a, k) { return a.concat(groupes[k].map(function (p) { return [k, p.name, p.value[0], p.value[1], p.value[2]]; })); }, []) };
  }

  function optionJauge(b, valeur) {
    var f = fmt(b);
    var max = Number(b.objectif) || Number(b.max) || 100;
    var o = base(b);
    o.series = [{
      type: "gauge", min: 0, max: max, progress: { show: true, width: 18, itemStyle: { color: (PALETTES[b.palette] || PALETTES.dsfr)[0] } },
      axisLine: { lineStyle: { width: 18, color: [[1, "#EEEEEE"]] } }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { show: false },
      pointer: { show: false }, anchor: { show: false }, title: { show: false },
      detail: { valueAnimation: true, offsetCenter: [0, "5%"], fontSize: 30, fontWeight: 700, fontFamily: POLICE, color: GRIS, formatter: function (v) { return C.format(v, f); } },
      data: [{ value: valeur === null ? 0 : valeur, name: b.titre || "" }]
    }];
    return o;
  }

  function libCol(t, c) { return t && t.colonnes[c] ? (t.colonnes[c].libelle || c) : (c || ""); }

  /* ---------- Blocs ---------- */

  // Calcule le contenu d'un bloc graphique : option ECharts et table des données (accessibilité, export).
  function calculerGraphique(b, lignes, t, ctx) {
    var forme = b.forme || "barres";
    if (["satisfaction", "tranches", "departements"].indexOf(forme) >= 0) {
      var x = global.FormesLab[forme](b, lignes, t, { base: base, renommeur: renommeur, axeLibelle: axeLibelle, fmt: fmt, libCol: libCol, esc: esc, PALETTES: PALETTES, POLICE: POLICE, ctx: ctx, toutes: ctx.toutes });
      if (x.option && !x.sansMotifs) { motifsAuto(b, x.option); }
      return x;
    }
    if (forme === "nuage") {
      var n = optionNuage(b, lignes, t);
      return { option: motifsAuto(b, n.option), entetes: [libCol(t, (b.nuage || {}).couleur) || "Groupe", libCol(t, (b.nuage || {}).libelle) || "Libellé", libCol(t, (b.nuage || {}).x), libCol(t, (b.nuage || {}).y), libCol(t, (b.nuage || {}).taille) || "Taille"], lignes: n.donnees };
    }
    if (forme === "jauge") {
      var v = C.agreger(lignes, (b.mesures || [])[0], t.colonnes, ctx);
      return { option: optionJauge(b, v), entetes: ["Mesure", "Valeur"], lignes: [[C.libelleMesure((b.mesures || [])[0], t.colonnes), C.format(v, fmt(b))]] };
    }
    var parts = ["secteurs", "anneau", "entonnoir", "treemap"].indexOf(forme) >= 0;
    var opts = {
      axe: Object.assign({ moisDebut: ctx.moisDebut }, b.axe || {}),
      series: parts ? null : (b.series && b.series.colonne ? b.series : null),
      mesures: parts || (b.series && b.series.colonne) ? [(b.mesures || [])[0] || { fonction: "nombre" }] : b.mesures,
      cumul: b.cumul, pourcentage: b.empile === "100" ? "categorie" : (b.pourcentage && !parts ? true : false)
    };
    if (forme === "carte-chaleur" && !(opts.series)) { opts.series = null; }
    var g = C.grouper(lignes, opts, t.colonnes, ctx);
    var option = motifsAuto(b, parts ? optionParts(b, g, t) : forme === "radar" ? optionRadar(b, g, t) : forme === "carte-chaleur" && g.series.length ? optionChaleur(b, g) : optionCategories(b, g, t));
    var f = fmt(b);
    var mention = !parts && forme !== "radar" && forme !== "carte-chaleur" && global.FormesLab && b.axe && t.colonnes[b.axe.colonne] && C.famille(t.colonnes[b.axe.colonne].type) === "date" ? global.FormesLab.poserReperes(option, b, g, opts.axe) : "";
    if (parts && b.pourcentage) {
      // Même information que le graphique : l'effectif et sa part du total, avec les décimales du réglage.
      var fe = Object.assign({}, b.format || {}), fp = { unite: "%", decimales: fe.decimales === undefined ? 0 : fe.decimales };
      var sp = g.series[0] || { valeurs: [], nom: "" };
      var tot = sp.valeurs.reduce(function (a, v) { return a + (v || 0); }, 0);
      return {
        option: option, groupes: g,
        entetes: [libCol(t, (b.axe || {}).colonne) || "", sp.nom || "Valeur", "Part"],
        lignes: g.categories.map(function (c, i) { var v = sp.valeurs[i]; return [c.libelle, C.format(v, fe), C.format(tot ? 100 * (v || 0) / tot : 0, fp)]; }),
        brutes: g.categories.map(function (c, i) { var v = sp.valeurs[i]; return [c.libelle, v === null || v === undefined ? "" : Math.round(v * 1000) / 1000, tot ? Math.round(100000 * (v || 0) / tot) / 1000 : 0]; })
      };
    }
    return {
      option: option, groupes: g, note: mention,
      entetes: [libCol(t, (b.axe || {}).colonne) || ""].concat(g.series.map(function (s) { return s.nom || "Valeur"; })),
      lignes: g.categories.map(function (c, i) { return [c.libelle].concat(g.series.map(function (s) { return C.format(s.valeurs[i], f); })); }),
      brutes: g.categories.map(function (c, i) { return [c.libelle].concat(g.series.map(function (s) { return s.valeurs[i] === null || s.valeurs[i] === undefined ? "" : Math.round(s.valeurs[i] * 1000) / 1000; })); })
    };
  }

  // Pastille d'une valeur de choix : couleur de remplissage définie dans Grist, texte noir ou blanc selon le meilleur contraste.
  function pastille(valeur, fond) {
    var texte = "";
    if (couleurSure(fond)) { var cb = contrasteBlanc(fond); texte = cb >= 21 / cb ? "#fff" : "#161616"; }
    return "<span class=\"tb-pastille\"" + (texte ? " style=\"background-color:" + fond + ";color:" + texte + "\"" : "") + ">" + esc(valeur) + "</span>";
  }
  function cellulePastilles(v, col) {
    var vals = Array.isArray(v) ? (v[0] === "L" ? v.slice(1) : v) : (v === null || v === undefined || v === "" ? [] : [v]);
    var coul = col.couleurs || {};
    return { html: vals.map(function (x) { return pastille(x, coul[x]); }).join(" ") };
  }

  // Alignement des nombres (réglage « alignement » du bloc : gauche par défaut, centre, droite).
  function classeAlignement(b) {
    var a = b && b.alignement;
    return a === "droite" ? " tb-al--droite" : a === "centre" ? " tb-al--centre" : "";
  }
  function tableHtml(entetes, lignes, legende, totaux, texte, b) {
    var num = texte ? "" : " class=\"tb-num\"";
    return "<div class=\"fr-table fr-table--sm fr-table--no-caption tb-table" + classeAlignement(b) + "\"><div class=\"fr-table__wrapper\"><div class=\"fr-table__container\"><div class=\"fr-table__content\"><table>" +
      "<caption>" + esc(legende || "Données") + "</caption><thead><tr>" + entetes.map(function (h, i) { return "<th scope=\"col\"" + (i ? num : "") + ">" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      lignes.map(function (l) { return "<tr>" + l.map(function (v, i) { var h = v && v.html !== undefined ? v.html : esc(v); return i === 0 ? "<th scope=\"row\">" + h + "</th>" : "<td" + num + ">" + h + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody>" + (totaux ? "<tfoot><tr>" + totaux.map(function (v, i) { return i === 0 ? "<th scope=\"row\">" + esc(v) + "</th>" : "<td class=\"tb-num\"><strong>" + esc(v) + "</strong></td>"; }).join("") + "</tr></tfoot>" : "") +
      "</table></div></div></div></div>";
  }

  // Seuils d'un indicateur : { sens: "hausse"|"baisse", alerte, critique, libelles }.
  // Sens « hausse » : au-dessus du seuil d'alerte = conforme, sous le seuil critique = critique.
  function statutSeuils(b, v) {
    var sl = b.seuils || {};
    var a = sl.alerte === "" || sl.alerte === undefined || sl.alerte === null ? null : Number(sl.alerte);
    var c = sl.critique === "" || sl.critique === undefined || sl.critique === null ? null : Number(sl.critique);
    if ((a === null && c === null) || v === null || v === undefined || isNaN(v)) { return null; }
    var baisse = sl.sens === "baisse";
    function franchi(seuil) { return seuil !== null && (baisse ? v > seuil : v < seuil); }
    var lib = sl.libelles || {};
    if (franchi(c)) { return { code: "rouge", badge: "error", texte: lib.rouge || "Critique" }; }
    if (franchi(a)) { return { code: "orange", badge: "warning", texte: lib.orange || "À surveiller" }; }
    return { code: "vert", badge: "success", texte: lib.vert || "Conforme" };
  }

  // Valeur unique : une seule cellule lue dans la table (état d'une démarche, date de dernière mise à jour…).
  function valeurUnique(corps, b, lignes, t) {
    var col = t.colonnes[b.colonne];
    if (!col) { corps.innerHTML = "<p class=\"fr-text--sm tb-note\">Choisissez la colonne à afficher.</p>"; return {}; }
    var choix = b.choix || "derniere", l = lignes.slice(), v = null;
    var tri = b.triColonne && t.colonnes[b.triColonne] ? b.triColonne : null;
    if (choix === "max" || choix === "min") {
      var xs = l.map(function (r) { return r[b.colonne]; }).filter(function (x) { return typeof x === "number" && isFinite(x); });
      if (xs.length) { v = choix === "max" ? Math.max.apply(null, xs) : Math.min.apply(null, xs); }
    } else {
      if (tri) { l.sort(function (a, c) { var x = a[tri], y = c[tri]; return x === y ? 0 : (x === null || x === undefined ? -1 : y === null || y === undefined ? 1 : x < y ? -1 : 1); }); }
      var ordre = choix === "premiere" ? l : l.reverse();
      for (var i = 0; i < ordre.length; i++) { if (!C.estVide(ordre[i][b.colonne])) { v = ordre[i][b.colonne]; break; } }
    }
    var fam = C.famille(col.type), html;
    if (C.estVide(v)) { html = "—"; }
    else if (fam === "date") {
      var tz = String(col.type).indexOf("DateTime") === 0 ? String(col.type).split(":")[1] : null;
      var d = new Date(v * 1000);
      try {
        html = esc(tz ? d.toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: tz }) : dateLongue(v));
      } catch (e) { html = esc(dateLongue(v)); }
    }
    else if (fam === "nombre") { html = esc(C.format(v, fmt(b))); }
    else if (fam === "booleen") { html = v ? "Oui" : "Non"; }
    else if (fam === "liste" || Array.isArray(v)) { html = esc((Array.isArray(v) ? v.filter(function (x) { return x !== "L"; }) : [v]).join(", ")); }
    else if (col.couleurs && col.couleurs[v]) { html = pastille(v, col.couleurs[v]); }
    else { html = esc(v); }
    corps.innerHTML = "<p class=\"tb-kpi__valeur" + (fam === "nombre" ? "" : " tb-kpi__valeur--texte") + "\">" + html + "</p>" +
      (b.libelleValeur ? "<p class=\"tb-kpi__libelle\">" + esc(b.libelleValeur) + "</p>" : "");
    return {};
  }

  function indicateur(corps, b, lignes, t, ctx, toutes, etat) {
    var f = fmt(b);
    var m = (b.mesures || [])[0] || { fonction: "nombre" };
    var v = C.agreger(lignes, m, t.colonnes, ctx);
    var h = "<p class=\"tb-kpi__valeur\">" + esc(C.format(v, f)) + "</p>";
    if (b.libelleValeur) { h += "<p class=\"tb-kpi__libelle\">" + esc(b.libelleValeur) + "</p>"; }
    // Évolution par rapport à la période précédente.
    var cmp = b.comparaison || {};
    if (cmp.colonne && cmp.periode && t.colonnes[cmp.colonne]) {
      var pairs = { "annee": "annee-precedente", "mois": "mois-precedent" };
      var actuel = C.filtrer(lignes, [{ colonne: cmp.colonne, operateur: "periode", valeur: cmp.periode }], t.colonnes, ctx);
      // La période précédente garde les autres filtres actifs (territoire, type…) : on compare ce qui est comparable.
      var base = etat ? filtresGlobaux(toutes, t.colonnes, etat, ctx, cmp.colonne, b.table) : toutes;
      var avant = C.filtrer(base, [{ colonne: cmp.colonne, operateur: "periode", valeur: pairs[cmp.periode] || "annee-precedente" }], t.colonnes, ctx);
      var va = C.agreger(actuel, m, t.colonnes, ctx), vp = C.agreger(avant, m, t.colonnes, ctx);
      // La valeur affichée reste celle des filtres choisis (période « tout » comprise) : la comparaison ne coupe jamais le chiffre.
      var egal = Math.abs((va || 0) - (v || 0)) < 1e-9;
      var libActuel = (C.PERIODES.find(function (p) { return p[0] === cmp.periode; }) || [0, cmp.periode === "mois" ? "Mois en cours" : "Année en cours"])[1].toLowerCase();
      if (vp) {
        var d = 100 * (va - vp) / Math.abs(vp);
        var hausse = d > 0, bon = b.sensFavorable === "baisse" ? !hausse : hausse;
        h += "<p class=\"fr-badge fr-badge--sm fr-badge--no-icon " + (Math.abs(d) < 0.5 ? "" : bon ? "fr-badge--success" : "fr-badge--error") + "\">" +
          (hausse ? "▲ +" : d < 0 ? "▼ " : "") + esc(C.format(d, { decimales: 0 })) + " % <span class=\"fr-sr-only\">par rapport à la période précédente</span></p>" +
          " <span class=\"fr-text--xs tb-kpi__comparaison\">" + (egal ? "" : esc(libActuel) + " (" + esc(C.format(va, f)) + ") ") + "vs " + esc((C.PERIODES.find(function (p) { return p[0] === (pairs[cmp.periode] || "annee-precedente"); }) || [0, ""])[1].toLowerCase()) + " (" + esc(C.format(vp, f)) + ")</span>";
      }
    }
    // Objectif : barre de progression.
    if (b.objectif !== undefined && b.objectif !== null && b.objectif !== "" && Number(b.objectif)) {
      var p = Math.max(0, Math.min(100, 100 * (v || 0) / Number(b.objectif)));
      h += "<div class=\"tb-progression\" role=\"img\" aria-label=\"" + esc(C.format(p, { decimales: 0, unite: "%" })) + " de l'objectif\"><span style=\"width:" + p.toFixed(1) + "%\"></span></div>" +
        "<p class=\"fr-text--xs tb-kpi__comparaison\">" + esc(C.format(p, { decimales: 0, unite: "%" })) + " de l'objectif (" + esc(C.format(Number(b.objectif), f)) + ")</p>";
    }
    // Seuils : statut vert / orange / rouge, affiché en texte et pas seulement en couleur.
    var st = statutSeuils(b, v);
    if (st) {
      h = "<p class=\"fr-badge fr-badge--sm fr-badge--" + st.badge + " tb-kpi__statut\">" + esc(st.texte) + "</p>" + h;
      corps.parentNode.classList.add("tb-bloc--statut-" + st.code);
    }
    corps.innerHTML = "<div class=\"tb-kpi\">" + h + "</div>";
    // Petite courbe d'évolution.
    var sp = b.tendance || {};
    if (sp.colonne && t.colonnes[sp.colonne] && global.echarts) {
      var g = C.grouper(lignes, { axe: { colonne: sp.colonne, pas: sp.pas || "mois", moisDebut: ctx.moisDebut }, mesures: [m] }, t.colonnes, ctx);
      var z = el("div", "tb-tendance");
      z.setAttribute("aria-hidden", "true");
      corps.firstChild.appendChild(z);
      var ch = global.echarts.init(z, null, { renderer: "svg" });
      poser(ch, { animation: false, grid: { left: 0, right: 0, top: 4, bottom: 0 }, xAxis: { type: "category", show: false, data: g.categories.map(function (c) { return c.libelle; }) }, yAxis: { type: "value", show: false }, series: [{ type: "line", data: g.series[0].valeurs, symbol: "none", smooth: true, lineStyle: { width: 2, color: (PALETTES[b.palette] || PALETTES.dsfr)[0] }, areaStyle: { opacity: 0.12, color: (PALETTES[b.palette] || PALETTES.dsfr)[0] } }] });
      return { graphique: ch, entetes: ["Mesure", "Valeur"], lignes: [[C.libelleMesure(m, t.colonnes), C.format(v, f)]] };
    }
    return { entetes: ["Mesure", "Valeur"], lignes: [[b.libelleValeur || C.libelleMesure(m, t.colonnes), C.format(v, f)]] };
  }

  // Tri choisi par un clic sur un en-tête de colonne, par bloc (conservé quand les filtres changent).
  var triMesures = {};
  function ecartTexte(e, f) {
    if (typeof e !== "number" || isNaN(e)) { return ""; }
    return (e > 0 ? "+" : e < 0 ? "\u2212" : "") + C.format(Math.abs(e), f);
  }
  // Tableau à plusieurs mesures : une colonne par mesure (et, au choix, son écart au total), ligne de total, tri par clic.
  function tableauMesures(corps, b, lignes, t, ctx) {
    var ms = (b.mesures && b.mesures.length) ? b.mesures : [{ fonction: "nombre" }];
    var x = C.croiserMesures(lignes, { lignes: Object.assign({ moisDebut: ctx.moisDebut }, b.axe || {}), mesures: ms }, t.colonnes, ctx);
    var avecTotal = b.totaux !== false;
    var cols = [];   // { cle, libelle, j, ecart }
    ms.forEach(function (m, j) {
      var lib = m.libelle || C.libelleMesure(m, t.colonnes);
      cols.push({ cle: "m" + j, libelle: lib, j: j, ecart: false });
      if (m.ecart) { cols.push({ cle: "e" + j, libelle: "Écart : " + lib, j: j, ecart: true }); }
    });
    var etiquette = libCol(t, (b.axe || {}).colonne) || "";
    function valeur(i, c) { return c.ecart ? x.ecarts[i][c.j] : x.valeurs[i][c.j]; }
    function texte(i, c) {
      var f = fmtM(b, ms[c.j]);
      return c.ecart ? ecartTexte(x.ecarts[i][c.j], f) : C.format(x.valeurs[i][c.j], f);
    }
    function classeEcart(i, c) {
      var e = x.ecarts[i][c.j];
      if (!c.ecart || typeof e !== "number" || Math.abs(e) < 1e-9) { return ""; }
      var bon = (ms[c.j].sens === "baisse") ? e < 0 : e > 0;
      return bon ? " tb-ecart--bon" : " tb-ecart--mauvais";
    }
    var cle = b.id || b.titre || "tableau";
    var etat = triMesures[cle] = triMesures[cle] || { col: null, sens: "asc" };
    function ordre() {
      var idx = x.lignes.map(function (_, i) { return i; });
      if (etat.col === null) { return idx; }
      var c = cols.filter(function (k) { return k.cle === etat.col; })[0];
      if (etat.col !== "lib" && !c) { etat.col = null; return idx; }
      idx.sort(function (a, d) {
        var u, v;
        if (etat.col === "lib") { u = x.lignes[a].libelle; v = x.lignes[d].libelle; return String(u).localeCompare(String(v), "fr", { numeric: true }) * (etat.sens === "desc" ? -1 : 1); }
        u = valeur(a, c); v = valeur(d, c);
        var nu = typeof u !== "number" || isNaN(u), nv = typeof v !== "number" || isNaN(v);
        if (nu || nv) { return nu && nv ? 0 : nu ? 1 : -1; }
        return (u - v) * (etat.sens === "desc" ? -1 : 1);
      });
      return idx;
    }
    function entete(k, lib, num) {
      var actif = etat.col === k;
      var sens = actif ? (etat.sens === "desc" ? "descending" : "ascending") : "none";
      var fleche = actif ? (etat.sens === "desc" ? " \u25BC" : " \u25B2") : "";
      return "<th scope=\"col\" aria-sort=\"" + sens + "\"" + (num ? " class=\"tb-num\"" : "") + "><button type=\"button\" class=\"tb-tri\" data-tri=\"" + esc(k) + "\">" + esc(lib) + fleche +
        "<span class=\"fr-sr-only\"> (trier" + (actif ? ", " + (etat.sens === "desc" ? "tri décroissant" : "tri croissant") : "") + ")</span></button></th>";
    }
    function dessiner() {
      var o = ordre();
      var h = "<div class=\"fr-table fr-table--sm fr-table--no-caption tb-table tb-table--mesures" + classeAlignement(b) + "\"><div class=\"fr-table__wrapper\"><div class=\"fr-table__container\"><div class=\"fr-table__content\"><table>" +
        "<caption>" + esc(b.titre || "Données") + "</caption><thead><tr>" + entete("lib", etiquette || "Ligne", false) + cols.map(function (c) { return entete(c.cle, c.libelle, true); }).join("") + "</tr></thead><tbody>" +
        o.map(function (i) {
          return "<tr><th scope=\"row\">" + esc(x.lignes[i].libelle) + "</th>" + cols.map(function (c) { return "<td class=\"tb-num" + classeEcart(i, c) + "\">" + esc(texte(i, c)) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody>" +
        (avecTotal ? "<tfoot><tr><th scope=\"row\">Total</th>" + cols.map(function (c) {
          return "<td class=\"tb-num\"><strong>" + (c.ecart ? "" : esc(C.format(x.total[c.j], fmtM(b, ms[c.j])))) + "</strong></td>";
        }).join("") + "</tr></tfoot>" : "") + "</table></div></div></div></div>";
      corps.innerHTML = h;
      Array.prototype.forEach.call(corps.querySelectorAll("[data-tri]"), function (bt) {
        bt.addEventListener("click", function () {
          var k = bt.getAttribute("data-tri");
          if (etat.col === k) { if (etat.sens === "asc") { etat.sens = "desc"; } else { etat.col = null; etat.sens = "asc"; } }
          else { etat.col = k; etat.sens = "asc"; }
          dessiner();
          var nouveau = corps.querySelector("[data-tri=\"" + k + "\"]");
          if (nouveau) { nouveau.focus(); }
        });
      });
    }
    dessiner();
    var entetes = [etiquette].concat(cols.map(function (c) { return c.libelle; }));
    var rows = x.lignes.map(function (lg, i) { return [lg.libelle].concat(cols.map(function (c) { return texte(i, c); })); });
    if (avecTotal) { rows.push(["Total"].concat(cols.map(function (c) { return c.ecart ? "" : C.format(x.total[c.j], fmtM(b, ms[c.j])); }))); }
    return { entetes: entetes, lignes: rows };
  }

  // Exploration d'un tableau croisé par la personne qui lit : ses choix (lignes, colonnes, valeur) sont gardés par bloc
  // tant que la page reste ouverte, sans rien enregistrer dans le document.
  var choixExploration = {};

  // Regroupement d'une colonne choisie par la personne : les réglages de l'auteur sont gardés si c'est la colonne de départ ;
  // sinon, valeurs différentes limitées (le reste devient « Autres ») et dates regroupées par année.
  function axeExplore(col, depart, t, limite) {
    if (depart && depart.colonne === col) { return depart; }
    var a = { colonne: col, limite: limite };
    if (t.colonnes[col] && C.famille(t.colonnes[col].type) === "date") { a.pas = "annee"; }
    return a;
  }

  function tableau(corps, b, lignes, t, ctx) {
    if (b.mode === "mesures") { return tableauMesures(corps, b, lignes, t, ctx); }
    var f = fmt(b);
    if (b.mode === "liste") {
      var cols = (b.colonnesListe || []).filter(function (c) { return t.colonnes[c]; });
      if (!cols.length) { cols = Object.keys(t.colonnes).slice(0, 5); }
      var l = lignes.slice();
      if (b.triListe && t.colonnes[b.triListe]) {
        l.sort(function (a, c) { var x = a[b.triListe], y = c[b.triListe]; if (x === y) { return 0; } if (x === null || x === undefined) { return 1; } if (y === null || y === undefined) { return -1; } return (x < y ? -1 : 1) * (b.ordreListe === "asc" ? 1 : -1); });
      }
      var max = Number(b.limite) || 10;
      // Colonnes de choix : pastilles colorées (couleurs de Grist) à l'écran, texte simple dans l'export CSV.
      var pastilles = b.pastilles !== false;
      function avecPastilles(c) { var col = t.colonnes[c]; return pastilles && col && (col.type === "Choice" || col.type === "ChoiceList") && col.couleurs && Object.keys(col.couleurs).length; }
      var brutes = l.slice(0, max);
      var rows = brutes.map(function (r) {
        return cols.map(function (c) {
          var v = r[c], fam = C.famille(t.colonnes[c].type);
          if (fam === "date") { return C.formatDate(v); }
          if (fam === "nombre") { return C.format(v); }
          if (fam === "booleen") { return v ? "Oui" : "Non"; }
          if (Array.isArray(v)) { return (v[0] === "L" ? v.slice(1) : v).join(", "); }
          return v === null || v === undefined ? "" : String(v);
        });
      });
      var rowsHtml = rows.map(function (ligne, i) { return ligne.map(function (v, j) { return avecPastilles(cols[j]) ? cellulePastilles(brutes[i][cols[j]], t.colonnes[cols[j]]) : v; }); });
      corps.innerHTML = tableHtml(cols.map(function (c) { return libCol(t, c); }), rowsHtml, b.titre, null, true) + (l.length > max ? "<p class=\"fr-text--xs tb-note\">" + esc(max) + " lignes affichées sur " + esc(l.length) + ".</p>" : "");
      return { entetes: cols.map(function (c) { return libCol(t, c); }), lignes: rows };
    }
    var expl = b.exploration && b.exploration.actif ? b.exploration : null;
    var res = { entetes: [], lignes: [] };
    var zoneTable = corps, etatExpl = null, optLignes = [], optColonnes = [], optMesures = [];
    if (expl) {
      var ok = function (c) { return t.colonnes[c] && ["texte", "liste", "booleen", "date"].indexOf(C.famille(t.colonnes[c].type)) >= 0; };
      var unique = function (l) { return l.filter(function (c, i) { return c && l.indexOf(c) === i; }); };
      optLignes = unique([(b.axe || {}).colonne].concat(expl.lignes || [])).filter(ok);
      optColonnes = unique([(b.series || {}).colonne].concat(expl.colonnes || [])).filter(ok);
      optMesures = [(b.mesures || [])[0] || { fonction: "nombre" }].concat((expl.mesures || []).filter(function (m) { return m && (m.fonction || "nombre"); }));
      etatExpl = choixExploration[b.id || b.titre] = choixExploration[b.id || b.titre] || {};
      if (optLignes.length < 2 && optColonnes.length < 2 && optMesures.length < 2) { expl = null; etatExpl = null; }
    }
    var libMesure = function (m) { return m.libelle || C.libelleMesure(m, t.colonnes); };

    function dessiner() {
      var axe = b.axe, series = b.series, mesure = (b.mesures || [])[0];
      if (etatExpl) {
        if (etatExpl.lignes && optLignes.indexOf(etatExpl.lignes) >= 0) { axe = axeExplore(etatExpl.lignes, b.axe, t, 30); }
        if (etatExpl.colonnes === "") { series = null; }
        else if (etatExpl.colonnes && optColonnes.indexOf(etatExpl.colonnes) >= 0 && etatExpl.colonnes !== (axe || {}).colonne) { series = axeExplore(etatExpl.colonnes, b.series, t, 12); }
        if (etatExpl.mesure !== undefined && optMesures[etatExpl.mesure]) { mesure = optMesures[etatExpl.mesure]; }
        if (series && axe && series.colonne === axe.colonne) { series = null; }
      }
      var x = C.croiser(lignes, { lignes: Object.assign({ moisDebut: ctx.moisDebut }, axe || {}), colonnes: series && series.colonne ? Object.assign({ moisDebut: ctx.moisDebut }, series) : null, mesure: mesure }, t.colonnes, ctx);
      var entetes = [libCol(t, (axe || {}).colonne)].concat(x.colonnes.map(function (c) { return c.libelle; }));
      // La valeur choisie par la personne porte le libellé qu'on lui a montré dans la liste.
      if (etatExpl && !(series && series.colonne)) { entetes[1] = libMesure(mesure); }
      var avecTotal = b.totaux !== false && x.colonnes.length > 1;
      if (avecTotal) { entetes.push("Total"); }
      var rows2 = x.lignes.map(function (lg, i) {
        var r = [lg.libelle].concat(x.valeurs[i].map(function (v) { return C.format(v, f); }));
        if (avecTotal) { r.push(C.format(x.totalLignes[i], f)); }
        return r;
      });
      var tot = b.totaux !== false ? ["Total"].concat(x.totalColonnes.map(function (v) { return C.format(v, f); })).concat(avecTotal ? [C.format(x.total, f)] : []) : null;
      zoneTable.innerHTML = tableHtml(entetes, rows2, b.titre, tot, false, b);
      // L'objet rendu est modifié sur place : les exports lisent toujours l'affichage courant.
      res.entetes = entetes; res.lignes = rows2.concat(tot ? [tot] : []);
      return { axe: axe, series: series, mesure: mesure, nb: rows2.length };
    }

    if (!expl) { dessiner(); return res; }

    // Choix de la personne qui lit : trois listes, un bouton pour revenir au départ, un message pour les lecteurs d'écran.
    var idb = uid("ex");
    var zone = el("div", "tb-explo"); zone.setAttribute("role", "group"); zone.setAttribute("aria-label", "Explorer le tableau : choisir les lignes, les colonnes et les valeurs");
    var etat = el("p", "fr-sr-only"); etat.setAttribute("role", "status");
    zoneTable = el("div", "tb-explo__tableau");
    var selects = {};
    function selecteur(cle, libelle, options) {
      var g = el("div", "fr-select-group");
      g.innerHTML = "<label class=\"fr-label\" for=\"" + idb + "-" + cle + "\">" + esc(libelle) + "</label><select class=\"fr-select\" id=\"" + idb + "-" + cle + "\">" +
        options.map(function (o) { return "<option value=\"" + esc(o[0]) + "\">" + esc(o[1]) + "</option>"; }).join("") + "</select>";
      zone.appendChild(g); selects[cle] = g.querySelector("select");
      selects[cle].addEventListener("change", function () { lire(cle); actualiser(); });
    }
    if (optLignes.length > 1) { selecteur("lignes", "Lignes", optLignes.map(function (c) { return [c, libCol(t, c)]; })); }
    if (optColonnes.length > 1 || (optColonnes.length && optLignes.length > 1)) { selecteur("colonnes", "Colonnes", [["", "— Aucune —"]].concat(optColonnes.map(function (c) { return [c, libCol(t, c)]; }))); }
    if (optMesures.length > 1) { selecteur("mesure", "Valeur des cases", optMesures.map(function (m, i) { return [String(i), libMesure(m)]; })); }
    var bRaz = el("button", "fr-btn fr-btn--sm fr-btn--tertiary", "Affichage de départ"); bRaz.type = "button";
    bRaz.addEventListener("click", function () { delete etatExpl.lignes; delete etatExpl.colonnes; delete etatExpl.mesure; actualiser(); });
    zone.appendChild(bRaz);
    corps.appendChild(zone); corps.appendChild(etat); corps.appendChild(zoneTable);

    // Ce qui est affiché avant le changement : si la personne choisit pour les colonnes ce qui sert de lignes (ou l'inverse),
    // les deux se croisent (permutation) au lieu de bloquer le choix.
    var avant = { lignes: "", colonnes: "" };
    function lire(source) {
      if (selects.lignes) { etatExpl.lignes = selects.lignes.value; }
      if (selects.colonnes) { etatExpl.colonnes = selects.colonnes.value; }
      if (selects.mesure) { etatExpl.mesure = Number(selects.mesure.value); }
      var l = selects.lignes ? selects.lignes.value : (b.axe || {}).colonne, c = selects.colonnes ? selects.colonnes.value : (b.series || {}).colonne || "";
      if (!l || !c || l !== c) { return; }
      if (source === "lignes") { etatExpl.colonnes = optColonnes.indexOf(avant.lignes) >= 0 && avant.lignes !== l ? avant.lignes : ""; }
      else if (source === "colonnes") { etatExpl.lignes = optLignes.indexOf(avant.colonnes) >= 0 && avant.colonnes !== c ? avant.colonnes : (optLignes.filter(function (x) { return x !== c; })[0] || l); }
    }
    function actualiser() {
      var d = dessiner();
      // Les listes montrent ce qui s'affiche vraiment ; une colonne ne peut pas servir deux fois.
      if (selects.lignes) { selects.lignes.value = d.axe && d.axe.colonne ? d.axe.colonne : optLignes[0]; }
      if (selects.colonnes) { selects.colonnes.value = d.series && d.series.colonne ? d.series.colonne : ""; }
      if (selects.mesure) { selects.mesure.value = String(optMesures.indexOf(d.mesure) >= 0 ? optMesures.indexOf(d.mesure) : 0); }
      avant = { lignes: selects.lignes ? selects.lignes.value : "", colonnes: selects.colonnes ? selects.colonnes.value : "" };
      etat.textContent = "Tableau mis à jour : " + d.nb + " ligne" + (d.nb > 1 ? "s" : "") + ", lignes par « " + libCol(t, (d.axe || {}).colonne) + " »" + (d.series && d.series.colonne ? ", colonnes par « " + libCol(t, d.series.colonne) + " »" : "") + ", valeur : " + libMesure(d.mesure) + ".";
    }
    actualiser();
    etat.textContent = "";
    return res;
  }

  /* ---------- Menu « Exporter » (le même sur tous les blocs) ---------- */

  function tsv(lignes) {
    return lignes.map(function (l) { return l.map(function (v) { return celluleSure(String(v === null || v === undefined ? "" : v).replace(/[\t\r\n]+/g, " ")); }).join("\t"); }).join("\r\n");
  }
  // Données d'un indicateur ou d'une valeur unique, lues dans ce qui est affiché (une seule ligne).
  function donneesCarte(carte, b) {
    function txt(sel) { return Array.prototype.map.call(carte.querySelectorAll(sel), function (n) { return n.textContent.replace(/\s+/g, " ").trim(); }).filter(Boolean).join(" ; "); }
    var v = txt(".tb-kpi__valeur");
    var detail = [txt(".tb-kpi__libelle"), txt(".tb-kpi__statut"), txt(".fr-badge:not(.tb-kpi__statut)"), txt(".tb-kpi__comparaison")].filter(Boolean).join(" ; ");
    return { entetes: ["Bloc", "Valeur", "Détail"], lignes: [[b.titre || "", v, detail]] };
  }
  // Polices Marianne du DSFR, lues dans le dossier du widget et intégrées à l'image (sinon le texte change de police et de largeur).
  var promesseFontes = null;
  function fontesEmbarquees() {
    if (promesseFontes) { return promesseFontes; }
    var liste = [["Marianne-Regular", 400], ["Marianne-Medium", 500], ["Marianne-Bold", 700]];
    promesseFontes = Promise.all(liste.map(function (f) {
      return fetch(new URL("vendor/dsfr/fonts/" + f[0] + ".woff2", document.baseURI).href).then(function (r) { return r.blob(); }).then(function (bl) {
        return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok("@font-face{font-family:Marianne;font-weight:" + f[1] + ";src:url(" + fr.result + ") format(\"woff2\")}"); }; fr.readAsDataURL(bl); });
      });
    })).then(function (l) { return l.join(""); }, function () { return undefined; });
    return promesseFontes;
  }
  // Le rendu SVG d'ECharts donne une image SVG, pas un PNG : on la dessine sur un canvas pour obtenir un vrai PNG.
  function svgEnPng(url) {
    return new Promise(function (ok, ko) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas"), k = 2;
        c.width = (img.naturalWidth || 800) * k; c.height = (img.naturalHeight || 400) * k;
        var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (bl) { bl ? ok(bl) : ko(new Error("png")); }, "image/png");
      };
      img.onerror = function () { ko(new Error("svg")); };
      img.src = url;
    });
  }
  // Image d'un bloc : capture de la carte (titre compris, boutons exclus) ; à défaut, le graphique seul.
  function imageBloc(carte, res) { return global.ThemeLab ? global.ThemeLab.enClair(function () { return imageClaire(carte, res); }) : imageClaire(carte, res); }
  function imageClaire(carte, res) {
    function repli() {
      if (res && res.graphique && res.graphique.getDataURL) { return svgEnPng(res.graphique.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#fff" })); }
      return Promise.reject(new Error("capture indisponible"));
    }
    if (!global.htmlToImage) { return repli(); }
    carte.classList.add("tb-capture");
    return fontesEmbarquees().then(function (css) {
      return global.htmlToImage.toBlob(carte, {
        pixelRatio: 2, backgroundColor: "#fff", cacheBust: false, fontEmbedCSS: css,
        filter: function (n) { return !(n.classList && (n.classList.contains("tb-outils") || n.classList.contains("tb-donnees") || n.classList.contains("tb-explo"))); }
      });
    }).then(function (bl) { carte.classList.remove("tb-capture"); return bl || repli(); }, function () { carte.classList.remove("tb-capture"); return repli(); });
  }
  function menuExport(tete, carte, b, res, opts) {
    if (opts.exports === false) { return; }
    var ex = { image: !(opts.exports && opts.exports.image === false), donnees: !(opts.exports && opts.exports.donnees === false) };
    // Lues au moment du clic : un tableau explorable change de contenu après son premier affichage.
    function lireDonnees() {
      if (b.type === "indicateur" || b.type === "valeur") { return donneesCarte(carte, b); }
      return res && res.entetes ? { entetes: res.entetes, lignes: res.brutes || res.lignes } : null;
    }
    if (b.type === "texte" || !lireDonnees()) { ex.donnees = false; }
    if (!ex.image && !ex.donnees) { return; }
    var nom = nomFichier(b.titre);
    var zone = el("div", "tb-outils");
    var ouvrir = el("button", "fr-btn fr-btn--tertiary-no-outline fr-btn--sm fr-icon-download-line tb-export__bouton", "<span class=\"fr-sr-only\">Exporter ce bloc</span>");
    ouvrir.type = "button"; ouvrir.title = "Exporter ce bloc"; ouvrir.setAttribute("aria-haspopup", "true"); ouvrir.setAttribute("aria-expanded", "false");
    var liste = el("ul", "tb-export__liste"); liste.hidden = true;
    var etat = el("p", "fr-sr-only"); etat.setAttribute("role", "status");
    // Retour visuel dans le bouton lui-même (même taille que l'icône) : sablier tournant, puis coche ou signal d'erreur.
    var ICONES = { repos: "fr-icon-download-line", attente: "fr-icon-refresh-line", ok: "fr-icon-check-line", erreur: "fr-icon-close-line" }, minuteur = null;
    function etatBouton(e) {
      Object.keys(ICONES).forEach(function (k) { ouvrir.classList.remove(ICONES[k]); });
      ouvrir.classList.add(ICONES[e]); ouvrir.setAttribute("data-etat", e); ouvrir.setAttribute("aria-busy", e === "attente" ? "true" : "false");
      clearTimeout(minuteur);
      if (e === "ok" || e === "erreur") { minuteur = setTimeout(function () { etatBouton("repos"); }, 1800); }
    }
    function fermer() { liste.hidden = true; ouvrir.setAttribute("aria-expanded", "false"); document.removeEventListener("click", dehors, true); }
    function dehors(e) { if (!zone.contains(e.target)) { fermer(); } }
    function ajouter(libelle, action) {
      var li = el("li"), bt = el("button", "fr-btn fr-btn--tertiary-no-outline fr-btn--sm", libelle);
      bt.type = "button";
      bt.addEventListener("click", function () {
        fermer();
        etatBouton("attente");
        Promise.resolve().then(action).then(function (m) { etat.textContent = m || ""; ouvrir.title = m || "Exporter ce bloc"; etatBouton("ok"); }, function (e) { if (global.console) { console.error("export", e); } etat.textContent = "Action impossible ici."; ouvrir.title = "Action impossible ici."; etatBouton("erreur"); });
      });
      li.appendChild(bt); liste.appendChild(li);
    }
    function copierBlob(blob) {
      if (!(navigator.clipboard && global.ClipboardItem)) { telecharger(nom + ".png", URL.createObjectURL(blob)); return "Copie impossible ici : image téléchargée."; }
      return navigator.clipboard.write([new global.ClipboardItem({ "image/png": blob })]).then(function () { return "Image copiée."; }, function () { telecharger(nom + ".png", URL.createObjectURL(blob)); return "Copie refusée : image téléchargée."; });
    }
    if (ex.image) {
      ajouter("Télécharger l'image (PNG)", function () { return imageBloc(carte, res).then(function (blob) { telecharger(nom + ".png", URL.createObjectURL(blob)); return "Image téléchargée."; }); });
      ajouter("Copier l'image", function () { return imageBloc(carte, res).then(copierBlob); });
    }
    if (ex.donnees) {
      ajouter("Télécharger les données (CSV)", function () { var donnees = lireDonnees(); telecharger(nom + ".csv", csv([donnees.entetes].concat(donnees.lignes)), "text/csv;charset=utf-8"); return "Données téléchargées."; });
      ajouter("Copier les données", function () {
        var donnees = lireDonnees(), t = tsv([donnees.entetes].concat(donnees.lignes));
        if (!(navigator.clipboard && navigator.clipboard.writeText)) { return Promise.reject(new Error("copie")); }
        return navigator.clipboard.writeText(t).then(function () { return "Données copiées."; });
      });
    }
    ouvrir.addEventListener("click", function () {
      if (liste.hidden) { liste.hidden = false; ouvrir.setAttribute("aria-expanded", "true"); document.addEventListener("click", dehors, true); }
      else { fermer(); }
    });
    zone.addEventListener("keydown", function (e) { if (e.key === "Escape" && !liste.hidden) { fermer(); ouvrir.focus(); } });
    zone.appendChild(ouvrir); zone.appendChild(liste); zone.appendChild(etat);
    tete.appendChild(zone);
  }

  // Rend un bloc dans « carte » (élément vide). Renvoie { graphique, entetes, lignes, brutes }.
  var nExports = 0;
  function rendreBloc(carte, b, donnees, opts) {
    opts = opts || {};
    var ctx = { moisDebut: opts.moisDebut, maintenant: opts.maintenant };
    carte.innerHTML = "";
    carte.className = "tb-bloc tb-bloc--" + (b.type || "graphique") + (b.accent ? " tb-bloc--accent" : "");
    carte.classList.remove("tb-bloc--statut-vert", "tb-bloc--statut-orange", "tb-bloc--statut-rouge");
    if (couleurLisible(b.accent)) { carte.style.borderTopColor = b.accent; } else { carte.style.borderTopColor = ""; }
    var niveau = opts.titreNiveau || 2;
    var tete = el("div", "tb-bloc__tete");
    if (b.titre) { tete.appendChild(el("h" + niveau, "tb-bloc__titre", esc(b.titre))); }
    if (b.sousTitre) { tete.appendChild(el("p", "tb-bloc__sous-titre", esc(b.sousTitre))); }
    carte.appendChild(tete);
    var corps = el("div", "tb-bloc__corps");
    carte.appendChild(corps);

    if (b.type === "texte") { corps.innerHTML = "<div class=\"tb-texte\">" + texteRiche(b.contenu) + "</div>"; menuExport(tete, carte, b, null, opts); return {}; }

    var t = donnees[b.table];
    if (!t) {
      corps.innerHTML = "<p class=\"fr-text--sm tb-note\">" + (b.table ? "Table « " + esc(b.table) + " » introuvable ou illisible." : "Choisissez une table dans l'éditeur.") + "</p>";
      return {};
    }
    var toutes = C.filtrer(t.lignes, b.filtres, t.colonnes, ctx);
    var lignes = opts.etat ? filtresGlobaux(toutes, t.colonnes, opts.etat, ctx, null, b.table) : toutes;
    var res;
    if (b.type === "valeur") { var rv = valeurUnique(corps, b, lignes, t); menuExport(tete, carte, b, rv, opts); return rv; }
    if (b.type === "indicateur") { res = indicateur(corps, b, lignes, t, ctx, toutes, opts.etat); }
    else if (b.type === "tableau") { res = tableau(corps, b, lignes, t, ctx); }
    else {
      if (!lignes.length) { corps.innerHTML = "<p class=\"fr-text--sm tb-note\">Aucune donnée pour cette sélection.</p>"; return {}; }
      if (b.forme === "departements" && !global.FormesLab.contoursPrets()) {
        // Contours lus une seule fois, à la première carte ; le bloc est ensuite dessiné à la même place.
        corps.innerHTML = "<p class=\"fr-text--sm tb-note\">Chargement de la carte…</p>";
        global.FormesLab.chargerContours().then(function () {
          if (!carte.isConnected) { return; }
          var tardif = rendreBloc(carte, b, donnees, opts);
          if (opts.surTardif) { opts.surTardif(tardif); }
        }, function () { corps.innerHTML = "<p class=\"fr-text--sm tb-note\">La carte n'a pas pu être chargée. Actualisez la page.</p>"; });
        return {};
      }
      ctx.toutes = toutes;
      var g = calculerGraphique(b, lignes, t, ctx);
      if (g.manque) { corps.innerHTML = "<p class=\"fr-text--sm tb-note\">" + esc(g.manque) + "</p>"; return {}; }
      var zone = el("div", "tb-graphique");
      zone.style.height = (Number(b.hauteur) || g.hauteur || 320) + "px";
      zone.setAttribute("role", "img");
      zone.setAttribute("aria-label", (b.titre ? b.titre + ". " : "") + "Graphique ; les données sont disponibles dans le tableau qui suit.");
      if (g.cote) { corps.appendChild(avecTableau(zone, g, opts.surClic, b, ctx, t, opts.etat)); } else { corps.appendChild(zone); }
      var ch = global.echarts ? global.echarts.init(zone, null, { renderer: "svg", locale: "FR" }) : null;
      if (ch) {
        if (["secteurs", "anneau"].indexOf(b.forme) >= 0) {
          ch.__adapter = function () { return adapterParts(g.option, b, ch.getWidth()); };
          poser(ch, ch.__adapter());
        } else if (g.etroit) {
          ch.__adapter = function () {
            var large = ch.getWidth(), h = Number(b.hauteur) || (large < 520 ? g.hauteurEtroite : g.hauteur);
            if (parseInt(zone.style.height, 10) !== h) { zone.style.height = h + "px"; ch.resize(); }
            return g.etroit(large);
          };
          poser(ch, ch.__adapter());
        } else { poser(ch, g.option); }
        if (opts.surClic && b.axe && b.axe.colonne && ["nuage", "jauge", "carte-chaleur", "satisfaction"].indexOf(b.forme) < 0) {
          ch.on("click", function (p) {
            var cats = (g.groupes && g.groupes.categories) || [];
            var cat = cats.find(function (c) { return c.libelle === p.name; }) || (g.sansCategorieParIndice ? null : cats[p.dataIndex]);
            if (cat && cat.cle !== "__autres") { opts.surClic({ axe: g.axeClic || Object.assign({ moisDebut: ctx.moisDebut }, b.axe), cle: cat.cle, libelle: cat.libelle, colonne: b.axe.colonne, nomColonne: libCol(t, b.axe.colonne) }); }
          });
          zone.classList.add("tb-cliquable");
        }
      }
      if (g.note) { corps.appendChild(el("p", "fr-text--sm tb-lecture", esc(g.note))); }
      res = { graphique: ch, entetes: g.entetes, lignes: g.lignes, brutes: g.brutes };
    }
    if (b.source) { carte.appendChild(el("p", "tb-source fr-text--xs", "Source : " + esc(b.source))); }
    // Données sous forme de tableau (accessibilité) et exports.
    if (res && res.entetes && b.type === "graphique") {
      var det = el("details", "tb-donnees");
      det.innerHTML = "<summary class=\"fr-text--sm\">Voir les données</summary>" + tableHtml(res.entetes, res.lignes, b.titre);
      carte.appendChild(det);
    }
    menuExport(tete, carte, b, res, opts);
    return res || {};
  }

  // Carte à gauche, légende et tableau à droite : les mêmes chiffres se lisent sans la couleur, et filtrent au clavier.
  function avecTableau(zone, g, surClic, b, ctx, t, etat) {
    var MAX = g.cote.lignes.length === 9 ? 9 : 8, d = el("div", "tb-territoire"), c = g.cote, choisis = {};
    ((etat || {}).croises || []).forEach(function (f) { if (f.colonne === b.axe.colonne) { choisis[f.cle] = true; } });
    d.appendChild(zone);
    var cote = el("div", "tb-territoire__cote", "<ul class=\"tb-classes\" aria-label=\"Légende\">" + c.legende.map(function (x) { return "<li><svg width=\"16\" height=\"16\" aria-hidden=\"true\" focusable=\"false\"><rect class=\"tb-classe tb-classe--" + x.rang + "\" width=\"16\" height=\"16\"/></svg>" + esc(x.lib) + "</li>"; }).join("") + "</ul>" +
      "<div class=\"fr-table fr-table--no-caption tb-territoire__table\"><table><caption>" + esc(b.titre || "Valeurs par département") + "</caption><thead><tr><th scope=\"col\">" + esc(c.entetes[0]) + "</th><th scope=\"col\" class=\"tb-nombre\">" + esc(c.entetes[1]) + "</th></tr></thead><tbody>" +
      c.lignes.slice(0, MAX).map(function (l) { return "<tr><td>" + (surClic ? "<button type=\"button\" class=\"fr-link fr-link--sm\" data-cle=\"" + esc(l.cle) + "\" aria-pressed=\"" + !!choisis[l.cle] + "\" title=\"Filtrer le tableau de bord sur " + esc(l.nom) + "\">" + esc(l.nom) + "</button>" : esc(l.nom)) + "</td><td class=\"tb-nombre\">" + esc(l.texte) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      (c.lignes.length > MAX ? "<p class=\"fr-text--xs tb-note\">Et " + (c.lignes.length - MAX) + " autres, dans « Voir les données ».</p>" : ""));
    cote.addEventListener("click", function (ev) {
      var x = ev.target.closest("[data-cle]"), l = x && c.lignes.filter(function (y) { return y.cle === x.getAttribute("data-cle"); })[0];
      if (l) { surClic({ axe: g.axeClic, cle: l.cle, libelle: l.nom, colonne: b.axe.colonne, nomColonne: libCol(t, b.axe.colonne) }); }
    });
    d.appendChild(cote);
    return d;
  }

  /* ---------- Tableau de bord ---------- */

  function valeursFiltre(f, donnees) {
    var vus = {}, out = [], choix = null;
    Object.keys(donnees).forEach(function (n) {
      if (f.table && f.table !== n) { return; }
      var t = donnees[n], col = colonneFiltre(f, n), c = t.colonnes[col];
      if (!c) { return; }
      if (c.choix && !choix) { choix = c.choix; }
      t.lignes.forEach(function (r) { C.cles(r[col], c.type).forEach(function (k) { if (!vus[k]) { vus[k] = 1; out.push(k); } }); });
    });
    out.sort(function (a, b) {
      if (a === C.VIDE) { return 1; } if (b === C.VIDE) { return -1; }
      if (choix) { var ia = choix.indexOf(a), ib = choix.indexOf(b); if (ia >= 0 || ib >= 0) { return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib); } }
      return a.localeCompare(b, "fr", { numeric: true });
    });
    return out;
  }

  function familleFiltre(f, donnees) {
    var fam = "texte";
    Object.keys(donnees).some(function (n) { var c = donnees[n].colonnes[f.colonne]; if (c) { fam = C.famille(c.type); return true; } return false; });
    return fam;
  }

  // Début et fin d'une période de filtre, écrits en toutes lettres (« Du 1er janvier 2026 au 31 décembre 2026 »).
  function dateLongue(sec) { return new Date(sec * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); }
  function bornesEnClair(f, periode, donnees, moisDebut, maintenant) {
    var b;
    if (periode) { b = C.bornes(periode, maintenant, moisDebut); }
    else {
      var mn = Infinity, mx = -Infinity;
      Object.keys(donnees).forEach(function (n) {
        if (f.table && f.table !== n) { return; }
        var col = colonneFiltre(f, n), t = donnees[n];
        if (!t.colonnes[col]) { return; }
        t.lignes.forEach(function (r) { var v = r[col]; if (typeof v === "number" && isFinite(v)) { if (v < mn) { mn = v; } if (v > mx) { mx = v; } } });
      });
      if (!isFinite(mn)) { return "Toutes les dates"; }
      return "Toutes les dates : du " + dateLongue(mn) + " au " + dateLongue(mx);
    }
    var deb = b[0], fin = b[1];
    if (!isFinite(deb) && !isFinite(fin)) { return "Toutes les dates"; }
    if (!isFinite(deb)) { return "Jusqu'au " + dateLongue(fin - 86400); }
    if (!isFinite(fin)) { return "À partir du " + dateLongue(deb); }
    return "Du " + dateLongue(deb) + " au " + dateLongue(fin - 86400);
  }

  function monter(conteneur, opts) {
    var tb = completerTableau(opts.tableau);
    var donnees = opts.donnees || {};
    var etat = { selections: {}, croises: [] };
    var graphiques = [];
    var ctx = { moisDebut: tb.moisDebut, maintenant: opts.maintenant };
    var n = opts.titreNiveau || 1;

    tb.filtres.forEach(function (f) {
      if (f.defaut) {
        etat.selections[f.id || f.colonne] = familleFiltre(f, donnees) === "date" ? { colonne: f.colonne, periode: f.defaut, correspondances: f.correspondances } : { colonne: f.colonne, valeurs: [f.defaut], correspondances: f.correspondances };
      }
    });

    conteneur.innerHTML = "";
    var racine = el("div", "tb");
    conteneur.appendChild(racine);
    if (tb.titre || tb.introduction) {
      var tete = el("div", "tb-tete");
      if (tb.titre) { tete.appendChild(el("h" + n, "tb-titre", esc(tb.titre))); }
      if (tb.introduction) { tete.appendChild(el("div", "fr-text--lead tb-intro", texteRiche(tb.introduction))); }
      if (tb.miseAJour !== false && opts.dateDonnees) { tete.appendChild(el("p", "fr-text--xs tb-note", "Données au " + esc(opts.dateDonnees))); }
      racine.appendChild(tete);
    }
    if (tb.impression !== false && opts.interactif !== false) {
      var outilsImp = el("div", "tb-impression-outils");
      if (global.ExportLab) {
        // Même bouton que dans les autres widgets, à droite du titre. Les données suivent les filtres choisis.
        var idExport = "tableau-" + (++nExports), donneesOui = opts.exports !== false && !(opts.exports && opts.exports.donnees === false);
        outilsImp.innerHTML = global.ExportLab.bouton(idExport, { csv: donneesOui ? "Tableaux (CSV)" : false, imprimer: true });
        global.ExportLab.definir(idExport, { csv: exporterDonnees, imprimer: function () { imprimer(); } });
      } else {
        var bimp = el("button", "fr-btn fr-btn--tertiary fr-btn--sm fr-icon-printer-line fr-btn--icon-left", "Imprimer le tableau de bord");
        bimp.type = "button"; bimp.title = "Ouvre une version complète, avec les filtres choisis, prête à imprimer";
        bimp.addEventListener("click", function () { imprimer(); });
        outilsImp.appendChild(bimp);
      }
      var titreTb = racine.querySelector(".tb-titre");
      if (titreTb && global.ExportLab) { var ligneTitre = el("div", "tb-ligne-titre"); titreTb.parentNode.insertBefore(ligneTitre, titreTb); ligneTitre.appendChild(titreTb); ligneTitre.appendChild(outilsImp); }
      else { racine.appendChild(outilsImp); }
    }
    var derive = el("div", "tb-derive");
    racine.appendChild(derive);
    var barre = el("div", "tb-filtres");
    racine.appendChild(barre);
    var resumeImp = el("p", "tb-impression-filtres");
    racine.appendChild(resumeImp);
    var actifs = el("div", "tb-actifs");
    actifs.setAttribute("aria-live", "polite");
    racine.appendChild(actifs);
    var grille = el("div", "fr-grid-row fr-grid-row--gutters tb-grille");
    racine.appendChild(grille);

    function construireFiltres() {
      barre.innerHTML = "";
      if (!tb.filtres.length) { barre.hidden = true; return; }
      barre.hidden = false;
      var form = el("div", "tb-filtres__ligne");
      tb.filtres.forEach(function (f) {
        var key = f.id || f.colonne;
        var fam = familleFiltre(f, donnees);
        var i = uid("filtre");
        var s = etat.selections[key] || {};
        var g = el("div", "fr-select-group tb-filtre");
        if (fam === "date") {
          var opt = "<option value=\"\">Toutes les dates</option>" + C.PERIODES.map(function (p) { return "<option value=\"" + p[0] + "\"" + (s.periode === p[0] ? " selected" : "") + ">" + esc(p[1]) + "</option>"; }).join("");
          g.innerHTML = "<label class=\"fr-label\" for=\"" + i + "\">" + esc(f.libelle || f.colonne) + "</label><select class=\"fr-select\" id=\"" + i + "\">" + opt + "</select><p class=\"fr-hint-text tb-filtre__bornes\">" + esc(bornesEnClair(f, s.periode, donnees, tb.moisDebut, opts.maintenant)) + "</p>";
          g.querySelector("select").addEventListener("change", function (ev) {
            var v = ev.target.value;
            if (!v) { delete etat.selections[key]; }
            else { etat.selections[key] = { colonne: f.colonne, periode: v, correspondances: f.correspondances }; }
            g.querySelector(".tb-filtre__bornes").textContent = bornesEnClair(f, v, donnees, tb.moisDebut, opts.maintenant);
            rendreBlocs();
          });
        } else {
          var multiple = f.multiple !== false, vals = valeursFiltre(f, donnees), choisies = s.valeurs || [];
          var resume = choisies.length ? choisies.join(", ") : (f.libelleTous || "Tout");
          g.className = "fr-input-group tb-filtre tb-filtre--liste";
          g.innerHTML = "<span class=\"fr-label\" id=\"" + i + "-l\">" + esc(f.libelle || f.colonne) + "</span><details class=\"tb-multi\"><summary class=\"fr-select tb-multi__resume\" id=\"" + i + "-r\" aria-labelledby=\"" + i + "-l " + i + "-r\">" + esc(resume) + "</summary>" +
            "<div class=\"tb-multi__liste\" role=\"group\" aria-labelledby=\"" + i + "-l\">" +
            "<div class=\"" + (multiple ? "fr-checkbox-group" : "fr-radio-group") + " fr-checkbox-group--sm tb-multi__option\"><input type=\"" + (multiple ? "checkbox" : "radio") + "\" name=\"" + i + "\" id=\"" + i + "-tous\" value=\"\"" + (choisies.length ? "" : " checked") + "><label class=\"fr-label\" for=\"" + i + "-tous\">" + esc(f.libelleTous || "Tout") + "</label></div>" +
            vals.map(function (v, k) {
              return "<div class=\"" + (multiple ? "fr-checkbox-group" : "fr-radio-group") + " fr-checkbox-group--sm tb-multi__option\"><input type=\"" + (multiple ? "checkbox" : "radio") + "\" name=\"" + i + "\" id=\"" + i + "-" + k + "\" value=\"" + esc(v) + "\"" + (choisies.indexOf(v) >= 0 ? " checked" : "") + "><label class=\"fr-label\" for=\"" + i + "-" + k + "\">" + esc(v) + "</label></div>";
            }).join("") + "</div></details>";
          var det = g.querySelector("details");
          g.addEventListener("change", function (ev) {
            var cases = Array.prototype.slice.call(g.querySelectorAll("input"));
            if (ev.target.value === "") { cases.forEach(function (c) { c.checked = c === ev.target; }); }
            else if (multiple) { g.querySelector("input[value=\"\"]").checked = false; }
            var choix = cases.filter(function (c) { return c.checked && c.value !== ""; }).map(function (c) { return c.value; });
            if (!choix.length) { delete etat.selections[key]; }
            else { etat.selections[key] = { colonne: f.colonne, valeurs: choix, correspondances: f.correspondances }; }
            var ouvert = det.open; rendreBlocs();
            // Le résumé se met à jour sans reconstruire la liste : on garde le panneau ouvert pour cocher d'autres valeurs.
            g.querySelector(".tb-multi__resume").textContent = choix.length ? choix.join(", ") : (f.libelleTous || "Tout");
            if (!choix.length && ev.target.value !== "") { g.querySelector("input[value=\"\"]").checked = true; }
            det.open = ouvert;
          });
          // Le panneau se referme au clic ailleurs ou à Échap.
          document.addEventListener("click", function (ev) { if (det.open && !g.contains(ev.target)) { det.open = false; } });
          det.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { det.open = false; det.querySelector("summary").focus(); } });
        }
        form.appendChild(g);
      });
      barre.appendChild(form);
    }

    // Filtres choisis, écrits pour l'impression (la barre de filtres n'est pas imprimée).
    function resumeFiltresImpression() {
      var parts = [];
      tb.filtres.forEach(function (f) {
        var sel = etat.selections[f.id || f.colonne];
        if (!sel) { return; }
        if (sel.periode) {
          var pl = (C.PERIODES.find(function (p) { return p[0] === sel.periode; }) || [0, sel.periode])[1];
          parts.push((f.libelle || f.colonne) + " : " + pl + " (" + bornesEnClair(f, sel.periode, donnees, tb.moisDebut, opts.maintenant).replace(/^Du /, "du ").replace(/^À partir/, "à partir").replace(/^Jusqu/, "jusqu") + ")");
        } else if (sel.valeurs && sel.valeurs.length) { parts.push((f.libelle || f.colonne) + " : " + sel.valeurs.join(", ")); }
      });
      etat.croises.forEach(function (f) { parts.push(f.nomColonne + " : " + f.libelle); });
      resumeImp.innerHTML = "<strong>Filtres appliqués</strong> — " + (parts.length ? esc(parts.join(" ; ")) : "aucun, toutes les données sont prises en compte.");
    }

    // Toutes les données affichées, bloc par bloc, dans un seul fichier. Un bloc dont l'export est désactivé n'y figure pas.
    var rendus = [];
    function exporterDonnees() {
      var lignes = [], valeurs = [];
      rendus.forEach(function (x) {
        if (x.b.type === "texte") { return; }
        if (x.b.type === "indicateur" || x.b.type === "valeur") { valeurs = valeurs.concat(donneesCarte(x.carte, x.b).lignes); return; }
        if (x.r && x.r.entetes) { lignes.push([], [x.b.titre || "Bloc"], x.r.entetes); lignes = lignes.concat(x.r.brutes || x.r.lignes); }
      });
      if (!valeurs.length && !lignes.length) { throw new Error("Aucune donnée à exporter."); }
      telecharger(nomFichier(tb.titre) + ".csv", csv([[tb.titre || "Tableau de bord"]].concat(valeurs.length ? [[], ["Indicateur", "Valeur", "Détail"]] : [], valeurs, lignes)), "text/csv;charset=utf-8");
      return "Tableaux téléchargés.";
    }

    function imprimer() {
      var w = null;
      try { w = window.open("", "_blank"); } catch (e) { w = null; }
      if (!w) { window.print(); return; }
      var tete = "<meta charset=\"utf-8\"><title>" + esc(tb.titre || "Tableau de bord") + "</title><base href=\"" + esc(document.baseURI) + "\">";
      Array.prototype.forEach.call(document.querySelectorAll("link[rel=stylesheet], style"), function (n) { tete += n.outerHTML; });
      // La copie garde la largeur de l'écran (répartition des blocs conservée) ; à l'impression elle est réduite pour tenir sur la page.
      // Format : celui de la fenêtre d'impression par défaut. Un format imposé (@page) masque le choix du papier et de
      // l'orientation dans certains navigateurs : il ne s'applique que si l'auteur le demande.
      var fmt = tb.formatImpression === "a4-paysage" || tb.formatImpression === "a4" ? tb.formatImpression : "navigateur";
      var largeur = Math.max(320, Math.round(racine.getBoundingClientRect().width));
      var echelle = Math.min(1, (fmt === "a4-paysage" ? 1000 : 680) / largeur);
      var page = fmt === "navigateur" ? "" : "@page{size:A4 " + (fmt === "a4-paysage" ? "landscape" : "portrait") + ";margin:12mm}";
      // Les filtres écrits gardent une taille lisible sur le papier malgré la réduction.
      var style = "<style>body.tb-impression .tb-contenu-impression{width:" + largeur + "px;max-width:none;margin:0 auto}" +
        "@media print{" + page + "body.tb-impression .tb-contenu-impression{zoom:" + echelle.toFixed(3) + ";margin:0}" +
        "body.tb-impression .tb-impression-filtres{font-size:" + (1 / echelle).toFixed(2) + "rem;line-height:1.5}}</style>";
      var barre = "<div class=\"tb-barre-impression fr-container fr-py-2w\"><button type=\"button\" class=\"fr-btn fr-icon-printer-line fr-btn--icon-left\">Imprimer</button></div>";
      w.document.open();
      w.document.write("<!DOCTYPE html><html lang=\"fr\"><head>" + tete + style + "</head><body class=\"tb-impression\">" + barre + "<div class=\"tb-contenu-impression\">" + racine.outerHTML + "</div></body></html>");
      w.document.close();
      // Écouteur posé depuis cette page : un gestionnaire en ligne serait bloqué par la politique de sécurité héritée.
      var bp = w.document.querySelector(".tb-barre-impression button");
      if (bp) { bp.addEventListener("click", function () { try { w.print(); } catch (e) { /* rien */ } }); }
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) { /* l'utilisateur imprime depuis l'onglet */ } }, 800);
    }

    function afficherActifs() {
      resumeFiltresImpression();
      actifs.innerHTML = "";
      if (!etat.croises.length) { return; }
      var p = el("p", "fr-text--sm tb-actifs__titre", "Filtré en cliquant sur les graphiques :");
      actifs.appendChild(p);
      var ul = el("ul", "fr-tags-group");
      etat.croises.forEach(function (f, i) {
        var li = el("li");
        var b = el("button", "fr-tag fr-tag--sm fr-tag--dismiss", esc(f.nomColonne + " : " + f.libelle));
        b.type = "button";
        b.setAttribute("aria-label", "Retirer le filtre " + f.nomColonne + " : " + f.libelle);
        b.addEventListener("click", function () { etat.croises.splice(i, 1); rendreBlocs(); });
        li.appendChild(b); ul.appendChild(li);
      });
      var li2 = el("li");
      var tout = el("button", "fr-btn fr-btn--tertiary-no-outline fr-btn--sm", "Tout effacer");
      tout.type = "button";
      tout.addEventListener("click", function () { etat.croises = []; rendreBlocs(); });
      li2.appendChild(tout); ul.appendChild(li2);
      actifs.appendChild(ul);
    }

    function surClic(f) {
      var i = etat.croises.findIndex(function (x) { return x.colonne === f.colonne && String(x.cle) === String(f.cle); });
      if (i >= 0) { etat.croises.splice(i, 1); }
      else { etat.croises = etat.croises.filter(function (x) { return x.colonne !== f.colonne; }); etat.croises.push(f); }
      rendreBlocs();
    }

    function rendreBlocs() {
      graphiques.forEach(function (g) { try { g.dispose(); } catch (e) { /* déjà libéré */ } });
      graphiques = [];
      grille.innerHTML = "";
      afficherActifs();
      if (!tb.blocs.length) {
        grille.innerHTML = "<div class=\"fr-col-12\"><p class=\"tb-note\">Ce tableau de bord ne contient encore aucun bloc.</p></div>";
        return;
      }
      var enAlerte = [];
      rendus = [];
      tb.blocs.forEach(function (b) {
        var col = el("div", "fr-col-12 fr-col-md-" + (b.largeur || (b.type === "indicateur" || b.type === "valeur" ? 3 : 6)));
        var carte = el("section");
        carte.setAttribute("aria-label", b.titre || "Bloc");
        col.appendChild(carte);
        grille.appendChild(col);
        try {
          var r = rendreBloc(carte, b, donnees, { etat: etat, moisDebut: tb.moisDebut, maintenant: opts.maintenant, titreNiveau: n + 1, surClic: opts.interactif === false ? null : surClic, surTardif: function (x) { var y = rendus.filter(function (z) { return z.carte === carte; })[0]; if (y) { y.r = x; } if (x.graphique) { graphiques.push(x.graphique); } }, exports: opts.exports === false ? false : tb.exports });
          rendus.push({ b: b, carte: carte, r: r });
          if (r.graphique) { graphiques.push(r.graphique); }
          var code = carte.classList.contains("tb-bloc--statut-rouge") ? "rouge" : carte.classList.contains("tb-bloc--statut-orange") ? "orange" : "";
          if (code) { enAlerte.push({ code: code, titre: b.titre || "Indicateur", carte: carte }); }
        } catch (e) {
          carte.innerHTML = "<p class=\"fr-text--sm tb-note\">Ce bloc n'a pas pu être calculé (" + esc(e.message) + ").</p>";
        }
      });
      afficherDerive(enAlerte);
      if (opts.surChangement) { opts.surChangement(etat); }
    }

    // Alertes : indicateurs passés en « Critique » ou « À surveiller » (valeurs calculées avec les filtres choisis).
    function afficherDerive(liste) {
      derive.innerHTML = "";
      if (tb.alertes === false || opts.interactif === false || !liste.length) { return; }
      [["rouge", "error", "Critique"], ["orange", "warning", "À surveiller"]].forEach(function (g) {
        var xs = liste.filter(function (x) { return x.code === g[0]; });
        if (!xs.length) { return; }
        var a = el("div", "fr-alert fr-alert--" + g[1] + " fr-alert--sm tb-derive__alerte");
        a.setAttribute("role", "status");
        a.appendChild(el("h" + (n + 1), "fr-alert__title", xs.length + (xs.length > 1 ? " indicateurs : " : " indicateur : ") + g[2].toLowerCase()));
        var ul = el("ul", "tb-derive__liste");
        xs.forEach(function (x) {
          var li = el("li"), b = el("button", "fr-link fr-link--sm", esc(x.titre));
          b.type = "button";
          b.addEventListener("click", function () {
            x.carte.scrollIntoView({ behavior: "smooth", block: "center" });
            x.carte.setAttribute("tabindex", "-1"); x.carte.focus({ preventScroll: true });
          });
          li.appendChild(b); ul.appendChild(li);
        });
        a.appendChild(ul);
        derive.appendChild(a);
      });
    }

    function redimensionner() { graphiques.forEach(function (g) { if (g.isDisposed && g.isDisposed()) { return; } g.resize(); if (g.__adapter) { poser(g, g.__adapter(), true); } }); }
    function redessiner() { graphiques.forEach(function (g) { if (g.__brut && !(g.isDisposed && g.isDisposed())) { poser(g, g.__brut, true); } }); }
    document.addEventListener("lab-theme", redessiner);
    var minuterie = null;
    function surRedim() { clearTimeout(minuterie); minuterie = setTimeout(redimensionner, 120); }
    window.addEventListener("resize", surRedim);
    window.addEventListener("beforeprint", redimensionner);

    construireFiltres();
    rendreBlocs();

    return {
      etat: etat,
      rendre: function () { construireFiltres(); rendreBlocs(); },
      redimensionner: redimensionner,
      detruire: function () {
        window.removeEventListener("resize", surRedim);
        window.removeEventListener("beforeprint", redimensionner);
        document.removeEventListener("lab-theme", redessiner);
        graphiques.forEach(function (g) { try { g.dispose(); } catch (e) { /* déjà libéré */ } });
        conteneur.innerHTML = "";
      }
    };
  }

  // Tables utilisées par un tableau de bord.
  function tablesUtilisees(tb) {
    var out = [];
    (tb.blocs || []).forEach(function (b) { if (b.table && out.indexOf(b.table) < 0) { out.push(b.table); } });
    (tb.filtres || []).forEach(function (f) { if (f.table && out.indexOf(f.table) < 0) { out.push(f.table); } });
    (tb.filtres || []).forEach(function (f) { Object.keys(f.correspondances || {}).forEach(function (n) { if (f.correspondances[n] && out.indexOf(n) < 0) { out.push(n); } }); });
    return out;
  }

  global.Tableau = {
    statutSeuils: statutSeuils, contrasteBlanc: contrasteBlanc, PALETTES: PALETTES, PALETTES_LIBELLES: PALETTES_LIBELLES, FORMES: FORMES,
    completerTableau: completerTableau, monter: monter, rendreBloc: rendreBloc,
    tablesUtilisees: tablesUtilisees, texteRiche: texteRiche, calculerGraphique: calculerGraphique
  };
})(typeof window !== "undefined" ? window : globalThis);
