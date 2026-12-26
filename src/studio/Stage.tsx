import { useEffect, useRef, type PointerEvent } from 'react'
import { CAMERA, frame, paint, type Camera } from '../rig/index.ts'
import type { Player } from './player.ts'

interface Props {
  player: Player
  onGrab: (clip: number) => void
  onTurn: (cam: Partial<Camera>) => void
}
const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

export function Stage({ player, onGrab, onTurn }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number; cam: Camera; moved: boolean } | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    return player.subscribe(() => {
      const ratio = Math.min(2, devicePixelRatio || 1)
      const w = Math.round(canvas.clientWidth * ratio)
      const h = Math.round(canvas.clientHeight * ratio)
      if (!w || !h) return
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const { recording, show } = player
      if (!recording) return paint(ctx, frame(show, player.beat, { w, h }))
      ctx.fillStyle = show.bg ?? '#ffffff'
      ctx.fillRect(0, 0, w, h)
      const k = Math.min(w / recording.width, h / recording.height)
      ctx.drawImage(
        recording,
        (w - recording.width * k) / 2,
        (h - recording.height * k) / 2,
        recording.width * k,
        recording.height * k,
      )
    })
  }, [player])

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (player.recording) return
    const clip = player.clipIndex
    onGrab(clip)
    drag.current = { x: e.clientX, y: e.clientY, cam: { ...CAMERA, ...player.show.clips[clip].cam }, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    onTurn({
      yaw: Math.round(wrap(d.cam.yaw + dx * 0.4)),
      pitch: Math.round(Math.max(-80, Math.min(80, d.cam.pitch + dy * 0.3))),
    })
  }
  const up = () => (drag.current = null)
  return (
    <canvas
      ref={ref}
      className="stage"
      role="img"
      aria-label="Animation preview. Drag to turn the camera."
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  )
}
