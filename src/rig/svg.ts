import type { PaintOptions } from './canvas.ts'
import { frame, type Frame, type Layer, type Size } from './frame.ts'
import { pathData } from './outline.ts'
import type { Op } from './shapes.ts'
import { showLength, showSeconds, type Show } from './show.ts'

const data = (op: Op) => op.shapes.map(pathData).join('')

/** Cut-outs painted in the background colour. Neighbouring steps of the same kind share a path. */
function solidLayer(layer: Layer, bg: string) {
  let out = '',
    op = '',
    d = ''
  const flush = () => {
    if (d) out += `<path fill="${op === 'cut' ? bg : layer.color}" d="${d}"/>`
    d = ''
  }
  for (const o of layer.ops) {
    if (o.op !== op) flush()
    op = o.op
    d += data(o)
  }
  flush()
  return out
}
const solid = (f: Frame) =>
  `<rect width="${f.w}" height="${f.h}" fill="${f.bg}"/>` + f.layers.map((l) => solidLayer(l, f.bg)).join('')

/** Real holes: each fill is masked by every cut that comes after it. */
function clear(f: Frame) {
  let defs = '',
    body = '',
    id = 0
  for (const layer of f.layers)
    layer.ops.forEach((o, i) => {
      if (o.op === 'cut') return
      const cuts = layer.ops
        .slice(i + 1)
        .filter((q) => q.op === 'cut')
        .map(data)
        .join('')
      if (cuts)
        defs += `<mask id="cut${++id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${f.w}" height="${f.h}"><path fill="#fff" d="M0 0H${f.w}V${f.h}H0z"/><path d="${cuts}"/></mask>`
      body += `<path fill="${layer.color}"${cuts ? ` mask="url(#cut${id})"` : ''} d="${data(o)}"/>`
    })
  return (defs && `<defs>${defs}</defs>`) + body
}
const wrap = ({ w, h }: Size, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`

/** One frame as an SVG document. */
export const toSvg = (f: Frame, { transparent = false }: PaintOptions = {}) =>
  wrap(f, transparent ? clear(f) : solid(f))

/** The whole show as one self-playing, looping SVG. The background is always solid. */
export function toAnimatedSvg(show: Show, { w = 960, h = 540, fps = 24 } = {}) {
  const seconds = showSeconds(show)
  const n = Math.round(seconds * fps)
  const beats = showLength(show)
  let out = ''
  for (let i = 0; i < n; i++) {
    const end = i === n - 1 ? '1' : ((i + 1) / n).toFixed(5)
    const [values, times] = i ? ['none;inline;none', `0;${(i / n).toFixed(5)};${end}`] : ['inline;none', `0;${end}`]
    out += `<g display="none">${solid(frame(show, (i / n) * beats, { w, h }))}<animate attributeName="display" calcMode="discrete" dur="${seconds.toFixed(4)}s" repeatCount="indefinite" values="${values}" keyTimes="${times}"/></g>`
  }
  return wrap({ w, h }, out)
}
