import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { asset } from './assets'

export const props = [
  'cedar',
  'snag',
  'stump',
  'fern',
  'stone',
  'angel',
  'wagon',
  'hydrant',
  'bin',
  'chair',
] as const
type Prop = (typeof props)[number]
type Part = { geometry: T.BufferGeometry; material: T.Material | T.Material[] }
type Pack = Map<Prop, Part[]>
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)

// Build reusable local meshes. All parts in a prop share a single draw call.
function sculpt(name: Prop) {
  const parts: T.BufferGeometry[] = []
  function paint(shape: T.BufferGeometry, color: number) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const c = new T.Color(color),
      a = []
    for (let i = 0; i < g.attributes.position.count; i++) a.push(c.r, c.g, c.b)
    g.setAttribute('color', new T.Float32BufferAttribute(a, 3))
    parts.push(g)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    angle = 0,
  ) {
    paint(new T.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), color)
  }
  function branch(a: T.Vector3, b: T.Vector3, r: number, end: number, col: number, n = 5) {
    const dir = b.clone().sub(a),
      center = a.clone().lerp(b, 0.5)
    const shape = new T.CylinderGeometry(end, r, dir.length(), n, 1, true)
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, dir.normalize()))
    paint(shape.translate(center.x, center.y, center.z), col)
  }
  const steel = 0x504941,
    black = 0x1d2121,
    rust = 0x804331,
    pale = 0x9ba09a
  if (name === 'fern') {
    const points: number[] = []
    const tri = (a: T.Vector3, b: T.Vector3, c: T.Vector3) =>
      points.push(...a.toArray(), ...b.toArray(), ...c.toArray())
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4,
        dir = vec(Math.sin(angle), 0, Math.cos(angle)),
        side = vec(dir.z, 0, -dir.x)
      function stem(t: number) {
        return dir
          .clone()
          .multiplyScalar(t * (0.55 + i * 0.06))
          .setY(t * (2.2 - i * 0.05) - 1.23 * t * t)
      }
      for (let k = 0; k < 9; k++) {
        const t = k / 9,
          p = stem(t),
          q = stem(t + 1 / 9)
        for (const s of [-1, 1]) {
          const end = stem(t + 0.13)
            .addScaledVector(side, s * (0.018 + 0.16 * Math.sin(Math.PI * t)))
            .addScaledVector(up, 0.035)
          tri(p, stem(t + 0.089), end)
          tri(p, q, p.clone().addScaledVector(side, s * 0.012))
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2))
    g.computeVertexNormals()
    paint(g, 0x889956)
  } else if (name === 'snag' || name === 'stump' || name === 'cedar') {
    const cut = name === 'stump',
      bark = 0x866754
    const base = vec(0, 0, 0),
      fork = vec(0.12, cut ? 0.85 : 3.3, 0)
    branch(base, fork, 0.51, 0.33, bark, 10)
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4
      branch(
        vec(0, 0.68, 0),
        vec(1.21 * Math.cos(angle), -0.04, 1.21 * Math.sin(angle)),
        0.28,
        0.045,
        i % 2 ? 0x606044 : bark,
      )
    }
    if (cut) paint(new T.CylinderGeometry(0.335, 0.33, 0.07, 10).translate(0.12, 0.85, 0), 0xd0a874)
    else {
      branch(fork, vec(-0.53, 7.2, 0.25), 0.335, 0.06, bark, 8)
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4,
          d = vec(Math.cos(a), 0, Math.sin(a)),
          p = vec(0.14 - i * 0.054, 2.82 + i * 0.34, 0)
        const q = p
          .clone()
          .addScaledVector(d, 1.42 - i * 0.065)
          .addScaledVector(up, 0.5 + i * 0.063)
        const tip = q.clone().addScaledVector(d, 0.43).addScaledVector(up, 1.15)
        branch(p, q, 0.15 - i * 0.008, 0.074, bark)
        branch(q, tip, 0.083, 0.014, 0x655448)
        branch(q, q.clone().addScaledVector(d, 1.06).addScaledVector(up, 0.22), 0.061, 0.012, bark)
        branch(
          tip,
          tip.clone().addScaledVector(d, 0.72).addScaledVector(up, 0.56),
          0.026,
          0.006,
          steel,
        )
      }
    }
  } else if (name === 'stone') {
    for (let i = 0; i < 3; i++)
      paint(
        new T.DodecahedronGeometry(1, 1)
          .scale(1, 0.91 - i * 0.21, 0.71)
          .rotateY(i)
          .translate(i * 0.84, 0.21, Math.sin(i)),
        i === 1 ? 0x797a64 : 0x74736b,
      )
  } else if (name === 'angel') {
    for (const [y, w, h] of [
      [0.13, 1.32, 0.26],
      [0.45, 1, 0.4],
      [0.71, 1.15, 0.12],
    ])
      box(0, y, 0, w, h, w, pale)
    branch(vec(0, 0.74, 0), vec(0, 2.03, 0.12), 0.46, 0.225, pale, 12)
    paint(new T.SphereGeometry(0.225, 10, 8).scale(1, 1.23, 1).translate(0, 2.23, 0.22), pale)
    for (const s of [-1, 1]) {
      for (let n = 0; n < 6; n++)
        branch(
          vec(s * 0.22, 1.78, 0),
          vec(s * (0.53 + n * 0.091), 1.13 + n * 0.29, -0.32),
          0.185,
          0.026,
          0x8b918a,
        )
      branch(vec(s * 0.22, 1.97, 0.12), vec(s * 0.34, 1.61, 0.37), 0.127, 0.073, pale)
      branch(vec(s * 0.34, 1.61, 0.37), vec(0, 1.87, 0.52), 0.095, 0.052, pale)
    }
  } else if (name === 'wagon') {
    const paintwork = 0x5f654e
    box(0, 0.67, 0, 4.55, 0.58, 1.77, paintwork)
    box(-0.37, 1.23, 0, 2.91, 0.56, 1.57, 0x1a272c)
    box(-0.37, 1.55, 0, 3.19, 0.11, 1.72, paintwork)
    for (const s of [-1, 1]) {
      for (const x of [-1.86, -0.93, 0.18, 1.19])
        box(x, 1.23, s * 0.8, 0.097, 0.67, 0.066, paintwork, x > 1 ? 0.49 : 0)
      for (const x of [-1.44, 1.43]) {
        const z = s * 0.86
        paint(
          new T.CylinderGeometry(0.39, 0.39, 0.24, 16).rotateX(Math.PI / 2).translate(x, 0.39, z),
          black,
        )
        paint(
          new T.CylinderGeometry(0.22, 0.22, 0.25, 12).rotateX(Math.PI / 2).translate(x, 0.39, z),
          steel,
        )
        box(x * 0.54, 0.83, s * 0.9, 0.22, 0.047, 0.035, steel)
      }
      box(s * 2.27, 0.45, 0, 0.14, 0.17, 1.86, steel)
      for (const z of [-0.62, 0.62])
        box(s * 2.28, 0.78, z, 0.07, 0.19, 0.43, s === 1 ? 0xcdbb8d : 0x9e2a22)
      box(0, 0.61, s * 0.9, 4.41, 0.055, 0.045, rust)
      box(-0.4, 1.65, s * 0.61, 2.54, 0.066, 0.06, steel)
    }
    box(2.29, 0.73, 0, 0.055, 0.255, 0.75, black)
    for (let k = -4; k <= 4; k++) box(2.32, 0.73, k * 0.081, 0.045, 0.248, 0.023, steel)
  } else if (name === 'bin') {
    box(0, 0.64, 0, 1.95, 1.14, 1.15, 0x43574c)
    box(0, 1.23, 0, 2.05, 0.13, 1.26, black)
    for (const s of [-1, 1])
      for (let j = -2; j <= 2; j++) box(j * 0.41, 0.68, s * 0.58, 0.05, 1.09, 0.05, steel)
  } else if (name === 'hydrant') {
    for (const [y, r, h] of [
      [0.41, 0.15, 0.82],
      [0.11, 0.22, 0.13],
      [0.74, 0.19, 0.09],
      [0.97, 0.055, 0.12],
    ])
      paint(new T.CylinderGeometry(r, r, h, 12).translate(0, y, 0), rust)
    paint(new T.SphereGeometry(0.16, 10, 6).translate(0, 0.8, 0), rust)
    paint(new T.CylinderGeometry(0.095, 0.095, 0.52, 10).rotateZ(1.57).translate(0, 0.55, 0), steel)
  } else {
    box(0, 0.49, 0, 0.6, 0.06, 0.51, black)
    box(0, 0.71, -0.25, 0.6, 0.47, 0.06, black)
    for (const s of [-1, 1]) {
      for (const [r, z] of [
        [0.34, -0.12],
        [0.084, 0.36],
      ]) {
        paint(
          new T.TorusGeometry(r, 0.026, 5, 20).rotateY(Math.PI / 2).translate(0.34 * s, r, z),
          black,
        )
        for (let j = 0; j < 8; j++)
          branch(
            vec(0.34 * s, r, z),
            vec(0.34 * s, r + r * Math.sin(j * 0.785), z + r * Math.cos(j * 0.785)),
            0.006,
            0.006,
            pale,
          )
      }
      box(s * 0.29, 0.69, 0, 0.066, 0.05, 0.5, steel)
      box(s * 0.29, 0.51, -0.24, 0.036, 0.94, 0.036, pale)
      branch(vec(s * 0.29, 0.7, 0.22), vec(s * 0.33, 0.08, 0.36), 0.023, 0.023, pale)
    }
  }
  return mergeGeometries(parts)
}
export async function scenery(wood: T.MeshStandardMaterial) {
  const pack: Pack = new Map()
  const bark = wood.clone()
  bark.vertexColors = true
  const matte = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    side: T.DoubleSide,
  })
  const loader = new GLTFLoader()
  const installed: string[] = import.meta.env.SCENERY
  await Promise.all(
    props.map(async (name) => {
      if (installed.includes(name + '.glb')) {
        try {
          const { scene } = await loader.loadAsync(asset('/' + name + '.glb'))
          scene.updateMatrixWorld(true)
          const parts: Part[] = []
          scene.traverse((o) => {
            if (o instanceof T.Mesh) {
              if (
                (name === 'cedar' || name === 'snag') &&
                o.material instanceof T.MeshStandardMaterial
              ) {
                o.material.map = wood.map
                o.material.color.setScalar(2.1)
                o.material.normalMap = wood.normalMap
                o.material.normalScale.setScalar(0.86)
                o.material.roughnessMap = wood.roughnessMap
              }
              parts.push({
                geometry: o.geometry.clone().applyMatrix4(o.matrixWorld),
                material: o.material,
              })
            }
          })
          if (parts.length) pack.set(name, parts)
        } catch (error) {
          console.warn('Using built-in scenery for ' + name, error)
        }
      }
      if (!pack.has(name))
        pack.set(name, [
          {
            geometry: sculpt(name),
            material: ['snag', 'stump', 'cedar'].includes(name) ? bark : matte,
          },
        ])
      const parts = pack.get(name)!
      const bounds = new T.Box3()
      for (const { geometry } of parts) {
        geometry.computeBoundingBox()
        bounds.union(geometry.boundingBox!)
      }
      const center = bounds.getCenter(new T.Vector3()),
        size = bounds.getSize(new T.Vector3())
      // Irregular crowns aren't centred over the roots. Pivot at the lower stem.
      if (name === 'cedar' || name === 'snag') {
        let x = 0,
          z = 0,
          count = 0
        for (const { geometry } of parts) {
          const p = geometry.attributes.position
          for (let k = 0; k < p.count; k++) {
            const h = (p.getY(k) - bounds.min.y) / size.y
            if (h < 0.08 || h > 0.15) continue
            x += p.getX(k)
            z += p.getZ(k)
            count++
          }
        }
        if (count) center.set(x / count, 0, z / count)
      }
      const scale = 1 / (name === 'wagon' ? Math.max(size.x, size.z) : size.y)
      for (const { geometry } of parts) {
        geometry.translate(-center.x, -bounds.min.y, -center.z)
        if (name === 'wagon' && size.z > size.x) geometry.rotateY(Math.PI / 2)
        geometry.scale(scale, scale, scale)
      }
    }),
  )
  return pack
}

// One group per streamed block, shared buffers and materials across all blocks.
export function dressing(pack: Pack, parent: T.Object3D) {
  const transforms = new Map<Prop, T.Matrix4[]>()
  const obj = new T.Object3D()
  function add(name: Prop, x: number, y: number, z: number, size: number, yaw = 0, width = 1) {
    if (!transforms.has(name)) transforms.set(name, [])
    obj.position.set(x, y, z)
    obj.scale.set(size * width, size, size * width)
    obj.rotation.y = yaw
    obj.updateMatrix()
    transforms.get(name)!.push(obj.matrix.clone())
  }
  function finish() {
    for (const [name, matrices] of transforms)
      for (const part of pack.get(name)!) {
        const batch = new T.InstancedMesh(part.geometry, part.material, matrices.length)
        matrices.forEach((m, k) => batch.setMatrixAt(k, m))
        batch.receiveShadow = true
        batch.castShadow = name !== 'fern'
        batch.name = name
        parent.add(batch)
      }
  }
  return { add, finish }
}
export type Scenery = Pack
