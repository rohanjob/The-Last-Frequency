import * as T from 'three'
import { range, type Point } from './game'
import { ground, type Place } from './wilderness'

export type Step = Point & { y: number }
const names = ['Mara', 'Noah', 'Isha', 'David', 'Lena', 'Ravi', 'Nell', 'Amir', 'Jun', 'Sam']
export const nameOf = (s: Place) => names[Math.abs((3 * s.x) / 48 + (7 * s.z) / 48) % names.length]
function traveller(index: number) {
  const root = new T.Group(),
    coat = [0xa96d29, 0x336963, 0x825454, 0x51617a][index % 4]
  const cloth = new T.MeshStandardMaterial({ color: coat, roughness: 0.86 })
  const boots = new T.MeshStandardMaterial({ color: 0x201e20 })
  const pants = new T.MeshStandardMaterial({ color: 0x323739 })
  const skin = new T.MeshStandardMaterial({ color: index % 2 ? 0x895438 : 0xb68b67 })
  const marker = new T.MeshBasicMaterial({ color: 0x6fffc6 })
  const sphere = new T.SphereGeometry(1, 12, 10)
  function put(
    parent: T.Group,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const m = new T.Mesh(sphere, mat)
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    m.castShadow = true
    parent.add(m)
    return m
  }
  put(root, cloth, 0, 1.1, 0, 0.25, 0.42, 0.17)
  put(root, cloth, 0, 1.41, -0.045, 0.224, 0.127, 0.17)
  put(root, pants, 0, 1.14, -0.171, 0.209, 0.273, 0.12)
  put(root, skin, 0, 1.586, 0.032, 0.127, 0.177, 0.129)
  put(root, boots, 0, 1.648, -0.03, 0.147, 0.153, 0.126)
  put(root, cloth, 0, 1.708, 0, 0.154, 0.088, 0.15)
  put(root, cloth, 0, 1.675, 0.136, 0.124, 0.019, 0.102)
  put(root, skin, 0, 1.56, 0.154, 0.023, 0.037, 0.02)
  put(root, pants, 0, 1.466, 0.09, 0.142, 0.065, 0.108)
  const limbs: T.Group[] = []
  for (const s of [-1, 1]) {
    put(root, boots, s * 0.052, 1.595, 0.147, 0.021, 0.009, 0.012)
    put(root, pants, s * 0.119, 1.29, 0.13, 0.031, 0.21, 0.021)
    put(root, marker, s * 0.119, 1.307, 0.157, 0.034, 0.012, 0.007)
    const arm = new T.Group(),
      leg = new T.Group()
    root.add(arm, leg)
    limbs.push(arm, leg)
    arm.position.set(s * 0.245, 1.36, 0)
    leg.position.set(s * 0.117, 0.83, 0)
    put(arm, cloth, s * 0.021, -0.209, 0, 0.085, 0.28, 0.085)
    put(arm, skin, s * 0.037, -0.49, 0.02, 0.053, 0.096, 0.054)
    put(leg, pants, 0, -0.334, 0, 0.105, 0.46, 0.11)
    put(leg, boots, 0, -0.74, 0.029, 0.103, 0.087, 0.155)
    if (s < 0) put(arm, marker, -0.038, -0.553, 0.077, 0.036, 0.064, 0.035)
  }
  return { root, limbs }
}
// Follow a short history of actual footfalls, including changes in elevation.
// Each saved survivor contributes to the party even outside the visible squad.
export class Travellers {
  root = new T.Group()
  models = Array.from({ length: 9 }, (_, i) => traveller(i))
  trail: Step[] = []
  squad: Step[] = []
  constructor() {
    this.models.forEach((m) => this.root.add(m.root))
  }
  dispose() {
    this.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material.dispose()
        o.geometry.dispose()
      }
    })
  }
  update(p: Step, near: Place[], count: number, t: number, walk: boolean, steps: number) {
    if (!this.trail.length || range(p, this.trail[0]) > 0.13) this.trail.unshift({ ...p })
    if (this.trail.length > 100) this.trail.pop()
    this.squad = []
    const n = Math.min(count, 6)
    this.models.forEach(({ root, limbs }, k) => {
      const leader = this.trail[Math.min((k + 1) * 11 - 2, this.trail.length - 1)]
      const at = k < n ? this.trail[Math.min((k + 1) * 11, this.trail.length - 1)] : near[k - n]?.person
      root.visible = !!at && range(p, at) > 0.62
      if (!at || !root.visible) return
      const following = k < n
      const y = following ? (at as Step).y : ground(at.x, at.z)
      const target = following && walk ? leader : p
      root.rotation.y = Math.atan2(target.x - at.x, target.z - at.z)
      const moving = following && walk
      const phase = steps * 0.65 - k * 2
      root.position.set(
        at.x,
        y + (moving ? 0.034 * Math.abs(Math.sin(phase)) : 0.008 * Math.sin(t * 2 + k)),
        at.z,
      )
      limbs.forEach(
        (o, i) =>
          (o.rotation.x =
            (moving ? 0.44 * Math.sin(phase) : 0.038 * Math.sin(t + k)) * [1, -1, -1, 1][i]),
      )
      if (following) this.squad.push({ x: at.x, z: at.z, y })
    })
  }
}
