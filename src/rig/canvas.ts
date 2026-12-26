import type { Frame } from './frame.ts'
import { hull } from './outline.ts'

export interface PaintOptions {
  /** Leave out the background. */
  transparent?: boolean
}
let scratch: HTMLCanvasElement | undefined

/** Paints a frame, filling the canvas. The canvas should be the size the frame was made for. */
export function paint(ctx: CanvasRenderingContext2D, f: Frame, { transparent = false }: PaintOptions = {}) {
  ctx.clearRect(0, 0, f.w, f.h)
  if (!transparent) {
    ctx.fillStyle = f.bg
    ctx.fillRect(0, 0, f.w, f.h)
  }
  // Each layer is drawn apart, so its cut-outs do not erase the layers behind it.
  scratch ??= document.createElement('canvas')
  if (scratch.width !== f.w || scratch.height !== f.h) {
    scratch.width = f.w
    scratch.height = f.h
  }
  const g = scratch.getContext('2d')
  if (!g) return
  for (const layer of f.layers) {
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, f.w, f.h)
    g.fillStyle = layer.color
    for (const { op, shapes } of layer.ops) {
      g.globalCompositeOperation = op === 'cut' ? 'destination-out' : 'source-over'
      for (const s of shapes) {
        g.beginPath()
        for (const { c, a0, a1 } of hull(s)) g.arc(c.x, c.y, c.r, a0, a1)
        g.closePath()
        g.fill()
      }
    }
    ctx.drawImage(scratch, 0, 0)
  }
}
