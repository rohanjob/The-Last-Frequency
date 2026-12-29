import { center, tier, lifts, missions, floorTargets } from './chapters'
export type Point = { x: number; z: number }
export type Block = Point & { w: number; d: number; kind: string; id: string }
export type Item = Point & { id: string; label: string; kind: string }
export const walls: Block[] = [],
  items: Item[] = []
function block(x: number, z: number, w: number, d: number, kind = 'wall', id = '') {
  walls.push({ x, z, w, d, kind, id })
}
function item(x: number, z: number, id: string, label: string, kind = id) {
  items.push({ x, z, id, label, kind })
}
function partition(x: number, z: number, length: number, side = false, id = '', name = '') {
  const piece = (off: number, n: number, kind = 'wall') =>
    block(
      x + (side ? 0 : off),
      z + (side ? off : 0),
      side ? 0.22 : n,
      side ? n : 0.22,
      kind,
      kind === 'door' ? id : '',
    )
  if (!id) return piece(0, length)
  const span = (length - 2.2) / 2
  piece(-(span / 2 + 1.1), span)
  piece(span / 2 + 1.1, span)
  if (id !== 'pass') {
    piece(0, 2.2, 'door')
    item(x, z, id, name, 'door')
  }
}
partition(0, 0, 20, false, 'entry', 'Main entrance')
partition(0, -8, 20, false, 'pass')
partition(0, -28, 20)
for (const s of [-1, 1]) {
  partition(10 * s, -14, 28, true)
  partition(2 * s, -13, 10, true, s < 0 ? 'ward' : 'office', s < 0 ? 'Ward A' : 'Records')
  partition(2 * s, -23, 10, true, s < 0 ? 'surgery' : 'isolation', s < 0 ? 'Theatre' : 'Observation')
  partition(6 * s, -18, 8, false, s < 0 ? 'link' : 'pass', s < 0 ? 'Sterile access' : '')
  block(5.7 * s, 10, 0.4, 20, 'limit')
}
block(0, 19, 12, 0.2, 'limit')
partition(40, 0, 16)
partition(40, -12, 16, false, 'seal', 'Laboratory')
partition(40, -22, 16, false, 'escape', 'Spillway')
for (const s of [-1, 1]) {
  partition(40 + 8 * s, -11, 22, true)
  block(40 + 4 * s, -28, 0.4, 12, 'limit')
}
block(40, -33, 8, 0.3, 'limit')
function prop(x: number, z: number, w: number, d: number, kind: string, id = '') {
  block(x, z, w, d, kind, id)
}
prop(-3, -4.6, 4, 1.15, 'desk')
item(-2.2, -4.07, 'radio', 'Tune receiver')
prop(6, -15.3, 3, 1.1, 'desk', 'drawer')
item(6, -14.74, 'drawer', 'Search desk drawer')
prop(7.6, -9.2, 2.5, 1.05, 'desk')
item(7.6, -9.7, 'log', 'Read intake book', 'note')
prop(-6, -15.7, 1.35, 0.9, 'table')
item(-6, -15.23, 'chart', 'Read Iris’s chart', 'note')
for (const x of [-8.6, -3.6, -6]) prop(x, -10, 1.12, 2.05, 'bed')
prop(-8.5, -16, 1.1, 2, 'bed')
prop(-6, -23, 1.2, 2.4, 'surgeryBed')
prop(-6, -26.6, 2.7, 0.9, 'table')
item(-6, -26.1, 'fuse', 'Take lift fuse')
prop(6, -25, 3, 0.9, 'desk')
item(6, -24.45, 'monitor', 'Review tape', 'screen')
item(0, -27.7, 'lift', 'Take lift to floor 2')
for (const [x, z] of [
  [4, -7.35],
  [-3.2, -17.35],
  [8.7, -17.35],
  [-8.6, -27.35],
  [3.5, -27.35],
  [34, -11.35],
  [46, -21.35],
]) {
  const id = 'locker' + x + '_' + z
  prop(x, z, 1.1, 0.86, 'locker', id)
  item(x, z + 0.46, id, 'Hide inside', 'locker')
}
for (const [x, z, kind] of [
  [-7, -5, 'cell'],
  [8, -13, 'med'],
  [4, -22, 'cell'],
  [36, -6, 'med'],
  [44, -15, 'cell'],
] as const) {
  const id = kind + x
  prop(x, z, 0.78, 0.64, 'table')
  item(x, z + 0.28, id, kind === 'cell' ? 'Take battery' : 'Take first aid', kind)
}
for (const [x, z] of [
  [-9, -3],
  [9, -3],
  [9.3, -20],
  [-9.3, -20],
  [33, -16],
  [47, -16],
  [36, -9],
  [44, -9],
])
  prop(x, z, 0.9, 2.6, 'shelf')
for (const [x, z] of [
  [37, -4],
  [43, -4],
  [36, -19],
  [44, -19],
])
  prop(x, z, 1.55, 1.55, 'tank')
item(47.7, -7, 'power', 'Throw circuit breaker')
prop(40, -18.5, 3.2, 1.1, 'desk')
item(40, -17.92, 'core', 'Tune neural array')
item(40, -32, 'end', 'Reach the relay')
for (const [n, location] of lifts.entries())
  if (n) item(location[0], location[1], 'lift' + n, 'Take lift to floor ' + (n + 2), 'lift')
for (const x of [80, 120, 160, 200]) {
  const out = x >= 160,
    w = out ? 16 : 9,
    d = out ? 41 : 20,
    k = out ? 'fence' : 'wing'
  for (const s of [-1, 1]) {
    block(x + s * w, -d / 2, 0.35, d, k)
    block(x, -d / 2 + (s * d) / 2, w * 2, 0.35, k)
  }
  const covers = out
    ? [
        [6, -6],
        [-7, -15],
        [9, -18],
        [-9, -26],
        [5, -34],
      ]
    : [
        [-7, -4],
        [7, -11],
        [-6, -18],
      ]
  for (const [dx, z] of covers) {
    const id = 'hide' + x + '_' + z
    prop(x + dx, z, 1.12, 0.94, 'locker', id)
    item(x + dx, z + 0.52, id, out ? 'Hide in shelter' : 'Hide inside', 'locker')
  }
  for (const [n, kind] of ['med', 'cell'].entries()) {
    const dx = n ? 3 : -3,
      z = out ? -20 : -10,
      id = kind + '_' + x
    prop(x + dx, z, 0.78, 0.64, 'table')
    item(x + dx, z + 0.28, id, kind === 'med' ? 'Take first aid' : 'Take battery', kind)
  }
  if (!out) {
    for (const dx of [-4.3, 4.3])
      for (const z of [-5, -14]) prop(x + dx, z, 1.6, 3.2, x === 80 ? 'scanner' : 'cabinet')
    for (const dx of [-7.6, 7.6]) prop(x + dx, -10.6, 1.1, 2.2, 'cabinet')
  } else {
    for (const [dx, z] of [
      [-5, -4],
      [4, -10],
      [-5, -11],
      [-8, -18],
      [6, -15],
      [9, -12],
      [-12, -25],
      [4, -22],
      [-5, -25],
      [9, -26],
      [-4, -32],
      [12, -34],
      [7, -37],
      [-9, -36],
    ]) {
      prop(x + dx, z, x === 160 ? 1.35 : 2.2, x === 160 ? 1.35 : 1.55, x === 160 ? 'trunk' : 'crypt')
    }
  }
}
missions.forEach(({ x, z, label }, s) => {
  prop(x, z, 0.98, 0.8, 'altar', 'm' + s)
  item(x, z + 0.4, 'm' + s, label, 'mission')
})
export const goals = [
  'Enter Halden Institute',
  'Search the desk in Records • east corridor',
  'Read Iris’s chart in Ward A • west corridor',
  'Tune the receiver at Reception',
  'Find the lift fuse at the back of Theatre • northwest',
  '',
  '',
  '',
  'Restore power • east wall of flooded basement',
  'Tune the laboratory array • north',
]
missions.forEach((m, n) => (goals[n] = m.label))
export function needsLift(p: State) {
  return p.stage < 10 && tier(p.x) < floorTargets[p.stage]
}
export function objective(p: State) {
  let id =
    ['entry', 'drawer', 'chart', 'radio', 'fuse', '', '', '', 'power', 'core'][p.stage] || 'm' + p.stage
  if (needsLift(p)) id = ['', 'lift', 'lift1', 'lift2'][tier(p.x)]
  if (p.stage === 10 && tier(p.x) === 4) id = 'end'
  return items.find((i) => i.id === id)!
}
export function goal(p: State) {
  return needsLift(p)
    ? 'Take the north lift to floor ' + (tier(p.x) + 1)
    : p.stage === 10 && tier(p.x) === 4
      ? 'Forest unlocked • run north through the spillway'
      : goals[p.stage]
}
export const range = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function area(p: Point) {
  if (p.x > 180) return 'Hollow Acre'
  if (p.x > 140) return 'Blackpine Forest'
  if (p.x > 100) return 'Archive vault'
  if (p.x > 60) return 'Diagnostic imaging'
  if (p.x > 20) return p.z < -22 ? 'Spillway' : p.z < -12 ? 'Neural laboratory' : 'Flooded basement'
  if (p.z > 0) return 'North approach'
  if (p.z > -8) return 'Reception'
  if (Math.abs(p.x) < 2) return 'Central corridor'
  return p.x < 0 ? (p.z > -18 ? 'Ward A' : 'Operating theatre') : p.z > -18 ? 'Records' : 'Observation'
}
export function fresh() {
  return {
    x: 0,
    z: 14,
    yaw: 0,
    pitch: 0,
    stage: 0,
    hp: 100,
    stamina: 100,
    battery: 96,
    cells: 1,
    med: 1,
    light: true,
    crouch: false,
    hidden: '',
    open: [] as string[],
    taken: [] as string[],
    time: 0,
    choice: '',
    steps: 0,
  }
}
export type State = ReturnType<typeof fresh>
// Partition collision by floor or outdoor area to keep the route search local.
const byArea = new Map<number, Block[]>()
export function indexWalls() {
  byArea.clear()
  for (const b of walls) {
    const key = center(b.x)
    if (!byArea.has(key)) byArea.set(key, [])
    byArea.get(key)!.push(b)
  }
}
indexWalls()
export function blocked(x: number, z: number, r: number, open: string[], vision = false, enemy = false) {
  for (const b of byArea.get(center(x)) || walls) {
    if (Math.abs(x - b.x) >= b.w / 2 + r || Math.abs(z - b.z) >= b.d / 2 + r) continue
    if (b.kind === 'door' && (open.includes(b.id) || (enemy && b.id !== 'seal' && b.id !== 'escape')))
      continue
    if (
      vision &&
      ![
        'wall',
        'door',
        'locker',
        'shelf',
        'tank',
        'cabinet',
        'wing',
        'scanner',
        'crypt',
        'trunk',
      ].includes(b.kind)
    )
      continue
    return true
  }
  return false
}
export function clear(a: Point, b: Point, open: string[], radius = 0, vision = true, enemy = false) {
  const n = Math.ceil(range(a, b) / 0.14)
  for (let i = 1; i < n; i++)
    if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, radius, open, vision, enemy))
      return false
  return true
}
export function move(p: Point, dx: number, dz: number, open: string[], r = 0.3) {
  const n = Math.ceil(Math.hypot(dx, dz) / 0.09)
  for (let i = 0; i < n; i++) {
    if (!blocked(p.x + dx / n, p.z, r, open)) p.x += dx / n
    if (!blocked(p.x, p.z + dz / n, r, open)) p.z += dz / n
  }
}
// Shared navigation grid for pursuit and route verification. Rebuilt on demand.
export function route(a: Point, b: Point, open: string[], enemy = true): Point[] {
  const radius = enemy ? 0.38 : 0.32
  const key = (p: Point) => Math.round(p.x * 2) + Math.round(p.z * 2) * 1024
  const at = (k: number) => ({ x: ((k + 512) & 1023) / 2 - 256, z: Math.round(k / 1024) / 2 })
  const q = [key(a)],
    prev = new Map([[q[0], q[0]]])
  let best = q[0],
    d = Infinity
  for (let j = 0; j < q.length && j < 6000; j++) {
    const k = q[j],
      dist = range(at(k), b)
    if (dist < d) {
      d = dist
      best = k
      if (d < 0.36) break
    }
    for (const delta of [1024, -1024, 1, -1]) {
      const v = k + delta
      if (prev.has(v)) continue
      const p = at(v)
      if (
        p.x < -11 ||
        p.x > 217 ||
        p.z > 19 ||
        p.z < -42 ||
        blocked(p.x, p.z, radius, open, false, enemy)
      )
        continue
      prev.set(v, k)
      q.push(v)
    }
  }
  const path = []
  while (best !== q[0]) {
    path.unshift(at(best))
    best = prev.get(best)!
  }
  return path
}
export function nearest(p: State) {
  let best: Item | undefined,
    score = Infinity
  for (const i of items) {
    if (i.id === 'escape' && p.stage >= 10 && p.open.includes(i.id)) continue
    if (p.taken.includes(i.id) || (i.kind === 'mission' && i.id !== 'm' + p.stage)) continue
    const d = range(p, i),
      dot = (-(i.x - p.x) * Math.sin(p.yaw) - (i.z - p.z) * Math.cos(p.yaw)) / (d || 1)
    if (
      d > (i.kind === 'lift' ? 3.25 : i.kind === 'door' ? 1.95 : 2.25) ||
      (dot < 0.42 && d > 0.82 && i.kind !== 'lift')
    )
      continue
    if (i.kind !== 'door' && !clear(p, i, p.open)) continue
    const v = d * (1.5 - dot)
    if (v < score) {
      score = v
      best = i
    }
  }
  return best
}
export type Cue = (kind: string, place?: Point) => void
export function doctorActive(p: State) {
  const c = center(p.x)
  return (c === 0 && p.stage >= 4) || c === 40 || (c === 200 && p.stage >= 27)
}
export class Hunter {
  x = -6
  z = -20
  yaw = Math.PI / 2
  state = 'dormant'
  goal: Point = { x: 0, z: -19 }
  path: Point[] = []
  memory = 0
  cool = 0
  repath = 0
  stride = 0
  patrol = 0
  grace = 0
  windup = 0
  reset(p: State) {
    Object.assign(this, new Hunter())
    if (p.x > 60) {
      this.x = center(p.x)
      this.z = p.z < -10 ? -2 : p.x > 140 ? -24 : -17
      this.yaw = this.z === -2 ? Math.PI : 0
      this.goal = { x: this.x, z: -9 }
    } else if (p.x > 20) {
      this.x = p.z < -10 ? 40 : 34
      this.z = p.z < -10 ? -3 : -7
      this.yaw = Math.PI / 2
      this.goal = { x: 40, z: -7 }
    } else if (p.stage === 5) {
      this.x = 6
      this.z = -13
    }
    this.grace = 3
  }
  noise(p: Point, time = 5) {
    if (this.state === 'chase' && this.memory > 2) return
    this.goal = { x: p.x, z: p.z }
    this.memory = time
    this.state = 'investigate'
    this.repath = 0
  }
  tick(p: State, dt: number, running: boolean, moving: boolean, cue: Cue) {
    if (!doctorActive(p)) {
      this.state = 'dormant'
      return
    }
    this.cool -= dt
    this.memory -= dt
    this.repath -= dt
    this.grace -= dt
    const d = range(this, p),
      angle = Math.atan2(p.x - this.x, p.z - this.z)
    const los = !p.hidden && clear(this, p, p.open)
    const sees =
      los &&
      d < (p.crouch && !p.light ? 4 : p.light ? 15 : 10) &&
      (Math.cos(angle - this.yaw) > 0.12 || d < 2.4 || (p.light && d < 5))
    const hears = !p.hidden && moving && d < (running ? 13 : p.crouch ? 1 : 4) * (los ? 1 : 0.56)
    if (
      this.grace <= 0 &&
      (sees || (((p.stage === 10 && p.x < 60) || p.stage === 19 || p.stage === 29) && !p.hidden))
    ) {
      if (this.state !== 'chase') cue('alarm', this)
      this.state = 'chase'
      this.memory = 3.8
      this.goal = { x: p.x, z: p.z }
    } else if (hears && this.grace <= 0 && this.state !== 'chase') this.noise(p)
    else if (this.memory <= 0) {
      if (this.state === 'chase' || this.state === 'investigate') {
        this.state = 'search'
        this.memory = 3
        this.repath = 0
      } else if (
        this.state !== 'patrol' ||
        range(this, this.goal) < 0.65 ||
        (!this.path.length && this.repath < -0.1 && !clear(this, this.goal, p.open, 0.39, false, true))
      ) {
        this.state = 'patrol'
        const x = center(p.x)
        const points =
          x >= 160
            ? [
                [x, -8],
                [x - 11, -13],
                [x + 8, -22],
                [x, -32],
                [x + 12, -13],
              ]
            : x >= 80
              ? [
                  [x, -9],
                  [x - 6, -13],
                  [x, -4],
                  [x + 6, -16],
                ]
              : x === 40
                ? [
                    [40, -14],
                    [46, -7],
                    [40, -4],
                    [34, -15],
                  ]
                : [
                    [0, -19],
                    [0, -6],
                    [5, -13],
                    [6, -21],
                    [0, -25],
                    [-6, -19],
                    [-5, -13],
                  ]
        const [px, z] = points[this.patrol++ % points.length]
        this.goal = { x: px, z }
        this.repath = 0
      }
    }
    if (this.windup > 0) {
      this.windup -= dt
      if (this.windup <= 0 && d < 1.35 && los) {
        p.hp = Math.max(0, p.hp - 34)
        cue('hit')
        move(p, Math.sin(angle) * 0.4, Math.cos(angle) * 0.4, p.open)
      }
      return
    }
    if (los && d < 1.1 && this.cool < 0 && this.grace <= 0) {
      this.windup = 0.45
      this.cool = 3.8
      cue('growl', this)
      return
    }
    const direct = clear(this, this.goal, p.open, 0.39, false, true)
    if (!direct && this.repath <= 0) {
      this.path = route(this, this.goal, p.open)
      this.repath = 0.63
    }
    if (direct) this.repath = 0
    while (this.path.length && range(this, this.path[0]) < 0.19) this.path.shift()
    const target = direct ? this.goal : this.path[0]
    if (d < 0.98 && los) {
      this.yaw +=
        Math.atan2(Math.sin(angle - this.yaw), Math.cos(angle - this.yaw)) * Math.min(1, dt * 10)
      return
    }
    if (!target || range(this, target) < 0.12) {
      this.yaw += dt * 1.4
      return
    }
    const dir = Math.atan2(target.x - this.x, target.z - this.z)
    this.yaw += Math.atan2(Math.sin(dir - this.yaw), Math.cos(dir - this.yaw)) * Math.min(1, dt * 7)
    const speed =
      this.state === 'chase' ? (p.stage >= 10 ? 3 : 2.78) : this.state === 'investigate' ? 1.85 : 1.06
    for (const i of items)
      if (
        i.kind === 'door' &&
        range(i, this) < 1.6 &&
        !p.open.includes(i.id) &&
        !['escape', 'seal'].includes(i.id)
      ) {
        p.open.push(i.id)
        cue('door', i)
      }
    move(this, (Math.sin(dir) * dt * speed) / 2, (Math.cos(dir) * dt * speed) / 2, p.open, 0.37)
    const old = this.stride
    this.stride += dt * speed * 3
    if (Math.floor(old / Math.PI) !== Math.floor(this.stride / Math.PI)) cue('drag', this)
  }
}
