import type { Clip, Show } from '../rig/index.ts'

interface Moment {
  show: Show
  selected: number
}
export interface StudioState extends Moment {
  past: Moment[]
  future: Moment[]
  /** Edits sharing a group, such as one slider drag, undo as a single step. */
  group: string | null
}
export type Action =
  | { type: 'edit'; change: (now: Moment) => Partial<Moment>; group?: string }
  | { type: 'select'; index: number }
  | { type: 'endGroup' | 'undo' | 'redo' }

const HISTORY = 100
export const initialState = (show: Show): StudioState => ({ show, selected: 0, past: [], future: [], group: null })

export function reducer(state: StudioState, action: Action): StudioState {
  const { show, selected, past, future } = state
  const now: Moment = { show, selected }
  switch (action.type) {
    case 'edit': {
      const next = { ...now, ...action.change(now) }
      const joined = action.group !== undefined && action.group === state.group
      return {
        show: next.show,
        selected: Math.min(next.selected, next.show.clips.length - 1),
        past: joined ? past : [...past, now].slice(-HISTORY),
        future: [],
        group: action.group ?? null,
      }
    }
    case 'select':
      return { ...state, selected: Math.min(action.index, show.clips.length - 1), group: null }
    case 'endGroup':
      return state.group === null ? state : { ...state, group: null }
    case 'undo':
      return past.length
        ? { ...past[past.length - 1], past: past.slice(0, -1), future: [now, ...future], group: null }
        : state
    case 'redo':
      return future.length ? { ...future[0], past: [...past, now], future: future.slice(1), group: null } : state
  }
}

export const NEW_CLIP: Clip = { move: 'groove', bubbles: 'logo', beats: 4 }
/** What a new sequence starts with. */
export const FIRST_CLIP: Clip = { move: 'logo', bubbles: 'logo', beats: 4 }

/** Changes to the clip list, each returning the new show and selection. */
export const clipEdits = {
  update:
    (change: Partial<Clip>) =>
    ({ show, selected }: Moment) => ({
      show: { ...show, clips: show.clips.map((c, i) => (i === selected ? { ...c, ...change } : c)) },
    }),
  insert:
    (clip?: Clip) =>
    ({ show, selected }: Moment) => ({
      show: { ...show, clips: show.clips.toSpliced(selected + 1, 0, clip ?? { ...show.clips[selected] }) },
      selected: selected + 1,
    }),
  append:
    (clip: Clip) =>
    ({ show }: Moment) => ({ show: { ...show, clips: [...show.clips, clip] }, selected: show.clips.length }),
  remove:
    () =>
    ({ show, selected }: Moment) =>
      show.clips.length > 1 ? { show: { ...show, clips: show.clips.toSpliced(selected, 1) } } : {},
  shift:
    (by: 1 | -1) =>
    ({ show, selected }: Moment) => {
      const to = selected + by
      if (to < 0 || to >= show.clips.length) return {}
      return {
        show: { ...show, clips: show.clips.with(selected, show.clips[to]).with(to, show.clips[selected]) },
        selected: to,
      }
    },
}
