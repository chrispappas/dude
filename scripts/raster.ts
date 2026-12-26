import { crc32, deflateSync } from 'node:zlib'
import { polygon, type Frame } from '../src/rig/index.ts'
import { rgb } from '../src/rig/frame.ts'

/** Sample rows per pixel. Coverage along each row is exact. */
const ROWS = 4

/** Draws a frame to RGBA bytes with no canvas. Relies on every shape being convex. */
export function rasterize(f: Frame, transparent = false): Buffer {
  const { w, h } = f
  const out = Buffer.alloc(w * h * 4)
  if (!transparent) {
    const [r, g, b] = rgb(f.bg)
    for (let i = 0; i < out.length; i += 4) out.set([r, g, b, 255], i)
  }
  const alpha = new Float32Array(w * h)
  const row = new Float32Array(w)
  for (const layer of f.layers) {
    alpha.fill(0)
    for (const { op, shapes } of layer.ops)
      for (const shape of shapes) {
        const points = polygon(shape)
        if (points.length < 3) continue
        const ys = points.map((p) => p[1])
        const top = Math.max(0, Math.floor(Math.min(...ys)))
        const bottom = Math.min(h - 1, Math.floor(Math.max(...ys)))
        for (let y = top; y <= bottom; y++) {
          const [lo, hi] = coverRow(points, y, row)
          for (let x = lo; x <= hi; x++) {
            const i = y * w + x
            const c = Math.min(1, row[x])
            alpha[i] = op === 'cut' ? alpha[i] * (1 - c) : alpha[i] + (1 - alpha[i]) * c
          }
        }
      }
    composite(out, alpha, rgb(layer.color))
  }
  return out
}

/** Fills `row` with how much of each pixel a convex polygon covers; returns the span touched. */
function coverRow(points: [number, number][], y: number, row: Float32Array): [number, number] {
  let lo = row.length
  let hi = -1
  row.fill(0)
  for (let s = 0; s < ROWS; s++) {
    const at = y + (s + 0.5) / ROWS
    let a = Infinity
    let b = -Infinity
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [px, py] = points[i]
      const [qx, qy] = points[j]
      if (py > at === qy > at) continue
      const x = px + ((at - py) / (qy - py)) * (qx - px)
      a = Math.min(a, x)
      b = Math.max(b, x)
    }
    a = Math.max(0, a)
    b = Math.min(row.length, b)
    if (!(b > a)) continue
    const first = Math.floor(a)
    const last = Math.min(row.length - 1, Math.floor(b))
    lo = Math.min(lo, first)
    hi = Math.max(hi, last)
    for (let x = first; x <= last; x++) row[x] += (Math.min(b, x + 1) - Math.max(a, x)) / ROWS
  }
  return [lo, hi]
}

function composite(out: Buffer, alpha: Float32Array, color: number[]) {
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i]
    if (a < 0.002) continue
    const o = i * 4
    const under = (out[o + 3] / 255) * (1 - a)
    const total = a + under
    for (let k = 0; k < 3; k++) out[o + k] = Math.round((color[k] * a + out[o + k] * under) / total)
    out[o + 3] = Math.round(total * 255)
  }
}

export function encodePng(pixels: Buffer, w: number, h: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const size = Buffer.alloc(4)
    const check = Buffer.alloc(4)
    size.writeUInt32BE(data.length)
    check.writeUInt32BE(crc32(body))
    return Buffer.concat([size, body, check])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(w, 0)
  header.writeUInt32BE(h, 4)
  header.set([8, 6], 8) // 8 bits a channel, RGBA
  const stride = w * 4
  const rows = Buffer.alloc(h * (stride + 1))
  for (let y = 0; y < h; y++) pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
