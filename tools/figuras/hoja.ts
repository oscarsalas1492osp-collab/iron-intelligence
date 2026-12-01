// Hoja de auditoría: dibuja la figura 3D de cada ejercicio de la biblioteca en una grilla, con su escena.
// Se abre con el servidor de desarrollo: /tools/figuras/hoja.html?desde=0&n=48&px=220&t=1
import { LIBRARY, patternOf } from '../../src/domain/exerciseLibrary';
import { SCENES, sceneFor } from '../../src/ui/figure/scenes';
import { Figure3D, prepare, setLook } from '../../src/ui/figure/render3d';

const q = new URLSearchParams(location.search);
const from = Number(q.get('desde') ?? 0), n = Number(q.get('n') ?? 48), px = Number(q.get('px') ?? 220);
const ts = (q.get('t') ?? '1').split(',').map(Number), cols = Number(q.get('c') ?? 6);
const ids = q.get('ids')?.split(',');
// Cámara forzada (solo para comparar encuadres): ?az=0.9&el=0.05
const camQ = { ...(q.get('az') ? { az: Number(q.get('az')) } : {}), ...(q.get('el') ? { el: Number(q.get('el')) } : {}) };
const keyOf = new Map<object, string>();
for (const [k, v] of Object.entries(SCENES)) if (typeof v !== 'string') keyOf.set(v, k);
const g = document.getElementById('g')!; g.style.setProperty('--c', String(cols));
const list = ids ? LIBRARY.filter((e) => ids.includes(e.id)) : LIBRARY.slice(from, from + n);
(async () => {
  setLook((q.get('look') as 'piel' | 'anatomia') ?? 'piel');
  await prepare('male');
  for (const [k, ex] of list.entries()) {
    const sc = sceneFor(ex, patternOf(ex.id));
    for (const t of ts) {
      const fig = new Figure3D(ex, sc, ts.length > 1, 'male');
      const url = fig.draw(t, px, camQ).toDataURL('image/png');
      const c = document.createElement('div'); c.className = 'c';
      c.innerHTML = `<img src="${url}"><div class="i">${from + k}${ts.length > 1 ? ' t' + t : ''}</div><div class="n">${ex.name}</div><div class="m">${ex.id}</div><div class="m">${keyOf.get(sc) ?? '?'} · ${ex.equipment} · ${ex.primary}</div>`;
      g.appendChild(c);
    }
  }
  document.body.dataset.listo = '1';
})().catch((e) => { document.body.dataset.error = String(e); document.body.dataset.listo = '1'; });
