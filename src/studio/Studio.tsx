import { useCallback, useEffect, useLayoutEffect, useReducer, useState, type CSSProperties } from 'react'
import { parseShow, PRESETS, type Show } from '../rig/index.ts'
import { ClipPanel } from './ClipPanel.tsx'
import { ExportPanel } from './ExportPanel.tsx'
import { Header } from './Header.tsx'
import { LookPanel } from './LookPanel.tsx'
import { Player } from './player.ts'
import { Stage } from './Stage.tsx'
import { clipEdits, FIRST_CLIP, initialState, NEW_CLIP, reducer, type Action } from './state.ts'
import { TileGrid } from './TileGrid.tsx'
import { Timeline } from './Timeline.tsx'
import { Transport } from './Transport.tsx'

const STORAGE_KEY = 'dude-show'
const COLOURS = { bg: '#ff4a2e', fg: '#141212' }

function savedShow(): Show {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return parseShow(JSON.parse(saved))
  } catch {
    // Storage is blocked or holds something unreadable, so start fresh.
  }
  return parseShow({ ...PRESETS.reveal, ...COLOURS })
}
const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && el.matches('textarea, select, input:not([type=range])')

export function Studio() {
  const [state, dispatch] = useReducer(reducer, null, () => initialState(savedShow()))
  const { show, selected } = state
  const [player] = useState(() => new Player(show))

  useLayoutEffect(() => {
    player.sync(show, selected)
  }, [player, show, selected])
  useEffect(() => player.run(), [player])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(show))
    } catch {
      // Private browsing: the show just is not remembered.
    }
  }, [show])

  useEffect(() => {
    const endGroup = () => dispatch({ type: 'endGroup' })
    const key = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      if (e.key === ' ' && !(e.target instanceof HTMLElement && e.target.matches('button, summary'))) {
        e.preventDefault()
        player.toggle('playing')
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' })
      }
    }
    addEventListener('pointerup', endGroup)
    addEventListener('keydown', key)
    return () => {
      removeEventListener('pointerup', endGroup)
      removeEventListener('keydown', key)
    }
  }, [player])

  const edit = useCallback(
    (change: Extract<Action, { type: 'edit' }>['change'], group?: string) => dispatch({ type: 'edit', change, group }),
    [],
  )
  /** Changes the selected clip and jumps to it, so the change is on screen. */
  const choose = useCallback(
    (change: Parameters<typeof clipEdits.update>[0]) => {
      edit(clipEdits.update(change))
      if (player.clipIndex !== player.selected) player.seekClip(player.selected)
    },
    [edit, player],
  )
  const chooseMove = useCallback((move: string) => choose({ move }), [choose])
  const chooseBubbles = useCallback((bubbles: string) => choose({ bubbles }), [choose])
  const load = (next: Show) => {
    edit(() => ({ show: next, selected: 0 }))
    player.seek(0)
  }

  const clip = show.clips[selected]
  const bpm = show.bpm
  return (
    <div className="studio" style={{ '--show-bg': show.bg, '--show-fg': show.fg } as CSSProperties}>
      <Header
        bpm={bpm}
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
        onBpm={(v) => edit((s) => ({ show: { ...s.show, bpm: v } }), 'bpm')}
        onPreset={(id) => load(parseShow({ ...PRESETS[id], bg: show.bg, fg: show.fg }))}
        onNew={() => load(parseShow({ bpm, bg: show.bg, fg: show.fg, clips: [FIRST_CLIP] }))}
        onUndo={() => dispatch({ type: 'undo' })}
        onRedo={() => dispatch({ type: 'redo' })}
      />
      <main>
        <div className="viewer">
          <Stage
            player={player}
            onGrab={(index) => dispatch({ type: 'select', index })}
            onTurn={(cam) =>
              edit((s) => clipEdits.update({ cam: { ...s.show.clips[s.selected].cam, ...cam } })(s), 'turn')
            }
          />
          <Transport player={player} show={show} />
          <Timeline
            player={player}
            show={show}
            selected={selected}
            onAdd={() => edit(clipEdits.append(NEW_CLIP))}
            onSelect={(index) => {
              dispatch({ type: 'select', index })
              player.seekClip(index)
            }}
          />
        </div>
        <div className="panels">
          <ClipPanel clip={clip} index={selected} count={show.clips.length} edit={edit} />
          <section>
            <h2>Move for clip {selected + 1}</h2>
            <TileGrid kind="move" chosen={clip.move} bpm={bpm} onChoose={chooseMove} />
          </section>
          <section>
            <h2>Bubbles for clip {selected + 1}</h2>
            <TileGrid kind="bubbles" chosen={clip.bubbles} bpm={bpm} onChoose={chooseBubbles} />
          </section>
          <LookPanel
            show={show}
            onChange={(change, group) => edit((s) => ({ show: { ...s.show, ...change } }), group)}
          />
          <ExportPanel show={show} player={player} onLoad={load} />
        </div>
      </main>
    </div>
  )
}
