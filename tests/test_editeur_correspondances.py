"""Éditeur : un filtre commun propose, pour chaque autre table du tableau de bord, la colonne correspondante et l'enregistre
(API Grist simulée, ../questionnaires/tests/grist-mock.js). PORT=… MOCK=chemin/grist-mock.js python3 tests/test_editeur_correspondances.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mockjs = open(os.environ.get('MOCK') or os.path.join(racine, '..', 'questionnaires', 'tests', 'grist-mock.js')).read()
cfg = {'version': 1, 'page': {}, 'tableaux': [{'id': 't1', 'titre': 'T', 'filtres': [{'id': 'f1', 'colonne': 'Groupe'}],
       'blocs': [{'id': 'b1', 'type': 'indicateur', 'table': 'D', 'mesures': [{'fonction': 'nombre'}]},
                 {'id': 'b2', 'type': 'indicateur', 'table': 'R', 'mesures': [{'fonction': 'nombre'}]}]}]}
mock = {'tables': {'D': {'colonnes': {'Groupe': {'type': 'Choice', 'widgetOptions': json.dumps({'choices': ['A', 'B']})}, 'Config_graphique': {'type': 'Text', 'description': json.dumps(cfg)}},
                         'lignes': [{'Groupe': 'A'}, {'Groupe': 'B'}]},
                   'R': {'colonnes': {'Groupe_fiche': {'type': 'Text'}, 'Note': {'type': 'Int'}}, 'lignes': [{'Groupe_fiche': 'A', 'Note': 2}]}},
        'table': 'D', 'utilisateur': {'email': 'a@exemple.fr', 'nom': 'A'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1400, 'height': 1200}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('https://docs.getgrist.com/grist-plugin-api.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=mockjs))
    pg.add_init_script('window.MOCK = ' + json.dumps(mock) + ';')
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/editeur.html'); pg.wait_for_timeout(2500)
    pg.locator('.cl-sous input[value="filtres"]').check(force=True); pg.wait_for_timeout(1200)
    verifier('colonne correspondante proposée pour la table R', pg.get_by_text('Colonne correspondante dans les autres tables').count() == 1)
    sel = pg.locator('select:has(option[value="Groupe_fiche"]):has(option:text("Ce filtre ne s\'applique pas"))')
    verifier('la liste de R propose Groupe_fiche', sel.count() == 1)
    sel.select_option('Groupe_fiche'); pg.wait_for_timeout(300)
    pg.locator('.cl-sous input[value="blocs"]').check(force=True); pg.wait_for_timeout(500)
    pg.locator('.cl-sous input[value="filtres"]').check(force=True); pg.wait_for_timeout(800)
    verifier('réglage gardé dans le filtre (vue rouverte)', sel.input_value() == 'Groupe_fiche')
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'\n{ok} réussis, {ko} échecs')
raise SystemExit(1 if ko else 0)
