// Figura de ejercicio renderizada en 3D (carga diferida, comparte three.js con el mapa muscular).
//
// Toma la misma postura que el pictograma 2D (rig.ts + scenes.ts) y la levanta a tres dimensiones: un maniquí de
// arcilla con volumen, iluminado, con los músculos que trabajan encendidos y el implemento con su profundidad real
// (la barra cruza de lado a lado, el banco tiene ancho, las mancuernas van una en cada mano).
// Las miniaturas se renderizan una vez y se guardan como imagen; la ficha anima el movimiento en vivo.
import {
  ACESFilmicToneMapping, Bone, Box3, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, Float32BufferAttribute, Group, Matrix4,
  HemisphereLight, Mesh, MeshPhysicalMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, type Object3D, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion,
  Scene as Stage3, ShadowMaterial, Sphere, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer, type Material,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Equipment, ExerciseDef, Muscle } from '../../domain/types';
import { ANAT, DIM, sameLimb, solve, type Joints, type Pose, type V } from './rig';
import { loadFigure, loadSkin, type Figure, type SkinSource } from '../bodyModel';
import { focusFromBack, focusMode, focusWeight, lumbarWeight } from '../muscleFocus';
import { BACK_MUSCLES as BACK } from '../../domain/heat';
import type { Kit, Prop, Scene } from './scenes';

export type FigureEx = Pick<ExerciseDef, 'id' | 'primary' | 'secondary' | 'type' | 'equipment'> & { focus?: string };
const FLOOR = 67.4;
const PLATES: Equipment[] = ['barbell', 'smith', 'ez_bar', 'trap_bar'];
const MACH: Equipment[] = ['machine', 'convergent', 'lever', 'isolation_machine'];

// ---------- utilidades 2D (mismas reglas que el pictograma) ----------
const add2 = (p: V, q: V, k = 1): V => [p[0] + q[0] * k, p[1] + q[1] * k];
const mix2 = (p: V, q: V, t: number): V => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const unit2 = (p: V, q: V): V => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
const front2 = (p: V, q: V, trunk = false): V => { const u = unit2(p, q); return trunk ? [-u[1], u[0]] : [u[1], -u[0]]; };
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const band = (u: number, a: number, b: number, s = 0.07) => ss(a - s, a + s, u) * (1 - ss(b - s, b + s, u));

// ---------- materiales y geometrías compartidas ----------
// Todo es arcilla clara, como una maqueta anatómica; solo los músculos que trabajan llevan color y luz propia.
const mat = (color: string, roughness: number, metalness: number, emissive = 0) => {
  const m = new MeshStandardMaterial({ color, roughness, metalness });
  if (emissive) { m.emissive = new Color(color); m.emissiveIntensity = emissive; }
  return m;
};
const M = {
  clay: mat('#d3d5da', 0.66, 0.02), bone: mat('#c2c3c6', 0.7, 0.02), hot: mat('#ff3a12', 0.45, 0.02, 0.75), warm: mat('#a65a3a', 0.6, 0.02, 0.12),
  // Los implementos se separan de la figura por tono: armazón de acero azulado, tapiz oscuro, discos de hierro y cromo.
  steel: mat('#dfe3ea', 0.3, 0.6), iron: mat('#3d4352', 0.5, 0.35), ironHi: mat('#4d5465', 0.5, 0.35), pad: mat('#2b303d', 0.78, 0.04), frame: mat('#7f8aa3', 0.42, 0.5),
  cable: mat('#f1f2f4', 0.5, 0.1), band: mat('#ffb054', 0.6, 0), rope: mat('#d9c9a3', 0.92, 0), ball: mat('#47638f', 0.55, 0.05), wall: mat('#1c2336', 0.9, 0),
  canvas: mat('#6b6650', 0.9, 0), rubber: mat('#20242c', 0.85, 0), wood: mat('#9c7a52', 0.7, 0),
};
const CYL = new CylinderGeometry(1, 1, 1, 20), BALL = new SphereGeometry(1, 24, 16), BOX = new BoxGeometry(1, 1, 1);
const UP = new Vector3(0, 1, 0);

// ---------- postura en 3D ----------
/** `g`: punto de agarre (centro del puño) cuando la mano sujeta algo; el implemento se dibuja ahí. */
interface Limb3 { a: Vector3; b: Vector3; c: Vector3; d?: Vector3; g?: Vector3 }
interface Pose3 { hip: Vector3; sh: Vector3; head: Vector3; arms: Limb3[]; legs: Limb3[]; right: Vector3; fwd: Vector3; side: boolean; j: Joints; w: (p: V, z?: number) => Vector3; fist?: boolean; grip?: Vector3; supine?: boolean }
const ZS = ANAT.SW, ZH = ANAT.HW, K3 = ANAT.SW / 6.5;   // K3: las pistas de profundidad se escribieron para hombros de 6,5

/** Articulación intermedia en 3D: conserva el largo de los huesos y se abre hacia donde apunta `pole`. */
function ik3(S: Vector3, H: Vector3, l1: number, l2: number, pole: Vector3): [Vector3, Vector3] {
  const dir = H.clone().sub(S); let d = dir.length() || 0.01; dir.divideScalar(d);
  d = Math.min(l1 + l2 - 0.02, Math.max(Math.abs(l1 - l2) + 0.02, d));
  const end = S.clone().addScaledVector(dir, d);
  const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - al * al));
  const side = pole.clone().sub(S); side.addScaledVector(dir, -side.dot(dir));
  if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(dir, -dir.z);
  return [S.clone().addScaledVector(dir, al).addScaledVector(side.normalize(), h), end];
}

const PALM = 1.7;                          // del hueso de la muñeca al centro del puño
function lift(sc: Scene, j: Joints, t = 1, fist = false): Pose3 {
  const side = j.view === 'side', d3 = sc.d3 ?? {};
  // Un agarre que cambia entre el inicio y el final recorre un arco, no una recta: el codo no se dobla a mitad de camino.
  const arc = (v: number | [number, number]): number => (typeof v === 'number' ? v : v[0] >= v[1] ? v[1] + (v[0] - v[1]) * Math.sqrt(Math.max(0, 1 - t * t)) : v[0] + (v[1] - v[0]) * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))));
  const w = (p: V, z = 0) => new Vector3(p[0], sc.flip ? p[1] - 5.4 : FLOOR - p[1], z);
  const arms: Limb3[] = [], legs: Limb3[] = [];
  if (side) {
    // De lado, la postura 2D da el plano del movimiento; el agarre, la apertura de codos y la separación de pies
    // le dan la profundidad que tiene el ejercicio real.
    const sameA = sameLimb(j.arms[0], j.arms[1]), sameL = sameLimb(j.legs[0], j.legs[1]);
    const grip = d3.grip != null ? arc(d3.grip) * K3 : ZS + 0.3, flare = (d3.flare ?? 0.9) * K3, stance = d3.stance != null ? d3.stance * K3 : ZH + 0.5, knee = (d3.knee ?? 0.5) * K3;
    // Abducción de la pierna cercana (patada lateral en cuadrupedia): gira alrededor del eje del tronco.
    const abd = d3.abd == null ? 0 : typeof d3.abd === 'number' ? d3.abd : d3.abd[0] + (d3.abd[1] - d3.abd[0]) * t;
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, a = sameA ? j.arms[0] : j.arms[i], l = sameL ? j.legs[0] : j.legs[i];
      const pz = s * (ZS + flare + Math.max(0, grip - ZS) * 0.35);
      // Codo: por defecto donde lo deja la postura de perfil; con `el`, hacia donde se indica respecto del tronco.
      const pole = d3.el ? w(add2(add2(a.a, front2(j.hip, j.sh, true), d3.el[0]), unit2(j.hip, j.sh), d3.el[1]), pz) : w(a.b, pz);
      const S = w(a.a, s * ZS), palm = fist ? PALM : 0, [E, H] = ik3(S, w(a.c, s * grip), ANAT.UA, ANAT.FA + palm, pole);
      // La mano que sujeta algo se cierra: el punto de agarre queda en el centro del puño, no en la muñeca.
      arms.push({ a: S, b: E, c: palm ? E.clone().lerp(H, ANAT.FA / (ANAT.FA + palm)) : H, g: H });
      const Hp = w(l.a, s * ZH), [K, A] = ik3(Hp, w(l.c, s * stance), ANAT.TH, ANAT.SH, w(l.b, s * (stance + knee)));
      const toe = l.d ?? l.c, T = w(toe, s * (stance + 0.9)).add(A).sub(w(l.c, s * stance));
      if (i === 0 && abd) { const q = new Quaternion().setFromAxisAngle(w(j.sh).sub(w(j.hip)).normalize(), (-abd * Math.PI) / 180); for (const P of [K, A, T]) P.sub(Hp).applyQuaternion(q).add(Hp); }
      legs.push({ a: Hp, b: K, c: A, d: T });
    }
  } else {
    for (const i of [0, 1]) {
      const a = j.arms[i], l = j.legs[i], s = i ? -1 : 1;
      // De frente, lo que le falta de largo a un hueso es profundidad: los codos y las manos quedan algo por delante.
      const dzA = Math.sqrt(Math.max(0, ANAT.UA * ANAT.UA - ((a.b[0] - a.a[0]) ** 2 + (a.b[1] - a.a[1]) ** 2)));
      arms.push({ a: w(a.a), b: w(a.b, 0.6 + dzA), c: w(a.c, 1.4 + dzA * 0.5) });
      const dz = Math.sqrt(Math.max(0, ANAT.TH * ANAT.TH - ((l.b[0] - l.a[0]) ** 2 + (l.b[1] - l.a[1]) ** 2)));
      const c = w(l.c, dz + 0.2);
      legs.push({ a: w(l.a), b: w(l.b, dz), c, d: new Vector3(c.x + s * 0.9, c.y - 0.2, c.z + ANAT.FT) });
    }
  }
  const right = side ? new Vector3(0, 0, 1) : arms[1].a.clone().sub(arms[0].a).normalize();
  return { hip: w(j.hip), sh: w(j.sh), head: w(j.head), arms, legs, right, fwd: side ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), side, j, w };
}

const perp = (v: Vector3, axis: Vector3) => v.clone().addScaledVector(axis, -v.dot(axis));
/** Dirección "de frente" de un hueso: hacia donde no se pliega la articulación; si va recto, el frente del cuerpo. */
function frontOf(axis: Vector3, fold: Vector3 | null, sign: number, fallback: Vector3, last: Vector3): Vector3 {
  if (fold) { const p = perp(fold, axis); if (p.length() > 0.3 * fold.length()) return p.normalize().multiplyScalar(sign); }
  const f = perp(fallback, axis);
  if (f.length() > 0.25) return f.normalize();
  return perp(last, axis).normalize();
}

// ---------- cuerpo: el modelo anatómico, articulado ----------
// El mismo modelo del mapa muscular (músculos reales, uno por uno) se dobla por sus articulaciones: cada vértice sigue
// a uno o dos huesos según dónde está. El músculo principal y los secundarios cambian de material.
const S_M = 28.4;                         // unidades de escena por metro del modelo
type P3 = [number, number, number];
// Articulaciones del modelo en reposo (metros; lado +x). El modelo mira hacia +z con los brazos algo separados.
const REST = {
  hip: [0, 0.925, -0.012] as P3, sh: [0, 1.392, -0.03] as P3, head: [0, 1.61, -0.012] as P3,
  S: [0.178, 1.392, -0.03] as P3, E: [0.238, 1.085, -0.035] as P3, W: [0.29, 0.845, 0.012] as P3, F: [0.305, 0.72, 0.06] as P3,
  H: [0.09, 0.925, -0.012] as P3, K: [0.072, 0.462, -0.004] as P3, A: [0.066, 0.082, -0.035] as P3, T: [0.085, 0.02, 0.11] as P3,
};
const v3 = (p: P3, sg = 1) => new Vector3(p[0] * sg, p[1], p[2]);
/** Base ortonormal de un hueso: Y a lo largo, X hacia el frente, Z = X × Y. */
function frame(o: Vector3, y: Vector3, xHint: Vector3, sx = 1, sy = 1): Matrix4 {
  const Y = y.clone().normalize(), X = xHint.clone().addScaledVector(Y, -xHint.dot(Y));
  if (X.lengthSq() < 1e-5) X.set(1, 0, 0).addScaledVector(Y, -Y.x);
  X.normalize(); const Z = new Vector3().crossVectors(X, Y);
  return new Matrix4().makeBasis(X.multiplyScalar(sx), Y.multiplyScalar(sy), Z.multiplyScalar(sx)).setPosition(o);
}
// Huesos: 0 tronco, 1 cabeza; por lado (0: +x del modelo, 1: −x): brazo, antebrazo, mano, muslo, pierna, pie.
const B = { torso: 0, head: 1, arm: 2, fore: 3, hand: 4, thigh: 5, shin: 6, foot: 7, per: 6 };
const seg = (p: Vector3, a: Vector3, b: Vector3): [number, number] => {
  const ab = b.clone().sub(a), t = p.clone().sub(a).dot(ab) / ab.lengthSq(), c = a.clone().addScaledVector(ab, Math.min(1, Math.max(0, t)));
  return [t, p.distanceTo(c)];
};
// Dedos (solo en la figura con piel): dos huesos por mano que giran sobre los nudillos. Medidas en el marco de la
// mano en reposo (metros): x hacia la palma, y hacia la punta de los dedos.
const FING = {
  first: 14,                                             // 14 y 15: mano +x; 16 y 17: mano −x
  k1: new Vector3(0.004, 0.086, 0), k2: new Vector3(0.012, 0.124, 0),   // nudillo y primera articulación del dedo
  curl1: 1.4, curl2: 1.5,                                // cuánto se cierran al empuñar (radianes)
  bar: new Vector3(0.026, 0.063, 0),                     // dónde queda el centro del agarre dentro de la palma
  wrist: 0.39,                                           // la muñeca se extiende un poco para dejar la palma detrás de la barra
};
// Hombro (solo con piel): un segundo hueso de brazo que sigue su dirección pero no su giro. La piel del hombro, el
// pecho y la espalda se apoya en él, y el giro del brazo se reparte a lo largo del brazo en vez de retorcer el pecho.
const SWING = 18;                                        // 18: brazo +x, 19: brazo −x
const R = { S: v3(REST.S), E: v3(REST.E), W: v3(REST.W), F: v3(REST.F), H: v3(REST.H), K: v3(REST.K), A: v3(REST.A) };
const ARMG = new Set(['biceps', 'triceps', 'forearms']), LEGG = new Set(['quads', 'hamstrings', 'adductors', 'calves', 'tibialis']);

/** A qué huesos sigue un vértice del modelo y cuánto. */
export function weightsOf(group: string, x: number, y: number, z: number, out: number[]): void {
  const sd = x >= 0 ? 0 : 1, ax = Math.abs(x), p = new Vector3(ax, y, z), o = sd * B.per;
  const w = new Map<number, number>(); let torso = 1;
  const [tu, du] = seg(p, R.S, R.E), [tf, df] = seg(p, R.E, R.W), [, dh] = seg(p, R.W, R.F.clone().lerp(R.W, -0.4));
  const body = group === 'bone' || group === 'base';
  // Brazo: cuánto sigue al brazo en vez de al tronco, y dentro del brazo, a qué hueso.
  let wa = 0;
  if (ARMG.has(group)) wa = group === 'forearms' ? 1 : ss(-0.12, 0.12, tu);
  else if (group === 'shoulders') wa = ss(-0.22, 0.3, tu);
  else if (group === 'chest') wa = 0.75 * ss(0.11, 0.19, ax) * ss(1.24, 1.32, y);
  else if (group === 'back') wa = 0.6 * ss(0.12, 0.2, ax) * ss(1.2, 1.34, y);
  else if (body && Math.min(du, df, dh) < (y > 1.2 ? 0.064 : 0.078) && ax > (y > 1.3 ? 0.15 : y > 0.95 ? 0.185 : 0.215)) wa = ss(-0.04, 0.14, tu);
  const [tt] = seg(p, R.H, R.K), [ts] = seg(p, R.K, R.A);
  let wl = 0;
  if (wa === 0) {
    if (LEGG.has(group)) wl = group === 'calves' || group === 'tibialis' ? 1 : ss(-0.12, 0.16, tt);
    else if (group === 'glutes') wl = 0.7 * ss(-0.2, 0.3, tt);
    else if (group === 'abductors') wl = 0.5 * ss(-0.15, 0.2, tt);
    else if (body && y < 0.95) wl = ss(-0.06, 0.1, tt);
    if (wl > 0 && y > 0.76) wl *= ss(0.012, 0.055, ax);        // la línea media de la pelvis no se va con ninguna pierna
  }
  if (wa > 0) {
    const fore = ss(0.9, 1.1, tu), hand = ss(0.93, 1.07, tf) * fore;
    w.set(B.arm + o, wa * (1 - fore)); w.set(B.fore + o, wa * (fore - hand)); w.set(B.hand + o, wa * hand); torso -= wa;
  } else if (wl > 0) {
    const shin = ss(0.9, 1.1, tt), foot = ss(0.9, 1.03, ts) * shin;
    w.set(B.thigh + o, wl * (1 - shin)); w.set(B.shin + o, wl * (shin - foot)); w.set(B.foot + o, wl * foot); torso -= wl;
  } else {
    const k = group === 'neck' ? 0.9 * ss(1.47, 1.56, y) : group === 'traps' ? 0.5 * ss(1.5, 1.58, y) : group === 'lowerback' ? 0.7 * ss(1.5, 1.58, y) : body && ax < 0.13 ? ss(1.46, 1.54, y) : 0;
    w.set(B.head, k); torso -= k;
  }
  w.set(B.torso, Math.max(0, torso));
  const top = [...w.entries()].filter(([, k]) => k > 1e-4).sort((p1, p2) => p2[1] - p1[1]).slice(0, 4), sum = top.reduce((acc, [, k]) => acc + k, 0) || 1;
  for (let i = 0; i < 4; i++) { out[i] = top[i]?.[0] ?? 0; out[4 + i] = top[i] ? top[i][1] / sum : 0; }
}

// ---------- piel ----------
// Con la piel puesta la figura deja de ser un atlas de anatomía: un atleta de una sola pieza, con pantalón corto y
// zapatillas, y el calor del músculo que trabaja asomando a través de la piel. Es el aspecto por defecto; el
// anatómico (músculo por músculo) se puede elegir en Perfil.
export type Look = 'anatomia' | 'piel';
let look: Look = 'piel';
/** Cambia el aspecto de las figuras. Hay que volver a llamar a `prepare` antes de dibujar. */
export function setLook(l: Look): void { look = l; }
// Principal: brasa viva que también emite luz. Secundarios: un ladrillo apagado, para que el principal se lea primero.
const SKIN = { tone: new Color('#b9b1aa'), cloth: new Color('#161d21'), hot: new Color('#ff3a0e'), warm: new Color('#b5623c') };
function skinMaterial(figure: Figure): Material {
  const m = new MeshPhysicalMaterial({ color: SKIN.tone, roughness: 0.56, metalness: 0, sheen: 0.4, sheenRoughness: 0.55, sheenColor: new Color('#ffd2b8') });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCloth = { value: SKIN.cloth }; sh.uniforms.uHot = { value: SKIN.hot }; sh.uniforms.uWarm = { value: SKIN.warm }; sh.uniforms.uTop = { value: figure === 'female' ? 1 : 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float heat;\nattribute float part;\nattribute float ao;\nvarying float vHeat;\nvarying float vPart;\nvarying float vAo;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat; vPart = part; vAo = ao; vRest = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeat;\nvarying float vPart;\nvarying float vAo;\nvarying vec3 vRest;\nuniform vec3 uCloth;\nuniform vec3 uHot;\nuniform vec3 uWarm;\nuniform float uTop;\nfloat clothMask;\nvec3 heatColor;\nfloat heatK;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // La ropa se corta en la postura de reposo: pantalón corto (sin teñir las manos, que cuelgan a esa altura),
        // zapatillas y, en la figura femenina, un top.
        float shorts = (1.0 - step(0.5, vPart)) * smoothstep(0.698, 0.702, vRest.y) * (1.0 - smoothstep(0.978, 0.982, vRest.y));
        float shoes = 1.0 - smoothstep(0.108, 0.112, vRest.y);
        float top = uTop * smoothstep(1.213, 1.217, vRest.y) * (1.0 - smoothstep(1.338, 1.342, vRest.y)) * (1.0 - smoothstep(0.158, 0.162, abs(vRest.x)));
        clothMask = clamp(shorts + shoes + top, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCloth, clothMask);
        // El calor sube de ámbar (músculo que acompaña) a brasa (músculo principal); bajo la tela se ve atenuado.
        heatColor = mix(uWarm, uHot, smoothstep(0.5, 0.95, vHeat));
        heatK = smoothstep(0.0, 0.5, vHeat) * mix(0.6, 1.0, smoothstep(0.5, 0.95, vHeat)) * (1.0 - 0.45 * clothMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, heatColor, heatK * 0.88);
        // Sombra propia de los surcos entre músculos, calculada al construir la piel.
        diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(0.45, 1.0, vAo));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.93, clothMask);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += heatColor * heatK * (0.08 + 0.52 * smoothstep(0.5, 0.95, vHeat));');
  };
  return m;
}

const TMP = new Matrix4(), QT = new Quaternion();
class Anatomy {
  group = new Group();
  private bones: Bone[] = []; private meshes: SkinnedMesh[] = [];
  private skin: { map: ArrayLike<number>; pos: ArrayLike<number>; groups: string[]; heat: Float32BufferAttribute; key: string } | null = null;
  private constructor(model: Object3D | null, skin: SkinSource | null, figure: Figure) {
    const sides = [1, -1], rest: Matrix4[] = [], front = new Vector3(0, 0, 1), up = new Vector3(0, 1, 0);
    rest[B.torso] = frame(v3(REST.hip), v3(REST.sh).sub(v3(REST.hip)), front);
    rest[B.head] = frame(v3(REST.sh), v3(REST.head).sub(v3(REST.sh)), front);
    sides.forEach((sg, i) => { const o = i * B.per;
      rest[B.arm + o] = frame(v3(REST.S, sg), v3(REST.E, sg).sub(v3(REST.S, sg)), front); rest[B.fore + o] = frame(v3(REST.E, sg), v3(REST.W, sg).sub(v3(REST.E, sg)), front);
      rest[B.hand + o] = frame(v3(REST.W, sg), v3(REST.F, sg).sub(v3(REST.W, sg)), front);
      rest[B.thigh + o] = frame(v3(REST.H, sg), v3(REST.K, sg).sub(v3(REST.H, sg)), front); rest[B.shin + o] = frame(v3(REST.K, sg), v3(REST.A, sg).sub(v3(REST.K, sg)), front);
      rest[B.foot + o] = frame(v3(REST.A, sg), v3(REST.T, sg).sub(v3(REST.A, sg)), up);
      rest[SWING + i] = rest[B.arm + o].clone();
      rest[FING.first + i * 2] = rest[B.hand + o].clone().multiply(new Matrix4().makeTranslation(FING.k1.x, FING.k1.y, FING.k1.z));
      rest[FING.first + i * 2 + 1] = rest[B.hand + o].clone().multiply(new Matrix4().makeTranslation(FING.k2.x, FING.k2.y, FING.k2.z));
    });
    for (let i = 0; i < rest.length; i++) { const b = new Bone(); b.matrixAutoUpdate = false; this.bones.push(b); }
    const skeleton = new Skeleton(this.bones, rest.map((m) => m.clone().invert()));
    const hang = (g: BufferGeometry, material: Material, name: string) => {
      const m = new SkinnedMesh(g, material); m.name = name; m.bind(skeleton, new Matrix4()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false;
      this.meshes.push(m); this.group.add(m);
    };
    if (skin) {
      const g = skin.geometry.clone(), map = g.getAttribute('_musculo').array as ArrayLike<number>, n = g.getAttribute('position').count;
      const part = new Float32Array(n); for (let i = 0; i < n; i++) part[i] = (map[i * 4] >> 5) & 1;     // 1: vértice de un brazo
      const oc = g.getAttribute('_oclusion'), ao = new Float32Array(n); for (let i = 0; i < n; i++) ao[i] = oc ? oc.getX(i) : 1;
      g.setAttribute('ao', new Float32BufferAttribute(ao, 1));
      const heat = new Float32BufferAttribute(new Float32Array(n), 1);
      g.setAttribute('part', new Float32BufferAttribute(part, 1)); g.setAttribute('heat', heat); g.computeVertexNormals();
      this.skin = { map, pos: g.getAttribute('position').array as ArrayLike<number>, groups: skin.groups, heat, key: '' };
      hang(g, skinMaterial(figure), 'piel');
      return;
    }
    const tmp: number[] = [];
    model!.traverse((src) => {
      if (!(src instanceof Mesh)) return;
      const g = (src.geometry as BufferGeometry).clone(), pos = g.getAttribute('position');
      const si = new Uint16Array(pos.count * 4), sw = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) { weightsOf(src.name, pos.getX(i), pos.getY(i), pos.getZ(i), tmp); for (let k = 0; k < 4; k++) { si[i * 4 + k] = tmp[k]; sw[i * 4 + k] = tmp[4 + k]; } }
      g.setAttribute('skinIndex', new Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(sw, 4));
      hang(g, M.clay, src.name);
    });
  }
  private static cache = new Map<string, Promise<Anatomy>>();
  private static ready = new Map<string, Anatomy>();
  static load(figure: Figure): Promise<Anatomy> {
    const key = `${figure}/${look}`;
    let p = Anatomy.cache.get(key);
    if (!p) {
      p = (look === 'piel' ? loadSkin(figure).then((sk) => new Anatomy(null, sk, figure)) : loadFigure(figure).then((m) => new Anatomy(m, null, figure))).then((a) => { Anatomy.ready.set(key, a); return a; });
      p.catch(() => Anatomy.cache.delete(key)); Anatomy.cache.set(key, p);
    }
    return p;
  }
  static get(figure: Figure): Anatomy { const a = Anatomy.ready.get(`${figure}/${look}`); if (!a) throw new Error('El modelo anatómico no está cargado'); return a; }

  /** Enciende el músculo principal y los secundarios del ejercicio. */
  roles(ex: FigureEx): void {
    if (this.skin) {
      const mode = focusMode(ex.primary, ex.focus), sk = this.skin, key = `${ex.primary}|${ex.secondary.join(',')}|${mode}`;
      if (key === sk.key) return;
      sk.key = key;
      // Con énfasis, el grupo principal se enciende entero pero suave y la porción marcada con toda su fuerza.
      const pi = sk.groups.indexOf(ex.primary), P = sk.pos;
      const role = sk.groups.map((g) => (g === ex.primary ? 1 : ex.secondary.includes(g as Muscle) ? 0.5 : 0)), out = sk.heat.array as Float32Array, m = sk.map;
      // La piel de la espalda baja cae sobre el dorsal: ahí manda el tono de los lumbares.
      const li = sk.groups.indexOf('lowerback'), low = li >= 0 ? role[li] : 0;
      for (let i = 0; i < out.length; i++) {
        const ga = m[i * 4] & 31, gb = m[i * 4 + 1], b = m[i * 4 + 2] / 255;
        const f = mode && (ga === pi || gb === pi) ? 0.3 + 0.7 * focusWeight(mode, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) : 1;
        const h = ((ga === pi ? f : role[ga]) * (1 - b) + (gb === pi ? f : role[gb]) * b) * (m[i * 4 + 3] / 255);
        const L = lumbarWeight(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        out[i] = L > 0 ? h + (low * 0.92 - h) * L : h;
      }
      sk.heat.needsUpdate = true;
      return;
    }
    for (const m of this.meshes) m.material = m.name === ex.primary ? M.hot : ex.secondary.includes(m.name as Muscle) ? M.warm : m.name === 'bone' ? M.bone : M.clay;
  }
  private set(i: number, o: Vector3, to: Vector3 | null, dirv: Vector3, xHint: Vector3, restLen: number, thick = 1.13) {
    const len = to ? to.distanceTo(o) : restLen * S_M;
    // Algo más de grosor alrededor de cada hueso: una figura atlética, no un atlas de anatomía.
    this.bones[i].matrixWorld.copy(frame(o, dirv, xHint, S_M * thick, S_M * (len / (restLen * S_M))));
  }
  pose(p: Pose3): void {
    const y = p.sh.clone().sub(p.hip).normalize(), x = new Vector3().crossVectors(y, p.right).normalize(), zt = new Vector3().crossVectors(x, y);
    const L = (a: P3, b: P3) => v3(a).distanceTo(v3(b));
    this.set(B.torso, p.hip, p.sh, y, x, L(REST.hip, REST.sh), 1.07);
    this.set(B.head, p.sh, p.head, p.head.clone().sub(p.sh), x, L(REST.sh, REST.head), 1.02);
    p.arms.forEach((l, i) => {
      const o = ((i === 0) === p.side ? 1 : 0) * B.per;             // derecha del cuerpo = lado −x del modelo
      const ax = l.b.clone().sub(l.a), f = l.c.clone().sub(l.b);
      const fr = frontOf(ax.clone().normalize(), f, 1, x, p.fwd);
      this.set(B.arm + o, l.a, l.b, ax, fr, L(REST.S, REST.E)); this.set(B.fore + o, l.b, l.c, f, fr, L(REST.E, REST.W));
      {
        // El mismo brazo sin giro: el frente del tronco llevado hasta la dirección del brazo por el camino más corto.
        const sd = o / B.per, d = v3(REST.E, sd ? -1 : 1).sub(v3(REST.S, sd ? -1 : 1)).normalize();
        const dr = zt.clone().multiplyScalar(-d.x).addScaledVector(y, d.y).addScaledVector(x, d.z).normalize();
        const f0 = perp(x, dr).normalize().applyQuaternion(QT.setFromUnitVectors(dr, ax.clone().normalize()));
        this.set(SWING + sd, l.a, l.b, ax, f0, L(REST.S, REST.E));
      }
      const hl = L(REST.W, REST.F), fi = FING.first + (o / B.per) * 2;
      let c1 = 0, c2 = 0;
      if (this.skin && p.fist) {
        // Con piel la mano empuña de verdad: la palma queda detrás del agarre y los dedos lo rodean.
        const Yf = f.clone().normalize(), a = perp(p.grip ?? p.right, Yf);
        const Xp = a.length() > 0.35 ? new Vector3().crossVectors(a.normalize(), Yf).multiplyScalar(p.supine ? -1 : 1) : perp(fr, Yf).normalize();
        const cs = Math.cos(FING.wrist), sn = Math.sin(FING.wrist);
        const Yh = Yf.clone().multiplyScalar(cs).addScaledVector(Xp, -sn), Xh = Xp.clone().multiplyScalar(cs).addScaledVector(Yf, sn);
        const at = (l.g ?? l.c).clone().addScaledVector(Xh, -FING.bar.x * S_M * 1.13).addScaledVector(Yh, -FING.bar.y * S_M);
        this.set(B.hand + o, at, null, Yh, Xh, hl); c1 = FING.curl1; c2 = FING.curl2;
      } else {
        // Sin piel, la mano cerrada sobre el agarre es solo más corta que la abierta.
        this.set(B.hand + o, l.c, p.fist ? l.c.clone().addScaledVector(f.clone().normalize(), hl * S_M * 0.6) : null, f, fr, hl);
      }
      const m1 = this.bones[fi].matrixWorld.copy(this.bones[B.hand + o].matrixWorld).multiply(TMP.makeTranslation(FING.k1.x, FING.k1.y, FING.k1.z)).multiply(TMP.makeRotationZ(-c1));
      this.bones[fi + 1].matrixWorld.copy(m1).multiply(TMP.makeTranslation(FING.k2.x - FING.k1.x, FING.k2.y - FING.k1.y, 0)).multiply(TMP.makeRotationZ(-c2));
    });
    p.legs.forEach((l, i) => {
      const o = ((i === 0) === p.side ? 1 : 0) * B.per;
      const ax = l.b.clone().sub(l.a), bx = l.c.clone().sub(l.b);
      const f1 = frontOf(ax.clone().normalize(), bx, -1, p.side ? x.clone().lerp(p.fwd, 0.5) : p.fwd, x), f2 = frontOf(bx.clone().normalize(), l.a.clone().sub(l.b), -1, f1, x);      // pierna recta: el mismo frente que el muslo, sin torcer la rodilla
      this.set(B.thigh + o, l.a, l.b, ax, f1, L(REST.H, REST.K)); this.set(B.shin + o, l.b, l.c, bx, f2, L(REST.K, REST.A));
      const fx = l.d!.clone().sub(l.c); if (fx.lengthSq() < 0.01) fx.copy(p.fwd);
      // El pie en reposo baja del tobillo a la punta: se conserva esa caída respecto de la planta.
      const upv = perp(bx.clone().negate(), fx.clone().normalize()); if (upv.lengthSq() < 0.01) upv.copy(UP);
      const drop = fx.clone().normalize().addScaledVector(upv.normalize(), -0.42);
      this.set(B.foot + o, l.c, null, drop, upv, L(REST.A, REST.T));
    });
  }
}

// ---------- implementos ----------
const TORUS = new TorusGeometry(1, 0.2, 10, 32);
/** Agarre (centro entre las manos) al inicio y al final del movimiento: ubica lo que no se mueve (guías de la Smith, pines). */
interface GearRef { mid0: Vector3; mid1: Vector3 }
const X3 = new Vector3(1, 0, 0), Y3 = new Vector3(0, 1, 0), Z3 = new Vector3(0, 0, 1);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

class Gear {
  group = new Group();
  /** Profundidad de lo que va detrás de la figura en vista de frente: siempre del lado contrario a la cámara. */
  farZ = -2.5;
  ref: GearRef | null = null;
  private add(geo: BufferGeometry, m: Material) { const x = new Mesh(geo, m); x.castShadow = true; x.receiveShadow = true; this.group.add(x); return x; }
  tube(a: Vector3, b: Vector3, r: number, m: Material) {
    const d = b.clone().sub(a), len = d.length(); if (len < 0.01) return;
    const x = this.add(CYL, m); x.position.copy(a).add(b).multiplyScalar(0.5); x.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); x.scale.set(r, len, r);
  }
  ball(c: Vector3, r: number, m: Material) { const x = this.add(BALL, m); x.position.copy(c); x.scale.setScalar(r); }
  /** Disco con su eje en la dirección dada (placas, poleas, rodillos). */
  disc(c: Vector3, r: number, th: number, axis: Vector3, m: Material) { const x = this.add(CYL, m); x.position.copy(c); x.quaternion.setFromUnitVectors(UP, axis.clone().normalize()); x.scale.set(r, th, r); }
  ring(c: Vector3, r: number, axis: Vector3, m: Material, th = 1) { const x = this.add(TORUS, m); x.position.copy(c); x.quaternion.setFromUnitVectors(Z3, axis.clone().normalize()); x.scale.set(r, r, r * th); }
  /** Caja centrada en `c`; `x` e `y` dan la orientación de su largo y su alto. */
  box(c: Vector3, sx: number, sy: number, sz: number, m: Material, xAxis: Vector3 = X3, yAxis: Vector3 = Y3) {
    const b = this.add(BOX, m), X = xAxis.clone().normalize(), Y = yAxis.clone().addScaledVector(X, -yAxis.dot(X)).normalize();
    b.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(X, Y, new Vector3().crossVectors(X, Y))); b.position.copy(c); b.scale.set(sx, sy, sz); return b;
  }
  /** Tabla entre dos puntos del plano de la figura, con grosor y con fondo hacia los lados. */
  slab(w: Pose3['w'], p: V, q: V, th: number, depth: number, z: number, m: Material) {
    const a = w(p, z), b = w(q, z), d = b.clone().sub(a), x = this.add(BOX, m);
    x.position.copy(a).add(b).multiplyScalar(0.5); x.rotation.z = Math.atan2(d.y, d.x); x.scale.set(d.length() + th * 0.4, th, depth);
  }
  plates(c: Vector3, axis: Vector3, half: number) {
    const a = axis.clone().normalize();
    this.tube(c.clone().addScaledVector(a, -half), c.clone().addScaledVector(a, half), 0.55, M.steel);
    for (const s of [-1, 1]) {
      this.disc(c.clone().addScaledVector(a, s * (half - 3.4)), 4.3, 1.5, a, M.iron); this.disc(c.clone().addScaledVector(a, s * (half - 1.8)), 3.3, 1.2, a, M.iron);
      this.disc(c.clone().addScaledVector(a, s * (half - 3.6)), 1.5, 1.7, a, M.steel);
    }
  }
  dumbbell(c: Vector3, axis: Vector3) {
    const a = axis.clone().normalize();
    this.tube(c.clone().addScaledVector(a, -2.6), c.clone().addScaledVector(a, 2.6), 0.5, M.steel);
    for (const s of [-1, 1]) this.disc(c.clone().addScaledVector(a, s * 2.7), 2.15, 1.7, a, M.iron);
  }
  kettlebell(h: Vector3) { this.ball(h.clone().add(new Vector3(0, -3.9, 0)), 2.9, M.iron); this.ring(h.clone().add(new Vector3(0, -1.2, 0)), 1.25, X3, M.iron, 1.6); }
  /** Torre de placas apoyada en el suelo: base, dos parantes, placas abajo con sus guías y carcasa arriba. */
  tower(x: number, z: number, top = 60, alongX = false) {
    const fx = alongX ? 11 : 9.4, fz = alongX ? 9.4 : 11;
    this.box(new Vector3(x, 0.7, z), fx + 1.6, 1.4, fz + 1.6, M.frame);
    for (const s of [-1, 1]) this.box(new Vector3(x + (alongX ? s * fx / 2 : 0), top / 2, z + (alongX ? 0 : s * fz / 2)), 2, top, 2, M.frame);
    this.box(new Vector3(x, top - 1.8, z), fx + 2, 3.6, fz + 2, M.frame);
    for (let i = 0; i < 10; i++) this.box(new Vector3(x, 2.1 + i * 1.22, z), alongX ? 7.4 : 6.4, 1.02, alongX ? 6.4 : 7.4, i % 2 ? M.iron : M.ironHi);
    for (const s of [-1, 1]) this.tube(new Vector3(x + (alongX ? s * 2 : 0), 14, z + (alongX ? 0 : s * 2)), new Vector3(x + (alongX ? s * 2 : 0), top - 3.6, z + (alongX ? 0 : s * 2)), 0.28, M.steel);
  }
  /** Torre de polea: placas entre la columna (en `c`, al pie) y un segundo parante hacia `o`, base y travesaño arriba. */
  cableTower(c: Vector3, h: number, o: Vector3) {
    const a = new Vector3().crossVectors(o, Y3).normalize(), mid = c.clone().addScaledVector(o, 4.3), far = c.clone().addScaledVector(o, 8.6);
    this.box(mid.clone().setY(0.6), 13, 1.2, 9, M.frame, o);
    this.box(far.clone().setY(h / 2), 2.2, h, 2.2, M.frame);
    this.box(mid.clone().setY(h - 1), 11, 2, 2.6, M.frame, o);
    for (let i = 0; i < 9; i++) this.box(mid.clone().setY(1.9 + i * 1.18), 6, 1, 5.4, i % 2 ? M.iron : M.ironHi, o);
    for (const s of [-1, 1]) this.tube(mid.clone().addScaledVector(a, s * 1.8).setY(12.6), mid.clone().addScaledVector(a, s * 1.8).setY(h - 2), 0.26, M.steel);
  }
  /** Poste con cuerno para discos (máquinas de palanca). */
  horn(x: number, y: number, z: number) {
    this.tube(new Vector3(x, 0, z), new Vector3(x, y, z), 1.1, M.frame); this.box(new Vector3(x, 0.6, z), 9, 1.2, 8, M.frame);
    this.tube(new Vector3(x, y, z - 1), new Vector3(x, y, z + 6.5), 0.55, M.steel);
    this.disc(new Vector3(x, y, z + 2.6), 4.4, 1.4, Z3, M.iron); this.disc(new Vector3(x, y, z + 4.2), 3.4, 1.2, Z3, M.iron);
  }
  /** Máquina Smith: dos guías verticales con su base y travesaño; la barra corre por ellas con sus carros. */
  smith(p: Pose3, bar: Vector3) {
    const r = this.ref, a = r?.mid0 ?? bar, b = r?.mid1 ?? bar, across = p.side ? Z3 : X3, fwd = p.side ? X3 : Z3, top = 62, G = 16.6;
    const c0 = p.side ? new Vector3((a.x + b.x) / 2, 0, 0) : new Vector3((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    for (const s of [-1, 1]) {
      const base = c0.clone().addScaledVector(across, s * G);
      this.box(base.clone().setY(top / 2), 1.9, top, 1.9, M.frame);
      this.tube(base.clone().addScaledVector(fwd, -10).setY(0.8), base.clone().addScaledVector(fwd, 10).setY(0.8), 0.95, M.frame);
      this.box(base.clone().setY(bar.y).addScaledVector(across, -s * 1.6), 2.2, 4, 2.6, M.steel);
    }
    this.tube(c0.clone().addScaledVector(across, -G).setY(top), c0.clone().addScaledVector(across, G).setY(top), 1, M.frame);
    this.plates(p.side ? new Vector3(bar.x, bar.y, 0) : bar.clone(), across, 23);
  }
  /** Barra hexagonal: el marco rodea el cuerpo, las asas quedan en las manos y las mangas salen hacia los lados. */
  hexbar(mid: Vector3, hands: Vector3[], across: Vector3, fwd: Vector3) {
    const hz = Math.max(4.5, Math.abs(hands[0].clone().sub(mid).dot(across))), R = hz + 4.2;
    const pt = (k: number) => { const t = (k * Math.PI) / 3; return mid.clone().addScaledVector(across, Math.cos(t) * R).addScaledVector(fwd, Math.sin(t) * R); };
    for (let k = 0; k < 6; k++) this.tube(pt(k), pt(k + 1), 0.62, M.frame);
    for (const s of [-1, 1]) {
      const h = mid.clone().addScaledVector(across, s * hz), e = 1.732 * (R - hz);
      this.tube(h.clone().addScaledVector(fwd, -e), h.clone().addScaledVector(fwd, e), 0.6, M.steel);
      const v = mid.clone().addScaledVector(across, s * R);
      this.tube(v, v.clone().addScaledVector(across, s * 7.5), 0.6, M.steel);
      this.disc(v.clone().addScaledVector(across, s * 3.6), 4.3, 1.5, across, M.iron); this.disc(v.clone().addScaledVector(across, s * 5.2), 3.3, 1.2, across, M.iron);
    }
  }

  build(sc: Scene, p: Pose3, eq: Equipment): void {
    this.group.clear();
    const { j, w, side } = p, Z = Z3, X = X3;
    const across = side ? Z : X;                       // eje que cruza el cuerpo de lado a lado
    const hands = p.arms.map((l) => l.g ?? l.c), mid = hands[0].clone().add(hands[1]).multiplyScalar(0.5);
    const held = sc.one === 'far' ? [hands[1]] : sc.one ? [hands[0]] : hands;
    const cx = j.hip[0], kit = new Set(sc.kit ?? []);
    const up = p.sh.clone().sub(p.hip).normalize(), tf = new Vector3().crossVectors(up, p.right).normalize();

    // ---- Mobiliario ----
    const ground = FLOOR - 0.7;
    const footBar = (x: number) => this.tube(w([x, ground], -6.8), w([x, ground], 6.8), 0.85, M.frame);   // pata transversal apoyada en el suelo
    if (side && sc.bench) {
      // Respaldo tras la espalda o, boca abajo, bajo el pecho (`front`).
      const fr = sc.bench === 'front' ? -1 : 1;
      const n = front2(j.hip, j.sh, true), u = unit2(j.hip, j.sh), flat = Math.abs(u[0]) > 0.55;
      const a = add2(add2(j.hip, u, fr > 0 ? -2.5 : -1.5), n, -5 * fr), b = add2(add2(j.sh, u, fr > 0 ? ANAT.NECK * 1.15 : 1.2), n, -5 * fr);
      this.slab(w, a, b, 3.4, 11.5, 0, M.pad);                                    // colchoneta
      const fa = add2(a, n, -2.7 * fr), fb = add2(b, n, -2.7 * fr);
      this.tube(w(mix2(fa, fb, 0.04)), w(mix2(fa, fb, 0.96)), 1, M.frame);        // larguero bajo la colchoneta
      if (flat) {
        // Banco plano: dos patas con su travesaño y un larguero que las une a ras de suelo.
        const xs = [mix2(fa, fb, 0.14), mix2(fa, fb, 0.86)];
        for (const f of xs) { this.tube(w(f), w([f[0], ground]), 1, M.frame); footBar(f[0]); }
        this.tube(w([xs[0][0], ground]), w([xs[1][0], ground]), 0.7, M.frame);
        // Con barra: soportes a la altura de la cabeza, donde descansa la barra.
        if (eq === 'barbell' && sc.a.hand && fr > 0) {
          const hx = sc.a.hand[0] - 5.5, top = sc.a.hand[1] + 2.4;
          for (const z of [-10.5, 10.5]) { this.tube(w([hx, ground], z), w([hx, top], z), 0.85, M.frame); this.tube(w([hx, top + 1.6], z), w([hx + 2.4, top + 1.6], z), 0.6, M.frame); this.tube(w([hx - 3.5, ground], z), w([hx + 3.5, ground], z), 0.8, M.frame); }
        }
      } else {
        // Respaldo inclinado: un tirante desde lo alto hasta el suelo y una pata en el extremo bajo.
        const f = mix2(fa, fb, 0.72), lo = mix2(fa, fb, 0.06), gx = f[0] + (fr > 0 ? -5.5 : 5.5);
        this.tube(w(f), w([gx, ground]), 1, M.frame); footBar(gx);
        if (lo[1] < ground - 2) { this.tube(w(lo), w([lo[0], ground]), 1, M.frame); footBar(lo[0]); this.tube(w([lo[0], ground]), w([gx, ground]), 0.75, M.frame); }
      }
    }
    if (side && sc.seat) {
      const y = j.hip[1] + 4.6, x0 = j.hip[0];
      this.slab(w, [x0 - 4, y], [x0 + 9, y], 3.2, 11.5, 0, M.pad);
      this.tube(w([x0 + 2.5, y + 1.4]), w([x0 + 2.5, ground]), 1.3, M.frame);
      this.tube(w([x0 - 9, ground]), w([x0 + 10.5, ground]), 0.8, M.frame); footBar(x0 + 10.5);
    }
    for (const pr of sc.props ?? []) this.prop(pr, p);
    if (eq === 'cable' && sc.anchor && !kit.has('pulldown')) {
      const ankleFront = !side && sc.load === 'ankle';
      const xs = ankleFront ? [sc.anchor[0]] : side || sc.anchor[0] === 0 ? [(side ? 0 : cx) + sc.anchor[0]] : [cx + sc.anchor[0], cx - sc.anchor[0]];
      // Un cruce de poleas tiene dos columnas, una a cada lado del cuerpo.
      const zs = side ? (sc.anchorZ ? [-sc.anchorZ, sc.anchorZ] : [0]) : [this.farZ * 2.2];
      for (const x of xs) for (const z of zs) {
        const top = Math.min(6, sc.anchor[1] - 3);
        this.box(w([x, (top + FLOOR) / 2], z), 2.6, FLOOR - top, 2.6, M.frame);                                  // columna con la guía del carro
        // Placas del lado de afuera, lejos del cuerpo: hacia el costado en un cruce de poleas, hacia atrás o adelante en el resto.
        const o = side ? (sc.anchorZ ? Z3.clone().multiplyScalar(Math.sign(z) || 1) : X3.clone().multiplyScalar(Math.sign(x - cx) || 1))
          : Math.abs(x - cx) > 0.5 ? X3.clone().multiplyScalar(Math.sign(x - cx)) : Z3.clone().multiplyScalar(Math.sign(this.farZ) || -1);
        this.cableTower(w([x, FLOOR], z), FLOOR - top, o);
        this.box(w([x + (side ? 0 : 0), sc.anchor[1]], z), 3.2, 4.2, 3.2, M.frame);                             // carro de la polea
        this.disc(w([x, sc.anchor[1]], z), 1.9, 1, side ? Z : X, M.steel);
      }
      if (side && sc.anchorZ) for (const x of xs) this.tube(w([x, 4.6], -sc.anchorZ), w([x, 4.6], sc.anchorZ), 0.9, M.frame);
    }
    if (eq === 'smith') this.smith(p, (sc.load ?? 'hand') === 'hip' ? w(add2(j.hip, front2(j.hip, j.sh, true), 5.6)) : mid);
    if (MACH.includes(eq) && side) {
      const st = sc.stack ?? [3.4, 36], tx = st[0] + 3.3;
      // Torre de placas (o poste con discos, en las de palanca), unida al asiento por un larguero.
      if (eq === 'lever') this.horn(tx, FLOOR - (st[1] + 14), 0); else this.tower(tx, 0, 60);
      this.tube(w([tx, ground]), w([j.hip[0] + 4, ground]), 0.8, M.frame);
      // Brazos de la máquina: de su eje a cada mano. Sin eje propio, salen de lo alto de la torre.
      const load0 = sc.load ?? 'hand';
      // (solo sentado o tumbado: de pie, unos brazos hasta las manos no corresponden a ninguna máquina real)
      const pv: V | null = sc.pivot ?? (load0 === 'hand' && !sc.bar && (sc.seat || sc.bench) ? [tx, st[1] + 1.5] : null);
      if (pv) {
        this.tube(w(pv, -ZS - 2), w(pv, ZS + 2), 1, M.frame);
        if (pv[1] < 20) this.tube(w([pv[0], pv[1]]), w([tx, 8]), 1, M.frame);       // eje alto: viga hasta la torre
        if (load0 === 'hand') hands.forEach((h, i) => this.tube(w(pv, (i ? -1 : 1) * (ZS + 1.2)), h, 0.85, M.frame));
      }
    }
    for (const k of kit) this.kit(k, sc, p, eq, hands, mid, up, tf);

    // ---- Carga ----
    const load = sc.load ?? 'hand';
    if (load === 'none') return;
    if (load === 'back') {
      // Disco apoyado sobre la espalda alta (flexiones y plancha lastradas).
      const c = p.sh.clone().lerp(p.hip, 0.38).addScaledVector(tf, -3.9);
      this.disc(c, 4.3, 1.3, tf, M.iron); this.disc(c, 1, 1.5, tf, M.steel); return;
    }
    if (load === 'head' || load === 'nape') {
      // Disco apoyado en la frente (flexión de cuello) o en la nuca (extensión): sigue la inclinación de la cabeza.
      const hu = p.head.clone().sub(p.sh).normalize(), fh = new Vector3(hu.y, -hu.x, 0).multiplyScalar(load === 'head' ? 1 : -1);
      const c = p.head.clone().addScaledVector(fh, 3.9);
      this.disc(c, 4.1, 1.3, fh, M.iron); this.disc(c, 1, 1.5, fh, M.steel); return;
    }
    if (load === 'wheel') { const c = w(j.arms[0].c); this.disc(c, 3.7, 1.6, Z, M.iron); this.tube(c.clone().addScaledVector(Z, -ZS - 1), c.clone().addScaledVector(Z, ZS + 1), 0.5, M.steel); return; }
    if (load === 'rope') { hands.forEach((h, i) => { const k = side ? h.z : 0, a: V = [h.x, FLOOR - h.y]; const m1 = add2(a, [10, 4 + i * 2]), m2: V = [a[0] + 19, FLOOR - 2 - i];
      this.tube(h, w(m1, k), 0.5, M.rope); this.tube(w(m1, k), w(m2, k), 0.5, M.rope); this.ball(w(m1, k), 0.5, M.rope); }); return; }
    if (load === 'ball') {
      // Pelota bajo los pies: apoyada en el suelo, rueda con ellos.
      const f = p.legs[0].c.clone().add(p.legs[1].c).multiplyScalar(0.5), r = 9.2;
      this.ball(new Vector3(f.x + 1, r, 0), r, M.ball); return;
    }
    if (load === 'bandloop') {
      // Banda colgada de la barra que pasa bajo las rodillas o los pies.
      const k = p.legs[0].b.clone().add(p.legs[1].b).multiplyScalar(0.5), top = mid.clone();
      for (const s of [-1, 1]) this.tube(top.clone().addScaledVector(across, s * 1.2), k.clone().addScaledVector(across, s * 3.2).add(new Vector3(0, -1.4, 0)), 0.42, M.band);
      this.tube(k.clone().addScaledVector(across, -3.2).add(new Vector3(0, -1.4, 0)), k.clone().addScaledVector(across, 3.2).add(new Vector3(0, -1.4, 0)), 0.42, M.band);
      return;
    }
    if (load === 'legband') {
      const at = sc.bandAt === 'knee' ? p.legs.map((l) => l.a.clone().lerp(l.b, 0.86)) : p.legs.map((l) => l.c.clone().add(new Vector3(0, 0.8, 0)));
      this.tube(at[0], at[1], 0.42, M.band); return;
    }
    if (load === 'ankle') {
      const l = j.legs[0], n = front2(l.b, l.c), mach = MACH.includes(eq), at = add2(mix2(l.b, l.c, 0.9), n, mach ? 3 : 0);
      if (side) {
        if (mach) { for (const z of [-ZH - 2.2, ZH + 2.2]) this.tube(w(l.b, z), w(at, z), 0.6, M.frame); this.tube(w(at, -ZH - 2.4), w(at, ZH + 2.4), 1.9, M.pad); }
        else this.ball(w(at, ZH + 0.9), 1.6, M.iron);
        if (eq === 'cable' && sc.anchor) this.tube(w(at, ZH + 0.9), w(sc.anchor), 0.3, M.cable);
      } else {
        // De frente: tobillera en la pierna cercana y cable hasta la polea baja.
        const A = p.legs[0].c.clone().add(new Vector3(0, 1.2, 0));
        this.ring(A, 1.6, Y3, M.pad, 2.4);
        if ((eq === 'cable' || eq === 'band') && sc.anchor) this.tube(A, w(sc.anchor, this.farZ * 2.2), eq === 'band' ? 0.42 : 0.3, eq === 'band' ? M.band : M.cable);
      }
      return;
    }
    if (load === 'feet') {
      const l = j.legs[0], u = unit2(l.c, l.d!), push = unit2(j.hip, l.c), c = add2(mix2(l.c, l.d!, 0.5), push, 2.8);
      this.slab(w, add2(c, u, -6.5), add2(c, u, 6.5), 1.8, 19, 0, M.frame);
      for (const z of [-11, 11]) { this.disc(w(add2(add2(c, u, 5), push, 4.4), z), 3.7, 1.4, Z, M.iron); this.disc(w(add2(add2(c, u, 5), push, 4.4), z), 1.1, 1.7, Z, M.steel); }
      return;
    }
    if (load === 'knee') {
      const out = (sc.b.kT ?? 0) > (sc.a.kT ?? 0) ? 1 : -1;
      p.legs.forEach((l, i) => { const x = this.add(BOX, M.pad); x.position.set(l.b.x + (i ? -1 : 1) * out * 3.6, l.b.y + 0.2, l.b.z - 1); x.scale.set(1.7, 5.6, 4.4); });
      return;
    }
    if (load === 'hip') {
      if (eq === 'bodyweight' || eq === 'band') return;
      const c = w(add2(j.hip, front2(j.hip, j.sh, true), 5.6));
      if (eq === 'smith') return;
      if (PLATES.includes(eq) || eq === 'lever') this.plates(c, across, 15.5);
      else if (eq === 'dumbbell') this.dumbbell(c, across);
      else if (eq === 'kettlebell' || eq === 'plate') this.disc(c, 3.6, 1.4, side ? new Vector3(0, 1, 0) : Z, M.iron);
      else this.tube(c.clone().addScaledVector(across, -8), c.clone().addScaledVector(across, 8), 1.4, M.pad);
      return;
    }
    // ---- En las manos ----
    const anchorOf = (h: Vector3): Vector3 | null => {
      if (!sc.anchor) return null;
      if (side) return w(sc.anchor, sc.anchorZ ? (h.z >= 0 ? 1 : -1) * sc.anchorZ : 0);
      if (sc.anchor[0] === 0) return w([cx, sc.anchor[1]], this.farZ * 2.2);
      return w([cx + (h.x >= cx ? 1 : -1) * sc.anchor[0], sc.anchor[1]], this.farZ * 2.2);
    };
    if (sc.bar && !side) this.tube(hands[1].clone().add(new Vector3(-3.6, 0, 0)), hands[0].clone().add(new Vector3(3.6, 0, 0)), 0.55, M.steel);
    if (eq === 'smith') return;
    if (eq === 'trap_bar') { this.hexbar(side ? new Vector3(mid.x, mid.y, 0) : mid, hands, across, side ? X : Z); return; }
    if (PLATES.includes(eq)) {
      if (side) this.plates(new Vector3(mid.x, mid.y, 0), Z, 15.5);
      else if (!sc.bar) this.plates(new Vector3(mid.x, mid.y, mid.z), X, Math.abs(hands[0].x - hands[1].x) / 2 + 9.5);
    } else if (eq === 'dumbbell') {
      for (const h of held) this.dumbbell(h, across);
    } else if (eq === 'kettlebell') {
      for (const h of held) this.kettlebell(h);
    } else if (eq === 'plate' || eq === 'medball') {
      const close = hands[0].distanceTo(hands[1]) < (side ? 2 * ZS + 4 : 9);
      for (const c of close ? [mid] : held) { if (eq === 'plate') { this.disc(c, 4.1, 1.3, side ? X : Z, M.iron); this.disc(c, 1, 1.5, side ? X : Z, M.steel); } else this.ball(c, 4.2, M.ball); }
    } else if (eq === 'cable' || eq === 'band') {
      for (const h of sc.bar && !side ? [mid] : held) {
        const a = anchorOf(h) ?? (eq === 'band' ? new Vector3(h.x, 0.6, h.z) : null);
        if (a) this.tube(a, h, eq === 'band' ? 0.42 : 0.3, eq === 'band' ? M.band : M.cable);
        if (eq === 'cable' && !sc.bar) this.tube(h.clone().addScaledVector(across, -2), h.clone().addScaledVector(across, 2), 0.5, M.steel);     // asa
      }
    } else if (eq === 'landmine') {
      const base = w([64, FLOOR - 1]), dir = mid.clone().sub(base).normalize();
      this.tube(base, mid, 0.6, M.steel); this.disc(base.clone().lerp(mid, 0.84), 3.6, 1.4, dir, M.iron); this.ball(base, 1.7, M.frame);
    } else if (eq === 'suspension') {
      for (const h of hands) {
        const top = sc.anchor && side ? w(sc.anchor) : new Vector3(side ? h.x : cx + (h.x >= cx ? 5 : -5), FLOOR - 3, side ? 0 : -1);
        this.tube(top, h, 0.32, M.band); this.box(h.clone(), 1, 1, 4.4, M.pad, across);
      }
    } else if (MACH.includes(eq)) {
      // Asas: horizontales en los press y remos, verticales en la contractora.
      const ax = sc.handle === 'v' ? UP : across;
      if (sc.seat || sc.bench || sc.bar) for (const h of hands) this.tube(h.clone().addScaledVector(ax, -2.5), h.clone().addScaledVector(ax, 2.5), 0.62, M.steel);
      if (sc.bar && !side && sc.anchor) this.tube(w([cx, sc.anchor[1]], 0.5), mid, 0.3, M.cable);
    }
  }

  private prop(pr: Prop, p: Pose3): void {
    const { w, side } = p, Z = Z3;
    if (pr[0] === 'c') { if (side) this.disc(w([pr[1], pr[2]]), pr[3], 10.5, Z, M.pad); else this.ball(w([pr[1], pr[2]]), pr[3], M.pad); return; }
    if (pr[0] === 'r') { const b = this.add(BOX, M.pad); b.position.copy(w([pr[1] + pr[3] / 2, pr[2] + pr[4] / 2])); b.scale.set(pr[3], pr[4], side ? 11 : 6); return; }
    if (pr[0] === 'k') {
      // Banco plano con patas.
      const [, x0, x1, top, zc = 0, dp = 11.5] = pr;
      this.box(w([(x0 + x1) / 2, top + 1.7], zc), x1 - x0, 3.4, dp, M.pad);
      const fy = top + 4.2;
      this.tube(w([x0 + 2.5, fy], zc), w([x1 - 2.5, fy], zc), 0.95, M.frame);
      for (const x of [x0 + 3.5, x1 - 3.5]) { this.tube(w([x, fy], zc), w([x, FLOOR - 0.7], zc), 0.95, M.frame); this.tube(w([x, FLOOR - 0.7], zc - dp * 0.55), w([x, FLOOR - 0.7], zc + dp * 0.55), 0.8, M.frame); }
      return;
    }
    if (pr[0] === 'b') { this.ball(w([pr[1], pr[2]]), pr[3], M.ball); return; }
    if (pr[0] === 'p') {
      const [, x1, y1, x2, y2, th, dp = 11.5, zc = 0, legs = 0] = pr;
      this.slab(w, [x1, y1], [x2, y2], th, dp, zc, M.pad);
      if (legs) {
        // Larguero bajo la almohadilla y dos patas hasta el suelo, con su pie transversal.
        const u = unit2([x1, y1], [x2, y2]); let n: V = [-u[1], u[0]]; if (n[1] < 0) n = [-n[0], -n[1]];
        const a = add2([x1, y1], n, th / 2 + 1.1), b = add2([x2, y2], n, th / 2 + 1.1), zs = side ? [zc - dp * 0.3, zc + dp * 0.3] : [zc];
        for (const z of zs) this.tube(w(mix2(a, b, 0.05), z), w(mix2(a, b, 0.95), z), 0.8, M.frame);
        for (const t of [0.16, 0.84]) {
          const f = mix2(a, b, t); if (f[1] > FLOOR - 2) continue;
          for (const z of zs) this.tube(w(f, z), w([f[0], FLOOR - 0.7], z), 0.95, M.frame);
          this.tube(w([f[0], FLOOR - 0.7], zc - dp * 0.55), w([f[0], FLOOR - 0.7], zc + dp * 0.55), 0.8, M.frame);
        }
      }
      return;
    }
    // Pared: de suelo a techo, también con la figura invertida (parada de manos).
    if (pr[0] === 'w') { this.box(new Vector3(pr[1] - 1.2, FLOOR / 2, 0), 2.4, FLOOR, side ? 44 : 2.4, M.wall); return; }
    const a: V = [pr[1], pr[2]], b: V = [pr[3], pr[4]], th = pr[5] ?? 2, flat = Math.abs(a[1] - b[1]) < 0.01, upright = Math.abs(a[0] - b[0]) < 0.01;
    // Barra alta (dominadas, colgarse): con sus dos parantes hasta el suelo, como una estación de dominadas.
    const high = flat && a[1] < 22 && th < 2.9;
    if (!side) {
      if (th >= 2.9) this.slab(w, a, b, th, 5.5, 2, M.pad);
      else { this.tube(w(a), w(b), th * 0.42, M.steel); if (high) for (const x of [a[0], b[0]]) { this.tube(w([x, a[1] - 1]), w([x, FLOOR]), 1.05, M.frame); this.tube(w([x, FLOOR - 0.7], -9), w([x, FLOOR - 0.7], 9), 0.9, M.frame); } }
      return;
    }
    if (upright) this.tube(w(a), w(b), th * 0.45, M.frame);
    else if (high) {
      const xm = mix2(a, b, 0.5)[0];
      this.tube(w([xm, a[1]], -13), w([xm, a[1]], 13), th * 0.4, M.steel);
      for (const z of [-13, 13]) { this.tube(w([xm, a[1] - 1], z), w([xm, FLOOR], z), 1.05, M.frame); this.tube(w([xm - 9, FLOOR - 0.7], z), w([xm + 9, FLOOR - 0.7], z), 0.9, M.frame); }
    }
    else if (flat && th < 2.4) for (const z of [-ZS - 0.4, ZS + 0.4]) { this.tube(w(a, z), w(b, z), th * 0.42, M.steel); this.tube(w(b, z), w([b[0], FLOOR], z), 0.9, M.frame); } // barras paralelas con sus patas
    else this.slab(w, a, b, th, 10.5, 0, M.pad);
  }

  /** Equipos propios de algunos ejercicios, armados alrededor de la postura. */
  private kit(k: Kit, sc: Scene, p: Pose3, eq: Equipment, hands: Vector3[], mid: Vector3, up: Vector3, tf: Vector3): void {
    const { side, w } = p, across = p.right.clone().negate().normalize(), cx = p.hip.x;
    const knees = p.legs.map((l) => l.b), ankles = p.legs.map((l) => l.c), sh = p.arms.map((l) => l.a), el = p.arms.map((l) => l.b);
    const kneeMid = knees[0].clone().add(knees[1]).multiplyScalar(0.5);
    switch (k) {
      case 'pulldown': case 'lever_pull': {
        // Estación de jalón: torre delante del cuerpo, viga alta hasta la polea sobre la barra, asiento y rodillo sobre los muslos.
        const tz = p.hip.z + 15;
        this.tower(cx, tz, 63, true);
        if (k === 'pulldown') {
          this.box(new Vector3(cx, 62, (tz + mid.z) / 2), 3, 3, tz - mid.z + 2, M.frame);
          this.disc(new Vector3(cx, 60, mid.z), 2.1, 1.1, X3, M.steel);
          this.tube(new Vector3(cx, 59, mid.z), sc.one ? hands[0] : mid, 0.3, M.cable);
        } else {
          // De palanca: dos brazos que bajan desde un eje alto y adelantado hasta las asas.
          const pv = new Vector3(cx, 61, tz - 3);
          this.tube(pv.clone().addScaledVector(X3, -9), pv.clone().addScaledVector(X3, 9), 1.1, M.frame);
          hands.forEach((h) => { const s = Math.sign(h.x - cx) || 1, a = pv.clone().addScaledVector(X3, s * 7); this.tube(a, h, 0.9, M.frame); this.tube(h.clone().add(new Vector3(0, -2.2, 0)), h.clone().add(new Vector3(0, 2.2, 0)), 0.6, M.steel); this.disc(a.clone().add(new Vector3(s * 2.5, 0, 2)), 4.2, 1.4, X3, M.iron); });
        }
        const seatY = p.hip.y - 4.2;
        this.tube(new Vector3(cx, seatY, p.hip.z + 1), new Vector3(cx, 0, p.hip.z + 1), 1.2, M.frame);
        this.tube(new Vector3(cx, 0.7, p.hip.z + 1), new Vector3(cx, 0.7, tz), 0.9, M.frame);
        const kp = kneeMid.clone().add(new Vector3(0, 2.6, -2.4));
        this.tube(kp.clone().addScaledVector(X3, -7.5), kp.clone().addScaledVector(X3, 7.5), 1.5, M.pad);
        this.tube(kp, new Vector3(cx, kp.y, tz - 4), 0.8, M.frame);
        break;
      }
      case 'calf_stand': {
        // Gemelo de pie en máquina: almohadillas sobre los hombros, yugo y guía vertical detrás.
        const gx = p.hip.x + 9;
        for (const s of sh) this.box(s.clone().add(new Vector3(0, 2.4, 0)), 4.6, 2.2, 3.6, M.pad);
        const yk = sh.map((s) => s.clone().add(new Vector3(-0.6, 4, 0)));
        this.tube(yk[0], yk[1], 0.9, M.frame);
        for (const s of yk) this.tube(s, new Vector3(gx, s.y, s.z), 0.8, M.frame);
        for (const z of [-6, 6]) this.tube(new Vector3(gx, 0, z), new Vector3(gx, 62, z), 1.1, M.frame);
        this.tube(new Vector3(gx, 62, -6), new Vector3(gx, 62, 6), 1, M.frame);
        this.tower(gx + 7, 0, 62);
        break;
      }
      case 'lat_machine': {
        // Vuelos laterales en máquina: almohadillas por fuera de los brazos, palancas que giran detrás del hombro, respaldo y torre.
        p.arms.forEach((l, i) => {
          const a = l.a.clone().lerp(l.b, 0.55), b = l.b.clone().lerp(l.c, 0.12), out = l.b.clone().sub(p.sh).setY(0).normalize().multiplyScalar(1.7);
          this.tube(a.clone().add(out), b.clone().add(out), 1.5, M.pad);
          const pv = sh[i].clone().addScaledVector(tf, -4.5).add(new Vector3(0, 1.5, 0));
          this.tube(pv, a.clone().lerp(b, 0.5).add(out).addScaledVector(tf, -1.6), 0.7, M.frame);
          this.ball(pv, 1.2, M.frame);
        });
        this.box(p.hip.clone().lerp(p.sh, 0.5).addScaledVector(tf, -4.6), 12, ANAT.T + 3, 2.4, M.pad, across, up);
        this.tower(cx, p.hip.z - 15, 60, true);
        this.tube(new Vector3(cx, p.hip.y - 4, p.hip.z - 4), new Vector3(cx, 0, p.hip.z - 4), 1.2, M.frame);
        break;
      }
      case 'abd_machine': {
        // Abductores y aductores: respaldo, brazos de las almohadillas hasta su eje bajo el asiento, torre detrás.
        this.box(p.hip.clone().lerp(p.sh, 0.55).addScaledVector(tf, -4.8), 12, ANAT.T + 2, 2.4, M.pad, across, up);
        for (const kn of knees) this.tube(kn.clone().add(new Vector3(0, -2.5, -1)), new Vector3(kn.x, p.hip.y - 6, p.hip.z + 3), 0.8, M.frame);
        this.tube(new Vector3(cx, p.hip.y - 6, p.hip.z + 3), new Vector3(cx, 0, p.hip.z + 3), 1.2, M.frame);
        this.box(new Vector3(cx, 0.6, p.hip.z), 16, 1.2, 14, M.frame);
        this.tower(cx, p.hip.z - 16, 58, true);
        break;
      }
      case 'sandbag': {
        const L = Math.max(10, hands[0].distanceTo(hands[1]) + 5), c = mid.clone().add(new Vector3(0, -0.4, 0)).addScaledVector(tf, 1.2);
        this.tube(c.clone().addScaledVector(across, -L / 2), c.clone().addScaledVector(across, L / 2), 2.8, M.canvas);
        for (const s of [-1, 1]) this.ball(c.clone().addScaledVector(across, (s * L) / 2), 2.8, M.canvas);
        break;
      }
      case 'sandbag_shoulder': {
        const c = sh[0].clone().add(new Vector3(0, 3, 0)).addScaledVector(tf, -0.5);
        this.tube(c.clone().addScaledVector(tf, -5), c.clone().addScaledVector(tf, 5), 2.8, M.canvas);
        for (const s of [-1, 1]) this.ball(c.clone().addScaledVector(tf, s * 5), 2.8, M.canvas);
        break;
      }
      case 'yoke': {
        // Yugo: travesaño sobre los trapecios y dos parantes hasta el suelo con sus discos.
        const c = p.sh.clone().add(new Vector3(0, 2.4, 0)).addScaledVector(tf, -1.8);
        this.tube(c.clone().addScaledVector(across, -14), c.clone().addScaledVector(across, 14), 0.9, M.frame);
        for (const s of [-1, 1]) {
          const t = c.clone().addScaledVector(across, s * 14);
          this.tube(t.clone().add(new Vector3(0, 6, 0)), new Vector3(t.x, 1.5, t.z), 1.1, M.frame);
          this.disc(new Vector3(t.x, 5, t.z).addScaledVector(across, s * 2.4), 4.4, 1.5, across, M.iron);
        }
        break;
      }
      case 'tire': case 'hammer': {
        // Neumático en el suelo delante (o inclinado al darlo vuelta); el mazo va de las manos a su cabeza.
        if (k === 'tire') {
          const tilt = clamp01((mid.y - 4) / 22) * 1.2, dir = new Vector3(Math.cos(tilt), Math.sin(tilt), 0), c = new Vector3(mid.x, Math.max(2.6, mid.y), 0).addScaledVector(dir, 11);
          const axis = new Vector3(-Math.sin(tilt), Math.cos(tilt), 0);
          this.ring(c, 10, axis, M.rubber, 1.3); this.disc(c, 6.6, 1.4, axis, M.iron);
        } else {
          const d = mid.clone().sub(p.sh.clone().lerp(p.hip, 0.2)).normalize(), head = mid.clone().addScaledVector(d, 17);
          this.tube(mid.clone().addScaledVector(d, -2), head, 0.55, M.wood);
          this.box(head, 2.6, 2.6, 6, M.iron, d, across);
          const tc = new Vector3(p.hip.x + 24, 2.6, 0); this.ring(tc, 10, Y3, M.rubber, 1.3); this.disc(tc, 6.6, 1.4, Y3, M.iron);
        }
        break;
      }
      case 'jumprope': {
        const f = ankles[0].clone().add(ankles[1]).multiplyScalar(0.5);
        const lo = [new Vector3(f.x + 5, 0.5, hands[0].z), new Vector3(f.x + 5, 0.5, hands[1].z)];
        hands.forEach((h, i) => { this.tube(h.clone().add(new Vector3(0, -1.8, 0)), h.clone().add(new Vector3(0, 1.8, 0)), 0.55, M.pad); this.tube(h.clone().add(new Vector3(0, -1.6, 0)), lo[i], 0.22, M.rope); });
        this.tube(lo[0], lo[1], 0.22, M.rope);
        break;
      }
      case 'roller': {
        this.tube(hands[1].clone().addScaledVector(across, -3), hands[0].clone().addScaledVector(across, 3), 0.95, M.pad);
        const end = new Vector3(mid.x, Math.max(4, mid.y - 20), mid.z);
        this.tube(mid, end, 0.2, M.rope); this.disc(end.clone().add(new Vector3(0, -1, 0)), 3.2, 1.2, across, M.iron);
        break;
      }
      case 'pinch':
        for (const h of hands) for (const s of [-0.7, 0.7]) this.disc(h.clone().addScaledVector(across, s).add(new Vector3(0, -1.2, 0)), 3.6, 0.9, across, M.iron);
        break;
      case 'pins': {
        // Tirón desde soportes: la barra parte apoyada en los pines de un rack.
        const r = this.ref?.mid0 ?? mid;
        for (const z of [-17.5, 17.5]) {
          for (const dx of [-7, 7]) this.box(new Vector3(r.x + dx, 31, z), 1.9, 62, 1.9, M.frame);
          this.tube(new Vector3(r.x - 9, r.y - 1.3, z * 0.94), new Vector3(r.x + 9, r.y - 1.3, z * 0.94), 0.7, M.steel);
          this.tube(new Vector3(r.x - 9, 0.8, z), new Vector3(r.x + 9, 0.8, z), 0.9, M.frame);
        }
        break;
      }
      case 'sled_rope': {
        const sx = p.hip.x + 34;
        this.box(new Vector3(sx, 0.8, 0), 12, 1.6, 9, M.frame); this.tube(new Vector3(sx - 2, 1.6, 0), new Vector3(sx - 2, 11, 0), 1, M.frame);
        this.disc(new Vector3(sx + 2, 4, 0), 4.2, 1.4, Y3, M.iron); this.disc(new Vector3(sx + 2, 5.6, 0), 4.2, 1.4, Y3, M.iron);
        this.tube(mid, new Vector3(sx - 6, 1.4, 0), 0.45, M.rope);
        break;
      }
      case 'rope': {
        const x = (hands[0].x + hands[1].x) / 2;
        this.tube(new Vector3(x, 0, 0), new Vector3(x, 67, 0), 0.75, M.rope); this.tube(new Vector3(x - 8, 67, 0), new Vector3(x + 8, 67, 0), 1, M.frame);
        break;
      }
      case 'rings':
        for (const h of hands) { this.ring(h.clone(), 1.7, side ? X3 : Z3, M.pad, 1.6); this.tube(h.clone().add(new Vector3(0, 1.7, 0)), new Vector3(h.x, 67, h.z), 0.3, M.band); }
        break;
      case 'band_knees': {
        // Sentadilla española: banda detrás de las rodillas atada a un poste adelante.
        const post = new Vector3(p.hip.x + 24, 0, 0);
        this.tube(post, post.clone().setY(34), 1.2, M.frame); this.box(post.clone().setY(0.6), 8, 1.2, 8, M.frame);
        for (const kn of knees) this.tube(kn.clone().add(new Vector3(-1.6, 0, 0)), new Vector3(post.x, kn.y + 1, 0), 0.42, M.band);
        break;
      }
      case 'assist_pad': {
        // Máquina de asistencia: plataforma bajo las rodillas y su palanca hasta la torre.
        const c = kneeMid.clone().add(new Vector3(0, -1.6, -1.5));
        this.box(c, 12, 1.6, 6, M.pad); this.tube(c.clone().add(new Vector3(0, -0.8, 0)), new Vector3(cx, c.y - 2, p.hip.z - 13), 0.9, M.frame);
        this.tower(cx, p.hip.z - 17, 63, true);
        break;
      }
      case 'neck_pad': {
        const hd = p.head.clone(), fwd = hd.clone().sub(p.sh).normalize(), front = tf.clone();
        const pad = hd.clone().addScaledVector(front, 3.8);
        this.box(pad, 2.2, 4.4, 5.6, M.pad, front, fwd);
        const pv = p.sh.clone().addScaledVector(front, 7).add(new Vector3(0, 1.5, 0));
        this.tube(pad.clone().addScaledVector(front, 1.2), pv, 0.8, M.frame); this.tube(pv.clone().addScaledVector(across, -4), pv.clone().addScaledVector(across, 4), 0.9, M.frame);
        break;
      }
      case 'back_pad': {
        // Extensión lumbar sentado: almohadilla tras la espalda alta y su palanca hasta un eje a la altura de la cadera.
        const pad = p.sh.clone().addScaledVector(up, -2.5).addScaledVector(tf, -3.8);
        this.box(pad, 2.4, 6, 11, M.pad, tf, up);
        const pv = p.hip.clone().addScaledVector(tf, -6).add(new Vector3(0, 1, 0));
        this.tube(pad.clone().addScaledVector(tf, -1.2), pv, 0.9, M.frame); this.tube(pv.clone().addScaledVector(across, -6), pv.clone().addScaledVector(across, 6), 1, M.frame);
        break;
      }
      case 'vrails': {
        const f = ankles[0].clone().add(ankles[1]).multiplyScalar(0.5);
        for (const z of [-12, 12]) { this.box(new Vector3(f.x + 3, 33, z), 2, 66, 2, M.frame); this.box(new Vector3(f.x + 3, 0.6, z), 10, 1.2, 4, M.frame); }
        this.tube(new Vector3(f.x + 3, 66, -12), new Vector3(f.x + 3, 66, 12), 1, M.frame);
        break;
      }
      case 'wedge':
        for (const a of ankles) this.box(new Vector3(a.x - 1.5, 0.9, a.z), 7, 1.8, 4.2, M.pad, new Vector3(1, -0.26, 0));
        break;
      case 'captain': {
        // Silla romana: respaldo, apoyos para los antebrazos con sus asas y cuatro patas.
        const back = p.hip.clone().lerp(p.sh, 0.5).addScaledVector(tf, -4);
        this.box(back, 2.4, ANAT.T + 4, 11, M.pad, tf, up);
        for (const i of [0, 1]) {
          const e = el[i], s = Math.sign(e.z) || (i ? -1 : 1), z = e.z + s * 0.6;
          this.box(new Vector3((e.x + hands[i].x) / 2, e.y - 1.6, z), Math.abs(hands[i].x - e.x) + 4, 1.6, 3.4, M.pad);
          this.tube(new Vector3(hands[i].x + 1.6, e.y - 1, z), new Vector3(hands[i].x + 1.6, e.y + 3.5, z), 0.6, M.steel);
          for (const x of [back.x - 1, hands[i].x + 2]) this.tube(new Vector3(x, e.y - 2.4, z + s * 1.5), new Vector3(x, 0, z + s * 1.5), 0.9, M.frame);
        }
        break;
      }
      case 'ghd': {
        // GHD: almohadilla bajo la cadera, rodillos en los tobillos y bastidor.
        const pad = p.hip.clone().addScaledVector(tf, side ? 3.4 : 0).add(new Vector3(-2, -3.6, 0));
        this.box(pad, 9, 3.2, 11, M.pad);
        const an = ankles[0].clone().add(ankles[1]).multiplyScalar(0.5);
        for (const dy of [-1.8, 1.8]) this.tube(new Vector3(an.x + 0.4, an.y + dy, -6), new Vector3(an.x + 0.4, an.y + dy, 6), 1.4, M.pad);
        this.tube(new Vector3(an.x + 3, an.y - 3, 0), new Vector3(pad.x, pad.y - 2, 0), 1, M.frame);
        for (const x of [pad.x, an.x + 3]) { this.tube(new Vector3(x, Math.min(pad.y, an.y) - 2.5, 0), new Vector3(x, 0, 0), 1.1, M.frame); this.tube(new Vector3(x, 0.8, -7), new Vector3(x, 0.8, 7), 0.9, M.frame); }
        break;
      }
      case 'hooks': {
        // Rodillos que sujetan las piernas (banco declinado).
        const an = ankles[0].clone().add(ankles[1]).multiplyScalar(0.5), kn = kneeMid;
        for (const c of [an.clone().add(new Vector3(0.6, 1.9, 0)), kn.clone().add(new Vector3(2.6, -2.2, 0))]) this.tube(new Vector3(c.x, c.y, -6), new Vector3(c.x, c.y, 6), 1.35, M.pad);
        this.tube(an.clone().setZ(0), kn.clone().add(new Vector3(2.6, -2.2, 0)).setZ(0), 0.8, M.frame);
        break;
      }
      case 'tri_pad': {
        // Apoyo de brazos (tríceps en máquina, predicador): almohadilla bajo los brazos.
        const A = p.arms[0], u = A.b.clone().sub(A.a).normalize(), n = new Vector3(-u.y, u.x, 0).multiplyScalar(u.x >= 0 ? -1 : 1);
        const c = A.a.clone().lerp(A.b, 0.62).addScaledVector(n, 2.3).setZ(0);
        this.box(c, ANAT.UA * 0.9, 2.2, 13, M.pad, u, n);
        this.tube(c.clone().addScaledVector(n, 1.6), new Vector3(c.x, 0, 0), 1.1, M.frame);
        break;
      }
      case 'shrug_machine': {
        // Encogimientos en máquina de discos: asas a los lados, palancas hacia un eje bajo y detrás, con discos.
        hands.forEach((h) => {
          const s = Math.sign(h.x - cx) || 1, pv = new Vector3(h.x + s * 2.5, 9, h.z - 12);
          this.tube(h.clone().add(new Vector3(0, -2, 0)), h.clone().add(new Vector3(0, 2, 0)), 0.6, M.steel);
          this.tube(h, pv, 0.9, M.frame); this.tube(pv, new Vector3(pv.x, 0, pv.z), 1.1, M.frame);
          this.disc(h.clone().lerp(pv, 0.6).add(new Vector3(s * 2.2, 0, 0)), 4.3, 1.4, X3, M.iron);
        });
        break;
      }
      case 'box_front': {
        const f = ankles[0].clone().add(ankles[1]).multiplyScalar(0.5);
        this.box(new Vector3(f.x + 13, 8.5, 0), 12, 17, 14, M.pad);
        break;
      }
      case 'gripper':
        this.tube(hands[0].clone().add(new Vector3(0, -2, 0)), hands[0].clone().add(new Vector3(0, 2, 0)), 0.5, M.steel);
        break;
      case 'ankle_cable': {
        // Polea baja a un costado y tobillera en la pierna que trabaja.
        const an = sc.anchor ?? [cx - 18, 64], tx = an[0], tz = -6, A = p.legs[0].c.clone().add(new Vector3(0, 1.2, 0));
        this.tower(tx, tz - 5, 60, true);
        this.disc(new Vector3(tx, FLOOR - an[1], tz), 1.9, 1, X3, M.steel);
        this.ring(A, 1.6, Y3, M.pad, 2.4);
        this.tube(A, new Vector3(tx, FLOOR - an[1], tz), eq === 'band' ? 0.42 : 0.3, eq === 'band' ? M.band : M.cable);
        break;
      }
      case 'foot_straps':
        for (const a of ankles) { this.tube(a.clone().add(new Vector3(0, 1, 0)), new Vector3(a.x + 4, 67, 0), 0.32, M.band); this.ring(a.clone(), 1.5, Y3, M.pad, 2); }
        break;
      case 'hyper': {
        // Banco de hiperextensión a 45°: almohadilla bajo la parte alta de los muslos, rodillo tras los tobillos,
        // plataforma bajo los pies, viga diagonal y patas.
        const hp = p.hip.clone().setZ(0), kn = kneeMid.clone().setZ(0), an = ankles[0].clone().add(ankles[1]).multiplyScalar(0.5).setZ(0);
        const u = kn.clone().sub(hp).normalize(), n = new Vector3(-u.y, u.x, 0);            // muslo y su frente
        const s = an.clone().sub(kn).normalize(), ns = new Vector3(-s.y, s.x, 0);           // tibia y su frente
        const pad = hp.clone().addScaledVector(u, 4.4).addScaledVector(n, 4.3);
        this.box(pad, 8.5, 3, 9.6, M.pad, u, n);
        const roll = an.clone().addScaledVector(s, -1.6).addScaledVector(ns, -3);
        this.tube(roll.clone().setZ(-5.2), roll.clone().setZ(5.2), 1.5, M.pad);
        const plat = an.clone().addScaledVector(s, 2.5).addScaledVector(ns, 1.6);
        this.box(plat, 1.2, 7.4, 12.5, M.frame, s, ns);
        const lo = plat.clone().addScaledVector(s, 1.2), hi = pad.clone().addScaledVector(n, 2.3);
        this.tube(lo, hi, 1.1, M.frame);
        this.tube(roll, lo.clone().lerp(hi, 0.12), 0.8, M.frame);
        for (const q of [lo, hi]) { this.tube(q, new Vector3(q.x, 0, 0), 1.1, M.frame); this.tube(new Vector3(q.x, 0.8, -7.5), new Vector3(q.x, 0.8, 7.5), 0.9, M.frame); }
        break;
      }
      case 'rotary': {
        // Rotación de tronco en máquina: almohadilla contra el pecho con asas a los lados, columna al suelo, asiento giratorio y torre detrás.
        const chest = p.sh.clone().lerp(p.hip, 0.24).addScaledVector(tf, 5.4);
        this.box(chest, 10.5, 8.5, 2.8, M.pad, across, up);
        for (const s of [-1, 1]) {
          const h = chest.clone().addScaledVector(across, s * 6.4).addScaledVector(tf, 1.6);
          this.tube(h.clone().addScaledVector(up, -4.2), h.clone().addScaledVector(up, 4.2), 0.6, M.steel);
        }
        const col = chest.clone().addScaledVector(tf, 3.2);
        this.tube(col, new Vector3(col.x, 0, col.z), 1.3, M.frame);
        this.box(new Vector3(cx, 0.6, (p.hip.z + col.z) / 2), 14, 1.2, Math.abs(col.z - p.hip.z) + 16, M.frame);
        this.disc(new Vector3(cx, p.hip.y - 5.6, p.hip.z), 6.5, 1.2, Y3, M.frame);
        this.tube(new Vector3(cx, p.hip.y - 5.6, p.hip.z), new Vector3(cx, 0, p.hip.z), 1.3, M.frame);
        this.tower(cx + 16, p.hip.z - 12, 58, true);
        break;
      }
    }
  }
}

// ---------- escenario ----------
let rig: { renderer: WebGLRenderer; scene: Stage3; camera: PerspectiveCamera; key: DirectionalLight; rim: DirectionalLight; floor: Mesh; size: number } | null = null;
function stage() {
  if (rig) return rig;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap; renderer.setClearColor(0x000000, 0);
  const scene = new Stage3();
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.16; pm.dispose();
  scene.add(new HemisphereLight(0xd6e0ff, 0x1c120c, 0.3));
  const key = new DirectionalLight(0xfff4ea, 2.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.5; key.shadow.radius = 5;
  const rim = new DirectionalLight(0xffb27a, 1.6);
  scene.add(key, key.target, rim, rim.target);
  const floor = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity: 0.42 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.25; floor.receiveShadow = true; scene.add(floor);
  rig = { renderer, scene, camera: new PerspectiveCamera(22, 1, 1, 2000), key, rim, floor, size: 0 };
  return rig;
}

/** Carga el modelo anatómico de la figura. Hay que esperarlo antes de crear o dibujar figuras. */
export const prepare = (figure: Figure): Promise<unknown> => Anatomy.load(figure);

/** Una figura lista para dibujarse en cualquier punto del movimiento. */
export class Figure3D {
  private gear = new Gear(); private body: Anatomy;
  private center = new Vector3(); private radius = 40;
  private a: Pose; private b: Pose;
  constructor(private ex: FigureEx, private sc: Scene, both: boolean, figure: Figure = 'male') {
    this.body = Anatomy.get(figure);
    // El tronco anatómico es más corto que el del pictograma. Colgado de una barra se conserva la altura de los
    // hombros; apoyado en el suelo o en un asiento, la de la cadera.
    const hang = sc.floor === false, k = DIM.T - ANAT.T;
    const fix = (p: Pose): Pose => (hang ? { ...p, hip: [p.hip[0] + Math.sin((p.lean * Math.PI) / 180) * k, p.hip[1] - Math.cos((p.lean * Math.PI) / 180) * k] } : p);
    this.a = fix(sc.a); this.b = fix(sc.b);
    // Lo que no se mueve con el cuerpo (guías de la Smith, pines del rack) se ubica con el agarre al inicio y al final.
    const midAt = (t: number) => { const q = lift(sc, solve(sc.view, this.a, this.b, t, ANAT), t, this.fist()); const h = q.arms.map((l) => l.g ?? l.c); return h[0].clone().add(h[1]).multiplyScalar(0.5); };
    this.gear.ref = { mid0: midAt(0), mid1: midAt(1) };
    // Encuadre fijo: lo que ocupa la figura en la postura final (y en la inicial si se va a animar).
    const box = new Box3();
    for (const t of both ? [0, 1] : [1]) {
      const p = this.set(t), body = new Box3();
      for (const q of [p.hip, p.sh, p.head, ...p.arms.flatMap((l) => [l.a, l.b, l.c]), ...p.legs.flatMap((l) => [l.a, l.b, l.c, l.d!])]) body.expandByPoint(q);
      body.expandByPoint(p.head.clone().addScaledVector(p.head.clone().sub(p.sh).normalize(), 3.4)); body.expandByScalar(3.2);
      this.gear.group.updateMatrixWorld(true);
      const g = new Box3().setFromObject(this.gear.group);
      // Los implementos amplían el encuadre, pero con tope: una torre de placas lejana no debe encoger la figura.
      if (!g.isEmpty()) { const lim = body.clone().expandByScalar(8); g.min.max(lim.min); g.max.min(lim.max); body.union(g); }
      box.union(body);
    }
    const s = box.getBoundingSphere(new Sphere()); this.center.copy(s.center); this.radius = s.radius;
  }
  private fist() { return (this.sc.load ?? 'hand') === 'hand' && !(this.ex.equipment === 'bodyweight' && !this.sc.props?.length && !this.sc.kit?.length); }
  /** El músculo principal (o la porción marcada) está en la cara posterior: la cámara rodea la figura para mostrarlo. */
  private back() { return BACK.includes(this.ex.primary) || focusFromBack(focusMode(this.ex.primary, this.ex.focus)); }
  private set(t: number): Pose3 { this.gear.farZ = this.back() ? 3.2 : -2.8; const fist = this.fist(); const p = lift(this.sc, solve(this.sc.view, this.a, this.b, t, ANAT), t, fist); p.fist = fist; p.grip = this.sc.handle === 'v' ? UP : p.right; p.supine = this.ex.primary === 'biceps'; this.body.roles(this.ex); this.body.pose(p); this.gear.build(this.sc, p, this.ex.equipment); return p; }

  /** Dibuja el instante `t` (0 inicio, 1 final) y devuelve el lienzo WebGL, del tamaño pedido. */
  draw(t: number, px: number, cam: { az?: number; el?: number; zoom?: number; lift?: number } = {}): HTMLCanvasElement {
    const r = stage();
    if (r.size !== px) { r.renderer.setSize(px, px, false); r.size = px; }
    this.set(t);
    // Si el músculo principal está en la cara posterior, la cámara rodea la figura para mostrarlo.
    const side = this.sc.view === 'side', back = this.back();
    // Encuadre propio de la escena; con `back`, otro para cuando el músculo principal está en la cara posterior.
    const own = back && this.sc.cam?.back ? this.sc.cam.back : this.sc.cam;
    const az = cam.az ?? own?.az ?? (side ? (back ? -0.66 : 0.56) : (back ? Math.PI + 0.34 : -0.34)), el = cam.el ?? own?.el ?? (side ? 0.22 : 0.16);
    const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const dist = (this.radius * 0.9) / Math.sin((r.camera.fov * Math.PI) / 360) / (cam.zoom ?? 1);
    const eye = this.center.clone(); eye.y += (cam.lift ?? 0) * this.radius;
    r.camera.position.copy(eye).addScaledVector(dir, dist); r.camera.lookAt(eye); r.camera.near = Math.max(1, dist - this.radius * 3); r.camera.far = dist + this.radius * 3; r.camera.updateProjectionMatrix();
    const left = new Vector3().crossVectors(UP, dir).normalize();
    r.key.position.copy(this.center).addScaledVector(dir, 60).addScaledVector(left, 46).addScaledVector(UP, 95); r.key.target.position.copy(this.center);
    const sc = r.key.shadow.camera; sc.left = sc.bottom = -this.radius * 1.5; sc.right = sc.top = this.radius * 1.5; sc.near = 10; sc.far = 400; sc.updateProjectionMatrix();
    r.rim.position.copy(this.center).addScaledVector(dir, -70).addScaledVector(left, -50).addScaledVector(UP, 40); r.rim.target.position.copy(this.center);
    r.floor.visible = this.sc.floor !== false;
    r.scene.add(this.body.group, this.gear.group); r.renderer.render(r.scene, r.camera); r.scene.remove(this.body.group, this.gear.group);
    return r.renderer.domElement;
  }
  dispose() { /* la geometría del cuerpo es compartida */ }
}

/** Miniatura: la postura característica, como imagen con fondo transparente. */
export function renderThumb(ex: FigureEx, sc: Scene, px = 192, figure: Figure = 'male'): string {
  return new Figure3D(ex, sc, false, figure).draw(1, px).toDataURL('image/webp', 0.92);
}
