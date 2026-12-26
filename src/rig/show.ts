import { BUBBLE_MODES, type Bubble } from './bubbles.ts'
import { add, clamp, cross, mix, mix3, mod, orth, scale, smooth, unit, type Vec3 } from './math.ts'
import { MOVES } from './moves.ts'
import { blend, mirror } from './pose.ts'
import { settle, solve, type Pose, type Skeleton } from './skeleton.ts'

export interface Camera {
  yaw: number
  pitch: number
  zoom: number
  x: number
  y: number
}
export const CAMERA: Camera = { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 }

export interface Style {
  limb: number
  head: number
  bubble: number
  /** Distance of bubbles from the head. */
  spread: number
  /** How far the bubbles tilt and turn with the body, 0 to 1. */
  follow: number
  /** Width of the line cut around anything passing in front. */
  gap: number
  persp: number
  /** Beats spent blending from one clip into the next. */
  transition: number
  /** Pull the camera back, by the same amount for every clip, if any would leave the picture. */
  keepInFrame: boolean
}
export const STYLE: Style = {
  limb: 1,
  head: 1,
  bubble: 1,
  spread: 1,
  follow: 0.45,
  gap: 13,
  persp: 1,
  transition: 1,
  keepInFrame: true,
}

export interface Effects {
  crew: number
  crewGap: number
  crewDelay: number
  echo: number
  echoDelay: number
}
export const EFFECTS: Effects = { crew: 1, crewGap: 620, crewDelay: 0.5, echo: 0, echoDelay: 0.25 }

export interface Clip {
  /** Key into MOVES. */
  move: string
  /** Key into BUBBLE_MODES. */
  bubbles: string
  beats: number
  speed?: number
  mirror?: boolean
  /** Swap figure and background colours. */
  invert?: boolean
  /** false folds the body away into the head. */
  body?: boolean
  cam?: Partial<Camera>
}
export interface Show {
  bpm: number
  fg?: string
  bg?: string
  /** Start clean: the first clip does not blend from the last. */
  once?: boolean
  style?: Partial<Style>
  fx?: Partial<Effects>
  clips: Clip[]
}

export const showLength = (show: Show) => show.clips.reduce((sum, c) => sum + c.beats, 0)
export const showSeconds = (show: Show) => (showLength(show) * 60) / show.bpm
export const clipStart = (show: Show, index: number) => show.clips.slice(0, index).reduce((sum, c) => sum + c.beats, 0)

/** Which clip is playing at a beat, and how far into it. Shows loop. */
export function locate(show: Show, beat: number) {
  let time = mod(beat, showLength(show))
  let index = 0
  while (index < show.clips.length - 1 && time >= show.clips[index].beats) time -= show.clips[index++].beats
  return { index, time }
}

/** The playing clip, the one it takes over from, and the change-over weight (1 once finished). */
export function mixAt(show: Show, beat: number) {
  const { index, time } = locate(show, beat)
  const n = show.clips.length
  const cur = show.clips[index]
  const prev = show.clips[(index + n - 1) % n]
  const span = Math.min(show.style?.transition ?? STYLE.transition, cur.beats)
  const cut = n === 1 || span <= 0 || (show.once && index === 0)
  return { cur, prev, time, prevTime: prev.beats + time, w: cut ? 1 : smooth(time / span) }
}

function poseOf(c: Clip, beat: number): Pose {
  const p = (MOVES[c.move] ?? MOVES.logo).pose(beat * (c.speed ?? 1))
  return c.mirror ? mirror(p) : p
}

export function skeletonAt(show: Show, beat: number): Skeleton {
  const m = mixAt(show, beat)
  let p = settle(poseOf(m.cur, m.time))
  if (m.w < 1)
    p = settle(blend(settle(poseOf(m.prev, m.prevTime)), p, m.w, [poseOf(m.prev, m.prev.beats), poseOf(m.cur, 0)]))
  return solve(p)
}

/** World positions of the eight bubbles, A side then B side, nearest the head first. */
export function bubblesAt(show: Show, beat: number, body: Skeleton, style: Style): Bubble[] {
  const m = mixAt(show, beat)
  const follow = clamp(style.follow)
  // Partial follow lets go as the body turns over or away, so the bubble bar never whips round.
  const held = (v: number) => follow * mix(smooth((v + 0.2) / 1.1), 1, smooth((follow - 0.5) * 2))
  const tilt = held(body.spineDir[1])
  const yaw = held(body.shoulderDir[0])
  const up = unit(add([0, 1 - tilt, 0], body.spineDir, tilt))
  const across = orth(unit(add([1 - yaw, 0, 0], body.shoulderDir, yaw)), up)
  const front = cross(across, up)
  const past = (delay: number) => skeletonAt(show, Math.max(0, beat - delay))
  const place = (c: Clip, i: number, side: 1 | -1, b: number): Bubble => {
    const mode = BUBBLE_MODES[c.bubbles] ?? BUBBLE_MODES.logo
    const pace = mode.once ? Math.max(1, mode.beats / c.beats) : 1
    const { p, r } = mode.place(i, side, b * pace, body, past)
    const v = scale(p, style.spread)
    const at: Vec3 = mode.world ? p : add(add(add(body.head, across, v[0]), up, v[1]), front, v[2])
    return { p: at, r: r * style.bubble }
  }
  return ([-1, 1] as const).flatMap((side) =>
    [0, 1, 2, 3].map((i) => {
      const q = place(m.cur, i, side, m.time)
      if (m.w >= 1) return q
      const o = place(m.prev, i, side, m.prevTime)
      return { p: mix3(o.p, q.p, m.w), r: mix(o.r, q.r, m.w) }
    }),
  )
}
