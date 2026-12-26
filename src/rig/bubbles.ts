import { clamp, ease, mix, mix3, mod, rotX, rotZ, smooth, TAU, type Vec3 } from './math.ts'
import type { Skeleton } from './skeleton.ts'

export interface Bubble {
  p: Vec3
  r: number
}
export interface BubbleMode {
  name: string
  beats: number
  /** Plays through once per clip, then holds. Speeds up to finish in clips shorter than `beats`. */
  once?: boolean
  /** `place` returns world positions rather than positions around the head. */
  world?: boolean
  /**
   * Bubble `i` (0 nearest the head) on `side` (-1 or 1), at a beat counted from the clip's start.
   * p is [along the shoulders, toward the crown, out of the chest]. `past` looks back in time.
   */
  place: (i: number, side: 1 | -1, beat: number, body: Skeleton, past: (delay: number) => Skeleton) => Bubble
}

/** The logo's four bubbles a side: distance from the head, then radius. */
export const BUBBLES = [
  [145, 76],
  [315, 105],
  [521, 130],
  [790, 161],
]

const { cos, floor, max, min, PI, sin, sqrt } = Math
const S = (b: number) => sin(b * TAU)
const ringAngle = (i: number, sd: number) => (sd > 0 ? 0 : PI) + (i % 2 ? 1 : -1) * (i < 2 ? PI / 8 : (3 * PI) / 8)
const spun = (d: number, th: number, sd: number): Vec3 => [sd * d * cos(th), 0, sd * d * sin(th)]
export const BUBBLE_MODES: Record<string, BubbleMode> = {
  none: { name: 'No bubbles', beats: 4, place: () => ({ p: [0, 0, 0], r: 0 }) },
  logo: { name: 'Logo bar', beats: 4, place: (i, sd) => ({ p: [sd * BUBBLES[i][0], 0, 0], r: BUBBLES[i][1] }) },
  grow: {
    name: 'Grow out',
    beats: 4,
    once: true,
    place: (i, sd, b) => {
      const t = b / 0.75 - i * 0.62,
        e = ease.elastic(clamp(t / 1.9)),
        from = i ? BUBBLES[i - 1][0] : 0
      return { p: [sd * mix(from, BUBBLES[i][0], min(e, 1.15)), 0, 0], r: BUBBLES[i][1] * max(0, e) }
    },
  },
  shrink: {
    name: 'Suck in',
    beats: 4,
    once: true,
    place: (i, sd, b) => {
      const e = 1 - smooth((b - (3 - i) * 0.4) / 1.1)
      return { p: [sd * BUBBLES[i][0] * e, 0, 0], r: BUBBLES[i][1] * e }
    },
  },
  orbit: {
    name: 'Propeller',
    beats: 4,
    place: (i, sd, b) => ({ p: spun(BUBBLES[i][0], (b * TAU) / 4, sd), r: BUBBLES[i][1] }),
  },
  spiral: {
    name: 'Galaxy',
    beats: 4,
    place: (i, sd, b) => ({ p: spun(BUBBLES[i][0], (b * TAU) / 4 - i * 0.62, sd), r: BUBBLES[i][1] }),
  },
  whip: {
    name: 'Whip',
    beats: 4,
    place: (i, sd, b) => {
      const t = mod(b, 4) - i * 0.28,
        a = floor(b / 4) * PI * 2 + PI * (smooth(t / 1.3) + smooth((t - 2) / 1.3))
      return { p: spun(BUBBLES[i][0], a, sd), r: BUBBLES[i][1] }
    },
  },
  ring: {
    name: 'Carousel',
    beats: 4,
    place: (i, sd, b) => {
      const a = ringAngle(i, sd) + (b * TAU) / 4
      return { p: [430 * cos(a), 34 * S(b / 2 + i / 4), 430 * sin(a)], r: 82 }
    },
  },
  saturn: {
    name: 'Saturn',
    beats: 8,
    place: (i, sd, b) => {
      const a = ringAngle(i, sd) + (b * TAU) / 4,
        t = (b * TAU) / 8
      let p: Vec3 = [390 * cos(a), 0, 390 * sin(a)]
      p = rotX(rotZ(p, 0.5 * cos(t)), 0.42 * sin(t))
      return { p, r: 58 }
    },
  },
  atom: {
    name: 'Atom',
    beats: 4,
    place: (i, sd, b) => {
      const j = i + (sd > 0 ? 4 : 0),
        o = j % 3,
        a = ((b * TAU) / 4) * (o === 1 ? -1 : 1) + (floor(j / 3) * TAU) / (o === 2 ? 2 : 3) + o * 0.7
      return { p: rotZ(rotX([400 * cos(a), 0, 400 * sin(a)], 0.3), (o * PI) / 3), r: 50 }
    },
  },
  pulse: {
    name: 'Bass pulse',
    beats: 1,
    place: (i, sd, b) => {
      const h = Math.exp(-mod(b - i * 0.13, 1) * 4.5)
      return { p: [sd * BUBBLES[i][0] * (1 + 0.03 * h), 0, 0], r: BUBBLES[i][1] * (1 + 0.15 * h) }
    },
  },
  snake: {
    name: 'Snake',
    beats: 2,
    place: (i, sd, b) => ({
      p: [sd * BUBBLES[i][0], 46 * (i + 1) * S(b / 2 - sd * (i + 1) * 0.13), 0],
      r: BUBBLES[i][1],
    }),
  },
  wings: {
    name: 'Wings',
    beats: 2,
    place: (i, sd, b) => {
      let x = 0,
        y = 0
      for (let k = 0; k <= i; k++) {
        const L = BUBBLES[k][0] - (k ? BUBBLES[k - 1][0] : 0),
          a = 0.42 + 0.62 * S(b / 2 - k * 0.11)
        x += L * cos(a)
        y += L * sin(a)
      }
      return { p: [sd * x, y, 0], r: BUBBLES[i][1] }
    },
  },
  juggle: {
    name: 'Juggle',
    beats: 4,
    world: true,
    place: (i, sd, b, body) => {
      const u = mod(b / 4 + (i + (sd > 0 ? 4 : 0)) / 8, 1),
        f = u < 0.5,
        t = f ? u * 2 : u * 2 - 1,
        p = f ? body.A.hand : body.B.hand,
        q = f ? body.B.hand : body.A.hand,
        m = mix3(p, q, t)
      return {
        p: [m[0], m[1] + 4 * t * (1 - t) * max(330, body.head[1] - m[1] + 230) + 34, m[2] + 30],
        r: 46 + 14 * sin(PI * t),
      }
    },
  },
  burst: {
    name: 'Burst',
    beats: 4,
    place: (i, sd, b) => {
      const j = i + (sd > 0 ? 4 : 0),
        u = mod(b, 4) / 4,
        e = u < 0.45 ? ease.out(u / 0.45) : 1 - smooth((u - 0.45) / 0.5),
        a = (j * TAU) / 8 + PI / 8 + u * 1.2
      return { p: [560 * e * cos(a), 420 * e * sin(a), 260 * e * sin(a * 2)], r: 96 * sqrt(max(0, e)) }
    },
  },
  trail: {
    name: 'Bubble trail',
    beats: 4,
    world: true,
    place: (i, sd, _beat, _body, past) => {
      const k = i * 2 + (sd > 0 ? 1 : 0) + 1,
        h = past(k * 0.16).head
      return { p: [h[0], h[1] + 46 + k * 74 - k * k * 2.6, h[2]], r: 58 - k * 5 }
    },
  },
}
