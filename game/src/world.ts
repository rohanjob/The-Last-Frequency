import * as T from 'three'
import { asset } from './assets'
import { scenery, dressing } from './scenery'
import { center, missions } from './chapters'
import { walls, items, indexWalls, objective, type State } from './game'
export type Lamp = {
  x: number
  y: number
  z: number
  color: number
  power: number
}
export async function world(scene: T.Scene) {
  let seed = 43632
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const lamps: Lamp[] = [],
    doors = new Map<string, T.Group>(),
    pickups = new Map<string, T.Object3D>(),
    curtains: T.Mesh[] = []
  const detail = new T.Group(),
    base = new T.Group(),
    forest = new T.Group(),
    dark = new T.Group()
  scene.add(detail, base, forest, dark)
  const maps: Record<string, T.MeshStandardMaterial> = {}
  const standard = (color: number) => new T.MeshStandardMaterial({ color, roughness: 0.78 })
  const materials: Record<string, T.Material> = {
    plain: standard(0xffffff),
    light: new T.MeshBasicMaterial(),
    leaf: new T.MeshLambertMaterial({ side: T.DoubleSide }),
  }
  await Promise.all(
    ['wall', 'tile', 'metal', 'wood', 'road', 'duff'].map(async (name) => {
      const [map, normalMap, roughnessMap] = await Promise.all(
        ['', 'N', 'R'].map(async (suffix) => {
          const t = await new T.TextureLoader().loadAsync(asset('/' + name + suffix + '.webp'))
          t.wrapS = t.wrapT = T.RepeatWrapping
          t.anisotropy = 4
          return t
        }),
      )
      map.colorSpace = T.SRGBColorSpace
      const m = (maps[name] = new T.MeshStandardMaterial({
        map,
        normalMap,
        roughnessMap,
        roughness: 1,
        metalness: name === 'metal' ? 0.38 : 0,
        normalScale: new T.Vector2(0.57, 0.57),
      }))
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace(
          '#include <uv_vertex>',
          `
 #include <uv_vertex>
 mat4 worldInstance=modelMatrix*instanceMatrix;
 vec3 dims=vec3(length(worldInstance[0].xyz),length(worldInstance[1].xyz),length(worldInstance[2].xyz));
 vec2 axes=abs(normal.x)>.5?dims.zy:(abs(normal.y)>.5?dims.xz:dims.xy);
 vMapUv=uv*axes/3.+fract(instanceMatrix[3].xz*.65);
 vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`,
        )
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          vec2 stain = vMapUv*.21 + vec2(.15,.71);
          float patina=texture2D(map,stain).g;
          diffuseColor.rgb*=.76+.46*patina;
        `,
        )
      }
      materials[name] = m
    }),
  )
  const pack = await scenery(maps.wood)
  // Draw a cutout fir with individual twigs, then layer oblique cards around real trunks.
  const needles = document.createElement('canvas')
  needles.width = 512
  needles.height = 1024
  const brush = needles.getContext('2d')!
  function twig(x: number, y: number, dx: number, dy: number, size: number, depth: number) {
    brush.strokeStyle = depth > 0 ? '#394644' : random() > 0.47 ? '#667969' : '#354540'
    brush.lineWidth = size
    brush.beginPath()
    brush.moveTo(x, y)
    brush.lineTo(x + dx, y + dy)
    brush.stroke()
    if (depth <= 0) return
    const count = depth === 2 ? 20 : 9
    for (let j = 0; j < count; j++) {
      const f = (j + random()) / count,
        n = (random() * 0.4 + 0.45) * (1 - f * 0.7),
        a = j % 2 ? 1 : -1
      twig(
        x + dx * f,
        y + dy * f,
        dx * n * 0.52 + dy * n * a * 0.42,
        dy * n * 0.54 - dx * n * a * 0.39 + (depth === 2 ? 11 : -4),
        Math.max(1.3, size * 0.48),
        depth - 1,
      )
    }
  }
  for (let j = 0; j < 197; j++) {
    const y = 20 + random() * 863
    twig(
      256,
      y,
      (0.31 + random() * 0.69) * (j % 2 ? 1 : -1) * (y * 0.204 + 6),
      y * (0.04 + random() * 0.065),
      1.1 + y * 0.0035,
      2,
    )
  }
  const leaf = new T.CanvasTexture(needles)
  leaf.colorSpace = T.SRGBColorSpace
  materials.leaf = new T.MeshLambertMaterial({
    map: leaf,
    side: T.DoubleSide,
    alphaTest: 0.42,
  })
  const card = new T.PlaneGeometry()
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    ball = new T.SphereGeometry(0.5, 12, 9),
    pine = new T.ConeGeometry(0.5, 1, 9),
    rock = new T.DodecahedronGeometry(0.5)
  const groups = new Map<
    string,
    {
      root: T.Group
      geo: T.BufferGeometry
      mat: string
      transforms: T.Matrix4[]
      colors: T.Color[]
    }
  >()
  const f = new T.Object3D()
  let root = base
  function put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    mat = 'plain',
    geo: T.BufferGeometry = cube,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    const key = root.id + '-' + mat + '-' + geo.id + '-' + (root === forest ? 0 : center(x))
    if (!groups.has(key)) groups.set(key, { root, geo, mat, transforms: [], colors: [] })
    const g = groups.get(key)!
    f.position.set(x, y, z)
    f.scale.set(w, h, d)
    f.rotation.set(rx, ry, rz)
    f.updateMatrix()
    g.transforms.push(f.matrix.clone())
    g.colors.push(new T.Color(c).multiplyScalar(mat === 'light' ? 3.5 : 0.87 + 0.18 * random()))
  }
  const steel = 0x849392,
    paint = 0xbcc7bf,
    green = 0x59847b,
    black = 0x1e282a,
    red = 0xa52b21,
    warm = 0xffb271,
    blue = 0xb9ecff
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    width: number,
    rot = 0,
    color = '#e7eee3',
    bg = '#193735',
    ratio = 6,
  ) {
    const cv = document.createElement('canvas')
    cv.width = 768
    cv.height = Math.floor(768 / ratio)
    const c = cv.getContext('2d')!
    c.fillStyle = bg
    c.fillRect(0, 0, 768, cv.height)
    c.strokeStyle = color
    c.lineWidth = 3
    c.strokeRect(7, 7, 754, cv.height - 14)
    c.fillStyle = color
    c.font = 'bold ' + Math.min(cv.height * 0.57, 1150 / text.length) + 'px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 384, cv.height * 0.52, 715)
    for (let j = 0; j < 1200; j++) {
      c.fillStyle = 'rgba(14,16,10,' + random() * 0.45 + ')'
      c.fillRect(random() * 768, random() * cv.height, random() * 6, random() * 4)
    }
    const tex = new T.CanvasTexture(cv)
    tex.colorSpace = T.SRGBColorSpace
    const plane = new T.Mesh(
      new T.PlaneGeometry(width, width / ratio),
      new T.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0x515956,
      }),
    )
    plane.position.set(x, y, z)
    plane.rotation.y = rot
    scene.add(plane)
    return plane
  }
  const lamp = (x: number, y: number, z: number, color: number, power: number) =>
    lamps.push({ x, y, z, color, power })
  function local(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    glow = false,
  ) {
    const mesh = new T.Mesh(cube, glow ? new T.MeshBasicMaterial({ color: col }) : standard(col))
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  const contact = document.createElement('canvas')
  contact.width = contact.height = 128
  const context = contact.getContext('2d')!,
    gradient = context.createRadialGradient(64, 64, 1, 64, 64, 64)
  gradient.addColorStop(0, '#000e')
  gradient.addColorStop(0.58, '#0008')
  gradient.addColorStop(1, '#0000')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(contact),
    transparent: true,
    depthWrite: false,
  })
  const floorPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  function shadow(x: number, z: number, w: number, d: number) {
    const mesh = new T.Mesh(floorPlane, shade)
    mesh.scale.set(w, 1, d)
    mesh.position.set(x, 0.009, z)
    dark.add(mesh)
    return mesh
  }
  put(0, -0.11, -14, 20, 0.22, 28, 0xd3d7cd, 'tile')
  put(40, -0.11, -11, 16, 0.22, 22, 0x738e87, 'tile')
  put(0, -0.12, 16, 75, 0.23, 32, 0x929da6, 'road')
  put(40, -0.12, -33, 30, 0.23, 22, steel, 'road')
  for (const [x, z, w, d] of [
    [0, -14, 20, 28],
    [40, -11, 16, 22],
  ])
    put(x, 3.65, z, w, 0.32, d, 0x919994, 'wall')
  let drawer: T.Mesh | undefined
  for (const b of walls) {
    let { x, z, w, d, id, kind } = b
    if (kind === 'limit') continue
    const side = w < d,
      rot = side ? Math.PI / 2 : 0,
      len = Math.max(w, d)
    root = base
    if (kind === 'wall') {
      put(x, 1.75, z, w, 3.5, d, 0xd3cebc, 'wall')
      put(
        x,
        0.63,
        z,
        w + (side ? 0.026 : 0),
        1.26,
        d + (side ? 0 : 0.026),
        x > 20 ? 0x526c6f : green,
        'wall',
      )
      root = detail
      for (const [y, h, c] of [
        [0.09, 0.18, black],
        [1.23, 0.09, steel],
        [0.83, 0.105, 0x444537],
        [3.41, 0.14, 0x747979],
      ])
        put(x, y, z, len, h, 0.31, c, 'metal', cube, rot)
      for (let j = 0; j < len * 2; j++) {
        const off = (random() - 0.5) * len,
          l = random() ** 3 * 1.5
        put(
          x + (side ? 0 : off),
          3.45 - l / 2,
          z + (side ? off : 0),
          0.01 + random() * 0.072,
          0.04 + l,
          0.225,
          0x8e8978,
          'wall',
          cube,
          rot,
        )
      }
      continue
    }
    if (kind === 'door') {
      put(x, 3.01, z, 2.23, 1, 0.23, paint, 'wall', cube, rot)
      for (const a of [-1, 1])
        put(
          x + (side ? 0 : a * 1.09),
          1.27,
          z + (side ? a * 1.09 : 0),
          0.12,
          2.54,
          0.34,
          black,
          'metal',
          cube,
          rot,
        )
      put(x, 2.53, z, 2.25, 0.12, 0.34, black, 'metal', cube, rot)
      const g = new T.Group()
      g.position.set(x, 0, z)
      g.rotation.y = rot
      scene.add(g)
      doors.set(id, g)
      for (const a of [-1, 1]) {
        const wing = new T.Group()
        g.add(wing)
        wing.position.x = a * 0.55
        local(
          wing,
          0,
          1.24,
          0,
          1.08,
          2.48,
          0.12,
          id === 'entry' ? 0x552c26 : id === 'surgery' ? 0x6c3632 : 0x395655,
        )
        local(wing, 0, 1.75, 0, 0.49, 0.64, 0.132, 0x1b262c)
        local(wing, 0, 1.75, 0, 0.4, 0.55, 0.14, 0x54707a)
        local(wing, -a * 0.425, 1.15, 0, 0.055, 0.42, 0.26, steel)
        local(wing, 0, 0.21, 0, 1.03, 0.39, 0.14, 0x465152)
      }
      const name = items.find((i) => i.id === id)!.label.toUpperCase()
      for (const a of [1, -1])
        sign(
          name,
          x + (side ? a * 0.18 : 0),
          2.91,
          z + (side ? 0 : a * 0.18),
          2.05,
          rot + (a < 0 ? Math.PI : 0),
          '#fff2cd',
          id === 'surgery' ? '#772723' : '#173432',
        )
      continue
    }
    if (kind === 'wing') {
      put(x, 1.8, z, w, 3.6, d, paint, 'wall')
      put(x, 0.62, z, w + 0.04, 1.24, d + 0.04, center(x) === 80 ? 0x486277 : 0x755243, 'wall')
      put(x, 1.25, z, w + 0.08, 0.1, d + 0.08, steel, 'metal')
      continue
    }
    if (kind === 'fence') {
      const l = Math.max(w, d)
      for (let j = 0; j < l; j += 0.4) {
        const off = j - l / 2
        put(x + (side ? 0 : off), 1.08, z + (side ? off : 0), 0.046, 2.15, 0.046, black, 'metal')
        put(x + (side ? 0 : off), 2.24, z + (side ? off : 0), 0.13, 0.31, 0.13, steel, 'metal', pine)
      }
      for (const y of [0.72, 1.64, 1.86]) put(x, y, z, l, 0.078, 0.08, black, 'metal', cube, rot)
      continue
    }
    if (kind === 'trunk') {
      const height = 15 + 4 * Math.sin(x * 2.36 + z)
      put(x, height * 0.46, z, 0.76, height, 0.75, 0x836550, 'wood', tube)
      for (let j = 0; j < 4; j++)
        put(x, height * 0.73, z, 5.3, height * 0.87, 1, 0x89aba5, 'leaf', card, j * 0.83 + x)
      for (let j = 0; j < 6; j++)
        put(
          x + 0.51 * Math.sin(j),
          0.1,
          z + 0.54 * Math.cos(j),
          0.45,
          0.8,
          1.1,
          0x564732,
          'wood',
          rock,
          j,
        )
      continue
    }
    if (kind === 'crypt') {
      put(x, 0.19, z, w, 0.38, d, steel, 'wall')
      put(x, 1, z, 1.89, 1.26, 1.2, 0x9b998a, 'wall')
      put(x, 1.69, z, 2.16, 0.2, 1.48, paint, 'wall')
      put(x, 2, z, 1.88, 0.62, 1.26, steel, 'wall', cube, 0, 0, 0)
      put(x, 2.65, z, 0.13, 1.24, 0.13, black, 'metal')
      put(x, 2.88, z, 0.72, 0.13, 0.14, black, 'metal')
      for (const a of [-1, 1]) put(x + a * 0.73, 1, z + 0.62, 0.18, 1.28, 0.19, paint, 'wall', tube)
      sign('IN MEMORIAM', x, 1.1, z + 0.61, 1.18, 0, '#ddd6bc', '#393931', 4)
    }
    if (kind === 'scanner') {
      put(x, 0.64, z, w, 1.26, d, steel, 'metal')
      put(x, 1.28, z, w - 0.14, 0.14, d, paint, 'wall')
      const ring = new T.Mesh(new T.TorusGeometry(0.79, 0.22, 12, 32), standard(0x98aeb6))
      ring.position.set(x, 1.65, z - 0.46)
      base.add(ring)
      put(x, 1.45, z + 1.52, 1.15, 0.12, 0.12, 0x45bbda, 'light')
      lamp(x, 2.24, z + 0.33, 0x52caff, 4)
    }
    if (kind === 'cabinet') {
      put(x, 1.36, z, w, 2.71, d, 0x605747, 'metal')
      for (let j = 0; j < 7; j++)
        for (const a of [-1, 1]) {
          put(x + a * w * 0.5, 0.26 + j * 0.36, z, 0.06, 0.32, d - 0.12, steel, 'metal')
          put(x + a * (w * 0.5 + 0.04), 0.26 + j * 0.36, z, 0.09, 0.054, 0.41, black, 'metal')
        }
    }
    if (kind === 'altar') {
      const n = Number(id.slice(1)),
        task = missions[n].task
      put(x, 0.54, z, 0.75, 1.08, 0.7, n >= 20 ? 0x98998d : 0x866846, n >= 20 ? 'wall' : 'wood')
      put(x, 1.1, z, 0.96, 0.1, 0.76, steel, 'metal')
      if (['734', '883', 'final', 'tape'].includes(task)) {
        put(x, 1.42, z, 0.76, 0.54, 0.41, black, 'metal')
        put(x, 1.46, z + 0.223, 0.6, 0.16, 0.025, warm, 'light')
        for (let j = 0; j < 18; j++)
          put(x - 0.26 + j * 0.03, 1.46, z + 0.244, 0.012, 0.02 + random() * 0.11, 0.01, black)
        for (const s of [-1, 1])
          put(x + s * 0.23, 1.28, z + 0.23, 0.1, 0.07, 0.1, steel, 'metal', tube, 0, Math.PI / 2)
        put(x, 2.04, z, 0.027, 0.94, 0.027, steel, 'metal', tube, 0, 0, 0.21)
      } else if (n === 16 || n === 23) {
        put(x, 1.41, z, 0.48, 0.47, 0.48, 0x988449, 'metal', tube)
        put(x, 1.18, z, 0.63, 0.084, 0.63, 0x988449, 'metal', tube)
      } else if (n === 10 || task === 'switch' || task === 'gate') {
        put(x, 1.42, z, 0.26, 0.49, 0.26, 0xff993e, 'light', tube)
        for (let j = 0; j < 6; j++)
          put(
            x + Math.sin(j * 1.047) * 0.138,
            1.42,
            z + Math.cos(j * 1.047) * 0.138,
            0.022,
            0.53,
            0.022,
            black,
            'metal',
            tube,
          )
        put(x, 1.18, z, 0.34, 0.07, 0.34, black, 'metal', tube)
        put(x, 1.7, z, 0.36, 0.13, 0.36, black, 'metal', tube)
      } else if (/^\d/.test(task)) {
        put(x, 1.34, z, 0.77, 0.39, 0.58, 0x523926, 'wood')
        put(x, 1.38, z + 0.31, 0.19, 0.14, 0.04, 0xb59a59, 'metal')
      } else {
        put(x, 1.17, z, 0.35, 0.032, 0.41, 0xefe1b5, 'plain', cube, 0.22)
        put(x, 1.2, z, 0.19, 0.025, 0.05, red)
      }
      sign(
        'No. ' + String((n % 10) + 1).padStart(2, '0'),
        x,
        0.78,
        z + 0.362,
        0.57,
        0,
        '#f6e9c6',
        '#302b22',
        3,
      )
      continue
    }
    shadow(x, z, w * 1.85, d * 1.9)
    if (kind === 'bed' || kind === 'surgeryBed') {
      const op = kind === 'surgeryBed',
        y = op ? 1 : 0.71
      put(x, y - 0.12, z, w, 0.1, d, steel, 'metal')
      put(x, y, z, w - 0.075, 0.19, d - 0.09, op ? black : 0xc8c0a9, 'wall')
      root = detail
      if (!op) {
        put(x, y + 0.15, z - 0.67, 0.8, 0.18, 0.44, paint, 'wall', ball, 0.16)
        put(x, y + 0.125, z + 0.33, w + 0.04, 0.09, 1.05, 0x7a9998, 'wall', cube, 0.026)
        for (let k = 0; k < 9; k++)
          put(x, y + 0.18, z + 0.04 + k * 0.09, 1.12, 0.015, 0.02, 0x5e7472, 'plain', cube, 0.025)
      }
      for (const a of [-1, 1]) {
        for (const s of [-1, 1]) {
          put(
            x + a * (w / 2 - 0.045),
            y * 0.76,
            z + s * (d / 2 - 0.065),
            0.055,
            y * 1.38,
            0.055,
            steel,
            'metal',
            tube,
          )
          put(
            x + a * (w / 2 - 0.045),
            0.094,
            z + s * (d / 2 - 0.065),
            0.18,
            0.068,
            0.18,
            black,
            'plain',
            tube,
            0,
            0,
            Math.PI / 2,
          )
        }
        for (let j = 0; j < 3; j++)
          put(
            x,
            y + 0.13 * j,
            z + a * (d / 2 - 0.06),
            0.044,
            w,
            0.044,
            steel,
            'metal',
            tube,
            0,
            0,
            Math.PI / 2,
          )
      }
      if (op) {
        put(x, 2.94, z, 0.065, 1.1, 0.065, steel, 'metal', tube)
        put(x, 2.42, z, 1.34, 0.23, 1.34, paint, 'metal', tube)
        for (let j = 0; j < 7; j++)
          put(
            x + 0.42 * Math.sin(j * 0.898),
            2.29,
            z + 0.42 * Math.cos(j * 0.898),
            0.29,
            0.06,
            0.29,
            blue,
            'light',
            tube,
          )
        lamp(x, 2.14, z, blue, 8)
      }
    }
    if (kind === 'locker') {
      put(x, 1.15, z, w, 2.3, d, steel, 'metal')
      put(x, 1.12, z + 0.44, w - 0.07, 2.18, 0.045, 0x344a4c, 'metal')
      for (let k = 0; k < 7; k++) put(x, 1.67 + k * 0.055, z + 0.468, 0.72, 0.025, 0.024, black)
      put(x - 0.32, 1, z + 0.5, 0.05, 0.28, 0.08, paint, 'metal')
      sign('HIDE', x, 1.43, z + 0.485, 0.53, 0, '#eee', '#263237', 3.2)
    }
    if (kind === 'desk' || kind === 'table') {
      put(
        x,
        0.85,
        z,
        w,
        0.085,
        d,
        kind === 'desk' ? 0xdcc4ad : steel,
        kind === 'desk' ? 'wood' : 'metal',
      )
      for (const a of [-1, 1]) put(x + a * (w / 2 - 0.06), 0.43, z, 0.09, 0.85, d - 0.04, steel, 'metal')
      if (kind === 'desk') {
        put(x, 0.45, z, w - 0.14, 0.79, d - 0.19, green, 'wood')
        if (id) {
          const g = new T.Group()
          scene.add(g)
          drawer = local(g, x, 0.65, z + 0.54, 1.3, 0.28, 0.17, 0x755039)
          local(g, x, 0.65, z + 0.65, 0.45, 0.04, 0.09, steel)
          drawer.userData.handle = g.children[1]
        }
      }
      root = detail
      for (let j = 0; j < 5; j++)
        put(
          x + (random() - 0.5) * (w - 0.5),
          0.9 + j * 0.003,
          z + (random() - 0.5) * (d - 0.4),
          0.21,
          0.003,
          0.29,
          0xe2d9b6,
          'wall',
          cube,
          random(),
        )
    }
    if (kind === 'shelf') {
      for (let j = 0; j < 6; j++) {
        put(x, 0.2 + j * 0.41, z, w, 0.05, d, steel, 'metal')
        root = detail
        for (let k = 0; k < 9; k++) {
          const tall = 0.12 + random() * 0.22
          put(
            x,
            0.23 + j * 0.41 + tall / 2,
            z - 1.1 + 0.27 * k,
            0.5,
            tall,
            0.1 + random() * 0.15,
            [0x7c6550, 0x7d8474, 0x513831][k % 3],
            'wood',
            cube,
            0,
            random() * 0.13,
          )
        }
      }
      for (const a of [-1, 1]) put(x, 1.22, z + (a * d) / 2, w, 2.44, 0.056, steel, 'metal')
    }
    if (kind === 'tank') {
      put(x, 1.51, z, 1.35, 3, 1.35, 0x395359, 'metal', tube)
      for (const y of [0.16, 0.46, 2.68, 2.94]) put(x, y, z, 1.54, 0.15, 1.54, steel, 'metal', tube)
      put(x, 1.52, z + 0.67, 0.1, 1.75, 0.1, 0x5effd6, 'light')
    }
  }
  root = base
  for (const i of items) {
    const { x, z, id, kind } = i
    if (kind === 'lift' && id !== 'lift') continue
    if (['locker', 'door', 'mission'].includes(kind)) continue
    if (['radio', 'screen', 'core'].includes(kind)) {
      const a = kind === 'screen' ? -0.12 : -0.29
      put(x, 1.2, z + a, 0.91, 0.59, 0.48, black, 'metal')
      put(x, 1.25, z + a + 0.25, 0.77, 0.29, 0.035, kind === 'core' ? 0x62cdbe : 0xe49c52, 'light')
      for (let j = 0; j < 23; j++)
        put(x - 0.34 + j * 0.031, 1.23, z + a + 0.272, 0.012, 0.04 + random() * 0.16, 0.01, black)
      for (const s of [-1, 1])
        put(x + s * 0.29, 1, z + a + 0.25, 0.09, 0.08, 0.09, steel, 'metal', tube, 0, Math.PI / 2)
      put(x - 0.32, 1.84, z + a, 0.017, 0.89, 0.017, steel, 'metal', tube, 0, 0, 0.23)
      lamp(x, 1.57, z + 0.15, warm, 2)
      continue
    }
    if (id === 'lift') {
      put(0, 1.36, -27.8, 2.7, 2.72, 0.18, steel, 'metal')
      put(0, 1.36, -27.69, 0.04, 2.72, 0.04, black)
      for (const side of [-1, 1]) {
        put(side * 1.43, 1.4, -27.67, 0.17, 2.8, 0.31, black, 'metal')
        put(side * 1.41, 1.4, -27.5, 0.055, 2.74, 0.035, 0xffba44, 'light')
        put(side * 0.68, 0.18, -27.66, 1.3, 0.26, 0.08, black, 'metal')
      }
      put(0, 2.88, -27.65, 3.06, 0.57, 0.32, black, 'metal')
      sign('↑  SERVICE LIFT  /  02', 0, 2.88, -27.46, 2.9, 0, '#ffdb86', '#182327')
      sign('FLOOR  02', 0, 1.88, -27.59, 1.42, 0, '#ffe1a0', '#131919', 5)
      put(0.75, 1.43, -27.64, 0.27, 0.51, 0.11, black, 'metal')
      sign('↑   LIFT', 0, 2.55, -21.2, 1.84, 0, '#ffdc83', '#182327', 5)
      put(0.75, 1.43, -27.55, 0.15, 0.15, 0.08, 0xffc647, 'light')
      lamp(0, 2.5, -26.6, 0xffbe75, 8)
      continue
    }
    if (id === 'power') {
      put(47.76, 1.54, z, 0.3, 1.21, 1, black, 'metal')
      put(47.53, 1.55, z, 0.26, 0.49, 0.21, red, 'light')
      sign('POWER', 47.52, 2.38, z, 1.55, -Math.PI / 2)
      lamp(46.8, 1.8, z, 0xff6844, 5)
      continue
    }
    if (id === 'end') continue
    const g = new T.Group()
    g.position.set(x, 0.94, z - 0.14)
    scene.add(g)
    pickups.set(id, g)
    if (kind === 'note' || id === 'drawer') {
      local(g, 0, 0, 0, 0.34, 0.045, 0.35, 0xffedbc, true)
      local(g, 0, 0.025, 0, 0.23, 0.01, 0.025, red)
      g.rotation.y = 0.25
    } else {
      local(g, 0, 0.06, 0, 0.29, 0.19, 0.16, kind === 'med' ? 0xbd4635 : 0xbaa26d)
      local(g, 0, 0.06, 0.085, 0.15, 0.044, 0.02, 0xffefcd, true)
      local(g, 0, 0.06, 0.087, 0.04, 0.148, 0.02, 0xffefcd, true)
    }
    local(g, 0, 0.27, 0, 0.024, 0.024, 0.024, 0xffe7ab, true)
  }
  sign('HALDEN   /   NEUROLOGY', 0, 3.1, -7.81, 3.25)
  sign('←  WARD A      |      RECORDS  →', 0, 2.56, -7.79, 3.65, 0, '#fff', '#202d31', 10)
  sign('←  THEATRE     |     OBSERVATION  →', 0, 2.82, -17.96, 3.86, 0, '#ffdfc9', '#472322', 9)
  sign('RECEPTION', -3, 1.9, -7.81, 2.58)
  sign('06    /    I. BELL', -7.98, 1.73, -17.82, 1.54)
  sign('ARCHIVES', 8.32, 1.91, -17.82, 2.13)
  sign('NEURAL   ARRAY    06', 43, 2.18, -21.79, 2.85)
  sign('EMERGENCY POWER   →', 42.7, 2.07, -11.8, 2.56)
  sign('EXIT', 40, 3.25, -21.74, 1, 0, '#a5ffde', '#003529', 4)
  for (const [x, z] of [
    [0, -3],
    [0, -10],
    [0, -16],
    [0, -22],
    [0, -26],
    [-6, -13],
    [6, -13],
    [6, -22],
    [-6, -26],
    [40, -5],
    [40, -10],
    [40, -15],
    [40, -19],
  ]) {
    const c = z === -22 || (z === -10 && x === 40) ? 0xff5937 : x === 6 ? warm : blue
    put(x, 3.39, z, 1.85, 0.15, 0.45, black, 'metal')
    for (const s of [-1, 1]) put(x, 3.29, z + s * 0.1, 1.68, 0.055, 0.051, c, 'light')
    lamp(x, 3.03, z, c, z === -16 ? 3 : 10)
  }
  root = detail
  // Tangled cable drops, chart placards, stools and intravenous stands.
  for (const [x, z] of [
    [-0.94, -14.5],
    [0.76, -20.2],
    [3.2, -5.8],
    [-5.4, -21],
    [39, -9],
    [43, -16],
  ]) {
    for (let k = 0; k < 3; k++) {
      const length = 0.53 + random() * 0.7
      const path = new T.CatmullRomCurve3([
        new T.Vector3(x, 3.49, z),
        new T.Vector3(x + 0.15 * k, 3.28, z + 0.5),
        new T.Vector3(x + 0.18, 3.5 - length, z + 1),
        new T.Vector3(x - 0.09, 3.62, z + 2),
      ])
      const wire = new T.Mesh(new T.TubeGeometry(path, 14, 0.017, 5, false), standard(0x171818))
      detail.add(wire)
    }
  }
  for (const [x, z] of [
    [-7.9, -10.74],
    [-5.12, -10.91],
    [-7.38, -23.45],
    [-8.99, -14.83],
  ]) {
    put(x, 1.04, z, 0.035, 2.08, 0.035, steel, 'metal', tube)
    put(x, 2, z, 0.5, 0.025, 0.025, steel, 'metal')
    put(x + 0.19, 1.76, z, 0.17, 0.31, 0.09, paint, 'wall')
    put(x + 0.19, 1.69, z, 0.16, 0.14, 0.1, 0x733424, 'metal')
    put(x + 0.19, 1.29, z, 0.012, 0.6, 0.012, black)
    for (const a of [-1, 1]) put(x, 0.12, z, 0.55, 0.045, 0.055, steel, 'metal', cube, a * 0.77)
  }
  for (const [x, z] of [
    [-1.8, -10],
    [-1.8, -21],
    [1.8, -16],
    [1.8, -26],
  ]) {
    const rot = (-Math.sign(x) * Math.PI) / 2
    sign('CAUTION', x, 1.95, z, 0.65, rot, '#181f1f', '#e6b755', 3.6)
    sign('RESTRICTED ACCESS', x, 1.78, z, 0.65, rot, '#222', '#ddd', 5)
  }
  for (const x of [-1.71, -1.48, 1.65, 33, 33.36, 46.5]) {
    const low = x > 22
    put(
      x,
      3.19,
      low ? -11 : -18,
      0.14,
      low ? 22 : 20,
      0.14,
      x > 0 ? 0x6f4330 : steel,
      'metal',
      tube,
      0,
      Math.PI / 2,
    )
    for (let j = 0; j < 11; j++)
      put(x, 3.19, (low ? -0.5 : -8) - j * 1.9, 0.21, 0.12, 0.21, black, 'metal', tube, 0, Math.PI / 2)
  }
  for (const s of [-1, 1])
    for (const z of [-5, -11, -15, -23, -26]) {
      const x = 9.84 * s
      put(x, 2.19, z, 0.12, 1.88, 2.37, black, 'metal')
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 3; k++)
          put(
            x - 0.068 * s,
            1.64 + k * 0.56,
            z - 0.83 + j * 0.55,
            0.035,
            0.49,
            0.49,
            random() > 0.2 ? 0x263843 : 0x0d1419,
            'light',
          )
      put(x - 0.13 * s, 1.22, z, 0.35, 0.1, 2.5, steel, 'metal')
    }
  for (const x of [-7.32, -4.78, 7.9]) {
    const geo = new T.PlaneGeometry(2.35, 2.36, 40, 10)
    const pos = geo.attributes.position
    for (let j = 0; j < pos.count; j++) pos.setZ(j, Math.sin(pos.getX(j) * 24) * 0.067)
    geo.computeVertexNormals()
    const cloth = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: 0x9faf9c,
        side: T.DoubleSide,
        roughness: 1,
        map: maps.wall.map,
      }),
    )
    cloth.rotation.y = Math.PI / 2
    cloth.position.set(x, 1.96, -10.06)
    curtains.push(cloth)
    detail.add(cloth)
    put(x, 3.22, -10, 0.044, 2.67, 0.044, steel, 'metal', tube, 0, Math.PI / 2)
  }
  for (let j = 0; j < 480; j++) {
    const x = (random() - 0.5) * 19,
      z = -random() * 27.7
    const glass = j % 3 === 0,
      scale = random() * 0.14 + 0.03
    put(
      x,
      0.012 + random() * 0.007,
      z,
      scale,
      0.004,
      scale * 1.45,
      glass ? 0x889b9a : j % 2 ? 0x817362 : 0xb3afa5,
      glass ? 'metal' : 'wall',
      cube,
      random() * 6,
    )
  }
  // Approach, mountain ridges, service canopy and rooftop beacons.
  root = forest
  put(0, 8.23, -5.1, 21, 9.14, 10.2, 0x626762, 'wall')
  for (const x of [-15, 15]) put(x, 5.39, -6, 10, 10.8, 12, steel, 'wall')
  for (let j = -8; j <= 8; j++) {
    const x = j * 2.3
    put(x - 1.09, 6, 0.2, 0.26, 12, 0.45, 0x757878, 'wall')
    for (let k = 0; k < 4; k++) {
      const y = 2.15 + k * 2.85
      if (Math.abs(j) < 2 && k < 3) continue
      put(x, y, 0.16, 1.58, 2.1, 0.2, black, 'metal')
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          put(
            x + a * 0.35,
            y + b * 0.46,
            0.271,
            0.61,
            0.82,
            0.04,
            random() < 0.16 ? 0x3a4d58 : 0x081219,
            'light',
          )
      put(x, y - 1.1, 0.23, 1.76, 0.13, 0.5, steel, 'wall')
    }
  }
  put(0, 3.58, 1.42, 7, 0.34, 3.5, 0x787f7c, 'wall')
  for (const s of [-1, 1]) put(s * 3, 1.75, 2.77, 0.35, 3.5, 0.35, steel, 'wall')
  sign('HALDEN    INSTITUTE', 0, 5.16, 0.55, 5.82, 0, '#c7c6ad', '#2e3839', 7)
  put(0, 8.3, 0.52, 2.31, 0.55, 0.16, 0xff2115, 'light')
  put(0, 8.3, 0.53, 0.55, 2.31, 0.17, 0xff2115, 'light')
  lamp(0, 8.25, 1.42, 0xff261c, 37)
  lamp(0, 3.07, 2.16, 0xff4424, 15)
  put(0, 3.32, 2.1, 0.42, 0.15, 0.42, 0xff381b, 'light', tube)
  for (let j = 0; j < 175; j++) {
    const x = (random() > 0.5 ? 1 : -1) * (5.5 + random() * 29),
      z = 1 + random() * 32,
      height = 6 + random() * 13
    put(x, height * 0.45, z, 0.37, height, 0.37, 0x27221f, 'wood', tube)
    for (let k = 0; k < (Math.abs(x) < 13 ? 4 : 2); k++)
      put(x, height * 0.53, z, height * 0.48, height, 1, 0x93a6a6, 'leaf', card, k * 1.34 + j)
    if (Math.abs(x) < 12)
      for (let k = 0; k < 3; k++)
        put(x + random() - 0.5, 1, z + random() - 0.5, 2, 2.5, 1, 0x839b89, 'leaf', card, random() * 3)
  }
  for (let j = 0; j < 42; j++) {
    const s = j % 2 ? 1 : -1,
      x = 40 + s * (4.6 + random() * 9),
      z = -21 - random() * 18,
      height = 7 + random() * 11
    put(x, height * 0.44, z, 0.34, height * 0.86, 0.34, 0x332c2a, 'wood', tube)
    for (let k = 0; k < 2; k++)
      put(x, height * 0.5, z, height * 0.5, height, 1, 0x9aa7a4, 'leaf', card, k * 1.5 + j)
  }
  for (let j = 0; j < 550; j++) {
    const x = (j % 2 ? 1 : -1) * (2.1 + random() * 4.8),
      z = random() * 19
    put(
      x,
      0.008,
      z,
      0.06 + random() * 0.15,
      0.025,
      0.04 + random() * 0.19,
      random() > 0.6 ? 0x644834 : 0x34473b,
      'plain',
      rock,
      random() * 4,
    )
  }
  for (let j = 0; j < 5; j++) {
    const x = -3 + j * 2
    put(x, 13.2, 0.12, 0.07, 1.2, 0.07, steel, 'metal', tube)
    put(x, 13.6, 0.12, 2, 0.04, 0.04, steel, 'metal')
  }
  for (const x of [-5, 4.6]) {
    put(x, 14.42, -1, 0.15, 4.5, 0.15, black, 'metal', tube)
    put(x, 16.69, -1, 0.15, 0.19, 0.15, 0xf71504, 'light')
    for (let j = 0; j < 6; j++) put(x, 16 - j * 0.28, -1, 1.6 - j * 0.14, 0.035, 0.045, black, 'metal')
  }
  for (let j = 0; j < 56; j++) {
    const x = random() * 130 - 54
    put(
      x,
      0,
      -44 - random() * 12,
      20 + random() * 22,
      14 + random() * 42,
      28,
      0x263e4c,
      'plain',
      rock,
      random(),
      random() * 0.6,
    )
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      put(s * 5.58, 0.65, 1 + j * 3, 0.17, 1.3, 0.17, steel, 'metal')
      put(40 + s * 4, 0.65, -22 - j * 2, 0.27, 1.3, 0.27, steel, 'metal')
    }
    put(s * 5.58, 0.99, 10, 0.15, 0.2, 19, steel, 'metal')
    put(40 + s * 4, 1, -28, 0.2, 0.15, 12, steel, 'metal')
  }
  for (const x of [-4, 4, 37, 43]) {
    let z = x < 10 ? 9 : -30
    put(x, 2.51, z, 0.11, 5, 0.11, steel, 'metal', tube)
    put(x, 5, z, 0.71, 0.16, 0.71, black, 'metal', tube)
    put(x, 4.9, z, 0.49, 0.09, 0.49, warm, 'light', tube)
    lamp(x, 4.56, z, warm, 23)
  }
  put(40, 8, -34, 0.35, 16, 0.35, black, 'metal', tube)
  for (const y of [4, 8, 12, 16]) put(40, y, -34, 0.48, 0.3, 0.48, red, 'light')
  root = base
  for (const x of [80, 120]) {
    put(x, -0.11, -10, 18, 0.22, 20, x === 80 ? 0xc4d5df : 0xafa187, 'tile')
    put(x, 3.65, -10, 18, 0.31, 20, steel, 'wall')
    put(x, 1.35, -19.72, 2.8, 2.7, 0.19, steel, 'metal')
    put(x, 1.35, -19.6, 0.045, 2.7, 0.03, black)
    sign('↑  SERVICE LIFT', x, 2.96, -19.55, 2.4)
    sign(x === 80 ? '02   /   RADIOLOGY' : '03   /   ARCHIVE', x, 2.9, -10, 3.1)
    for (const z of [-3, -8, -13, -18]) {
      put(x, 3.4, z, 2, 0.15, 0.35, black, 'metal')
      put(x, 3.29, z, 1.82, 0.06, 0.15, x === 80 ? blue : warm, 'light')
      lamp(x, 3.05, z, x === 80 ? blue : warm, 8)
    }
    for (const a of [-1, 1])
      for (let j = 0; j < 4; j++)
        put(x + a * (7 + j * 0.37), 3.17, -10, 0.16, 19.85, 0.16, steel, 'metal', tube, 0, Math.PI / 2)
  }
  for (const mid of [160, 200]) {
    const graves = mid === 200
    put(mid, -0.14, -20, 39, 0.27, 61, graves ? 0xabb5a7 : 0xd6e6bc, 'duff')
    if (graves) put(mid, -0.046, -20, 3.9, 0.094, 41, 0xa6a199, 'tile')
    else random() // retain the original seeded sequence for landmark placement
    const grove = new T.Group()
    grove.position.x = mid
    grove.scale.set(0.5, 1, 0.5)
    scene.add(grove)
    const decor = dressing(pack, grove)
    // Separate seed so the distribution of mission landmarks never changes.
    let state = mid
    const sample = () => (state = (state * 16807) % 2147483647) / 2147483647
    if (!graves) {
      // Follow a meandering trail of compacted earth with feathered, irregular edges.
      const track = new T.PlaneGeometry(4.6, 82, 8, 128).rotateX(-Math.PI / 2)
      const { position, uv } = track.attributes
      const colors: number[] = []
      for (let k = 0; k < position.count; k++) {
        const z = position.getZ(k) - 41
        const x = position.getX(k)
        const offset = Math.sin(z * 0.28) * 0.84 + Math.sin(z * 0.71) * 0.29
        position.setXYZ(k, x * (0.8 + sample() * 0.29) + offset, 0, z)
        uv.setXY(k, x / 3, z / 3)
        colors.push(0.87, 0.68, 0.49, 1 - T.MathUtils.smoothstep(Math.abs(x), 0.67, 2.29))
        if (k % 9 === 0 && k % 4 === 0) {
          const side = sample() < 0.5 ? 1 : -1
          decor.add('fern', offset + side * (1.95 + sample()), -0.05, z, 0.32 + sample() * 0.37, k)
        }
      }
      track.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
      const earth = maps.road.clone()
      earth.transparent = earth.vertexColors = true
      earth.depthWrite = false
      const trail = new T.Mesh(track, earth)
      trail.receiveShadow = true
      grove.add(trail)
      for (const wall of walls) {
        if (wall.kind !== 'trunk') continue
        const x = (wall.x - mid) * 2,
          z = wall.z * 2
        decor.add(sample() > 0.5 ? 'cedar' : 'snag', x, -0.3, z, 11 + sample() * 3, sample() * 6.28)
        for (let i = 0; i < 6; i++)
          decor.add(
            'fern',
            x + 1.56 * Math.cos(i),
            -0.08,
            z + 1.56 * Math.sin(i),
            0.58 + sample() * 0.49,
            i,
          )
      }
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < 14; k++) {
        const z = -k * 6 + sample() * 2
        decor.add(
          graves || k % 3 === 0 ? 'snag' : 'cedar',
          s * (32 + sample()),
          -0.28,
          z,
          8 + sample() * 7,
          k,
        )
        for (let n = 0; n < (graves ? 3 : 7); n++)
          decor.add(
            'fern',
            s * (4.3 + sample() * 26),
            -0.045,
            z + sample() * 4,
            0.24 + sample() * 0.45,
            n,
          )
        if (k % 2 === 0) decor.add('stone', s * 31.8, -0.23, z, 1.4, k)
      }
      if (graves) decor.add('angel', s * 4.5, 0, -81, 3.2, -s * 0.34)
    }
    decor.finish()
    for (let j = 0; j < 126; j++) {
      const x = mid + (j % 2 ? 1 : -1) * (16.5 + random() * 3.1),
        z = -random() * 51 + 3,
        h = 7 + random() * 19
      put(x, h * 0.43, z, 0.65, h, 0.68, black, 'wood', tube)
      for (let k = 0; k < 2; k++)
        put(x, h * 0.52, z, h * 0.53, h, 1, 0x667f75, 'leaf', card, j + 1.42 * k)
    }
    for (let j = 0; j < 75; j++) {
      const x = mid - 15 + random() * 30,
        z = j % 2 ? 1 + random() * 6 : -42 - random() * 8,
        h = 8 + random() * 11
      put(x, h * 0.5, z, h * 0.56, h, 1, 0x798e89, 'leaf', card, 0.4)
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 6; j++) {
        const x = mid + s * 14.9,
          z = -3 - j * 6
        put(x, 1.75, z, 0.12, 3.5, 0.12, steel, 'metal', tube)
        put(x, 3.55, z, 0.48, 0.74, 0.48, black, 'metal', tube)
        put(x, 3.54, z, 0.52, 0.46, 0.52, graves ? 0xefa15c : 0xe6874d, 'light', tube)
        lamp(x, 3.41, z, graves ? warm : 0xff8033, 12)
      }
    for (let j = 0; j < 830; j++) {
      const x = mid + (j % 2 ? -1 : 1) * (2.5 + random() * 13.4),
        z = -random() * 40.5
      put(
        x,
        0.03,
        z,
        0.03 + random() * 0.28,
        0.05 + random() * 0.13,
        0.05 + random() * 0.28,
        j % 3 ? 0x524c3d : 0x5c673e,
        'plain',
        rock,
        j,
      )
      if (!graves && j % 4 === 0) put(x, 0.33, z, 1.7, 1.1, 1, 0x85976f, 'leaf', card, j)
    }
    if (!graves) {
      for (const x of [149, 171, 160, 164, 153, 171, 155]) {
        const z = x === 160 ? -38 : -4 - random() * 30
        for (let j = 0; j < 7; j++)
          put(
            x + 0.6 * Math.sin(j),
            4.3,
            z + 0.6 * Math.cos(j),
            3.7,
            8.4,
            1,
            0x738d6f,
            'leaf',
            card,
            j * 1.512,
          )
      }
      for (const s of [-1, 1]) put(mid + s * 2.1, 2.75, -39.8, 0.62, 5.5, 0.65, steel, 'wall')
      sign('HOLLOW   ACRE', 160, 4.74, -39.48, 4.25, 0, '#eedfc0', '#392c22')
    } else {
      for (const a of [-1, 1])
        for (let row = 0; row < 9; row++)
          for (let col = 0; col < 4; col++) {
            const x = mid + a * (3 + col * 3.13) + random() * 0.42,
              z = -3 - row * 4.3
            if (
              walls.some((b) => Math.abs(b.x - x) < b.w / 2 + 1.15 && Math.abs(b.z - z) < b.d / 2 + 1.25)
            )
              continue
            const height = 0.64 + random() * 0.65,
              r = 0.12 * (random() - 0.5)
            put(x, 0.09, z, 1.06, 0.18, 0.52, steel, 'wall')
            put(x, height * 0.5, z, 0.74, height, 0.26, 0x96948b, 'wall', cube, 0, 0, r)
            put(x, height, z, 0.74, 0.52, 0.27, 0x96948b, 'wall', ball)
            put(x, 0.67, z + 0.14, 0.08, 0.35, 0.04, black, 'metal')
            put(x, 0.74, z + 0.14, 0.23, 0.074, 0.044, black, 'metal')
            if (row % 2 === 0) put(x, height + 0.21, z, 0.12, 0.5, 0.12, steel, 'wall')
            // Low grave stones are solid, but do not block vision.
            walls.push({ x, z, w: 0.9, d: 0.4, kind: 'stone', id: '' })
          }
      put(mid, 3.3, -45, 10, 6.6, 7, 0x817a6f, 'wall')
      for (const s of [-1, 1]) {
        put(mid + s * 2.74, 7.5, -45, 6.8, 0.42, 8, 0x3a3934, 'wood', cube, 0, 0, -s * 0.57)
        put(mid + s * 3, 3.16, -41.44, 1.2, 3.6, 0.08, warm, 'light')
        for (let k = 0; k < 4; k++) put(mid + s * 3, 1.66 + k * 0.85, -41.39, 1.27, 0.12, 0.1, black)
        put(mid + s * 3, 3.15, -41.37, 0.15, 3.8, 0.14, black)
      }
      put(mid, 6, -43, 3.22, 12, 3.22, steel, 'wall')
      put(mid, 1.78, -41.28, 2.67, 3.56, 0.17, 0x392421, 'wood')
      put(mid, 1.78, -41.16, 0.085, 3.56, 0.09, black, 'metal')
      for (const a of [-1, 1]) {
        put(mid + a * 1.47, 1.96, -41.23, 0.17, 3.92, 0.26, steel, 'wall')
        put(mid + a * 0.18, 1.38, -41.11, 0.085, 0.45, 0.1, steel, 'metal')
      }
      put(mid, 3.92, -41.23, 3.11, 0.2, 0.28, steel, 'wall')
      put(mid, 13.6, -43, 4.76, 4.6, 4.76, black, 'metal', new T.ConeGeometry(0.5, 1, 4), 0.79)
      put(mid, 15.8, -43, 0.18, 3, 0.18, black)
      put(mid, 16.34, -43, 1.4, 0.14, 0.14, black)
      put(mid, 10.41, -41.32, 0.21, 2.36, 0.14, 0xff3921, 'light')
      put(mid, 10.85, -41.32, 1.42, 0.2, 0.16, 0xff3921, 'light')
      lamp(200, 4, -39, warm, 34)
    }
  }
  indexWalls()
  const beacon = new T.Mesh(new T.OctahedronGeometry(0.14), new T.MeshBasicMaterial({ color: 0xffc153 }))
  const beaconLight = new T.PointLight(0xffb34b, 3, 4)
  scene.add(beacon, beaconLight)
  // Service ducts, cable saddles and a loose lead above the central aisle.
  root = detail
  for (const mid of [0, 40, 80, 120]) {
    const length = mid === 0 ? 27 : 19
    for (const side of [-1, 1]) {
      const x = mid + side * 1.34
      put(
        x,
        3.24,
        -length / 2,
        0.075,
        length,
        0.12,
        side < 0 ? 0x875237 : steel,
        'metal',
        tube,
        0,
        Math.PI / 2,
      )
      for (let z = -1; z > -length; z -= 2.3) {
        put(x, 3.24, z, 0.095, 0.065, 0.17, black, 'metal', tube, 0, Math.PI / 2)
        put(x, 3.37, z, 0.025, 0.22, 0.035, steel, 'metal')
      }
    }
    for (let i = 0; i < 24; i++) {
      const f = (i + 0.5) / 24
      put(
        mid + 1.29,
        3.28 - 0.58 * Math.sin(f * Math.PI),
        -10 - f * 4,
        0.014,
        0.02,
        0.177,
        black,
        'plain',
        cube,
        0,
        -Math.atan(0.23 * Math.cos(f * Math.PI)),
      )
    }
    // Discarded charts with ruled lines in small clusters.
    for (let i = 0; i < 24; i++) {
      const x = mid + (i % 2 ? 1 : -1) * (0.56 + random() * 0.94),
        z = -1 - random() * (length - 2)
      const yaw = random() * 3
      put(x, 0.012, z, 0.112, 0.005, 0.15, 0xb6ab92, 'plain', cube, yaw)
      for (let k = 0; k < 4; k++) {
        const d = -0.043 + k * 0.018
        put(
          x + d * Math.sin(yaw),
          0.016,
          z + d * Math.cos(yaw),
          0.073,
          0.002,
          0.004,
          k ? 0x6b746f : 0x734435,
          'plain',
          cube,
          yaw,
        )
      }
    }
  }
  for (const mid of [160, 200]) {
    for (let i = 0; i < 540; i++) {
      const x = mid + (i % 2 ? 1 : -1) * (1.15 + random() * 13.2),
        z = -random() * 40
      const height = 0.08 + 0.28 * random()
      for (let j = -1; j <= 1; j++)
        put(
          x + j * 0.055,
          height * 0.39,
          z,
          0.025,
          height,
          0.02,
          j ? 0x565a34 : 0x777752,
          'plain',
          pine,
          i,
          0.2,
          -j * 0.49,
        )
    }
  }
  const meshes: { o: T.InstancedMesh; key: string }[] = []
  for (const g of groups.values()) {
    const o = new T.InstancedMesh(g.geo, materials[g.mat], g.transforms.length)
    g.transforms.forEach((m, i) => {
      o.setMatrixAt(i, m)
      o.setColorAt(i, g.colors[i])
    })
    o.receiveShadow = true
    o.castShadow = g.root === base && g.mat !== 'light'
    g.root.add(o)
    meshes.push({ o, key: g.mat })
  }
  const flat = standard(0xffffff)
  // Break up the visible path with drag marks from the theatre.
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 512
  const ctx = cv.getContext('2d')!
  for (let j = 0; j < 4500; j++) {
    const y = random() * 512,
      x = 128 + Math.sin(y * 0.012) * 40 + (random() - 0.5) * 125
    ctx.fillStyle = 'rgba(61,15,10,' + random() * 0.24 + ')'
    ctx.fillRect(x, y, 1 + random() * 2, 3 + random() * 18)
  }
  const smear = new T.Mesh(
    floorPlane,
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(cv),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  )
  smear.position.set(-2.48, 0.016, -23.2)
  smear.scale.set(1.22, 1, 4.76)
  smear.rotation.y = 1.54
  detail.add(smear)
  let lastLevel = -1
  const zones = new Map<T.Object3D, number>()
  for (const group of [base, dark, detail, scene])
    for (const obj of group.children) {
      if (obj instanceof T.InstancedMesh) {
        obj.computeBoundingBox()
        zones.set(obj, center(obj.boundingBox!.getCenter(new T.Vector3()).x))
      } else if (
        obj instanceof T.Mesh ||
        (group === scene && obj instanceof T.Group && ![base, dark, detail, forest].includes(obj))
      ) {
        zones.set(obj, center(obj.position.x))
      }
    }
  const ds = shadow(0, 0, 2.8, 3.9),
    gs = shadow(0, 0, 1.1, 0.8)
  return {
    library: { maps, leaf: materials.leaf, pack },
    lamps,
    ds,
    gs,
    count: meshes.reduce((n, v) => n + v.o.count, 0),
    update(p: State, t: number, level: number, outside: boolean) {
      if (level !== lastLevel) {
        for (const { o, key } of meshes)
          o.material = (level < 2 && maps[key]) || (level < 6 && key === 'light') ? flat : materials[key]
        detail.visible = level >= 1
        dark.visible = level >= 4
        lastLevel = level
      }
      forest.visible = outside && p.x < 60
      for (const [o, zone] of zones) o.visible = zone === center(p.x)
      const target = objective(p)
      beacon.visible = target?.kind === 'mission'
      if (beacon.visible) {
        beacon.position.set(target.x, 2.17 + 0.12 * Math.sin(t * 2), target.z - 0.4)
        beacon.rotation.y = t
        beaconLight.position.copy(beacon.position)
      }
      beaconLight.visible = beacon.visible
      for (const [id, g] of doors)
        for (let j = 0; j < 2; j++) {
          const wing = g.children[j]
          wing.position.x = T.MathUtils.lerp(
            wing.position.x,
            (j ? 1 : -1) * (p.open.includes(id) ? 1.65 : 0.55),
            0.26,
          )
        }
      for (const [id, g] of pickups) {
        g.visible = !p.taken.includes(id)
        g.children.at(-1)!.position.y = 0.24 + Math.sin(t * 3) * 0.036
      }
      if (drawer) {
        drawer.position.z = T.MathUtils.lerp(
          drawer.position.z,
          p.taken.includes('drawer') ? -14.42 : -14.76,
          0.18,
        )
        drawer.userData.handle.position.z = drawer.position.z + 0.11
      }
      for (const c of curtains) c.rotation.z = level >= 8 ? 0.018 * Math.sin(t * 1.5 + c.position.x) : 0
    },
  }
}
