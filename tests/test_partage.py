"""Partage de l'état des filtres : lien (page hors Grist) ou code, restitution, validation.
Lancer un serveur à la racine, puis : PORT=… python3 tests/test_partage.py"""
import os, json
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + (' — ' + str(detail) if detail and not cond else '')); ok += bool(cond); ko += (not cond)
PORT = os.environ.get('PORT', 8790)
URL = f'http://localhost:{PORT}/index.html?demo'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1300, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'])
    erreurs = []
    pg = ctx.new_page(); pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(2500)
    verifier('bouton « Partager les filtres » présent', pg.locator('button:has-text("Partager les filtres")').count() == 1)
    verifier('panneau fermé au départ', pg.locator('.tb-partage').is_hidden())
    pg.click('button:has-text("Partager les filtres")'); pg.wait_for_timeout(200)
    verifier('panneau ouvert, aria-expanded', pg.locator('.tb-partage').is_visible() and pg.get_attribute('button:has-text("Partager les filtres")', 'aria-expanded') == 'true')
    verifier('sans filtre : champ vide et Copier désactivé', pg.input_value('.tb-partage input[readonly]') == '' and pg.is_disabled('.tb-partage [data-act=copier]'))
    # choisir une période et un territoire
    pg.select_option('.tb-filtre select', '30-jours'); pg.wait_for_timeout(300)
    pg.click('.tb-filtre--liste summary >> nth=0'); pg.wait_for_timeout(200)
    pg.locator('.tb-filtre--liste .tb-multi__option label >> nth=1').click(); pg.wait_for_timeout(400)
    terr = pg.locator('.tb-filtre--liste input[type=checkbox]:checked').first.get_attribute('value')
    lien = pg.input_value('.tb-partage input[readonly]')
    verifier('le champ se met à jour : lien avec ?filtres=', '?demo' in lien and 'filtres=' in lien, lien)
    pg.click('.tb-partage [data-act=copier]'); pg.wait_for_timeout(300)
    verifier('copie annoncée', 'Copié' in pg.inner_text('.tb-partage__message') or 'Ctrl' in pg.inner_text('.tb-partage__message'), pg.inner_text('.tb-partage__message'))
    # le lien rouvre les mêmes filtres
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: erreurs.append(str(e)))
    pg2.goto(lien); pg2.wait_for_timeout(2500)
    verifier('lien : période restituée', pg2.input_value('.tb-filtre select') == '30-jours')
    verifier('lien : territoire restitué', terr in pg2.inner_text('.tb-filtre--liste summary'), pg2.inner_text('.tb-filtre--liste summary'))
    verifier('lien : aucun avis d\'erreur', pg2.locator('.tb-avis-filtres').count() == 0)
    # même chiffres affichés qu'avec les filtres posés à la main
    verifier('même contenu de blocs', pg.inner_text('.tb-grille') == pg2.inner_text('.tb-grille'))
    # code collé dans un autre tableau (sans lien)
    code = lien.split('filtres=')[1]
    pg3 = ctx.new_page(); pg3.on('pageerror', lambda e: erreurs.append(str(e)))
    pg3.goto(URL); pg3.wait_for_timeout(2500)
    pg3.click('button:has-text("Partager les filtres")')
    pg3.fill('.tb-partage input:not([readonly])', code); pg3.click('.tb-partage [data-act=appliquer]'); pg3.wait_for_timeout(500)
    verifier('code collé : période appliquée', pg3.input_value('.tb-filtre select') == '30-jours')
    verifier('code collé : message de succès', 'Filtres appliqués' in pg3.inner_text('.tb-partage__message'))
    verifier('code collé : même contenu', pg3.inner_text('.tb-grille') == pg.inner_text('.tb-grille'))
    pg3.fill('.tb-partage input:not([readonly])', lien); pg3.click('.tb-partage [data-act=appliquer]'); pg3.wait_for_timeout(300)
    verifier('un lien complet collé fonctionne aussi', 'Filtres appliqués' in pg3.inner_text('.tb-partage__message'))
    # invalides
    pg3.fill('.tb-partage input:not([readonly])', 'n importe quoi'); pg3.click('.tb-partage [data-act=appliquer]'); pg3.wait_for_timeout(300)
    verifier('texte invalide refusé, filtres conservés', 'pas un code' in pg3.inner_text('.tb-partage__message') and pg3.input_value('.tb-filtre select') == '30-jours')
    pg3.fill('.tb-partage input:not([readonly])', ''); pg3.click('.tb-partage [data-act=appliquer]'); pg3.wait_for_timeout(200)
    verifier('champ vide : demande de coller', 'Collez' in pg3.inner_text('.tb-partage__message'))
    # valeur inconnue et filtre inconnu : ignorés, comptés
    import base64
    def code_de(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    pg4 = ctx.new_page(); pg4.on('pageerror', lambda e: erreurs.append(str(e)))
    pg4.goto(URL + '&filtres=' + code_de({'v': 1, 's': {'f1': {'p': '7-jours'}, 'f2': {'v': ['Lieu qui n existe pas']}, 'zzz': {'v': ['x']}}, 'c': []})); pg4.wait_for_timeout(2500)
    verifier('partiel : valide appliqué', pg4.input_value('.tb-filtre select') == '7-jours')
    verifier('partiel : avis « ne s\'applique pas entièrement » (2 ignorés)', pg4.locator('.tb-avis-filtres').count() == 1 and '2 filtres' in pg4.inner_text('.tb-avis-filtres'), pg4.inner_text('.tb-avis-filtres') if pg4.locator('.tb-avis-filtres').count() else '')
    pg5 = ctx.new_page(); pg5.on('pageerror', lambda e: erreurs.append(str(e)))
    pg5.goto(URL + '&filtres=%3Cscript%3Ealert(1)%3C%2Fscript%3E'); pg5.wait_for_timeout(2500)
    verifier('lien illisible : tableau de bord affiché sans filtres + avis', pg5.locator('.tb-grille').count() == 1 and 'illisibles' in pg5.inner_text('.tb-avis-filtres'))
    # injection : libellé de filtre croisé HTML ne s'exécute pas
    pg6 = ctx.new_page(); pg6.on('pageerror', lambda e: erreurs.append(str(e)))
    pg6.goto(URL + '&filtres=' + code_de({'v': 1, 's': {}, 'c': [{'colonne': 'Type', 'cle': 'a', 'libelle': '<img src=x onerror=window.PIRATE=1>', 'nomColonne': 'T', 'axe': {'colonne': 'Type'}}]})); pg6.wait_for_timeout(2500)
    verifier('libellé HTML échappé (pas d\'exécution)', pg6.evaluate('() => window.PIRATE') is None and pg6.locator('.tb-actifs img').count() == 0)
    verifier('filtre croisé restitué en étiquette', pg6.locator('.tb-actifs .fr-tag').count() == 1)
    # réglable
    d = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'exemples', 'demo.json')))
    d['config']['tableaux'][0]['partage'] = False
    pg7 = ctx.new_page()
    pg7.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg7.goto(URL); pg7.wait_for_timeout(2500)
    verifier('désactivable', pg7.locator('button:has-text("Partager les filtres")').count() == 0 and pg7.locator('button:has-text("Imprimer")').count() == 1)
    # impression : panneau masqué
    pg.emulate_media(media='print')
    verifier('impression : outils et panneau masqués', not pg.locator('.tb-partage').is_visible() and not pg.locator('button:has-text("Partager")').is_visible())
    verifier('aucune erreur JS', not erreurs, erreurs)
    b.close()
print(f'\n{ok} OK, {ko} ÉCHEC'); raise SystemExit(1 if ko else 0)
