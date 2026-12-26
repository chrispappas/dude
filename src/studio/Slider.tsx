import { useId } from 'react'

interface Props {
  label: string
  value: number
  range: readonly [min: number, max: number]
  step: number
  onChange: (value: number) => void
}
export function Slider({ label, value, range: [min, max], step, onChange }: Props) {
  const id = useId()
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{+value.toFixed(3)}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
    </div>
  )
}
