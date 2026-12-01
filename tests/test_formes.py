"""Formes de graphiques : unité par mesure (barres et courbe), anneau en tuile étroite, libellés courts.
Lancer un serveur à la racine (python3 -m http.server PORT), puis : PORT=… python3 tests/test_formes.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
t = d['config']['tableaux'][0]; t['filtres'] = []
base = {'type': 'graphique', 'table': 'Demandes'}
t['blocs'] = [
    dict(base, titre='Combiné', forme='combine', largeur=6, etiquettes=True, axe={'colonne': 'Type'},
         mesures=[{'fonction': 'nombre', 'format': {'unite': '%'}}, {'fonction': 'moyenne', 'colonne': 'Duree_jours', 'forme': 'lignes', 'axeDroit': True, 'format': {'unite': 'jours', 'decimales': 1}}]),
    dict(base, titre='Anneau', forme='anneau', largeur=4, axe={'colonne': 'Satisfaction'}, mesures=[{'fonction': 'nombre'}]),
    dict(base, titre='Treemap', forme='treemap', largeur=4, axe={'colonne': 'Type'}, mesures=[{'fonction': 'nombre'}], libelles='Formation=Form.'),
]
d['config']['tableaux'] = [t]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3500)
    opt = lambda i: pg.evaluate("i => { var z = document.querySelectorAll('.tb-graphique')[i]; return JSON.stringify(echarts.getInstanceByDom(z).getOption(), (k, v) => typeof v === 'function' ? undefined : v); }", i)
    # combiné
    o = json.loads(opt(0))
    verifier('combiné : deux axes de valeurs', len(o['yAxis']) == 2)
    f = pg.evaluate("() => { var o = echarts.getInstanceByDom(document.querySelectorAll('.tb-graphique')[0]).getOption(); return [o.yAxis[0].axisLabel.formatter(50), o.yAxis[1].axisLabel.formatter(50), (o.series[0].label[0] || o.series[0].label).formatter({value: 12}), (o.series[1].label[0] || o.series[1].label).formatter({value: 12.34})]; }")
    verifier('combiné : axe gauche en %, axe droit en jours', '%' in f[0] and 'jours' in f[1])
    verifier('combiné : valeurs des barres en %, de la courbe en jours avec 1 décimale', '%' in f[2] and 'jours' in f[3] and '12,3' in f[3])
    verifier('combiné : marge en haut des axes', o['yAxis'][0].get('boundaryGap') is not None)
    # anneau en 1/3 : pas d'étiquettes autour, légende avec valeurs
    o = json.loads(opt(1))
    verifier('anneau étroit : étiquettes externes retirées', (o['series'][0]['label'][0] if isinstance(o['series'][0]['label'], list) else o['series'][0]['label'])['show'] is False)
    lg = pg.evaluate("() => { var o = echarts.getInstanceByDom(document.querySelectorAll('.tb-graphique')[1]).getOption(); return o.legend[0].formatter('4'); }")
    verifier('anneau étroit : la légende donne la valeur', ': ' in lg)
    # libellés courts
    o = json.loads(opt(2))
    verifier('treemap : libellé court appliqué', any(x['name'] == 'Form.' for x in o['series'][0]['data']))
    verifier('aucune erreur JavaScript', not erreurs)
    b.close()
print(f'{ok} réussis, {ko} échoués')
raise SystemExit(1 if ko else 0)
