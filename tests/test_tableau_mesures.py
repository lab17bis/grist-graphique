"""Tableau à plusieurs mesures : colonnes, condition par mesure, écart au total, total global, tri par clic.
Lancer un serveur à la racine (python3 -m http.server PORT), puis : PORT=… python3 tests/test_tableau_mesures.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
L = d['tables']['Demandes']['lignes']
t = d['config']['tableaux'][0]; t['filtres'] = []
t['blocs'] = [{'type': 'tableau', 'mode': 'mesures', 'table': 'Demandes', 'titre': 'Par type', 'largeur': 12, 'axe': {'colonne': 'Type'},
    'mesures': [{'fonction': 'nombre', 'libelle': 'Demandes'},
                {'fonction': 'moyenne', 'colonne': 'Duree_jours', 'libelle': 'Délai moyen', 'ecart': True, 'sens': 'baisse', 'format': {'unite': 'j', 'decimales': 1}},
                {'fonction': 'nombre', 'libelle': 'Clôturées', 'si': {'colonne': 'Cloturee', 'operateur': 'vrai'}}]}]
d['config']['tableaux'] = [t]
def moy(xs): return sum(xs) / len(xs)
types = sorted({r['Type'] for r in L})
glob = moy([r['Duree_jours'] for r in L if r['Duree_jours'] is not None])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3000)
    cellules = lambda: pg.evaluate("() => Array.from(document.querySelectorAll('.tb-table tbody tr')).map(tr => Array.from(tr.children).map(c => c.textContent.replace(/\\u00a0/g, ' ').trim()))")
    ent = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-table thead th')).map(c => c.textContent.replace(/\\(trier.*\\)/, '').trim())")
    verifier('colonnes : ligne, 3 mesures et un écart', len(ent) == 5 and ent[1].startswith('Demandes') and ent[3].startswith('Écart'))
    rows = cellules()
    verifier('une ligne par type', [r[0] for r in rows] == types or sorted(r[0] for r in rows) == types)
    r0 = [r for r in rows if r[0] == types[0]][0]
    lt = [r for r in L if r['Type'] == types[0]]
    verifier('nombre par ligne', r0[1] == str(len(lt)))
    verifier('condition par mesure (clôturées)', r0[4] == str(sum(1 for r in lt if r['Cloturee'])))
    m0 = moy([r['Duree_jours'] for r in lt if r['Duree_jours'] is not None])
    verifier('moyenne avec unité et 1 décimale', r0[2] == (f'{m0:.1f}'.replace('.', ',') + ' j'))
    e = m0 - glob
    attendu = ('+' if e > 0 else '−' if e < 0 else '') + f'{abs(e):.1f}'.replace('.', ',') + ' j'
    verifier('écart au total avec le signe écrit', r0[3] == attendu)
    cls = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-table tbody tr')).filter(tr => tr.children[0].textContent.trim() === arguments[0]).map(tr => tr.children[3].className)[0]".replace('arguments[0]', json.dumps(types[0])))
    verifier('couleur : baisse favorable, vert si écart négatif', ('tb-ecart--bon' in cls) == (e < 0) and ('tb-ecart--mauvais' in cls) == (e > 0))
    pied = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-table tfoot td')).map(c => c.textContent.replace(/\\u00a0/g, ' ').trim())")
    verifier('total : moyenne globale, pas somme des moyennes', pied[0] == str(len(L)) and pied[1] == (f'{glob:.1f}'.replace('.', ',') + ' j') and pied[2] == '' and pied[3] == str(sum(1 for r in L if r['Cloturee'])))
    # Tri par clic
    pg.locator('.tb-table [data-tri="m1"]').click(); pg.wait_for_timeout(200)
    v = [float(r[2].replace(' j', '').replace(',', '.')) for r in cellules() if r[2] not in ('–', '')]
    verifier('tri croissant au premier clic', v == sorted(v) and pg.evaluate("document.querySelector('.tb-table th[aria-sort=ascending]') !== null"))
    pg.locator('.tb-table [data-tri="m1"]').click(); pg.wait_for_timeout(200)
    v = [float(r[2].replace(' j', '').replace(',', '.')) for r in cellules() if r[2] not in ('–', '')]
    verifier('tri décroissant au second clic', v == sorted(v, reverse=True))
    verifier('le focus reste sur l\'en-tête', pg.evaluate("document.activeElement.getAttribute('data-tri')") == 'm1')
    pg.locator('.tb-table [data-tri="e1"]').click(); pg.wait_for_timeout(200)
    v = [r[3] for r in cellules()]
    verifier('tri sur la colonne écart', len(v) == len(types))
    pg.locator('.tb-table [data-tri="e1"]').click(); pg.locator('.tb-table [data-tri="e1"]').click(); pg.wait_for_timeout(200)
    verifier('troisième clic : ordre d\'origine', pg.evaluate("document.querySelector('.tb-table th[aria-sort=ascending], .tb-table th[aria-sort=descending]') === null"))
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'\n{ok} réussis, {ko} échecs')
raise SystemExit(1 if ko else 0)
