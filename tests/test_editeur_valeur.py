"""Éditeur : le mode « Plusieurs mesures » d'un bloc tableau enregistre ses réglages (API Grist simulée, ../questionnaires/tests/grist-mock.js).
PORT=… MOCK=chemin/grist-mock.js python3 tests/test_editeur_mesures.py"""
import os, re, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + ('' if cond else ' — ' + str(detail))); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mockjs = open(os.environ.get('MOCK') or os.path.join(racine, '..', 'questionnaires', 'tests', 'grist-mock.js')).read()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1400, 'height': 1200}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('https://docs.getgrist.com/grist-plugin-api.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=mockjs))
    mock = {'tables': {'D': {'colonnes': {'Type': {'type': 'Choice', 'widgetOptions': json.dumps({'choices': ['A', 'B']})}, 'Delai': {'type': 'Numeric'}, 'Close': {'type': 'Bool'}},
                             'lignes': [{'Type': 'A', 'Delai': 3, 'Close': True}, {'Type': 'B', 'Delai': 9, 'Close': False}]}}, 'table': 'D', 'utilisateur': {'email': 'a@exemple.fr', 'nom': 'A'}}
    pg.add_init_script('window.MOCK = ' + json.dumps(mock) + ';')
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/editeur.html'); pg.wait_for_timeout(2500)
    pg.locator('[data-action="ajouter-bloc"][data-type="valeur"]').click(); pg.wait_for_timeout(300)
    verifier('bloc « Valeur unique » proposé et formulaire affiché', pg.get_by_text('Colonne à afficher').count() >= 1 and pg.get_by_text('Quelle valeur').count() >= 1)
    pg.select_option('select:has(option[value="Delai"])', 'Delai'); pg.wait_for_timeout(300)
    pg.wait_for_timeout(300)
    verifier('case « Bouton Imprimer » dans les réglages du tableau de bord', pg.get_by_text('Imprimer le tableau de bord').count() >= 1)
    verifier('case « Partager les filtres » dans les réglages du tableau de bord', pg.get_by_text('Bouton « Partager les filtres »').count() >= 1)
    case = pg.locator('input[type=checkbox]:has(~ label:has-text("Bouton « Partager les filtres »"))')
    verifier('case « Partager les filtres » cochée par défaut', case.count() == 1 and case.is_checked())
    pg.get_by_text('Bouton « Partager les filtres »').first.click(); pg.wait_for_timeout(400)
    verifier('décochée : le réglage est pris', not case.is_checked())
    pg.get_by_text('Bouton « Partager les filtres »').first.click(); pg.wait_for_timeout(400)
    verifier('recochée : le réglage revient', case.is_checked())
    pg.locator('[data-action="ajouter-bloc"][data-type="indicateur"]').click(); pg.wait_for_timeout(300)
    ecarts = pg.evaluate("""() => Array.from(document.querySelectorAll('.ed-deux')).map(r => { const k = Array.from(r.children).map(c => { const i = c.querySelector('input,select,textarea'); return i ? Math.round(i.getBoundingClientRect().bottom) : null; }).filter(x => x !== null); return k.length > 1 ? Math.max(...k) - Math.min(...k) : 0; })""")
    verifier('champs d\'une même ligne alignés (écart de bas ≤ 1 px)', len(ecarts) > 0 and max(ecarts) <= 1, ecarts)
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'\n{ok} réussis, {ko} échecs')
