// Every sound is made on the spot out of sine waves and noise. Off until asked for.

export type Voice = 'bar' | 'bell' | 'wood' | 'clack' | 'thud' | 'flap' | 'tick' | 'whoosh'

export class Sound {
  private audio: AudioContext | null = null
  private out: GainNode | null = null
  private hiss: AudioBuffer | null = null
  private last = new Map<string, number>()
  on = false

  async toggle(on: boolean) {
    this.on = on
    if (on && !this.audio) {
      this.audio = new AudioContext()
      const squeeze = this.audio.createDynamicsCompressor()
      this.out = this.audio.createGain()
      this.out.gain.value = .5
      this.out.connect(squeeze).connect(this.audio.destination)
      this.hiss = this.audio.createBuffer(1, this.audio.sampleRate * .4, this.audio.sampleRate)
      const data = this.hiss.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (on) await this.audio?.resume()
    else await this.audio?.suspend()
  }

  private tone(frequency: number, gain: number, decay: number, type: OscillatorType = 'sine') {
    const audio = this.audio!, now = audio.currentTime, o = audio.createOscillator(), g = audio.createGain()
    o.type = type
    o.frequency.value = frequency
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(gain, now + .003)
    g.gain.exponentialRampToValueAtTime(1e-4, now + decay)
    o.connect(g).connect(this.out!)
    o.start(now); o.stop(now + decay + .02)
  }

  private noise(frequency: number, gain: number, decay: number, q = 1) {
    const audio = this.audio!, now = audio.currentTime, s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain()
    s.buffer = this.hiss
    f.type = 'bandpass'; f.frequency.value = frequency; f.Q.value = q
    g.gain.setValueAtTime(gain, now)
    g.gain.exponentialRampToValueAtTime(1e-4, now + decay)
    s.connect(f).connect(g).connect(this.out!)
    s.start(now); s.stop(now + decay)
  }

  /** `note` is in semitones above middle C. */
  play(voice: Voice, note = 0, strength = 1) {
    if (!this.on || !this.audio || this.audio.state !== 'running') return
    // Forty balls hitting forty pegs at once is one sound, not forty.
    const now = performance.now(), id = voice + note
    if (now - (this.last.get(id) ?? 0) < 45) return
    this.last.set(id, now)
    const f = 261.63 * 2 ** (note / 12), s = Math.min(1, strength)
    if (voice === 'bar') { this.tone(f, .34 * s, .9); this.tone(f * 3.93, .09 * s, .18); this.noise(f * 6, .05 * s, .03) }
    if (voice === 'bell') { this.tone(f, .22 * s, 2.2); this.tone(f * 2.76, .1 * s, 1.1); this.tone(f * 5.4, .05 * s, .5) }
    if (voice === 'wood') { this.tone(f * .5, .4 * s, .16, 'triangle'); this.noise(1400, .16 * s, .035, 2) }
    if (voice === 'clack') { this.noise(2300, .4 * s, .03, 1.6); this.tone(620, .12 * s, .05, 'triangle') }
    if (voice === 'thud') { this.tone(62, .9 * s, .3); this.noise(240, .5 * s, .09) }
    if (voice === 'flap') { this.noise(900, .26 * s, .05, .8) }
    if (voice === 'tick') { this.tone(f * 4, .07 * s, .09); this.noise(5200, .06 * s, .02, 3) }
    if (voice === 'whoosh') { this.noise(520, .3 * s, .38, .5) }
  }
}
