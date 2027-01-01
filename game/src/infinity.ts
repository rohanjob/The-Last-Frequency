import * as T from 'three'
import { fresh, range, type State, type Cue, type Hunter, type Point } from './game'
import {
  Wilderness,
  ground,
  district,
  districts,
  storey,
  size,
  tide,
  shore,
  type Place,
} from './wilderness'
import { RadarTerrain, atlas } from './chart'
import { Travellers, nameOf } from './travellers'
import type { Spirit } from './spirits'
import type { Lamp } from './world'
import { Vehicle, fleet, type Parking } from './vehicles'
import { partitions } from './decay'

const key = 'halden.infinity.1'
type Save = {
  p: State
  high: boolean
  distance: number
  joined: string[]
  catches: number
  target?: Point
  parking?: Parking[]
  seat?: number
  haunt?: number
}
const distance = (m: number) => (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km')
const radar = document.getElementById('map') as HTMLCanvasElement
const ctx = radar.getContext('2d')!
export class InfinityRun {
  vehicles: Vehicle[]
  ride?: Vehicle
  haunt = 0
  private apparition = -1
  private scareAt = 0
  private roadAt = 0
  watcher?: Point & {
    y: number
    start: number
    stare: number
    away: number
    rushing: boolean
    inside: boolean
  }
  private watchAt = 0
  private lastHall = ''
  private nextKnock = 0
  private firstTrail = true
  get flooded() {
    return this.height < tide
  }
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
    this.vehicles = fleet.map((_, i) => new Vehicle(i, data?.parking?.[i]))
    this.ride = this.vehicles[data?.seat ?? -1]
    this.haunt = data?.haunt ?? 0
    this.roadAt = this.travelled + 115
    for (const v of this.vehicles) this.root.add(v.root)
    this.root.add(land.root, this.team.root)
    land.stream(this.p, this.p.open)
    this.active = land.at(this.p)
    if (!this.active.house) this.high = false
    this.height = this.floor()
    this.relocate(hunter, 1.98, 42)
    this.relocate(this.ghost, -1.44, 31)
    this.next = this.p.time + 15
    this.watchAt = this.p.time + 7
    this.warning = this.p.time + 5
    this.lastSave = this.p.time
    this.refresh(false)
    this.save()
  }
  dispose() {
    for (const v of this.vehicles) v.dispose()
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
      parking: this.vehicles.map((v) => v.pos),
      seat: this.ride?.id,
      haunt: this.haunt,
    }
    localStorage.setItem(key, JSON.stringify(data))
    this.lastSave = this.p.time
  }
  private relocate(body: Point, angle: number, d: number) {
    body.x = this.p.x - Math.sin(this.p.yaw + angle) * d
    body.z = this.p.z - Math.cos(this.p.yaw + angle) * d
  }
  get label() {
    if (this.flooded) return 'The Drowned Reach'
    return districts[this.active.zone] + (this.indoor ? (this.high ? ' • 2F' : ' • 1F') : '')
  }
  get location() {
    if (this.ride)
      return (
        this.ride.name +
        '  /  ' +
        Math.round(Math.abs(this.ride.speed) * 3.6) +
        ' km/h  /  ' +
        this.label
      )
    return '∞   /   ' + this.label + '   /   ' + distance(this.travelled)
  }
  get objective() {
    if (this.ride)
      return (
        'W / S  Go • reverse   A / D  Steer   Space  Brake' +
        (this.target ? '   ◆ ' + distance(range(this.p, this.target)) : '')
      )
    if (this.active.zone === 5)
      return [
        'Find the patient register on the ground floor',
        'Search the upstairs desk for the last tape',
        'Ward cleared • leave before the doctor returns',
      ][this.haunt]
    if (this.target)
      return 'Beacon • ' + distance(range(this.p, this.target)) + '   /   Tab to change'
    if (this.indoor && this.p.taken.includes(this.cache))
      return 'Supplies collected • use the east stairs to change floors'
    if (this.indoor)
      return this.high
        ? 'Search the desk for supplies • stairs on the east side'
        : 'East stairs lead upstairs • supplies on the west desk'
    return this.nearby[0] && range(this.p, this.nearby[0].person!) < 18
      ? 'Green signal • meet ' + nameOf(this.nearby[0])
      : 'Tab • map, vehicles and abandoned hospital'
  }
  private radarTerrain = new RadarTerrain()
  atlas(canvas: HTMLCanvasElement, resume: () => void) {
    atlas(this, canvas, resume)
  }
  route(zone: number) {
    if (zone >= 6) {
      const vehicle = this.vehicles
        .filter((v) => v.bike === (zone === 7) && v !== this.ride)
        .sort((a, b) => range(a.pos, this.p) - range(b.pos, this.p))[0]
      this.target = { x: vehicle.pos.x, z: vehicle.pos.z }
      return
    }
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
          if (district(x / size, z / size) !== zone || shore(x, z) < 15) continue
          const away = range(this.p, { x, z })
          if (away < d && (away > 18 || zone === 5)) {
            this.target = { x, z: z + ([2, 4, 5].includes(zone) ? 7 : 0) }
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
    const a = this.land.at({ x, z })
    if (!a) return false
    const radius = this.ride && !this.ride.bike ? 0.93 : 0.26
    if (
      this.ride &&
      a.house &&
      Math.abs(x - a.x) < 6.65 + radius &&
      Math.abs(z - a.z) < 5.65 + radius
    )
      return false
    for (const v of this.vehicles) {
      if (v === this.ride) continue
      const dx = x - v.pos.x,
        dz = z - v.pos.z
      const across = dx * Math.cos(v.pos.yaw) - dz * Math.sin(v.pos.yaw)
      const along = dx * Math.sin(v.pos.yaw) + dz * Math.cos(v.pos.yaw)
      if (
        Math.abs(across) < (v.bike ? 0.24 : 0.95) + radius &&
        Math.abs(along) < (v.bike ? 0.85 : 2.12) + radius
      )
        return false
    }
    // A saved position from an older build can overlap newly placed scenery.
    for (const o of a.obstacles) {
      const d = (x - o.x) ** 2 + (z - o.z) ** 2
      if (
        d < (o.r + radius) ** 2 &&
        (this.ride || d <= (this.p.x - o.x) ** 2 + (this.p.z - o.z) ** 2)
      )
        return false
    }
    if (!a.house) return true
    x -= a.x
    z -= a.z
    if (Math.abs(Math.abs(x) - 6.5) < 0.38 && Math.abs(z) < 5.86) return false
    if (Math.abs(x) < 6.8) {
      if (Math.abs(z + 5.5) < 0.38) return false
      if (
        Math.abs(z - 5.5) < 0.38 &&
        (this.high || Math.abs(x) > 0.78 || !this.p.open.includes(a.id))
      )
        return false
    }
    if (Math.abs(x + 3) < 1.55 && Math.abs(z + 2) < 0.88) return false
    for (const wall of partitions) {
      const distance = (px: number, pz: number) =>
        Math.hypot(px - wall.x, pz - T.MathUtils.clamp(pz, wall.from, wall.to))
      const d = distance(x, z)
      if (d < 0.35 && d <= distance(this.p.x - a.x, this.p.z - a.z)) return false
    }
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
    if (a.house && p.x - a.x > 3.32 && p.x - a.x < 6.5 && Math.abs(p.z - a.z) < 3)
      this.high = p.z < a.z
    this.travelled += Math.hypot(p.x - oldX, p.z - oldZ)
    this.land.stream(p, p.open)
    this.active = this.land.at(p)
  }
  private get cache() {
    return this.active.id + (this.high ? ':2' : ':1')
  }
  private get parked() {
    if (this.indoor) return
    return this.vehicles
      .filter((v) => range(v.pos, this.p) < (v.bike ? 1.95 : 2.98))
      .sort((a, b) => range(this.p, a.pos) - range(this.p, b.pos))[0]
  }
  drive(dt: number, gas: number, turn: number, brake: boolean) {
    const v = this.ride!
    const p = this.p
    const power = v.bike ? 5 : 10
    v.steer = T.MathUtils.damp(v.steer, -turn, 8, dt)
    const resist = brake ? 24 : !gas ? (v.bike ? 1.4 : 3) : 0
    let speed =
      v.speed +
      dt * (gas * power - Math.sin(v.pitch) * (v.bike ? 6 : 3) * Math.min(1, Math.abs(v.speed)))
    speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - dt * resist)
    v.speed = T.MathUtils.clamp(speed, -v.limit * 0.32, v.limit)
    const yaw = p.yaw + v.steer * dt * (v.bike ? 1.95 : 1.52) * Math.tanh(v.speed * 0.44)
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      dist = v.speed * dt
    const x = p.x - s * dist,
      z = p.z - c * dist
    const axle = v.bike ? 0.48 : 1.23
    if ([0, axle, -axle].every((l) => this.permitted(x + l * s, z + l * c))) {
      p.x = x
      p.z = z
      p.yaw = yaw
      this.travelled += Math.abs(dist)
      v.pos = { x, z, yaw }
      v.align(dist)
      this.land.stream(p, p.open)
      this.active = this.land.at(p)
    } else {
      if (Math.abs(v.speed) > 4) this.cue('clang')
      v.speed = 0
    }
    if (this.travelled > this.roadAt && Math.abs(v.speed) > 6) {
      this.roadAt = this.travelled + 180 + Math.random() * 240
      this.relocate(this.ghost, 0, 13)
      this.cue('whisper', this.ghost)
      this.startScare(1, 0.82)
    }
  }
  private startScare(kind: number, delay: number) {
    this.watcher = undefined
    this.watchAt = this.p.time + 12
    this.apparition = kind
    this.scareAt = this.p.time + delay
    this.delay = Math.max(this.delay, this.scareAt + 3)
  }
  private watch(dt: number) {
    const p = this.p,
      t = p.time,
      a = this.active
    if (this.ride || this.apparition >= 0 || t < this.distracted || t < this.delay) {
      if (this.watcher) this.watchAt = t + 12
      this.watcher = undefined
      return false
    }
    const hall = this.indoor && Math.abs(p.x - a.x) < 1.16 && Math.abs(p.z - a.z) > 2.6
    const firstHall = hall && this.lastHall !== this.cache
    const trail = !this.indoor && (a.zone === 0 || a.zone === 1 || a.zone === 3)
    if (
      !this.watcher &&
      (firstHall ||
        (trail && (this.firstTrail || t >= this.watchAt)) ||
        (hall && t >= this.watchAt))
    ) {
      let x = a.x,
        z = a.z + (p.z > a.z ? -3.91 : 3.91)
      if (trail) {
        const distance = this.firstTrail ? 12 : 11 + Math.random() * 4,
          angle = p.yaw + (this.firstTrail ? 0.055 : (Math.random() - 0.5) * 0.34)
        x = p.x - Math.sin(angle) * distance
        z = p.z - Math.cos(angle) * distance
        for (let k = 1; k <= 10; k++) {
          const pt = { x: p.x + ((x - p.x) * k) / 10, z: p.z + ((z - p.z) * k) / 10 }
          const place = this.land.at(pt)
          if (
            (place.house && Math.abs(pt.x - place.x) < 7 && Math.abs(pt.z - place.z) < 6) ||
            place.obstacles.some((o) => range(pt, o) < o.r + 0.32) ||
            ground(pt.x, pt.z) > this.height + ((ground(x, z) - this.height) * k) / 10 + 0.9
          )
            return false
        }
        this.firstTrail = false
      } else this.lastHall = this.cache
      this.watcher = {
        x,
        z,
        y: hall ? this.height : ground(x, z),
        start: t,
        stare: 0,
        away: 0,
        rushing: false,
        inside: this.indoor,
      }
      this.nextKnock = t + 0.94
      this.cue('rap', this.watcher)
      this.watchAt = t + 24 + Math.random() * 28
    }
    const w = this.watcher
    if (!w) return false
    const d = range(w, p),
      age = t - w.start
    const gaze =
      ((p.x - w.x) * Math.sin(p.yaw) + (p.z - w.z) * Math.cos(p.yaw)) * Math.cos(p.pitch) +
      (w.y - this.height) * Math.sin(p.pitch)
    const watching = gaze > Math.hypot(d, w.y - this.height) * 0.89
    if (t >= this.nextKnock) {
      this.cue('whisper', w)
      this.nextKnock = Infinity
    }
    if (watching) {
      w.away = 0
      w.stare += dt
    } else w.away += dt
    if (
      w.away > 0.52 ||
      age > 5.5 ||
      w.inside !== this.indoor ||
      (w.inside && Math.abs(p.x - a.x) > 1.27)
    ) {
      this.watcher = undefined
      this.cue('static', w)
    } else if (w.rushing) {
      const stride = Math.min(1, (dt * 24) / Math.max(d, 0.01))
      w.x += (p.x - w.x) * stride
      w.z += (p.z - w.z) * stride
      w.y += (this.height - w.y) * stride
      if (d < 1.45) {
        this.watcher = undefined
        if (!watching) return false
        this.cue('hit')
        this.cue('tear')
        this.delay = t + 3.5
        return true
      }
    } else if (watching && (w.stare > 1.75 || d < 3.8)) {
      w.rushing = true
      this.cue('static')
    }
    return false
  }
  get action() {
    const p = this.p,
      a = this.active
    if (this.ride)
      return Math.abs(this.ride.speed) > 1 ? 'Brake to exit' : 'Leave ' + this.ride.name
    const vehicle = this.parked
    if (vehicle) return (vehicle.bike ? 'Ride ' : 'Drive ') + vehicle.name
    if (this.nearby[0] && range(this.nearby[0].person!, p) < 2.8)
      return 'Recruit ' + nameOf(this.nearby[0])
    if (!a.house) return ''
    if (!this.high && Math.hypot(p.x - a.x, p.z - a.z - 5.5) < 2.5)
      return p.open.includes(a.id) ? 'Close door' : 'Open door'
    if (a.zone === 5 && range(p, a.supply) < 2.25 && this.haunt < 2)
      return this.high
        ? this.haunt
          ? 'Play the tape'
          : 'Find the register downstairs'
        : 'Read patient register'
    if (range(p, a.supply) < 2.25 && !p.taken.includes(this.cache)) return 'Collect supplies'
    return ''
  }
  use() {
    const p = this.p,
      a = this.active,
      action = this.action
    if (!action) return
    if (this.ride) {
      const ride = this.ride
      if (Math.abs(ride.speed) > 1) {
        this.say('Hold Space to stop first.', 1.5)
        return
      }
      this.ride = undefined
      for (const angle of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
        const d = ride.bike ? 1.3 : Math.abs(Math.cos(angle)) < 0.5 ? 2.68 : 1.59
        const x = p.x + Math.cos(p.yaw + angle) * d,
          z = p.z - Math.sin(p.yaw + angle) * d
        const site = this.land.at({ x, z })
        if (
          !this.permitted(x, z) ||
          (site.house && Math.abs(x - site.x) < 6.9 && Math.abs(z - site.z) < 5.95)
        )
          continue
        Object.assign(p, { x, z, pitch: -0.08 })
        ride.speed = 0
        this.land.stream(p, p.open)
        this.active = this.land.at(p)
        this.refresh(false)
        this.save()
        this.cue('click')
        return
      }
      this.ride = ride
      this.say('Move to a clear spot to exit.')
      return
    } else if (this.parked) {
      this.ride = this.parked
      Object.assign(p, this.ride.pos, { pitch: -0.09, crouch: false })
      this.active = this.land.at(p)
      this.cue('click')
      this.refresh(false)
      this.say('W to go • A / D to steer • Space to brake • E to exit', 3)
    } else if (action.startsWith('Recruit')) {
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
      } else {
        p.open.push(a.id)
        if (a.zone === 5 && !p.taken.includes(a.id + ':alarm')) {
          p.taken.push(a.id + ':alarm')
          this.cue('whisper')
          this.startScare(3, 1.35)
        }
      }
      this.cue('door')
    } else if (a.zone === 5 && this.haunt < 2) {
      if (!this.high) {
        this.haunt = 1
        this.say('The register lists your name. A tape is playing upstairs.')
        this.cue('static')
      } else if (this.haunt === 1) {
        this.haunt = 2
        p.cells += 3
        p.med++
        this.cue('bell')
        this.startScare(2, 1.6)
        this.say('“You were never discharged.”  +3 batteries • +1 first aid')
      } else this.say('The recorder needs the patient number from downstairs.')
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
    if (walk && !this.ride) this.move(-Math.sin(angle) * speed * dt, -Math.cos(angle) * speed * dt)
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
    if (t >= this.next && !this.watcher && t >= this.delay) {
      const ghost = Math.random() < 0.5 ? g : h
      this.relocate(ghost, (Math.random() - 0.5) * 1.35, 8 + Math.random() * 5)
      this.cue('static')
      this.next = t + 24 + Math.random() * 37
    }
    let scare = this.watch(dt) ? 4 : -1
    if (this.apparition >= 0 && t >= this.scareAt) {
      scare = this.apparition
      this.apparition = -1
      this.cue('hit')
      this.cue(scare === 3 ? 'growl' : 'cry')
    }
    const distracted = this.lure && t < this.distracted
    for (const enemy of [h, g]) {
      const girl = enemy === g,
        d = range(enemy, p)
      if (d > 80) this.relocate(enemy, Math.random() * 6.28, 42)
      const target = distracted ? this.lure! : p
      const chasing = !distracted && d < (run ? 34 : p.crouch && !p.light ? 7 : 19)
      enemy.yaw = Math.atan2(target.x - enemy.x, target.z - enemy.z)
      const pace = chasing
        ? girl
          ? 3.15
          : 2.84
        : distracted
          ? 3.8
          : p.crouch && !p.light
            ? 0.26
            : 1.05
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
        this.watcher = undefined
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
    this.radarTerrain.draw(ctx, p)
    for (const a of this.land.places.values()) {
      const x = (a.x - p.x) * 3,
        z = (a.z - p.z) * 3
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
    for (const v of this.vehicles)
      if (v !== this.ride && range(v.pos, p) < 62) dot(v.pos, v.bike ? '#e495ff' : '#64f1ff', 8)
    for (const a of this.nearby) dot(a.person!, '#55ffac', 9)
    for (const s of this.team.squad) dot(s, '#87ecb4', 4)
    if (this.target) dot(this.target, '#ffcf51', 9)
    dot(this.ghost, '#73ceff', 10)
    dot(this.hunter, '#ff424f', 10)
    if (this.watcher) dot(this.watcher, '#ff86ac', 10)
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
