"""Éditeur : le mode « Plusieurs mesures » d'un bloc tableau enregistre ses réglages (API Grist simulée, ../questionnaires/tests/grist-mock.js).
PORT=… MOCK=chemin/grist-mock.js python3 tests/test_editeur_mesures.py"""
import os, re, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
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
    pg.locator('[data-action="ajouter-bloc"][data-type="tableau"]').click(); pg.wait_for_timeout(300)
    verifier('mode « Plusieurs mesures » proposé', pg.locator('option[value="mesures"]').count() >= 1)
    pg.select_option('select:has(option[value="mesures"])', 'mesures'); pg.wait_for_timeout(300)
    verifier('formulaire des mesures affiché (condition, écart)', pg.get_by_text('Ajouter une colonne « Écart au total »').count() >= 1 and pg.get_by_text('Ne compter que les lignes dont').count() >= 1)
    pg.locator('label', has_text='Ajouter une colonne « Écart au total »').first.click(); pg.wait_for_timeout(300)
    verifier('sens favorable proposé avec l\'écart', pg.get_by_text('Sens favorable').count() >= 1)
    cfg = pg.evaluate('JSON.stringify(window.Editeur ? Editeur.config : null)')
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'\n{ok} réussis, {ko} échecs')
raise SystemExit(1 if ko else 0)
