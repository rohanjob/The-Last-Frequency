import * as T from 'three'

// The housing is camera-relative. A matcap keeps the metal readable at arm's
// length without lighting the player's hand with its own forward-facing lamp.
export function flashlight(camera: T.PerspectiveCamera) {
  const grip = new T.Group()
  camera.add(grip)
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const ctx = cv.getContext('2d')!
  const ramp = ctx.createLinearGradient(12, 16, 112, 94)
  for (const [stop, color] of [
    [0, '#1b2630'],
    [0.18, '#657e88'],
    [0.26, '#d0e2de'],
    [0.32, '#39474a'],
    [0.55, '#10161c'],
    [0.82, '#503c2e'],
    [1, '#ae906c'],
  ] as const)
    ramp.addColorStop(stop, color)
  ctx.fillStyle = ramp
  ctx.fillRect(0, 0, 128, 128)
  const matcap = new T.CanvasTexture(cv)
  matcap.colorSpace = T.SRGBColorSpace
  const metal = (color: number) =>
    new T.MeshMatcapMaterial({ color: new T.Color(color).multiplyScalar(1.42), matcap, fog: false })
  const enamel = metal(0x9aaba8),
    steel = metal(0xf6eed8),
    black = metal(0x494e50),
    leather = metal(0x735d53)
  const status = new T.MeshBasicMaterial({ color: 0xcba252 })
  const shell = new T.CylinderGeometry(1, 1, 1, 36).rotateX(Math.PI / 2)
  const round = new T.SphereGeometry(1, 16, 12)
  function add(
    mat: T.Material,
    geo: T.BufferGeometry,
    z: number,
    w: number,
    d: number,
    x = 0,
    y = 0,
    h = w,
  ) {
    const mesh = new T.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    grip.add(mesh)
    return mesh
  }
  add(enamel, shell, 0, 0.032, 0.225)
  add(black, shell, -0.112, 0.048, 0.064)
  add(enamel, new T.CylinderGeometry(0.034, 0.047, 0.046, 36).rotateX(Math.PI / 2), -0.064, 1, 1)
  for (const z of [-0.145, -0.138, -0.116, -0.108, -0.1, -0.092])
    add(z < -0.14 ? steel : enamel, shell, z, 0.05, 0.004)
  for (let i = 0; i < 6; i++) add(black, shell, -0.032 + i * 0.006, 0.034, 0.003)
  add(steel, shell, 0.112, 0.034, 0.007)
  add(steel, shell, -0.078, 0.044, 0.006)
  add(metal(0xe9ae53), shell, -0.072, 0.043, 0.005)
  add(steel, round, -0.06, 0.013, 0.015, 0, 0.036, 0.006)
  add(status, round, -0.06, 0.008, 0.01, 0, 0.041, 0.003)
  add(leather, round, 0.073, 0.059, 0.098, 0.036, -0.031, 0.064)
  for (let i = 0; i < 4; i++) {
    const finger = add(leather, round, 0.014 + i * 0.026, 0.046, 0.015, -0.005, -0.031, 0.023)
    finger.rotation.y = 0.1
    add(leather, round, 0.012 + i * 0.026, 0.016, 0.014, -0.036, -0.009, 0.032).rotation.z = 0.27
    add(black, round, 0.011 + i * 0.026, 0.015, 0.013, -0.033, 0.01, 0.016)
  }
  add(black, round, 0.16, 0.076, 0.12, 0.064, -0.06, 0.069)
  add(leather, round, 0.035, 0.023, 0.061, 0.005, 0.031, 0.022).rotation.y = 0.35
  for (let i = 0; i < 3; i++) add(black, round, 0.029 + i * 0.009, 0.02, 0.002, 0.007, 0.037, 0.015)
  return (t: number, steps: number, on: boolean, battery: number, bob: boolean) => {
    grip.visible = on
    if (!on) return
    const sway = bob ? 0.006 * Math.sin(steps * 0.5) : 0
    grip.position.set(
      0.318 * Math.min(1, camera.aspect / 1.49) + sway,
      -0.206 + 0.002 * Math.sin(t * 2.2) + sway * 0.5,
      camera.aspect < 0.9 ? -0.394 : -0.414,
    )
    grip.rotation.set(0.25 + sway, 0.36 * Math.min(1, camera.aspect / 1.25), -0.28)
    status.color.setHex(battery < 16 ? 0xff4a1b : 0x9ccfc0)
  }
}
