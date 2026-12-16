"""Filtres : multi-sélection, libellé complet, période en clair ; indicateur comparé sur « tout » sans coupure du total.
Lancer un serveur à la racine, puis : PORT=… python3 tests/test_filtres_multiples.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + ('' if cond else ' — ' + str(detail))); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
L = d['tables']['Demandes']['lignes']
t = d['config']['tableaux'][0]
t['filtres'] = [{'id': 'f1', 'colonne': 'Date_demande', 'libelle': 'Période'}, {'id': 'f2', 'colonne': 'Territoire', 'libelle': 'Territoire', 'libelleTous': 'Tous les territoires'}]
t['blocs'] = [{'type': 'indicateur', 'titre': 'Total', 'table': 'Demandes', 'largeur': 3, 'mesures': [{'fonction': 'nombre'}],
               'comparaison': {'colonne': 'Date_demande', 'periode': 'annee'}}]
d['config']['tableaux'] = [t]
terr = sorted({r['Territoire'] for r in L if r['Territoire']})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3000)
    kpi = lambda: pg.evaluate("() => document.querySelector('.tb-kpi__valeur').textContent.trim()")
    verifier('période « tout » : total = toutes les lignes', kpi() == str(len(L)))
    verifier('période « tout » : la comparaison ne coupe pas le total', 'vs' in pg.inner_text('.tb') )
    bornes = pg.inner_text('.tb-filtre__bornes')
    verifier('période en clair (début et fin)', bornes.startswith('Toutes les dates : du ') and ' au ' in bornes)
    def cocher(v):
        pg.evaluate("() => document.querySelectorAll('.tb-filtres details').forEach(d => d.open = true)")
        pg.evaluate("(v) => Array.from(document.querySelectorAll('.tb-filtres input')).find(x => x.value === v).click()", v); pg.wait_for_timeout(400)
    cocher(terr[0]); cocher(terr[1])
    n = sum(1 for r in L if r['Territoire'] in terr[:2])
    verifier('multi-sélection : deux territoires cumulés', kpi() == str(n))
    verifier('résumé complet affiché', sorted(pg.inner_text('.tb-multi__resume').split(', ')) == terr[:2])
    cocher('')
    verifier('« Tous » remet le total', kpi() == str(len(L)))
    pg.select_option('.tb-filtre select', 'annee'); pg.wait_for_timeout(400)
    verifier('période année : bornes en clair « Du … au … »', pg.inner_text('.tb-filtre__bornes').startswith('Du '))
    hauts = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-filtre')).map(g => Math.round(g.querySelector('select, summary').getBoundingClientRect().top))")
    verifier('filtres alignés : même haut de champ', len(hauts) >= 2 and max(hauts) - min(hauts) <= 1, hauts)
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'{ok} OK, {ko} échec(s)')
