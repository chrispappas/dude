/** A small synthesised kick and hat, for judging moves against a beat. */
export class Drums {
  private ctx?: AudioContext

  /** Browsers only allow this from a click or key press. */
  wake() {
    this.ctx ??= new AudioContext()
    void this.ctx.resume()
  }

  hit(kind: 'kick' | 'hat') {
    const { ctx } = this
    if (!ctx) return
    const t = ctx.currentTime
    const gain = ctx.createGain()
    gain.connect(ctx.destination)
    if (kind === 'kick') {
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(150, t)
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.22)
      gain.gain.setValueAtTime(0.7, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
      osc.connect(gain)
      osc.start(t)
      osc.stop(t + 0.22)
      return
    }
    const buffer = ctx.createBuffer(1, 2000, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 7000
    gain.gain.value = 0.25
    noise.connect(filter).connect(gain)
    noise.start(t)
  }
}
