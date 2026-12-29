import lines from '../scripts/dialogue.json'
import { asset } from './assets'
import type { Soundscape } from './sound'

export class Drama {
  private current?: AudioBufferSourceNode
  private serial = 0
  private voice?: GainNode
  private music?: GainNode
  private next = 0
  private beat = 0
  private lastThreat = -100
  private cache = new Map<string, Promise<AudioBuffer>>()
  busy = false
  constructor(private sound: Soundscape) {}
  stop() {
    this.serial++
    this.current?.stop()
    this.current = undefined
    this.busy = false
  }
  async speak(id: string) {
    const c = this.sound.ctx
    if (!c) return
    this.stop()
    const token = this.serial
    this.busy = true
    try {
      if (!this.cache.has(id))
        this.cache.set(
          id,
          fetch(asset('/voice-' + id + '.wav'))
            .then((r) => r.arrayBuffer())
            .then((data) => c.decodeAudioData(data)),
        )
      const buf = await this.cache.get(id)!
      if (token !== this.serial) return
      const role = lines[id as keyof typeof lines][0]
      const src = (this.current = c.createBufferSource())
      src.buffer = buf
      src.playbackRate.value = role === 'i' ? 1.09 : role === 'v' ? 0.81 : 0.965
      const band = c.createBiquadFilter()
      band.type = role === 'v' ? 'bandpass' : 'lowpass'
      band.frequency.value = role === 'v' ? 980 : role === 'i' ? 4800 : 6500
      band.Q.value = 0.42
      const mix = c.createGain()
      mix.gain.value = role === 'v' ? 1.95 : 1.32
      if (!this.voice) {
        this.voice = c.createGain()
        this.voice.connect(this.sound.output)
      }
      src.connect(band).connect(mix).connect(this.voice)
      if (role !== 'n') {
        const echo = c.createDelay(),
          level = c.createGain()
        echo.delayTime.value = role === 'i' ? 0.21 : 0.096
        level.gain.value = 0.24
        mix.connect(echo).connect(level).connect(this.voice)
        level.connect(this.sound.room)
      }
      src.onended = () => {
        if (token === this.serial) this.busy = false
      }
      src.start()
    } catch (e) {
      if (token === this.serial) this.busy = false
      console.warn('Voice unavailable', id)
    }
  }
  update(zone: number, chase: boolean, mode: string, music: number, speech: number) {
    const c = this.sound.ctx
    if (!c) return
    const now = c.currentTime
    if (!this.music) {
      this.music = c.createGain()
      this.music.connect(this.sound.output)
    }
    this.voice?.gain.setTargetAtTime(speech, now, 0.03)
    const active = ['play', 'clip', 'ending', 'dead', 'tune', 'choice', 'dialog'].includes(mode)
    this.music.gain.setTargetAtTime(active ? music * (this.busy ? 0.29 : 1) : 0, now, 0.18)
    if (!active) return
    if (chase && mode === 'play' && !this.busy && now - this.lastThreat > 48) {
      this.lastThreat = now
      void this.speak('threat')
    }
    if (now + 0.08 < this.next) return
    const start = Math.max(now, this.next),
      step = this.beat++ % 16
    const rate = chase ? 0.235 : [0.68, 0.78, 0.86][zone]
    this.next = start + rate
    const patterns = [
      [0, 7, 12, 13, 7, 3, 10, 1],
      [0, 5, 8, 14, 7, 2, 10, 5],
      [0, 12, 3, 10, 5, 8, 2, 7],
    ]
    const root = [38, 33, 36][zone] + (step >= 8 ? -2 : 0)
    const note = (
      midi: number,
      duration: number,
      level: number,
      attack: number,
      type: OscillatorType = 'sine',
    ) => {
      const osc = c.createOscillator(),
        g = c.createGain()
      osc.type = type
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12)
      g.gain.setValueAtTime(0, start)
      g.gain.linearRampToValueAtTime(level, start + attack)
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      osc.connect(g).connect(this.music!)
      osc.start(start)
      osc.stop(start + duration)
    }
    if (step % 4 === 0) {
      note(root, rate * 10, 0.165, rate * 0.85, 'triangle')
      note(root + 7.06, rate * 9, 0.106, rate * 1.2)
    }
    if (chase) note(root + (step % 3 ? 12 : 13), 0.38, 0.135, 0.018, 'triangle')
    if (step % 2 === 0 || step === 13) {
      const tone = root + 24 + patterns[zone][Math.floor(step / 2)]
      note(tone, rate * 5, 0.079, 0.025)
      note(tone + 12.13, rate * 2, 0.028, 0.006)
    }
  }
}
