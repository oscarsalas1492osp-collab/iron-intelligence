"""Captura hojas de figuras desde el servidor de desarrollo (npx vite --port 5173).
Uso: python3 tools/figuras/capturar.py salida_dir [desde n px t c]"""
import sys, os, time
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
desde, n, px, t, c = (sys.argv[2:7] + ['0', '448', '200', '1', '8'])[:5] if len(sys.argv) > 2 else ('0', '448', '200', '1', '8')
por = int(os.environ.get('POR', '48'))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1600, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    i0, total = int(desde), int(n)
    for a in range(i0, i0 + total, por):
        k = min(por, i0 + total - a)
        t0 = time.time()
        extra = os.environ.get('EXTRA', '')
        pg.goto(f'http://localhost:5173/tools/figuras/hoja.html?desde={a}&n={k}&px={px}&t={t}&c={c}{extra}')
        pg.wait_for_function('document.body.dataset.listo === "1"', timeout=600000)
        err = pg.evaluate('document.body.dataset.error || ""')
        ruta = os.path.join(out, f'hoja_{a:03d}.png')
        pg.screenshot(path=ruta, full_page=True)
        print(ruta, round(time.time() - t0), 's', err)
    print('errores', errs)
    b.close()
