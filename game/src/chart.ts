import { cell, district, ground, hash, natural, shore, size, tide } from './wilderness'
import type { Point } from './game'
import type { InfinityRun } from './infinity'

// Relief is sampled only on opening the map or crossing a radar cache boundary.
function relief(center: Point, width: number, height: number, scale: number) {
  const map = document.createElement('canvas')
  map.width = width
  map.height = height
  const ctx = map.getContext('2d')!
  const pixels = ctx.createImageData(width, height)
  const previous = new Float32Array(width)
  // Suppress individual level building foundations at regional scale.
  const overview = scale < 0.5
  for (let j = 0; j < height; j++) {
    const z = center.z + (j - height / 2) / scale
    let last = 0
    for (let i = 0; i < width; i++) {
      const x = center.x + (i - width / 2) / scale
      const coast = shore(x, z)
      const h = overview ? natural(x, z, coast) : ground(x, z)
      const slope = ((i ? h - last : 0) + (j ? h - previous[i] : 0)) * scale
      const contour = Math.floor(h / 6) !== Math.floor(previous[i] / 6)
      previous[i] = last = h
      const grain = hash(i, j) * 12 - 6
      const lighting = Math.min(35, Math.max(-29, 31 * slope)) + grain - (contour ? 15 : 0)
      const k = 4 * (j * width + i)
      const depth = Math.exp(Math.min(0, coast * 0.034))
      const foam = coast < 0 && Math.abs(coast % 15) < 1.6 ? 9 : 0
      const ridge = Math.min(1, Math.max(0, h / 60))
      const sand = Math.max(0, 1 - coast / 18)
      if (h < tide) {
        pixels.data[k] = 9 + depth * 15 + foam + grain * 0.26
        pixels.data[k + 1] = 25 + depth * 36 + foam + grain * 0.36
        pixels.data[k + 2] = 35 + depth * 36 + foam + grain * 0.44
      } else {
        pixels.data[k] = 48 + lighting + ridge * 83 + sand * 106
        pixels.data[k + 1] = 72 + lighting + ridge * 44 + sand * 76
        pixels.data[k + 2] = 62 + lighting + ridge * 26 + sand * 51
      }
      pixels.data[k + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-center.x, -center.z)
  const blocks = []
  for (
    let i = cell(center.x - width / 2 / scale) - 1;
    i <= cell(center.x + width / 2 / scale) + 1;
    i++
  )
    for (
      let j = cell(center.z - height / 2 / scale) - 1;
      j <= cell(center.z + height / 2 / scale) + 1;
      j++
    ) {
      const zone = district(i, j),
        x = i * size,
        z = j * size
      if (zone === 2 || zone === 4 || zone === 5) blocks.push({ x, z, zone })
      if (zone === 1 && (!overview || (i + j) % 3 === 0)) {
        ctx.fillStyle = '#29212d9c'
        ctx.beginPath()
        ctx.ellipse(x, z, 13, 14, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ccc3b1'
        ctx.fillRect(x - 1, z - 7, 2, 14)
        ctx.fillRect(x - 5, z - 3, 10, 2)
      }
    }
  for (const { x, z, zone } of blocks) {
    if (zone === 4) continue
    ctx.fillStyle = overview ? '#cbb68d78' : '#cbb68d90'
    ctx.fillRect(x - 24, z + 14, 48, overview ? 1.6 : 3)
    if (!overview || x % (3 * size) === 0) ctx.fillRect(x + 22, z - 24, overview ? 1.6 : 3, 48)
  }
  for (const { x, z, zone } of blocks) {
    if (overview && zone === 2) {
      ctx.fillStyle = '#b1a78699'
      ctx.fillRect(x - 6.5, z - 5.5, 13, 11)
      continue
    }
    ctx.fillStyle = zone === 5 ? '#c65147' : zone === 4 ? '#d09856' : '#a4a18d'
    ctx.fillRect(x - 6.5, z - 5.5, 13, 11)
    ctx.fillStyle = '#202b2b'
    ctx.fillRect(x - 5, z - 4, 10, 8)
    if (zone === 5) {
      ctx.fillStyle = '#ff897b'
      ctx.fillRect(x - 2, z - 7, 4, 14)
      ctx.fillRect(x - 7, z - 2, 14, 4)
    }
  }
  return map
}

export class RadarTerrain {
  private image?: HTMLCanvasElement
  private x = 0
  private z = 0
  draw(ctx: CanvasRenderingContext2D, p: Point) {
    if (!this.image || Math.abs(p.x - this.x) > 28 || Math.abs(p.z - this.z) > 28) {
      this.x = p.x
      this.z = p.z
      this.image = relief(p, 200, 200, 1)
    }
    ctx.globalAlpha = 0.62
    ctx.drawImage(this.image, (this.x - p.x) * 3 - 300, (this.z - p.z) * 3 - 300, 600, 600)
    ctx.globalAlpha = 1
  }
}

export function atlas(run: InfinityRun, canvas: HTMLCanvasElement, resume: () => void) {
  const c = canvas.getContext('2d')!,
    w = canvas.width,
    h = canvas.height
  let zoom = 0
  const scales = [0.69, 1.8, 4.5]
  const player = run.p
  function draw() {
    const scale = scales[zoom]
    const x = (a: number) => w / 2 + (a - player.x) * scale
    const z = (b: number) => h / 2 + (b - player.z) * scale
    c.drawImage(relief(player, w / 2, h / 2, scale / 2), 0, 0, w, h)
    c.save()
    c.lineWidth = 1
    c.strokeStyle = '#deeace18'
    c.beginPath()
    const interval = zoom === 0 ? 200 : zoom === 1 ? 100 : 50
    for (let i = -6; i <= 6; i++) {
      const a = x((Math.round(player.x / interval) + i) * interval),
        b = z((Math.round(player.z / interval) + i) * interval)
      c.moveTo(a, 0)
      c.lineTo(a, h)
      c.moveTo(0, b)
      c.lineTo(w, b)
    }
    c.stroke()
    c.textAlign = 'center'
    c.lineJoin = 'round'
    const title = (name: string, a: number, b: number, color = '#ebe2c7') => {
      c.lineWidth = 5
      c.strokeStyle = '#091719c9'
      c.fillStyle = color
      c.strokeText(name, a, b)
      c.fillText(name, a, b)
    }
    c.font = 'bold 17px monospace'
    const landmarks: [string, number, number][] = [
      ['B L A C K P I N E', -142, -123],
      ['HOLLOW ACRE', -92, 0],
      ['W I D O W   R I D G E', 0, 151],
      ['ASHFORD', 245, -57],
      ['ST. AGNES', 144, 0],
      ['HALDEN', 0, 0],
      ['WEST BANK', -368, 119],
    ]
    const occupied: { x: number; z: number; r: number }[] = []
    for (const [label, a, b] of landmarks) {
      const u = x(a),
        v = z(b) + (label === 'HALDEN' ? (zoom === 0 ? 58 : -24) : -18),
        r = c.measureText(label).width / 2
      if (
        u < r + 12 ||
        u > w - r - 12 ||
        v < 30 ||
        v > h - 30 ||
        (Math.abs(v - h / 2) < 24 && Math.abs(u - w / 2) < r + 24)
      )
        continue
      if (occupied.some((o) => Math.abs(o.z - v) < 25 && Math.abs(o.x - u) < r + o.r + 8)) continue
      occupied.push({ x: u, z: v, r })
      title(label, u, v, label === 'ST. AGNES' ? '#ffab96' : '#e5dabe')
    }
    c.font = '16px monospace'
    title('N', w - 40, 32)
    c.fillStyle = '#f0e4bc'
    c.beginPath()
    c.moveTo(w - 40, 40)
    c.lineTo(w - 31, 70)
    c.lineTo(w - 40, 63)
    c.lineTo(w - 49, 70)
    c.fill()
    const length = interval * scale
    title(interval + ' m', w - 32 - length / 2, h - 30)
    c.fillRect(w - 32 - length, h - 21, length, 3)
    const dot = (p: Point, color: string, r: number) => {
      c.beginPath()
      c.arc(x(p.x), z(p.z), r, 0, 2 * Math.PI)
      c.fillStyle = color
      c.strokeStyle = '#081415'
      c.lineWidth = 2
      c.stroke()
      c.fill()
    }
    if (run.target) {
      c.strokeStyle = '#ffd677'
      c.lineWidth = 2
      c.setLineDash([5, 6])
      c.beginPath()
      c.moveTo(w / 2, h / 2)
      c.lineTo(x(run.target.x), z(run.target.z))
      c.stroke()
      c.setLineDash([])
      dot(run.target, '#ffcb56', 8)
    }
    for (const v of run.vehicles) if (v !== run.ride) dot(v.pos, v.bike ? '#e495ff' : '#64f1ff', 5)
    for (const s of run.nearby) dot(s.person!, '#53efaf', 5)
    dot(run.hunter, '#ff424f', 6)
    dot(run.ghost, '#73ceff', 6)
    if (run.watcher) dot(run.watcher, '#ff86ac', 6)
    c.translate(w / 2, h / 2)
    c.rotate(-player.yaw)
    c.fillStyle = 'white'
    c.strokeStyle = '#122220'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(0, -11)
    c.lineTo(7, 8)
    c.lineTo(0, 5)
    c.lineTo(-7, 8)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
  }
  canvas.onclick = (e) => {
    const rect = canvas.getBoundingClientRect()
    run.target = {
      x: player.x + (((e.clientX - rect.left) / rect.width - 0.5) * w) / scales[zoom],
      z: player.z + (((e.clientY - rect.top) / rect.height - 0.5) * h) / scales[zoom],
    }
    run.save()
    resume()
  }
  const button = document.getElementById('magnify')!
  button.onclick = () => {
    zoom = (zoom + 1) % scales.length
    button.textContent = ['Zoom in +', 'Street view +', 'Zoom out −'][zoom]
    draw()
  }
  draw()
}
