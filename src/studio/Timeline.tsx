import { useEffect, useRef } from 'react'
import { BUBBLE_MODES, MOVES, showLength, type Show } from '../rig/index.ts'
import { usePlayer, type Player } from './player.ts'

interface Props {
  player: Player
  show: Show
  selected: number
  onSelect: (index: number) => void
  onAdd: () => void
}
export function Timeline({ player, show, selected, onSelect, onAdd }: Props) {
  const now = usePlayer(player, (p) => p.clipIndex)
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    row.current?.children[selected]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected])
  const total = showLength(show)
  return (
    <div className="timeline" ref={row} role="group" aria-label="Clips">
      {show.clips.map((c, i) => (
        <button
          key={i}
          aria-pressed={i === selected}
          className={i === now ? 'now' : undefined}
          style={{ flex: `${c.beats} 0 ${Math.max(64, Math.min(c.beats * 20, (c.beats / total) * 400))}px` }}
          onClick={() => onSelect(i)}
        >
          {MOVES[c.move].name}
          <span>
            {BUBBLE_MODES[c.bubbles].name}, {c.beats}
          </span>
        </button>
      ))}
      <button className="add" onClick={onAdd}>
        + Add clip
      </button>
    </div>
  )
}
