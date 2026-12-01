// Énfasis de un ejercicio dentro de su grupo muscular (deltoides anterior, pectoral superior…).
// La figura y el mapa 3D encienden con fuerza esa porción y dejan el resto del grupo más tenue.
// Las máscaras se calculan sobre el modelo anatómico en reposo: metros, mirando hacia +z, lado +x (se usa |x|).
import type { Muscle } from '../domain/types';

/** 0 sin énfasis · 1 deltoides anterior · 2 posterior · 3 lateral · 4 manguito rotador · 5 pectoral superior · 6 inferior · 7 trapecio inferior · 8 espalda alta. */
export type FocusMode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export function focusMode(muscle: Muscle, focus: string | undefined): FocusMode {
  const f = (focus ?? '').toLowerCase();
  if (!f) return 0;
  if (muscle === 'shoulders') return f.includes('anterior') ? 1 : f.includes('posterior') ? 2 : f.includes('lateral') ? 3 : f.includes('manguito') ? 4 : 0;
  if (muscle === 'chest') return f.includes('superior') ? 5 : f.includes('inferior') ? 6 : 0;
  if (muscle === 'traps') return f.includes('inferior') ? 7 : 0;
  if (muscle === 'back') return f.includes('alta') ? 8 : 0;
  return 0;
}

/** La porción marcada se ve mejor desde atrás. */
export const focusFromBack = (mode: FocusMode) => mode === 2 || mode === 4 || mode === 7;

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Cuánto pertenece un punto del modelo en reposo a la porción marcada (0–1). */
export function focusWeight(mode: FocusMode, x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  switch (mode) {
    case 1: return ss(-0.04, -0.008, z);
    case 2: return 1 - ss(-0.078, -0.048, z);
    case 3: return ss(0.192, 0.222, ax) * (1 - ss(0.022, 0.046, Math.abs(z + 0.04)));
    case 4: return (1 - ss(0.15, 0.185, ax)) * (1 - ss(-0.09, -0.06, z));
    case 5: return ss(1.33, 1.37, y);
    case 6: return 1 - ss(1.265, 1.305, y);
    case 7: return 1 - ss(1.27, 1.33, y);
    case 8: return ss(1.22, 1.29, y);
    default: return 1;
  }
}

/** La misma máscara en GLSL, para el mapa 3D (`p` = posición del vértice en reposo). */
export const FOCUS_GLSL = `
float focusWeight(int mode, vec3 p) {
  float ax = abs(p.x);
  if (mode == 1) return smoothstep(-0.04, -0.008, p.z);
  if (mode == 2) return 1.0 - smoothstep(-0.078, -0.048, p.z);
  if (mode == 3) return smoothstep(0.192, 0.222, ax) * (1.0 - smoothstep(0.022, 0.046, abs(p.z + 0.04)));
  if (mode == 4) return (1.0 - smoothstep(0.15, 0.185, ax)) * (1.0 - smoothstep(-0.09, -0.06, p.z));
  if (mode == 5) return smoothstep(1.33, 1.37, p.y);
  if (mode == 6) return 1.0 - smoothstep(1.265, 1.305, p.y);
  if (mode == 7) return 1.0 - smoothstep(1.27, 1.33, p.y);
  if (mode == 8) return smoothstep(1.22, 1.29, p.y);
  return 1.0;
}`;

/**
 * Zona lumbar: espalda baja junto a la columna. En el modelo anatómico los erectores quedan casi tapados por el dorsal
 * y la fascia, y en la piel caen bajo el músculo de la espalda; esa zona se pinta con el tono de los lumbares.
 */
export function lumbarWeight(x: number, y: number, z: number): number {
  return (1 - ss(0.056, 0.074, Math.abs(x))) * ss(0.93, 0.975, y) * (1 - ss(1.15, 1.21, y)) * (1 - ss(-0.05, -0.03, z));
}
export const LUMBAR_GLSL = `
float lumbarWeight(vec3 p) {
  return (1.0 - smoothstep(0.056, 0.074, abs(p.x))) * smoothstep(0.93, 0.975, p.y) * (1.0 - smoothstep(1.15, 1.21, p.y)) * (1.0 - smoothstep(-0.05, -0.03, p.z));
}`;
