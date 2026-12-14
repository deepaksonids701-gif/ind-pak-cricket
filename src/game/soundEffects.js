// Synthesized Web Audio API Cricket SFX (Bat-Ball Crack, Stumps Clatter, Crowd Roar)

let audioCtx = null
function getCtx() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (Ctx) audioCtx = new Ctx()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function playBatHitSound(isBigHit = false) {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime

  // Woody bat-on-ball crack
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(isBigHit ? 260 : 210, now)
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.08)
  gain.gain.setValueAtTime(isBigHit ? 0.7 : 0.45, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.095)

  // Sharp leather-on-willow transient snap
  const bufSize = Math.floor(ctx.sampleRate * 0.05)
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25))
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = isBigHit ? 1800 : 1400
  const nGain = ctx.createGain()
  nGain.gain.setValueAtTime(isBigHit ? 0.65 : 0.4, now)
  noise.connect(filter)
  filter.connect(nGain)
  nGain.connect(ctx.destination)
  noise.start(now)
}

export function playWicketSound() {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime
  ;[0, 0.055, 0.11].forEach((offset, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(420 + i * 90, now + offset)
    osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.07)
    gain.gain.setValueAtTime(0.32, now + offset)
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + offset)
    osc.stop(now + offset + 0.085)
  })
}

export function playCrowdRoar(duration = 1.6) {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime
  const bufSize = Math.floor(ctx.sampleRate * duration)
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufSize; i++) {
    data[i] = Math.random() * 2 - 1
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 650
  filter.Q.value = 0.7
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.01, now)
  gain.gain.linearRampToValueAtTime(0.22, now + 0.25)
  gain.gain.exponentialRampToValueAtTime(0.005, now + duration)
  noise.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  noise.start(now)
}
