/*
 * Exercise pictograms, drawn in-house (no third-party artwork, no attribution needed).
 *
 * A pictogram is a pose (figure + bench/seat) plus an interchangeable equipment
 * layer. Everything lives on a 512x512 grid and is painted with currentColor:
 *   - figure: round head + torso/limb segments as thick round-capped strokes (LW)
 *   - equipment and benches: thinner strokes (GW) and simple shapes
 *   - equipment is masked by a slightly fatter copy of the figure, so the figure
 *     always "sits in front" with a small gap, like gym-machine signage.
 * The module is plain TS (no JSX) so it can also be rendered outside React.
 */
import type { Equipment, MuscleGroup } from '../../data';

export type { Equipment };

type Pt = readonly [number, number];

/** Body segment width, equipment width, cable width, figure/equipment gap, head radius. */
const LW = 48;
const GW = 22;
const CW = 14;
const GAP = 18;
const HR = 42;

type Gear = (
  | { l: readonly Pt[]; w?: number }
  | { c: Pt; r: number; w?: number }
  | { dot: Pt; r: number }
) & {
  /** Held items (dumbbells) are drawn over the hand instead of behind the figure. */
  top?: boolean;
  /** Drawn in front of the figure, with a gap cut into the figure around it. */
  front?: boolean;
};

export type Pose = {
  /** Thick limb/torso polylines. */
  limbs: readonly (readonly Pt[])[];
  /** Filled rounded polygons (front-view torso). */
  blobs?: readonly (readonly Pt[])[];
  head: Pt;
  /** Bench, seat, pads: always drawn. */
  base?: readonly Gear[];
  /** Where equipment is held (1 for side views, 2 for front views). */
  hands: readonly Pt[];
  /** Dumbbell axis per hand, degrees (0 = horizontal). */
  db?: number | readonly number[];
  /** Pulley per hand, for `cable`. */
  pulleys?: readonly Pt[];
  /** Extra gear for `machine` (handles, pads, frame, weight stack). */
  machine?: readonly Gear[];
  /** Extra gear for `cable` besides handle/cable/pulley (e.g. a bar). */
  cable?: readonly Gear[];
  /** Skip the default cable handle (when `cable` gear already has a bar/rope). */
  noCableHandle?: boolean;
  /** Plate radius for an end-on barbell. */
  plateR?: number;
  /**
   * How a barbell is drawn: 'across' (default) = a bar with plates drawn across the
   * hand(s); 'end' = seen end-on, a plate around the hand (squats, rows, pulls).
   */
  bar?: 'across' | 'end';
  /** Extra gear shown only for barbell / smith variants (e.g. "narrow grip" arrows). */
  barExtra?: readonly Gear[];
  /** Front-view poses: the bar passes in front of the body. */
  barFront?: boolean;
};

// ---------- geometry helpers ----------

function headOn(neck: Pt, hip: Pt, d = 80): Pt {
  const dx = neck[0] - hip[0];
  const dy = neck[1] - hip[1];
  const len = Math.hypot(dx, dy) || 1;
  return [Math.round(neck[0] + (dx / len) * d), Math.round(neck[1] + (dy / len) * d)];
}

/** Weight-stack column: the shared "machine" marker. */
function stack(x: number, y0: number, y1: number, w = 64): Gear[] {
  const g: Gear[] = [
    { l: [[x, y0], [x + w, y0], [x + w, y1], [x, y1], [x, y0]], w: 16 },
  ];
  const n = 3;
  for (let i = 1; i <= n; i++) {
    const y = Math.round(y0 + ((y1 - y0) * i) / (n + 1));
    g.push({ l: [[x + 14, y], [x + w - 14, y]], w: 12 });
  }
  return g;
}

function arrow(from: Pt, to: Pt, w = 18): Gear[] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const h = 30;
  const a: Pt = [to[0] - ux * h - uy * h, to[1] - uy * h + ux * h];
  const b: Pt = [to[0] - ux * h + uy * h, to[1] - uy * h - ux * h];
  return [
    { l: [from, to], w },
    { l: [a, to, b], w },
  ];
}

// ---------- shared figures and benches ----------

/** Seated upright, side view facing right, on a backed seat. */
const SEAT_P: Pt = [215, 352];
const SEAT_N: Pt = [207, 205];
const SEAT_HEAD = headOn(SEAT_N, SEAT_P);
const SEAT_LEG: Pt[] = [SEAT_P, [322, 352], [328, 466]];
const SEAT_BASE: Gear[] = [
  { l: [[152, 150], [160, 386], [300, 386]] },
  { l: [[232, 386], [232, 470]] },
  { l: [[176, 470], [288, 470]] },
];

/** Standing, side view facing right. */
const STAND_P: Pt = [236, 316];
const STAND_N: Pt = [240, 176];
const STAND_HEAD = headOn(STAND_N, STAND_P);
const STAND_LEGS: Pt[][] = [
  [STAND_P, [262, 398], [258, 482]],
  [STAND_P, [214, 400], [204, 482]],
];

/** Front view torso block with head; returns shoulder/hip anchors. */
function front(top: number) {
  return {
    blob: [[222, top], [290, top], [280, top + 112], [232, top + 112]] as Pt[],
    head: [256, top - 76] as Pt,
    shL: [214, top + 8] as Pt,
    shR: [298, top + 8] as Pt,
    hipL: [236, top + 124] as Pt,
    hipR: [276, top + 124] as Pt,
  };
}
const F_STAND = front(196);
const F_STAND_LEGS: Pt[][] = [
  [F_STAND.hipL, [228, 482]],
  [F_STAND.hipR, [284, 482]],
];
const F_SEAT = front(206);
const F_SEAT_LEGS: Pt[][] = [
  [F_SEAT.hipL, [218, 476]],
  [F_SEAT.hipR, [294, 476]],
];
const F_SEAT_BASE: Gear[] = [{ l: [[150, 372], [362, 372]] }];

function mirror(p: Pt): Pt {
  return [512 - p[0], p[1]];
}
/** Incline bench, figure reclined (side view, head up-left). */
const INC_P: Pt = [262, 366];
const INC_N: Pt = [160, 248];
const INC_HEAD = headOn(INC_N, INC_P, 82);
const INC_LEG: Pt[] = [INC_P, [370, 336], [400, 462]];
const INC_BASE: Gear[] = [
  { l: [[118, 296], [222, 408], [330, 408]] },
  { l: [[262, 408], [262, 472]] },
  { l: [[200, 472], [320, 472]] },
];

/** Flat bench, lying supine, head left. */
const FLAT_N: Pt = [150, 300];
const FLAT_P: Pt = [318, 300];
const FLAT_HEAD = headOn(FLAT_N, FLAT_P, 82);
const FLAT_LEG: Pt[] = [FLAT_P, [408, 300], [420, 468]];
const FLAT_BASE: Gear[] = [
  { l: [[96, 346], [356, 346]] },
  { l: [[130, 346], [130, 468]] },
  { l: [[322, 346], [322, 468]] },
];

// ---------- poses ----------

const seatedPressForward: Pose = {
  limbs: [[SEAT_P, SEAT_N], [[212, 216], [296, 232], [372, 214]], SEAT_LEG],
  head: SEAT_HEAD,
  base: SEAT_BASE,
  hands: [[376, 214]],
  db: 90,
  machine: [
    { l: [[384, 168], [384, 262]], w: 26 },
    { l: [[384, 262], [430, 262]] },
    ...stack(430, 120, 470),
  ],
};

const benchPress: Pose = {
  limbs: [[FLAT_P, FLAT_N], [[162, 290], [214, 214], [176, 122]], FLAT_LEG],
  head: FLAT_HEAD,
  base: FLAT_BASE,
  hands: [[176, 116]],
  db: 0,
};

const inclinePress: Pose = {
  limbs: [[INC_P, INC_N], [[170, 256], [232, 196], [204, 112]], INC_LEG],
  head: INC_HEAD,
  base: INC_BASE,
  hands: [[204, 106]],
  db: 0,
  machine: [
    { l: [[156, 106], [252, 106]], w: 26 },
    { l: [[252, 106], [392, 106], [392, 150]] },
    ...stack(368, 150, 470, 70),
  ],
};

const chestFly: Pose = {
  blobs: [F_SEAT.blob],
  limbs: [
    [F_SEAT.shL, [124, 226], [116, 132]],
    [F_SEAT.shR, mirror([124, 226]), mirror([116, 132])],
    ...F_SEAT_LEGS,
  ],
  head: F_SEAT.head,
  base: F_SEAT_BASE,
  hands: [[116, 126], mirror([116, 126])],
  db: 90,
  pulleys: [[30, 70], [482, 70]],
  machine: [
    { l: [[66, 112], [66, 260]], w: 30 },
    { l: [[446, 112], [446, 260]], w: 30 },
    { l: [[66, 40], [446, 40]], w: 16 },
    { l: [[66, 40], [66, 112]], w: 16 },
    { l: [[446, 40], [446, 112]], w: 16 },
  ],
};

const lateralRaise: Pose = {
  blobs: [F_STAND.blob],
  limbs: [
    [F_STAND.shL, [92, 236]],
    [F_STAND.shR, mirror([92, 236])],
    ...F_STAND_LEGS,
  ],
  head: F_STAND.head,
  hands: [[84, 238], mirror([84, 238])],
  db: 90,
  pulleys: [[300, 486], [212, 486]],
};

const lateralRaiseMachine: Pose = {
  blobs: [F_SEAT.blob],
  limbs: [
    [F_SEAT.shL, [96, 236]],
    [F_SEAT.shR, mirror([96, 236])],
    ...F_SEAT_LEGS,
  ],
  head: F_SEAT.head,
  base: F_SEAT_BASE,
  hands: [],
  machine: [
    { l: [[164, 160], [100, 172]], w: 30 },
    { l: [[348, 160], [412, 172]], w: 30 },
    { l: [[132, 166], [132, 60], [380, 60], [380, 166]], w: 14 },
  ],
};

const rearDeltFly: Pose = {
  blobs: [F_STAND.blob],
  limbs: [
    [F_STAND.shL, [104, 210]],
    [F_STAND.shR, mirror([104, 210])],
    ...F_STAND_LEGS,
  ],
  head: F_STAND.head,
  hands: [[98, 210], mirror([98, 210])],
  db: 90,
  pulleys: [[28, 210], [484, 210]],
};

const rearDeltFlyMachine: Pose = {
  blobs: [F_SEAT.blob],
  limbs: [
    [F_SEAT.shL, [84, 220]],
    [F_SEAT.shR, mirror([84, 220])],
    ...F_SEAT_LEGS,
  ],
  head: F_SEAT.head,
  base: F_SEAT_BASE,
  hands: [],
  machine: [
    { l: [[56, 170], [56, 270]], w: 30 },
    { l: [[456, 170], [456, 270]], w: 30 },
    { l: [[56, 120], [456, 120]], w: 16 },
    { l: [[56, 120], [56, 170]], w: 16 },
    { l: [[456, 120], [456, 170]], w: 16 },
  ],
};

const shoulderPress: Pose = {
  limbs: [[SEAT_P, SEAT_N], [[214, 216], [282, 176], [266, 72]], SEAT_LEG],
  head: SEAT_HEAD,
  base: SEAT_BASE,
  hands: [[266, 66]],
  db: 0,
  machine: [
    { l: [[226, 64], [316, 64]], w: 26 },
    { l: [[316, 64], [420, 64], [420, 140]] },
    ...stack(392, 140, 470),
  ],
};

const tricepsPushdown: Pose = {
  limbs: [[STAND_P, STAND_N], [[244, 190], [258, 290], [330, 346]], ...STAND_LEGS],
  head: STAND_HEAD,
  hands: [[334, 350]],
  pulleys: [[342, 50]],
  db: 90,
  cable: [{ l: [[342, 50], [452, 50], [452, 486]], w: 16 }],
};

const overheadExtension: Pose = {
  limbs: [
    [[222, 318], [278, 192]],
    [[272, 202], [212, 74], [146, 150]],
    [[222, 318], [282, 396], [298, 482]],
    [[222, 318], [180, 400], [156, 482]],
  ],
  head: headOn([278, 192], [222, 318], 84),
  hands: [[140, 156]],
  db: 45,
  pulleys: [[64, 470]],
};

const latPulldown: Pose = {
  blobs: [F_SEAT.blob],
  limbs: [
    [F_SEAT.shL, [144, 166], [116, 76]],
    [F_SEAT.shR, mirror([144, 166]), mirror([116, 76])],
    ...F_SEAT_LEGS,
  ],
  head: F_SEAT.head,
  base: F_SEAT_BASE,
  hands: [],
  cable: [
    { l: [[64, 70], [448, 70]], w: GW },
    { l: [[256, 70], [256, 14]], w: CW },
  ],
  machine: [
    { l: [[92, 64], [140, 64]], w: 26 },
    { l: [[372, 64], [420, 64]], w: 26 },
    { l: [[92, 64], [92, 20], [420, 20], [420, 64]], w: 16 },
  ],
};

const chestSupportedRow: Pose = {
  limbs: [
    [[190, 360], [290, 250]],
    [[284, 260], [326, 330], [352, 402]],
    [[190, 360], [276, 384], [282, 472]],
  ],
  head: headOn([290, 250], [190, 360], 82),
  base: [
    { l: [[290, 338], [346, 276]], w: 30 },
    { l: [[346, 276], [384, 236]], w: 14 },
    { l: [[120, 398], [236, 398]] },
    { l: [[178, 398], [178, 472]] },
  ],
  hands: [[354, 408]],
  db: 90,
  plateR: 48,
  machine: [
    { l: [[354, 372], [354, 444]], w: 26 },
    { l: [[354, 408], [418, 408]] },
    { c: [448, 408], r: 38, w: 18 },
    { dot: [448, 408], r: 11 },
  ],
};

const wideRowBarbell: Pose = {
  limbs: [
    [[196, 300], [328, 214]],
    [[318, 222], [306, 300], [316, 366]],
    [[196, 300], [242, 392], [222, 482]],
    [[196, 300], [190, 392], [160, 482]],
  ],
  head: headOn([328, 214], [196, 300], 82),
  hands: [[316, 384]],
  plateR: 54,
  bar: 'end',
};

const cableRow: Pose = {
  limbs: [[[184, 372], [170, 222]], [[176, 232], [124, 296], [236, 282]], [[184, 372], [292, 326], [392, 372]]],
  head: headOn([170, 222], [184, 372], 82),
  base: [
    { l: [[96, 410], [280, 410]] },
    { l: [[424, 300], [424, 440]], w: 26 },
  ],
  hands: [[242, 282]],
  pulleys: [[470, 282]],
};

const inclineCurl: Pose = {
  limbs: [[INC_P, INC_N], [[166, 262], [170, 360], [236, 300]], INC_LEG],
  head: INC_HEAD,
  base: INC_BASE,
  hands: [[240, 296]],
  db: 0,
};

const preacherCurl: Pose = {
  limbs: [
    [[178, 362], [210, 218]],
    [[214, 228], [326, 304], [338, 190]],
    [[178, 362], [272, 384], [278, 472]],
  ],
  head: headOn([210, 218], [178, 362], 82),
  base: [
    { l: [[258, 300], [346, 366]], w: 30 },
    { l: [[346, 366], [396, 366], [396, 472]] },
    { l: [[104, 400], [226, 400]] },
    { l: [[164, 400], [164, 472]] },
  ],
  hands: [[340, 182]],
  db: 0,
  plateR: 46,
  bar: 'end',
  machine: [
    { l: [[340, 144], [340, 220]], w: 26 },
    { l: [[340, 144], [440, 144], [440, 170]] },
    ...stack(412, 170, 472),
  ],
};

const hammerCurl: Pose = {
  limbs: [[STAND_P, STAND_N], [[244, 190], [250, 300], [344, 260]], ...STAND_LEGS],
  head: STAND_HEAD,
  hands: [[350, 256]],
  db: 90,
  pulleys: [[400, 486]],
};

const legPress: Pose = {
  limbs: [[[200, 398], [112, 296]], [[120, 306], [172, 372], [212, 398]], [[200, 398], [228, 248], [338, 222]]],
  head: headOn([112, 296], [200, 398], 82),
  base: [
    { l: [[66, 330], [160, 436], [268, 436]] },
    { l: [[214, 436], [214, 480]] },
    { l: [[136, 480], [300, 480]] },
  ],
  hands: [],
  machine: [
    { l: [[322, 150], [410, 252]], w: 30 },
    { l: [[366, 201], [470, 110]], w: 16 },
    { c: [470, 110], r: 30, w: 16 },
  ],
};

const legExtension: Pose = {
  limbs: [[SEAT_P, SEAT_N], [[208, 218], [214, 302], [280, 330]], [SEAT_P, [320, 352], [442, 318]]],
  head: SEAT_HEAD,
  base: SEAT_BASE,
  hands: [],
  machine: [
    { dot: [432, 368], r: 26 },
    { l: [[328, 386], [432, 368]], w: 16 },
  ],
};

const lyingLegCurl: Pose = {
  limbs: [[[150, 296], [318, 296]], [[160, 300], [104, 362]], [[318, 296], [410, 296], [432, 186]]],
  head: headOn([150, 296], [318, 296], 82),
  base: [
    { l: [[60, 344], [380, 344]] },
    { l: [[110, 344], [110, 470]] },
    { l: [[340, 344], [340, 470]] },
  ],
  hands: [],
  machine: [
    { dot: [470, 220], r: 26 },
    { l: [[410, 344], [470, 220]], w: 16 },
  ],
};

function hipMachine(wide: boolean): Pose {
  const kL: Pt = wide ? [148, 470] : [214, 476];
  const padX = wide ? 124 : 186;
  return {
    blobs: [F_SEAT.blob],
    limbs: [
      [F_SEAT.shL, [186, 340]],
      [F_SEAT.shR, mirror([186, 340])],
      [F_SEAT.hipL, kL],
      [F_SEAT.hipR, mirror(kL)],
    ],
    head: F_SEAT.head,
    base: F_SEAT_BASE,
    hands: [],
    machine: [
      { l: [[padX, 400], [padX - 4, 470]], w: 30 },
      { l: [[512 - padX, 400], [516 - padX, 470]], w: 30 },
      ...arrow([wide ? 96 : 50, 428], [wide ? 40 : 112, 428]),
      ...arrow([wide ? 416 : 462, 428], [wide ? 472 : 400, 428]),
    ],
  };
}

function hipCable(abduct: boolean): Pose {
  // Standing front view, working leg (right) on an ankle cable. Adduction: the
  // stack is on the working side and the leg pulls in; abduction: the stack is on
  // the other side, the cable crosses in front and the leg pushes out.
  const foot: Pt = abduct ? [404, 456] : [292, 478];
  const frameX = abduct ? 40 : 472;
  const hand: Pt = abduct ? [104, 300] : [408, 300];
  return {
    blobs: [F_STAND.blob],
    limbs: [
      [F_STAND.shL, abduct ? hand : [196, 330]],
      [F_STAND.shR, abduct ? [316, 330] : hand],
      [F_STAND.hipL, [222, 482]],
      [F_STAND.hipR, foot],
    ],
    head: F_STAND.head,
    hands: [],
    cable: [
      { l: [hand, [frameX, 300], [frameX, 492]], w: 16 },
      { l: [foot, [abduct ? frameX + 28 : frameX - 28, 466]], w: CW },
      { c: [abduct ? frameX + 28 : frameX - 28, 466], r: 18, w: 12 },
      ...(abduct ? arrow([430, 380], [484, 330]) : arrow([384, 384], [324, 384])),
    ],
  };
}

const cableCrunch: Pose = {
  limbs: [[[232, 312], [372, 356]], [[364, 352], [394, 280], [432, 322]], [[232, 312], [240, 450], [110, 456]]],
  head: headOn([372, 356], [232, 312], 82),
  hands: [[432, 312]],
  pulleys: [[432, 40]],
};

// ---------- v1.3c poses ----------

/** Floor line for floor exercises. */
const FLOOR: Gear = { l: [[28, 492], [484, 492]], w: 14 };

/** Lying supine on a flat bench, shifted right so a bar over the head fits. */
const LIE_N: Pt = [196, 300];
const LIE_P: Pt = [360, 300];
const LIE_HEAD = headOn(LIE_N, LIE_P, 82);
const LIE_BASE: Gear[] = [
  { l: [[140, 346], [400, 346]] },
  { l: [[174, 346], [174, 468]] },
  { l: [[366, 346], [366, 468]] },
];

const declinePress: Pose = {
  limbs: [
    [[340, 262], [176, 320]],
    [[186, 316], [232, 236], [204, 150]],
    [[340, 262], [420, 300], [414, 392]],
  ],
  head: headOn([176, 320], [340, 262], 82),
  base: [
    { l: [[118, 396], [352, 314]] },
    { dot: [440, 404], r: 22 },
    { l: [[250, 350], [250, 470]] },
    { l: [[180, 470], [330, 470]] },
  ],
  hands: [[204, 144]],
  db: 0,
  machine: [
    { l: [[156, 144], [252, 144]], w: 26 },
    { l: [[252, 144], [452, 144], [452, 170]] },
    ...stack(424, 170, 472),
  ],
};

const dips: Pose = {
  blobs: [F_STAND.blob],
  limbs: [
    [F_STAND.shL, [140, 268], [150, 330]],
    [F_STAND.shR, mirror([140, 268]), mirror([150, 330])],
    [F_STAND.hipL, [236, 400], [268, 430]],
    [F_STAND.hipR, [276, 400], [244, 430]],
  ],
  head: F_STAND.head,
  base: [
    { l: [[150, 334], [150, 496]] },
    { l: [[362, 334], [362, 496]] },
    { l: [[120, 334], [180, 334]], w: 26 },
    { l: [[332, 334], [392, 334]], w: 26 },
  ],
  hands: [],
  machine: [
    { l: [[196, 486], [316, 486]], w: 30 },
    { l: [[256, 486], [256, 500]] },
    ...stack(420, 230, 496),
  ],
};

const pushUp: Pose = {
  limbs: [
    [[84, 452], [232, 392], [352, 340]],
    [[346, 346], [356, 456]],
  ],
  head: headOn([352, 340], [232, 392], 86),
  base: [FLOOR],
  hands: [],
};

const frontRaise: Pose = {
  limbs: [[STAND_P, STAND_N], [[244, 190], [390, 196]], ...STAND_LEGS],
  head: STAND_HEAD,
  hands: [[396, 196]],
  db: 90,
  pulleys: [[150, 486]],
};

const uprightRow: Pose = {
  blobs: [F_STAND.blob],
  limbs: [
    [F_STAND.shL, [132, 184], [230, 250]],
    [F_STAND.shR, mirror([132, 184]), mirror([230, 250])],
    ...F_STAND_LEGS,
  ],
  head: F_STAND.head,
  hands: [[232, 254], mirror([232, 254])],
  db: 0,
  barFront: true,
  pulleys: [[256, 490], [256, 490]],
  noCableHandle: true,
  cable: [{ l: [[170, 256], [342, 256]], w: GW, front: true }],
};

const facePull: Pose = {
  limbs: [[STAND_P, STAND_N], [[244, 190], [176, 196], [318, 146]], ...STAND_LEGS],
  head: STAND_HEAD,
  hands: [[326, 144]],
  pulleys: [[486, 144]],
};

const arnoldPress: Pose = {
  limbs: [[SEAT_P, SEAT_N], [[214, 216], [292, 236], [300, 140]], SEAT_LEG],
  head: SEAT_HEAD,
  base: [
    { l: [[160, 386], [300, 386]] },
    { l: [[232, 386], [232, 470]] },
    { l: [[176, 470], [288, 470]] },
    ...arrow([380, 150], [380, 50]),
  ],
  hands: [[300, 132]],
  db: 90,
};

/** Front view hanging from a bar; `narrow` = chin-up (underhand, chin over bar). */
function hang(narrow: boolean): Pose {
  if (!narrow) {
    const f = front(214);
    return {
      blobs: [f.blob],
      limbs: [
        [f.shL, [150, 150], [118, 56]],
        [f.shR, mirror([150, 150]), mirror([118, 56])],
        [f.hipL, [232, 480]],
        [f.hipR, [280, 480]],
      ],
      head: f.head,
      base: [{ l: [[40, 50], [472, 50]] }],
      hands: [],
      machine: [
        { l: [[180, 446], [332, 446]], w: 30 },
        { l: [[332, 446], [420, 446]] },
        ...stack(420, 300, 496),
      ],
    };
  }
  const f = front(214);
  return {
    blobs: [f.blob],
    limbs: [
      [f.shL, [156, 186], [208, 112]],
      [f.shR, mirror([156, 186]), mirror([208, 112])],
      [f.hipL, [232, 480]],
      [f.hipR, [280, 480]],
    ],
    head: [256, 128],
    base: [{ l: [[80, 106], [432, 106]] }],
    hands: [],
  };
}

/** Bent-over row: torso near horizontal, hands under the shoulders. */
const bentRowBody: Pt[][] = [
  [[196, 290], [338, 222]],
  [[330, 230], [266, 300], [300, 372]],
  [[196, 290], [244, 384], [226, 480]],
  [[196, 290], [188, 386], [158, 480]],
];
const bentOverRow: Pose = {
  limbs: bentRowBody,
  head: headOn([338, 222], [196, 290], 82),
  hands: [[302, 378]],
  bar: 'end',
  plateR: 54,
  db: 90,
};

const tBarRow: Pose = {
  limbs: bentRowBody,
  head: headOn([338, 222], [196, 290], 82),
  hands: [[302, 378]],
  machine: [
    { l: [[40, 488], [330, 370]], w: 18 },
    { c: [372, 352], r: 40, w: 30 },
    { l: [[270, 380], [330, 380]], w: 26 },
  ],
};

const straightArmPulldown: Pose = {
  limbs: [
    [[222, 318], [272, 190]],
    [[266, 200], [360, 296]],
    [[222, 318], [258, 400], [252, 482]],
    [[222, 318], [196, 400], [180, 482]],
  ],
  head: headOn([272, 190], [222, 318], 82),
  hands: [[366, 302]],
  pulleys: [[420, 40]],
  cable: [{ l: [[420, 40], [470, 40], [470, 496]], w: 16 }],
};

const deadlift: Pose = {
  limbs: [
    [[196, 292], [314, 206]],
    [[306, 216], [302, 322], [300, 410]],
    [[196, 292], [282, 368], [256, 480]],
    [[196, 292], [226, 386], [196, 480]],
  ],
  head: headOn([314, 206], [196, 292], 82),
  hands: [[300, 428]],
  bar: 'end',
  plateR: 58,
};

const backExtension: Pose = {
  limbs: [
    [[96, 452], [162, 392], [216, 336]],
    [[216, 336], [334, 224]],
    [[326, 234], [300, 300], [356, 286]],
  ],
  head: headOn([334, 224], [216, 336], 82),
  base: [
    { l: [[226, 400], [276, 350]], w: 30 },
    { dot: [132, 470], r: 22 },
    { l: [[252, 376], [300, 480]] },
    { l: [[60, 488], [320, 488]] },
  ],
  hands: [],
};

const backExtensionMachine: Pose = {
  limbs: [[[232, 352], [190, 210]], [[196, 222], [262, 262], [216, 196]], [[232, 352], [330, 352], [334, 466]]],
  head: headOn([190, 210], [232, 352], 82),
  base: [
    { l: [[136, 386], [300, 386]] },
    { l: [[232, 386], [232, 470]] },
    { l: [[176, 470], [288, 470]] },
  ],
  hands: [],
  machine: [
    { l: [[134, 160], [152, 244]], w: 30 },
    { l: [[143, 202], [70, 202]] },
    ...stack(20, 150, 470, 56),
  ],
};

const shrug: Pose = {
  blobs: [F_STAND.blob],
  limbs: [
    [F_STAND.shL, [178, 330]],
    [F_STAND.shR, mirror([178, 330])],
    ...F_STAND_LEGS,
  ],
  head: F_STAND.head,
  base: [...arrow([170, 170], [170, 96]), ...arrow([342, 170], [342, 96])],
  hands: [[176, 336], mirror([176, 336])],
  db: 90,
  barFront: true,
  machine: [
    { l: [[140, 340], [212, 340]], w: 26 },
    { l: [[300, 340], [372, 340]], w: 26 },
    { l: [[140, 340], [70, 340]] },
    ...stack(16, 250, 496, 54),
  ],
};

const bicepsCurl: Pose = {
  limbs: [[STAND_P, STAND_N], [[244, 190], [250, 300], [326, 220]], ...STAND_LEGS],
  head: STAND_HEAD,
  hands: [[330, 214]],
  db: 0,
  bar: 'end',
  plateR: 50,
  pulleys: [[392, 490]],
};

const concentrationCurl: Pose = {
  limbs: [
    [[186, 360], [292, 252]],
    [[286, 262], [318, 356], [384, 300]],
    [[186, 360], [314, 372], [322, 470]],
  ],
  head: headOn([292, 252], [186, 360], 82),
  base: [
    { l: [[100, 400], [250, 400]] },
    { l: [[172, 400], [172, 476]] },
  ],
  hands: [[390, 294]],
  db: 0,
};

const skullCrusher: Pose = {
  limbs: [[LIE_P, LIE_N], [[206, 290], [232, 164], [158, 196]], [LIE_P, [452, 300], [462, 468]]],
  head: LIE_HEAD,
  base: LIE_BASE,
  hands: [[152, 198]],
  db: 0,
};

const closeGripPress: Pose = {
  ...benchPress,
  barExtra: [...arrow([30, 30], [96, 30]), ...arrow([322, 30], [256, 30])],
};

const kickback: Pose = {
  limbs: [
    [[206, 300], [338, 226]],
    [[330, 234], [238, 254], [146, 256]],
    [[206, 300], [262, 392], [250, 482]],
    [[206, 300], [186, 392], [150, 482]],
  ],
  head: headOn([338, 226], [206, 300], 82),
  hands: [[140, 256]],
  db: 90,
  pulleys: [[440, 486]],
};

/** Squat: hips back, knees forward. */
const SQ_P: Pt = [196, 350];
const SQ_N: Pt = [256, 206];
const SQ_LEGS: Pt[][] = [
  [SQ_P, [326, 368], [290, 484]],
  [SQ_P, [300, 384], [252, 484]],
];
const squat: Pose = {
  limbs: [[SQ_P, SQ_N], [[254, 216], [196, 252], [216, 188]], ...SQ_LEGS],
  head: headOn(SQ_N, SQ_P, 84),
  hands: [[214, 180]],
  bar: 'end',
  plateR: 50,
};
const squatDumbbell: Pose = {
  limbs: [[SQ_P, SQ_N], [[252, 218], [282, 346]], ...SQ_LEGS],
  head: headOn(SQ_N, SQ_P, 84),
  hands: [[284, 352]],
  db: 90,
};

const hackSquat: Pose = {
  limbs: [[[226, 382], [168, 244]], [[174, 256], [236, 284], [210, 214]], [[226, 382], [332, 318], [318, 462]]],
  head: headOn([168, 244], [226, 382], 82),
  base: [],
  hands: [],
  machine: [
    { l: [[118, 262], [176, 400]], w: 30 },
    { l: [[70, 150], [210, 488]], w: 16 },
    { l: [[270, 478], [400, 452]], w: 22 },
    { l: [[150, 196], [196, 178]], w: 26 },
  ],
};

/** Lunge / split squat legs. */
const LUNGE_P: Pt = [236, 316];
const LUNGE_N: Pt = [240, 176];
const lungeFront: Pt[] = [LUNGE_P, [340, 330], [344, 482]];
const lunge: Pose = {
  limbs: [[LUNGE_P, LUNGE_N], [[240, 190], [272, 318]], lungeFront, [LUNGE_P, [196, 446], [96, 468]]],
  head: headOn(LUNGE_N, LUNGE_P),
  hands: [[274, 326]],
  db: 90,
};
const lungeBarbell: Pose = {
  limbs: [[LUNGE_P, LUNGE_N], [[240, 190], [184, 222], [206, 160]], lungeFront, [LUNGE_P, [196, 446], [96, 468]]],
  head: headOn(LUNGE_N, LUNGE_P),
  hands: [[206, 152]],
  bar: 'end',
  plateR: 48,
};
const bulgarianBase: Gear[] = [
  { l: [[26, 362], [146, 362]], w: 26 },
  { l: [[86, 362], [86, 490]] },
];
const bulgarian: Pose = {
  limbs: [[LUNGE_P, LUNGE_N], [[240, 190], [272, 318]], lungeFront, [LUNGE_P, [188, 432], [110, 340]]],
  head: headOn(LUNGE_N, LUNGE_P),
  base: bulgarianBase,
  hands: [[274, 326]],
  db: 90,
};
const bulgarianSmith: Pose = {
  ...bulgarian,
  limbs: [[LUNGE_P, LUNGE_N], [[240, 190], [184, 222], [206, 160]], lungeFront, [LUNGE_P, [188, 432], [110, 340]]],
  hands: [[206, 152]],
  bar: 'end',
  plateR: 46,
};

const romanianDeadlift: Pose = {
  limbs: [
    [[200, 244], [342, 296]],
    [[334, 300], [330, 418]],
    [[200, 244], [212, 364], [206, 484]],
    [[200, 244], [190, 366], [166, 484]],
  ],
  head: headOn([342, 296], [200, 244], 84),
  hands: [[330, 424]],
  bar: 'end',
  plateR: 50,
  db: 90,
};

const seatedLegCurl: Pose = {
  limbs: [[SEAT_P, SEAT_N], [[208, 218], [214, 302], [280, 330]], [SEAT_P, [326, 352], [400, 440]]],
  head: SEAT_HEAD,
  base: SEAT_BASE,
  hands: [],
  machine: [
    { l: [[270, 304], [340, 304]], w: 26 },
    { dot: [430, 452], r: 24 },
    { l: [[340, 400], [430, 452]], w: 16 },
  ],
};

const hipThrust: Pose = {
  limbs: [[[150, 284], [290, 250]], [[160, 280], [222, 232], [280, 214]], [[290, 250], [390, 258], [392, 462]]],
  head: headOn([150, 284], [290, 250], 82),
  base: [
    { l: [[40, 322], [168, 322]], w: 26 },
    { l: [[104, 322], [104, 488]] },
    FLOOR,
  ],
  hands: [[290, 196]],
  bar: 'end',
  plateR: 50,
  machine: [
    { l: [[240, 212], [340, 212]], w: 30 },
    { l: [[340, 212], [450, 212], [450, 250]] },
    ...stack(424, 250, 480),
  ],
};

const gluteKickbackCable: Pose = {
  limbs: [
    [[230, 300], [340, 212]],
    [[334, 222], [430, 250]],
    [[230, 300], [250, 392], [244, 482]],
    [[230, 300], [140, 318], [52, 272]],
  ],
  head: headOn([340, 212], [230, 300], 82),
  hands: [],
  cable: [
    { l: [[440, 250], [470, 250], [470, 496]], w: 16 },
    { l: [[52, 272], [450, 470]], w: CW },
    { c: [450, 470], r: 18, w: 12 },
  ],
};

const gluteKickbackMachine: Pose = {
  limbs: [
    [[240, 330], [380, 300]],
    [[372, 308], [400, 420]],
    [[240, 330], [266, 418], [176, 432]],
    [[240, 330], [150, 300], [70, 220]],
  ],
  head: headOn([380, 300], [240, 330], 82),
  base: [
    { l: [[150, 458], [440, 458]], w: 26 },
    { l: [[290, 458], [290, 496]] },
  ],
  hands: [],
  machine: [
    { l: [[40, 200], [100, 250]], w: 30 },
    { l: [[70, 225], [30, 300], [30, 496]], w: 16 },
  ],
};

function calfRaise(seated: boolean): Pose {
  const step: Gear[] = [{ l: [[262, 492], [360, 492]], w: 26 }, ...arrow([210, 470], [210, 386])];
  if (seated) {
    return {
      limbs: [[SEAT_P, SEAT_N], [[208, 218], [230, 300], [296, 300]], [SEAT_P, [322, 352], [318, 452], [350, 476]]],
      head: SEAT_HEAD,
      base: [
        { l: [[136, 386], [270, 386]] },
        { l: [[190, 386], [190, 470]] },
        { l: [[262, 492], [380, 492]], w: 26 },
        ...arrow([270, 470], [270, 400]),
      ],
      hands: [],
      machine: [
        { l: [[290, 312], [380, 312]], w: 30 },
        { l: [[380, 312], [440, 312], [440, 330]] },
        ...stack(412, 330, 480),
      ],
    };
  }
  return {
    limbs: [
      [[250, 300], [252, 160]],
      [[252, 174], [292, 236], [244, 168]],
      [[250, 300], [256, 384], [254, 452], [290, 480]],
    ],
    head: headOn([252, 160], [250, 300], 82),
    base: step,
    hands: [[244, 152]],
    bar: 'end',
    plateR: 46,
    machine: [
      { l: [[214, 150], [300, 150]], w: 30 },
      { l: [[300, 150], [420, 150], [420, 180]] },
      ...stack(392, 180, 470),
    ],
  };
}

const hangingLegRaise: Pose = {
  limbs: [
    [[242, 320], [246, 180]],
    [[242, 190], [206, 58]],
    [[242, 320], [380, 316], [470, 318]],
  ],
  head: [302, 136],
  base: [{ l: [[110, 52], [320, 52]] }, { dot: [206, 52], r: 14 }],
  hands: [],
};

const crunch: Pose = {
  limbs: [
    [[258, 452], [150, 384]],
    [[160, 392], [176, 318], [102, 322]],
    [[258, 452], [350, 360], [410, 466]],
  ],
  head: headOn([150, 384], [258, 452], 82),
  base: [FLOOR],
  hands: [],
};

const crunchMachine: Pose = {
  limbs: [[SEAT_P, [272, 236]], [[264, 244], [336, 272], [300, 186]], SEAT_LEG],
  head: headOn([272, 236], SEAT_P, 84),
  base: [
    { l: [[140, 386], [300, 386]] },
    { l: [[232, 386], [232, 470]] },
    { l: [[176, 470], [288, 470]] },
  ],
  hands: [],
  machine: [
    { l: [[262, 176], [330, 176]], w: 26 },
    { l: [[330, 176], [440, 176], [440, 200]] },
    ...stack(412, 200, 470),
  ],
};

const abWheel: Pose = {
  limbs: [
    [[52, 474], [160, 466], [228, 384]],
    [[228, 384], [362, 326]],
    [[356, 336], [402, 430]],
  ],
  head: headOn([362, 326], [228, 384], 82),
  base: [{ c: [408, 456], r: 32, w: 22 }, FLOOR],
  hands: [],
};

/** Dumbbell rear delt fly: bent over, arm swinging out (arrow). */
const rearDeltFlyBent: Pose = {
  limbs: [
    [[200, 290], [342, 236]],
    [[334, 244], [392, 366]],
    [[200, 290], [244, 384], [226, 480]],
    [[200, 290], [188, 386], [158, 480]],
  ],
  head: headOn([342, 236], [200, 290], 82),
  base: [...arrow([440, 380], [470, 290])],
  hands: [[396, 374]],
  db: 0,
};

// ---------- families ----------

type Family = {
  group: MuscleGroup;
  equipment: Equipment;
  pose: Pose;
  overrides?: Partial<Record<Equipment, Pose>>;
};

export const FAMILIES: Record<string, Family> = {
  'chest-press': {
    group: 'chest',
    equipment: 'machine',
    pose: benchPress,
    overrides: { machine: seatedPressForward },
  },
  'incline-press': { group: 'chest', equipment: 'smith', pose: inclinePress },
  'chest-fly': { group: 'chest', equipment: 'machine', pose: chestFly },
  'shoulder-press': { group: 'shoulders', equipment: 'machine', pose: shoulderPress },
  'lateral-raise': {
    group: 'shoulders',
    equipment: 'dumbbell',
    pose: lateralRaise,
    overrides: { machine: lateralRaiseMachine },
  },
  'rear-delt-fly': {
    group: 'shoulders',
    equipment: 'cable',
    pose: rearDeltFly,
    overrides: { machine: rearDeltFlyMachine, dumbbell: rearDeltFlyBent },
  },
  'triceps-pushdown': { group: 'triceps', equipment: 'cable', pose: tricepsPushdown },
  'overhead-extension': { group: 'triceps', equipment: 'cable', pose: overheadExtension },
  'lat-pulldown': { group: 'back', equipment: 'cable', pose: latPulldown },
  'wide-grip-row': {
    group: 'back',
    equipment: 'machine',
    pose: chestSupportedRow,
    overrides: { barbell: wideRowBarbell },
  },
  'cable-row': { group: 'back', equipment: 'cable', pose: cableRow },
  'incline-curl': { group: 'biceps', equipment: 'dumbbell', pose: inclineCurl },
  'preacher-curl': { group: 'biceps', equipment: 'dumbbell', pose: preacherCurl },
  'hammer-curl': { group: 'biceps', equipment: 'dumbbell', pose: hammerCurl },
  'leg-press': { group: 'legs', equipment: 'machine', pose: legPress },
  'leg-extension': { group: 'legs', equipment: 'machine', pose: legExtension },
  'lying-leg-curl': { group: 'legs', equipment: 'machine', pose: lyingLegCurl },
  'hip-adduction': {
    group: 'legs',
    equipment: 'machine',
    pose: hipMachine(false),
    overrides: { cable: hipCable(false) },
  },
  'hip-abduction': {
    group: 'legs',
    equipment: 'machine',
    pose: hipMachine(true),
    overrides: { cable: hipCable(true) },
  },
  'cable-crunch': { group: 'abs', equipment: 'cable', pose: cableCrunch },
  'decline-press': { group: 'chest', equipment: 'barbell', pose: declinePress },
  dips: { group: 'chest', equipment: 'bodyweight', pose: dips },
  'push-up': { group: 'chest', equipment: 'bodyweight', pose: pushUp },
  'front-raise': { group: 'shoulders', equipment: 'dumbbell', pose: frontRaise },
  'upright-row': { group: 'shoulders', equipment: 'barbell', pose: uprightRow },
  'face-pull': { group: 'shoulders', equipment: 'cable', pose: facePull },
  'arnold-press': { group: 'shoulders', equipment: 'dumbbell', pose: arnoldPress },
  'pull-up': { group: 'back', equipment: 'bodyweight', pose: hang(false) },
  'chin-up': { group: 'back', equipment: 'bodyweight', pose: hang(true) },
  'bent-over-row': { group: 'back', equipment: 'barbell', pose: bentOverRow },
  't-bar-row': { group: 'back', equipment: 'machine', pose: tBarRow },
  'straight-arm-pulldown': { group: 'back', equipment: 'cable', pose: straightArmPulldown },
  deadlift: { group: 'back', equipment: 'barbell', pose: deadlift },
  'back-extension': {
    group: 'back',
    equipment: 'bodyweight',
    pose: backExtension,
    overrides: { machine: backExtensionMachine },
  },
  shrug: { group: 'back', equipment: 'barbell', pose: shrug },
  'biceps-curl': {
    group: 'biceps',
    equipment: 'barbell',
    pose: bicepsCurl,
    overrides: { machine: preacherCurl },
  },
  'concentration-curl': { group: 'biceps', equipment: 'dumbbell', pose: concentrationCurl },
  'skull-crusher': { group: 'triceps', equipment: 'barbell', pose: skullCrusher },
  'close-grip-press': { group: 'triceps', equipment: 'barbell', pose: closeGripPress },
  kickback: { group: 'triceps', equipment: 'dumbbell', pose: kickback },
  squat: { group: 'legs', equipment: 'barbell', pose: squat, overrides: { dumbbell: squatDumbbell } },
  'hack-squat': { group: 'legs', equipment: 'machine', pose: hackSquat },
  lunge: { group: 'legs', equipment: 'dumbbell', pose: lunge, overrides: { barbell: lungeBarbell } },
  'bulgarian-split-squat': {
    group: 'legs',
    equipment: 'dumbbell',
    pose: bulgarian,
    overrides: { smith: bulgarianSmith },
  },
  'romanian-deadlift': { group: 'legs', equipment: 'barbell', pose: romanianDeadlift },
  'seated-leg-curl': { group: 'legs', equipment: 'machine', pose: seatedLegCurl },
  'hip-thrust': { group: 'legs', equipment: 'barbell', pose: hipThrust },
  'glute-kickback': {
    group: 'legs',
    equipment: 'cable',
    pose: gluteKickbackCable,
    overrides: { machine: gluteKickbackMachine },
  },
  'standing-calf-raise': { group: 'legs', equipment: 'machine', pose: calfRaise(false) },
  'seated-calf-raise': { group: 'legs', equipment: 'machine', pose: calfRaise(true) },
  'hanging-leg-raise': { group: 'abs', equipment: 'bodyweight', pose: hangingLegRaise },
  crunch: { group: 'abs', equipment: 'bodyweight', pose: crunch, overrides: { machine: crunchMachine } },
  'ab-wheel': { group: 'abs', equipment: 'bodyweight', pose: abWheel },
};

/** Fallback family per muscle group (for exercises without a known family). */
const GROUP_FALLBACK: Record<MuscleGroup, string | null> = {
  chest: 'chest-press',
  shoulders: 'shoulder-press',
  back: 'lat-pulldown',
  biceps: 'hammer-curl',
  triceps: 'triceps-pushdown',
  legs: 'leg-press',
  abs: 'cable-crunch',
  other: null,
};

// ---------- equipment layer ----------

/** A short dumbbell in one hand (drawn over the hand). */
function dumbbellAt(h: Pt, deg: number): Gear[] {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const half = 34;
  const p1: Pt = [h[0] - ux * half, h[1] - uy * half];
  const p2: Pt = [h[0] + ux * half, h[1] + uy * half];
  const plate = (c: Pt): Gear => ({
    l: [
      [c[0] - uy * 26, c[1] + ux * 26],
      [c[0] + uy * 26, c[1] - ux * 26],
    ],
    w: 30,
    front: true,
  });
  return [{ l: [p1, p2], w: 18, front: true }, plate(p1), plate(p2)];
}

/** Long bar between x0 and x1 at height y, with a big plate at each end. */
function barAcross(x0: number, x1: number, y: number): Gear[] {
  return [
    { l: [[x0 - 18, y], [x1 + 18, y]], w: 16 },
    { l: [[x0, y - 58], [x0, y + 58]], w: 34 },
    { l: [[x1, y - 58], [x1, y + 58]], w: 34 },
  ];
}

/** Barbell seen end-on: a thick plate (donut) around the hand. */
function barbellEnd(h: Pt, r: number): Gear[] {
  return [{ c: h, r: r - 6, w: 40 }];
}

function rail(x: number): Gear {
  return { l: [[x, 16], [x, 496]], w: 14 };
}

function barbellGear(pose: Pose, smith: boolean): Gear[] {
  const g: Gear[] = [];
  const hs = pose.hands;
  if (hs.length === 0) return g;
  if (pose.bar === 'end') {
    const r = pose.plateR ?? 52;
    for (const h of hs) {
      g.push(...barbellEnd(h, r));
      if (smith) g.push(rail(h[0] - r - 26), rail(h[0] + r + 26));
    }
  } else {
    const y = Math.round(hs.reduce((a, h) => a + h[1], 0) / hs.length);
    let x0: number;
    let x1: number;
    if (hs.length > 1) {
      // Plates outside the hands and clear of a front-view torso.
      const cx = hs.reduce((a, h) => a + h[0], 0) / hs.length;
      x0 = Math.min(Math.min(...hs.map((h) => h[0])) - 56, cx - 150);
      x1 = Math.max(Math.max(...hs.map((h) => h[0])) + 56, cx + 150);
    } else {
      x0 = hs[0][0] - 112;
      x1 = hs[0][0] + 112;
      const shift = Math.max(0, 40 - x0) - Math.max(0, x1 - 472);
      x0 += shift;
      x1 += shift;
    }
    g.push(...barAcross(x0, x1, y).map((b) => (pose.barFront ? { ...b, front: true } : b)));
    if (smith) g.push(rail(x0 + 42), rail(x1 - 42));
  }
  g.push(...(pose.barExtra ?? []));
  return g;
}

function equipmentGear(pose: Pose, eq: Equipment): Gear[] {
  const g: Gear[] = [];
  const dbs = pose.db ?? 0;
  if (eq === 'barbell' || eq === 'smith') g.push(...barbellGear(pose, eq === 'smith'));
  pose.hands.forEach((h, i) => {
    if (eq === 'dumbbell') g.push(...dumbbellAt(h, typeof dbs === 'number' ? dbs : dbs[i] ?? 0));
    if (eq === 'cable') {
      const p = pose.pulleys?.[i];
      if (p) {
        g.push({ l: [h, p], w: CW }, { c: p, r: 18, w: 12 });
        if (!pose.noCableHandle) {
          const dx = p[0] - h[0];
          const dy = p[1] - h[1];
          const len = Math.hypot(dx, dy) || 1;
          g.push({ l: [[h[0] - (dy / len) * 40, h[1] + (dx / len) * 40], [h[0] + (dy / len) * 40, h[1] - (dx / len) * 40]], w: GW });
        }
      }
    }
  });
  if (eq === 'cable' && pose.cable) g.push(...pose.cable);
  if (eq === 'machine' && pose.machine) g.push(...pose.machine);
  // 'bodyweight': no added equipment; the pose's own bar/bench (base) is enough.
  return g;
}

// ---------- rendering to plain element trees ----------

export type SvgNode = { tag: string; attrs: Record<string, string | number>; children?: SvgNode[] };

function d(pts: readonly Pt[]): string {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${Math.round(p[0])} ${Math.round(p[1])}`).join('');
}

function gearNode(g: Gear, grow = 0, color = 'currentColor'): SvgNode {
  if ('l' in g) return { tag: 'path', attrs: { d: d(g.l), 'stroke-width': (g.w ?? GW) + grow * 2 } };
  if ('dot' in g) return { tag: 'circle', attrs: { cx: g.dot[0], cy: g.dot[1], r: g.r + grow, fill: color, stroke: 'none' } };
  return { tag: 'circle', attrs: { cx: g.c[0], cy: g.c[1], r: g.r, 'stroke-width': (g.w ?? GW) + grow * 2 } };
}

function bodyNodes(pose: Pose, extra: number, color: string): SvgNode[] {
  const w = LW + extra * 2;
  const n: SvgNode[] = [];
  for (const b of pose.blobs ?? []) n.push({ tag: 'path', attrs: { d: d(b) + 'Z', 'stroke-width': w, fill: color } });
  for (const l of pose.limbs) n.push({ tag: 'path', attrs: { d: d(l), 'stroke-width': w } });
  n.push({ tag: 'circle', attrs: { cx: pose.head[0], cy: pose.head[1], r: HR + extra, fill: color, stroke: 'none' } });
  return n;
}

const STROKE = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

/** Dumbbell glyph for 'other' / unknown. */
function dumbbellIcon(): SvgNode[] {
  return [
    {
      tag: 'g',
      attrs: { ...STROKE, stroke: 'currentColor' },
      children: [
        { tag: 'path', attrs: { d: 'M150 256H362', 'stroke-width': 40 } },
        { tag: 'path', attrs: { d: 'M150 160V352M362 160V352', 'stroke-width': 64 } },
        { tag: 'path', attrs: { d: 'M74 206V306M438 206V306', 'stroke-width': 48 } },
      ],
    },
  ];
}

/** Pose + equipment as an SVG element tree (children of a 0 0 512 512 svg). */
export function renderPictogram(pose: Pose | null, equipment: Equipment | undefined, maskId: string): SvgNode[] {
  if (!pose) return dumbbellIcon();
  const all = [...(pose.base ?? []), ...(equipment ? equipmentGear(pose, equipment) : [])];
  const gear = all.filter((g) => !g.top && !g.front);
  const held = all.filter((g) => g.top);
  const front = all.filter((g) => g.front);
  const bodyId = `${maskId}b`;
  return [
    ...(front.length
      ? [
          {
            tag: 'mask',
            attrs: { id: bodyId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 512, height: 512 },
            children: [
              { tag: 'rect', attrs: { width: 512, height: 512, fill: '#fff' } },
              { tag: 'g', attrs: { ...STROKE, stroke: '#000' }, children: front.map((g) => gearNode(g, GAP, '#000')) },
            ],
          },
        ]
      : []),
    {
      tag: 'mask',
      attrs: { id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 512, height: 512 },
      children: [
        { tag: 'rect', attrs: { width: 512, height: 512, fill: '#fff' } },
        { tag: 'g', attrs: { ...STROKE, stroke: '#000' }, children: bodyNodes(pose, GAP, '#000') },
      ],
    },
    {
      tag: 'g',
      attrs: { ...STROKE, stroke: 'currentColor', mask: `url(#${maskId})` },
      children: gear.map((g) => gearNode(g)),
    },
    {
      tag: 'g',
      attrs: { ...STROKE, stroke: 'currentColor', ...(front.length ? { mask: `url(#${bodyId})` } : {}) },
      children: bodyNodes(pose, 0, 'currentColor'),
    },
    { tag: 'g', attrs: { ...STROKE, stroke: 'currentColor' }, children: [...held, ...front].map((g) => gearNode(g)) },
  ];
}

/** Resolve family/equipment/group to a pose and equipment layer. */
export function resolvePictogram(
  group: MuscleGroup,
  exercise?: { family?: string; equipment?: Equipment },
): { pose: Pose | null; equipment: Equipment | undefined } {
  const fam = (exercise?.family && FAMILIES[exercise.family]) || null;
  if (fam) {
    const eq = exercise?.equipment ?? fam.equipment;
    return { pose: fam.overrides?.[eq] ?? fam.pose, equipment: eq };
  }
  const fb = GROUP_FALLBACK[group];
  if (!fb) return { pose: null, equipment: undefined };
  const f = FAMILIES[fb];
  const eq = exercise?.equipment ?? f.equipment;
  return { pose: f.overrides?.[eq] ?? f.pose, equipment: eq };
}
