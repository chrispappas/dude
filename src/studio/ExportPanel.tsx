import { useState } from 'react'
import { frame, parseShow, toAnimatedSvg, toSvg, type Show } from '../rig/index.ts'
import { download, pngBlob, recordVideo } from './exporting.ts'
import type { Player } from './player.ts'

const SIZES = ['1920x1080', '1080x1080', '1080x1920', '1500x500', '3840x2160']
type Format = 'video' | 'animated' | 'png' | 'svg'
const HINT = 'Video records in real time, so keep this tab in front. Animated SVG always has a solid background.'

export function ExportPanel({ show, player, onLoad }: { show: Show; player: Player; onLoad: (show: Show) => void }) {
  const [size, setSize] = useState(SIZES[0])
  const [transparent, setTransparent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(HINT)
  const [draft, setDraft] = useState<string | null>(null)
  const json = draft ?? JSON.stringify(show, null, 2)

  async function save(format: Format) {
    const [w, h] = size.split('x').map(Number)
    const options = { w, h, transparent }
    setBusy(true)
    try {
      let name = `dude.${format}`
      if (format === 'video') {
        const { blob, extension } = await recordVideo(show, options, (canvas, progress) => {
          player.hold(canvas)
          setStatus(`Recording ${Math.round(progress * 100)}%`)
        })
        name = `dude.${extension}`
        download(name, blob)
      } else if (format === 'animated') {
        name = 'dude.svg'
        setStatus('Drawing frames…')
        await new Promise((done) => setTimeout(done, 30)) // let the message show first
        download(name, toAnimatedSvg(show, { w: w / 2, h: h / 2 }), 'image/svg+xml')
      } else if (format === 'png') {
        name = 'dude-frame.png'
        download(name, await pngBlob(show, player.beat, options))
      } else {
        name = 'dude-frame.svg'
        download(name, toSvg(frame(show, player.beat, options), options), 'image/svg+xml')
      }
      setStatus(`${name} saved.`)
    } catch (e) {
      setStatus(`Export failed: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      player.hold(null)
      setBusy(false)
    }
  }
  function load() {
    try {
      onLoad(parseShow(JSON.parse(json)))
      setDraft(null)
      setStatus('Show loaded.')
    } catch (e) {
      setStatus(`That is not a show file: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(json)
      setStatus('Show copied.')
    } catch {
      setStatus('Copying was blocked. Select the text and copy it yourself.')
    }
  }
  return (
    <section>
      <h2>Export</h2>
      <div className="row">
        <select aria-label="Export size" value={size} onChange={(e) => setSize(e.target.value)}>
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s.replace('x', ' × ')}
            </option>
          ))}
        </select>
        <button aria-pressed={transparent} onClick={() => setTransparent(!transparent)}>
          Transparent
        </button>
      </div>
      <div className="row">
        <button className="primary" disabled={busy} onClick={() => save('video')}>
          Video
        </button>
        <button disabled={busy} onClick={() => save('animated')}>
          Animated SVG
        </button>
        <button disabled={busy} onClick={() => save('png')}>
          PNG frame
        </button>
        <button disabled={busy} onClick={() => save('svg')}>
          SVG frame
        </button>
      </div>
      <p role="status">{status}</p>
      <details>
        <summary>Show file (JSON)</summary>
        <textarea
          spellCheck={false}
          aria-label="Show as JSON"
          value={json}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="row">
          <button onClick={copy}>Copy</button>
          <button onClick={load}>Load this</button>
          {draft !== null && <button onClick={() => setDraft(null)}>Discard changes</button>}
        </div>
      </details>
    </section>
  )
}
