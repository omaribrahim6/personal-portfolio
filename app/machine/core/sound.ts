// Every sound the machine makes, synthesised: a wooden tick, a tuned bell, a spring, a thud, and the
// hum of the ball on its rails. Off until someone asks for it.

export type Voice = 'tick' | 'key' | 'bell' | 'thud' | 'click' | 'splash' | 'boing'

// A pentatonic scale, so whatever order things are struck in, it sounds like a tune.
const SCALE = [0, 2, 4, 7, 9]
export const note = (step: number) => 220 * 2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12)

export class Sound {
  private context: AudioContext | null = null
  private out!: GainNode
  private rolling!: GainNode
  private tone!: BiquadFilterNode
  private noise!: AudioBuffer
  on = false

  enable(on: boolean) {
    this.on = on
    if (on && !this.context) this.start()
    if (!this.context) return
    if (on) void this.context.resume()
    this.out.gain.setTargetAtTime(on ? .5 : 0, this.context.currentTime, .05)
  }

  private start() {
    const c = this.context = new AudioContext()
    this.out = c.createGain()
    this.out.gain.value = 0
    const limit = c.createDynamicsCompressor()
    this.out.connect(limit).connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const data = this.noise.getChannelData(0)
    let low = 0
    for (let i = 0; i < data.length; i++) { low = low * .92 + (Math.random() * 2 - 1) * .08; data[i] = low * 4 }
    const loop = c.createBufferSource()
    loop.buffer = this.noise
    loop.loop = true
    this.tone = c.createBiquadFilter()
    this.tone.type = 'bandpass'
    this.tone.frequency.value = 300
    this.rolling = c.createGain()
    this.rolling.gain.value = 0
    loop.connect(this.tone).connect(this.rolling).connect(this.out)
    loop.start()
  }

  /** How fast the ball is rolling, 0 to 1. */
  roll(speed: number) {
    if (!this.on || !this.context) return
    const t = this.context.currentTime
    this.rolling.gain.setTargetAtTime(speed * .5, t, .06)
    this.tone.frequency.setTargetAtTime(220 + speed * 900, t, .08)
  }

  play(voice: Voice, step = 0, gain = 1, pan = 0) {
    const c = this.context
    if (!this.on || !c) return
    const t = c.currentTime, bus = c.createGain(), side = c.createStereoPanner()
    side.pan.value = Math.max(-1, Math.min(1, pan))
    bus.connect(side).connect(this.out)
    const partial = (frequency: number, level: number, decay: number, type: OscillatorType = 'sine', bend = 1) => {
      const osc = c.createOscillator(), env = c.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(frequency, t)
      if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(frequency * bend, t + decay)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(level * gain, t + .003)
      env.gain.exponentialRampToValueAtTime(.0001, t + decay)
      osc.connect(env).connect(bus)
      osc.start(t)
      osc.stop(t + decay + .05)
    }
    const burst = (frequency: number, level: number, decay: number) => {
      const source = c.createBufferSource(), filter = c.createBiquadFilter(), env = c.createGain()
      source.buffer = this.noise
      filter.type = 'bandpass'
      filter.frequency.value = frequency
      env.gain.setValueAtTime(level * gain, t)
      env.gain.exponentialRampToValueAtTime(.0001, t + decay)
      source.connect(filter).connect(env).connect(bus)
      source.start(t, Math.random() * .5, decay + .05)
    }
    const f = note(step)
    if (voice === 'bell') { partial(f * 2, .34, 2.2); partial(f * 5.4, .12, 1.1); partial(f * 8.93, .06, .6); partial(f, .16, 2.6) }
    else if (voice === 'key') { partial(f * 2, .4, .55); partial(f * 8, .1, .12); burst(1800, .5, .03) }
    else if (voice === 'tick') { partial(1500 + step * 60, .16, .05, 'triangle'); burst(3200, .7, .025) }
    else if (voice === 'click') { partial(2300, .1, .03, 'square'); burst(4200, .8, .02) }
    else if (voice === 'thud') { partial(120, .7, .22, 'sine', .4); burst(500, 1, .06) }
    else if (voice === 'boing') { partial(180, .35, .4, 'triangle', 1.9); partial(360, .1, .3, 'sine', 1.7) }
    else { burst(900, 1.6, .45); burst(2600, .8, .3) }
  }

  dispose() { void this.context?.close() }
}
