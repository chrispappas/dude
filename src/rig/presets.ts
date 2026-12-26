import type { Clip, Show } from './show.ts'

const clip = (move: string, bubbles: string, beats: number, more: Partial<Clip> = {}): Clip => ({
  move,
  bubbles,
  beats,
  ...more,
})
export const PRESETS: Record<string, Show & { name: string }> = {
  reveal: {
    name: 'Logo reveal',
    bpm: 118,
    once: true,
    clips: [
      clip('logo', 'none', 1, { body: false, cam: { zoom: 1.5, y: -190 } }),
      clip('bounce', 'none', 2, { cam: { zoom: 1.25 } }),
      clip('bounce', 'grow', 4),
      clip('spin', 'orbit', 4, { cam: { pitch: 14, zoom: 0.92 } }),
      clip('pop', 'whip', 4),
      clip('logo', 'logo', 5),
    ],
  },
  floor: {
    name: 'Breakdance set',
    bpm: 112,
    clips: [
      clip('groove', 'pulse', 4),
      clip('pop', 'snake', 8),
      clip('flip', 'shrink', 4),
      clip('windmill', 'none', 4, { cam: { pitch: 20, zoom: 1.3, y: 130 } }),
      clip('flare', 'none', 4, { cam: { pitch: 16, zoom: 1.3, y: 130 } }),
      clip('headspin', 'orbit', 4, { cam: { pitch: 8 } }),
      clip('freezes', 'none', 8, { cam: { zoom: 1.3, y: 90 } }),
      clip('bounce', 'grow', 4),
      clip('logo', 'logo', 4),
    ],
  },
  orbit: {
    name: 'Orbit loop',
    bpm: 120,
    clips: [
      clip('wave', 'orbit', 4, { cam: { pitch: 16 } }),
      clip('disco', 'spiral', 4, { cam: { pitch: 16 } }),
      clip('groove', 'saturn', 8, { cam: { pitch: 8 } }),
    ],
  },
  crew: {
    name: 'The crew',
    bpm: 124,
    fx: { crew: 3, crewGap: 640, crewDelay: 0.5 },
    clips: [clip('groove', 'none', 8), clip('star', 'none', 4), clip('wheel', 'none', 4), clip('pop', 'none', 8)],
  },
}
