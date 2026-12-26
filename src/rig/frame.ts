import { mix } from './math.ts'
import { draw, type Op, type View } from './shapes.ts'
import { EFFECTS, mixAt, type Show } from './show.ts'

export interface Size {
  w: number
  h: number
}
/** Each layer is one flat colour, composited over the last. */
export interface Layer {
  color: string
  ops: Op[]
}
export interface Frame extends Size {
  bg: string
  fg: string
  layers: Layer[]
}

export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const blendHex = (a: string, b: string, t: number) => {
  const to = rgb(b)
  return (
    '#' +
    rgb(a)
      .map((v, i) =>
        Math.round(mix(v, to[i], t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

/** The whole picture at one beat. Depends on nothing else, so frames can be drawn in any order. */
export function frame(show: Show, beat: number, { w, h }: Size): Frame {
  const fx = { ...EFFECTS, ...show.fx }
  const { cur } = mixAt(show, beat)
  let bg = show.bg ?? '#ffffff',
    fg = show.fg ?? '#000000'
  if (cur.invert) [bg, fg] = [fg, bg]
  const crew = Math.max(1, Math.floor(fx.crew))
  const echo = Math.max(0, Math.floor(fx.echo))
  const scale = Math.min(w / Math.max(2060, crew > 1 ? (crew - 1) * fx.crewGap + 900 : 0), h / 1120)
  const view: View = { cx: w / 2, cy: h / 2, scale, half: [w / 2 / scale, h / 2 / scale] }
  const layers: (Layer & { order: number })[] = []
  for (let e = echo; e >= 0; e--)
    for (let c = 0; c < crew; c++) {
      const slot = c - (crew - 1) / 2,
        away = Math.abs(slot)
      layers.push({
        order: e * 100 + away,
        color: e ? blendHex(fg, bg, 0.28 + (0.62 * e) / (echo + 1)) : fg,
        ops: draw(show, Math.max(0, beat - e * fx.echoDelay - away * fx.crewDelay), { ...view, dx: slot * fx.crewGap }),
      })
    }
  layers.sort((a, b) => b.order - a.order)
  return { w, h, bg, fg, layers: layers.map(({ color, ops }) => ({ color, ops })) }
}
