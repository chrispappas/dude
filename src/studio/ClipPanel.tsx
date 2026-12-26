import { CAMERA, LIMITS, type Camera, type Clip } from '../rig/index.ts'
import { Slider } from './Slider.tsx'
import { clipEdits, NEW_CLIP, type Action } from './state.ts'

const CAMERA_SLIDERS: { key: keyof Camera; label: string; step: number; range?: [number, number] }[] = [
  { key: 'yaw', label: 'Camera turn', step: 1 },
  { key: 'pitch', label: 'Camera height', step: 1 },
  { key: 'zoom', label: 'Zoom', step: 0.05 },
  { key: 'y', label: 'Pan up or down', step: 10, range: [-600, 600] },
]
interface Props {
  clip: Clip
  index: number
  count: number
  edit: (change: Extract<Action, { type: 'edit' }>['change'], group?: string) => void
}

export function ClipPanel({ clip, index, count, edit }: Props) {
  const set = (change: Partial<Clip>, group?: string) => edit(clipEdits.update(change), group)
  return (
    <section>
      <h2>Clip</h2>
      <div className="row">
        <button onClick={() => edit(clipEdits.insert(NEW_CLIP))}>Add</button>
        <button onClick={() => edit(clipEdits.insert())}>Duplicate</button>
        <button disabled={index === 0} onClick={() => edit(clipEdits.shift(-1))}>
          Move earlier
        </button>
        <button disabled={index === count - 1} onClick={() => edit(clipEdits.shift(1))}>
          Move later
        </button>
        <button disabled={count < 2} onClick={() => edit(clipEdits.remove())}>
          Delete
        </button>
      </div>
      <div className="sliders">
        <Slider
          label="Beats"
          value={clip.beats}
          range={LIMITS.beats}
          step={1}
          onChange={(beats) => set({ beats }, 'beats')}
        />
        <Slider
          label="Speed"
          value={clip.speed ?? 1}
          range={LIMITS.speed}
          step={0.25}
          onChange={(speed) => set({ speed }, 'speed')}
        />
        {CAMERA_SLIDERS.map(({ key, label, step, range }) => (
          <Slider
            key={key}
            label={label}
            step={step}
            range={range ?? LIMITS.cam[key]}
            value={clip.cam?.[key] ?? CAMERA[key]}
            onChange={(v) => set({ cam: { ...clip.cam, [key]: v } }, key)}
          />
        ))}
      </div>
      <div className="row">
        <button aria-pressed={!!clip.mirror} onClick={() => set({ mirror: !clip.mirror })}>
          Mirror
        </button>
        <button aria-pressed={!!clip.invert} onClick={() => set({ invert: !clip.invert })}>
          Swap colours
        </button>
        <button aria-pressed={clip.body === false} onClick={() => set({ body: clip.body === false })}>
          Hide body
        </button>
        <button onClick={() => set({ cam: {} })}>Reset camera</button>
      </div>
    </section>
  )
}
