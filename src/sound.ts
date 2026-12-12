let ctx: AudioContext | undefined
let master: GainNode
let paper: AudioBuffer
let played = false
let lastScrub = 0

export function enableSound(enabled: boolean) {
  try {
    if (!ctx && enabled) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0.6
      master.connect(ctx.destination)
      paper = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.65), ctx.sampleRate)
      const samples = paper.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    }
    if (!ctx) return
    master.gain.setTargetAtTime(enabled ? 0.6 : 0, ctx.currentTime, 0.012)
    if (enabled && ctx.state === 'suspended') void ctx.resume().catch(() => {})
  } catch {
    /* Browsers without Web Audio keep the silent experience. */
  }
}
export function welcome() {
  if (played) return
  enableSound(true)
  if (!ctx) return
  const c = ctx
  function start() {
    if (played || c.state !== 'running') return
    played = true
    const now = c.currentTime + 0.012
    // Two layers of bell notes, a rising bubble and a soft, shimmery tail.
    function note(freq: number, delay: number, length: number, volume: number, ratio = 1) {
      const o = c.createOscillator(),
        g = c.createGain(),
        t = now + delay
      o.frequency.setValueAtTime(freq, t)
      o.frequency.exponentialRampToValueAtTime(freq * ratio, t + length * 0.36)
      g.gain.setValueAtTime(0.00001, t)
      g.gain.exponentialRampToValueAtTime(volume, t + 0.009)
      g.gain.exponentialRampToValueAtTime(0.00001, t + length)
      o.connect(g).connect(master)
      o.start(t)
      o.stop(t + length + 0.02)
    }
    note(255, 0, 0.21, 0.15, 2.6)
    ;[523.25, 659.25, 784, 987.77, 1174.66, 1567.98, 1318.51, 2093].forEach((hz, i) => {
      const t = [0, 0.093, 0.178, 0.26, 0.344, 0.432, 0.568, 0.73][i]
      note(hz, t, 0.9, 0.104 - i * 0.006)
      note(hz * 2.005, t + 0.009, 0.38, 0.027)
      note(hz, t + 0.172, 0.48, 0.018)
    })
    note(392, 0.41, 1.2, 0.08)
    note(523.25, 0.41, 1.2, 0.069)
  }
  if (c.state === 'running') start()
  else c.addEventListener('statechange', start, { once: true })
}
function noise(start: number, duration: number, vol: number, freq: number, end: number) {
  if (!ctx || ctx.state !== 'running') return
  const c = ctx,
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain()
  const t = c.currentTime + start
  s.buffer = paper
  s.loop = true
  f.type = 'bandpass'
  f.Q.value = 0.78
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(end, t + duration)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + duration * 0.18)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  s.connect(f).connect(g).connect(master)
  s.start(t, Math.random() * 0.28)
  s.stop(t + duration + 0.01)
}
export function slide(progress: number, speed: number) {
  const now = performance.now()
  if (now - lastScrub < 38 || speed < 0.012) return
  lastScrub = now
  const v = Math.min(1, speed)
  noise(0, 0.1, 0.022 + 0.085 * v, 900 + progress * 3100, 600 + v * 1400)
}
export function flip(start = 0, duration = 435, committed = true) {
  const t = Math.max(0.085, duration / 1000)
  const distance = committed ? 1 - start : start
  noise(0, t, 0.05 + 0.2 * distance, committed ? 3700 : 1600, 540 + distance * 390)
  noise(t * 0.73, 0.13, committed ? 0.16 : 0.065, committed ? 1500 : 1000, 3600)
}
