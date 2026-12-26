import { memo, useEffect, useMemo, useState } from 'react'
import { BUBBLE_MODES, frame, MOVES, toSvg, type Clip } from '../rig/index.ts'

type Kind = 'move' | 'bubbles'

/** Beats that show each bubble effect at its clearest. */
const STILLS: Record<string, number> = { grow: 1.3, shrink: 1.3, burst: 1.2, orbit: 0.45 }
/** Effects that need a moving body to make sense. */
const NEEDS_DANCER = new Set(['juggle', 'trail'])

function thumbnail(kind: Kind, id: string, beat?: number) {
  const clip: Partial<Clip> =
    kind === 'move'
      ? { move: id, bubbles: 'none', cam: { zoom: 1.35 } }
      : {
          move: NEEDS_DANCER.has(id) ? 'groove' : 'logo',
          bubbles: id,
          cam: { pitch: id === 'logo' || id === 'pulse' ? 0 : 12 },
        }
  const still = kind === 'move' ? MOVES[id].at : (STILLS[id] ?? 0.6)
  // Stand-in colours, swapped for CSS variables so recolouring needs no redraw.
  const f = frame(
    { bpm: 120, bg: '#fefefe', fg: '#010101', clips: [{ move: 'logo', bubbles: 'logo', ...clip, beats: 64 }] },
    beat ?? still,
    { w: 120, h: 90 },
  )
  const svg = toSvg(f).replaceAll('#fefefe', 'var(--show-bg)').replaceAll('#010101', 'var(--show-fg)')
  return kind === 'move' ? svg.replace('viewBox="0 0 120 90"', 'viewBox="15 7 90 67.5"') : svg
}

interface TileProps {
  kind: Kind
  id: string
  name: string
  chosen: boolean
  bpm: number
  onChoose: (id: string) => void
}
const Tile = memo(function Tile({ kind, id, name, chosen, bpm, onChoose }: TileProps) {
  const [hover, setHover] = useState(false)
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    if (!hover || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let request = requestAnimationFrame(function tick(now) {
      setBeat((Math.max(0, now - start) / 60_000) * bpm)
      request = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(request)
  }, [hover, bpm])
  const still = useMemo(() => thumbnail(kind, id), [kind, id])
  const art = hover && beat ? thumbnail(kind, id, beat) : still
  const stop = () => {
    setHover(false)
    setBeat(0)
  }
  return (
    <button
      className="tile"
      aria-pressed={chosen}
      onClick={() => onChoose(id)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={stop}
    >
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
      <span>{name}</span>
    </button>
  )
})

interface Props {
  kind: Kind
  chosen: string
  bpm: number
  onChoose: (id: string) => void
}
export function TileGrid({ kind, chosen, bpm, onChoose }: Props) {
  return (
    <div className="tiles">
      {Object.entries(kind === 'move' ? MOVES : BUBBLE_MODES).map(([id, { name }]) => (
        <Tile key={id} kind={kind} id={id} name={name} chosen={id === chosen} bpm={bpm} onChoose={onChoose} />
      ))}
    </div>
  )
}
