// Medidas del modelo anatómico por grupo (para las máscaras de énfasis).
import { Mesh, Vector3 } from 'three';
import { loadFigure } from '../../src/ui/bodyModel';
(async () => {
  const m = await loadFigure('male'); const out: Record<string, unknown> = {};
  m.traverse((o) => {
    if (!(o instanceof Mesh) || !(new URLSearchParams(location.search).get('g') ?? 'shoulders,chest,traps,back').split(',').includes(o.name)) return;
    const pos = o.geometry.getAttribute('position'); const v = new Vector3(); const xs: number[] = [], ys: number[] = [], zs: number[] = [];
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.x <= 0) continue; xs.push(v.x); ys.push(v.y); zs.push(v.z); }
    const q = (a: number[]) => { const s = [...a].sort((p, r) => p - r); return [0.02, 0.25, 0.5, 0.75, 0.98].map((k) => +s[Math.floor(k * (s.length - 1))].toFixed(3)); };
    out[o.name] = { n: xs.length, x: q(xs), y: q(ys), z: q(zs) };
  });
  document.body.dataset.r = JSON.stringify(out); document.body.dataset.listo = '1';
})();
