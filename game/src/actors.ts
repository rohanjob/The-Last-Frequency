import * as T from 'three'
import { figures } from './figures'
import { asset } from './assets'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
export async function actors(scene: T.Scene) {
  if (!import.meta.env.LOCAL_CAST) return figures(scene)
  const girl = new T.Group(),
    doctor = new T.Group()
  const manager = new T.LoadingManager()
  // Ignore the FBX author's absolute texture paths. All materials below are local.
  const placeholder = new T.TextureLoader(manager)
  placeholder.load = () => new T.Texture()
  manager.addHandler(/.*/, placeholder)
  const iris = await new FBXLoader(manager).loadAsync(asset('/iris.fbx'))
  const maps: Record<string, T.Texture> = {}
  await Promise.all(
    ['Body', 'Face', 'Teeth', 'Hair', 'Dress', 'Shoes', 'Lashes', 'Eyes'].map(async (name) => {
      const tex = await new T.TextureLoader().loadAsync(asset('/' + name + '.webp'))
      tex.colorSpace = T.SRGBColorSpace
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      maps[name] = tex
    }),
  )
  const names: Record<string, string> = {
    phong1: 'Body',
    Jaw: 'Teeth',
    hair3: 'Hair',
    'cloth:shoes3': 'Shoes',
    'cloth:dress2': 'Dress',
    Eye_l: 'Eyes',
    Eye_r: 'Eyes',
  }
  iris.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const mat = (m: T.Material) => {
      const name = names[m.name] || m.name
      return new T.MeshStandardMaterial({
        map: maps[name],
        color: name === 'Hair' ? 0x221817 : 0xffffff,
        alphaTest: name === 'Hair' ? 0.28 : 0.42,
        side: T.DoubleSide,
        roughness: 0.69,
        emissive: name === 'Eyes' ? 0xf49672 : 0x141d20,
        emissiveIntensity: name === 'Eyes' ? 1.15 : 0.74,
      })
    }
    o.material = Array.isArray(o.material) ? o.material.map(mat) : mat(o.material)
    o.frustumCulled = false
    o.castShadow = true
  })
  iris.scale.setScalar(0.014)
  girl.add(iris)
  const head = iris.getObjectByName('head')!,
    neck = iris.getObjectByName('neck_01')!
  const arms = ['upperarm_l', 'upperarm_r'].map((n) => iris.getObjectByName(n)!)
  const wear = await new T.TextureLoader().loadAsync(asset('/wall.webp'))
  wear.colorSpace = T.SRGBColorSpace
  wear.wrapS = wear.wrapT = T.RepeatWrapping
  const parts: T.Mesh[] = []
  for (let i = 0; i < 5; i++) {
    const data = await (await fetch(asset('/vale' + i + '.bin'))).arrayBuffer(),
      n = new Uint32Array(data, 0, 1)[0]
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(data, 4, n * 3), 3))
    geo.setIndex(new T.BufferAttribute(new Uint32Array(data, 4 + 12 * n), 1))
    geo.rotateX(-Math.PI / 2)
    geo.translate(8.7, i === 4 ? 13.4 : 0, 0)
    geo.computeVertexNormals()
    const pos = geo.attributes.position,
      colors = [],
      uv = []
    const skin = new T.Color(0xc19586),
      cloth = new T.Color(0xb8baac),
      boots = new T.Color(0x46352d)
    for (let j = 0; j < n; j++) {
      const x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j)
      const c = (i === 0 && z < -28 ? boots : i > 1 ? skin : cloth).clone()
      const blot =
        Math.sin(5 * x + Math.sin(y)) * Math.sin(z * 4 + y) * 0.055 +
        Math.sin(x * 0.9) * Math.cos(z * 0.81) * 0.15
      c.multiplyScalar(0.62 + blot + Math.min(0.33, y * 0.019))
      if (i === 4 && y > 33 + Math.cos(x) * 0.65) c.multiplyScalar(0.32)
      if (i === 4 && z > 30 && Math.abs(Math.abs(x - 0.8) - 3) < 1.85 && Math.abs(y - 23.8) < 1.2)
        c.multiplyScalar(0.32)
      if (i > 1) {
        c.r *= 0.87
        c.b *= 1.08
      }
      if (i === 1 && Math.sin(y + x * 2) > 0.76 && z > 7) c.multiplyScalar(0.81)
      if (i > 1 && y < 5) {
        c.g *= 0.3
        c.b *= 0.32
      }
      colors.push(...c.toArray())
      uv.push((x + z * 0.38) * 0.05, (y + z * 0.61) * 0.05)
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const pivot = new T.Vector3(
      i === 2 ? 13 : i === 3 ? -13 : 0,
      i === 4 ? 22 : i > 1 ? 16 : 18,
      i === 4 ? 17 : i > 1 ? 16 : -10,
    )
    geo.translate(-pivot.x, -pivot.y, -pivot.z)
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        map: wear,
        vertexColors: true,
        roughness: i > 1 ? 0.51 : 0.86,
        side: T.DoubleSide,
      }),
    )
    m.position.copy(pivot)
    m.castShadow = true
    doctor.add(m)
    parts.push(m)
  }
  doctor.scale.setScalar(0.043)
  scene.add(girl, doctor)
  const glow = new T.PointLight(0x97ddff, 0.48, 4)
  girl.add(glow)
  glow.position.set(0.33, 1, 0.64)
  return {
    girl,
    doctor,
    update(t: number, stride: number, attack: number) {
      head.rotation.x = -0.14 + Math.sin(t * 1.64) * 0.27
      head.rotation.y = Math.sin(t * 0.6) * 0.3 + 0.45 * Math.tanh(9 * Math.sin(t * 2))
      neck.rotation.z = -0.28 + 0.16 * Math.cos(t * 1.5)
      arms[0].rotation.y = 1.33 + 0.18 * Math.sin(t * 2)
      arms[1].rotation.y = 1.33 - 0.18 * Math.sin(t * 2)
      iris.position.y = 0.055 + 0.05 * Math.sin(3 * t)
      for (const i of [2, 3]) {
        const swing = Math.sin(stride + i * Math.PI)
        parts[i].rotation.x = -0.19 * Math.max(0, swing) - attack * 0.58
        parts[i].position.z = 16 + 2.6 * Math.cos(stride + i * Math.PI) + attack * 5
      }
      parts[4].rotation.y = 0.16 * Math.sin(t * 2.3)
      parts[4].rotation.x = 0.09 * Math.cos(t * 3) + attack * 0.18
      parts[1].rotation.z = 0.04 * Math.sin(stride)
      parts[1].position.y = 18 + 0.42 * Math.sin(t * 3)
      parts[0].rotation.y = 0.085 * Math.sin(stride)
    },
  }
}
