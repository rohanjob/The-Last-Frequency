import * as T from 'three'

// The public edition uses hand-built masks and articulated raincoats.
export function figures(scene: T.Scene) {
  const bone = new T.MeshStandardMaterial({ color: 0xc4bba7, roughness: 0.58 })
  const iron = new T.MeshStandardMaterial({ color: 0x50463d, metalness: 0.67, roughness: 0.43 })
  const rubber = new T.MeshStandardMaterial({ color: 0x100f16, roughness: 0.48 })
  const glow = new T.MeshBasicMaterial({ color: new T.Color(3, 1.45, 0.54) })
  const sphere = new T.SphereGeometry(1, 24, 16)
  function part(
    root: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = sphere,
  ) {
    const mesh = new T.Mesh(geo, mat)
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    root.add(mesh)
    return mesh
  }
  function figure(tall: boolean) {
    const root = new T.Group(),
      body = new T.Group(),
      mask = new T.Group()
    scene.add(root)
    root.add(body)
    body.add(mask)
    const coat = new T.MeshStandardMaterial({
      color: tall ? 0x536861 : 0x6c3942,
      side: T.DoubleSide,
      roughness: 0.9,
    })
    const skirt = new T.CylinderGeometry(0.18, 0.34, 0.84, 64, 20, true)
    const a = skirt.attributes.position
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i),
        theta = Math.atan2(a.getZ(i), a.getX(i))
      const r = 1 + 0.085 * Math.sin(15 * theta + y) * (0.52 - y) + 0.07 * Math.sin(7 * y)
      a.setXYZ(i, a.getX(i) * r, y + 0.035 * Math.cos(theta * 7) * (0.42 - y), a.getZ(i) * r * 0.77)
    }
    skirt.computeVertexNormals()
    part(body, coat, 0, 0.62, 0, 1, 1, 1, skirt)
    part(body, coat, 0, 1, 0, 0.224, 0.104, 0.152)
    for (let i = 0; i < 5; i++)
      part(body, iron, 0, 0.94 - i * 0.095, 0.157 + i * 0.013, 0.015, 0.015, 0.011)
    mask.position.set(0, 1.2, 0.035)
    part(mask, rubber, 0, 0.04, -0.037, 0.203, 0.233, 0.18)
    part(mask, bone, 0, 0, 0.061, 0.166, 0.202, 0.141)
    part(mask, rubber, 0, -0.106, 0.176, 0.042, 0.027, 0.012)
    for (let i = -2; i <= 2; i++) part(mask, iron, i * 0.013, -0.106, 0.189, 0.002, 0.03, 0.002)
    const arms: T.Group[] = []
    for (const sign of [-1, 1]) {
      const x = sign * 0.067
      part(mask, rubber, x, 0.019, 0.185, 0.052, 0.04, 0.021).rotation.z = sign * 0.19
      part(mask, glow, x, 0.017, 0.204, 0.012, 0.015, 0.006)
      part(mask, iron, sign * 0.14, -0.039, 0.127, 0.013, 0.013, 0.013)
      if (!tall) {
        for (let i = 0; i < 9; i++)
          part(
            mask,
            rubber,
            sign * (0.15 + i * 0.006),
            -0.065,
            0.088 - i * 0.021,
            0.034,
            0.21 + i * 0.011,
            0.027,
          ).rotation.z = 0.14 * sign
      } else {
        part(mask, iron, 0, -0.066, 0.23, 0.06, 0.06, 0.085)
        part(mask, rubber, 0, -0.066, 0.297, 0.049, 0.049, 0.023)
        part(mask, iron, 0, 0.166, 0.081, 0.205, 0.04, 0.163)
      }
      const arm = new T.Group()
      arm.position.set(sign * 0.194, 0.975, 0)
      body.add(arm)
      arms.push(arm)
      part(arm, coat, sign * 0.043, -0.157, 0, 0.077, 0.208, 0.088).rotation.z = 0.21 * sign
      part(arm, rubber, sign * 0.085, -0.397, 0.023, 0.058, 0.108, 0.045)
      for (let i = 0; i < 4; i++)
        part(arm, bone, sign * (0.049 + i * 0.024), -0.494, 0.05, 0.009, 0.075 - i * 0.005, 0.011)
      part(body, rubber, sign * 0.105, 0.18, 0, 0.067, 0.16, 0.07)
      part(body, rubber, sign * 0.105, 0.065, 0.038, 0.079, 0.062, 0.118)
    }
    if (tall) {
      body.scale.set(1.64, 1.56, 1.55)
      body.rotation.x = 0.36
    }
    return { root, body, mask, arms }
  }
  const iris = figure(false),
    vale = figure(true)
  return {
    girl: iris.root,
    doctor: vale.root,
    update(t: number, stride: number, attack: number) {
      iris.body.position.y = 0.062 + 0.04 * Math.sin(2.5 * t)
      iris.mask.rotation.set(0.04, 0.21 * Math.sin(t), -0.23 + 0.16 * Math.cos(t * 1.7))
      vale.mask.rotation.set(-0.33, 0.24 * Math.sin(t * 2), 0.12 * Math.cos(t))
      vale.body.position.y = 0.025 * Math.cos(stride * 2)
      vale.body.rotation.x = 0.36 + 0.055 * Math.sin(stride) + attack * 0.29
      vale.arms.forEach(
        (arm, i) => (arm.rotation.x = -0.43 + (i ? 1 : -1) * Math.cos(stride) * 0.38 - attack),
      )
    },
  }
}
