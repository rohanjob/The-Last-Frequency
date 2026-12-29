import fs from 'node:fs'
import { homedir } from 'node:os'
import { MeshoptSimplifier as sim } from 'meshoptimizer'
import sharp from 'sharp'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import * as T from 'three'
const base = homedir() + '/Downloads/',
  out = 'game/public/',
  doll = base + 'demon doll character/'
globalThis.window = { URL }
T.TextureLoader.prototype.load = () => new T.Texture()
for (const n of [1, 2]) {
  const file = doll + 'SKM_DemonDoll_Var' + n + '.fbx'
  const root = new FBXLoader().parse(new Uint8Array(fs.readFileSync(file)).buffer, '')
  root.updateMatrixWorld(true)
  console.log(
    'Variant',
    n,
    root.animations.map((a) => a.name),
    new T.Box3().setFromObject(root),
  )
  root.traverse((o) => {
    if (o.isMesh)
      console.log(
        o.name,
        o.type,
        [o.material].flat().map((m) => m.name),
        o.geometry.attributes.position.count,
      )
    if (n === 1 && o.isBone && /head|upperarm|lowerarm|neck|spine|root|thigh|hand|foot/i.test(o.name))
      console.log(
        o.name,
        o.getWorldPosition(new T.Vector3()).toArray().map(Math.round),
        o.rotation
          .toArray()
          .slice(0, 3)
          .map((v) => +v.toFixed(2)),
      )
  })
  if (n === 1) fs.copyFileSync(file, out + 'iris.fbx')
}
for (const [name, file] of Object.entries({
  Body: 'Skin1/T_Body_Skin1_BC',
  Face: 'Skin1/T_Face_Skin1_BC',
  Shoes: 'Skin1/T_Shoes_Skin1_BC',
  Dress: 'Skin1/T_Dress_Skin1_BC_OP',
  Eyes: 'T_Eyes_BC',
  Teeth: 'T_Teeth_BC',
  Lashes: 'T_Lashes_BC_OP',
  Hair: 'T_Hair_Alpha',
})) {
  let src = sharp(doll + 'Textures/Unity/' + file + '.png')
  let meta = await src.metadata()
  console.log(name, meta.width, meta.channels)
  await src
    .resize({ width: ['Eyes', 'Teeth', 'Lashes'].includes(name) ? 512 : 1024 })
    .webp({ quality: 86 })
    .toFile(out + name + '.webp')
}
await sim.ready
const whole = fs.readFileSync(base + 'the doctor - little nightmares/The Doctor.stl'),
  ref = new Map()
for (let j = 96; j < whole.length; j += 50)
  ref.set(
    Math.round(whole.readFloatLE(j) * 2000) * 200000 + Math.round(whole.readFloatLE(j + 4) * 2000),
    whole.readFloatLE(j + 8),
  )
for (const [i, name] of [
  'Body Lower',
  'Body Upper',
  'Hand Left',
  'Hand Right',
  'Head',
  'The Doctor',
].entries()) {
  let buf = fs.readFileSync(base + 'the doctor - little nightmares/' + name + '.stl'),
    count = buf.readUInt32LE(80)
  let min = [Infinity, Infinity, Infinity],
    max = min.map((v) => -v),
    pos = new Float32Array(count * 9)
  for (let j = 0; j < count; j++)
    for (let a = 0; a < 9; a++) {
      let v = buf.readFloatLE(96 + j * 50 + 4 * a)
      pos[j * 9 + a] = v
      min[a % 3] = Math.min(min[a % 3], v)
      max[a % 3] = Math.max(max[a % 3], v)
    }
  console.log(name, count, min.map(Math.round), max.map(Math.round))
  if (i === 5) break
  const offsets = {}
  for (let j = 0; j < pos.length; j += 27) {
    let z = ref.get(Math.round(pos[j] * 2000) * 200000 + Math.round(pos[j + 1] * 2000))
    if (z != null) {
      let k = (z - pos[j + 2]).toFixed(3)
      offsets[k] = (offsets[k] || 0) + 1
    }
  }
  let top = Object.entries(offsets).sort((a, b) => b[1] - a[1])
  console.log(top.slice(0, 3))
  let idx = sim.generatePositionRemap(pos, 3)
  const [remap, num] = sim.compactMesh(idx),
    compact = new Float32Array(num * 3)
  for (let j = 0; j < remap.length; j++)
    if (remap[j] < num)
      compact.set([pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2] + Number(top[0]?.[0] || 0)], remap[j] * 3)
  pos = compact
  let [ids] = sim.simplify(idx, pos, 3, [11500, 19000, 6500, 6500, 33000][i] * 3, 0.01, ['Prune'])
  let [map, n] = sim.compactMesh(ids),
    verts = new Float32Array(n * 3)
  for (let j = 0; j < map.length; j++)
    if (map[j] < n) verts.set(pos.subarray(j * 3, j * 3 + 3), 3 * map[j])
  console.log(n, ids.length / 3)
  fs.writeFileSync(
    out + 'vale' + i + '.bin',
    Buffer.concat([
      Buffer.from(new Uint32Array([n]).buffer),
      Buffer.from(verts.buffer),
      Buffer.from(ids.buffer),
    ]),
  )
}
