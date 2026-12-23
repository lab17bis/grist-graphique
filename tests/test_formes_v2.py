"""Échelle de satisfaction, tranches, carte des départements, repères datés, tableaux de bord prêts.
PORT=… MOCK=chemin/grist-mock.js python3 tests/test_formes_v2.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + ('' if cond else ' — ' + str(detail))); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mockjs = open(os.environ.get('MOCK') or os.path.join(racine, '..', 'questionnaires', 'tests', 'grist-mock.js')).read()
U = f'http://localhost:{os.environ.get("PORT", 8790)}/'
def ch(*l): return {'type': 'Choice', 'widgetOptions': json.dumps({'choices': list(l)})}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1300, 'height': 1000}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.goto(U + 'index.html?demo&tableau=restitution'); pg.wait_for_selector('.tb-territoire svg path', timeout=8000); pg.wait_for_timeout(700)

    # Calculs
    r = pg.evaluate("""() => { const C = Calcul; return {
      deps: ['51', 'Marne', '51 - Marne', 'Marne (51)', '51100', '20200', 'haute marne', '8', 'Reims', '', null].map(C.departement),
      bornes: C.lireBornes('10; 0 5'), vide: C.lireBornes(''), prop: C.proposerBornes([1,2,3,4,5,8,9,12,14,20,33,45,90]),
      lib: [-1,0,1,2].map(i => C.libelleTranche([0,5,10], i)),
      ordre: FormesLab.ordrePropose(['Tout à fait d’accord','Neutre','Pas du tout d’accord','Plutôt d’accord','Plutôt pas d’accord','Ne se prononce pas']),
      ordre2: FormesLab.ordrePropose(['Satisfait','Très insatisfait','Très satisfait','Insatisfait']), nombres: FormesLab.ordrePropose(['3','1','10','2']),
      pasEchelle: FormesLab.estEchelle(['Rouge','Vert','Bleu']) } }""")
    verifier('département reconnu par nom, numéro ou code postal', r['deps'] == ['51', '51', '51', '51', '51', '2B', '52', '08', None, None, None], r['deps'])
    verifier('tranches lues, triées et nommées', r['bornes'] == [0, 5, 10] and r['vide'] == [] and r['lib'] == ['moins de 0', '0 à 4', '5 à 9', '10 et plus'], r)
    verifier('tranches proposées à seuils ronds', len(r['prop']) >= 4 and all(x % 5 == 0 for x in r['prop']), r['prop'])
    verifier('ordre des réponses proposé, hors échelle écarté', r['ordre'] == ['Pas du tout d’accord', 'Plutôt pas d’accord', 'Neutre', 'Plutôt d’accord', 'Tout à fait d’accord'] and r['ordre2'] == ['Très insatisfait', 'Insatisfait', 'Satisfait', 'Très satisfait'] and r['nombres'] == ['1', '2', '3', '10'], r)
    verifier('une liste de choix quelconque n\'est pas une échelle', r['pasEchelle'] is False)

    blocs = pg.locator('.tb-bloc')
    def donnees(i): return blocs.nth(i).evaluate("e => Array.from(e.querySelectorAll('.tb-donnees tr')).map(r => Array.from(r.children).map(c => c.textContent.trim().replace(/[\\u00a0\\u202f]/g, ' ')))")
    sat = donnees(0)
    verifier('satisfaction : cinq questions, total favorable et effectif', len(sat) == 6 and sat[0][-2:] == ['Total favorable', 'Réponses'] and sat[1][-2].endswith('%'), sat[:2])
    def pc(x): return float(x.replace('%', '').strip())
    verifier('satisfaction : parts cohérentes (somme 100, favorable = deux dernières)', all(abs(sum(pc(c) for c in l[1:6]) - 100) <= 2.5 and abs(pc(l[4]) + pc(l[5]) - pc(l[6])) <= 1.1 for l in sat[1:]), sat)
    carte = donnees(1); cote = blocs.nth(1).locator('.tb-territoire__table tbody tr')
    verifier('carte : tableau à côté, valeurs écrites, lignes non reconnues signalées', cote.count() >= 8 and 'département reconnu' in blocs.nth(1).inner_text() and 'IGN' in blocs.nth(1).inner_text())
    tr = donnees(2)
    verifier('tranches : total égal au nombre de valeurs, médiane dite', sum(int(l[1]) for l in tr[1:]) == 402 and 'médiane' in blocs.nth(2).inner_text(), tr)
    verifier('repères dits en toutes lettres', 'Congés d’été : du' in blocs.nth(3).inner_text())
    marne = int(cote.first.locator('td').nth(1).inner_text())
    cote.first.locator('button').click(); pg.wait_for_timeout(900)
    tr2 = donnees(2)
    verifier('un clic sur un département filtre les autres blocs', 'Marne' in pg.locator('.tb-actifs').inner_text() and 0 < sum(int(l[1]) for l in tr2[1:]) <= marne, tr2)
    pg.locator('.tb-actifs button').first.click(); pg.wait_for_timeout(700)
    verifier('aucune erreur JavaScript (page publique)', not erreurs, erreurs)
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(700)
    verifier('téléphone : pas de débordement', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    pg.close()

    # Éditeur : tableaux de bord prêts
    ech = ['Très satisfait', 'Satisfait', 'Insatisfait', 'Très insatisfait']
    tables = {
        'Suivi': {'colonnes': {'A': {'type': 'Text'}}, 'lignes': [{'A': 'x'}]},
        'Projets': {'colonnes': {'Titre': {'type': 'Text'}, 'Phase': ch('Idée', 'Construction', 'Clos'), 'Etat': ch('En cours', 'Terminé'), 'Archive': {'type': 'Bool'}}, 'lignes': [{'Titre': 'P1', 'Phase': 'Idée', 'Etat': 'En cours', 'Archive': False}, {'Titre': 'P2', 'Phase': 'Clos', 'Etat': 'Terminé', 'Archive': True}]},
        'Actions': {'colonnes': {'Intitule': {'type': 'Text'}, 'Etat': ch('À faire', 'Fait'), 'Fin': {'type': 'Date'}}, 'lignes': [{'Intitule': 'a', 'Etat': 'À faire', 'Fin': 1600000000}, {'Intitule': 'b', 'Etat': 'Fait', 'Fin': 1600000000}]},
        'Avis': {'colonnes': {'Q1': ch(*ech), 'Q2': ch(*ech), 'Couleur': ch('Rouge', 'Vert', 'Bleu')}, 'lignes': [{'Q1': ech[0], 'Q2': ech[2], 'Couleur': 'Rouge'}, {'Q1': ech[1], 'Q2': ech[0], 'Couleur': 'Vert'}]}}
    pg = b.new_page(viewport={'width': 1400, 'height': 1100}); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.route('https://docs.getgrist.com/grist-plugin-api.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=mockjs))
    pg.add_init_script('window.MOCK = ' + json.dumps({'tables': tables, 'table': 'Suivi', 'utilisateur': {'email': 'a@exemple.fr', 'nom': 'A'}}) + ';')
    pg.goto(U + 'editeur.html'); pg.wait_for_timeout(2500)
    noms = pg.locator('.ed-modele h3').all_inner_texts()
    verifier('modèles proposés seulement pour les tables présentes', noms == ['Suivi des projets', "Résultats d'enquête"], noms)
    pg.locator('[data-action="modele"]').first.click(); pg.wait_for_timeout(900)
    titres = pg.locator('.ed-bloc__titre').all_inner_texts()
    verifier('le modèle crée ses blocs, sans ceux dont la colonne manque', 'Actions en retard' in titres and 'Projets par phase' in titres and 'Projets par structure porteuse' not in titres, titres)
    verifier('sur un document neuf, il remplace la proposition de départ', pg.locator('#choix-tableau option').count() == 1)
    pg.locator('.ed-proposer summary').first.click(); pg.wait_for_timeout(200)
    pg.locator('[data-action="modele"]').nth(1).click(); pg.wait_for_timeout(900)
    verifier('ensuite il s\'ajoute, sans toucher au premier', pg.locator('#choix-tableau option').all_inner_texts() == ['Suivi des projets', "Résultats d'enquête"])
    pg.locator('.ed-choisir', has_text='Satisfaction').click(); pg.wait_for_timeout(1200)
    verifier('formulaire de l\'échelle : questions cochées, ordre proposé', pg.locator('[data-cv]:checked').count() == 2 and 'Très insatisfait, Insatisfait, Satisfait, Très satisfait' in pg.locator('.ed-bloc__form').inner_text(), pg.locator('[data-cv]:checked').count())
    verifier('aperçu dessiné', pg.locator('#apercu-bloc svg').count() >= 1)
    pg.locator('#enregistrer').click(); pg.wait_for_timeout(500)
    verifier('réglages enregistrés, aucune table créée', pg.evaluate("Object.keys(MOCK.tables).length") == 4 and 'enregistré' in pg.locator('#etat').inner_text().lower() and 'non' not in pg.locator('#etat').inner_text().lower(), pg.evaluate("Object.keys(MOCK.tables).join()") + pg.locator('#etat').inner_text() + pg.locator('#message').inner_text())
    verifier('aucune erreur JavaScript (éditeur)', not erreurs, erreurs)
    b.close()
print(f'\n{ok} réussis, {ko} échecs')
raise SystemExit(1 if ko else 0)
