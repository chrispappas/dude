import { mix, mix3, RAD, rotX, rotY, smooth, type Vec3 } from './math.ts'
import type { Circle } from './outline.ts'
import { bubblesAt, CAMERA, mixAt, skeletonAt, STYLE, type Camera, type Clip, type Show, type Style } from './show.ts'
import { BONES } from './skeleton.ts'

/** Paint or erase a set of hulls. Drawing these in order gives the finished picture. */
export interface Op {
  op: 'fill' | 'cut'
  shapes: Circle[][]
}
export interface View {
  cx: number
  cy: number
  /** Pixels per unit. */
  scale: number
  dx?: number
  /** Half the picture's width and height in units, for keepInFrame. */
  half?: [number, number]
}

type Spot = Circle & { z: number }
interface Part {
  kind: 'torso' | 'head' | 'arm' | 'leg' | 'bubble'
  z: number
  shapes: Spot[][]
  cuts?: Spot[][]
}

const EYE = 2600
const MID = 400
/** Limbs only cut away the part beyond the joint, or they would look severed. */
const CUT_FROM = 0.62

interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}
const boxes = new Map<string, Box>()
/** The area a clip covers over its whole length, in units, before any zoom or pan. */
function extent(c: Clip, style: Style): Box {
  const { yaw, pitch } = { ...CAMERA, ...c.cam }
  const { limb, head, bubble, spread, follow, persp } = style
  const key = JSON.stringify([
    c.move,
    c.bubbles,
    c.beats,
    c.speed,
    c.mirror,
    yaw,
    pitch,
    limb,
    head,
    bubble,
    spread,
    follow,
    persp,
  ])
  const known = boxes.get(key)
  if (known) return known
  const solo: Show = {
    bpm: 60,
    style: { ...style, keepInFrame: false },
    clips: [{ ...c, body: true, cam: { yaw, pitch } }],
  }
  const box: Box = { x0: 0, x1: 0, y0: 0, y1: 0 }
  const beats = Math.min(c.beats, 8)
  const n = Math.ceil(beats * 6)
  for (let i = 0; i < n; i++)
    for (const { op, shapes } of draw(solo, (i / n) * beats, { cx: 0, cy: 0, scale: 1 }))
      if (op === 'fill')
        for (const { x, y, r } of shapes.flat()) {
          box.x0 = Math.min(box.x0, x - r)
          box.x1 = Math.max(box.x1, x + r)
          box.y0 = Math.min(box.y0, -y - r)
          box.y1 = Math.max(box.y1, -y + r)
        }
  if (boxes.size > 1000) boxes.clear()
  boxes.set(key, box)
  return box
}

const MARGIN = 24
/**
 * The zoom that holds every clip of a show in the picture. It is shared, so the figure and the
 * bubble bar are the same size in each clip and nothing seems to shrink from one to the next.
 */
function sharedZoom(show: Show, style: Style, [w2, h2]: [number, number]) {
  return show.clips.reduce((zoom, c) => {
    const { x0, x1, y0, y1 } = extent(c, style)
    return Math.min(zoom, (2 * (w2 - MARGIN)) / (x1 - x0), (2 * (h2 - MARGIN)) / (y1 - y0))
  }, 1)
}
/** How far to slide along one axis so that lo to hi fits within half the picture either side. */
const pan = (lo: number, hi: number, half: number, zoom: number) =>
  hi * zoom > half ? half / zoom - hi : lo * zoom < -half ? -half / zoom - lo : 0

/** One dancer at one moment, as an ordered list of paint and erase steps. */
export function draw(show: Show, beat: number, view: View): Op[] {
  const style: Style = { ...STYLE, ...show.style }
  const m = mixAt(show, beat)
  const half = style.keepInFrame ? view.half : undefined
  const zoom = half ? sharedZoom(show, style, half) : 1
  const camera = (c: Clip): Camera => {
    const cam = { ...CAMERA, ...c.cam }
    if (!half) return cam
    const { x0, x1, y0, y1 } = extent(c, style)
    return {
      ...cam,
      zoom: cam.zoom * zoom,
      x: cam.x + pan(x0, x1, half[0] - MARGIN, zoom),
      y: cam.y + pan(y0, y1, half[1] - MARGIN, zoom),
    }
  }
  const from = camera(m.prev),
    to = camera(m.cur)
  const cam = { ...to }
  for (const k of Object.keys(CAMERA) as (keyof Camera)[]) cam[k] = mix(from[k], to[k], m.w)

  const J = skeletonAt(show, beat)
  // At 0 the body is folded into the head, so it can grow out of it.
  const body = mix(m.prev.body === false ? 0 : 1, m.cur.body === false ? 0 : 1, m.w)
  const px = view.scale * cam.zoom
  const eye = EYE / Math.max(0.001, style.persp)
  const project = (p: Vec3, r: number): Spot => {
    const v = rotX(rotY([p[0] + (view.dx ?? 0), p[1] - MID, p[2]], cam.yaw * RAD), cam.pitch * RAD)
    const k = Math.min(6, eye / Math.max(300, eye - v[2]))
    return {
      x: view.cx + (v[0] + cam.x) * k * px,
      y: view.cy - (v[1] + cam.y) * k * px,
      r: Math.max(0, r * k * px),
      z: v[2],
    }
  }
  const spot = (p: Vec3, r: number) => project(body < 1 ? mix3(J.head, p, body) : p, r * body)
  const rArm = BONES.rArm * style.limb,
    rLeg = BONES.rLeg * style.limb

  const torso: Part = {
    kind: 'torso',
    z: (project(J.chest, 1).z + project(J.hip, 1).z) / 2,
    shapes: [
      [spot(J.A.yoke, BONES.rYoke), spot(J.B.yoke, BONES.rYoke), spot(J.A.shoulder, rArm), spot(J.B.shoulder, rArm)],
      [J.A.rib, J.B.rib, J.A.hip, J.B.hip].map((p) => spot(p, BONES.rLeg)),
    ],
  }
  const headSpot = project(J.head, BONES.rHead * style.head)
  const head: Part = { kind: 'head', z: headSpot.z, shapes: [[headSpot]] }
  const limb = (kind: 'arm' | 'leg', a: Vec3, b: Vec3, c: Vec3, r: number): Part => {
    const p = spot(a, r),
      q = spot(b, r),
      s = spot(c, r)
    return {
      kind,
      z: (q.z + s.z) / 2,
      shapes: [
        [p, q],
        [q, s],
      ],
      cuts: [
        [spot(mix3(a, b, CUT_FROM), r), q],
        [q, s],
      ],
    }
  }
  const parts = [
    torso,
    head,
    ...[J.A, J.B].flatMap((l) => [
      limb('arm', l.shoulder, l.elbow, l.hand, rArm),
      limb('leg', l.hip, l.knee, l.foot, rLeg),
    ]),
  ]
  const bodyShapes = parts.flatMap((p) => p.shapes)
  const byDepth = (p: Part, q: Part) => p.z - q.z
  parts.sort(byDepth)
  const bubbles = bubblesAt(show, beat, J, style)
    .filter((b) => b.r > 0.5)
    .map((b): Part => {
      const c = project(b.p, b.r)
      return { kind: 'bubble', z: c.z, shapes: [[c]] }
    })
    .sort(byDepth)

  const ops: Op[] = []
  const gap = style.gap * px
  // The cut fades to nothing as two parts reach the same depth, so nothing pops when they swap order.
  const apart = (depth: number, over: number) => smooth((depth - 12) / over)
  const fill = (shapes: Spot[][]) => ops.push({ op: 'fill', shapes })
  const cut = (shapes: Spot[][], width: number) => {
    if (width > 0.15)
      ops.push({ op: 'cut', shapes: shapes.map((s) => s.map((c) => ({ x: c.x, y: c.y, r: c.r + width }))) })
  }

  let last: Part | undefined
  for (const b of bubbles.filter((q) => q.z <= head.z)) {
    if (last) cut(b.shapes, gap * apart(b.z - last.z, 160))
    fill(b.shapes)
    cut(bodyShapes, gap * apart(head.z - b.z, 160))
    last = b
  }
  parts.forEach((p, i) => {
    if (p.kind !== 'torso' && i && body === 1) {
      let g = 0,
        twin = 1
      for (const q of parts.slice(0, i)) {
        g = Math.max(g, apart(p.z - q.z, 70))
        if (p.cuts && q.kind === p.kind) twin = separation(p, q)
      }
      cut(p.cuts ?? p.shapes, gap * g * twin)
    }
    fill(p.shapes)
  })
  last = head
  for (const b of bubbles.filter((q) => q.z > head.z)) {
    cut(b.shapes, gap * apart(b.z - last.z, 160))
    fill(b.shapes)
    last = b
  }
  return ops
}

/** 0 when two legs (or arms) lie on top of each other: they read as one, without hairline slivers. */
function separation(p: Part, q: Part) {
  const [a, b] = [p.shapes[1], q.shapes[1]]
  const d = Math.max(...a.map((c, i) => Math.hypot(c.x - b[i].x, c.y - b[i].y)))
  const r = a[0].r || 1
  return smooth((d - r * 0.7) / (r * 1.4))
}
