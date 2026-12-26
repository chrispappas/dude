import { describe, expect, test } from 'vitest'
import {
  BONES,
  BUBBLE_MODES,
  BUBBLES,
  build,
  frame,
  hull,
  MOVES,
  parseShow,
  pathData,
  PRESETS,
  showLength,
  skeletonAt,
  toAnimatedSvg,
  toSvg,
  type Clip,
  type Show,
  type Skeleton,
} from '../src/rig/index.ts'
import { rasterize } from '../scripts/raster.ts'

const show = (...clips: Partial<Clip>[]): Show => ({
  bpm: 120,
  clips: clips.map((c) => ({ move: 'logo', bubbles: 'none', beats: 4, ...c })),
})
const points = (s: Skeleton) => [
  s.head,
  s.chest,
  s.hip,
  ...[s.A, s.B].flatMap((l) => [l.elbow, l.hand, l.knee, l.foot]),
]
const size = { w: 480, h: 270 }

/** Furthest any joint travels between samples 1/100 of a beat apart. */
function biggestStep(s: Show, from: number, to: number) {
  let worst = 0
  let last = points(skeletonAt(s, from))
  for (let b = from + 0.01; b < to; b += 0.01) {
    const now = points(skeletonAt(s, b))
    now.forEach((p, i) => (worst = Math.max(worst, Math.hypot(...p.map((v, k) => v - last[i][k])))))
    last = now
  }
  return worst
}

describe('logo pose', () => {
  const logo = skeletonAt(show({}), 0)
  test('stands at the height measured from the logo', () => {
    // 719 on the artwork; resting the feet exactly on the floor may shift it a touch.
    expect(Math.abs(logo.head[1] + BONES.rHead - 719)).toBeLessThan(2)
    expect(logo.A.foot[1]).toBeCloseTo(BONES.rLeg, 0)
  })
  test('holds one forearm level and drops the other', () => {
    expect(logo.A.hand[1]).toBeCloseTo(logo.A.elbow[1], 0)
    expect(logo.B.hand[1]).toBeLessThan(logo.B.elbow[1] - 40)
  })
  test('bubble bar is symmetrical and touches the picture on neither side', () => {
    const f = frame(show({ bubbles: 'logo' }), 0, size)
    const xs = f.layers[0].ops.flatMap((o) => o.shapes.flat()).flatMap((c) => [c.x - c.r, c.x + c.r])
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(size.w, 0)
    expect(Math.min(...xs)).toBeGreaterThan(0)
  })
})

describe('motion', () => {
  test.each(Object.keys(MOVES))('%s loops without a jump', (move) => {
    const { beats } = MOVES[move]
    expect(biggestStep(show({ move, beats: beats * 2 }), 0, beats * 2 + 0.1)).toBeLessThan(60)
  })
  test('every move hands over to every other without a jump', () => {
    const jumps: string[] = []
    for (const a of Object.keys(MOVES))
      for (const b of Object.keys(MOVES))
        if (biggestStep(show({ move: a }, { move: b }), 3.98, 5.05) > 90) jumps.push(`${a} to ${b}`)
    expect(jumps).toEqual([])
  }, 60_000)
  test('nobody sinks through the floor', () => {
    for (const move of Object.keys(MOVES))
      for (let b = 0; b < MOVES[move].beats; b += 0.1) {
        const s = skeletonAt(show({ move, beats: 32 }), b)
        expect(Math.min(...[s.A, s.B].map((l) => l.foot[1] - BONES.rLeg))).toBeGreaterThan(-0.01)
      }
  })
  test('bones keep their length mid-blend', () => {
    const s = skeletonAt(show({ move: 'headspin' }, { move: 'groove' }), 4.4)
    expect(Math.hypot(...s.A.knee.map((v, i) => v - s.A.hip[i]))).toBeCloseTo(BONES.thigh, 5)
  })
})

describe('size stays the same from clip to clip', () => {
  const circles = (s: Show, beat: number) =>
    frame(s, beat, size)
      .layers[0].ops.filter((o) => o.op === 'fill')
      .flatMap((o) => o.shapes)
      .filter((q) => q.length === 1)
      .map((q) => q[0])
  const barWidth = (s: Show, beat: number) =>
    Math.max(...circles(s, beat).map((c) => c.x + c.r)) - Math.min(...circles(s, beat).map((c) => c.x - c.r))

  test.each([1, 2, 4, 8])('Grow out over %i beats ends as the logo bar', (beats) => {
    const s = show({ bubbles: 'grow', beats }, { bubbles: 'logo' })
    expect(barWidth(s, beats - 0.001) / barWidth(s, beats + 3)).toBeCloseTo(1, 2)
  })
  test('Suck in starts as the logo bar', () => {
    const s = show({ bubbles: 'logo' }, { bubbles: 'shrink', beats: 1 })
    expect(barWidth(s, 4) / barWidth(s, 3)).toBeCloseTo(1, 2)
  })
  test('the head is one size beside effects that need more room', () => {
    const s = show(
      { move: 'standing', bubbles: 'logo' },
      { move: 'standing', bubbles: 'wings' },
      { move: 'standing', bubbles: 'none' },
    )
    const head = (beat: number) => circles({ ...s, style: { bubble: 0.0001, spread: 1 } }, beat)[0].r
    expect(head(6)).toBeCloseTo(head(3), 5)
    expect(head(10)).toBeCloseTo(head(3), 5)
  })
  test.each(['pulse', 'spiral', 'snake', 'wings', 'orbit', 'whip'])('%s uses full-size bubbles', (bubbles) => {
    for (let i = 0; i < 4; i++) {
      const body = skeletonAt(show({}), 0)
      const { r } = BUBBLE_MODES[bubbles].place(i, 1, 0.99, body, () => body)
      expect(Math.abs(r / BUBBLES[i][1] - 1)).toBeLessThan(0.16)
    }
  })
})

describe('drawing', () => {
  test('a frame depends only on the show and the beat', () => {
    const first = frame(PRESETS.floor, 7.3, size)
    frame(PRESETS.crew, 2, size)
    expect(frame(PRESETS.floor, 7.3, size)).toEqual(first)
  })
  test.each(Object.keys(BUBBLE_MODES))('%s bubbles stay in the picture', (bubbles) => {
    const s = show({ bubbles, move: 'groove' })
    for (let b = 0; b < 4; b += 0.25)
      for (const c of frame(s, b, size)
        .layers.flatMap((l) => l.ops)
        .filter((o) => o.op === 'fill')
        .flatMap((o) => o.shapes.flat())) {
        expect(c.x - c.r).toBeGreaterThan(-3)
        expect(c.x + c.r).toBeLessThan(size.w + 3)
        expect(c.y - c.r).toBeGreaterThan(-3)
        expect(c.y + c.r).toBeLessThan(size.h + 3)
      }
  })
  test('hull drops circles hidden inside others', () => {
    expect(
      hull([
        { x: 0, y: 0, r: 10 },
        { x: 1, y: 0, r: 2 },
      ]),
    ).toHaveLength(1)
    expect(
      hull([
        { x: 0, y: 0, r: 5 },
        { x: 20, y: 0, r: 5 },
      ]),
    ).toHaveLength(2)
    expect(pathData([])).toBe('')
  })
  test('SVG output is well formed', () => {
    for (const svg of [
      toSvg(frame(PRESETS.orbit, 1, size)),
      toSvg(frame(PRESETS.orbit, 1, size), { transparent: true }),
      toAnimatedSvg(PRESETS.orbit, { ...size, fps: 2 }),
    ]) {
      expect(svg).toMatch(/^<svg .*<\/svg>$/)
      expect(svg).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
  test('the rasteriser paints figure and background', () => {
    const pixels = rasterize(frame({ ...show({}), fg: '#ff0000', bg: '#0000ff' }, 0, size))
    const at = (x: number, y: number) => [...pixels.subarray((y * size.w + x) * 4, (y * size.w + x) * 4 + 4)]
    expect(at(2, 2)).toEqual([0, 0, 255, 255])
    expect(at(size.w / 2, size.h / 2)).toEqual([255, 0, 0, 255])
  })
})

describe('parseShow', () => {
  test('keeps the presets intact', () => {
    for (const p of Object.values(PRESETS)) expect(showLength(parseShow(p))).toBe(showLength(p))
  })
  test('replaces anything unknown or out of range', () => {
    const s = parseShow({
      bpm: 9999,
      bg: 'url(x)',
      clips: [{ move: '__proto__', bubbles: 'nope', beats: 'x', cam: { zoom: 50, evil: 1 } }],
    })
    expect(s).toMatchObject({
      bpm: 220,
      bg: '#ffffff',
      clips: [{ move: 'logo', bubbles: 'logo', beats: 4, cam: { zoom: 4 } }],
    })
    expect(s.clips[0].cam).not.toHaveProperty('evil')
  })
  test('refuses files that are not shows', () => {
    for (const bad of [null, [], {}, { clips: [] }]) expect(() => parseShow(bad)).toThrow()
  })
})

test('build reaches for a hand target', () => {
  const target: [number, number, number] = [200, 500, 60]
  const p = build({ handB: target })
  MOVES.testReach = { name: 'Reach', beats: 1, at: 0, pose: () => p }
  const { hand } = skeletonAt(show({ move: 'testReach' }), 0).B
  delete MOVES.testReach
  hand.forEach((v, i) => expect(Math.abs(v - target[i])).toBeLessThan(2))
})
