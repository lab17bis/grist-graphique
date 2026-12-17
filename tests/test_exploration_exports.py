"""Tableau croisé explorable par le lecteur et réglage des téléchargements.
Lancer un serveur à la racine (python3 -m http.server PORT), puis : PORT=… python3 tests/test_exploration_exports.py"""
import os, json, copy
from collections import Counter
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d0 = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
L = d0['tables']['Demandes']['lignes']
def config(exports=None, exploration=True):
    d = copy.deepcopy(d0); t = d['config']['tableaux'][0]; t['filtres'] = []
    blocs = [
        {'id': 'croise', 'type': 'tableau', 'table': 'Demandes', 'titre': 'Demandes par type', 'largeur': 12, 'axe': {'colonne': 'Type'},
         'series': {'colonne': 'Statut'}, 'mesures': [{'fonction': 'nombre'}]},
        {'id': 'graphe', 'type': 'graphique', 'forme': 'barres', 'table': 'Demandes', 'titre': 'Par territoire', 'largeur': 12, 'axe': {'colonne': 'Territoire'}, 'mesures': [{'fonction': 'nombre'}]}]
    if exploration:
        blocs[0]['exploration'] = {'actif': True, 'lignes': ['Territoire', 'Date_demande'], 'colonnes': ['Territoire', 'Cloturee'],
                                   'mesures': [{'fonction': 'moyenne', 'colonne': 'Duree_jours', 'libelle': 'Délai moyen'}, {'fonction': 'somme', 'colonne': 'Budget'}]}
    t['blocs'] = blocs
    if exports is not None: t['exports'] = exports
    d['config']['tableaux'] = [t]; return d
def ouvrir(b, d, erreurs):
    pg = b.new_page(viewport={'width': 1300, 'height': 1100}); pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(2500); return pg
LIGNES = "() => Array.from(document.querySelectorAll('.tb-explo__tableau tbody tr')).map(tr => Array.from(tr.children).map(c => c.textContent.replace(/\\u00a0/g, ' ').trim()))"
ENTETES = "() => Array.from(document.querySelectorAll('.tb-explo__tableau thead th')).map(c => c.textContent.trim())"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox']); err = []
    # --- Exports : par défaut, tout est proposé
    pg = ouvrir(b, config(exploration=False), err)
    nb = pg.locator('.tb-bloc').count()
    verifier('par défaut : un menu Exporter par bloc', pg.locator('.tb-export__bouton').count() == nb and nb >= 2)
    pg.locator('section', has_text='Demandes par type').locator('.tb-export__bouton').first.click()
    verifier('menu complet : image, copier image, CSV, copier données', len(pg.locator('.tb-export__liste:visible button').all_inner_texts()) == 4)
    pg.close()
    # --- Exports : image seule
    pg = ouvrir(b, config(exports={'donnees': False}, exploration=False), err)
    pg.locator('.tb-export__bouton').first.click()
    txt = pg.locator('.tb-export__liste:visible button').all_inner_texts()
    verifier('données retirées : seule l\'image reste', len(txt) == 2 and all('image' in x.lower() for x in txt))
    pg.close()
    pg = ouvrir(b, config(exports={'image': False, 'donnees': False}, exploration=False), err)
    verifier('tout retiré : aucun bouton, pas de barre vide', pg.locator('.tb-outils').count() == 0)
    verifier('tableau « Voir les données » toujours là (accessibilité)', pg.locator('.tb-donnees').count() == 1)
    pg.close()
    # --- Exploration
    pg = ouvrir(b, config(), err)
    ent = pg.evaluate(ENTETES); rows = pg.evaluate(LIGNES)
    types = Counter(r['Type'] for r in L)
    verifier('départ : une ligne par type, colonnes par statut', ent[0] == 'Type' and len(rows) == len(types) and {r[0] for r in rows} == set(types))
    selects = pg.locator('.tb-explo select')
    verifier('trois listes : lignes, colonnes, valeur', selects.count() == 3)
    # lignes -> Territoire
    pg.locator('.tb-explo select').nth(0).select_option('Territoire'); pg.wait_for_timeout(300)
    terr = Counter(r['Territoire'] for r in L); rows = pg.evaluate(LIGNES)
    pied = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-explo__tableau tfoot td')).map(c => c.textContent.trim())")
    verifier('lignes par territoire, effectifs exacts', {r[0]: r[-1] for r in rows} == {k: str(v) for k, v in terr.items()} and pied[-1] == str(len(L)))
    verifier('en-tête de la première colonne : Territoire', pg.evaluate(ENTETES)[0] == 'Territoire')
    # une colonne ne sert pas deux fois : choisir pour les colonnes ce qui sert de lignes les permute
    pg.locator('.tb-explo select').nth(1).select_option('Territoire'); pg.wait_for_timeout(300)
    ent = pg.evaluate(ENTETES)
    verifier('colonnes = lignes : permutation, jamais la même colonne deux fois', ent[0] == 'Type' and 'Nord' in ent and pg.locator('.tb-explo select').nth(0).input_value() == 'Type')
    pg.locator('.tb-explo select').nth(0).select_option('Territoire'); pg.wait_for_timeout(300)
    verifier('lignes = colonnes : « Type » n\'est pas proposé en colonnes, donc aucune colonne', pg.evaluate(ENTETES)[0] == 'Territoire' and pg.locator('.tb-explo select').nth(1).input_value() == '')
    # colonnes -> aucune, valeur -> délai moyen
    pg.locator('.tb-explo select').nth(1).select_option(''); pg.wait_for_timeout(200)
    pg.locator('.tb-explo select').nth(2).select_option('1'); pg.wait_for_timeout(300)
    rows = pg.evaluate(LIGNES); ent = pg.evaluate(ENTETES)
    t0 = sorted(terr)[0]; sel = [r['Duree_jours'] for r in L if r['Territoire'] == t0 and r['Duree_jours'] is not None]
    ligne = [r for r in rows if r[0] == t0][0]
    verifier('sans colonnes : une colonne « Délai moyen »', ent == ['Territoire', 'Délai moyen'])
    verifier('moyenne exacte pour ' + t0, abs(float(ligne[1].replace(',', '.').split()[0]) - sum(sel)/len(sel)) < 0.06)
    # export CSV : suit l'affichage courant
    with pg.expect_download() as dl:
        pg.locator('section', has_text='Demandes par type').locator('.tb-export__bouton').first.click()
        pg.get_by_role('button', name='Télécharger les données (CSV)').first.click()
    contenu = open(dl.value.path(), encoding='utf-8').read()
    verifier('CSV exporté = affichage courant', contenu.splitlines()[0].replace('﻿', '').startswith('Territoire') and 'Délai moyen' in contenu.splitlines()[0])
    # retour au départ
    pg.get_by_role('button', name='Affichage de départ').click(); pg.wait_for_timeout(300)
    ent = pg.evaluate(ENTETES)
    verifier('« Affichage de départ » rétablit Type × Statut', ent[0] == 'Type' and len(ent) > 3)
    # le choix survit à un changement de filtre global (nouveau rendu des blocs)
    pg.locator('.tb-explo select').nth(0).select_option('Territoire'); pg.wait_for_timeout(300)
    pg.evaluate("() => window.dispatchEvent(new Event('resize'))"); pg.wait_for_timeout(300)
    verifier('choix gardé', pg.evaluate(ENTETES)[0] == 'Territoire')
    verifier('message pour lecteurs d\'écran', 'Tableau mis à jour' in pg.locator('.tb-explo + [role=status]').inner_text())
    pg.close()
    # --- Rétrocompatibilité : sans exploration, aucun sélecteur
    pg = ouvrir(b, config(exploration=False), err)
    verifier('sans exploration : aucune liste, tableau habituel', pg.locator('.tb-explo').count() == 0 and pg.locator('.tb-table').count() >= 1)
    pg.close()
    # --- Exploration vide (rien à choisir) : pas de sélecteur
    d = config(); d['config']['tableaux'][0]['blocs'][0]['exploration'] = {'actif': True}
    pg = ouvrir(b, d, err)
    verifier('actif mais rien à choisir : aucune liste', pg.locator('.tb-explo').count() == 0 and pg.locator('.tb-table').count() >= 1)
    pg.close()
    verifier('aucune erreur JavaScript', not err)
    if err: print(err)
    b.close()
print(f'{ok} OK, {ko} échec(s)'); raise SystemExit(1 if ko else 0)
