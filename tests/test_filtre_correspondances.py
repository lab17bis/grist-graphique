"""Filtre commun appliqué à une table où la même information porte un autre nom de colonne (correspondances).
Lancer un serveur à la racine (python3 -m http.server PORT), puis : PORT=… python3 tests/test_filtre_correspondances.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
G = ['Codéveloppement 1', 'Codéveloppement 2', 'Plénière']
d['tables'] = {
    'Rencontres': {'colonnes': {'Groupe': {'type': 'Choice', 'libelle': 'Groupe', 'choix': G}},
                   'lignes': [{'id': i + 1, 'Groupe': G[i % 3]} for i in range(9)]},
    # Groupe_fiche : une référence, déjà remplacée par son libellé au chargement
    'Retours': {'colonnes': {'Groupe_fiche': {'type': 'Ref:Groupes', 'libelle': 'Groupe'}, 'Note': {'type': 'Int', 'libelle': 'Note'}},
                'lignes': [{'id': i + 1, 'Groupe_fiche': G[i % 2], 'Note': 3} for i in range(10)]},
    'Autre': {'colonnes': {'Nom': {'type': 'Text', 'libelle': 'Nom'}}, 'lignes': [{'id': i + 1, 'Nom': 'x'} for i in range(4)]}}
t = d['config']['tableaux'][0]
t['filtres'] = [{'id': 'f1', 'colonne': 'Groupe', 'libelle': 'Groupe', 'correspondances': {'Retours': 'Groupe_fiche'}}]
t['blocs'] = [{'type': 'indicateur', 'table': t_, 'titre': t_, 'largeur': 4, 'mesures': [{'fonction': 'nombre'}]} for t_ in ('Rencontres', 'Retours', 'Autre')]
d['config']['tableaux'] = [t]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3000)
    def choisir(v):
        pg.evaluate("() => document.querySelectorAll('.tb-filtres details').forEach(d => d.open = true)")
        pg.evaluate("() => { const t = document.querySelector('.tb-filtres input[value=\"\"]'); t.click(); }")
        pg.evaluate("(v) => { const i = Array.from(document.querySelectorAll('.tb-filtres input')).find(x => x.value === v); i.click(); }", v)
    val = lambda: pg.evaluate("() => Array.from(document.querySelectorAll('.tb-kpi__valeur')).map(e => e.textContent.trim())")
    verifier('sans filtre : 9, 10, 4', val() == ['9', '10', '4'])
    opts = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-filtres .tb-multi__option label')).map(o => o.textContent.trim())")
    verifier('valeurs du filtre prises dans les deux tables', all(g in opts for g in G))
    choisir('Codéveloppement 1'); pg.wait_for_timeout(500)
    verifier('filtre appliqué par nom (3) et par correspondance (5) ; table sans colonne inchangée (4)', val() == ['3', '5', '4'])
    choisir('Plénière'); pg.wait_for_timeout(500)
    verifier('valeur absente de la table correspondante : 0', val() == ['3', '0', '4'])
    # Sans correspondance : comportement d'avant
    t['filtres'][0].pop('correspondances')
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3000)
    choisir('Codéveloppement 1'); pg.wait_for_timeout(500)
    verifier('sans correspondance, la table Retours n\'est pas filtrée', val() == ['3', '10', '4'])
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'{ok} OK, {ko} échec(s)')
