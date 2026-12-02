"""Colonnes de choix en pastilles colorées dans le tableau « Liste de lignes » (couleurs de Grist, contraste lisible, CSV en texte).
Lancer un serveur à la racine (python3 -m http.server PORT), puis : PORT=… python3 tests/test_pastilles.py"""
import os, json, re
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
col = d['tables']['Demandes']['colonnes']['Statut']
col['couleurs'] = {'Clôturée': '#FFE066', 'En cours': '#1F4E9C'}   # clair : texte noir ; foncé : texte blanc ; autres : gris neutre
t = d['config']['tableaux'][0]; t['filtres'] = []
def bloc(**kw):
    b = {'type': 'tableau', 'mode': 'liste', 'table': 'Demandes', 'titre': 'Liste', 'largeur': 12, 'colonnesListe': ['Type', 'Statut'], 'limite': 40}; b.update(kw); return b
URL = f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    def ouvrir(blocs):
        t['blocs'] = blocs; d['config']['tableaux'] = [t]
        pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
        pg.on('pageerror', lambda e: erreurs.append(str(e)))
        pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
        pg.goto(URL); pg.wait_for_timeout(2500); return pg, erreurs
    pg, err = ouvrir([bloc()])
    ps = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-table .tb-pastille')).map(e => [e.textContent, getComputedStyle(e).backgroundColor, getComputedStyle(e).color])")
    verifier('pastilles présentes uniquement sur la colonne de choix colorée', len(ps) == 40 and all(x[0] for x in ps))
    nv = [x for x in ps if x[0] == 'Clôturée']; ec = [x for x in ps if x[0] == 'En cours']
    verifier('fond de Grist repris, texte noir sur fond clair', all(x[1] == 'rgb(255, 224, 102)' and x[2] == 'rgb(22, 22, 22)' for x in nv) and len(nv) > 0)
    verifier('texte blanc sur fond foncé', all(x[1] == 'rgb(31, 78, 156)' and x[2] == 'rgb(255, 255, 255)' for x in ec) and len(ec) > 0)
    autres = [x for x in ps if x[0] not in ('Clôturée', 'En cours')]
    verifier('valeur sans couleur : pastille neutre', all(x[1] == 'rgb(238, 238, 238)' for x in autres))
    verifier('colonne Type (sans couleur) reste du texte', pg.locator('.tb-table td .tb-pastille').count() + pg.locator('.tb-table th .tb-pastille').count() == 40)
    verifier('aucune erreur JavaScript', not err); pg.close()
    pg, err = ouvrir([bloc(pastilles=False)])
    verifier('option décochée : texte simple', pg.locator('.tb-pastille').count() == 0 and not err); pg.close()
    b.close()
print(f'{ok} réussis, {ko} échecs'); raise SystemExit(1 if ko else 0)
