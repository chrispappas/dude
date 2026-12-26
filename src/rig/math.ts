export type Vec3 = [number, number, number]
/** Three orthonormal axes. */
export type Frame = [Vec3, Vec3, Vec3]
/** Quaternion, w first. */
export type Quat = [number, number, number, number]

export const TAU = Math.PI * 2
export const RAD = Math.PI / 180

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const unit = (a: Vec3): Vec3 => {
  const l = length(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
/** `a` made perpendicular to `s`. */
export const orth = (a: Vec3, s: Vec3): Vec3 => unit(add(a, s, -dot(a, s)))

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
/** Remainder that is never negative. */
export const mod = (a: number, n: number) => ((a % n) + n) % n
export const smooth = (x: number) => {
  const t = clamp(x)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

export const rotX = (v: Vec3, r: number): Vec3 => [
  v[0],
  v[1] * Math.cos(r) - v[2] * Math.sin(r),
  v[1] * Math.sin(r) + v[2] * Math.cos(r),
]
export const rotY = (v: Vec3, r: number): Vec3 => [
  v[0] * Math.cos(r) + v[2] * Math.sin(r),
  v[1],
  -v[0] * Math.sin(r) + v[2] * Math.cos(r),
]
export const rotZ = (v: Vec3, r: number): Vec3 => [
  v[0] * Math.cos(r) - v[1] * Math.sin(r),
  v[0] * Math.sin(r) + v[1] * Math.cos(r),
  v[2],
]

export const toLocal = (f: Frame, v: Vec3): Vec3 => [dot(f[0], v), dot(f[1], v), dot(f[2], v)]
export const toWorld = (f: Frame, v: Vec3): Vec3 => add(add(scale(f[0], v[0]), f[1], v[1]), f[2], v[2])

export function quatFromFrame([x, y, z]: Frame): Quat {
  const c = [1 + x[0] + y[1] + z[2], 1 + x[0] - y[1] - z[2], 1 - x[0] + y[1] - z[2], 1 - x[0] - y[1] + z[2]]
  // Build from whichever component is largest, to stay clear of dividing by nearly zero.
  const rows: Quat[] = [
    [c[0], y[2] - z[1], z[0] - x[2], x[1] - y[0]],
    [y[2] - z[1], c[1], y[0] + x[1], z[0] + x[2]],
    [z[0] - x[2], y[0] + x[1], c[2], z[1] + y[2]],
    [x[1] - y[0], z[0] + x[2], z[1] + y[2], c[3]],
  ]
  return quatUnit(rows[c.indexOf(Math.max(...c))])
}
export const frameFromQuat = ([w, x, y, z]: Quat): Frame => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
  [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
  [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
]
const quatUnit = (q: Quat): Quat => {
  const l = Math.hypot(...q)
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}
export const quatInverse = ([w, x, y, z]: Quat): Quat => [w, -x, -y, -z]
export const quatMul = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
]
export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  const o = Math.acos(clamp(d, -1, 1))
  const s = Math.sin(o)
  const u = s < 1e-4 ? 1 - t : Math.sin((1 - t) * o) / s
  const v = s < 1e-4 ? t : Math.sin(t * o) / s
  return quatUnit([a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v])
}

export type Easing = (t: number) => number
export const ease = {
  smooth,
  /** Snaps to the new pose, overshoots a touch, then holds. */
  pop: (x: number) => {
    const t = clamp(x / 0.45)
    return t >= 1 ? 1 : 1 - (1 - t) ** 3 * Math.cos(t * 5.5)
  },
  elastic: (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - 2 ** (-9 * t) * Math.cos(t * TAU * 1.6)),
  out: (t: number) => 1 - (1 - clamp(t)) ** 3,
}
