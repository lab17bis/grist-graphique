"""Valeur unique suit les filtres ; la page d'impression garde la répartition et un bouton fonctionnel."""
import json, os
from playwright.sync_api import sync_playwright
PORT = os.environ.get("PORT", "8791")
d = json.load(open("exemples/demo.json"))
d["config"]["tableaux"][0]["blocs"] = [
    {"id": "v1", "type": "valeur", "table": "Demandes", "colonne": "Territoire", "choix": "derniere", "triColonne": "Date_demande", "titre": "Dernier territoire", "largeur": 3},
    {"id": "g1", "type": "graphique", "forme": "barres", "table": "Demandes", "axe": {"colonne": "Type"}, "mesure": {"fonction": "compter"}, "titre": "Par type", "largeur": 9},
]
ok = True
def verif(c, m):
    global ok
    print(("OK    " if c else "ÉCHEC ") + m); ok = ok and c
import shutil
shutil.copy("exemples/demo.json", "exemples/demo.json.bak")
json.dump(d, open("exemples/demo.json", "w"))
try:
  with sync_playwright() as p:
      b = p.chromium.launch(args=["--no-sandbox"]); ctx = b.new_context(viewport={"width": 1300, "height": 900}); pg = ctx.new_page()
      pg.goto("http://localhost:%s/index.html?demo" % PORT); pg.wait_for_timeout(2500)
      val = lambda: pg.inner_text(".tb-grille > div >> nth=0")
      avant = val()
      pg.click(".tb-filtre--liste summary >> nth=0"); pg.wait_for_timeout(150)
      pg.locator(".tb-multi__option label").nth(1).click(); pg.wait_for_timeout(500)
      verif(val() != avant, "valeur change avec le filtre (%r -> %r)" % (avant.replace("\n", " "), val().replace("\n", " ")))
      pg.keyboard.press("Escape")
      with ctx.expect_page() as nv:
          pg.click(".tb-impression-outils [data-lab-export-ouvrir]"); pg.click("[data-lab-export-action=imprimer]")
      w = nv.value
      w.wait_for_function("()=>[...document.querySelectorAll('link')].filter(l=>/tableau\\.css/.test(l.href))[0].sheet", timeout=15000); w.wait_for_timeout(300)
      w.evaluate("window.print = function(){ window.__imprime = (window.__imprime||0)+1; }")
      verif(w.locator(".tb-barre-impression button").count() == 1, "bouton Imprimer dans la page")
      verif(w.evaluate("()=>[...document.querySelectorAll('.tb-impression-outils')].every(e=>getComputedStyle(e).display==='none')"), "ancien bouton masqué")
      w.click(".tb-barre-impression button"); w.click(".tb-barre-impression button")
      n = w.evaluate("window.__imprime"); verif(n >= 2, "bouton réimprime à chaque clic (%s appels)" % n)
      w.emulate_media(media="print"); w.set_viewport_size({"width": 700, "height": 900}); w.wait_for_timeout(300)
      l = w.evaluate("()=>[...document.querySelectorAll('.tb-grille > div')].map(c=>Math.round(c.getBoundingClientRect().width))")
      verif(len(l) == 2 and l[0] < l[1] and l[0] > 0 and abs(l[0] / (l[0] + l[1]) - 0.25) < 0.03, "répartition 1/4 - 3/4 conservée %s" % l)
      b.close()
finally:
  shutil.move("exemples/demo.json.bak", "exemples/demo.json")
raise SystemExit(0 if ok else 1)
