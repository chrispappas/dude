import { mix, mod, TAU } from './math.ts'

export interface Circle {
  x: number
  y: number
  r: number
}
/** An arc of a hull, walked with increasing angle. Straight edges join each arc to the next. */
export interface Arc {
  c: Circle
  a0: number
  a1: number
}

/** Convex hull of a few circles, exact. Every shape the rig draws is one of these. */
export function hull(circles: Circle[]): Arc[] {
  const cs = circles.filter(
    (c, i) =>
      c.r > 0.01 &&
      !circles.some(
        (d, j) => j !== i && Math.hypot(c.x - d.x, c.y - d.y) <= d.r - c.r + 1e-6 && (d.r > c.r + 1e-6 || j < i),
      ),
  )
  if (cs.length < 2) return cs.map((c) => ({ c, a0: 0, a1: TAU }))
  // An outer tangent is an edge of the hull when every other circle lies inside it.
  const edges: { i: number; j: number; a: number }[] = []
  cs.forEach((p, i) =>
    cs.forEach((q, j) => {
      if (i === j) return
      const dx = q.x - p.x,
        dy = q.y - p.y
      const s = (p.r - q.r) / Math.hypot(dx, dy)
      if (Math.abs(s) > 1) return
      const a = Math.atan2(dy, dx) - Math.acos(s)
      const nx = Math.cos(a),
        ny = Math.sin(a),
        edge = p.x * nx + p.y * ny + p.r
      if (cs.every((c, k) => k === i || k === j || c.x * nx + c.y * ny + c.r <= edge + 1e-6))
        edges.push({ i, j, a: mod(a, TAU) })
    }),
  )
  edges.sort((p, q) => p.a - q.a)
  const arcs: Arc[] = []
  edges.forEach((e, k) => {
    const next = edges[(k + 1) % edges.length]
    if (e.j === next.i) arcs.push({ c: cs[e.j], a0: e.a, a1: next.a + (next.a < e.a ? TAU : 0) })
  })
  return arcs
}

const round = (v: number) => +v.toFixed(2)

/** SVG path data for a hull. */
export function pathData(circles: Circle[]): string {
  const arcs = hull(circles)
  if (!arcs.length) return ''
  const at = (c: Circle, a: number) => `${round(c.x + c.r * Math.cos(a))} ${round(c.y + c.r * Math.sin(a))}`
  return (
    arcs
      .map(({ c, a0, a1 }, i) => {
        // Keep each arc under half a turn: beyond that, rounding can select the wrong circle.
        const n = Math.ceil((a1 - a0) / 2.2) || 1
        let d = (i ? 'L' : 'M') + at(c, a0)
        for (let k = 1; k <= n; k++) d += `A${round(c.r)} ${round(c.r)} 0 0 1 ${at(c, mix(a0, a1, k / n))}`
        return d
      })
      .join('') + 'z'
  )
}

/** A hull flattened to points, for renderers without curves. */
export function polygon(circles: Circle[]): [number, number][] {
  return hull(circles).flatMap(({ c, a0, a1 }) => {
    const n = Math.max(2, Math.ceil((a1 - a0) * Math.sqrt(c.r) * 0.8))
    return Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const a = mix(a0, a1, i / n)
      return [c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]
    })
  })
}
