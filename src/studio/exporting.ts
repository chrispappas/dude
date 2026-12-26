import { frame, paint, showLength, showSeconds, type Show, type Size } from '../rig/index.ts'

export function download(name: string, data: Blob | string, type?: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export interface ExportOptions extends Size {
  transparent: boolean
}
function makeCanvas({ w, h }: Size) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('this browser has no canvas support')
  return { canvas, ctx }
}

export async function pngBlob(show: Show, beat: number, options: ExportOptions) {
  const { canvas, ctx } = makeCanvas(options)
  paint(ctx, frame(show, beat, options), options)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
  if (!blob) throw new Error('the picture is too large for this browser')
  return blob
}

/** MP4 cannot hold transparency, so transparent video is always WebM. */
const videoType = (transparent: boolean) =>
  (transparent
    ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    : ['video/mp4;codecs=avc1.640033', 'video/webm;codecs=vp9', 'video/webm']
  ).find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t))

/** Records one pass of the show in real time. `onFrame` gets the canvas and progress from 0 to 1. */
export async function recordVideo(
  show: Show,
  options: ExportOptions,
  onFrame: (canvas: HTMLCanvasElement, progress: number) => void,
) {
  const type = videoType(options.transparent)
  if (!type) throw new Error('this browser cannot record video, so use the command-line renderer')
  const { canvas, ctx } = makeCanvas(options)
  const beats = showLength(show)
  const ms = showSeconds(show) * 1000
  paint(ctx, frame(show, 0, options), options)

  const recorder = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: 16e6 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => chunks.push(e.data)
  const stopped = new Promise<void>((done, fail) => {
    recorder.onstop = () => done()
    recorder.onerror = () => fail(new Error('the recorder stopped unexpectedly'))
  })
  recorder.start(500)
  const start = performance.now()
  await new Promise<void>((done) => {
    const step = () => {
      const progress = (performance.now() - start) / ms
      if (progress >= 1) return done()
      paint(ctx, frame(show, progress * beats, options), options)
      onFrame(canvas, progress)
      requestAnimationFrame(step)
    }
    step()
  })
  recorder.stop()
  await stopped
  return { blob: new Blob(chunks, { type }), extension: type.includes('mp4') ? 'mp4' : 'webm' }
}
