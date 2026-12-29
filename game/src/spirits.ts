import {
  doctorActive,
  clear,
  items,
  objective,
  range,
  walls,
  move,
  blocked,
  type Cue,
  type State,
  type Hunter,
  type Point,
} from './game'
import { center } from './chapters'
export type Spirit = Point & { life: number; yaw: number; kind: number; delay: number }
export function spawn(p: State) {
  const c = center(p.x),
    out = c >= 160
  const roster =
    c === 200 && p.stage >= 27
      ? [0, 1, 2]
      : doctorActive(p)
        ? []
        : [c === 160 ? 2 : c === 80 || c === 200 ? 1 : 0]
  return roster.map((kind) => {
    const x =
      c +
      (kind === 0
        ? c === 120
          ? 2.4
          : c === 80
            ? -2
            : c === 0 && p.stage === 2
              ? 9.27
              : 0
        : (kind === 1 ? -1 : 1) * (out ? 10 : 4))
    const z =
      kind === 0
        ? c === 0 && p.stage === 2
          ? -11
          : p.z < -12
            ? -5
            : -16
        : kind === 1
          ? out
            ? -28
            : -10
          : -12
    return { x, z, life: 1, yaw: 0, kind, delay: 4 + kind }
  })
}
export function haunt(ghosts: Spirit[], p: State, dt: number, cue: Cue) {
  const c = center(p.x)
  for (const g of ghosts) {
    const d = range(p, g),
      girl = !g.kind
    g.delay -= dt
    if (g.life <= 0) {
      g.life += dt
      if (g.life >= 0) {
        g.life = 1
        g.x = c
        g.z = p.z < -10 ? -4 : -16
        g.delay = 3
      }
      continue
    }
    const active = !p.hidden && d < (girl ? 28 : g.kind === 1 ? (p.light ? 15 : 5) : p.crouch ? 5 : 13)
    const tx = active ? p.x : c + Math.sin(p.time * 0.21 + g.kind * 2.6) * (c >= 160 ? 12 : 5)
    const tz = active
      ? p.z
      : -(c >= 160 ? 20 : 10) + Math.cos(p.time * 0.18 + g.kind) * (c >= 160 ? 15 : 6)
    g.yaw = Math.atan2(tx - g.x, tz - g.z)
    const speed = active ? (girl ? 1.18 : g.kind === 1 ? 1.54 : 1.73) : 0.82
    // Phantoms can pass through walls. Only the doctor uses doorways.
    if (g.delay <= 0 || !active) {
      g.x += (Math.sin(g.yaw) * dt * speed) / 2
      g.z += (Math.cos(g.yaw) * dt * speed) / 2
    }
    if (active && d < 0.68 && g.delay <= 0 && clear(g, p, p.open)) {
      if (girl) {
        p.battery = Math.max(0, p.battery - 9)
        p.light = false
        cue('cry', g)
      } else {
        p.hp = Math.max(0, p.hp - 17)
        cue('hit', g)
      }
      g.life = -8
      g.delay = 4
    }
  }
}
const radar = document.getElementById('map') as HTMLCanvasElement,
  ctx = radar.getContext('2d')!
export function map(p: State, h: Hunter, spirits: Spirit[]) {
  const c = center(p.x),
    out = c >= 160
  ctx.resetTransform()
  ctx.clearRect(0, 0, 400, 400)
  ctx.save()
  ctx.beginPath()
  ctx.arc(200, 200, 196, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = '#061115da'
  ctx.fillRect(0, 0, 400, 400)
  const scale = out ? 10 : 14
  ctx.translate(200, 200)
  ctx.scale(scale, scale)
  ctx.translate(-p.x, -p.z)
  ctx.strokeStyle = '#9cbbbb21'
  ctx.lineWidth = 0.07
  for (let i = -8; i <= 8; i++) for (let j = -10; j <= 5; j++) ctx.strokeRect(c + i * 5, j * 5, 5, 5)
  for (const b of walls) {
    if (Math.abs(p.x - b.x) > 22 || Math.abs(p.z - b.z) > 30) continue
    if (b.kind === 'door' && p.open.includes(b.id)) continue
    ctx.fillStyle =
      b.kind === 'door'
        ? '#ca9574'
        : b.kind === 'locker'
          ? '#71f595'
          : ['wall', 'wing', 'limit', 'fence'].includes(b.kind)
            ? '#b6c6c9'
            : '#506366'
    ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, Math.max(b.w, 0.29), Math.max(b.d, 0.29))
  }
  function dot(at: Point, color: string, r: number, square = false) {
    const dx = at.x - p.x,
      dz = at.z - p.z,
      k = Math.min(1, 176 / scale / (range(p, at) || 1))
    ctx.save()
    ctx.translate(p.x + dx * k, p.z + dz * k)
    ctx.fillStyle = color
    ctx.shadowBlur = 9
    ctx.shadowColor = color
    if (square) {
      ctx.rotate(Math.PI / 4)
      ctx.fillRect(-r / scale, -r / scale, (r * 2) / scale, (r * 2) / scale)
    } else {
      ctx.beginPath()
      ctx.arc(0, 0, r / scale, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  for (const i of items) if (i.kind === 'locker' && range(i, p) < 170 / scale) dot(i, '#6dff9e', 5, true)
  dot(objective(p), '#ffcc62', 10, true)
  if (h.state !== 'dormant') dot(h, '#ff4039', 11)
  for (const g of spirits) if (g.life > 0) dot(g, !g.kind ? '#79dfff' : '#e294ff', 9)
  ctx.restore()
  ctx.save()
  ctx.translate(200, 200)
  ctx.rotate(-p.yaw)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.lineTo(12, 13)
  ctx.lineTo(0, 8)
  ctx.lineTo(-12, 13)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 24px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('N', 200, 31)
}
