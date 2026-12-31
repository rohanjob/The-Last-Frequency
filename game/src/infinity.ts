import * as T from 'three'
import { fresh, range, type State, type Cue, type Hunter, type Point } from './game'
import { Wilderness, ground, district, districts, storey, size, type Place } from './wilderness'
import { Travellers, nameOf } from './travellers'
import type { Spirit } from './spirits'
import type { Lamp } from './world'

const key = 'halden.infinity.1'
type Save = {
  p: State
  high: boolean
  distance: number
  joined: string[]
  catches: number
  target?: Point
}
const distance = (m: number) => (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km')
const radar = document.getElementById('map') as HTMLCanvasElement
const ctx = radar.getContext('2d')!
export class InfinityRun {
  root = new T.Group()
  team = new Travellers()
  nearby: Place[] = []
  lamps: Lamp[] = []
  high = false
  height = 0
  indoor = false
  travelled = 0
  catches = 0
  joined: string[] = []
  active: Place
  delay = 0
  warning = 0
  next = 0
  lure?: Point
  distracted = 0
  lastSave = 0
  target?: Point
  ghost: Spirit = { x: 0, z: 0, life: 1, kind: 0, yaw: 0, delay: 0 }
  doctorY = 0
  girlY = 0
  p: State
  static saved() {
    return !!localStorage.getItem(key)
  }
  constructor(
    public land: Wilderness,
    public hunter: Hunter,
    load: boolean,
    private cue: Cue,
    private say: (s: string, d?: number) => void,
  ) {
    const data: Save | undefined = load ? JSON.parse(localStorage.getItem(key)!) : undefined
    this.p = data?.p ?? {
      ...fresh(),
      z: 17,
      stage: 10,
      cells: 3,
      time: 3,
      pitch: -0.08,
    }
    this.high = data?.high ?? false
    this.travelled = data?.distance ?? 0
    this.catches = data?.catches ?? 0
    this.joined = data?.joined ?? []
    this.target = data?.target
    this.root.add(land.root, this.team.root)
    land.stream(this.p, this.p.open)
    this.active = land.at(this.p)
    this.height = this.floor()
    this.relocate(hunter, 1.98, 42)
    this.relocate(this.ghost, -1.44, 31)
    this.next = this.p.time + 15
    this.warning = this.p.time + 5
    this.lastSave = this.p.time
    this.refresh(false)
    this.save()
  }
  dispose() {
    this.root.removeFromParent()
    this.land.dispose()
    this.team.dispose()
  }
  save() {
    const data: Save = {
      p: this.p,
      high: this.high,
      distance: this.travelled,
      joined: this.joined,
      catches: this.catches,
      target: this.target,
    }
    localStorage.setItem(key, JSON.stringify(data))
    this.lastSave = this.p.time
  }
  private relocate(body: Point, angle: number, d: number) {
    body.x = this.p.x - Math.sin(this.p.yaw + angle) * d
    body.z = this.p.z - Math.cos(this.p.yaw + angle) * d
  }
  get label() {
    return districts[this.active.zone] + (this.indoor ? (this.high ? ' • 2F' : ' • 1F') : '')
  }
  get location() {
    return '∞   /   ' + this.label + '   /   ' + distance(this.travelled)
  }
  get objective() {
    if (this.target) return 'Beacon • ' + distance(range(this.p, this.target)) + '   /   Tab to change'
    if (this.indoor && this.p.taken.includes(this.cache))
      return 'Supplies collected • use the east stairs to change floors'
    if (this.indoor)
      return this.high
        ? 'Search the desk for supplies • stairs on the east side'
        : 'East stairs lead upstairs • supplies on the west desk'
    return this.nearby[0] && range(this.p, this.nearby[0].person!) < 18
      ? 'Green signal • meet ' + nameOf(this.nearby[0])
      : 'Explore the valley • Tab to set a beacon'
  }
  atlas(canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d')!
    const a = this.active
    c.fillStyle = '#08131a'
    c.fillRect(0, 0, 880, 320)
    c.font = '25px monospace'
    c.textAlign = 'center'
    for (let i = -7; i <= 7; i++)
      for (let j = -3; j <= 3; j++) {
        const zone = district(a.x / size + i, a.z / size + j)
        const x = 440 + a.x + i * size - this.p.x,
          z = 160 + a.z + j * size - this.p.z
        c.fillStyle = ['#112e28', '#312535', '#273643', '#19232d', '#3d3025'][zone]
        c.fillRect(x - 23, z - 23, 46, 46)
        c.fillStyle = ['#548374', '#b294bc', '#879bad', '#607585', '#d4ab71'][zone]
        c.fillText(['♠', '✝', '▤', '△', '⌂'][zone], x, z + 8)
      }
    function dot(at: Point, color: string, r: number) {
      c.fillStyle = color
      c.shadowBlur = 10
      c.shadowColor = color
      c.beginPath()
      c.arc(440 + at.x - aPlayer.x, 160 + at.z - aPlayer.z, r, 0, 2 * Math.PI)
      c.fill()
    }
    const aPlayer = this.p
    for (const s of this.nearby) dot(s.person!, '#53efaf', 6)
    if (this.target) dot(this.target, '#ffc453', 9)
    dot(this.hunter, '#ff424f', 7)
    dot(this.ghost, '#73ceff', 7)
    dot(this.p, 'white', 6)
    c.shadowBlur = 0
    c.fillStyle = '#ebd6a8'
    c.fillText('↑ N', 828, 38)
    c.fillRect(788, 271, 48, 3)
    c.font = '17px monospace'
    c.fillText('48 m', 812, 297)
  }
  route(zone: number) {
    if (zone < 0) {
      this.target = undefined
      return
    }
    let d = Infinity
    this.target = undefined
    for (let r = 0; r <= 48; r++) {
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
          const x = this.active.x + i * size,
            z = this.active.z + j * size
          if (district(x / size, z / size) !== zone) continue
          const away = range(this.p, { x, z })
          if (away < d && away > 18) {
            this.target = { x, z: z + (zone === 2 || zone === 4 ? 7 : 0) }
            d = away
          }
        }
      if (d < (r - 0.5) * size) break
    }
  }
  private floor() {
    const a = this.active,
      x = this.p.x - a.x,
      z = this.p.z - a.z
    if (a.house && x > 3.32 && x < 6.5 && Math.abs(z) <= 3) return a.y + ((3 - z) * storey) / 6
    return ground(this.p.x, this.p.z) + (this.high ? storey : 0)
  }
  private permitted(x: number, z: number) {
    const a = this.active
    // A saved position from an older build can overlap newly placed scenery.
    for (const o of a.obstacles) {
      const d = (x - o.x) ** 2 + (z - o.z) ** 2
      if (d < (o.r + 0.26) ** 2 && d <= (this.p.x - o.x) ** 2 + (this.p.z - o.z) ** 2) return false
    }
    if (!a.house) return true
    x -= a.x
    z -= a.z
    if (Math.abs(Math.abs(x) - 6.5) < 0.38 && Math.abs(z) < 5.86) return false
    if (Math.abs(x) < 6.8) {
      if (Math.abs(z + 5.5) < 0.38) return false
      if (Math.abs(z - 5.5) < 0.38 && (this.high || Math.abs(x) > 0.78 || !this.p.open.includes(a.id)))
        return false
    }
    if (Math.abs(x + 3) < 1.55 && Math.abs(z + 2) < 0.88) return false
    if (x < -5.07 && x > -6.5 && z > -1.8 && z < 3.8) return false
    if (Math.abs(x - 3.32) < 0.24 && Math.abs(z) < 3.23) return false
    if (x > 3.32 && x < 6.5) {
      if (this.high && Math.abs(z - 3) < 0.25) return false
      if (!this.high && Math.abs(z + 3) < 0.25 && this.p.z - a.z < -3) return false
    }
    return true
  }
  private move(dx: number, dz: number) {
    const p = this.p,
      oldX = p.x,
      oldZ = p.z
    if (this.permitted(p.x + dx, p.z)) p.x += dx
    if (this.permitted(p.x, p.z + dz)) p.z += dz
    const a = this.active
    if (a.house && p.x - a.x > 3.32 && p.x - a.x < 6.5 && Math.abs(p.z - a.z) < 3) this.high = p.z < a.z
    this.travelled += Math.hypot(p.x - oldX, p.z - oldZ)
    this.land.stream(p, p.open)
    this.active = this.land.at(p)
  }
  private get cache() {
    return this.active.id + (this.high ? ':2' : ':1')
  }
  get action() {
    const p = this.p,
      a = this.active
    if (this.nearby[0] && range(this.nearby[0].person!, p) < 2.8)
      return 'Recruit ' + nameOf(this.nearby[0])
    if (!a.house) return ''
    if (!this.high && Math.hypot(p.x - a.x, p.z - a.z - 5.5) < 2.5)
      return p.open.includes(a.id) ? 'Close door' : 'Open door'
    if (range(p, a.supply) < 2.25 && !p.taken.includes(this.cache)) return 'Collect supplies'
    return ''
  }
  use() {
    const p = this.p,
      a = this.active,
      action = this.action
    if (!action) return
    if (action.startsWith('Recruit')) {
      const person = this.nearby.shift()!
      this.joined.push(person.id)
      p.med++
      this.cue('bell')
      this.say(nameOf(person) + ' joined you. “I’ll watch your back.”  +1 first aid')
    } else if (action.endsWith('door')) {
      if (p.open.includes(a.id)) {
        if (Math.abs(p.z - a.z - 5.5) < 0.49) {
          this.say('Step clear of the doorway.')
          return
        }
        p.open = p.open.filter((id) => id !== a.id)
      } else p.open.push(a.id)
      this.cue('door')
    } else {
      p.taken.push(this.cache)
      p.med++
      p.cells += 2
      this.cue('click')
      this.say('Recovered two batteries and first aid.')
    }
    this.save()
  }
  distract() {
    const p = this.p
    this.lure = {
      x: p.x - Math.sin(p.yaw) * 16,
      z: p.z - Math.cos(p.yaw) * 16,
    }
    this.distracted = p.time + 6
    this.cue('clang', this.lure)
    this.say('The footsteps turn toward the sound.', 2)
  }
  private refresh(walk: boolean) {
    const p = this.p,
      a = this.active
    this.indoor = a.house && Math.abs(p.x - a.x) < 6.5 && Math.abs(p.z - a.z) < 5.5
    this.height = this.floor()
    const places = [...this.land.places.values()]
    this.nearby = places
      .filter((s) => s.person && !this.joined.includes(s.id) && range(p, s.person) < 52)
      .sort((a, b) => range(p, a.person!) - range(p, b.person!))
    this.team.update(
      { x: p.x, y: this.height, z: p.z },
      this.nearby,
      this.joined.length,
      p.time,
      walk,
      p.steps,
    )
    this.lamps = places.flatMap((s) => s.lamps)
    for (const { x, z } of this.nearby.slice(0, 3))
      this.lamps.push({
        x: x + 1.1,
        z: z + 10,
        y: ground(x + 1.1, z + 10) + 0.96,
        color: 0x61ffd4,
        power: 2,
      })
    for (const s of this.team.squad.slice(0, 2))
      this.lamps.push({ ...s, y: s.y + 1, color: 0xffbe6a, power: 1.9 })
  }
  tick(dt: number, angle: number, speed: number, walk: boolean, run: boolean) {
    const p = this.p,
      t = p.time,
      h = this.hunter,
      g = this.ghost
    if (walk) this.move(-Math.sin(angle) * speed * dt, -Math.cos(angle) * speed * dt)
    this.refresh(walk)
    if (this.target && range(p, this.target) < 5) {
      this.say('Beacon reached • ' + this.label)
      this.target = undefined
      this.cue('bell')
    }
    if (t - this.lastSave > 12) this.save()
    const door = this.active.door
    if (door)
      door.rotation.y = T.MathUtils.damp(
        door.rotation.y,
        p.open.includes(this.active.id) ? -Math.PI / 2 : 0,
        10,
        dt,
      )
    if (p.light) p.battery = Math.max(0, p.battery - dt * 0.29)
    else p.battery = Math.min(100, p.battery + dt * 1.6)
    if (!p.battery && p.light) {
      p.light = false
      this.say('Light drained. Leave it off to recharge.')
    }
    if (this.joined.length) p.hp = Math.min(100, p.hp + dt * Math.min(2, 0.42 * this.joined.length))
    if (Math.floor(t / 18) !== Math.floor((t - dt) / 18)) this.cue('thunder')
    if (t >= this.next) {
      const ghost = Math.random() < 0.5 ? g : h
      this.relocate(ghost, (Math.random() - 0.5) * 1.35, 8 + Math.random() * 5)
      this.cue('static')
      this.next = t + 24 + Math.random() * 37
    }
    let scare = -1
    const distracted = this.lure && t < this.distracted
    for (const enemy of [h, g]) {
      const girl = enemy === g,
        d = range(enemy, p)
      if (d > 80) this.relocate(enemy, Math.random() * 6.28, 42)
      const target = distracted ? this.lure! : p
      const chasing = !distracted && d < (run ? 34 : p.crouch && !p.light ? 7 : 19)
      enemy.yaw = Math.atan2(target.x - enemy.x, target.z - enemy.z)
      const pace = chasing ? (girl ? 3.15 : 2.84) : distracted ? 3.8 : p.crouch && !p.light ? 0.26 : 1.05
      if (range(enemy, target) > 0.65) {
        enemy.x += dt * pace * Math.sin(enemy.yaw)
        enemy.z += dt * pace * Math.cos(enemy.yaw)
      }
      if (!girl) {
        h.state = chasing ? 'chase' : 'patrol'
        h.stride += dt * pace * 3
      }
      if (d < 12 && t >= this.warning) {
        this.warning = t + 8
        this.cue(girl ? 'whisper' : 'growl', enemy)
        if (this.joined.length)
          this.say('“' + (girl ? 'She’s close' : 'The doctor is coming') + '. Move!”', 1.7)
      }
      if (d < 1.65 && t >= this.delay && !distracted) {
        scare = girl ? 0 : 3
        this.delay = t + 7
        this.catches++
        p.hp -= girl ? 21 : 32
        this.cue(girl ? 'cry' : 'growl')
        this.cue('hit')
        if (p.hp <= 0) {
          p.hp = 100
          p.stamina = 100
          p.battery = 100
          this.say('The signal returns. You survived the blackout.', 4)
          this.delay = t + 13
        }
        this.relocate(h, 2.2, 42)
        this.relocate(g, -1.2, 36)
        this.save()
        break
      }
    }
    const altitude = (o: Point) =>
      T.MathUtils.lerp(ground(o.x, o.z), this.height, 1 - T.MathUtils.smoothstep(range(o, p), 1, 7))
    this.girlY = altitude(g)
    this.doctorY = altitude(h)
    return scare
  }
  radar() {
    const p = this.p
    ctx.resetTransform()
    ctx.clearRect(0, 0, 400, 400)
    ctx.save()
    ctx.beginPath()
    ctx.arc(200, 200, 198, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = '#031115ed'
    ctx.fillRect(0, 0, 400, 400)
    ctx.translate(200, 200)
    for (const a of this.land.places.values()) {
      const x = (a.x - p.x) * 3,
        z = (a.z - p.z) * 3
      ctx.fillStyle = ['#112923', '#302736', '#1c252e', '#20292a', '#142a29'][a.zone]
      ctx.fillRect(x - 71, z - 71, 142, 142)
      if (a.house) {
        ctx.fillStyle = '#657579'
        ctx.fillRect(x - 19.5, z - 16.5, 39, 33)
        ctx.fillStyle = '#13202a'
        ctx.fillRect(x - 16, z - 13, 32, 26)
        ctx.fillStyle = p.open.includes(a.id) ? '#69e7b0' : '#ffa864'
        ctx.fillRect(x - 4, z + 13, 8, 5)
        ctx.fillStyle = '#d2def0'
        for (let j = 0; j < 4; j++) ctx.fillRect(x + 8, z - 8 + j * 4, 6, 2)
      }
      if (a.zone === 1) {
        ctx.fillStyle = '#b5afbe'
        ctx.fillRect(x - 3, z - 13, 6, 26)
        ctx.fillRect(x - 10, z - 7, 20, 5)
      }
      if (a.zone === 3) {
        ctx.strokeStyle = '#738582'
        ctx.beginPath()
        ctx.moveTo(x - 14, z + 9)
        ctx.lineTo(x, z - 11)
        ctx.lineTo(x + 14, z + 9)
        ctx.stroke()
      }
    }
    for (const r of [60, 120, 180]) {
      ctx.strokeStyle = '#bbffff30'
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    function dot(at: Point, c: string, r: number) {
      const scale = Math.min(3, 176 / (range(p, at) || 1))
      ctx.fillStyle = ctx.shadowColor = c
      ctx.shadowBlur = 9
      ctx.beginPath()
      ctx.arc((at.x - p.x) * scale, (at.z - p.z) * scale, r, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const a of this.nearby) dot(a.person!, '#55ffac', 9)
    for (const s of this.team.squad) dot(s, '#87ecb4', 4)
    if (this.target) dot(this.target, '#ffcf51', 9)
    dot(this.ghost, '#73ceff', 10)
    dot(this.hunter, '#ff424f', 10)
    ctx.shadowBlur = 0
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 24px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('N', 0, -169)
    ctx.rotate(-p.yaw)
    ctx.beginPath()
    ctx.moveTo(0, -15)
    ctx.lineTo(11, 12)
    ctx.lineTo(0, 7)
    ctx.lineTo(-11, 12)
    ctx.fill()
    ctx.restore()
  }
}
