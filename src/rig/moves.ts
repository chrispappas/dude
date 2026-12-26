import { add, clamp, ease, mix, mod, orth, RAD, rotY, smooth, TAU, unit, type Vec3 } from './math.ts'
import { blend, build, keyed, mirror, reach, turn, type PoseSpec } from './pose.ts'
import { GLYPHS, POSES } from './poses.ts'
import { BONES, SIDES, type Pose } from './skeleton.ts'

export interface Move {
  name: string
  /** Beats until it repeats. */
  beats: number
  /** Beat that makes the best still. */
  at: number
  pose: (beat: number) => Pose
}

const { abs, cos, max, min, PI, sin } = Math
const S = (b: number) => sin(b * TAU),
  C = (b: number) => cos(b * TAU)
const dip = (b: number) => 0.5 + 0.5 * C(b) // 1 on the beat, 0 between beats

/** Arms straight down, legs straight, perfectly still. */
const STANDING = build({ armA: [[0], [0]], armB: [[0], [0]], legA: [[0], [0]], legB: [[0], [0]] })

// ---------- moves: each maps a beat number to a pose ----------
const legsApart = (o: PoseSpec, w = 74): PoseSpec => ({ footA: [-w, 34, 0], footB: [w, 34, 0], ...o })
export const MOVES: Record<string, Move> = {
  logo: { name: 'Logo pose', beats: 4, at: 0, pose: () => POSES.logo },
  standing: {
    name: 'Standing',
    beats: 4,
    at: 0,
    pose: () => STANDING,
  },
  bounce: {
    name: 'Bounce',
    beats: 2,
    at: 0.5,
    pose: (b) =>
      blend(
        POSES.logo,
        build(
          legsApart(
            {
              y: 322,
              lean: 4 * S(b / 2),
              tilt: -9 * S(b / 2),
              tip: 6 * S(b / 2),
              armA: [
                [52, 10],
                [104, 20],
              ],
              armB: [
                [24, 5],
                [58, 25],
              ],
            },
            50,
          ),
        ),
        0.15 + 0.85 * dip(b),
      ),
  },
  groove: {
    name: 'Two-step',
    beats: 4,
    at: 1,
    pose: (b) => {
      const w = S(b / 4),
        side2 = clamp(w * 1.7, -1, 1),
        l = abs(C(b / 4)),
        st = 105
      return build({
        x: 70 * side2,
        y: 342 - 30 * dip(b),
        lean: -9 * side2,
        tilt: 13 * S(b / 2 + 0.1),
        twist: 22 * side2,
        tip: 9 * side2,
        hipTilt: -7 * side2,
        footA: [-st + 60 * max(0, side2), 34 + 46 * max(0, side2) * l, 12],
        footB: [st + 60 * min(0, side2), 34 + 46 * max(0, -side2) * l, 12],
        armA: [
          [34 + 22 * side2, 25 * S(b / 2)],
          [82 + 48 * side2, 45],
        ],
        armB: [
          [34 - 22 * side2, -25 * S(b / 2)],
          [82 - 48 * side2, 45],
        ],
      })
    },
  },
  wave: {
    name: 'Arm wave',
    beats: 2,
    at: 0.3,
    pose: (b) => {
      const f = (x: number) => 34 * S(b / 2 - x)
      return build(
        legsApart({
          y: 346 - 14 * dip(b),
          lean: 5 * S(b / 2 - 0.45),
          tilt: 11 * S(b / 2 - 0.42),
          tip: 8 * S(b / 2 - 0.5),
          armA: [[92 + f(0.2)], [92 + f(0)]],
          armB: [[92 + f(0.7)], [92 + f(0.9)]],
        }),
      )
    },
  },
  pop: {
    name: 'Pop and lock',
    beats: 8,
    at: 0.6,
    pose: keyed(
      [
        [0, POSES.call],
        [1, POSES.logo],
        [2, mirror(POSES.call)],
        [3, mirror(POSES.logo)],
        [4, POSES.vogue],
        [5, POSES.call],
        [6, mirror(POSES.vogue)],
        [7, mirror(POSES.call)],
      ],
      8,
      ease.pop,
    ),
  },
  disco: {
    name: 'Disco point',
    beats: 2,
    at: 0,
    pose: (b) => {
      const u = 0.5 + 0.5 * clamp(1.6 * C(b / 2), -1, 1)
      return build({
        x: mix(-26, 30, u),
        y: 340 - 12 * dip(b),
        lean: mix(-7, 8, u),
        tilt: mix(-12, 18, u),
        twist: mix(-28, 14, u),
        hipTilt: mix(6, -9, u),
        tip: mix(-6, 8, u),
        footA: [-104, 34, 0],
        footB: [96, 34, 10],
        kneeA: [-0.6, 0, 1],
        kneeB: [mix(-0.9, 1, u), 0, 1],
        armB: [
          [mix(-24, 146, u), mix(48, 6, u)],
          [mix(-58, 146, u), mix(28, 0, u)],
        ],
        armA: [
          [48, -12],
          [-42, 22],
        ],
      })
    },
  },
  run: {
    name: 'Running man',
    beats: 2,
    at: 0.05,
    pose: (b) => {
      const leg = (v: number) => {
        const u = mod(v, 1) // knee up on the beat, then drive down and slide back
        if (u < 0.5) {
          const t = u * 2
          return [mix(62, -128, smooth(t)), 34]
        }
        const t = (u - 0.5) * 2
        return [mix(-128, 62, smooth(t)) + 34 * sin(PI * t), 34 + mix(0, 165, smooth(t)) * 1]
      }
      const land = (v: number) => {
        const [z, y] = leg(v),
          u = mod(v, 1)
        return [z, u < 0.12 ? mix(199, 34, smooth(u / 0.12)) : y]
      }
      const a = land(b / 2),
        c = land(b / 2 + 0.5),
        sw = S(b / 2 + 0.12)
      return build({
        y: 344 - 20 * dip(b),
        bend: 13,
        nod: -8,
        twist: 16 * sw,
        yaw: -58,
        footA: [-46, a[1], a[0]],
        footB: [46, c[1], c[0]],
        kneeA: [-0.1, 0.4, 1],
        kneeB: [0.1, 0.4, 1],
        armA: [
          [10, 46 * sw],
          [6, 46 * sw + 72],
        ],
        armB: [
          [10, -46 * sw],
          [6, -46 * sw + 72],
        ],
      })
    },
  },
  kick: {
    name: 'Charleston',
    beats: 4,
    at: 1,
    pose: (b) => {
      const u = S(b / 4),
        k = S(b / 4 - 0.25)
      return build({
        y: 340 - 16 * dip(b),
        bend: -10 * u,
        lean: 0,
        yaw: -52,
        twist: 24 * u,
        legA: [
          [4, 52 * u],
          [4, 52 * u - 26 * dip(b + 0.5) - 6],
        ],
        footB: [46, 34, 0],
        armA: [
          [16, -58 * u],
          [16, -58 * u + 28],
        ],
        armB: [
          [16, 58 * u],
          [16, 58 * u + 28],
        ],
        tip: 3 * k,
      })
    },
  },
  moonwalk: {
    name: 'Moonwalk',
    beats: 2,
    at: 0.3,
    pose: (b) => {
      const u = mod(b, 2),
        swap = u >= 1,
        t = smooth(u % 1),
        z1 = mix(78, -78, t),
        z2 = mix(-78, 78, t)
      const slide = [0, 34, z1],
        toe = [0, 34 + 34 * sin(PI * min(1, t * 1.02)), z2]
      const f = swap ? [toe, slide] : [slide, toe]
      return build({
        y: 338,
        bend: 9 + 3 * S(b),
        nod: 8,
        yaw: -82,
        footA: [-34, f[0][1], f[0][2]],
        footB: [34, f[1][1], f[1][2]],
        kneeA: [0, 0.3, 1],
        kneeB: [0, 0.3, 1],
        armA: [
          [9, 26 * C(b / 2)],
          [9, 26 * C(b / 2) + 34],
        ],
        armB: [
          [9, -26 * C(b / 2)],
          [9, -26 * C(b / 2) + 34],
        ],
      })
    },
  },
  star: {
    name: 'Star jump',
    beats: 2,
    at: 1,
    pose: (b) => {
      const u = mod(b, 2),
        fly = clamp((u - 0.45) / 1.1),
        up = u > 0.45 && u < 1.55 ? 4 * fly * (1 - fly) : 0,
        o = smooth(up * 1.25),
        sq = 1 - smooth(abs(mod(b + 1, 2) - 1) / 0.5)
      return blend(
        build(
          legsApart(
            {
              y: 345 - 85 * sq,
              bend: 14 * sq,
              armA: [
                [22, -28 * sq],
                [34, 10],
              ],
              armB: [
                [22, -28 * sq],
                [34, 10],
              ],
            },
            56,
          ),
        ),
        build({ air: 250 * up, armA: [[138], [138]], armB: [[138], [138]], legA: [[44], [44]], legB: [[44], [44]] }),
        o,
      )
    },
  },
  spin: {
    name: 'Pirouette',
    beats: 4,
    at: 0.4,
    pose: (b) => {
      const u = mod(b, 4) / 4,
        w = smooth(u) * 720,
        o = sin(PI * u) ** 0.6
      return blend(
        build({
          y: 335,
          footA: [-60, 34, 0],
          footB: [60, 34, 0],
          armA: [
            [70, 20],
            [96, 40],
          ],
          armB: [
            [70, 20],
            [96, 40],
          ],
          yaw: w,
        }),
        build({
          y: 365,
          legA: [
            [62, 22],
            [-44, -8],
          ],
          footB: [6, 34, 0],
          hipTilt: 0,
          armA: [
            [142, 12],
            [212, 8],
          ],
          armB: [
            [142, 12],
            [212, 8],
          ],
          yaw: w,
        }),
        o,
      )
    },
  },
  flip: {
    name: 'Backflip',
    beats: 4,
    at: 1.9,
    pose: (b) => {
      const u = mod(b, 4),
        t = clamp((u - 1) / 1.7),
        up = 4 * t * (1 - t),
        sq = max(1 - smooth(abs(u - 0.75) / 0.6), 0.8 * (1 - smooth(abs(u - 2.95) / 0.5)))
      const r = -360 * mix(t, smooth(t), 0.6),
        tuck = smooth(up * 1.35 - 0.2)
      const crouch: PoseSpec = {
        bend: 28 * sq,
        y: 350 - 120 * sq,
        footA: [-46, 34, 0],
        footB: [46, 34, 0],
        kneeA: [0, 0, 1],
        kneeB: [0, 0, 1],
        armA: [
          [10, -50 * sq + 160 * smooth((u - 0.8) * 3) * (1 - smooth((u - 1.2) * 1.4))],
          [10, -40 * sq + 20],
        ],
      }
      crouch.armB = crouch.armA
      const p = blend(
        build(crouch),
        build({
          bend: 20,
          nod: 14,
          armA: [
            [14, 52],
            [4, 70],
          ],
          armB: [
            [14, 52],
            [4, 70],
          ],
          legA: [
            [8, 100],
            [4, -28],
          ],
          legB: [
            [8, 100],
            [4, -28],
          ],
        }),
        tuck,
      )
      const q = turn(turn(p, { pitch: r }), { yaw: -78 })
      q.air = 400 * up
      return q
    },
  },
  wheel: {
    name: 'Cartwheel',
    beats: 4,
    at: 0.7,
    pose: (b) => {
      const u = mod(b, 4) / 4
      return build({
        armA: [[142], [142]],
        armB: [[142], [142]],
        legA: [[38], [38]],
        legB: [[38], [38]],
        roll: -360 * mix(u, smooth(u), 0.5),
      })
    },
  },
  headspin: {
    name: 'Headspin',
    beats: 4,
    at: 0.45,
    pose: (b) => {
      const o = 30 + 24 * S(b / 4),
        kn = 34 * dip(b / 2)
      const p = build({
        legA: [
          [o, 0],
          [o - kn, 0],
        ],
        legB: [
          [o, 0],
          [o - kn, 0],
        ],
        armA: [
          [96, 10],
          [152, 30],
        ],
        armB: [
          [96, 10],
          [152, 30],
        ],
        roll: 180,
      })
      return turn(p, { yaw: 180 * b })
    },
  },
  windmill: {
    name: 'Windmill',
    beats: 2,
    at: 0.35,
    pose: (b) => {
      const p = build({
        bend: 12,
        armA: [
          [38, 42],
          [-30, 50],
        ],
        armB: [
          [38, 42],
          [-30, 50],
        ],
        legA: [
          [50, 8],
          [50, 8],
        ],
        legB: [
          [50, 8],
          [50, 8],
        ],
      })
      // roll along the spine while the whole body wheels round on the floor, hips held high
      return turn(turn(turn(p, { yaw: 180 * b }), { roll: 118 }), { yaw: -180 * b })
    },
  },
  flare: {
    name: 'Flare',
    beats: 2,
    at: 0.2,
    pose: (b) => {
      const th = b * PI,
        m: Vec3 = [cos(th), 0.06, sin(th)],
        hip: Vec3 = [m[0] * 70, 195, m[2] * 70]
      const p = build(),
        sp = 52 * RAD
      p.root = hip
      p.s = unit([-m[0] * 0.75, 0.62, -m[2] * 0.75])
      p.n = unit(add(p.s, [0, 0.5, 0]))
      p.h = unit([-m[2], 0, m[0]])
      p.a = orth([1, 0, 0.001], p.s)
      if (abs(p.s[0]) > 0.6) p.a = orth(unit([1, 0.9 * Math.sign(p.s[0]) * -1 * (abs(p.s[0]) - 0.6), 0]), p.s)
      p.tA = p.kA = unit(rotY([m[0], 0.16 + 0.2 * sin(th), m[2]], sp))
      p.tB = p.kB = unit(rotY([m[0], 0.16 - 0.2 * sin(th), m[2]], -sp))
      const chest = add(hip, p.s, BONES.spine)
      for (const [k, sd] of SIDES) {
        const lift = max(0, sd * m[0]) ** 2,
          sh = add(add(chest, p.a, sd * BONES.shoulder), p.s, -10)
        ;[p[`u${k}`], p[`f${k}`]] = reach(
          sh,
          [sd * 100 - m[0] * 40, 28 + 170 * lift, 40 * lift],
          BONES.upper,
          BONES.fore,
          [sd, 0.2, -0.6],
        )
      }
      return p
    },
  },
  freezes: {
    name: 'Font freezes',
    beats: 8,
    at: 0,
    pose: keyed(
      [
        [0, POSES.crab],
        [1, POSES.backspin],
        [2, POSES.crab],
        [3, POSES.dive],
        [4, POSES.freeze],
        [5, POSES.handstand],
        [6, POSES.headstand],
        [7, POSES.handstand],
      ],
      8,
    ),
  },
}

for (const [id, pose] of Object.entries(POSES) as [keyof typeof POSES, Pose][])
  if (id !== 'logo') MOVES[`pose-${id}`] = { name: `Glyph ${GLYPHS[id]}`, beats: 4, at: 0, pose: () => pose }
