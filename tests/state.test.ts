import { expect, test } from 'vitest'
import type { Show } from '../src/rig/index.ts'
import { clipEdits, initialState, NEW_CLIP, reducer, type Action, type StudioState } from '../src/studio/state.ts'

const show: Show = { bpm: 100, clips: ['logo', 'groove', 'wave'].map((move) => ({ move, bubbles: 'logo', beats: 4 })) }
const run = (...actions: Action[]) => actions.reduce<StudioState>(reducer, initialState(show))
const moves = (s: StudioState) => s.show.clips.map((c) => c.move)
const beats = (n: number): Action => ({ type: 'edit', change: clipEdits.update({ beats: n }), group: 'beats' })

test('one slider drag undoes as one step', () => {
  const s = run(beats(5), beats(6), beats(7))
  expect(s.show.clips[0].beats).toBe(7)
  expect(reducer(s, { type: 'undo' }).show).toEqual(show)
})
test('two drags undo separately', () => {
  const s = run(beats(5), { type: 'endGroup' }, beats(6), { type: 'undo' })
  expect(s.show.clips[0].beats).toBe(5)
})
test('redo returns what undo removed, until a new edit', () => {
  const undone = run(beats(9), { type: 'undo' })
  expect(reducer(undone, { type: 'redo' }).show.clips[0].beats).toBe(9)
  expect(reducer(undone, beats(3)).future).toEqual([])
})
test('clips can be moved, copied and removed', () => {
  const later = run({ type: 'edit', change: clipEdits.shift(1) })
  expect(moves(later)).toEqual(['groove', 'logo', 'wave'])
  expect(later.selected).toBe(1)
  expect(moves(run({ type: 'edit', change: clipEdits.insert() }))).toEqual(['logo', 'logo', 'groove', 'wave'])
  const added = run({ type: 'edit', change: clipEdits.append(NEW_CLIP) })
  expect(moves(added)).toEqual(['logo', 'groove', 'wave', NEW_CLIP.move])
  expect(added.selected).toBe(3)
  const last = run({ type: 'select', index: 2 }, { type: 'edit', change: clipEdits.remove() })
  expect(moves(last)).toEqual(['logo', 'groove'])
  expect(last.selected).toBe(1)
})
