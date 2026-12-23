"""Éditeur : réglage des téléchargements et exploration d'un tableau croisé (API Grist simulée, ../questionnaires/tests/grist-mock.js).
PORT=… MOCK=chemin/grist-mock.js python3 tests/test_editeur_exploration.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mockjs = open(os.environ.get('MOCK') or os.path.join(racine, '..', 'questionnaires', 'tests', 'grist-mock.js')).read()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1400, 'height': 1400}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('https://docs.getgrist.com/grist-plugin-api.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=mockjs))
    mock = {'tables': {'D': {'colonnes': {'Type': {'type': 'Choice', 'widgetOptions': json.dumps({'choices': ['A', 'B']})}, 'Zone': {'type': 'Choice', 'widgetOptions': json.dumps({'choices': ['N', 'S']})},
                                          'Delai': {'type': 'Numeric'}, 'Close': {'type': 'Bool'}},
                             'lignes': [{'Type': 'A', 'Zone': 'N', 'Delai': 3, 'Close': True}, {'Type': 'B', 'Zone': 'S', 'Delai': 9, 'Close': False}]}}, 'table': 'D', 'utilisateur': {'email': 'a@exemple.fr', 'nom': 'A'}}
    pg.add_init_script('window.MOCK = ' + json.dumps(mock) + ';')
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/editeur.html'); pg.wait_for_timeout(2500)
    pg.evaluate("(function(){ var f = grist.docApi.applyUserActions; window.__a = []; grist.docApi.applyUserActions = function(a){ window.__a.push(a); return f.apply(this, arguments); }; })()")
    # Téléchargements : deux cases cochées par défaut
    img = pg.get_by_label('Image de chaque graphique (PNG)'); don = pg.get_by_label('Données de chaque bloc (CSV)')
    verifier('téléchargements : image et données cochés par défaut', img.is_checked() and don.is_checked())
    pg.locator('label', has_text='Données de chaque bloc (CSV)').click(); pg.wait_for_timeout(200)
    # Bloc tableau croisé avec exploration
    pg.locator('[data-action="ajouter-bloc"][data-type="tableau"]').click(); pg.wait_for_timeout(300)
    verifier('section « Exploration par le lecteur » proposée', pg.get_by_text('Exploration par le lecteur').count() >= 1)
    verifier('colonnes proposées masquées tant que la case est décochée', pg.get_by_text('Colonnes proposées pour les lignes').count() == 0)
    verifier('réglages secondaires repliés', pg.locator('.ed-volet').count() >= 2 and pg.locator('.ed-volet[open]').count() == 0)
    pg.locator('.ed-volet summary', has_text='Exploration par le lecteur').click()
    pg.locator('label', has_text='Laisser le lecteur choisir').click(); pg.wait_for_timeout(300)
    verifier('volet resté ouvert après un réglage', pg.locator('.ed-volet[open]').count() == 1)
    verifier('colonnes proposées affichées une fois la case cochée', pg.get_by_text('Colonnes proposées pour les lignes').count() == 1 and pg.get_by_text('Colonnes proposées pour les colonnes').count() == 1)
    # Seules les colonnes de regroupement (pas les nombres) sont proposées
    zone = pg.locator('fieldset', has_text='Colonnes proposées pour les lignes')
    libs = zone.locator('label').all_inner_texts()
    verifier('colonnes texte, choix et oui/non proposées, pas les nombres', sorted(libs) == ['Close', 'Type', 'Zone'])
    zone.locator('label', has_text='Zone').click(); pg.wait_for_timeout(200)
    pg.locator('fieldset', has_text='Colonnes proposées pour les colonnes').locator('label', has_text='Close').click(); pg.wait_for_timeout(200)
    pg.get_by_role('button', name='Ajouter une valeur possible').click(); pg.wait_for_timeout(300)
    verifier('une valeur possible ajoutée, avec son libellé', pg.get_by_label('Libellé montré au lecteur').count() == 1)
    pg.get_by_label('Libellé montré au lecteur').fill('Mon libellé'); pg.wait_for_timeout(200)
    pg.get_by_role('button', name='Enregistrer', exact=False).first.click(); pg.wait_for_timeout(600)
    acts = pg.evaluate('window.__a')
    mod = [a for lot in acts for a in lot if a[0] == 'ModifyColumn']
    verifier('réglages enregistrés (description de la colonne de réglages)', bool(mod))
    c = json.loads(mod[-1][3]['description']) if mod else {}
    t = (c.get('tableaux') or [{}])[0]
    verifier('exports : seul « données » est retiré', t.get('exports') == {'donnees': False})
    bloc = [x for x in t.get('blocs', []) if x.get('type') == 'tableau' and x.get('exploration')]
    e = (bloc[0].get('exploration') if bloc else None) or {}
    verifier('exploration : actif, colonnes proposées, valeur et libellé', e.get('actif') is True and e.get('lignes') == ['Zone'] and e.get('colonnes') == ['Close'] and (e.get('mesures') or [{}])[0].get('libelle') == 'Mon libellé')
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'\n{ok} réussis, {ko} échecs')
raise SystemExit(1 if ko else 0)
