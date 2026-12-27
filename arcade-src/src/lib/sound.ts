// Tiny 8-bit sound effects synthesised with the Web Audio API (no audio files).
let ctx: AudioContext | null = null
let muted = false
export const setMuted = (m: boolean) => { muted = m }
type Tone = [freq: number, dur: number, type?: OscillatorType, gain?: number]
const SEQ: Record<string, Tone[]> = {
  key: [[880, 0.03, 'square', 0.04]],
  right: [[988, 0.06], [1319, 0.12]],
  combo: [[784, 0.05], [988, 0.05], [1319, 0.05], [1568, 0.14]],
  wrong: [[196, 0.12, 'sawtooth', 0.06], [147, 0.22, 'sawtooth', 0.06]],
  tick: [[1760, 0.025, 'square', 0.03]],
  coin: [[988, 0.07], [1319, 0.25]],
  start: [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.18]],
  over: [[523, 0.15], [392, 0.15], [262, 0.35]],
}
export function sfx(name: keyof typeof SEQ | string) {
  if (muted) return
  const seq = SEQ[name]; if (!seq) return
  try {
    ctx = ctx || new AudioContext()
    let t = ctx.currentTime
    for (const [f, d, type = 'square', g = 0.05] of seq) {
      const o = ctx.createOscillator(), v = ctx.createGain()
      o.type = type; o.frequency.value = f
      v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02)
      t += d * 0.9
    }
  } catch { /* audio not available */ }
}
