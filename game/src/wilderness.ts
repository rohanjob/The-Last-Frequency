import * as T from 'three'
import type { Point } from './game'
import type { Lamp } from './world'
import { dressing, type Scenery } from './scenery'
import { corridor, plaster, rainSoaked, sedge } from './decay'

export const size = 48,
  storey = 3.4
export const cell = (v: number) => Math.floor(v / size + 0.5)
export const tag = (i: number, j: number) => i + ',' + j
export const hash = (i: number, j: number) => {
  let v = Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801)
  v = Math.imul(v ^ (v >>> 16), 2246822507)
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296
}
export const districts = [
  'Blackpine',
  'Hollow Acre',
  'Ashford City',
  'Widow Ridge',
  'Halden Outpost',
  'Abandoned hospital',
]
export const tide = -6
// Signed distance in metres to a chain of irregular islands. Both the chart
// and the terrain sample this function. Tidal flats keep every crossing open.
export function shore(x: number, z: number) {
  const u = x - 1200 * Math.round(x / 1200)
  const v = z - 864 * Math.round(z / 864)
  const bend = 46 * Math.sin(z * 0.022 + x * 0.012) + 29 * Math.sin(x * 0.031 - z * 0.018)
  // Continue a headland across a streaming boundary if the neighbouring
  // ellipse reaches farther. A hard wrap here produces a straight cliff.
  const radius = (dx: number) => {
    const dz = v + 0.15 * dx
    return Math.hypot(0.61 * dx, dz - 864 * Math.round(dz / 864))
  }
  const distance =
    Math.abs(u) < 510 ? radius(u) : Math.min(radius(u), radius(u - 1200 * Math.sign(u)))
  const edge =
    286 -
    distance +
    bend +
    17 * Math.cos(0.068 * x + 0.032 * z) +
    8 * Math.sin(0.139 * z - 0.082 * x) +
    4 * Math.cos(0.23 * x + 0.164 * z)
  const core =
    226 -
    Math.hypot(u * 0.52, v * 0.96) +
    14 * Math.sin(x * 0.053 - z * 0.06) +
    6 * Math.cos(z * 0.16 + x * 0.09)
  const island =
    71 -
    Math.hypot(Math.abs(u) - 465, 0.75 * (v - 195 * Math.sign(u))) +
    bend * 0.45 +
    9 * Math.cos(z * 0.137 + x * 0.083)
  return Math.max(core, edge, island)
}
export function district(i: number, j: number) {
  if (shore(i * size, j * size) < 28) return 0
  if (i === 0 && j === 0) return 4
  if (i === 3 && j === 0) return 5
  if (i >= 1 && i <= 8 && j >= -2 && j <= 1) return 2
  if (i >= -7 && i <= 0 && j < 0 && j >= -10) return 0
  if (i >= -10 && i <= -6 && j >= 1 && j <= 4) return i === -8 && j === 2 ? 5 : 2
  if (Math.abs(i) <= 3 && Math.abs(j) <= 3) {
    if (i >= 1 && j >= -1 && j <= 1) return 2
    if (i < 0 && j === 0) return 1
    return j > 0 ? 3 : 0
  }
  const v = hash(Math.floor(i / 4), Math.floor(j / 4))
  if (v >= 0.56 && v < 0.77 && i % 4 === 0 && j % 4 === 0) return 5
  return v < 0.42 ? 0 : v < 0.56 ? 1 : v < 0.77 ? 2 : v < 0.94 ? 3 : 4
}
export function natural(x: number, z: number, coast = shore(x, z)) {
  const ridge = Math.max(0, Math.sin(z * 0.009 + x * 0.003) + Math.cos(x * 0.011) * 0.36)
  const height =
    18 * Math.sin(x * 0.007) * Math.cos(z * 0.012) +
    5 * Math.sin(z * 0.027) +
    2 * Math.sin(x * 0.062 + z * 0.03) +
    ridge ** 2 * (32 + 6 * Math.cos(x * 0.042) * Math.sin(z * 0.031))
  // A gentle grade along the highway. Blend back into the hills beyond the city.
  const city =
    T.MathUtils.smoothstep(x, -20, 0) *
    (1 - T.MathUtils.smoothstep(x, 406, 540)) *
    (1 - T.MathUtils.smoothstep(z, 16, 54)) *
    T.MathUtils.smoothstep(z, -185, -101)
  const land = T.MathUtils.lerp(height, 4.1472 + 1.8 * Math.sin(x * 0.017), city)
  const beach = tide + T.MathUtils.clamp(coast * 0.076, -0.24, 1.8)
  return T.MathUtils.lerp(beach, Math.max(tide + 1.8, land), T.MathUtils.smoothstep(coast, 0, 115))
}
export function ground(x: number, z: number) {
  const i = cell(x),
    j = cell(z),
    a = i * size,
    b = j * size
  const mix = T.MathUtils.smoothstep(Math.hypot(x - a, z - b), 11.5, 23)
  // Keep a clear, level approach between the first survivor and the station.
  if (i === 0 && j === 0)
    return T.MathUtils.lerp(
      natural(0, 0),
      natural(x, z),
      T.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), 17, 24),
    )
  const elevation = natural(x, z)
  if (mix === 1) return elevation
  const zone = district(i, j)
  if (zone === 0 || zone === 3) return elevation
  return T.MathUtils.lerp(natural(a, b), elevation, mix)
}
export type Place = Point & {
  id: string
  zone: number
  y: number
  house: boolean
  person?: Point
  lamps: Lamp[]
  root: T.Group
  details: T.Group
  door?: T.Group
  obstacles: { x: number; z: number; r: number }[]
  supply: Point
  sign?: T.MeshBasicMaterial
}
type Library = {
  leaf: T.Material
  maps: Record<string, T.MeshStandardMaterial>
  pack: Scenery
}
export class Wilderness {
  readonly waveTime = { value: 0 }
  root = new T.Group()
  places = new Map<string, Place>()
  private previous = ''
  private shapes: Record<string, T.BufferGeometry> = {
    box: new T.BoxGeometry(),
    trunk: new T.CylinderGeometry(0.35, 0.5, 1, 8),
    card: new T.PlaneGeometry(),
    stone: new T.DodecahedronGeometry(0.5),
    blade: new T.ConeGeometry(0.5, 1, 4),
    sedge: sedge(),
  }
  private mats: Record<string, T.Material>
  private soil: T.MeshStandardMaterial
  private asphalt: T.MeshStandardMaterial
  private pack: Scenery
  constructor(lib: Library) {
    this.pack = lib.pack
    this.asphalt = lib.maps.road.clone()
    this.asphalt.vertexColors = true
    this.asphalt.color.multiplyScalar(1.48)
    this.soil = lib.maps.duff.clone()
    this.soil.vertexColors = true
    this.soil.normalScale.setScalar(0.91)
    rainSoaked(this.soil)
    this.mats = {
      ...lib.maps,
      leaf: lib.leaf,
      plain: new T.MeshStandardMaterial({ roughness: 0.86 }),
      lit: new T.MeshBasicMaterial(),
      pane: new T.MeshBasicMaterial({ map: lib.maps.wall.map }),
      door: lib.maps.wood.clone(),
      iron: lib.maps.metal.clone(),
      paper: plaster(lib.maps.wall, true),
      plaster: plaster(lib.maps.wall, false),
      grass: new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
      water: new T.MeshStandardMaterial({
        color: 0x456161,
        roughness: 0.28,
        metalness: 0.18,
        transparent: true,
        opacity: 0.84,
        normalMap: lib.maps.road.normalMap,
        normalScale: new T.Vector2(0.19, 0.19),
      }),
    }
    // Derive ripples in world space so adjacent water tiles move together.
    this.mats.water.onBeforeCompile = (s) => {
      s.uniforms.waveTime = this.waveTime
      s.vertexShader =
        'varying vec2 sea;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        sea=(modelMatrix*vec4(position,1.)).xz;
      `,
        )
      s.fragmentShader =
        'varying vec2 sea;uniform float waveTime;\n' +
        s.fragmentShader
          .replace(
            '#include <normal_fragment_maps>',
            `
          vec2 f=sea+vec2(.16,-.075)*waveTime;
          vec2 ripple=texture2D(normalMap,f*.32).xy+texture2D(normalMap,sea*.97-f*.46).yx-1.;
          ripple.y+=.24*sin(f.y*11.+1.8*sin(f.x*4.+waveTime))+.1*sin(f.x*17.+f.y*28.);
          normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y)*.29);
        `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
          float glint=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
          outgoingLight+=vec3(.065,.102,.112)*glint;
          #include <opaque_fragment>
        `,
          )
    }
    ;(this.mats.door as T.MeshStandardMaterial).color.setHex(0x603f2c)
    ;(this.mats.iron as T.MeshStandardMaterial).color.setHex(0x696454)
  }
  at(p: Point) {
    return this.places.get(tag(cell(p.x), cell(p.z)))!
  }
  stream(p: Point, opened: string[]) {
    const a = cell(p.x),
      b = cell(p.z),
      key = tag(a, b)
    if (key === this.previous) return this.cull(p)
    this.previous = key
    for (const site of this.places.values()) {
      if (Math.abs(a - site.x / size) > 2 || Math.abs(b - site.z / size) > 2) this.remove(site)
    }
    for (let j = b - 2; j <= b + 2; j++)
      for (let i = a - 2; i <= a + 2; i++) {
        const id = tag(i, j)
        if (this.places.has(id)) continue
        const place = this.build(i, j, id)
        this.places.set(id, place)
        if (place.door && opened.includes(id)) place.door.rotation.y = -Math.PI / 2
        this.root.add(place.root)
      }
    this.cull(p)
  }
  private cull(p: Point) {
    for (const place of this.places.values()) {
      const dx = Math.max(0, Math.abs(p.x - place.x) - size / 2),
        dz = Math.max(0, Math.abs(p.z - place.z) - size / 2)
      place.details.visible = dx * dx + dz * dz < 54 * 54
      place.root.visible = dx * dx + dz * dz < 72 * 72
    }
  }
  private remove(site: Place) {
    site.root.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o.userData.unique && o instanceof T.Mesh) o.geometry.dispose()
    })
    site.sign?.map?.dispose()
    site.sign?.dispose()
    this.root.remove(site.root)
    this.places.delete(site.id)
  }
  dispose() {
    for (const site of this.places.values()) this.remove(site)
    this.soil.dispose()
    this.asphalt.dispose()
    this.mats.plain.dispose()
    this.mats.lit.dispose()
    this.mats.pane.dispose()
    this.mats.door.dispose()
    this.mats.iron.dispose()
    for (const name of ['grass', 'paper', 'plaster', 'water']) this.mats[name].dispose()
    Object.values(this.shapes).forEach((g) => g.dispose())
  }
  private build(i: number, j: number, id: string) {
    let seed = 1 + Math.floor(hash(i + 171, j + 21) * 2147483645)
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const X = i * size,
      Z = j * size,
      Y = ground(X, Z),
      districtId = district(i, j),
      hospital = districtId === 5,
      zone = hospital ? 2 : districtId,
      house = zone === 2 || zone === 4
    const root = new T.Group()
    const details = new T.Group()
    root.add(details)
    const decor = dressing(this.pack, details)
    root.position.set(X, Y, Z)
    const site: Place = {
      id,
      x: X,
      z: Z,
      y: Y,
      zone: districtId,
      house,
      root,
      details,
      lamps: [],
      obstacles: [],
      supply: { x: X - 3, z: Z - 2 },
    }
    if (id === '0,0' || (rand() < 0.26 && !hospital && shore(X + 1.45, Z + 10) > 4))
      site.person = { x: X + 1.45, z: Z + 10 }
    const y = (x: number, z: number) => ground(X + x, Z + z) - Y
    const grid = new T.PlaneGeometry(size, size, 32, 32).rotateX(-Math.PI / 2)
    const pos = grid.attributes.position,
      uv = grid.attributes.uv,
      colors = []
    let flooded = false
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k),
        z = pos.getZ(k)
      pos.setY(k, y(x, z))
      if (pos.getY(k) + Y < tide) flooded = true
      const period = zone === 2 ? 5 : 3.65
      uv.setXY(k, (X + x) / period, (Z + z) / period)
      const path =
        Math.min(
          Math.abs(x + 0.77 * Math.sin((Z + z) * 0.25)),
          Math.abs(z + 0.77 * Math.sin((X + x) * 0.25)),
        ) < 2.3
      const tint = new T.Color(
        zone === 2
          ? Math.max(Math.abs(x), Math.abs(z)) > 18
            ? 0x4c575d
            : 0x898e91
          : path
            ? 0xffeacb
            : zone === 3
              ? 0xbcbbb0
              : 0xaabb87,
      ).multiplyScalar(0.66 + 0.52 * rand())
      if (pos.getY(k) + Y < tide + 1.4) tint.setHex(0xc5baa0)
      colors.push(tint.r, tint.g, tint.b)
    }
    grid.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    grid.computeVertexNormals()
    const soil = new T.Mesh(grid, zone === 2 ? this.asphalt : this.soil)
    soil.userData.unique = soil.receiveShadow = true
    root.add(soil)
    if (flooded) {
      const water = new T.Mesh(this.shapes.card, this.mats.water)
      water.scale.set(size, size, 1)
      water.rotation.x = -Math.PI / 2
      water.position.y = tide - Y
      root.add(water)
    }
    const batches = new Map<string, { geo: string; mat: string; ms: T.Matrix4[]; cs: T.Color[] }>()
    const obj = new T.Object3D()
    function put(
      x: number,
      h: number,
      z: number,
      w: number,
      high: number,
      d: number,
      col: number,
      mat = 'plain',
      geo = 'box',
      yaw = 0,
      lean = 0,
    ) {
      const key = geo + mat
      if (!batches.has(key)) batches.set(key, { geo, mat, ms: [], cs: [] })
      const b = batches.get(key)!
      obj.position.set(x, h, z)
      obj.scale.set(w, high, d)
      obj.rotation.set(0, yaw, lean)
      obj.updateMatrix()
      b.ms.push(obj.matrix.clone())
      b.cs.push(
        new T.Color(col).multiplyScalar(
          mat === 'lit' ? 2 : mat === 'pane' ? 3.2 : 0.87 + 0.19 * rand(),
        ),
      )
    }
    function lamp(x: number, h: number, z: number, color: number, power: number) {
      site.lamps.push({ x: X + x, y: Y + h, z: Z + z, color, power })
    }
    function obstacle(x: number, z: number, r: number) {
      site.obstacles.push({ x: X + x, z: Z + z, r })
    }
    const forest = zone === 0 || zone === 4
    let trees = 0
    for (let n = 0; n < (forest ? 69 : zone === 2 ? 6 : 30); n++) {
      const x = rand() * 46 - 23,
        z = rand() * 46 - 23
      if (
        Math.min(Math.abs(x), Math.abs(z)) < 2.7 ||
        ((house || zone === 1) && Math.max(Math.abs(x), Math.abs(z)) < 12) ||
        (id === '0,0' && z > 11 && z < 17) ||
        (id === '0,0' && Math.abs(x) < 7 && z > 0) ||
        zone === 2 ||
        shore(X + x, Z + z) < 6
      )
        continue
      const h = y(x, z),
        height = 7 + rand() * 15,
        diam = 0.34 + rand() * 0.53
      if (trees++ % 7 === 0) {
        const tree = trees % 2 ? 'cedar' : 'snag'
        const tall = Math.min(tree === 'cedar' ? 13 : 9, height * 0.9)
        const width = Math.min(
          tree === 'cedar' ? 0.92 : 0.65,
          (Math.min(Math.abs(x), Math.abs(z)) - 1.45) / (tall * 0.33),
        )
        obstacle(x, z, tall * width * (tree === 'cedar' ? 0.066 : 0.101))
        decor.add(tree, x, h - tall * 0.042, z, tall, n, width)
        continue
      }
      obstacle(x, z, diam * 0.4)
      put(x, h + height * 0.44, z, diam, height, diam, 0x635044, 'wood', 'trunk')
      for (let k = 0; k < 3; k++)
        put(
          x,
          h + height * (n % 4 === 0 ? 0.55 : 0.735),
          z,
          height * (0.27 + rand() * 0.21),
          height * (n % 4 === 0 ? 0.78 : 0.68),
          1,
          0x94b796,
          'leaf',
          'card',
          n + k * 1.047,
        )
      if (rand() < 0.6) put(x, h + 0.8, z, 2 + rand() * 2, 2.4, 1, 0x859964, 'leaf', 'card', n)
    }
    for (let n = 0; n < (zone === 2 ? 45 : 225); n++) {
      const x = rand() * 47 - 23,
        z = rand() * 47 - 23,
        h = y(x, z)
      if ((house && Math.abs(x) < 7 && Math.abs(z) < 10) || zone === 2 || h + Y < tide + 0.18)
        continue
      if (zone === 3 && n % 11 === 0 && Math.abs(x) > 4 && Math.abs(z) > 4) {
        const r = 0.45 + rand() * 1.7
        put(x, h - 0.1, z, r * 2.3, r * 2.5, r * 2, 0x666960, 'plain', 'stone', n)
        obstacle(x, z, r * 0.85)
      } else if (n % 4 === 0)
        put(x, h + 0.018, z, 0.1 + rand() * 0.45, 0.1, 0.26, 0x785f42, 'plain', 'stone', n)
      else if (Math.abs(x) > 2 && Math.abs(z) > 2) {
        const bush = n % 6 === 0
        for (let k = 0; k < 3; k++)
          put(
            x + k * 0.07,
            h + (bush ? 0.48 : 0.12),
            z,
            bush ? 1.9 : 0.068,
            bush ? 1.55 : 0.39,
            1 * (bush ? 1 : 0.063),
            bush ? 0x94a75f : 0x70794b,
            bush ? 'leaf' : 'plain',
            bush ? 'card' : 'blade',
            n + k * 1.03,
            bush ? 0 : (k - 1) * 0.47,
          )
      }
    }
    if (zone === 1) {
      for (let row = -3; row <= 3; row++)
        for (const x of [-9, -6, -3, 3, 6, 9]) {
          const z = row * 3 + rand() * 0.36,
            h = y(x, z),
            t = 0.72 + rand() * 0.64
          obstacle(x, z, 0.35)
          put(x, h + t / 2, z, 0.78, t, 0.28, 0x849088, 'wall', 'box', rand() * 0.14, rand() * 0.13)
          put(x, h + 0.09, z, 1, 0.2, 0.56, 0x676960)
          put(x, h + t * 0.72, z + 0.16, 0.31, 0.04, 0.035, 0x1a201d)
          put(x, h + t * 0.72, z + 0.17, 0.04, 0.36, 0.035, 0x1a201d)
          if (rand() < 0.1) {
            put(x, h + 0.22, z + 0.53, 0.1, 0.2, 0.1, 0xffab39, 'lit', 'trunk')
            lamp(x, h + 0.41, z + 0.59, 0xff903a, 2)
          }
        }
      for (const s of [-1, 1]) put(s * 2.4, 1.8, 9, 0.54, 4, 0.54, 0x7e827b, 'wall')
      put(0, 3.7, 9, 5.6, 0.4, 0.55, 0x545454, 'metal')
    }
    if (house) {
      const wall = zone === 4 ? 0x9a9079 : [0x887e70, 0x8d9390, 0x85605a][Math.floor(rand() * 3)]
      for (let floor = 0; floor < 2; floor++) {
        const base = storey * floor
        for (const s of [-1, 1]) {
          put(s * 6.5, base + 1.7, 0, 0.24, 3.4, 11, wall, 'wall')
          put(s * 3.8, base + 1.7, 5.5, 5.4, 3.4, 0.24, wall, 'wall')
          for (const z of [-5.64, 5.64]) {
            const x = s * 3.75
            put(x, base + 1.74, z, 2.65, 1.72, 0.09, 0x161c21, 'metal')
            for (let b = -2; b <= 2; b++)
              put(
                x + b * 0.55,
                base + 1.75,
                z + Math.sign(z) * 0.06,
                0.49,
                1.5,
                0.05,
                rand() < 0.11 ? 0xa96b3d : 0x192736,
                'pane',
              )
            put(x, base + 1.75, z + Math.sign(z) * 0.1, 2.81, 0.07, 0.06, 0x1b2021)
            put(x, base + 0.86, z, 2.94, 0.12, 0.44, 0x605951, 'wall')
          }
          put(s * 3.79, base + 0.21, 5.67, 5.35, 0.42, 0.22, 0x464640, 'wall')
        }
        put(0, base + 1.7, -5.5, 13, 3.4, 0.24, wall, 'wall')
        put(0, base + (floor ? 1.7 : 2.95), 5.5, 2.2, floor ? 3.4 : 0.9, 0.24, wall, 'wall')
        // Desks, files, a shaded lamp and a row of empty shelves.
        put(-3, base + 0.83, -2, 2.6, 0.14, 1.25, 0x816043, 'wood')
        for (const x of [-4, -2])
          for (const z of [-2.47, -1.53]) put(x, base + 0.4, z, 0.11, 0.84, 0.11, 0x353132)
        for (let k = 0; k < 9; k++)
          put(
            -3,
            base + 0.92 + k * 0.018,
            -2,
            0.39,
            0.014,
            0.28,
            0xc7c4ae,
            'plain',
            'box',
            k * 0.22,
          )
        put(-3.94, base + 1.21, -2, 0.065, 0.64, 0.065, 0x34322c, 'metal', 'trunk')
        put(-3.94, base + 1.54, -2, 0.49, 0.32, 0.49, 0xffb55a, 'lit', 'trunk')
        lamp(-3.94, base + 1.37, -1.86, 0xffac62, 5)
        for (let k = 0; k < 6; k++)
          put(-5.78, base + 0.18 + k * 0.44, 1, 0.84, 0.065, 5, 0x644933, 'wood')
        for (const z of [-1.5, 3.5]) put(-5.78, base + 1.27, z, 0.84, 2.54, 0.12, 0x574637, 'wood')
        for (let k = 0; k < 24; k++)
          put(
            -5.8,
            base + 0.36 + (k % 5) * 0.44,
            -1 + rand() * 4,
            0.55,
            0.31,
            0.12,
            rand() < 0.5 ? 0x514334 : 0x4b5455,
            'wood',
          )
        put(0, base + 3.09, 0, 1.61, 0.15, 0.29, 0x605948, 'metal')
        for (const d of [-0.07, 0.07]) put(0, base + 3, d, 1.4, 0.05, 0.058, 0x96b2ac, 'lit')
        lamp(0, base + 2.81, 0, hospital ? 0xa3dacf : 0xf5cc9b, 6)
        lamp(0.04, base + 2.53, -4.77, 0xffa056, 3.2)
        lamp(4.85, base + 2.65, base ? -3.6 : 3.6, 0xa6bec5, 5)
      }
      put(0, -0.09, 0, 13, 0.22, 11, 0x837c71, 'wood')
      put(0, 6.87, 0, 13.7, 0.34, 11.7, 0x393936, 'metal')
      put(-1.6, 3.29, 0, 9.8, 0.22, 11, 0x75675b, 'wood')
      for (const s of [-1, 1]) put(4.9, 3.29, s * 4.25, 3.2, 0.22, 2.5, 0x75675b, 'wood')
      for (let k = 0; k < 20; k++) {
        const z = 3 - (k + 0.5) * 0.3,
          h = ((k + 0.5) * storey) / 20
        put(4.87, h - 0.09, z, 3.14, 0.18, 0.305, 0x807261, 'wood')
        put(4.86, h + 0.009, z + 0.14, 3.12, 0.024, 0.028, 0xbca36d)
        if (k % 2 === 0) put(3.38, h + 0.46, z, 0.055, 0.95, 0.055, 0x5a5550, 'metal')
      }
      const rail = new T.Mesh(this.shapes.box, this.mats.iron)
      rail.scale.set(0.09, 0.09, 6.95)
      rail.rotation.x = Math.atan(storey / 6)
      rail.position.set(3.38, 2.65, 0)
      root.add(rail)
      put(4.88, 3.93, 3, 3.1, 0.97, 0.11, 0x51453f, 'wood')
      put(3.31, 3.91, 0, 0.08, 1, 6, 0x554c42, 'metal')
      const door = (site.door = new T.Group())
      door.position.set(-1.1, 0, 5.5)
      root.add(door)
      const panel = new T.Mesh(this.shapes.box, this.mats.door)
      panel.position.set(1.1, 1.25, 0)
      panel.scale.set(2.2, 2.5, 0.13)
      door.add(panel)
      const handle = new T.Mesh(this.shapes.box, this.mats.iron)
      handle.scale.set(0.32, 0.07, 0.28)
      handle.position.set(1.94, 1.03, 0)
      door.add(handle)
      for (const s of [-1, 1]) {
        put(s * 1.14, 1.3, 5.62, 0.13, 2.6, 0.26, 0x36302a, 'wood')
        put(s * 6.24, 3.4, 5.72, 0.13, 6.8, 0.13, 0x4f5557, 'metal', 'trunk')
        for (const h of [0.6, 2.9, 5.8])
          put(s * 6.24, h, 5.72, 0.19, 0.11, 0.19, 0x392d28, 'metal', 'trunk')
      }
      put(0, 2.88, 6.32, 3.85, 0.14, 1.76, 0x363b3a, 'metal')
      put(0, 2.74, 6.31, 0.53, 0.12, 0.24, 0xff8c43, 'lit')
      lamp(0, 2.51, 6.87, 0xff9139, 6)
      if (zone === 4) {
        put(-3, 10.45, 0, 0.24, 7.2, 0.24, 0x42484b, 'metal', 'trunk')
        for (let k = 0; k < 6; k++)
          put(-3, 13.7 - k * 0.4, 0, 1.65 + k * 0.27, 0.046, 0.045, 0x78797d, 'metal')
        put(-3, 14.18, 0, 0.15, 0.19, 0.15, 0xff1a0b, 'lit')
      } else {
        for (const x of [-4, 4]) {
          put(x, 3.35, 6, 3.96, 0.16, 1.42, 0x686568, 'wall')
          put(x, 4.25, 6.64, 3.93, 0.07, 0.07, 0x292829, 'metal')
          for (let b = -6; b <= 6; b++)
            put(x + b * 0.32, 3.8, 6.64, 0.048, 0.91, 0.055, 0x34312c, 'metal')
        }
        if (rand() < 0.65) {
          put(-3.1, 8.32, -2, 3.1, 2.54, 3.1, 0x3f4844, 'metal', 'trunk')
          for (const h of [7.4, 8.95])
            put(
              -3.1,
              h,
              -2,
              h === 7.4 ? 3.06 : 2.61,
              0.11,
              h === 7.4 ? 3.06 : 2.61,
              0x272a2c,
              'metal',
              'trunk',
            )
        }
      }
      const cv = document.createElement('canvas')
      cv.width = 512
      cv.height = 86
      const pen = cv.getContext('2d')!
      pen.fillStyle = hospital ? '#4a0a0c' : '#162322'
      pen.fillRect(0, 0, 512, 86)
      pen.fillStyle = '#eec98b'
      pen.font = 'bold 37px monospace'
      pen.textAlign = 'center'
      pen.fillText(
        hospital
          ? 'ST. AGNES   /   EMERGENCY'
          : (zone === 4
              ? 'HALDEN • RELAY'
              : ['TENEMENTS', 'ST. AGNES', 'INFIRMARY', 'THE REGENT'][Math.floor(rand() * 4)]) +
              '  /  ' +
              String(Math.floor(rand() * 90 + 10)),
        256,
        56,
        490,
      )
      site.sign = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv) })
      site.sign.map!.colorSpace = T.SRGBColorSpace
      const sign = new T.Mesh(this.shapes.card, site.sign)
      sign.scale.set(4.5, 0.75, 1)
      sign.position.set(0, 3.55, 5.84)
      root.add(sign)
    }
    if (zone === 2) {
      // Two continuous road markings follow the contours at the block edges.
      for (let n = -22; n <= 22; n += 4) {
        for (const axis of [0, 1]) {
          const x = axis ? n : 23.7,
            z = axis ? 16 : n
          const slope = (y(x + axis, z + 1 - axis) - y(x - axis, z - 1 + axis)) / 2
          put(
            x,
            y(x, z) + 0.054,
            z,
            2.05 * Math.hypot(1, slope),
            0.04,
            0.16,
            0xd2ac65,
            'plain',
            'box',
            axis ? 0 : -Math.PI / 2,
            Math.atan(slope),
          )
        }
      }
      for (const s of [-1, 1]) {
        const x = s * 16,
          z = -13,
          h = y(x, z)
        put(x, h + 4.2, z, 0.26, 8.9, 0.26, 0x584234, 'wood', 'trunk')
        put(x, h + 8, z, 2.3, 0.15, 0.14, 0x57463b, 'wood')
        for (const offset of [-0.75, 0.75]) {
          for (let k = 0; k < 12; k++) {
            const u = (k + 0.5) / 12
            const dy = y(x, 35) - h
            put(
              x + offset,
              h + 8 + u * dy - 2.3 * Math.sin(u * Math.PI),
              z + u * 48,
              4.15,
              0.055,
              0.055,
              0x131e21,
              'plain',
              'box',
              -Math.PI / 2,
              Math.atan((dy - 7.23 * Math.cos(u * Math.PI)) / 48),
            )
          }
        }
      }
      for (const s of [-1, 1]) {
        const x = 13 * s,
          h = y(x, 12)
        put(x, h + 2.75, 12, 0.14, 5.7, 0.14, 0x434b50, 'metal', 'trunk')
        put(x, h + 5.52, 12, 1.24, 0.15, 0.52, 0xdead78, 'lit')
        lamp(x, h + 5.2, 12, 0xffba83, 22)
      }
    }
    // Keep smaller details independent of the layout seed.
    let growth = 1 + Math.floor(hash(i + 734, j - 452) * 2147483645)
    const sample = () => (growth = (growth * 16807) % 2147483647) / 2147483647
    let weatherSeed = 1 + Math.floor(hash(i + 48, j - 308) * 2147483645)
    const weather = () => (weatherSeed = (weatherSeed * 16807) % 2147483647) / 2147483647
    if (house) for (const base of [0, storey]) corridor(put, base, hospital, weather)
    if (zone !== 2) {
      for (let n = 0; n < 218; n++) {
        const x = weather() * 47 - 23.5,
          z = weather() * 47 - 23.5
        const edge = Math.min(Math.abs(x), Math.abs(z))
        if (
          edge < 1.35 ||
          (house && Math.abs(x) < 7 && Math.abs(z) < 11) ||
          shore(X + x, Z + z) < 1
        )
          continue
        const shade = weather() > 0.52 ? 0x898458 : 0x606846
        for (let k = 0; k < 4; k++) {
          const a = x + weather() - 0.5,
            b = z + weather() - 0.5
          const w = 0.44 + weather() * 0.83
          put(
            a,
            y(a, b),
            b,
            w,
            w * (edge < 2.55 ? 0.58 : 1),
            w,
            shade,
            'grass',
            'sedge',
            weather() * 6.28,
          )
        }
      }
      if (forest) {
        // Fine trunks below a high canopy leave the trail open at eye level.
        for (let n = 0; n < 54; n++) {
          const x = (n % 2 ? 1 : -1) * (2.5 + sample() * 20),
            z = sample() * 45 - 22.5
          if (
            Math.abs(z) < 2.6 ||
            shore(X + x, Z + z) < 4 ||
            (house && Math.max(Math.abs(x), Math.abs(z)) < 12) ||
            (id === '0,0' && z > 11 && z < 17)
          )
            continue
          const h = y(x, z),
            height = 10 + sample() * 15,
            d = 0.13 + sample() * 0.36,
            tilt = (sample() - 0.5) * 0.092
          obstacle(x, z, d * 0.4)
          put(
            x - height * 0.43 * tilt,
            h + height * 0.43,
            z,
            d,
            height,
            d,
            0x8b7866,
            'wood',
            'trunk',
            0,
            tilt,
          )
          put(
            x - height * 0.79 * tilt,
            h + height * 0.79,
            z,
            height * 0.39,
            height * 0.61,
            1,
            0x9bb29c,
            'leaf',
            'card',
            n,
          )
          for (let k = 0; k < 4; k++) {
            const l = 2.4 + k * 1.1 + sample(),
              way = k % 2 ? 1 : -1
            put(
              x - l * tilt + way * 0.24,
              h + l,
              z,
              0.075,
              0.71,
              0.078,
              0x7e705b,
              'wood',
              'trunk',
              0,
              way * (0.83 + sample()),
            )
          }
        }
      }
      for (let k = 0; k < (forest ? 26 : 11); k++) {
        const side = k % 2 ? 1 : -1
        const x = side * (2.2 + sample() * (k % 3 ? 4 : 18)),
          z = sample() * 44 - 22
        if (
          (house && Math.abs(z) < 10 && Math.abs(x) < 7) ||
          Math.abs(z) < 2 ||
          shore(X + x, Z + z) < 4
        )
          continue
        for (let n = 0; n < 3; n++) {
          const a = x + sample() - 0.5,
            b = z + sample() * 1.5 - 0.75
          decor.add('fern', a, y(a, b) - 0.065, b, 0.31 + sample() * 0.69, sample() * 6.28)
        }
        if (k % 5 === 0 && Math.abs(x) > 3.35 && !(id === '0,0' && z > 9)) {
          decor.add(k % 2 ? 'stump' : 'stone', x, y(x, z) - 0.22, z, 0.68 + sample() * 0.4, k)
          obstacle(x, z, 0.42)
        }
      }
      if (zone === 0 && shore(X, Z) > 20) {
        for (const s of [-1, 1]) {
          const x = s * (4.1 + sample() * 1.8),
            z = -7 + s * 2 + weather() * 3
          if (site.obstacles.some((o) => Math.hypot(o.x - X - x, o.z - Z - z) < 1.75)) continue
          decor.add('snag', x, y(x, z) - 0.42, z, 8.1 + sample() * 2, sample() * 6.28, 0.67)
          obstacle(x, z, 0.67)
          decor.add('stump', s * 2.92, y(s * 2.92, z + 2) - 0.13, z + 2, 0.85, s)
          obstacle(s * 2.92, z + 2, 0.37)
        }
      }
      if (zone === 1) {
        for (const s of [-1, 1]) {
          decor.add('angel', s * 4.5, 0, 7.3, 2.8, -s * 0.4)
          obstacle(s * 4.5, 7.3, 0.61)
          lamp(s * 4.5, 0.32, 8, 0xff7529, 2.8)
        }
      }
    }
    if (house) {
      const side = zone === 4 || sample() < 0.5 ? -1 : 1
      const angle = side * (0.08 + sample() * 0.42)
      const x = side * 5,
        z = 7.9
      decor.add('wagon', x, y(x, z), z, 4.5, angle)
      for (const d of [-1.38, 0, 1.38])
        obstacle(x + Math.cos(angle) * d, z - Math.sin(angle) * d, 0.87)
      decor.add('chair', -side * 2.55, 0, 6.75, 1, -side * 0.82)
      obstacle(-side * 2.55, 6.75, 0.35)
      if (zone === 2) {
        decor.add('hydrant', side * 2.9, 0, 6.81, 1)
        obstacle(side * 2.9, 6.81, 0.18)
        decor.add('bin', -side * 5.55, 0, 6.51, 1.34, -side * 0.19)
        obstacle(-side * 5.55, 6.51, 0.81)
        const duct = sample() > 0.5 ? -4 : 4
        put(duct, 7.54, 0.8, 3, 1, 1.76, 0x727670, 'metal')
        for (let n = 0; n < 10; n++)
          put(duct, 7.15 + n * 0.08, 1.72, 2.7, 0.04, 0.09, 0x222523, 'metal')
        for (let k = 0; k < 3; k++) {
          const px = -duct + k * 0.43,
            h = 1.26 + sample() * 2.29
          put(px, 7 + h / 2, 3, 0.29, h, 0.29, 0x7a6355, 'metal', 'trunk')
          put(px, 7 + h, 3, 0.39, 0.14, 0.39, 0x332d2b, 'metal', 'trunk')
        }
        for (const flank of [-1, 1]) {
          // Loose rain chains and overgrown balconies.
          for (let n = 0; n < 23; n++) {
            const px = flank * (2.1 + sample() * 3.84),
              length = 0.22 + sample() ** 2 * 1.72
            put(
              px,
              3.42 - length * 0.5,
              6.72,
              0.021,
              length,
              0.021,
              0x354032,
              'plain',
              'trunk',
              0,
              (sample() - 0.5) * 0.14,
            )
            for (let k = 0; k < 6; k++)
              put(
                px + Math.sin(k * 3.9) * 0.053,
                3.38 - (length * k) / 6,
                6.73,
                0.118,
                0.18,
                0.039,
                0x465235,
                'plain',
                'blade',
                k,
                Math.sin(k * 3.9),
              )
          }
        }
      }
      for (const s of [-1, 1]) {
        for (let b = 0; b < 3; b++)
          put(
            s * 3.79,
            0.99 + b * 0.54,
            5.87 + 0.035 * b,
            3.13,
            0.21,
            0.062,
            0x806044,
            'wood',
            'box',
            0,
            (sample() - 0.5) * 0.61,
          )
        for (let k = 0; k < 26; k++) {
          const px = s * (1.85 + sample() * 4.8),
            pz = 6.3 + sample() * 3.1
          put(
            px,
            y(px, pz) + 0.022,
            pz,
            0.18 + sample() * 0.15,
            0.014,
            0.21,
            k % 3 ? 0xa19d85 : 0x624435,
            'plain',
            'box',
            sample() * 6.28,
          )
        }
      }
      lamp(x, 1.35, 9.5, zone === 2 ? 0x95c7eb : 0xeb8654, 5)
    }
    if (hospital) {
      // The sealed isolation ward above the two accessible floors.
      put(0, 8.74, -1, 12, 3.6, 8, 0x758685, 'wall')
      put(0, 10.68, -1, 12.5, 0.31, 8.52, 0x434449, 'metal')
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const x = s * (1.6 + 1.67 * k)
          put(x, 8.66, 3.05, 1.31, 2, 0.12, k === 1 && s < 0 ? 0xb73120 : 0x142530, 'pane')
          put(x, 8.66, 3.15, 0.058, 2, 0.06, 0x333537, 'metal')
          put(x, 8.46, 3.15, 1.34, 0.06, 0.06, 0x333537, 'metal')
        }
        put(s * 1.58, 1.44, 7, 0.1, 2.88, 0.1, 0x857272, 'metal')
        obstacle(s * 1.58, 7, 0.12)
        put(s * 1.58, 2.48, 7, 0.16, 0.38, 0.16, 0xe42719, 'lit')
        lamp(s * 1.58, 2.36, 7.1, 0xff2d19, 6)
      }
      put(0, 5.41, 5.73, 0.58, 2.03, 0.22, 0x70dabb, 'lit')
      put(0, 5.41, 5.73, 2.03, 0.58, 0.23, 0x70dabb, 'lit')
      for (const base of [0, storey]) {
        put(-1.59, base + 0.046, 0, 9.58, 0.04, 10.9, 0x8f9c95, 'tile')
        for (const z of [-3.72, 2.28]) {
          const x = z > 0 ? -3 : 2.31
          obstacle(x, z, 0.64)
          put(x, base + 0.72, z, 1.17, 0.18, 2.13, 0x89928e, 'metal')
          put(x, base + 0.9, z, 1.11, 0.2, 2.08, 0xbcb199, 'plain')
          put(x, base + 1.05, z - 0.71, 0.86, 0.14, 0.44, 0xdad2bc)
          put(x, base + 1.014, z + 0.22, 1.16, 0.054, 1.11, 0x425955)
          for (const d of [-1, 1]) {
            put(x, base + 0.89, z + d, 1.21, 0.67, 0.072, 0x758985, 'metal')
            for (const side of [-1, 1])
              put(x + side * 0.48, base + 0.4, z + d * 0.92, 0.072, 0.76, 0.072, 0x707474, 'metal')
          }
          put(x + 0.67, base + 1.19, z - 0.78, 0.045, 2.36, 0.045, 0xa1a999, 'metal')
          put(x + 0.78, base + 2.29, z - 0.78, 0.31, 0.043, 0.05, 0x989899, 'metal')
          put(x + 0.88, base + 2.04, z - 0.78, 0.17, 0.37, 0.095, 0x682121)
        }
        decor.add('chair', -4.52, base + 0.07, 3.6, 1.13, 0.7)
        put(-3, base + 1.26, -1.68, 0.41, 0.5, 0.105, 0x9e1515, 'lit')
        lamp(-2.7, base + 1.5, -1, 0xe22615, 3)
      }
    }
    decor.finish()
    for (const b of batches.values()) {
      const mesh = new T.InstancedMesh(this.shapes[b.geo], this.mats[b.mat], b.ms.length)
      b.ms.forEach((m, k) => {
        mesh.setMatrixAt(k, m)
        mesh.setColorAt(k, b.cs[k])
      })
      mesh.receiveShadow = true
      mesh.castShadow = b.mat !== 'lit' && b.mat !== 'pane' && b.geo === 'box'
      if (['grass', 'paper', 'plaster'].includes(b.mat)) details.add(mesh)
      else root.add(mesh)
    }
    return site
  }
}
