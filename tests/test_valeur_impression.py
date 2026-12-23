"""Bloc « valeur unique » (date, texte, nombre, choix) et impression (filtres écrits, tableau à la ligne).
Lancer un serveur à la racine, puis : PORT=… python3 tests/test_valeur_impression.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + (' — ' + str(detail) if detail and not cond else '')); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
L = d['tables']['Demandes']['lignes']
t = d['config']['tableaux'][0]
t['filtres'] = [{'id': 'f2', 'colonne': 'Territoire', 'libelle': 'Territoire'}]
t['blocs'] = [
  {'type': 'valeur', 'titre': 'Dernière demande', 'table': 'Demandes', 'colonne': 'Date_demande', 'choix': 'max', 'libelleValeur': 'mise à jour'},
  {'type': 'valeur', 'titre': 'Statut', 'table': 'Demandes', 'colonne': 'Statut', 'choix': 'derniere', 'triColonne': 'Date_demande'},
  {'type': 'valeur', 'titre': 'Budget max', 'table': 'Demandes', 'colonne': 'Budget', 'choix': 'max'},
  {'type': 'valeur', 'titre': 'Vide', 'table': 'Demandes', 'colonne': 'Satisfaction', 'choix': 'max', 'filtres': [{'colonne': 'Type', 'operateur': 'egal', 'valeur': 'inexistant'}]},
]
d['config']['tableaux'] = [t]
datas = [r for r in L if isinstance(r['Date_demande'], (int, float))]
mx = max(r['Date_demande'] for r in datas)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{os.environ.get("PORT", 8790)}/index.html?demo'); pg.wait_for_timeout(3000)
    v = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-kpi__valeur')).map(e => e.textContent.replace(/[\\u00a0\\u202f]/g, ' ').trim())")
    import datetime
    dt = datetime.datetime.fromtimestamp(mx, datetime.timezone.utc)
    mois = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'][dt.month-1]
    verifier('date la plus récente en toutes lettres', v[0] == f'{dt.day} {mois} {dt.year}', v[0])
    verifier('statut de la dernière demande (texte)', v[1] in ['Nouvelle', 'En cours', 'En attente', 'Clôturée', 'Abandonnée'], v[1])
    mb = max(r['Budget'] for r in L if r['Budget'] is not None)
    verifier('nombre : budget maximal formaté', v[2].replace(' ', '').startswith(str(int(mb))), v[2])
    verifier('aucune ligne : tiret', v[3] == '—', v[3])
    verifier('texte sous la valeur', 'mise à jour' in pg.inner_text('.tb'))
    verifier('menu Exporter sur une valeur', pg.locator('.tb-bloc--valeur .tb-export__bouton').count() == pg.locator('.tb-bloc--valeur').count() > 0)
    # les filtres globaux s'appliquent aussi à la valeur unique
    pg.evaluate("() => document.querySelectorAll('.tb-filtres details').forEach(d => d.open = true)")
    pg.evaluate("() => Array.from(document.querySelectorAll('.tb-filtres input')).find(x => x.value === 'Nord').click()"); pg.wait_for_timeout(400)
    v2 = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-kpi__valeur')).map(e => e.textContent.replace(/[\\u00a0\\u202f]/g, ' ').trim())")
    verifier('filtres globaux appliqués à la valeur unique', v2 != v)
    # impression : résumé des filtres, bouton
    verifier('bouton Exporter présent', pg.locator('.tb-impression-outils [data-lab-export-ouvrir]').count() == 1)
    verifier('résumé des filtres écrit (masqué à l\'écran)', 'Territoire : Nord' in pg.inner_text('.tb-impression-filtres') or 'Territoire : Nord' in pg.evaluate("() => document.querySelector('.tb-impression-filtres').textContent") and not pg.locator('.tb-impression-filtres').is_visible())
    pg.emulate_media(media='print')
    verifier('imprimé : filtres écrits visibles, bouton et barre masqués', pg.locator('.tb-impression-filtres').is_visible() and not pg.locator('.tb-impression-outils').is_visible() and not pg.locator('.tb-filtres').is_visible())
    pg.emulate_media(media='screen')
    with pg.context.expect_page() as np:
        pg.click('.tb-impression-outils [data-lab-export-ouvrir]'); pg.click('[data-lab-export-action=imprimer]')
    w = np.value; w.wait_for_load_state(); w.wait_for_timeout(500)
    verifier('version imprimable ouverte avec les blocs et les filtres', w.locator('.tb-kpi__valeur').count() == 4 and 'Territoire : Nord' in w.evaluate("() => document.querySelector('.tb-impression-filtres').textContent"))
    verifier('aucune erreur JavaScript', not erreurs)
    if erreurs: print(erreurs)
    b.close()
print(f'{ok} OK, {ko} échec(s)')
