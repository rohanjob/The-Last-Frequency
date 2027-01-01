import { clear, range, type Point, type State, type Hunter } from './game'
export class Soundscape {
  exploring = false
  sheltered = false
  ctx?: AudioContext
  output!: GainNode
  noise!: AudioBuffer
  room!: ConvolverNode
  reverb!: GainNode
  rain!: GainNode
  wind!: GainNode
  motor!: OscillatorNode
  engine!: GainNode
  chain = 0
  pulse = 0
  breath = 0
  whisper = 14
  start() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    this.output = c.createGain()
    const limiter = c.createDynamicsCompressor()
    this.output.connect(limiter).connect(c.destination)
    let seed = 622
    const buffer = (seconds: number, decay: number) => {
      const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate),
        a = b.getChannelData(0)
      for (let j = 0; j < a.length; j++)
        a[j] =
          ((seed = (seed * 16807) % 2147483647) / 1073741824 - 1) *
          Math.pow(1 - j / a.length, decay)
      return b
    }
    this.noise = buffer(5, 0)
    this.room = c.createConvolver()
    this.room.buffer = buffer(2.4, 3.8)
    const wet = (this.reverb = c.createGain())
    wet.gain.value = 0.24
    this.room.connect(wet).connect(this.output)
    const loop = (hz: number, type: BiquadFilterType) => {
      const src = c.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const filter = c.createBiquadFilter()
      filter.type = type
      filter.frequency.value = hz
      const g = c.createGain()
      g.gain.value = 0
      src.connect(filter).connect(g).connect(this.output)
      src.start()
      return g
    }
    this.rain = loop(3300, 'lowpass')
    this.wind = loop(130, 'lowpass')
    this.motor = c.createOscillator()
    this.motor.type = 'triangle'
    this.engine = c.createGain()
    this.engine.gain.value = 0
    this.motor.connect(this.engine).connect(this.output)
    this.motor.start()
  }
  play(kind: string, p: State, pos?: Point) {
    const c = this.ctx
    if (!c) return
    const dist = pos ? range(p, pos) : 0,
      occluded = !this.exploring && pos && !clear(p, pos, p.open)
    const bus = c.createGain(),
      filter = c.createBiquadFilter()
    filter.frequency.value = occluded ? 600 : 16000
    bus.gain.value = (occluded ? 0.42 : 1) / (1 + 0.17 * dist)
    bus.connect(filter)
    if (pos) {
      const pan = c.createPanner()
      pan.panningModel = 'HRTF'
      pan.rolloffFactor = 0
      pan.positionX.value = pos.x
      pan.positionZ.value = pos.z
      pan.positionY.value = 1.1
      filter.connect(pan)
      pan.connect(this.output)
      pan.connect(this.room)
    } else {
      filter.connect(this.output)
      filter.connect(this.room)
    }
    const burst = (
      hz: number,
      to: number,
      length: number,
      gain: number,
      delay = 0,
      tone: OscillatorType | 'noise' = 'noise',
      q = 1,
      attack = 0.012,
    ) => {
      const t = c.currentTime + delay,
        g = c.createGain(),
        src = tone === 'noise' ? c.createBufferSource() : c.createOscillator()
      if (src instanceof AudioBufferSourceNode) {
        src.buffer = this.noise
        const band = c.createBiquadFilter()
        band.type = 'bandpass'
        band.Q.value = q
        band.frequency.setValueAtTime(hz, t)
        band.frequency.exponentialRampToValueAtTime(to, t + length)
        src.connect(band).connect(g)
      } else {
        src.type = tone as OscillatorType
        src.frequency.setValueAtTime(hz, t)
        src.frequency.exponentialRampToValueAtTime(to, t + length)
        src.connect(g)
      }
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(gain, t + attack)
      g.gain.exponentialRampToValueAtTime(0.0001, t + length)
      g.connect(bus)
      src.start(t)
      src.stop(t + length)
    }
    switch (kind) {
      case 'chain':
        burst(3100, 1250, 0.054, 0.046, 0, 'noise', 3)
        break
      case 'step':
      case 'drag':
      case 'splash':
        if (kind === 'step' && (this.exploring ? !this.sheltered : p.x > 140)) {
          const weight = p.crouch ? 0.28 : 1
          burst(126, 48, 0.24, 0.35 * weight)
          burst(1300 + Math.sin(p.steps) * 320, 410, 0.19, 0.12 * weight, 0.018)
          burst(3200, 760, 0.115, 0.065 * weight, 0.09)
          break
        }
        burst(156, 62, 0.34, kind === 'drag' ? 1.2 : p.crouch ? 0.12 : 0.43)
        burst(
          kind === 'splash' ? 2400 : 730,
          370,
          kind === 'drag' ? 0.85 : 0.27,
          kind === 'drag' ? 0.4 : p.crouch ? 0.025 : 0.085,
          0.039,
        )
        if (kind === 'drag') burst(97, 39, 0.58, 0.15, 0, 'triangle')
        break
      case 'thunder':
        burst(220, 41, 4.7, 1.55, 0, 'noise', 0.6, 0.12)
        burst(85, 52, 3.4, 1.25, 0.61, 'noise', 0.8, 0.31)
        break
      case 'heart':
        burst(74, 34, 0.25, 0.14, 0, 'sine')
        burst(68, 40, 0.24, 0.105, 0.18, 'sine')
        break
      case 'rap':
        for (const delay of [0, 0.14, 0.57]) {
          burst(177, 60, 0.17, 0.66, delay, 'sine')
          burst(1260, 280, 0.115, 0.68, delay, 'noise', 3)
        }
        break
      case 'tear':
        burst(185, 42, 0.67, 0.71, 0, 'sawtooth')
        burst(2270, 260, 0.55, 0.58, 0.01, 'noise', 6)
        burst(460, 1160, 0.35, 0.46, 0.08, 'noise', 22)
        burst(1160, 168, 0.52, 0.36, 0.42, 'noise', 13)
        break
      case 'door':
        burst(180, 76, 0.62, 0.83)
        burst(631, 180, 1.2, 0.079, 0.08, 'triangle')
        burst(1440, 334, 1.4, 0.16, 0.1, 'noise', 8)
        break
      case 'bell':
        for (const ratio of [1, 2.017, 2.53, 4.18])
          burst(294 * ratio, 293 * ratio, 4 / Math.sqrt(ratio), 0.19 / ratio, 0, 'sine')
        break
      case 'alarm':
      case 'growl':
      case 'hit':
        burst(144, 58, 1.6, 1.6)
        burst(622, 103, 1.2, 0.22, 0.04, 'noise', 4)
        burst(74, 23, 1, 0.18, 0, 'sawtooth')
        break
      case 'static':
        burst(4100, 240, 0.22, 0.18)
        break
      case 'cry':
        for (const t of [0, 0.7, 1.6]) {
          burst(730, 410, 1.5, 0.47, t, 'noise', 39, 0.21)
          burst(568, 390, 1.48, 0.045, t, 'sine', 1, 0.26)
        }
        break
      case 'whisper':
        for (let j = 0; j < 8; j++)
          burst(3100 + 1300 * Math.sin(j), 700, 0.49, 0.18, j * 0.19, 'noise', 4, 0.08)
        break
      case 'breath':
        burst(940, 413, 1.22, 0.105, 0, 'noise', 2, 0.37)
        break
      case 'clang':
        for (let j = 0; j < 6; j++)
          burst(1530 + j * 376, 1300 + j * 376, 0.76, 0.084, j * 0.04, 'triangle')
        burst(4211, 640, 0.75, 0.41)
        break
      default:
        burst(3400, 680, 0.093, 0.14)
    }
  }
  update(
    p: State,
    h: Hunter,
    volume: number,
    mode: string,
    ride?: { speed: number; bike: boolean },
  ) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime,
      l = c.listener
    this.reverb.gain.setTargetAtTime(
      this.exploring
        ? this.sheltered
          ? 0.26
          : 0.045
        : p.x > 140 || p.z > 0
          ? 0.045
          : p.x > 20 && p.x < 60
            ? 0.34
            : 0.21,
      t,
      0.45,
    )
    l.positionX.value = p.x
    l.positionY.value = 1.6
    l.positionZ.value = p.z
    l.forwardX.value = -Math.sin(p.yaw)
    l.forwardZ.value = -Math.cos(p.yaw)
    const threat = h.state === 'chase',
      quiet = mode !== 'play' && mode !== 'clip'
    const speed = Math.abs(ride?.speed ?? 0)
    this.motor.frequency.setTargetAtTime(
      44 + speed * 2.2 + (speed % 9) * 5 + Math.sin(t * 17),
      t,
      0.085,
    )
    this.engine.gain.setTargetAtTime(
      !quiet && ride && !ride.bike ? 0.084 + speed * 0.003 : 0,
      t,
      0.08,
    )
    if (!quiet && ride?.bike && speed > 0.6 && this.chain < t) {
      this.play('chain', p)
      this.chain = t + 0.5 / speed
    }
    this.output.gain.setTargetAtTime(
      volume * (['pause', 'menu', 'home', 'sub', 'bag'].includes(mode) ? 0.06 : 1),
      t,
      0.1,
    )
    this.rain.gain.setTargetAtTime(
      (this.exploring ? !this.sheltered : p.x > 140 || p.z > 0 || (p.x > 22 && p.z < -22))
        ? 0.126
        : 0.013,
      t,
      0.44,
    )
    this.wind.gain.setTargetAtTime(threat ? 0.51 : 0.17 + 0.07 * Math.sin(p.time * 0.51), t, 0.25)
    if (quiet) return
    if ((threat || p.hp < 50) && this.pulse < t) {
      this.play('heart', p)
      this.pulse = t + (threat ? 0.62 : 1)
    }
    if (p.stamina < 72 && this.breath < t) {
      this.play('breath', p)
      this.breath = t + 1.14
    }
    if (p.time > this.whisper) {
      this.play('whisper', p, { x: p.x + 2, z: p.z + 2 })
      this.whisper = p.time + 29
    }
  }
}
