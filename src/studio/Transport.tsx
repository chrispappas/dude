import { useEffect, useRef } from 'react'
import { showLength, type Show } from '../rig/index.ts'
import { usePlayer, type Player } from './player.ts'

export function Transport({ player, show }: { player: Player; show: Show }) {
  const playing = usePlayer(player, (p) => p.playing)
  const loopClip = usePlayer(player, (p) => p.loopClip)
  const sound = usePlayer(player, (p) => p.sound)
  const beat = usePlayer(player, (p) => Math.floor(p.beat) + 1)
  const scrub = useRef<HTMLInputElement>(null)
  useEffect(
    () =>
      player.subscribe(() => {
        if (scrub.current) scrub.current.value = String(player.beat)
      }),
    [player],
  )
  const total = showLength(show)
  return (
    <div className="transport">
      <button className="primary" onClick={() => player.toggle('playing')}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <button aria-pressed={loopClip} onClick={() => player.toggle('loopClip')}>
        Loop clip
      </button>
      <button aria-pressed={sound} onClick={() => player.toggle('sound')}>
        Beat
      </button>
      <input
        ref={scrub}
        type="range"
        min={0}
        max={total}
        step={0.001}
        defaultValue={0}
        aria-label="Position in the show"
        onInput={(e) => {
          if (player.playing) player.toggle('playing')
          player.seek(+e.currentTarget.value)
        }}
      />
      <span className="time">
        Beat {beat} of {total}
      </span>
    </div>
  )
}
