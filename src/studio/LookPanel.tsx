import { EFFECTS, LIMITS, STYLE, type Show } from '../rig/index.ts'
import { Slider } from './Slider.tsx'

const PAIRS = [
  ['#ff4a2e', '#141212'],
  ['#ffffff', '#000000'],
  ['#ffd21f', '#141212'],
  ['#1238ff', '#ffffff'],
  ['#ff8ac2', '#5a0a2c'],
  ['#141212', '#ff4a2e'],
  ['#00b8a9', '#fff6d6'],
  ['#efe6d8', '#7a1fff'],
]
const STYLES = [
  ['limb', 'Limb thickness', 0.05],
  ['head', 'Head size', 0.05],
  ['bubble', 'Bubble size', 0.05],
  ['spread', 'Bubble spread', 0.05],
  ['follow', 'Bubbles tilt with body', 0.05],
  ['gap', 'Cut-out line', 1],
  ['persp', 'Perspective', 0.05],
  ['transition', 'Blend beats', 0.25],
] as const
const FX = [
  ['crew', 'Dancers', 1],
  ['crewGap', 'Dancer spacing', 20],
  ['crewDelay', 'Dancer delay', 0.125],
  ['echo', 'Echoes', 1],
  ['echoDelay', 'Echo delay', 0.05],
] as const

export function LookPanel({
  show,
  onChange,
}: {
  show: Show
  onChange: (change: Partial<Show>, group?: string) => void
}) {
  return (
    <>
      <section>
        <h2>Colour</h2>
        <div className="row">
          {PAIRS.map(([bg, fg]) => (
            <button
              key={bg + fg}
              className="swatch"
              aria-label={`Figure ${fg} on ${bg}`}
              onClick={() => onChange({ bg, fg })}
              style={{ background: `linear-gradient(90deg, ${bg} 50%, ${fg} 50%)` }}
            />
          ))}
        </div>
        <div className="row">
          <label className="field">
            <input type="color" value={show.fg} onChange={(e) => onChange({ fg: e.target.value }, 'fg')} /> Figure
          </label>
          <label className="field">
            <input type="color" value={show.bg} onChange={(e) => onChange({ bg: e.target.value }, 'bg')} /> Background
          </label>
        </div>
      </section>
      <section>
        <h2>Shape and effects</h2>
        <div className="sliders">
          {STYLES.map(([key, label, step]) => (
            <Slider
              key={key}
              label={label}
              step={step}
              range={LIMITS.style[key]}
              value={show.style?.[key] ?? STYLE[key]}
              onChange={(v) => onChange({ style: { ...show.style, [key]: v } }, key)}
            />
          ))}
          {FX.map(([key, label, step]) => (
            <Slider
              key={key}
              label={label}
              step={step}
              range={LIMITS.fx[key]}
              value={show.fx?.[key] ?? EFFECTS[key]}
              onChange={(v) => onChange({ fx: { ...show.fx, [key]: v } }, key)}
            />
          ))}
        </div>
      </section>
    </>
  )
}
