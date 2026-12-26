import { add, orth, type Vec3 } from './math.ts'

/**
 * Bone lengths and radii, measured from the logo. Units are the source font's own: the figure is
 * about 720 tall. x runs to screen right, y up, z toward the viewer.
 */
export const BONES = {
  spine: 189,
  neck: 130,
  shoulder: 123,
  shoulderDrop: 8,
  hip: 45.5,
  upper: 119,
  fore: 119,
  thigh: 149,
  shin: 149,
  yoke: 78,
  yokeUp: 10,
  rYoke: 45,
  rArm: 26.5,
  rLeg: 36,
  rHead: 67,
}

/** Limbs are A on screen left and B on screen right in the logo pose. */
export type Side = 'A' | 'B'
export const SIDES: [Side, 1 | -1][] = [
  ['A', -1],
  ['B', 1],
]

/**
 * A pose is a hip position plus one direction per bone, so blending never stretches a limb.
 * s spine, n neck, a shoulder axis, h hip axis; u upper arm, f forearm, t thigh, k shin.
 */
export interface Pose {
  root: Vec3
  /** Height of the lowest point above the floor. */
  air: number
  s: Vec3
  n: Vec3
  a: Vec3
  h: Vec3
  uA: Vec3
  fA: Vec3
  uB: Vec3
  fB: Vec3
  tA: Vec3
  kA: Vec3
  tB: Vec3
  kB: Vec3
}
export type BoneKey = Exclude<keyof Pose, 'root' | 'air'>
export const BONE_KEYS: BoneKey[] = ['s', 'n', 'a', 'h', 'uA', 'fA', 'uB', 'fB', 'tA', 'kA', 'tB', 'kB']

export interface Limbs {
  shoulder: Vec3
  elbow: Vec3
  hand: Vec3
  hip: Vec3
  knee: Vec3
  foot: Vec3
  /** End of the yoke across the shoulders, and the top corner of the torso. */
  yoke: Vec3
  rib: Vec3
}
export interface Skeleton {
  hip: Vec3
  chest: Vec3
  head: Vec3
  spineDir: Vec3
  shoulderDir: Vec3
  A: Limbs
  B: Limbs
}

export function solve(p: Pose): Skeleton {
  const a = orth(p.a, p.s)
  const chest = add(p.root, p.s, BONES.spine)
  const limbs = (k: Side, sd: number): Limbs => {
    const shoulder = add(add(chest, a, sd * BONES.shoulder), p.s, -BONES.shoulderDrop)
    const elbow = add(shoulder, p[`u${k}`], BONES.upper)
    const hip = add(p.root, p.h, sd * BONES.hip)
    const knee = add(hip, p[`t${k}`], BONES.thigh)
    return {
      shoulder,
      elbow,
      hand: add(elbow, p[`f${k}`], BONES.fore),
      hip,
      knee,
      foot: add(knee, p[`k${k}`], BONES.shin),
      yoke: add(add(chest, a, sd * BONES.yoke), p.s, BONES.yokeUp),
      rib: add(chest, a, sd * BONES.hip),
    }
  }
  return {
    hip: p.root,
    chest,
    head: add(chest, p.n, BONES.neck),
    spineDir: p.s,
    shoulderDir: a,
    A: limbs('A', -1),
    B: limbs('B', 1),
  }
}

function lowest(j: Skeleton) {
  let y = Math.min(j.head[1] - BONES.rHead, j.chest[1] - BONES.rYoke, j.hip[1] - BONES.rLeg)
  for (const l of [j.A, j.B])
    y = Math.min(
      y,
      l.hand[1] - BONES.rArm,
      l.elbow[1] - BONES.rArm,
      l.foot[1] - BONES.rLeg,
      l.knee[1] - BONES.rLeg,
      l.yoke[1] - BONES.rYoke,
    )
  return y
}
/** Drops the pose until its lowest point rests on the floor, then lifts it by `air`. */
export function settle(p: Pose): Pose {
  const [x, y, z] = p.root
  return { ...p, root: [x, y + p.air - lowest(solve(p)), z] }
}
