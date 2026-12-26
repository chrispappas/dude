import {
  add,
  clamp,
  cross,
  dot,
  frameFromQuat,
  length,
  mix,
  mix3,
  mod,
  orth,
  quatFromFrame,
  quatInverse,
  quatMul,
  quatSlerp,
  RAD,
  rotX,
  rotY,
  rotZ,
  scale,
  smooth,
  sub,
  toLocal,
  toWorld,
  unit,
  type Easing,
  type Frame,
  type Quat,
  type Vec3,
} from './math.ts'
import { BONE_KEYS, BONES, SIDES, type BoneKey, type Pose } from './skeleton.ts'

/** Two-bone reach: directions for both bones so the limb ends at `to`, bending toward `pole`. */
export function reach(from: Vec3, to: Vec3, l1: number, l2: number, pole: Vec3): [Vec3, Vec3] {
  const d = sub(to, from)
  const l = clamp(length(d), Math.abs(l1 - l2) + 1, l1 + l2 - 0.01)
  const x = unit(d)
  const c = (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l)
  const first = unit(add(scale(x, c), orth(pole, x), Math.sqrt(Math.max(0, 1 - c * c))))
  return [first, unit(sub(add(from, x, l), add(from, first, l1)))]
}

/** Degrees away from hanging straight down, out to the limb's own side, then forward. */
export type Swing = [out: number, forward?: number]
const swing = (sd: number, [out, fwd = 0]: Swing): Vec3 => [
  sd * Math.sin(out * RAD) * Math.cos(fwd * RAD),
  -Math.cos(out * RAD) * Math.cos(fwd * RAD),
  Math.sin(fwd * RAD),
]

export interface Turn {
  yaw?: number
  pitch?: number
  roll?: number
}
/** Turns the whole body: pitch, then roll, then yaw. Degrees. */
export function turn(p: Pose, { yaw = 0, pitch = 0, roll = 0 }: Turn): Pose {
  if (!yaw && !pitch && !roll) return p
  const q = { ...p }
  for (const k of BONE_KEYS) q[k] = rotY(rotZ(rotX(p[k], pitch * RAD), roll * RAD), yaw * RAD)
  return q
}

/** Readable parts for making a pose. All angles are degrees. */
export interface PoseSpec extends Turn {
  /** Hip position. y 365 is standing straight. */
  x?: number
  y?: number
  z?: number
  /** Height off the floor. */
  air?: number
  /** Spine sideways and forward. */
  lean?: number
  bend?: number
  /** Head forward and sideways. */
  nod?: number
  tip?: number
  /** Shoulders turned and sloped. */
  twist?: number
  tilt?: number
  hipTwist?: number
  hipTilt?: number
  /** Upper arm then forearm, or a point for the hand to reach. */
  armA?: [Swing, Swing]
  armB?: [Swing, Swing]
  handA?: Vec3
  handB?: Vec3
  elbowA?: Vec3
  elbowB?: Vec3
  /** Thigh then shin, or a point for the foot to reach. Feet stand still by default. */
  legA?: [Swing, Swing]
  legB?: [Swing, Swing]
  footA?: Vec3
  footB?: Vec3
  kneeA?: Vec3
  kneeB?: Vec3
}

const HIP_HEIGHT = 333
/** Authored heights use the font's taller figure; the logo draws it at 90%. */
const floorY = (y: number) => 36 + ((y - 34) * (HIP_HEIGHT - 36)) / 331
const REST: [Swing, Swing] = [[8], [14, 10]]

export function build(o: PoseSpec = {}): Pose {
  const root: Vec3 = [o.x ?? 0, floorY(o.y ?? 365), o.z ?? 0]
  const up = (lean = 0, bend = 0): Vec3 => [
    Math.sin(lean * RAD) * Math.cos(bend * RAD),
    Math.cos(lean * RAD) * Math.cos(bend * RAD),
    Math.sin(bend * RAD),
  ]
  const { lean = 0, bend = 0 } = o
  const s = up(lean, bend)
  const a = orth(rotY(rotZ([1, 0, 0], ((o.tilt ?? 0) - lean) * RAD), (o.twist ?? 0) * RAD), s)
  const h = rotY(rotZ([1, 0, 0], (o.hipTilt ?? 0) * RAD), (o.hipTwist ?? 0) * RAD)
  const chest = add(root, s, BONES.spine)
  const limbs = {} as Pick<Pose, 'uA' | 'fA' | 'uB' | 'fB' | 'tA' | 'kA' | 'tB' | 'kB'>
  for (const [k, sd] of SIDES) {
    const hand = o[`hand${k}`]
    const leg = o[`leg${k}`]
    if (hand) {
      const shoulder = add(add(chest, a, sd * BONES.shoulder), s, -BONES.shoulderDrop)
      ;[limbs[`u${k}`], limbs[`f${k}`]] = reach(
        shoulder,
        hand,
        BONES.upper,
        BONES.fore,
        o[`elbow${k}`] ?? [sd, -0.6, -0.4],
      )
    } else {
      const [upper, fore] = o[`arm${k}`] ?? REST
      limbs[`u${k}`] = swing(sd, upper)
      limbs[`f${k}`] = swing(sd, fore)
    }
    if (leg) {
      limbs[`t${k}`] = swing(sd, leg[0])
      limbs[`k${k}`] = swing(sd, leg[1])
    } else {
      const f = o[`foot${k}`]
      const foot: Vec3 = f ? [f[0], floorY(f[1]), f[2]] : [sd * BONES.hip + (o.x ?? 0), 36, 0]
      ;[limbs[`t${k}`], limbs[`k${k}`]] = reach(
        add(root, h, sd * BONES.hip),
        foot,
        BONES.thigh,
        BONES.shin,
        o[`knee${k}`] ?? [sd * 0.7, 0, 1],
      )
    }
  }
  return turn({ root, air: o.air ?? 0, s, n: up(lean + (o.tip ?? 0), bend + (o.nod ?? 0)), a, h, ...limbs }, o)
}

export function mirror(p: Pose): Pose {
  const flip = (v: Vec3): Vec3 => [-v[0], v[1], v[2]]
  const axis = (v: Vec3): Vec3 => [v[0], -v[1], -v[2]] // still runs from A to B once they swap
  return {
    root: flip(p.root),
    air: p.air,
    s: flip(p.s),
    n: flip(p.n),
    a: axis(p.a),
    h: axis(p.h),
    uA: flip(p.uB),
    fA: flip(p.fB),
    uB: flip(p.uA),
    fB: flip(p.fA),
    tA: flip(p.tB),
    kA: flip(p.kB),
    tB: flip(p.tA),
    kB: flip(p.kA),
  }
}

const torso = (p: Pose): Frame => {
  const x = orth(p.a, p.s)
  return [x, p.s, cross(x, p.s)]
}
// When a limb has to swing right round, arms go out to their own side and legs go by the front.
const DETOUR: Record<string, Vec3> = { u: [1, 0.1, 0.45], f: [0.8, 0.3, 0.7], t: [0.25, -0.35, 1], k: [0.25, -0.5, -1] }
const detourOf = (k: BoneKey): Vec3 => {
  const h = k.length === 2 ? DETOUR[k[0]] : undefined
  return unit(h ? [k[1] === 'A' ? -h[0] : h[0], h[1], h[2]] : [0.12, 0.3, 1])
}
/** Blends two directions, bowing out by the detour as they get closer to opposite. */
function bow(a: Vec3, b: Vec3, t: number, detour: Vec3) {
  const k = smooth((-dot(a, b) - 0.2) / 0.8)
  return unit(add(mix3(a, b, t), detour, 3.2 * t * (1 - t) * k))
}

/**
 * Blends two poses. The torso turns as one rigid piece and limbs blend relative to it.
 *
 * `began` holds both poses at the moment a change-over started. Their difference in orientation is
 * measured once and faded out on top of the incoming move, so a fast spin can start mid-blend
 * without the "shortest way round" flipping halfway.
 */
export function blend(p: Pose, q: Pose, t: number, began?: [Pose, Pose]): Pose {
  if (t <= 0) return p
  if (t >= 1) return q
  const from = torso(p)
  const to = torso(q)
  const target = quatFromFrame(to)
  const start = began ? quatFromFrame(torso(began[0])) : quatFromFrame(from)
  let offset = quatMul(quatInverse(began ? quatFromFrame(torso(began[1])) : target), start)
  if (offset[0] < 0) offset = offset.map((v) => -v) as Quat
  const f = frameFromQuat(quatMul(target, quatSlerp([1, 0, 0, 0], offset, 1 - t)))
  const r: Pose = { ...q, root: mix3(p.root, q.root, t), air: mix(p.air, q.air, t), a: f[0], s: f[1] }
  for (const k of BONE_KEYS)
    if (k !== 'a' && k !== 's') r[k] = unit(toWorld(f, bow(toLocal(from, p[k]), toLocal(to, q[k]), t, detourOf(k))))
  return r
}

/** Like blend, but an easing above 1 carries on past the target. */
function blendPast(p: Pose, q: Pose, t: number): Pose {
  if (t <= 1) return blend(p, q, t)
  const r = { ...q }
  for (const k of BONE_KEYS) r[k] = unit(add(q[k], sub(q[k], p[k]), t - 1))
  return r
}

export type KeyPose = [beat: number, pose: Pose]
/** A looping move from key poses. By default it holds each pose, then eases to the next. */
export function keyed(keys: KeyPose[], beats: number, easing?: Easing) {
  return (beat: number): Pose => {
    const b = mod(beat, beats)
    let i = keys.length - 1
    while (i > 0 && keys[i][0] > b) i--
    const [start, pose] = keys[i]
    if (easing) return blendPast(keys[(i + keys.length - 1) % keys.length][1], pose, easing(b - start))
    const [end, next] = keys[i + 1] ?? [beats, keys[0][1]]
    return blend(pose, next, smooth(((b - start) / (end - start)) * 1.7 - 0.7))
  }
}

export type Point = [number, number]
/** Mid joint, end joint, then which way each bone leans if drawn short: 1 toward the viewer, -1 away. */
export type TracedLimb = [mid: Point, end: Point, midLean: number, endLean: number]
export interface Tracing {
  /** Head radius in the drawing, which sets its scale. */
  r: number
  /** Extra scale. The logo itself uses 1; font glyphs use the logo's 90% squash. */
  k?: number
  head: Point
  chest: Point
  hip: Point
  /** Direction from shoulder A to shoulder B, and the same for hips. */
  a?: Vec3
  h?: Vec3
  armA: TracedLimb
  armB: TracedLimb
  legA: TracedLimb
  legB: TracedLimb
}
/**
 * Lifts a flat drawing into 3D. Joints are read off the artwork, and any bone drawn shorter than
 * its real length is leaned toward or away from the viewer to make up the difference.
 */
export function trace(g: Tracing): Pose {
  const k = (BONES.rHead / g.r) * (g.k ?? 0.9)
  const go = (from: Vec3, to: Point, l: number, lean = 1): Vec3 => {
    const dx = (to[0] - g.hip[0]) * k - from[0]
    const dy = (to[1] - g.hip[1]) * k - from[1]
    const d = Math.hypot(dx, dy)
    return unit([dx, dy, d < l ? lean * Math.sqrt(l * l - d * d) : 0])
  }
  const s = go([0, 0, 0], g.chest, BONES.spine, 0)
  const chest = scale(s, BONES.spine)
  const a = orth(unit(g.a ?? [1, 0, 0]), s)
  const h = unit(g.h ?? g.a ?? [1, 0, 0])
  const limb = (from: Vec3, [mid, end, l1, l2]: TracedLimb, b1: number, b2: number): [Vec3, Vec3] => {
    const first = go(from, mid, b1, l1)
    return [first, go(add(from, first, b1), end, b2, l2)]
  }
  const arm = (l: TracedLimb, sd: number) =>
    limb(add(add(chest, a, sd * BONES.shoulder), s, -BONES.shoulderDrop), l, BONES.upper, BONES.fore)
  const leg = (l: TracedLimb, sd: number) => limb(scale(h, sd * BONES.hip), l, BONES.thigh, BONES.shin)
  const [uA, fA] = arm(g.armA, -1),
    [uB, fB] = arm(g.armB, 1)
  const [tA, kA] = leg(g.legA, -1),
    [tB, kB] = leg(g.legB, 1)
  return { root: [0, 0, 0], air: 0, s, n: go(chest, g.head, BONES.neck, 0), a, h, uA, fA, uB, fB, tA, kA, tB, kB }
}
