// Escenas de los iconos de ejercicio: postura inicial (a) y postura característica (b) de cada patrón de movimiento.
// La clave es el patrón; el sufijo indica la variante según el implemento: @m máquina, @c polea o banda, @b peso corporal o suspensión.
import type { Equipment, ExType, Muscle } from '../../domain/types';
import type { Pose, V, View } from './rig';

/**
 * Mobiliario fijo, en coordenadas del pictograma: l línea o barra (x1 y1 x2 y2 grosor), r caja (x y ancho alto),
 * c rodillo, k banco plano con patas (x inicial, x final, altura de la colchoneta, profundidad z del centro, fondo),
 * b pelota apoyada en el suelo (x, y del centro, radio), p almohadilla entre dos puntos (grosor, fondo, z, 1 = con patas), w pared (x).
 */
export type Prop = ['l', number, number, number, number, number?] | ['r', number, number, number, number] | ['c', number, number, number]
  | ['k', number, number, number, number?, number?] | ['b', number, number, number] | ['p', number, number, number, number, number, number?, number?, number?] | ['w', number];
/** Equipos armados en 3D alrededor de la postura (ver render3d.ts). */
export type Kit = 'pulldown' | 'lever_pull' | 'calf_stand' | 'lat_machine' | 'abd_machine' | 'sandbag' | 'sandbag_shoulder' | 'yoke' | 'tire' | 'hammer'
  | 'jumprope' | 'roller' | 'pinch' | 'pins' | 'sled_rope' | 'rope' | 'rings' | 'band_knees' | 'assist_pad' | 'neck_pad' | 'back_pad' | 'vrails'
  | 'wedge' | 'captain' | 'ghd' | 'hooks' | 'tri_pad' | 'shrug_machine' | 'hyper' | 'box_front' | 'gripper' | 'ankle_cable' | 'foot_straps' | 'rotary';
export interface Scene {
  view: View; a: Pose; b: Pose;
  props?: Prop[];
  /** Respaldo o banco tras la espalda (o bajo el pecho, `front`); asiento bajo la cadera; línea de suelo. */
  bench?: boolean | 'front'; seat?: boolean; floor?: boolean;
  /** Equipos propios del ejercicio. */
  kit?: Kit[];
  /**
   * Cámara del render 3D: giro y altura (radianes). Por defecto, según la vista y dónde está el músculo principal.
   * `back` es el encuadre cuando el principal está en la cara posterior (si falta, vale el mismo).
   */
  cam?: { az?: number; el?: number; back?: { az?: number; el?: number } };
  /** Dónde va la carga. Por defecto, en las manos. */
  load?: 'hand' | 'ankle' | 'feet' | 'hip' | 'knee' | 'wheel' | 'rope' | 'none' | 'ball' | 'bandloop' | 'legband' | 'head' | 'nape' | 'back';
  /** Origen del cable o de la banda, eje de la palanca y posición de las placas. */
  anchor?: V; pivot?: V; stack?: V;
  /** Barra recta entre las manos (jalones); figura invertida (parada de manos); sin movimiento (isométricos). */
  bar?: boolean; flip?: boolean; still?: boolean;
  /** Asas verticales (contractora); separación lateral de las dos poleas de un cruce. */
  handle?: 'v'; anchorZ?: number;
  /** Banda alrededor de las piernas: a la altura de las rodillas o de los tobillos. Implemento en una sola mano (la cercana). */
  bandAt?: 'knee' | 'ankle'; one?: boolean | 'far';
  /**
   * Profundidad para el render 3D (vista lateral): medio ancho del agarre, apertura de codos, medio ancho de pies y
   * apertura de rodillas. El agarre puede cambiar entre la postura inicial y la final ([inicio, fin]): así se abren
   * y se cierran los brazos en las aperturas. `el` dice hacia dónde apunta el codo respecto del hombro, en el marco
   * del tronco: [hacia delante del pecho, hacia la cabeza].
   */
  d3?: { grip?: number | [number, number]; flare?: number; stance?: number; knee?: number; el?: [number, number]; abd?: number | [number, number] };
}

const P = (x: number, y: number, lean: number, o: Partial<Pose> = {}): Pose => ({ hip: [x, y], lean, ...o });
const F: V = [34, 65];
const st = (o: Partial<Pose> = {}) => P(34, 41, 0, { foot: F, ...o });
const fr = (o: Partial<Pose> = {}, lean = 0) => P(36, 41, lean, o);
const still = (view: View, p: Pose, extra: Partial<Scene> = {}): Scene => ({ view, a: p, b: p, still: true, ...extra });
const BENCH_FEET: V = [57, 65];
const DIP_BARS: Prop[] = [['l', 28, 43.2, 44, 43.2, 2.2], ['l', 36, 43.2, 36, 67, 2]];
const HANG: Pose = fr({ hand: [11, 9], leg: [2, 4] }); HANG.hip = [36, 42.5];
const PUSH_A = P(31, 53, 77, { hand: [44.5, 65], foot: [9, 63], ft: 20 });
/** Boca abajo con el pecho de principal: cámara baja y de frente para que se vea; con tríceps, la de siempre. */
const PUSH_CAM: Scene['cam'] = { az: 0.95, el: 0.06, back: { az: -0.66, el: 0.22 } };
const JUMP_B = P(36, 37.5, 4, { leg: [6, -8], arm: [158, 168] });

export const SCENES: Record<string, Scene | string> = {
  // ---- Empujes ----
  press_h: { view: 'side', bench: true, a: P(46, 48, -90, { hand: [29.5, 31.5], foot: BENCH_FEET }), b: P(46, 48, -90, { hand: [34, 43.5], foot: BENCH_FEET }) },
  'press_h@m': { view: 'side', bench: true, seat: true, pivot: [27, 12], a: P(24, 51, -6, { hand: [30.5, 41], foot: [38, 65] }), b: P(24, 51, -6, { hand: [38.6, 40.2], foot: [38, 65] }) },
  'press_h@c': { view: 'side', anchor: [5, 27], a: P(30, 42.5, 8, { hand: [35, 28], foot: [23, 65], foot2: [38, 65] }), b: P(30, 42.5, 8, { hand: [48.6, 27], foot: [23, 65], foot2: [38, 65] }) },
  press_incline: { view: 'side', bench: true, a: P(46, 51, -55, { hand: [33, 25], foot: [58, 65] }), b: P(46, 51, -55, { hand: [39, 36.5], foot: [58, 65] }) },
  'press_incline@m': { view: 'side', bench: true, seat: true, pivot: [10, 30], a: P(24, 51, -22, { hand: [27.5, 38.5], foot: [38, 65] }), b: P(24, 51, -22, { hand: [30.4, 25.2], foot: [38, 65] }) },
  press_decline: { view: 'side', bench: true, a: P(45, 45, -103, { hand: [30, 32.5], foot: [56, 58] }), b: P(45, 45, -103, { hand: [34.5, 44.5], foot: [56, 58] }) },
  'press_decline@m': { view: 'side', bench: true, seat: true, pivot: [27, 12], a: P(24, 51, -6, { hand: [30.5, 42.5], foot: [38, 65] }), b: P(24, 51, -6, { hand: [37.6, 45], foot: [38, 65] }) },
  press_close: 'press_h',
  // Aperturas: de lado y con profundidad real. Los brazos se abren hacia los costados y se cierran delante del pecho
  // en arco, con el codo casi fijo. Con mancuernas, tumbado en el banco; en la contractora, sentado con los brazos
  // de la máquina; en poleas, de pie entre las dos columnas.
  fly: { view: 'side', bench: true, a: P(46, 48, -90, { hand: [34.6, 45.4], foot: BENCH_FEET }), b: P(46, 48, -90, { hand: [33.6, 32.4], foot: BENCH_FEET }), d3: { grip: [24, 2], flare: 1, el: [-3, 0] } },
  fly_incline: { view: 'side', bench: true, a: P(46, 51, -55, { hand: [36.8, 41.6], foot: [58, 65] }), b: P(46, 51, -55, { hand: [43, 31.6], foot: [58, 65] }), d3: { grip: [24, 2], flare: 1, el: [-3, 0] } },
  'fly@m': { view: 'side', bench: true, seat: true, handle: 'v', pivot: [24.5, 13], a: P(24, 51, -4, { hand: [25.4, 38.6], foot: [38, 65] }), b: P(24, 51, -4, { hand: [38.2, 38.8], foot: [38, 65] }), d3: { grip: [24, 2], flare: 1, el: [-2.5, -1.5] } },
  'fly@c': { view: 'side', anchor: [27, 9], anchorZ: 18, a: P(30, 42.5, 10, { hand: [31, 31], foot: [23, 65], foot2: [38, 65] }), b: P(30, 42.5, 10, { hand: [44, 38.5], foot: [23, 65], foot2: [38, 65] }), d3: { grip: [24, 1.8], flare: 1, el: [-3, -1] } },
  'fly@b': { view: 'front', anchor: [33, 22], a: fr({ arm: [92, 84] }), b: fr({ hand: [2.6, 27], e: -1 }) },
  pushup: { view: 'side', cam: PUSH_CAM, a: PUSH_A, b: P(31, 58.5, 87, { hand: [44.5, 65], foot: [9, 63], ft: 20 }) },
  dip: { view: 'side', props: DIP_BARS, a: P(34, 42, 6, { hand: [36, 41.5], leg: [-8, -50] }), b: P(33, 48.5, 22, { hand: [36, 41.5], leg: [-20, -82] }) },
  'dip@m': { view: 'side', bench: true, seat: true, pivot: [13, 47], cam: { az: -0.3, el: 0.2 }, a: P(26, 51, 2, { hand: [28.6, 41.5], foot: [40, 65] }), b: P(26, 51, 2, { hand: [28.2, 52.4], foot: [40, 65] }), d3: { grip: 9, flare: 0.8, el: [-5, -2] } },
  press_oh: { view: 'side', a: st({ hand: [37.5, 25] }), b: st({ hand: [35, 7.8] }) },
  'press_oh@m': { view: 'side', bench: true, seat: true, a: P(26, 51, -4, { hand: [29, 33.5], foot: [40, 65] }), b: P(26, 51, -4, { hand: [26.6, 17.8], foot: [40, 65] }) },
  // ---- Hombros ----
  raise_lat: { view: 'front', anchor: [32, 62], a: fr({ arm: [4, 6] }), b: fr({ arm: [84, 88] }) },
  raise_front: { view: 'side', anchor: [8, 62], a: st({ arm: [3, 6] }), b: st({ arm: [88, 92] }) },
  // Deltoides posterior en máquina: sentado con el pecho contra el respaldo; los brazos se abren hacia atrás.
  'raise_rear@m': { view: 'side', seat: true, handle: 'v', pivot: [29, 13], stack: [58, 30], props: [['r', 30.2, 34, 2.6, 14]], a: P(24, 51, 6, { hand: [39.4, 37.6], foot: [36, 65] }), b: P(24, 51, 6, { hand: [26.4, 37.6], foot: [36, 65] }), d3: { grip: [2, 24], flare: 1, el: [-1.5, -1.5] } },
  raise_rear: { view: 'front', anchor: [33, 22], a: fr({ hand: [2.6, 29], e: -1 }), b: fr({ arm: [86, 90] }) },
  facepull: { view: 'side', anchor: [65, 14], a: st({ arm: [86, 95] }), b: st({ arm: [70, 150] }) },
  upright_row: { view: 'front', anchor: [0, 66], a: fr({ arm: [2, -8] }), b: fr({ arm: [112, -55] }) },
  rot_ext: { view: 'front', anchor: [-33, 34], a: fr({ arm: [4, -72] }), b: fr({ arm: [4, 76] }) },
  rot_int: { view: 'front', anchor: [33, 34], a: fr({ arm: [4, 76] }), b: fr({ arm: [4, -72] }) },
  shrug: { view: 'front', a: fr({ arm: [5, 5] }), b: fr({ arm: [5, 5], lift: 3.2 }) },
  // ---- Tirones ----
  pulldown: { view: 'front', bar: true, anchor: [0, 3], props: [['l', 26, 53.5, 46, 53.5, 3]], a: P(36, 49.5, 0, { hand: [15, 17.5], sit: true, leg: [14, 2] }), b: P(36, 49.5, 0, { hand: [13, 30.5], sit: true, leg: [14, 2] }) },
  pullup: { view: 'front', floor: false, props: [['l', 14, 9, 58, 9, 2.6]], a: P(36, 42.5, 0, { hand: [11, 9], leg: [2, 4] }), b: P(36, 31, 0, { hand: [11, 9], leg: [2, 12] }) },
  row: { view: 'side', anchor: [62, 64], a: P(30, 42, 60, { hand: [46, 49.5], foot: [31, 65] }), b: P(30, 42, 60, { hand: [40, 40], foot: [31, 65] }) },
  'row@m': { view: 'side', seat: true, anchor: [65, 41], stack: [62, 30], pivot: [50, 62], props: [['l', 44, 58, 44, 67, 2]], a: P(22, 51, 5, { hand: [39.6, 37], foot: [41.5, 60], ft: 150 }), b: P(22, 51, -5, { hand: [28.5, 39], foot: [41.5, 60], ft: 150 }) },
  'row@c': 'row@m',
  'row@b': { view: 'side', props: [['l', 25, 35, 25, 67, 1.8], ['c', 25, 36, 1.9]], anchor: [25, 3], a: P(36, 61, -50, { hand: [25, 36], foot: [58, 65], ft: 170 }), b: P(38, 51.5, -62, { hand: [25, 36], foot: [58, 65], ft: 170 }) },
  pullover: { view: 'side', bench: true, a: P(46, 48, -90, { hand: [13.5, 45], foot: BENCH_FEET }), b: P(46, 48, -90, { hand: [29.5, 31.5], foot: BENCH_FEET }) },
  'pullover@c': { view: 'side', anchor: [65, 6], a: P(30, 41, 18, { hand: [50, 17.5], foot: [31, 65] }), b: P(30, 41, 22, { hand: [41, 41], foot: [31, 65] }) },
  'pullover@m': { view: 'side', bench: true, seat: true, a: P(26, 51, -4, { hand: [21, 18.5], foot: [40, 65] }), b: P(26, 51, -4, { hand: [35, 47], foot: [40, 65] }) },
  scap: { view: 'front', floor: false, props: [['l', 14, 9, 58, 9, 2.6]], a: P(36, 43.5, 0, { hand: [11, 9], leg: [2, 4], lift: 3 }), b: P(36, 41, 0, { hand: [11, 9], leg: [2, 4] }) },
  hang: still('front', HANG, { floor: false, props: [['l', 14, 9, 58, 9, 2.6]] }),
  // ---- Brazos ----
  curl: { view: 'side', anchor: [50, 66], a: st({ arm: [2, 10] }), b: st({ arm: [6, 152] }) },
  'curl@m': { view: 'side', seat: true, pivot: [38, 45.5], props: [['l', 29.5, 39, 37, 45, 3.2], ['l', 35, 46, 35, 67, 2]], a: P(24, 51, 10, { arm: [52, 60], foot: [38, 65] }), b: P(24, 51, 10, { arm: [52, 172], foot: [38, 65] }) },
  curl_rev: 'curl',
  tri_down: { view: 'side', anchor: [47, 5], a: P(33, 41, 8, { arm: [8, 118], foot: [33, 65] }), b: P(33, 41, 8, { arm: [8, 10], foot: [33, 65] }) },
  tri_oh: { view: 'side', anchor: [8, 62], a: st({ arm: [176, -28] }), b: st({ arm: [176, 180] }) },
  tri_lying: { view: 'side', bench: true, a: P(46, 48, -90, { arm: [172, -110], foot: BENCH_FEET }), b: P(46, 48, -90, { arm: [172, 178], foot: BENCH_FEET }) },
  tri_kick: { view: 'side', anchor: [62, 64], a: P(30, 42, 68, { arm: [-82, 0], foot: [31, 65] }), b: P(30, 42, 68, { arm: [-82, -86], foot: [31, 65] }) },
  wrist_flex: { view: 'side', seat: true, a: P(24, 51, 28, { arm: [40, 88], foot: [38, 65], w: 40 }), b: P(24, 51, 28, { arm: [40, 88], foot: [38, 65], w: 150 }) },
  wrist_ext: 'wrist_flex',
  grip: still('side', st({ arm: [3, 3] })),
  'grip@b': 'hang',
  // ---- Piernas ----
  squat: { view: 'side', a: P(34, 41, 3, { foot: F, hr: [1.5, 1] }), b: P(27, 55.5, 32, { foot: F, hr: [1.5, 1] }) },
  'squat@m': { view: 'side', bench: true, props: [['l', 34, 66.5, 47, 58.5, 2.6]], a: P(27, 41, -22, { foot: [38.5, 62], hr: [3, 2], ft: 120 }), b: P(33, 55, -22, { foot: [38.5, 62], hr: [3, 2], ft: 120 }) },
  legpress: { view: 'side', bench: true, seat: true, load: 'feet', a: P(26, 57, -50, { foot: [45, 41], hh: [3, 2], ft: -140 }), b: P(26, 57, -50, { foot: [37, 47.5], hh: [3, 2], ft: -140 }) },
  lunge: { view: 'side', a: P(33, 41, 2, { foot: [36, 65], foot2: [30, 65], arm: [0, 5] }), b: P(32, 50, 4, { foot: [44, 65], foot2: [14, 63], ft2: 30, arm: [0, 5] }) },
  stepup: { view: 'side', props: [['r', 40, 59, 24, 8]], a: P(36, 42, 8, { foot: [46, 57], foot2: [31, 65], arm: [0, 5] }), b: P(45, 33, 2, { foot: [46, 57], foot2: [43.5, 57], arm: [0, 5] }) },
  hinge: { view: 'side', a: P(34, 41, 3, { foot: F, arm: [4, 4] }), b: P(29, 42, 72, { foot: F, arm: [2, 2] }) },
  deadlift: { view: 'side', a: P(34, 41, 2, { foot: [35, 65], arm: [3, 3] }), b: P(26, 50, 55, { foot: [35, 65], hand: [40, 56] }) },
  hipthrust: { view: 'side', load: 'hip', props: [['r', 5, 53.5, 15, 13.5]], a: P(33, 61, -50, { foot: [48.2, 65], hh: [1.5, -3.2], hd: 25 }), b: P(36, 53, -83, { foot: [48.2, 65], hh: [1.5, -3.2], hd: 40 }) },
  kickback: { view: 'side', anchor: [62, 64], load: 'ankle', props: [['l', 51, 30, 51, 67, 2]], a: P(32, 41, 35, { hand: [50, 31], foot2: [33, 65], foot: [31, 64.5] }), b: P(32, 41, 38, { hand: [50, 31], foot2: [33, 65], foot: [13, 53], ft: 10 }) },
  backext: { view: 'side', cam: { az: -1.0, el: 0.36 }, kit: ['hyper'], a: P(29, 45, 120, { leg: [-45, -45], hr: [2, 3], ft: 45 }), b: P(29, 45, 45, { leg: [-45, -45], hr: [2, 3], ft: 45 }) },
  legext: { view: 'side', bench: true, seat: true, load: 'ankle', a: P(24, 50, -12, { leg: [86, -6], hh: [4, 1.5] }), b: P(24, 50, -12, { leg: [86, 84], hh: [4, 1.5] }) },
  legcurl: { view: 'side', load: 'ankle', stack: [62, 30], props: [['r', 15, 55.6, 36, 3], ['l', 20, 58.6, 20, 67, 2], ['l', 46, 58.6, 46, 67, 2]], a: P(31, 52.5, 88, { leg: [-90, -88], arm: [60, 100] }), b: P(31, 52.5, 88, { leg: [-90, 165], arm: [60, 100] }) },
  'legcurl@m': { view: 'side', bench: true, seat: true, load: 'ankle', a: P(24, 50, -12, { leg: [86, 80], hh: [4, 1.5] }), b: P(24, 50, -12, { leg: [86, -28], hh: [4, 1.5] }) },
  'legcurl@s': { view: 'side', load: 'ankle', props: [['l', 49, 29, 49, 67, 2]], a: P(33, 41, 8, { hand: [48, 30], foot2: [33, 65], leg: [2, 2] }), b: P(33, 41, 8, { hand: [48, 30], foot2: [33, 65], leg: [2, -105] }) },
  nordic: { view: 'side', props: [['c', 18, 60.4, 2.4], ['l', 13, 66.8, 24, 66.8, 2]], a: P(30, 50.8, 0, { leg: [0, -90], arm: [30, 120] }), b: P(39.3, 55.2, 50, { leg: [-50, -90], arm: [60, 110] }) },
  abduction: { view: 'front', load: 'knee', props: [['l', 25, 53.6, 47, 53.6, 3]], a: P(36, 49.5, 0, { leg: [30, 2], kT: 0.42, arm: [8, 12] }), b: P(36, 49.5, 0, { leg: [80, 4], kT: 0.9, arm: [8, 12] }) },
  adduction: { view: 'front', load: 'knee', props: [['l', 25, 53.6, 47, 53.6, 3]], a: P(36, 49.5, 0, { leg: [80, 4], kT: 0.9, arm: [8, 12] }), b: P(36, 49.5, 0, { leg: [30, 2], kT: 0.42, arm: [8, 12] }) },
  calf: { view: 'side', props: [['r', 33, 66.4, 10, 3]], a: P(33, 41.6, 0, { foot: [32.5, 65.6], ft: 78, arm: [2, 4] }), b: P(33, 38.4, 0, { foot: [33.5, 62.4], ft: 38, arm: [2, 4] }) },
  tibia: { view: 'side', bench: true, seat: true, load: 'none', a: P(24, 50, -8, { leg: [86, 4], ft: 125, hh: [4, 1.5] }), b: P(24, 50, -8, { leg: [86, 4], ft: 62, hh: [4, 1.5] }) },
  // ---- Zona media ----
  // Crunch en polea: de rodillas frente a la polea alta, la cuerda junto a la cabeza y el tronco se enrolla hacia el suelo.
  'crunch@c': { view: 'side', anchor: [56, 6], a: P(30, 51.6, 10, { leg: [10, -88], hr: [2.6, -3.4] }), b: P(30, 51.6, 74, { leg: [10, -88], hr: [2.6, -3.4], hd: 18 }) },
  // Crunch en máquina: sentado, el tronco se flexiona hacia delante contra la resistencia.
  'crunch@m': { view: 'side', seat: true, load: 'none', a: P(26, 51, -10, { foot: [40, 65], hr: [3.4, -1.6] }), b: P(26, 51, 30, { foot: [40, 65], hr: [3.4, -1.6], hd: 10 }) },
  // Gemelo sentado: rodillas a 90° bajo la almohadilla; solo se mueve el tobillo.
  calf_seated: { view: 'side', seat: true, load: 'none', props: [['c', 37.6, 47.4, 2.3], ['r', 36, 66.2, 9, 2.4]], d3: { stance: 3.6 },
    a: P(26, 51, 2, { foot: [39, 65.4], ft: 80, hh: [10.5, -1.2] }), b: P(26, 50.4, 2, { foot: [39.6, 62.8], ft: 42, hh: [10.5, -1.6] }) },
  crunch: { view: 'side', a: P(38, 62, -90, { foot: [52, 65], hr: [-1, -2.5] }), b: P(38, 62, -58, { foot: [52, 65], hr: [-1, -2.5] }) },
  situp: { view: 'side', a: P(38, 62, -90, { foot: [52, 65], hr: [-1, -2.5] }), b: P(38, 62, -18, { foot: [52, 65], hr: [-1, -2.5] }) },
  legraise: { view: 'side', floor: false, props: [['l', 26, 9.6, 42, 9.6, 2.6]], a: P(34, 43.2, 0, { hand: [34, 10], leg: [2, 2] }), b: P(34, 43.2, -6, { hand: [34, 10], leg: [84, 80] }) },
  rollout: { view: 'side', load: 'wheel', a: P(22, 51, 74, { leg: [-10, -93], hand: [41, 62] }), b: P(30, 56, 82, { leg: [-55, -93], hand: [62, 61.5] }) },
  plank: still('side', P(30, 58, 85, { arm: [0, 88], foot: [7.5, 63.5], ft: 15 })),
  rotation: { view: 'front', anchor: [33, 8], a: fr({ hand: [10, 19], hand2: [-9, 20], e2: -1 }, -8), b: fr({ hand: [-6, 37], hand2: [7, 37], e: -1 }, 8) },
  antirot: 'press_h@c',
  sidebend: { view: 'front', anchor: [-33, 62], a: fr({ arm: [3, 3] }), b: fr({ arm: [3, 3] }, 17) },
  neck: { view: 'side', a: st({ arm: [3, 5] }), b: st({ arm: [3, 5], hd: 34 }) },
  // ---- Funcional y potencia ----
  carry: { view: 'side', a: P(34, 41.8, 2, { foot: [41, 65], foot2: [27, 65], ft2: 60, arm: [2, 5] }), b: P(34, 41.8, 2, { foot: [27, 65], foot2: [41, 65], ft: 60, arm: [2, 5] }) },
  sled: { view: 'side', load: 'none', props: [['l', 55.5, 31, 55.5, 63, 2.4], ['l', 50, 65.7, 69, 65.7, 2.6], ['r', 58.5, 53, 7.5, 10]], a: P(26, 46, 55, { hand: [55, 40.5], foot: [31, 65], foot2: [9, 62], ft2: 35 }), b: P(26, 46, 55, { hand: [55, 40.5], foot: [9, 62], foot2: [31, 65], ft: 35 }) },
  swing: { view: 'side', a: P(28, 44, 62, { hand: [33, 50.5], foot: F }), b: P(34, 41, -3, { hand: [50.5, 26], foot: F }) },
  oly: { view: 'side', a: P(26, 50, 55, { hand: [40, 56], foot: [35, 65] }), b: P(34, 41, 0, { hand: [38.5, 25], foot: [35, 65] }) },
  thruster: { view: 'side', a: P(27, 55.5, 30, { foot: F, hr: [3, 0.5] }), b: P(34, 41, 0, { foot: F, hand: [35, 7.8] }) },
  throw: { view: 'side', a: st({ hand: [35, 7.8] }), b: P(30, 46, 45, { foot: F, hand: [46, 52] }) },
  jump: { view: 'side', load: 'none', a: P(28, 52, 35, { foot: F, arm: [-45, -30] }), b: JUMP_B },
  getup: { view: 'side', a: P(32, 50, 4, { foot: [43, 65], foot2: [15, 63], ft2: 30, arm: [178, 178], arm2: [5, 10] }), b: P(34, 41, 0, { foot: [36, 65], foot2: [32, 65], arm: [178, 178], arm2: [5, 10] }) },
  crawl: { view: 'side', load: 'none', a: P(26, 51, 82, { hand: [46, 65], hand2: [40, 65], foot: [23, 65], foot2: [9, 64], ft: 20, ft2: 20 }), b: P(26, 51, 82, { hand: [40, 65], hand2: [46, 65], foot: [9, 64], foot2: [23, 65], ft: 20, ft2: 20 }) },
  ropes: { view: 'side', load: 'rope', a: P(30, 46, 20, { foot: [35, 65], hand: [49, 31], hand2: [48, 40] }), b: P(30, 46, 20, { foot: [35, 65], hand: [48, 40], hand2: [49, 31] }) },
  conditioning: { view: 'side', load: 'none', a: PUSH_A, b: JUMP_B },
  hold: 'plank',
  // ---- Posturas propias de algunos ejercicios ----
  wallsit: still('side', P(24.5, 52, 0, { leg: [88, 2], arm: [20, 62] }), { props: [['w', 20.8]] }),
  support: still('side', P(34, 42, 4, { hand: [36, 41.5], leg: [-4, -20] }), { props: DIP_BARS }),
  lsit: still('side', P(34, 42, -4, { hand: [36, 41.5], leg: [88, 88] }), { props: DIP_BARS }),
  hollow: still('side', P(34, 60, -78, { leg: [102, 104], arm: [-105, -110] })),
  handstand: still('side', P(34, 41, 0, { hand: [35, 7.8], leg: [0, 0] }), { flip: true, props: [['w', 28.6]] }),
  hspu: { view: 'side', flip: true, load: 'none', props: [['w', 28.6]], a: P(34, 41, 0, { hand: [35, 7.8], leg: [0, 0] }), b: P(34, 33.5, 0, { hand: [35, 7.8], leg: [0, 0] }) },
  frontlever: still('side', P(43, 25.5, -90, { hand: [26, 9.6], leg: [90, 90] }), { floor: false, props: [['l', 18, 9.6, 34, 9.6, 2.6]] }),
};

// ---- Variantes con su propio equipo y postura ----
// Antes estos ejercicios heredaban la escena general de su patrón (de pie, sin banco, sin máquina). Cada una se
// arma con la postura real: medidas en unidades de la figura (28,4 por metro), suelo en y = 67,4.
const SEAT_F: Prop = ['l', 26, 53.5, 46, 53.5, 3];
const QUAD = (o: Partial<Pose> = {}) => P(26, 52.5, 78, { hand: [39.5, 65.6], leg: [0, -88], leg2: [0, -88], ...o });
const SIDE_LIE = (o: Partial<Pose> = {}) => P(30, 60.5, 90, { arm: [90, 90], arm2: [90, 90], leg: [-90, -90], leg2: [90, 90], ...o });
Object.assign(SCENES, {
  // Pecho
  floor_press: { view: 'side', a: P(44, 64.2, -90, { hand: [31.5, 48.5], foot: [55, 65] }), b: P(44, 64.2, -90, { hand: [34, 57.5], foot: [55, 65] }), d3: { grip: 10, flare: 5.5, el: [-5, -2] } },
  pushup_incline: { view: 'side', cam: PUSH_CAM, props: [['r', 40, 55, 12, 12.4]], a: P(30, 45, 62, { hand: [44.5, 54.4], foot: [13, 63.5], ft: 20 }), b: P(31, 49, 70, { hand: [44.5, 54.4], foot: [13, 63.5], ft: 20 }), d3: { grip: 8.5, flare: 4, stance: 2.6 } },
  pushup_decline: { view: 'side', cam: PUSH_CAM, props: [['r', 0, 55.2, 13, 12.2]], a: P(30.3, 50.3, 85, { hand: [44.5, 65.3], foot: [6.6, 52.6], ft: 20 }), b: P(30.3, 56.1, 98, { hand: [44.5, 65.3], foot: [6.6, 52.6], ft: 20 }), d3: { grip: 8.5, flare: 4, stance: 2.6 } },
  pushup_deficit: { view: 'side', cam: PUSH_CAM, props: [['r', 41.5, 62.6, 6, 4.8]], a: P(31, 51, 76, { hand: [44.5, 62], foot: [9, 63], ft: 20 }), b: P(31, 57.5, 89, { hand: [44.5, 62], foot: [9, 63], ft: 20 }), d3: { grip: 8.5, flare: 4, stance: 2.6 } },
  pike: { view: 'side', cam: { az: 0.3, el: 0.14 }, a: P(29, 42.5, 128, { hand: [44, 65.3], foot: [17, 63.6], ft: 20 }), b: P(30, 43, 150, { hand: [44, 65.3], foot: [17, 63.6], ft: 20 }), d3: { grip: 8, flare: 3, stance: 3 } },
  ring_dip: { view: 'side', kit: ['rings'], a: P(34, 42, 6, { hand: [36, 41.5], leg: [-8, -50] }), b: P(33, 48.5, 22, { hand: [36, 41.5], leg: [-20, -82] }), d3: { grip: 6.9, flare: 1.6, stance: 2.4 } },
  ring_support: still('side', P(34, 42, 4, { hand: [36, 41.5], leg: [-4, -20] }), { kit: ['rings'], d3: { grip: 6.9, flare: 1.4, stance: 2.4 } }),
  bench_dip: { view: 'side', props: [['k', 6, 30, 52.8]], a: P(31, 47.5, -4, { hand: [27.5, 51.6], foot: [52, 65], e: -1 }), b: P(31.5, 56, 2, { hand: [27.5, 51.6], foot: [52, 65], e: -1 }), d3: { grip: 5.6, flare: 0.8, stance: 2.8 } },
  // Espalda
  row_bench1: { view: 'side', one: true, props: [['k', 16, 48, 55.2, -4.5, 10]], a: P(24, 43, 82, { hand: [38, 57], hand2: [44, 54.5], foot: [21, 65], leg2: [35, -90] }), b: P(24, 43, 82, { hand: [32.5, 47], hand2: [44, 54.5], foot: [21, 65], leg2: [35, -90] }), d3: { grip: 5.4, flare: 2, stance: 3 } },
  seal_row: { view: 'side', bench: 'front', a: P(27, 36.5, 90, { hand: [40.6, 52.6], leg: [-88, -70] }), b: P(27, 36.5, 90, { hand: [36.5, 42.5], leg: [-88, -70] }), d3: { grip: 7.6, flare: 2.6, stance: 2.6 } },
  row_incline: { view: 'side', bench: 'front', cam: { az: -0.3, el: 0.3 }, a: P(30, 49.5, 50, { hand: [40.8, 56.5], foot: [12.5, 63.8], ft: 40 }), b: P(30, 49.5, 50, { hand: [36.5, 47], foot: [12.5, 63.8], ft: 40 }), d3: { grip: 6.5, flare: 2.6, stance: 3.6 } },
  renegade: { view: 'side', one: true, a: P(31, 52, 76, { hand: [44.5, 63.5], hand2: [44.5, 63.5], foot: [9, 63], ft: 20 }), b: P(31, 52, 76, { hand: [38, 52], hand2: [44.5, 63.5], foot: [9, 63], ft: 20 }), d3: { grip: 6.5, flare: 2, stance: 4.4 } },
  'pulldown@m': { view: 'front', kit: ['lever_pull'], props: [SEAT_F], a: P(36, 49.5, 0, { hand: [14, 17.5], sit: true, leg: [14, 2] }), b: P(36, 49.5, 0, { hand: [12.5, 30.5], sit: true, leg: [14, 2] }) },
  pulldown1: { view: 'front', one: true, kit: ['pulldown'], anchor: [0, 3], props: [SEAT_F], a: P(36, 49.5, 3, { hand: [3, 15.5], hand2: [6.5, 50], sit: true, leg: [14, 2] }), b: P(36, 49.5, -3, { hand: [9, 33], hand2: [6.5, 50], sit: true, leg: [14, 2] }) },
  pullup_band: { view: 'front', floor: false, load: 'bandloop', props: [['l', 14, 9, 58, 9, 2.6]], a: P(36, 42.5, 0, { hand: [11, 9], leg: [2, 4] }), b: P(36, 31, 0, { hand: [11, 9], leg: [2, 12] }) },
  pullup_assist: { view: 'front', kit: ['assist_pad'], props: [['l', 14, 9, 58, 9, 2.6]], a: P(36, 42.5, 0, { hand: [11, 9], leg: [2, 4] }), b: P(36, 33, 0, { hand: [11, 9], leg: [2, 4] }) },
  rope_climb: { view: 'side', floor: false, kit: ['rope'], a: P(34, 46, 4, { hand: [37, 30], hand2: [37, 21.5], leg: [28, -20] }), b: P(34, 38, 4, { hand: [37, 21.5], hand2: [37, 13.5], leg: [40, -10] }), d3: { grip: 0.8, flare: 2, stance: 1.4 } },
  // Hombros
  press_oh_floor: { view: 'side', a: P(34, 64.6, 2, { leg: [90, 90], hand: [37.5, 49.5] }), b: P(34, 64.6, 2, { leg: [90, 90], hand: [35.5, 34.5] }), d3: { grip: 8.2, flare: 4.5, stance: 4 } },
  'press_oh@c': { view: 'side', anchor: [30, 64], anchorZ: 15, a: st({ hand: [37.5, 25] }), b: st({ hand: [35, 7.8] }), d3: { grip: 8.2, flare: 4.5, stance: 4.6 } },
  raise_lat_seated: { view: 'front', props: [SEAT_F], a: P(36, 49.5, 0, { sit: true, leg: [14, 2], arm: [4, 6] }), b: P(36, 49.5, 0, { sit: true, leg: [14, 2], arm: [84, 88] }) },
  lat_raise_machine: { view: 'front', load: 'none', kit: ['lat_machine'], props: [SEAT_F], a: P(36, 49.5, 0, { sit: true, leg: [14, 2], arm: [10, 40] }), b: P(36, 49.5, 0, { sit: true, leg: [14, 2], arm: [84, 112] }) },
  raise_rear_bent: { view: 'side', a: P(30, 42.5, 72, { foot: [33, 65], hand: [42.2, 54.2] }), b: P(30, 42.5, 72, { foot: [33, 65], hand: [42.6, 41] }), d3: { grip: [3.5, 22], flare: 1, stance: 4.4, el: [-1.5, -1.5] } },
  raise_rear_bench: { view: 'side', bench: 'front', cam: { az: -0.3, el: 0.34 }, a: P(30, 49.5, 50, { hand: [40.8, 56.5], foot: [12.5, 63.8], ft: 40 }), b: P(30, 49.5, 50, { hand: [41.5, 43], foot: [12.5, 63.8], ft: 40 }), d3: { grip: [3.5, 22], flare: 1, stance: 3.6, el: [-1.5, -1.5] } },
  y_raise_bench: { view: 'side', bench: 'front', cam: { az: -0.3, el: 0.3 }, a: P(30, 49.5, 50, { hand: [40.8, 56.5], foot: [12.5, 63.8], ft: 40 }), b: P(30, 49.5, 50, { hand: [52, 31], foot: [12.5, 63.8], ft: 40 }), d3: { grip: [3.5, 13], flare: 1, stance: 3.6 } },
  'raise_rear@c': { view: 'front', anchor: [22, 26], a: fr({ hand: [-5, 27], e: -1 }), b: fr({ arm: [90, 92] }) },
  lat_raise_side: { view: 'front', one: 'far', props: [['p', 39, 50, 49, 36.6, 3.2, 11, 0, 1]], a: P(36, 45.4, 40, { leg: [-40, -40], leg2: [40, 40], arm: [130, 120], arm2: [2, 4] }), b: P(36, 45.4, 40, { leg: [-40, -40], leg2: [40, 40], arm: [130, 120], arm2: [128, 130] }) },
  side_ext_rot: { view: 'front', one: 'far', props: [['p', 8, 66.6, 52, 66.6, 1.6, 12]], a: SIDE_LIE({ arm2: [90, 0], e2: -1 }), b: SIDE_LIE({ arm2: [90, 178], e2: -1 }) },
  // Brazos
  spider_curl: { view: 'side', bench: 'front', a: P(30, 49.5, 50, { arm: [0, 2], foot: [12.5, 63.8], ft: 40 }), b: P(30, 49.5, 50, { arm: [0, 150], foot: [12.5, 63.8], ft: 40 }), d3: { grip: 5, flare: 0.3, stance: 3.6 } },
  conc_curl: { view: 'side', seat: true, one: true, a: P(24, 51, 38, { foot: [40, 65], arm: [8, 5], hand2: [33.5, 49.5] }), b: P(24, 51, 38, { foot: [40, 65], arm: [8, 158], hand2: [33.5, 49.5] }), d3: { grip: 3.6, flare: -1, stance: 4.6 } },
  curl_high: { view: 'front', anchor: [26, 14], a: fr({ arm: [90, 90] }), b: fr({ arm: [90, 168] }) },
  susp_curl: { view: 'side', anchor: [62, 3], a: P(34, 44.2, -30, { foot: [46, 65], hand: [39.6, 22.3] }), b: P(34, 44.2, -30, { foot: [46, 65], hand: [30.5, 24.5] }), d3: { grip: 5, flare: 1.4, stance: 3.4 } },
  susp_tri: { view: 'side', anchor: [24, 2], a: P(37.8, 45.3, 35, { foot: [24, 65], hand: [49, 26.5] }), b: P(37.8, 45.3, 35, { foot: [24, 65], hand: [56.6, 23] }), d3: { grip: 3.4, flare: 1.4, stance: 3.4 } },
  tri_machine: { view: 'side', bench: true, seat: true, kit: ['tri_pad'], pivot: [30.6, 42.5], cam: { az: 0.1, el: 0.16 }, a: P(24, 51, -4, { arm: [58, 150], foot: [38, 65] }), b: P(24, 51, -4, { arm: [58, 64], foot: [38, 65] }), d3: { grip: 4, flare: 0.6 } },
  'wrist_flex@c': { view: 'side', seat: true, anchor: [52, 65], a: P(24, 51, 28, { arm: [40, 88], foot: [38, 65], w: 40 }), b: P(24, 51, 28, { arm: [40, 88], foot: [38, 65], w: 150 }), d3: { grip: 4.6, stance: 5 } },
  roller: { view: 'side', load: 'none', kit: ['roller'], a: st({ arm: [88, 90], w: 60 }), b: st({ arm: [88, 90], w: 130 }), d3: { grip: 5, flare: 2 } },
  pinch: still('side', st({ arm: [3, 3] }), { load: 'none', kit: ['pinch'], d3: { grip: 7.6 } }),
  // Piernas
  split_bench: { view: 'side', props: [['k', 2, 20, 54.4]], a: P(33, 42.5, 4, { foot: [41, 65], foot2: [14.5, 51.5], ft2: -80, arm: [2, 4] }), b: P(31, 52.5, 8, { foot: [41, 65], foot2: [14.5, 51.5], ft2: -80, arm: [2, 4] }), d3: { stance: 3 } },
  pistol: { view: 'side', a: P(34, 41, 2, { foot: [35, 65], leg2: [25, 20], arm: [10, 12] }), b: P(27, 57, 38, { foot: [35, 65], leg2: [88, 90], arm: [85, 88] }), d3: { stance: 1.6, grip: 5 } },
  sissy: { view: 'side', a: P(34, 41, 0, { foot: [37, 65], arm: [60, 70] }), b: P(30, 51, -28, { foot: [37, 64.4], ft: 60, arm: [80, 85] }), d3: { stance: 3.4 } },
  reverse_nordic: { view: 'side', props: [['p', 14, 66.6, 36, 66.6, 1.6, 12]], a: P(30, 51.6, 0, { leg: [0, -88], arm: [10, 12] }), b: P(21.5, 54.7, -40, { leg: [40, -88], arm: [40, 45] }), d3: { stance: 3 } },
  cossack: { view: 'front', a: P(36, 45.5, 0, { foot: [14, 65], foot2: [14, 65], hand: [2.5, 50], hand2: [2.5, 50] }), b: P(41, 57, 0, { foot: [7, 65], foot2: [24, 64.4], ft2: 150, hand: [-1.5, 58], hand2: [6.5, 58] }) },
  box_squat: { view: 'side', props: [['r', 14, 59, 13, 8.4]], a: P(34, 41, 3, { foot: F, hr: [1.5, 1] }), b: P(27, 55.5, 30, { foot: F, hr: [1.5, 1] }), d3: { stance: 6.4, knee: 1.8, grip: 9.5, flare: 3 } },
  squat_oh: { view: 'side', a: P(34, 41, 2, { foot: F, hr: [0.6, -16.2] }), b: P(28.5, 55.5, 22, { foot: F, hr: [-0.2, -16] }), d3: { stance: 6.6, knee: 1.8, grip: 13, flare: 2 } },
  squat_front: { view: 'side', a: P(34, 41, 2, { foot: F, hr: [3.8, 1.2] }), b: P(29.5, 55.5, 16, { foot: F, hr: [3.8, 1.2] }), d3: { stance: 6.4, knee: 1.8, grip: 7, flare: 4.2, el: [6, 0.5] } },
  goblet: { view: 'side', a: P(34, 41, 2, { foot: F, hr: [4.2, 4.6] }), b: P(29.5, 55.5, 14, { foot: F, hr: [4.2, 4.6] }), d3: { stance: 6.6, knee: 2, grip: 2.4, flare: 2.6 } },
  cyclist: { view: 'side', kit: ['wedge'], a: P(34, 41, 2, { foot: [34, 63.6], ft: 100, hr: [4.2, 4.6] }), b: P(32, 55.5, 10, { foot: [34, 63.6], ft: 100, hr: [4.2, 4.6] }), d3: { stance: 3.6, knee: 0.8, grip: 2.4, flare: 2.6 } },
  spanish: { view: 'side', load: 'none', kit: ['band_knees'], a: P(33, 41, 0, { foot: F, hr: [4.5, 4] }), b: P(26.5, 55.5, 8, { foot: F, hr: [4.5, 4] }), d3: { stance: 5, knee: 1.2, grip: 3 } },
  box_jump: { view: 'side', load: 'none', props: [['r', 46, 50.4, 15, 17]], a: P(28, 52, 35, { foot: F, arm: [-45, -30] }), b: P(36, 37.5, 4, { leg: [6, -8], arm: [158, 168] }) },
  deficit_lunge: { view: 'side', props: [['r', 38, 64, 13, 3.4]], a: P(33, 39, 2, { foot: [42, 62], foot2: [30, 65], arm: [0, 5] }), b: P(32, 49, 4, { foot: [42, 62], foot2: [14, 63], ft2: 30, arm: [0, 5] }) },
  rdl1: { view: 'side', a: P(34, 41, 2, { foot: [34, 65], leg2: [-4, -6], arm: [3, 3] }), b: P(31, 41.8, 78, { foot: [33, 65], leg2: [-80, -82], arm: [4, 4] }), d3: { stance: 2.2, grip: 6.6 } },
  good_morning: { view: 'side', a: P(34, 41, 3, { foot: F, hr: [1.5, 1] }), b: P(29, 42, 72, { foot: F, hr: [1.5, 1] }), d3: { stance: 4.6, grip: 9.5, flare: 3 } },
  hinge_hip: { view: 'side', load: 'hip', a: P(31, 42.5, 40, { foot: [36, 65], hand: [46, 38] }), b: P(34, 41, 0, { foot: [36, 65], hand: [46, 38] }), d3: { stance: 4.4, grip: 9 } },
  pins: { view: 'side', kit: ['pins'], a: P(30, 45, 40, { foot: [35, 65], hand: [40, 47.5] }), b: P(34, 41, 2, { foot: [35, 65], arm: [3, 3] }), d3: { stance: 4.6, grip: 7.6, knee: 0.8 } },
  deficit_dl: { view: 'side', props: [['r', 24, 64, 22, 3.4]], a: P(34, 39, 2, { foot: [35, 62], arm: [3, 3] }), b: P(26, 49.5, 55, { foot: [35, 62], hand: [40, 57] }), d3: { stance: 4.6, grip: 7.6, knee: 0.8 } },
  legpress_h: { view: 'side', bench: true, seat: true, load: 'feet', a: P(24, 51, -30, { foot: [40, 46], ft: 180, hh: [3, 2] }), b: P(24, 51, -30, { foot: [46.5, 47], ft: 180, hh: [3, 2] }), d3: { stance: 5.2, knee: 1.2 } },
  legpress_v: { view: 'side', load: 'feet', kit: ['vrails'], props: [['p', 8, 66.3, 34, 66.3, 2.2, 12]], a: P(32, 63, -90, { foot: [38, 47], ft: 90, hh: [-3, 2] }), b: P(32, 63, -90, { foot: [33.5, 39.5], ft: 90, hh: [-3, 2] }), d3: { stance: 5, knee: 1.2 } },
  calf_press: { view: 'side', bench: true, seat: true, load: 'feet', a: P(26, 57, -50, { foot: [42.8, 40.2], ft: -140, hh: [3, 2] }), b: P(26, 57, -50, { foot: [42.8, 40.2], ft: -178, hh: [3, 2] }), d3: { stance: 4, knee: 0.6 } },
  calf_stand: { view: 'side', load: 'none', kit: ['calf_stand'], props: [['r', 33, 66.4, 10, 3]], a: P(33, 41.6, 0, { foot: [32.5, 65.6], ft: 78, hr: [2.2, -0.6] }), b: P(33, 38.4, 0, { foot: [33.5, 62.4], ft: 38, hr: [2.2, -0.6] }), d3: { stance: 3.6, grip: 6.5, flare: 3 } },
  calf_bar: { view: 'side', props: [['r', 33, 66.4, 10, 3]], a: P(33, 41.6, 0, { foot: [32.5, 65.6], ft: 78, hr: [1.5, 1] }), b: P(33, 38.4, 0, { foot: [33.5, 62.4], ft: 38, hr: [1.5, 1] }), d3: { stance: 3.6, grip: 9.5, flare: 3 } },
  donkey_calf: { view: 'side', load: 'none', props: [['r', 33, 66.4, 10, 3], ['r', 51, 43.5, 8, 23.9]], a: P(32, 41.5, 85, { foot: [33.5, 65.6], ft: 78, hand: [52, 42.5] }), b: P(32, 38.4, 85, { foot: [34.5, 62.4], ft: 38, hand: [52, 42.5] }), d3: { stance: 3.6, grip: 6 } },
  tib_wall: { view: 'side', props: [['w', 23.5]], a: P(29, 41.5, -6, { foot: [37, 65], ft: 90, arm: [4, 6] }), b: P(29, 41.5, -6, { foot: [37, 65], ft: 128, arm: [4, 6] }), d3: { stance: 3.4 } },
  // Glúteos e isquios en el suelo
  bridge: { view: 'side', load: 'hip', a: P(33, 64.2, -90, { foot: [44, 65], arm: [90, 90] }), b: P(28.9, 55, -136, { foot: [44, 65], arm: [90, 90], hd: 46 }), d3: { stance: 4.6, knee: 1 } },
  bridge1: { view: 'side', load: 'hip', a: P(33, 64.2, -90, { foot: [44, 65], leg2: [130, 130], arm: [90, 90] }), b: P(28.9, 55, -136, { foot: [44, 65], leg2: [128, 128], arm: [90, 90], hd: 46 }), d3: { stance: 3, knee: 0.8 } },
  frog_pump: { view: 'side', load: 'hip', a: P(33, 64.2, -90, { foot: [40, 65], arm: [90, 90] }), b: P(29.5, 56, -132, { foot: [40, 65], arm: [90, 90], hd: 42 }), d3: { stance: 1, knee: 6.5 } },
  floor_curl: { view: 'side', load: 'ball', a: P(31.5, 58.5, -117, { foot: [52.9, 47.6], ft: 170, arm: [90, 90], hd: 27 }), b: P(27, 53.5, -146, { foot: [42, 50], ft: 160, arm: [90, 90], hd: 56 }), d3: { stance: 2.4, knee: 0.8 } },
  slider_curl: { view: 'side', load: 'none', a: P(32, 59.3, -113, { foot: [54, 65], ft: 170, arm: [90, 90], hd: 23 }), b: P(28.9, 55, -136, { foot: [44, 65], arm: [90, 90], hd: 46 }), d3: { stance: 3, knee: 0.8 } },
  susp_leg_curl: { view: 'side', load: 'none', kit: ['foot_straps'], a: P(31.5, 58.5, -117, { foot: [52.9, 47.6], ft: 170, arm: [90, 90], hd: 27 }), b: P(27, 53.5, -146, { foot: [42, 50], ft: 160, arm: [90, 90], hd: 56 }), d3: { stance: 2.4, knee: 0.8 } },
  donkey_kick: { view: 'side', load: 'none', a: QUAD(), b: QUAD({ leg: [-100, 180] }), d3: { grip: 6.4, stance: 3.6 } },
  fire_hydrant: { view: 'side', load: 'none', a: QUAD(), b: QUAD(), d3: { grip: 6.4, stance: 3.6, abd: [0, 62] }, cam: { az: -0.5, el: 0.45 } },
  kick_band: { view: 'side', load: 'none', a: QUAD(), b: QUAD({ leg: [-96, -96] }), d3: { grip: 6.4, stance: 3.6 } },
  bird_dog: { view: 'side', load: 'none', a: QUAD({ hand2: [39.5, 65.6] }), b: QUAD({ leg: [-94, -94], arm2: [96, 96] }), d3: { grip: 6.4, stance: 3.6 } },
  superman: { view: 'side', load: 'none', a: P(30, 64.5, 90, { arm: [89, 89], leg: [-89, -89] }), b: P(30, 64, 84, { arm: [102, 102], leg: [-100, -100] }), d3: { grip: 6, stance: 3 } },
  reverse_hyper: { view: 'side', bench: 'front', load: 'ankle', stack: [58, 36], a: P(30, 40, 90, { leg: [2, 0], hand: [50, 41] }), b: P(30, 40, 90, { leg: [-88, -88], hand: [50, 41] }), d3: { stance: 3, grip: 7 } },
  // Abductores y aductores
  'abduction@m': { view: 'front', load: 'knee', kit: ['abd_machine'], props: [['l', 25, 53.6, 47, 53.6, 3]], a: P(36, 49.5, 0, { leg: [30, 2], kT: 0.42, arm: [8, 12] }), b: P(36, 49.5, 0, { leg: [80, 4], kT: 0.9, arm: [8, 12] }) },
  'adduction@m': { view: 'front', load: 'knee', kit: ['abd_machine'], props: [['l', 25, 53.6, 47, 53.6, 3]], a: P(36, 49.5, 0, { leg: [80, 4], kT: 0.9, arm: [8, 12] }), b: P(36, 49.5, 0, { leg: [30, 2], kT: 0.42, arm: [8, 12] }) },
  abd_stand: { view: 'front', load: 'none', kit: ['ankle_cable'], anchor: [14, 64], a: fr({ leg: [3, 3], leg2: [3, 3], hand2: [8, 44] }), b: fr({ leg: [40, 40], leg2: [3, 3], hand2: [8, 44] }) },
  add_stand: { view: 'front', load: 'none', kit: ['ankle_cable'], anchor: [60, 64], a: fr({ leg: [26, 26], leg2: [3, 3], hand2: [8, 44] }), b: fr({ leg: [-10, -10], leg2: [3, 3], hand2: [8, 44] }) },
  band_walk: { view: 'front', load: 'legband', bandAt: 'ankle', a: P(36, 45.5, 0, { foot: [6, 65], foot2: [6, 65], arm: [10, 40] }), b: P(38, 45.5, 0, { foot: [11.5, 65], foot2: [4.5, 65], arm: [10, 40] }) },
  side_abd: { view: 'front', load: 'none', props: [['p', 8, 66.6, 52, 66.6, 1.6, 12]], a: SIDE_LIE(), b: SIDE_LIE({ leg2: [125, 125] }) },
  clamshell: { view: 'front', load: 'legband', bandAt: 'knee', props: [['p', 8, 66.6, 52, 66.6, 1.6, 12]], a: SIDE_LIE({ leg: [-90, -80], leg2: [90, 80], kT: 0.55 }), b: SIDE_LIE({ leg: [-90, -80], leg2: [140, 70], kT: 0.55 }) },
  // Zona media
  russian_twist: { view: 'front', cam: { az: -0.95, el: 0.3 }, a: P(36, 62.5, -8, { sit: true, kT: 0.75, leg: [178, 4], hand: [10, 55], hand2: [-8, 56], e2: -1 }), b: P(36, 62.5, 8, { sit: true, kT: 0.75, leg: [178, 4], hand: [-8, 56], hand2: [10, 55], e: -1 }) },
  side_plank: still('front', P(28, 52.5, 66, { leg: [-66, -66], leg2: [66, 66], hand: [14.6, 66], arm2: [180, 180] })),
  side_plank_cph: still('front', P(28, 50.5, 66, { leg: [-66, -66], leg2: [66, 66], hand: [14.6, 64], arm2: [180, 180] }), { props: [['r', 2, 58.4, 14, 9]] }),
  side_bend_45: { view: 'front', props: [['p', 25, 53, 34, 46, 3, 8], ['l', 30, 51, 30, 67, 2.2], ['p', 5, 64, 14, 59, 2.4, 8], ['l', 9, 63, 9, 67, 2.2], ['l', 9, 67, 30, 67, 2.2]], a: P(30, 47, 52, { leg: [-52, -52], leg2: [52, 52], hr: [1, 4] }), b: P(30, 47, -6, { leg: [-52, -52], leg2: [52, 52], hr: [1, 4] }) },
  dead_bug: { view: 'side', load: 'none', a: P(37, 64.3, -90, { leg: [180, 90], leg2: [180, 90], arm: [180, 180], arm2: [180, 180] }), b: P(37, 64.3, -90, { leg: [95, 95], leg2: [180, 90], arm: [180, 180], arm2: [-95, -95] }), d3: { grip: 6, stance: 3.4 } },
  mountain: { view: 'side', load: 'none', a: P(31, 52, 75, { hand: [44.5, 65], foot: [9, 63], foot2: [27, 62], ft: 20, ft2: 30 }), b: P(31, 52, 75, { hand: [44.5, 65], foot: [27, 62], foot2: [9, 63], ft: 30, ft2: 20 }), d3: { grip: 6.5, stance: 3 } },
  fitball_tuck: { view: 'side', load: 'ball', a: P(31, 49, 77, { hand: [44.5, 65], foot: [8, 46.5], ft: 20 }), b: P(31, 47, 80, { hand: [44.5, 65], foot: [24, 47.5], ft: 40 }), d3: { grip: 6.5, stance: 2.4 } },
  susp_pike: { view: 'side', load: 'none', kit: ['foot_straps'], a: P(31, 51, 80, { hand: [44.5, 65], foot: [8, 55], ft: 20 }), b: P(31, 40, 130, { hand: [44.5, 65], foot: [14, 57] }), d3: { grip: 6.5, stance: 2.4 } },
  decline_crunch: { view: 'side', bench: true, kit: ['hooks'], a: P(36, 50, -112, { leg: [128, 30], hr: [2.2, -3.8], hd: 6 }), b: P(36, 50, -55, { leg: [128, 30], hr: [2.2, -3.8], hd: 14 }), d3: { stance: 3.4, grip: 6, flare: 5 } },
  decline_situp: { view: 'side', bench: true, kit: ['hooks'], a: P(36, 50, -112, { leg: [128, 30], hr: [2.6, 2], hd: 6 }), b: P(36, 50, -12, { leg: [128, 30], hr: [2.6, 2], hd: 6 }), d3: { stance: 3.4, grip: 3, flare: 2 } },
  ghd_situp: { view: 'side', kit: ['ghd'], a: P(34, 41, -115, { leg: [95, 80], hr: [2.6, 2], hd: 10 }), b: P(34, 41, -10, { leg: [95, 80], hr: [2.6, 2] }), d3: { stance: 3, grip: 3, flare: 2 } },
  fitball_crunch: { view: 'side', props: [['b', 34, 58.2, 9.2]], a: P(38, 50.6, -100, { foot: [52, 65], hr: [2.2, -3.8], hd: 4 }), b: P(38, 50.6, -55, { foot: [52, 65], hr: [2.2, -3.8], hd: 12 }), d3: { stance: 4, grip: 6, flare: 5 } },
  v_up: { view: 'side', a: P(36, 64.3, -90, { leg: [90, 90], arm: [-90, -90] }), b: P(34, 64, -40, { leg: [140, 140], arm: [130, 130] }), d3: { stance: 2.4, grip: 6 } },
  reverse_crunch: { view: 'side', cam: { az: 0.14, el: 0.2 }, a: P(36, 64.3, -90, { leg: [180, 92], arm: [90, 90] }), b: P(34, 61.2, -105, { leg: [-155, 160], arm: [90, 90] }), d3: { stance: 2.6 } },
  lying_raise: { view: 'side', cam: { az: 0.14, el: 0.2 }, a: P(37, 64.3, -90, { leg: [88, 88], arm: [90, 90] }), b: P(37, 64.3, -90, { leg: [178, 178], arm: [90, 90] }), d3: { stance: 2.4 } },
  captain: { view: 'side', kit: ['captain'], a: P(34, 42, 0, { hand: [42.5, 37.6], leg: [2, 2] }), b: P(34, 42, -4, { hand: [42.5, 37.6], leg: [95, 0] }), d3: { grip: 7, flare: 1.6, stance: 2.6 } },
  dragon_flag: { view: 'side', props: [['k', 4, 34, 50.2]], a: P(33.4, 38.1, -135, { leg: [135, 135], hand: [13, 48.5], hd: 45 }), b: P(37, 45.2, -100, { leg: [100, 100], hand: [13, 48.5], hd: 10 }), d3: { grip: 5, stance: 2.2 } },
  'crunch@cs': { view: 'side', anchor: [22, 6], a: P(33, 41, 4, { foot: F, hr: [2, -3.5] }), b: P(30, 42, 40, { foot: F, hr: [2, -3.5] }), d3: { stance: 4.4, grip: 2.4, flare: 4 } },
  rotation_seated: { view: 'front', load: 'none', kit: ['rotary'], props: [SEAT_F], a: P(36, 49.5, -6, { sit: true, leg: [14, 2], hand: [8, 40], hand2: [-6, 41], e2: -1 }), b: P(36, 49.5, 6, { sit: true, leg: [14, 2], hand: [-6, 41], hand2: [8, 40], e: -1 }) },
  // Máquinas de espalda baja y cuello
  back_ext_machine: { view: 'side', bench: false, seat: true, load: 'none', kit: ['back_pad'], a: P(24, 51, 38, { foot: [40, 65], hr: [2.5, 2.5] }), b: P(24, 51, -12, { foot: [40, 65], hr: [2.5, 2.5] }), d3: { stance: 4, grip: 3, flare: 2 } },
  neck_machine: { view: 'side', bench: true, seat: true, load: 'none', kit: ['neck_pad'], a: P(24, 51, -4, { foot: [40, 65], hand: [31, 48], hd: -18 }), b: P(24, 51, -4, { foot: [40, 65], hand: [31, 48], hd: 30 }), d3: { stance: 4, grip: 6 } },
  // Funcional y potencia
  jumprope: { view: 'side', load: 'none', kit: ['jumprope'], a: P(34, 41, 0, { foot: [34, 64.6], ft: 70, arm: [14, 50] }), b: P(34, 38.6, 0, { foot: [34, 62.4], ft: 50, arm: [14, 50] }), d3: { grip: 8.5, stance: 2.4 } },
  hammer: { view: 'side', load: 'none', kit: ['hammer'], a: P(33, 42, -6, { foot: [36, 65], foot2: [26, 65], hand: [29, 20] }), b: P(31, 44, 40, { foot: [36, 65], foot2: [26, 65], hand: [46, 52] }), d3: { grip: 1.4, stance: 4 } },
  tire: { view: 'side', load: 'none', kit: ['tire'], a: P(27, 52, 55, { foot: [34, 65], hand: [44, 63.5] }), b: P(33, 43, 10, { foot: [36, 65], foot2: [26, 64], hand: [47, 40] }), d3: { grip: 7, stance: 4.6 } },
  sled_rope: { view: 'side', load: 'none', kit: ['sled_rope'], a: P(30, 43, -10, { foot: [36, 65], foot2: [26, 65], hand: [46, 33], hand2: [42, 37] }), b: P(30, 43, -12, { foot: [36, 65], foot2: [26, 65], hand: [37, 40], hand2: [46, 33] }), d3: { grip: 1, stance: 4 } },
  yoke: { view: 'side', load: 'none', kit: ['yoke'], a: P(34, 41.8, 2, { foot: [41, 65], foot2: [27, 65], ft2: 60, hr: [0.2, -1.5] }), b: P(34, 41.8, 2, { foot: [27, 65], foot2: [41, 65], ft: 60, hr: [0.2, -1.5] }), d3: { grip: 14, flare: 4 } },
  carry_chest: { view: 'side', load: 'none', kit: ['sandbag'], a: P(34, 41.8, 2, { foot: [41, 65], foot2: [27, 65], ft2: 60, hr: [4.6, 4.4] }), b: P(34, 41.8, 2, { foot: [27, 65], foot2: [41, 65], ft: 60, hr: [4.6, 4.4] }), d3: { grip: 3.4, flare: 3 } },
  carry_rack: { view: 'side', a: P(34, 41.8, 2, { foot: [41, 65], foot2: [27, 65], ft2: 60, hr: [3.6, 1.6] }), b: P(34, 41.8, 2, { foot: [27, 65], foot2: [41, 65], ft: 60, hr: [3.6, 1.6] }), d3: { grip: 6, flare: 3.6 } },
  carry_oh: { view: 'side', a: P(34, 41.8, 2, { foot: [41, 65], foot2: [27, 65], ft2: 60, hr: [0.6, -16] }), b: P(34, 41.8, 2, { foot: [27, 65], foot2: [41, 65], ft: 60, hr: [0.6, -16] }), d3: { grip: 7, flare: 2 } },
  lunge_bag: { view: 'side', load: 'none', kit: ['sandbag'], a: P(33, 41, 2, { foot: [36, 65], foot2: [30, 65], hr: [4.6, 4.4] }), b: P(32, 50, 4, { foot: [44, 65], foot2: [14, 63], ft2: 30, hr: [4.6, 4.4] }), d3: { grip: 3.4, flare: 3 } },
  bag_clean: { view: 'side', load: 'none', kit: ['sandbag'], a: P(26, 51, 52, { hand: [38, 59], foot: [35, 65] }), b: P(34, 41, 0, { hand: [39, 32], foot: [35, 65] }), d3: { grip: 3.4, stance: 5 } },
});
// Jalón en polea con su estación (torre, viga alta, asiento y rodillo).
(SCENES.pulldown as Scene).kit = ['pulldown'];
SCENES['shrug@c'] = { ...(SCENES.shrug as Scene), anchor: [14, 64] };
SCENES['shrug@m'] = { ...(SCENES.shrug as Scene), kit: ['shrug_machine'] };
SCENES['legcurl@cs'] = { ...(SCENES['legcurl@s'] as Scene), anchor: [62, 64], props: [['l', 49, 29, 49, 67, 2]] };
(SCENES.legcurl as Scene).props = [['r', 15, 55.6, 36, 3], ['l', 20, 58.6, 20, 67, 2], ['l', 46, 58.6, 46, 67, 2], ['l', 46, 59.4, 51, 59.4, 1.8]];
SCENES.hipthrust1 = { ...(SCENES.hipthrust as Scene), a: { ...(SCENES.hipthrust as Scene).a, leg2: [120, 120] }, b: { ...(SCENES.hipthrust as Scene).b, leg2: [100, 100] } };
SCENES['dip@m'] = { ...(SCENES['dip@m'] as Scene) };

// Variantes con banco, cable o implemento propios que su patrón general no muestra.
const NECK_SUP = P(44, 48, -90, { foot: [57, 65] }), NECK_PRO = P(44, 48, 90, { foot: [28, 63], ft: 20 });
Object.assign(SCENES, {
  // Curl inclinado: sentado en el banco a 45–60°, brazos colgando por detrás del tronco.
  curl_incline: { view: 'side', bench: true, cam: { az: 0.95, el: 0.1 }, a: P(46, 51, -55, { arm: [-8, -6], foot: [58, 65], hd: 12 }), b: P(46, 51, -55, { arm: [-8, 150], foot: [58, 65], hd: 12 }), d3: { grip: 7.4, flare: 0.4, stance: 4.2 } },
  // Aperturas tumbado en banco plano entre dos poleas bajas.
  'fly_bench@c': { ...(SCENES.fly as Scene), anchor: [36, 62], anchorZ: 27 },
  // Remo en barra T con apoyo de pecho: tumbado en la almohadilla inclinada, palanca con su eje adelante y abajo.
  row_tbar: { view: 'side', bench: 'front', cam: { az: -0.3, el: 0.3 }, stack: [52, 44], pivot: [60, 61], a: P(30, 49.5, 50, { hand: [40.5, 58.5], foot: [12.5, 63.8], ft: 40 }), b: P(30, 49.5, 50, { hand: [36.8, 49.5], foot: [12.5, 63.8], ft: 40 }), d3: { grip: 6.2, flare: 3, stance: 3.6 } },
  // Pull through: de espaldas a la polea baja, el cable pasa entre las piernas.
  'hinge@c': { view: 'side', anchor: [6, 61], cam: { az: -0.42, el: 0.2 }, a: P(34, 41, 3, { foot: [35, 65], arm: [8, 10] }), b: P(28, 43, 68, { foot: [35, 65], arm: [-28, -32] }), d3: { stance: 5.6, grip: 1.6, knee: 1.2 } },
  // Extensión de core en suspensión: cuerpo rígido desde los pies, brazos de delante del pecho a sobre la cabeza.
  'rollout@b': { view: 'side', anchor: [62, 2], a: P(29.5, 42.5, 18, { foot: [22, 65], ft: 60, hand: [48, 33] }), b: P(40.2, 49.8, 50, { foot: [22, 65], ft: 60, hand: [62, 31] }), d3: { grip: 4, flare: 1, stance: 3 } },
  // Salto con barra hexagonal: la barra en las manos, brazos estirados.
  jump_trap: { view: 'side', a: P(28, 52, 35, { foot: F, arm: [0, 0] }), b: P(36, 37.5, 4, { leg: [6, -8], arm: [2, 2] }), d3: { grip: 7.4, stance: 4.6, knee: 1 } },
  // Arrancada: de la barra bajo las rodillas a los brazos estirados sobre la cabeza. Tirón: termina en la triple extensión.
  snatch: { view: 'side', a: P(26, 50, 55, { hand: [40, 56], foot: [35, 65] }), b: P(34, 41, 0, { foot: [35, 65], hand: [35, 7.8] }), d3: { grip: 12.5, flare: 2, stance: 4.6, knee: 1 } },
  snatch1: { view: 'side', one: true, a: P(26, 50, 55, { hand: [40, 56], foot: [35, 65] }), b: P(34, 41, 0, { foot: [35, 65], hand: [35, 7.8] }), d3: { grip: 5.2, flare: 1, stance: 4.6, knee: 1 } },
  pull_oly: { view: 'side', a: P(26, 50, 55, { hand: [40, 56], foot: [35, 65] }), b: P(34, 38.6, -4, { foot: [35.5, 62.6], ft: 35, arm: [6, 6] }), d3: { grip: 7.6, stance: 4.6, knee: 1 } },
  // Balón a la pared: el lanzamiento termina contra la pared de enfrente.
  thruster_wall: { ...(SCENES.thruster as Scene), props: [['w', 52]], cam: { az: 0.14, el: 0.2 }, d3: { stance: 6, knee: 1.6, grip: 4.6, flare: 3 } },
  // Curl de muñeca por detrás: de pie, barra tras los glúteos.
  wrist_behind: { view: 'side', a: st({ arm: [-18, -16], w: 8 }), b: st({ arm: [-18, -16], w: -62 }), d3: { grip: 6, flare: 0.2, stance: 4 } },
  // Curl femoral arrodillado: antebrazos en su almohadilla, rodilla de apoyo en la colchoneta, el tobillo bajo el rodillo.
  legcurl_kneel: { view: 'side', load: 'ankle', stack: [-2, 40], props: [['p', 32.5, 61.4, 47.5, 61.4, 2.2, 10, 0, 1], ['p', 16, 66.6, 31, 66.6, 1.4, 9]], a: P(24, 52.5, 78, { arm: [0, 90], leg: [-35, -95], leg2: [0, -88] }), b: P(24, 52.5, 78, { arm: [0, 90], leg: [-35, 150], leg2: [0, -88] }), d3: { grip: 5, flare: 1, stance: 3.4 } },
  // Cuello con disco tumbado en banco plano, la cabeza fuera del banco: boca arriba (flexión) y boca abajo (extensión).
  neck_sup: { view: 'side', load: 'head', props: [['k', 31.5, 49, 51.3]], a: { ...NECK_SUP, hd: -30, hand: [23.6, 48] }, b: { ...NECK_SUP, hd: 40, hand: [28.3, 41.3] }, d3: { grip: 3.4, flare: 4, stance: 3.4 } },
  // Flexiones y plancha con el disco sobre la espalda.
  pushup_w: { ...(SCENES.pushup as Scene), load: 'back' },
  plank_w: { ...(SCENES.plank as Scene), load: 'back' },
  neck_pro: { view: 'side', load: 'nape', props: [['k', 42.5, 57.5, 51.3]], a: { ...NECK_PRO, hd: 30, hand: [64.4, 48] }, b: { ...NECK_PRO, hd: -40, hand: [59.7, 41.3] }, d3: { grip: 3.4, flare: 4, stance: 3.4 } },
});

// Profundidad de cada patrón, según su ejecución: agarre algo más ancho que los hombros y codos abiertos en los
// empujes horizontales, pies al ancho de hombros con las rodillas siguiendo la punta del pie en la sentadilla,
// agarre cerrado en las extensiones de tríceps, pies en línea en la zancada.
const D3: Record<string, NonNullable<Scene['d3']>> = {
  // En los press el codo baja por detrás del plano del pecho y algo hacia la cadera: el antebrazo queda detrás de la mano.
  press_h: { grip: 10, flare: 5.5, el: [-5, -2] }, 'press_h@m': { grip: 8.5, flare: 5, el: [-5, -2] }, 'press_h@c': { grip: 7, flare: 3, el: [-5, -2] }, press_incline: { grip: 10, flare: 5.5, el: [-5, -2] }, 'press_incline@m': { grip: 8.5, flare: 5, el: [-5, -2] },
  press_decline: { grip: 10, flare: 5.5, el: [-5, -2] }, 'press_decline@m': { grip: 8.5, flare: 5, el: [-5, -2] }, pushup: { grip: 8.5, flare: 4, stance: 2.6 }, dip: { grip: 6.9, flare: 1.6, stance: 2.4 }, 'dip@m': { grip: 7, flare: 2 },
  press_oh: { grip: 8.2, flare: 4.5, stance: 4.6 }, 'press_oh@m': { grip: 8.5, flare: 5 }, raise_front: { grip: 6 }, facepull: { grip: 4.6, flare: 7 },
  row: { grip: 7.6, flare: 2.6, stance: 4.6 }, 'row@m': { grip: 6.2, flare: 2 }, 'row@c': { grip: 3.2, flare: 1.4 }, 'row@b': { grip: 7.6, flare: 3 }, pullover: { grip: 3.4, flare: 1.5 },
  curl: { grip: 6, flare: 0.3 }, 'curl@m': { grip: 5, flare: 0.6 }, curl_rev: { grip: 6, flare: 0.5 }, tri_down: { grip: 3, flare: 0.5 }, tri_oh: { grip: 3, flare: 1.6 }, tri_lying: { grip: 4, flare: 1 },
  tri_kick: { flare: 0.4 }, wrist_flex: { grip: 4.6, stance: 5 }, wrist_ext: { grip: 4.6, stance: 5 },
  squat: { stance: 6.4, knee: 1.8, grip: 9.5, flare: 3 }, 'squat@m': { stance: 5.6, knee: 1.2 }, legpress: { stance: 5.2, knee: 1.2 }, lunge: { stance: 3 }, stepup: { stance: 3.2 },
  hinge: { stance: 4.4, grip: 7.4 }, deadlift: { stance: 4.6, grip: 7.6, knee: 0.8 }, hipthrust: { stance: 5.6, knee: 1 }, calf: { stance: 3.6 }, legext: { stance: 4 }, legcurl: { stance: 3.6 },
  swing: { stance: 6.6, knee: 1.5, grip: 2.2 }, oly: { stance: 5.6, grip: 9.5, flare: 3 }, thruster: { stance: 6, knee: 1.6, grip: 8.5, flare: 3 }, jump: { stance: 5 }, carry: { grip: 7.4 },
  situp: { stance: 3.6 }, crunch: { stance: 3.6 }, rollout: { grip: 6 }, plank: { grip: 6, stance: 3 }, sled: { grip: 6 },
};
// El press cerrado comparte postura con el de banca, pero con las manos al ancho de los hombros y los codos pegados.
SCENES.press_close = { ...(SCENES.press_h as Scene), d3: { grip: 4.8, flare: 1.2, el: [-5, -3] } };
for (const k in D3) { const sc = SCENES[k]; if (sc && typeof sc !== 'string' && !sc.d3) sc.d3 = D3[k]; }
// Mismo movimiento con el implemento en una sola mano.
const ONE: Record<string, string> = {};
for (const k of ['press_oh', 'press_h', 'row', 'curl', 'tri_down', 'tri_oh', 'fly@c', 'row@m', 'swing', 'oly', 'carry', 'sidebend', 'rot_ext', 'rot_int', 'raise_lat', 'raise_front', 'carry_rack', 'carry_oh', 'rdl1', 'tri_kick']) {
  const sc = byKey(k); if (sc) { SCENES[k + '1'] = { ...sc, one: true }; ONE[k] = k + '1'; }
}

/** Ejercicios cuya postura no es la general de su patrón. */
const BY_ID: Record<string, string> = {
  incline_db_fly: 'fly_incline', incline_cable_fly: 'fly_incline',
  seated_calf_raise: 'calf_seated', seated_calf_raise_machine: 'calf_seated', suspension_pike: 'plank', fitball_pike: 'plank',
  wall_sit: 'wallsit', handstand_hold: 'handstand', handstand_push_up: 'hspu', l_sit: 'lsit', hollow_hold: 'hollow', front_lever: 'frontlever',
  ring_support_hold: 'support', dead_hang: 'hang', lying_leg_curl: 'legcurl', leg_curl_lever: 'legcurl', kneeling_leg_curl: 'legcurl_kneel',
  standing_leg_curl: 'legcurl@s', assisted_dip_machine: 'dip', assisted_pull_up_machine: 'pullup', glute_ham_raise: 'nordic',
  incline_push_up: 'pushup', pike_push_up: 'pushup', toes_to_bar: 'legraise', copenhagen_plank: 'plank', side_plank: 'plank',
};

// Ejercicios que tienen su propia escena (variantes con banco, máquina, apoyo o implemento distinto al del patrón).
Object.assign(BY_ID, {
  db_row: 'row_bench1', seal_row: 'seal_row', chest_supported_db_row: 'row_incline', renegade_row: 'renegade',
  floor_press: 'floor_press', db_floor_press: 'floor_press', kb_floor_press: 'floor_press', svend_press: 'press_h@c',
  incline_push_up: 'pushup_incline', decline_push_up: 'pushup_decline', deficit_push_up: 'pushup_deficit', pike_push_up: 'pike',
  ring_dip: 'ring_dip', ring_support_hold: 'ring_support', bench_dip: 'bench_dip',
  pulldown_convergent: 'pulldown@m', iso_pulldown_lever: 'pulldown@m', pulldown_machine: 'pulldown', lat_pulldown_single: 'pulldown1',
  band_assisted_pull_up: 'pullup_band', assisted_pull_up_machine: 'pullup_assist', rope_climb: 'rope_climb',
  z_press: 'press_oh_floor', seated_barbell_press: 'press_oh@m', smith_shoulder_press: 'press_oh@m', band_shoulder_press: 'press_oh',
  lateral_raise_seated: 'raise_lat_seated', lateral_raise_machine: 'lat_raise_machine', lateral_raise_lever: 'lat_raise_machine',
  rear_delt_fly_db: 'raise_rear_bent', rear_delt_fly_incline: 'raise_rear_bench', y_raise: 'y_raise_bench', rear_delt_fly_cable: 'raise_rear@c', band_pull_apart: 'raise_rear',
  lateral_raise_incline: 'lat_raise_side', external_rotation_db: 'side_ext_rot',
  spider_curl: 'spider_curl', concentration_curl: 'conc_curl', db_preacher_curl: 'curl@m', ez_preacher_curl: 'curl@m', cable_curl_high: 'curl_high', suspension_curl: 'susp_curl',
  suspension_triceps_extension: 'susp_tri', triceps_machine: 'tri_machine', triceps_extension_lever: 'tri_machine',
  cable_wrist_curl: 'wrist_flex@c', wrist_roller: 'roller', plate_pinch: 'pinch',
  bulgarian_split_squat: 'split_bench', pistol_squat: 'pistol', suspension_pistol: 'pistol', sissy_squat: 'sissy', reverse_nordic: 'reverse_nordic',
  cossack_squat: 'cossack', lateral_lunge: 'cossack', box_squat: 'box_squat', overhead_squat: 'squat_oh', front_squat: 'squat_front', zercher_squat: 'squat_front',
  goblet_squat: 'goblet', kb_goblet_squat: 'goblet', kb_front_squat: 'squat_front', cyclist_squat: 'cyclist', spanish_squat: 'spanish',
  box_jump: 'box_jump', jumping_lunge: 'lunge', deficit_reverse_lunge: 'deficit_lunge',
  single_leg_rdl: 'rdl1', kb_single_leg_rdl: 'rdl11', good_morning: 'good_morning', band_good_morning: 'good_morning',
  standing_hip_thrust_machine: 'hinge_hip', rack_pull: 'pins', rack_pull_high: 'pins', deficit_deadlift: 'deficit_dl',
  leg_press_horizontal: 'legpress_h', leg_press_vertical: 'legpress_v', leg_press_calf: 'calf_press', calf_extension_machine: 'calf_press',
  standing_calf_raise: 'calf_stand', hack_calf_raise: 'calf_stand', smith_calf_raise: 'calf_bar', barbell_calf_raise: 'calf_bar', donkey_calf_raise: 'donkey_calf',
  tibialis_raise_wall: 'tib_wall',
  glute_bridge: 'bridge', barbell_glute_bridge: 'bridge', single_leg_glute_bridge: 'bridge1', single_leg_hip_thrust: 'hipthrust1', frog_pump: 'frog_pump',
  fitball_leg_curl: 'floor_curl', slider_leg_curl: 'slider_curl', suspension_leg_curl: 'susp_leg_curl', cable_leg_curl: 'legcurl@cs',
  donkey_kick: 'donkey_kick', fire_hydrant: 'fire_hydrant', band_kickback: 'kick_band', bird_dog: 'bird_dog', superman: 'superman', reverse_hyper: 'reverse_hyper',
  hip_abduction_standing_machine: 'abd_stand', hip_abduction_cable: 'abd_stand', hip_adduction_cable: 'add_stand', hip_adduction_band: 'add_stand', lateral_band_walk: 'band_walk',
  side_lying_abduction: 'side_abd', clamshell: 'clamshell', copenhagen_plank: 'side_plank_cph', side_plank: 'side_plank',
  russian_twist: 'russian_twist', side_bend_45: 'side_bend_45', dead_bug: 'dead_bug', mountain_climber: 'mountain', fitball_pike: 'fitball_tuck', suspension_pike: 'susp_pike',
  decline_crunch: 'decline_crunch', decline_sit_up: 'decline_situp', ghd_sit_up: 'ghd_situp', fitball_crunch: 'fitball_crunch', v_up: 'v_up', reverse_crunch: 'reverse_crunch',
  lying_leg_raise: 'lying_raise', captain_chair_raise: 'captain', dragon_flag: 'dragon_flag', cable_crunch_standing: 'crunch@cs', torso_rotation_machine: 'rotation_seated',
  back_extension_machine: 'back_ext_machine', neck_machine: 'neck_machine',
  jump_rope: 'jumprope', sledgehammer_swing: 'hammer', tire_flip: 'tire', sled_pull_rope: 'sled_rope', yoke_walk: 'yoke',
  sandbag_carry: 'carry_chest', sandbag_lunge: 'lunge_bag', sandbag_clean: 'bag_clean', sandbag_over_shoulder: 'bag_clean',
  kb_rack_carry: 'carry_rack', overhead_carry: 'carry_oh1',
  // Con el implemento en una sola mano
  single_arm_db_press: 'press_oh1', kb_press: 'press_oh1', kb_bottoms_up_press: 'press_oh1', landmine_press: 'press_oh1', single_arm_db_bench: 'press_h1',
  meadows_row: 'row1', cable_row_single: 'row@m1', pushdown_single: 'tri_down1', cable_fly_single: 'fly@c1', kb_swing_single: 'swing1',
  db_snatch: 'snatch1', kb_snatch: 'snatch1', kb_clean: 'oly1', kb_clean_press: 'oly1', suitcase_carry: 'carry1', kb_windmill: 'sidebend1',
  side_bend_db: 'sidebend1', side_bend_cable: 'sidebend1', external_rotation_cable: 'rot_ext1', external_rotation_band: 'rot_ext1', internal_rotation_cable: 'rot_int1',
});

// Variantes que su patrón dibujaba con otra postura o sin su equipo.
Object.assign(BY_ID, {
  incline_db_curl: 'curl_incline', cable_fly_bench: 'fly_bench@c', t_bar_row_supported: 'row_tbar', cable_pull_through: 'hinge@c',
  suspension_fallout: 'rollout@b', trap_bar_jump: 'jump_trap', snatch: 'snatch', power_snatch: 'snatch', push_jerk: 'press_oh', clean_pull: 'pull_oly',
  wall_ball: 'thruster_wall', behind_back_wrist_curl: 'wrist_behind', weighted_push_up: 'pushup_w', plank_weighted: 'plank_w', neck_flexion_plate: 'neck_sup', neck_extension_plate: 'neck_pro',
});

const CLASS: Partial<Record<Equipment, string>> = { machine: '@m', convergent: '@m', lever: '@m', isolation_machine: '@m', cable: '@c', band: '@c', bodyweight: '@b', suspension: '@b' };

/** Patrón por defecto de un ejercicio propio, según su músculo principal y si es multiarticular. */
const GUESS: Record<Muscle, [string, string]> = {
  chest: ['press_h', 'fly'], back: ['row', 'pullover'], traps: ['shrug', 'shrug'], shoulders: ['press_oh', 'raise_lat'], biceps: ['curl', 'curl'],
  triceps: ['press_close', 'tri_down'], forearms: ['carry', 'wrist_flex'], abs: ['situp', 'crunch'], obliques: ['rotation', 'sidebend'],
  lowerback: ['deadlift', 'backext'], glutes: ['hipthrust', 'kickback'], abductors: ['abduction', 'abduction'], adductors: ['adduction', 'adduction'],
  quads: ['squat', 'legext'], hamstrings: ['hinge', 'legcurl'], calves: ['calf', 'calf'], tibialis: ['tibia', 'tibia'], neck: ['neck', 'neck'],
};

function byKey(key: string): Scene | null {
  let s = SCENES[key];
  for (let i = 0; typeof s === 'string' && i < 4; i++) s = SCENES[s];
  return s && typeof s !== 'string' ? s : null;
}

export function sceneFor(ex: { id: string; primary: Muscle; type: ExType; equipment: Equipment }, pattern: string | undefined): Scene {
  const pat = pattern ?? GUESS[ex.primary][ex.type === 'compound' ? 0 : 1];
  return (BY_ID[ex.id] && byKey(BY_ID[ex.id])) || byKey(pat + (CLASS[ex.equipment] ?? '')) || byKey(pat) || byKey('squat')!;
}
