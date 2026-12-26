import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'
import { parseArgs } from 'node:util'
import { frame, parseShow, PRESETS, showLength, showSeconds, toAnimatedSvg, toSvg } from '../src/rig/index.ts'
import { encodePng, rasterize } from './raster.ts'

const USAGE = `Usage: npm run render -- <show> <output> [options]

  <show>     ${Object.keys(PRESETS).join(', ')}, or a show file (.json) copied from the studio
  <output>   .mov (ProRes 4444), .webm, .mp4, .gif, .svg or .png

  --transparent       no background (.mov, .webm, .gif, .png, and .svg with --beat)
  --size 1920x1080    picture size
  --fps 60            frames a second; .gif defaults to 25 and .svg to 24
  --beat 3.5          a single frame at this beat (.png and .svg)
  --fg #000000        figure colour
  --bg #ffffff        background colour`

function encoder(type: string, transparent: boolean): string[] | undefined {
  const palette = `split[a][b];[a]palettegen=max_colors=32${transparent ? ':reserve_transparent=1' : ''}[p];[b][p]paletteuse=dither=none`
  return {
    '.mov': ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le'],
    '.webm': [
      '-c:v',
      'libvpx-vp9',
      '-pix_fmt',
      transparent ? 'yuva420p' : 'yuv420p',
      '-crf',
      '20',
      '-b:v',
      '0',
      '-auto-alt-ref',
      '0',
    ],
    '.mp4': ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', '-movflags', '+faststart'],
    '.gif': ['-vf', palette, '-loop', '0'],
  }[type]
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      transparent: { type: 'boolean', default: false },
      size: { type: 'string', default: '1920x1080' },
      fps: { type: 'string' },
      beat: { type: 'string' },
      fg: { type: 'string' },
      bg: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  const [source, output] = positionals
  if (values.help || !source || !output) return console.log(USAGE)

  const raw = Object.hasOwn(PRESETS, source) ? PRESETS[source] : JSON.parse(readFileSync(source, 'utf8'))
  const show = parseShow({ ...raw, ...(values.fg && { fg: values.fg }), ...(values.bg && { bg: values.bg }) })
  const [w, h] = values.size.split('x').map(Number)
  if (!(w > 0 && h > 0)) throw new Error(`--size should look like 1920x1080, not ${values.size}`)
  const size = { w, h }
  const type = extname(output).toLowerCase()
  const fps = Number(values.fps ?? { '.gif': 25, '.svg': 24 }[type] ?? 60)
  if (!(fps > 0)) throw new Error(`--fps should be a number, not ${values.fps}`)
  const beat = Number(values.beat ?? 0)
  const { transparent } = values

  if (type === '.png') return writeFileSync(output, encodePng(rasterize(frame(show, beat, size), transparent), w, h))
  if (type === '.svg')
    return writeFileSync(
      output,
      values.beat === undefined ? toAnimatedSvg(show, { w, h, fps }) : toSvg(frame(show, beat, size), { transparent }),
    )

  const codec = encoder(type, transparent)
  if (!codec) throw new Error(`cannot write ${type || 'a file with no extension'}`)
  if (type === '.mp4' && transparent) throw new Error('.mp4 cannot be transparent; use .mov or .webm')
  const input = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-']
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...input, ...codec, output], {
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  const closed = new Promise<void>((done, fail) => {
    ffmpeg.on('error', () => fail(new Error('could not start ffmpeg; is it installed?')))
    ffmpeg.on('close', (code) => (code ? fail(new Error(`ffmpeg failed with code ${code}`)) : done()))
  })
  ffmpeg.stdin.on('error', () => {}) // ffmpeg quit early: its exit code tells the story
  const frames = Math.round(showSeconds(show) * fps)
  const write = async () => {
    for (let i = 0; i < frames; i++) {
      const pixels = rasterize(frame(show, (i / frames) * showLength(show), size), transparent)
      if (!ffmpeg.stdin.write(pixels)) await once(ffmpeg.stdin, 'drain')
      if (process.stderr.isTTY) process.stderr.write(`\r${i + 1} of ${frames} frames`)
    }
    ffmpeg.stdin.end()
  }
  await Promise.race([write().then(() => closed), closed])
  console.log(`\r${output}: ${frames} frames, ${(frames / fps).toFixed(2)}s`)
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
