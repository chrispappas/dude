import { useSyncExternalStore } from 'react'
import { clipStart, locate, showLength, type Show } from '../rig/index.ts'
import { Drums } from './drums.ts'

/** The clock. It lives outside React so playback never re-renders the page. */
export class Player {
  beat = 0
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  loopClip = false
  sound = false
  /** Shown on the stage instead of the live show while a video records. */
  recording: HTMLCanvasElement | null = null
  show: Show
  selected = 0

  private drums = new Drums()
  private listeners = new Set<() => void>()
  private request = 0
  private last = 0
  private halfBeat = -1

  constructor(show: Show) {
    this.show = show
  }

  /** Runs the clock until the returned function is called. */
  run() {
    const tick = (now: number) => {
      this.request = requestAnimationFrame(tick)
      this.advance(this.last ? Math.min(0.1, (now - this.last) / 1000) : 0)
      this.last = now
      this.notify()
    }
    this.request = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(this.request)
      this.last = 0
    }
  }

  private advance(seconds: number) {
    if (this.recording) return
    if (this.playing) this.beat += (seconds * this.show.bpm) / 60
    const start = this.loopClip ? clipStart(this.show, this.selected) : 0
    const span = this.loopClip ? this.show.clips[this.selected].beats : showLength(this.show)
    if (this.beat < start || this.beat >= start + span)
      this.beat = start + ((((this.beat - start) % span) + span) % span)
    const half = Math.floor(this.beat * 2)
    if (half !== this.halfBeat && this.sound && this.playing) this.drums.hit(half % 2 ? 'hat' : 'kick')
    this.halfBeat = half
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  private notify() {
    for (const l of this.listeners) l()
  }

  /** Hands the clock the latest edit. */
  sync(show: Show, selected: number) {
    this.show = show
    this.selected = selected
  }
  /** Puts a recording on the stage and holds the clock, or null to carry on. */
  hold(canvas: HTMLCanvasElement | null) {
    this.recording = canvas
  }

  get clipIndex() {
    return locate(this.show, this.beat).index
  }
  seek(beat: number) {
    this.beat = Math.min(Math.max(0, beat), showLength(this.show) - 0.001)
  }
  seekClip(index: number) {
    this.seek(clipStart(this.show, index))
  }
  toggle(key: 'playing' | 'loopClip' | 'sound') {
    this[key] = !this[key]
    if (key === 'sound' && this.sound) this.drums.wake()
    this.notify()
  }
}

/** Re-renders only when the picked value changes, not on every tick. */
export const usePlayer = <T extends string | number | boolean>(player: Player, pick: (p: Player) => T) =>
  useSyncExternalStore(player.subscribe, () => pick(player))
