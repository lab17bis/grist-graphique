"""Menu Exporter : présent et identique sur tous les blocs ; image PNG réelle, CSV, copie des données."""
import os
from playwright.sync_api import sync_playwright
PORT = os.environ.get("PORT", "8791")
ok = True
def verif(c, m):
    global ok
    print(("OK    " if c else "ÉCHEC ") + m); ok = ok and c
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"]); ctx = b.new_context(viewport={"width": 1300, "height": 1000}, permissions=["clipboard-read", "clipboard-write"]); pg = ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:%s/index.html?demo" % PORT); pg.wait_for_timeout(3000)
    types = pg.evaluate("()=>[...document.querySelectorAll('.tb-bloc')].map(c=>[c.className.match(/tb-bloc--(\\w+)/)[1], c.querySelectorAll('.tb-export__bouton').length])")
    verif(all(n == 1 for _, n in types), "un menu par bloc %s" % types)
    for typ in sorted({t for t, _ in types if t != "texte"}):
        bloc = pg.locator(".tb-bloc--%s" % typ).first
        bloc.locator(".tb-export__bouton").click()
        with pg.expect_download() as dl:
            bloc.get_by_role("button", name="Télécharger l'image (PNG)").click()
        f = dl.value.path(); data = open(f, "rb").read()
        verif(data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) > 3000, "%s : PNG réel (%d octets)" % (typ, len(data)))
        if typ == "indicateur":
            dl.value.save_as("/tmp/kpi.png")
        bloc.locator(".tb-export__bouton").click()
        with pg.expect_download() as dl2:
            bloc.get_by_role("button", name="Télécharger les données (CSV)").click()
        verif(len(open(dl2.value.path(), encoding="utf-8").read().splitlines()) >= 2, "%s : CSV avec en-tête et données" % typ)
    kpi = pg.locator(".tb-bloc--indicateur").first
    kpi.locator(".tb-export__bouton").click(); kpi.get_by_role("button", name="Copier les données").click(); pg.wait_for_timeout(300)
    presse = pg.evaluate("navigator.clipboard.readText()")
    verif("\t" in presse and "Demandes reçues" in presse, "copie des données en tabulé %r" % presse[:60])
    kpi.locator(".tb-export__bouton").click(); kpi.get_by_role("button", name="Copier l'image").click(); pg.wait_for_timeout(1500)
    n = pg.evaluate("navigator.clipboard.read().then(i=>i[0].types.join(','))")
    verif("image/png" in n, "image copiée dans le presse-papiers (%s)" % n)
    pg.keyboard.press("Escape")
    verif(not errs, "aucune erreur JS %s" % errs[:2])
    b.close()
raise SystemExit(0 if ok else 1)
