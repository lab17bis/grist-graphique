"""Impression (format au choix du lecteur, A4 imposé en option), titres de colonnes à la ligne, alignement des nombres, barre de défilement visible.
Lancer un serveur à la racine, puis : PORT=… python3 tests/test_impression_a4.py"""
import os, json, subprocess, tempfile
from playwright.sync_api import sync_playwright
ok = ko = 0
def verifier(nom, cond, detail=''):
    global ok, ko
    print(('OK   ' if cond else 'ÉCHEC ') + nom + (' — ' + str(detail) if detail and not cond else '')); ok += bool(cond); ko += (not cond)
racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = json.load(open(os.path.join(racine, 'exemples', 'demo.json')))
def config(alignement='', fmt=None):
    d = json.loads(json.dumps(base))
    t = d['config']['tableaux'][0]; t['filtres'] = [{'id': 'f2', 'colonne': 'Territoire', 'libelle': 'Territoire'}]
    if fmt: t['formatImpression'] = fmt
    bl = {'type': 'tableau', 'mode': 'mesures', 'table': 'Demandes', 'titre': 'Par type', 'largeur': 12, 'axe': {'colonne': 'Type'},
          'mesures': [{'fonction': 'nombre', 'libelle': 'Nombre de demandes déposées'},
                      {'fonction': 'moyenne', 'colonne': 'Duree_jours', 'libelle': 'Délai moyen de traitement en jours', 'ecart': True, 'format': {'unite': 'j', 'decimales': 1}},
                      {'fonction': 'nombre', 'libelle': 'Clôturées avant échéance'}]}
    if alignement: bl['alignement'] = alignement
    t['blocs'] = t['blocs'] + [bl]
    d['config']['tableaux'] = [t]
    return d
port = os.environ.get('PORT', 8790)
def ouvrir(p, d, largeur=700):
    ctx = p.new_context(viewport={'width': largeur, 'height': 900}); ctx.add_init_script('window.print = () => {}')
    pg = ctx.new_page(); pg.erreurs = []
    pg.on('pageerror', lambda e: pg.erreurs.append(str(e)))
    pg.route('**/exemples/demo.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(d)))
    pg.goto(f'http://localhost:{port}/index.html?demo'); pg.wait_for_timeout(2500)
    return pg
SONDE = """() => { const t = Array.from(document.querySelectorAll('.tb-table--mesures')).pop();
  const td = t.querySelector('tbody td.tb-num'), th = t.querySelector('thead th.tb-num'), c = t.querySelector('.fr-table__container');
  return { td: getComputedStyle(td).textAlign, th: getComputedStyle(th).textAlign, thws: getComputedStyle(th).whiteSpace, thh: th.getBoundingClientRect().height,
           barre: c.offsetHeight - c.clientHeight, sw: c.scrollWidth, cw: c.clientWidth } }"""
CHROME = os.environ.get('CHROME') or None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    b_new_page = b.new_page
    pg = ouvrir(b, config())
    s = pg.evaluate(SONDE)
    verifier('alignement par défaut inchangé (gauche)', s['td'] == 'left' and s['th'] == 'left', s)
    verifier('titres de colonnes à la ligne', s['thws'] == 'normal' and s['thh'] > 40, s)
    verifier('barre de défilement épaisse et visible', s['barre'] >= 10 or s['sw'] <= s['cw'], s)
    pg.close()
    for al, att in (('droite', 'right'), ('centre', 'center')):
        pg = ouvrir(b, config(al)); s = pg.evaluate(SONDE)
        verifier(f'alignement {al}', s['td'] == att and s['th'] == att, s); pg.close()
    # impression : A4 portrait, A4 paysage, puis format de la fenêtre d'impression (par défaut)
    for fmt, attendu in (('a4', 'A4 portrait'), ('a4-paysage', 'A4 landscape'), (None, None)):
        pg = ouvrir(b, config('', fmt), 1300)
        with pg.context.expect_page() as np:
            pg.click('.tb-impression-outils [data-lab-export-ouvrir]'); pg.click('[data-lab-export-action=imprimer]')
        w = np.value; w.wait_for_load_state(); w.wait_for_timeout(1500)
        css = w.evaluate("() => Array.from(document.querySelectorAll('style')).map(s => s.textContent).join('\\n')")
        if attendu: verifier(f'page imposée : {attendu}', f'size:{attendu}' in css.replace(' ', '').replace('A4', 'A4 ').replace('A4 ', 'A4') or f'size:{attendu}' in css, css[-300:])
        else: verifier('par défaut, format de la fenêtre d\'impression : aucune consigne de page', '@page' not in css.split('<')[0] and 'size:A4' not in css)
        if fmt == 'a4':
            w.emulate_media(media='print')
            fs = w.evaluate("() => { const e = document.querySelector('.tb-impression-filtres'); return parseFloat(getComputedStyle(e).fontSize) * (parseFloat(getComputedStyle(document.querySelector('.tb-contenu-impression')).zoom) || 1) }")
            verifier('filtres écrits : au moins 12 px à l\'impression', fs >= 12, fs)
            # Aucun bloc coupé : on imprime la page elle-même en A4 (mêmes règles CSS que la copie imprimable) et on vérifie qu'aucun titre ne finit une page.
            titres = pg.evaluate("() => Array.from(document.querySelectorAll('.tb-bloc__titre')).map(e => e.textContent.trim())")
            pg2 = ouvrir(b, config(), 720)
            pg2.context.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
            pg2.emulate_media(media='print'); pg2.wait_for_timeout(800)
            pdf = os.path.join(tempfile.mkdtemp(), 'a.pdf')
            pg2.pdf(path=pdf, format='A4', margin={'top': '12mm', 'bottom': '12mm', 'left': '12mm', 'right': '12mm'}, print_background=True)
            info = subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout
            verifier('PDF en A4 (595 × 842 pt)', '595' in info and '842' in info, info)
            n = int([l for l in info.splitlines() if l.startswith('Pages')][0].split()[1])
            orphelins = []
            for i in range(1, n + 1):
                txt = subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), '-layout', pdf, '-'], capture_output=True, text=True).stdout
                lignes = [l.strip() for l in txt.splitlines() if l.strip()]
                if lignes and lignes[-1] in titres: orphelins.append((i, lignes[-1]))
            verifier(f'aucun titre de bloc seul en bas de page ({n} pages)', not orphelins, orphelins)
            pg2.close()
        w.close(); pg.close()
    b.close()
print(f'{ok} OK, {ko} échec(s)')
