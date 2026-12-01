// Qué grupo muscular queda por fuera en una zona del cuerpo (vista de espalda o de frente).
// /tools/figuras/zona.html?x=0,0.07&y=0.95,1.15&lado=atras
import { Mesh, Vector3 } from 'three';
import { loadFigure } from '../../src/ui/bodyModel';
const q = new URLSearchParams(location.search);
const [x0, x1] = (q.get('x') ?? '0,0.07').split(',').map(Number), [y0, y1] = (q.get('y') ?? '0.95,1.15').split(',').map(Number);
const atras = (q.get('lado') ?? 'atras') === 'atras';
(async () => {
  const m = await loadFigure('male'); m.updateMatrixWorld(true);
  // Rejilla de celdas en x-y: en cada una, el grupo cuyo vértice queda más afuera (z mínima atrás, máxima adelante).
  const N = 14, cells = new Map<string, { g: string; z: number }>(), count: Record<string, number> = {}, v = new Vector3();
  m.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const ax = Math.abs(v.x); if (ax < x0 || ax > x1 || v.y < y0 || v.y > y1) continue;
      if (atras ? v.z > 0 : v.z < 0) continue;
      count[o.name] = (count[o.name] ?? 0) + 1;
      const k = `${Math.floor(((ax - x0) / (x1 - x0)) * N)},${Math.floor(((v.y - y0) / (y1 - y0)) * N)}`;
      const z = atras ? -v.z : v.z, c = cells.get(k);
      if (!c || z > c.z) cells.set(k, { g: o.name, z });
    }
  });
  const top: Record<string, number> = {}; for (const c of cells.values()) top[c.g] = (top[c.g] ?? 0) + 1;
  document.body.dataset.r = JSON.stringify({ visibles: top, vertices: count, celdas: cells.size }); document.body.dataset.listo = '1';
})().catch((e) => { document.body.dataset.r = String(e); document.body.dataset.listo = '1'; });
