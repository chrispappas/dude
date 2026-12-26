import type { Vec3 } from './math.ts'
import { trace } from './pose.ts'
import type { Pose } from './skeleton.ts'

// Seen side on: shoulder A is the far one, or the near one.
const side: Vec3 = [0.12, 0.05, 1]
const sideR: Vec3 = [-0.12, 0.05, -1]

/** The logo, and the other eight dancers in Superstar DJ, joint by joint. */
export const POSES = {
  logo: trace({
    r: 67,
    k: 1,
    head: [0, 652],
    chest: [0, 522],
    hip: [0, 333],
    armA: [[-156, 436], [-275, 436], 1, 1],
    armB: [[123, 395], [178, 323], 1, 1],
    legA: [[-45.5, 184], [-45.5, 35], 0, 0],
    legB: [[45.5, 184], [45.5, 35], 0, 0],
  }),
  call: trace({
    r: 66,
    head: [265, 690],
    chest: [262, 560],
    hip: [262, 380],
    armA: [[116, 706], [47, 714], 1, 1],
    armB: [[418, 408], [503, 402], 1, 1],
    legA: [[215, 215], [215, 48], 0, 0],
    legB: [[309, 215], [309, 48], 0, 0],
  }),
  vogue: trace({
    r: 64,
    head: [212, 667],
    chest: [234, 548],
    hip: [243, 375],
    armA: [[62, 588], [146, 682], 1, -1],
    armB: [[405, 540], [427, 392], 1, 1],
    legA: [[140, 212], [177, 58], 1, -1],
    legB: [[272, 210], [280, 44], 0, 0],
  }),
  headstand: trace({
    r: 65,
    head: [267, 65],
    chest: [267, 208],
    hip: [267, 417],
    a: [-1, 0, 0],
    armA: [[392, 120], [392, 28], 1, -1],
    armB: [[142, 120], [142, 28], 1, -1],
    legA: [[312, 580], [312, 746], 0, 0],
    legB: [[224, 580], [224, 746], 0, 0],
  }),
  handstand: trace({
    r: 65,
    head: [462, 163],
    chest: [380, 255],
    hip: [232, 400],
    a: side,
    armA: [[182, 190], [170, 66], -1, 0],
    armB: [[314, 128], [416, 32], 1, 0],
    legA: [[92, 552], [102, 714], -1, 0],
    legB: [[206, 588], [292, 702], 1, 0],
  }),
  crab: trace({
    r: 78,
    head: [130, 428],
    chest: [246, 322],
    hip: [430, 208],
    a: sideR,
    armA: [[212, 180], [174, 66], -1, 0],
    armB: [[208, 180], [174, 66], 1, 0],
    legA: [[504, 420], [578, 612], -1, 0],
    legB: [[577, 342], [762, 186], 1, 0],
  }),
  backspin: trace({
    r: 60,
    head: [98, 233],
    chest: [205, 158],
    hip: [365, 48],
    a: sideR,
    armA: [[355, 225], [375, 338], -1, 0],
    armB: [[330, 195], [440, 250], 1, 0],
    legA: [[528, 246], [676, 202], -1, 0],
    legB: [[545, 164], [702, 92], 1, 0],
  }),
  freeze: trace({
    r: 71,
    head: [720, 72],
    chest: [636, 212],
    hip: [512, 376],
    a: side,
    armA: [[478, 148], [413, 72], 1, 0],
    armB: [[568, 110], [526, 32], 1, 0],
    legA: [[325, 345], [130, 322], -1, 0],
    legB: [[370, 484], [220, 580], 1, 0],
  }),
  dive: trace({
    r: 67,
    head: [565, 367],
    chest: [462, 258],
    hip: [312, 88],
    a: [0.72, -0.62, 0.3],
    h: side,
    armA: [[236, 322], [220, 412], -1, 0],
    armB: [[436, 82], [422, -14], 1, 0],
    legA: [[205, 245], [97, 398], -1, 0],
    legB: [[158, 70], [42, -36], 1, 0],
  }),
} satisfies Record<string, Pose>

/** The font character each pose was traced from. */
export const GLYPHS: Record<keyof typeof POSES, string> = {
  call: 'n',
  handstand: 'o',
  backspin: 'p',
  crab: 'q',
  logo: 'r',
  headstand: 's',
  freeze: 't',
  dive: 'u',
  vogue: 'w',
}
