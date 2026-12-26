import { useRef, useState } from 'react'
import { LIMITS, PRESETS } from '../rig/index.ts'

interface Props {
  bpm: number
  canUndo: boolean
  canRedo: boolean
  onBpm: (bpm: number) => void
  onPreset: (id: string) => void
  onNew: () => void
  onUndo: () => void
  onRedo: () => void
}
const [MIN, MAX] = LIMITS.bpm
const clampBpm = (v: number) => Math.min(MAX, Math.max(MIN, Math.round(v)))

export function Header({ bpm, canUndo, canRedo, onBpm, onPreset, onNew, onUndo, onRedo }: Props) {
  const [typed, setTyped] = useState<string | null>(null)
  const taps = useRef<number[]>([])
  const commit = () => {
    if (typed && Number(typed)) onBpm(clampBpm(Number(typed)))
    setTyped(null)
  }
  const tap = () => {
    const now = performance.now()
    const recent = taps.current.filter((_t, _i, all) => now - all[all.length - 1] < 2000).slice(-7)
    taps.current = [...recent, now]
    if (recent.length > 1) onBpm(clampBpm((60_000 * recent.length) / (now - recent[0])))
  }
  return (
    <header>
      <h1>Dude</h1>
      <button onClick={onNew}>New sequence</button>
      <select aria-label="Load a ready-made show" value="" onChange={(e) => onPreset(e.target.value)}>
        <option value="" disabled>
          Load a show…
        </option>
        {Object.entries(PRESETS).map(([id, { name }]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <label className="field">
        BPM
        <input
          type="number"
          min={MIN}
          max={MAX}
          value={typed ?? bpm}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
      </label>
      <button onClick={tap}>Tap tempo</button>
      <button disabled={!canUndo} onClick={onUndo}>
        Undo
      </button>
      <button disabled={!canRedo} onClick={onRedo}>
        Redo
      </button>
    </header>
  )
}
