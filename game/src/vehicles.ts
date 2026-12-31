import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground } from './wilderness'
import type { Point } from './game'

export type Parking = Point & { yaw: number }
export const fleet = [
  { name: 'Crimson GT', x: -4.5, z: 14, yaw: -Math.PI / 2, paint: 0xc63024, limit: 29 },
  { name: 'Mountain bike', x: 3.8, z: 11.4, yaw: Math.PI, paint: 0xffad33, limit: 12 },
  { name: 'Night coupe', x: 48, z: 10.7, yaw: -Math.PI / 2, paint: 0x3793ba, limit: 24 },
  { name: 'Ridge bike', x: 2, z: 48, yaw: Math.PI, paint: 0x73b69a, limit: 12 },
]

export class Vehicle {
  root = new T.Group()
  wheels: T.Group[] = []
  speed = 0
  pitch = 0
  bank = 0
  steer = 0
  bike: boolean
  name: string
  limit: number
  pos: Parking
  constructor(
    public id: number,
    save?: Parking,
  ) {
    const data = fleet[id]
    this.name = data.name
    this.limit = data.limit
    this.bike = data.limit === 12
    this.pos = save ?? { x: data.x, z: data.z, yaw: data.yaw }
    const paint = data.paint,
      rubber = 0x18191c,
      chrome = 0x9ba4a6,
      glass = 0x172936
    const parts: T.BufferGeometry[] = []
    const finish = (g: T.BufferGeometry, col: number) => {
      const geo = g.index ? g.toNonIndexed() : g
      const colors = new Float32Array(geo.attributes.position.count * 3),
        c = new T.Color(col)
      for (let k = 0; k < colors.length; k += 3) c.toArray(colors, k)
      geo.setAttribute('color', new T.BufferAttribute(colors, 3))
      parts.push(geo)
    }
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.32,
      side: T.DoubleSide,
    })
    const bake = (where: T.Group) => {
      const mesh = new T.Mesh(mergeGeometries(parts), mat)
      parts.length = 0
      mesh.castShadow = mesh.receiveShadow = true
      where.add(mesh)
    }
    function box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
      finish(new T.BoxGeometry(w, h, d).translate(x, y, z), c)
    }
    function rod(a: number[], b: number[], r: number, c: number) {
      const p = new T.Vector3(...a),
        q = new T.Vector3(...b)
      const geo = new T.CylinderGeometry(r, r, p.distanceTo(q), 8)
      geo.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()),
      )
      finish(geo.translate(...p.lerp(q, 0.5).toArray()), c)
    }
    const ring = (r: number, w: number, col: number) =>
      finish(new T.TorusGeometry(r, w, 8, 32).rotateY(Math.PI / 2), col)
    for (const z of this.bike ? [-0.59, 0.59] : [-1.32, 1.32]) {
      for (const x of this.bike ? [0] : [-0.89, 0.89]) {
        const wheel = new T.Group()
        ring(this.bike ? 0.34 : 0.28, this.bike ? 0.038 : 0.094, rubber)
        ring(this.bike ? 0.3 : 0.204, 0.015, chrome)
        rod([-0.05, 0, 0], [0.05, 0, 0], 0.052, chrome)
        const n = this.bike ? 20 : 7
        for (let k = 0; k < n; k++) {
          const t = (k * Math.PI * 2) / n,
            r = this.bike ? 0.31 : 0.2
          rod([0, 0, 0], [0, Math.cos(t) * r, Math.sin(t) * r], this.bike ? 0.004 : 0.027, chrome)
        }
        bake(wheel)
        wheel.position.set(x, 0.376, z)
        this.wheels.push(wheel)
        this.root.add(wheel)
      }
    }
    if (this.bike) {
      const front = [0, 0.38, -0.59],
        back = [0, 0.38, 0.59],
        crank = [0, 0.32, 0.11],
        seat = [0, 0.86, 0.23],
        head = [0, 0.89, -0.41]
      for (const [a, b] of [
        [front, head],
        [head, crank],
        [head, seat],
        [seat, crank],
        [back, seat],
        [back, crank],
      ])
        rod(a, b, 0.029, paint)
      rod(seat, [0, 1, 0.26], 0.023, chrome)
      box(0, 1, 0.25, 0.18, 0.07, 0.26, rubber)
      rod(head, [0, 1.1, -0.47], 0.029, chrome)
      rod([-0.4, 1.1, -0.47], [0.4, 1.1, -0.47], 0.022, chrome)
      for (const s of [-1, 1]) {
        rod([s * 0.25, 1.1, -0.47], [s * 0.41, 1.1, -0.47], 0.037, rubber)
        rod(crank, [s * 0.1, 0.32 + s * 0.13, 0.11], 0.018, chrome)
        box(0.15 * s, 0.32 + s * 0.13, 0.11, 0.12, 0.034, 0.08, rubber)
        rod([s * 0.25, 1.1, -0.48], [s * 0.37, 1.07, -0.55], 0.012, chrome)
      }
      box(0, 1.12, -0.48, 0.114, 0.08, 0.08, glass)
    } else {
      // Loft the body around the axles, with a tapered glass cabin and short rear deck.
      function shell(rows: number[][], color: number) {
        const pts: number[] = []
        const loops = rows.map(([z, w, low, top]) => [
          [-w * 0.85, low, z],
          [-w, low + 0.09, z],
          [-w, top - 0.083, z],
          [-w * 0.81, top, z],
          [w * 0.81, top, z],
          [w, top - 0.083, z],
          [w, low + 0.09, z],
          [w * 0.85, low, z],
        ])
        for (let j = 1; j < loops.length; j++)
          for (let i = 0; i < 8; i++) {
            const a = loops[j - 1],
              b = loops[j],
              k = (i + 1) % 8
            pts.push(...a[i], ...a[k], ...b[i], ...b[i], ...a[k], ...b[k])
          }
        for (const row of [loops[0], loops.at(-1)!])
          for (let k = 1; k < 7; k++) pts.push(...row[0], ...row[k], ...row[k + 1])
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
        g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pts.length / 3) * 2), 2))
        g.computeVertexNormals()
        finish(g, color)
      }
      shell(
        [
          [-2.16, 0.83, 0.22, 0.56],
          [-1.42, 0.96, 0.19, 0.78],
          [-0.7, 0.91, 0.18, 0.79],
          [0.65, 0.91, 0.18, 0.76],
          [1.32, 0.98, 0.19, 0.84],
          [2.1, 0.89, 0.24, 0.81],
        ],
        paint,
      )
      shell(
        [
          [-1.02, 0.76, 0.58, 0.79],
          [-0.24, 0.718, 0.69, 1.25],
          [0.55, 0.72, 0.67, 1.26],
          [1.53, 0.81, 0.61, 0.83],
        ],
        glass,
      )
      box(0, 1.26, 0.16, 1.24, 0.057, 0.85, paint)
      for (const s of [-1, 1]) {
        rod([s * 0.78, 0.75, -1.02], [s * 0.6, 1.25, -0.24], 0.036, paint)
        rod([s * 0.6, 1.25, 0.56], [s * 0.8, 0.8, 1.54], 0.07, paint)
        box(s * 0.94, 0.88, -0.54, 0.21, 0.082, 0.16, paint)
        box(s * 0.92, 0.21, 0, 0.085, 0.1, 1.84, rubber)
        box(s * 0.64, 0.43, 2.11, 0.41, 0.18, 0.05, rubber)
        rod([s * 0.64, 0.36, 2.08], [s * 0.64, 0.36, 2.2], 0.077, chrome)
        box(s * 0.56, 0.91, 1.88, 0.05, 0.24, 0.09, rubber)
      }
      box(0, 1.04, 1.88, 1.83, 0.064, 0.26, id === 0 ? rubber : paint)
      box(0, 0.27, -2.16, 1.7, 0.085, 0.09, rubber)
      box(0, 0.4, -2.164, 0.91, 0.18, 0.04, rubber)
    }
    bake(this.root)
    for (const s of [-1, 1]) {
      const light = new T.Mesh(
        new T.BoxGeometry(this.bike ? 0.074 : 0.435, this.bike ? 0.052 : 0.074, 0.042),
        new T.MeshBasicMaterial({ color: s < 0 ? 0xcceaff : 0xff2115 }),
      )
      light.position.set(
        this.bike ? 0 : 0.61,
        this.bike ? (s < 0 ? 1.11 : 0.91) : s < 0 ? 0.51 : 0.69,
        this.bike ? (s < 0 ? -0.54 : 0.33) : s * 2.17,
      )
      if (s > 0 && !this.bike) light.position.z = 2.11
      this.root.add(light)
      if (!this.bike) {
        const other = light.clone()
        other.position.x *= -1
        this.root.add(other)
      }
    }
    this.align(0)
  }
  align(distance: number) {
    const { x, z, yaw } = this.pos,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      l = this.bike ? 0.59 : 1.32
    const a = ground(x - s * l, z - c * l),
      b = ground(x + s * l, z + c * l)
    this.pitch = Math.atan2(a - b, 2 * l)
    this.bank = Math.atan2(ground(x + c * 0.85, z - s * 0.85) - ground(x - c * 0.85, z + s * 0.85), 1.7)
    this.root.position.set(x, (a + b) * 0.5 + 0.025, z)
    this.root.rotation.set(this.pitch, yaw, this.bank + (this.bike ? this.steer * 0.16 : 0), 'YXZ')
    for (const w of this.wheels) {
      w.rotation.order = 'YXZ'
      w.rotation.x -= distance / 0.375
      w.rotation.y = w.position.z < 0 ? this.steer * 0.37 : 0
    }
  }
  dispose() {
    this.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
}
