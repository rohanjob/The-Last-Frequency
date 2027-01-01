import * as T from 'three'
import type { InfinityRun } from './infinity'

// A folded shroud and a hollow, fractured porcelain face. The surface and
// sculpt use the same coordinates so the sockets stay aligned as it turns.
function porcelain() {
  const g = new T.SphereGeometry(1, 144, 104)
  const p = g.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.abs(x)
    const socket = Math.hypot((a - 0.39) / 0.29, (y - 0.135 + 0.077 * x) / 0.19)
    const mouth = Math.hypot(x / 0.367, (y + 0.485) / 0.36)
    const nose = Math.exp(-55 * x * x - 27 * (y + 0.058) ** 2)
    const cheek = Math.exp(-25 * (a - 0.57) ** 2 - 40 * (y + 0.11) ** 2)
    const brow = Math.exp(-44 * (y - 0.35 + 0.09 * a) ** 2 - 10 * (a - 0.41) ** 2)
    const ridge = Math.exp(-65 * (mouth - 1) ** 2)
    const hole = 1 - T.MathUtils.smoothstep(mouth, 0.62, 1)
    let d = z,
      shade = 0.89 + 0.07 * Math.sin(x * 45 + y * 53) * Math.cos(y * 122)
    if (z > 0) {
      d +=
        z *
        (0.245 * nose +
          0.107 * cheek +
          0.13 * brow +
          0.085 * ridge -
          0.25 * Math.exp(-socket * socket) -
          0.49 * hole)
      const stain =
        Math.exp(-100 * (a - 0.38 + 0.022 * Math.sin(21 * y)) ** 2) * Math.exp(-6 * (y + 0.2) ** 2)
      shade *=
        T.MathUtils.smoothstep(socket, 0.67, 1.5) *
        T.MathUtils.smoothstep(mouth, 0.8, 1.18) *
        (0.99 - 0.72 * stain)
      shade *= 1 - 0.93 * Math.exp(-700 * (a - 0.087) ** 2 - 1500 * (y + 0.126) ** 2)
    }
    colors.push(shade, shade * 0.94, shade * 0.81)
    p.setXYZ(i, 0.149 * x * (1 + 0.24 * Math.min(y, 0)), 0.218 * y, 0.165 * d)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const cv = document.createElement('canvas')
  cv.width = 1024
  cv.height = 512
  const pen = cv.getContext('2d')!
  const pixels = pen.createImageData(cv.width, cv.height)
  let seed = 2143
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = (i / 4) % 1024,
      y = Math.floor(i / 4096)
    const c =
      189 +
      46 * rand() +
      17 * Math.sin(x * 0.077 + y * 0.031) * Math.cos(y * 0.13 + Math.sin(x * 0.17))
    pixels.data.set([c, c, c, 255], i)
  }
  pen.putImageData(pixels, 0, 0)
  function crack(x: number, y: number, a: number, n: number, width: number) {
    for (let i = 0; i < n; i++) {
      pen.beginPath()
      pen.moveTo(x, y)
      a += (rand() - 0.5) * 0.98
      x += Math.cos(a) * 4
      y += Math.sin(a) * 4
      pen.lineTo(x, y)
      pen.strokeStyle = 'rgba(31,23,20,.78)'
      pen.lineWidth = width * (1 - i / n)
      pen.stroke()
      if (width > 1 && rand() < 0.15) crack(x, y, a + 1.15, 9, 0.69)
    }
  }
  for (let k = 0; k < 47; k++)
    crack(82 + rand() * 350, 110 + rand() * 283, rand() * 6.28, 23, 1 + rand() * 1.55)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: tex,
      roughness: 0.65,
      bumpMap: tex,
      bumpScale: 0.0015,
    }),
  )
}

export function watcherModel() {
  const root = new T.Group(),
    head = new T.Group(),
    spine = new T.Group()
  root.name = 'Watcher'
  root.add(spine)
  spine.position.y = 1.14
  spine.add(head)
  head.position.set(0, 0.53, 0.081)
  head.add(porcelain())
  const ink = new T.MeshStandardMaterial({ color: 0x080707, roughness: 0.54 })
  const cloth = new T.MeshStandardMaterial({
    color: 0xbab7a7,
    roughness: 0.95,
    side: T.DoubleSide,
    vertexColors: true,
  })
  const skin = new T.MeshStandardMaterial({ color: 0x817464, roughness: 0.81 })
  const pin = new T.MeshBasicMaterial({ color: 0xf3efdc })
  const ball = new T.SphereGeometry(1, 16, 12)
  function oval(
    parent: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = new T.Mesh(ball, m)
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    parent.add(o)
    return o
  }
  oval(head, ink, 0, 0.031, -0.054, 0.16, 0.22, 0.158)
  oval(head, ink, 0, -0.107, 0.102, 0.046, 0.069, 0.032)
  oval(spine, skin, 0, 0.32, 0, 0.073, 0.21, 0.085)
  const dress = new T.LatheGeometry(
    [
      [0.08, 0.384],
      [0.216, 0.327],
      [0.231, 0.213],
      [0.17, -0.08],
      [0.226, -0.29],
      [0.284, -0.61],
      [0.39, -1.04],
    ].map(([r, y]) => new T.Vector2(r, y)),
    112,
  )
  const v = dress.attributes.position,
    tones = []
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i),
      a = Math.atan2(z, x)
    const wave = Math.sin(19 * a + y) + 0.38 * Math.sin(a * 31 + y * 3.1)
    const r = 1 + 0.078 * wave
    v.setXYZ(i, x * r, y + (y < -0.95 ? 0.089 * wave + 0.052 * Math.cos(47 * a) : 0), z * r * 0.72)
    const value =
      (0.56 + wave * 0.17 + 0.22 * Math.cos(6 * a + 5 * y)) *
      (y < -0.94 ? 0.21 : y < -0.52 ? 0.61 : 1)
    tones.push(value, value * 0.95, value * 0.86)
  }
  dress.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  dress.computeVertexNormals()
  spine.add(new T.Mesh(dress, cloth))
  const arms: T.Group[] = []
  for (const side of [-1, 1]) {
    oval(head, ink, side * 0.056, 0.03, 0.132, 0.032, 0.024, 0.024)
    oval(head, pin, side * 0.055, 0.029, 0.156, 0.0032, 0.0032, 0.002)
    for (let k = 0; k < 14; k++) {
      const u = k / 13
      const strand = oval(
        head,
        ink,
        side * (0.134 + 0.018 * Math.sin(k * 7)),
        -0.057 - u * 0.09,
        0.045 - 0.178 * u,
        0.015,
        0.21 + u * 0.165 + 0.051 * Math.sin(k * 14),
        0.023,
      )
      strand.rotation.z = side * (0.15 + 0.072 * Math.sin(k * 4))
      strand.rotation.x = 0.12 * Math.cos(k * 11)
    }
    const arm = new T.Group()
    arm.position.set(side * 0.215, 0.281, 0)
    spine.add(arm)
    arms.push(arm)
    oval(arm, skin, 0, -0.199, 0, 0.063, 0.233, 0.06)
    oval(arm, skin, 0, -0.5, 0.06, 0.045, 0.213, 0.045).rotation.x = -0.4
    oval(arm, skin, 0, -0.709, 0.142, 0.059, 0.084, 0.035)
    for (let k = -2; k <= 2; k++) {
      const finger = oval(
        arm,
        skin,
        k * 0.029,
        -0.82 + 0.014 * k * k,
        0.158,
        0.011,
        0.097 - 0.01 * k * k,
        0.012,
      )
      finger.rotation.z = 0.18 * k
      finger.rotation.x = -0.18
    }
  }
  return {
    root,
    pose(t: number, run: InfinityRun, close: number) {
      const w = run.watcher
      const lunging = !!w?.rushing || close > 0
      const bend = lunging ? 0.05 : 0.19 * Math.sin(t * 1.43)
      spine.rotation.set(lunging ? 0.34 : 0.09, bend * 0.83, bend)
      head.rotation.set(
        lunging ? -0.39 : -0.09,
        0.1 * Math.sin(t * 3),
        lunging ? 0.23 * Math.cos(31 * t) : -0.66 + 0.17 * Math.sin(t * 1.7),
      )
      arms.forEach((arm, i) => {
        arm.rotation.set(
          lunging ? -1.82 : -0.12,
          (i ? 1 : -1) * 0.19,
          (i ? 1 : -1) * (lunging ? 0.37 : 0.29 + 0.14 * Math.sin(t * 2 + i)),
        )
      })
      if (w) {
        root.position.set(w.x, w.y + 0.04 * Math.cos(t * 3.5), w.z)
        root.rotation.y = Math.atan2(run.p.x - w.x, run.p.z - w.z)
      }
    },
  }
}
