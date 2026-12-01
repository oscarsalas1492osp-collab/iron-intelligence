"""Captura hojas solo con los ejercicios indicados. Uso: python3 capturar_ids.py salida ids_coma [por=40] [px=200] [t=1] [columnas=8]"""
import sys, os, time
from playwright.sync_api import sync_playwright
out, ids = sys.argv[1], sys.argv[2].split(',')
por = int(sys.argv[3]) if len(sys.argv) > 3 else 40
px = sys.argv[4] if len(sys.argv) > 4 else '200'
t = sys.argv[5] if len(sys.argv) > 5 else '1'
c = sys.argv[6] if len(sys.argv) > 6 else '8'
extra = sys.argv[7] if len(sys.argv) > 7 else ''   # p. ej. '&az=0.9&el=0.05'
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1600, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    for k in range(0, len(ids), por):
        chunk = ids[k:k + por]; t0 = time.time()
        pg.goto(f'http://localhost:5173/tools/figuras/hoja.html?ids={",".join(chunk)}&px={px}&t={t}&c={c}{extra}')
        pg.wait_for_function('document.body.dataset.listo === "1"', timeout=600000)
        ruta = os.path.join(out, f'sel_{k:03d}.png'); pg.screenshot(path=ruta, full_page=True)
        print(ruta, round(time.time() - t0), 's', pg.evaluate('document.body.dataset.error || ""'))
    print('errores', errs); b.close()
