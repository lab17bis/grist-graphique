"""Alertes « Ce qui dérive » : indicateurs critiques ou à surveiller en haut de page.
Lancer un serveur à la racine, puis : PORT=… python3 tests/test_derive.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + (' — ' + str(detail) if detail and not cond else '')); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
def run(pg, d):
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3000)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    erreurs = []
    # 1. démo : des seuils existent, une alerte au moins doit apparaître
    d = json.loads(json.dumps(base)); t = d['config']['tableaux'][0]
    t['blocs'] = [
      {'type': 'indicateur', 'titre': 'Rouge', 'table': 'Demandes', 'mesures': [{'fonction': 'nombre'}], 'seuils': {'sens': 'hausse', 'alerte': 100000, 'critique': 50000}},
      {'type': 'indicateur', 'titre': 'Orange', 'table': 'Demandes', 'mesures': [{'fonction': 'nombre'}], 'seuils': {'sens': 'hausse', 'alerte': 100000, 'critique': 1}},
      {'type': 'indicateur', 'titre': 'Vert', 'table': 'Demandes', 'mesures': [{'fonction': 'nombre'}], 'seuils': {'sens': 'hausse', 'alerte': 1, 'critique': 0}},
      {'type': 'indicateur', 'titre': 'Sans seuil', 'table': 'Demandes', 'mesures': [{'fonction': 'nombre'}]},
    ]
    d['config']['tableaux'] = [t]
    pg = b.new_page(viewport={'width': 1300, 'height': 900}); pg.on('pageerror', lambda e: erreurs.append(str(e)))
    run(pg, d)
    al = pg.locator('.tb-derive .fr-alert')
    verifier('deux alertes (critique, à surveiller)', al.count() == 2, al.count())
    verifier('alerte critique : erreur DSFR', pg.locator('.tb-derive .fr-alert--error').count() == 1)
    verifier('alerte à surveiller : avertissement DSFR', pg.locator('.tb-derive .fr-alert--warning').count() == 1)
    verifier('le critique liste « Rouge »', 'Rouge' in pg.inner_text('.tb-derive .fr-alert--error') and 'Orange' not in pg.inner_text('.tb-derive .fr-alert--error'))
    verifier('le conforme et le sans-seuil ne sont pas listés', 'Vert' not in pg.inner_text('.tb-derive') and 'Sans seuil' not in pg.inner_text('.tb-derive'))
    pg.click('.tb-derive .fr-alert--error button'); pg.wait_for_timeout(600)
    verifier('clic : le bloc reçoit le focus', pg.evaluate("() => document.activeElement.getAttribute('aria-label')") == 'Rouge')
    # 2. réglable
    d2 = json.loads(json.dumps(d)); d2['config']['tableaux'][0]['alertes'] = False
    pg2 = b.new_page(viewport={'width': 1300, 'height': 900}); run(pg2, d2)
    verifier('désactivable', pg2.locator('.tb-derive .fr-alert').count() == 0)
    # 3. rien à signaler : rien d'affiché
    d3 = json.loads(json.dumps(d)); d3['config']['tableaux'][0]['blocs'] = d3['config']['tableaux'][0]['blocs'][2:]
    pg3 = b.new_page(viewport={'width': 1300, 'height': 900}); run(pg3, d3)
    verifier('tout va bien : aucune alerte', pg3.locator('.tb-derive .fr-alert').count() == 0)
    verifier('aucune erreur JavaScript', not erreurs, erreurs)
    b.close()
print(f'{ok} OK, {ko} échec(s)')
