import { BUBBLE_MODES } from './bubbles.ts'
import { MOVES } from './moves.ts'
import type { Clip, Show } from './show.ts'

type Range = readonly [min: number, max: number]
/** Limits shared by the studio's sliders and by files loaded into it. */
export const LIMITS = {
  bpm: [40, 220],
  beats: [1, 32],
  speed: [0.25, 4],
  cam: { yaw: [-180, 180], pitch: [-80, 80], zoom: [0.3, 4], x: [-1500, 1500], y: [-1500, 1500] },
  style: {
    limb: [0.4, 1.8],
    head: [0.5, 2],
    bubble: [0.3, 1.6],
    spread: [0.4, 1.6],
    follow: [0, 1],
    gap: [0, 30],
    persp: [0, 1.6],
    transition: [0, 3],
  },
  fx: { crew: [1, 7], crewGap: [200, 1200], crewDelay: [0, 2], echo: [0, 6], echoDelay: [0.05, 1] },
} as const

type Loose = Record<string, unknown>
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v)
const within = (v: unknown, [min, max]: Range, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
function pick<K extends string>(v: unknown, limits: Record<K, Range>): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = {}
  if (isObject(v))
    for (const k of Object.keys(limits) as K[])
      if (typeof v[k] === 'number' && Number.isFinite(v[k])) out[k] = within(v[k], limits[k], 0)
  return out
}
const color = (v: unknown, fallback: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback)
const known = (v: unknown, map: object, fallback: string) =>
  typeof v === 'string' && Object.hasOwn(map, v) ? v : fallback

/** Turns untrusted JSON into a safe show, dropping anything the rig does not know. */
export function parseShow(input: unknown): Show {
  if (!isObject(input) || !Array.isArray(input.clips) || !input.clips.length) throw new Error('it has no clips')
  const style: Show['style'] = pick(input.style, LIMITS.style)
  if (isObject(input.style) && input.style.keepInFrame === false) style.keepInFrame = false
  return {
    bpm: within(input.bpm, LIMITS.bpm, 118),
    bg: color(input.bg, '#ffffff'),
    fg: color(input.fg, '#000000'),
    once: input.once === true,
    style,
    fx: pick(input.fx, LIMITS.fx),
    clips: input.clips.slice(0, 200).map((v): Clip => {
      const c = isObject(v) ? v : {}
      return {
        move: known(c.move, MOVES, 'logo'),
        bubbles: known(c.bubbles, BUBBLE_MODES, 'logo'),
        beats: within(c.beats, LIMITS.beats, 4),
        speed: within(c.speed, LIMITS.speed, 1),
        mirror: c.mirror === true,
        invert: c.invert === true,
        body: c.body !== false,
        cam: pick(c.cam, LIMITS.cam),
      }
    }),
  }
}
