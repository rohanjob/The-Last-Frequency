// Run from the repository root. All three channels use the same periodic height field.
import sharp from 'sharp'
let seed = 3175
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const size = 1024,
  count = size * size,
  index = (x, y) => (x & 1023) + ((y & 1023) << 10)
const rgb = new Uint8ClampedArray(count * 3),
  normal = new Uint8ClampedArray(count * 3),
  rough = new Uint8ClampedArray(count),
  height = new Float32Array(count)
const mix = (a, b, t) => a + (b - a) * t
function octave(n) {
  const tab = Float32Array.from({ length: n * n }, random)
  const get = (a, b) => tab[(a % n) + n * (b % n)]
  return (x, y) => {
    const u = (x * n) / size,
      v = (y * n) / size,
      a = Math.floor(u),
      b = Math.floor(v)
    return mix(mix(get(a, b), get(a + 1, b), u - a), mix(get(a, b + 1), get(a + 1, b + 1), u - a), v - b)
  }
}
const layers = [4, 8, 16, 32, 64, 128, 256].map(octave)
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const k = index(x, y)
    const [a, b, c, d, e, f, g] = layers.map((fn) => fn(x, y))
    const h = 1.4 * a + b * 0.9 + c * 0.72 + d * 0.54 + e * 0.43 + f * 0.32 + g * 0.21 + random() * 0.27
    const moss = Math.max(0, Math.min(1, (b + d * 0.44 + e * 0.19 + g * 0.22 - 1) * 3.7))
    const grit = Math.max(0, g + f * 0.54 - 1.15)
    const value = 51 + (h - 1.6) * 40 + grit * 105 + random() * 17
    rgb[3 * k] = value * (1 - moss * 0.36)
    rgb[3 * k + 1] = value * (0.81 + moss * 0.11)
    rgb[3 * k + 2] = value * (0.65 - moss * 0.23)
    height[k] = h * 2.4 + grit * 4
    rough[k] = Math.min(228, 92 + (h - 1.7) * 85 + 68 * moss)
  }
// Curl and split the leaves around their midribs. Wrap each pixel across tile seams.
for (let j = 0; j < 7200; j++) {
  const needle = j % 3 !== 0,
    x = random() * size,
    y = random() * size,
    theta = random() * Math.PI * 2
  const l = needle ? 4 + random() * 11 : 5 + random() * 12,
    w = needle ? 0.56 : l * (0.19 + random() * 0.36)
  const u = Math.cos(theta),
    v = Math.sin(theta),
    tone = 65 + random() * 106
  const green = 0.46 + random() * 0.45,
    curl = random() * 0.32 - 0.16
  for (let i = -Math.ceil(l); i <= l; i++)
    for (let r = -Math.ceil(l); r <= l; r++) {
      const t = (u * i + v * r) / l,
        s = (-v * i + u * r + curl * l * t * t) / w
      if (Math.abs(t) > 1) continue
      const edge = needle ? 1 : (1 - t * t) * (0.87 + 0.14 * Math.sin(t * 14)) + 0.06
      if (Math.abs(s) > edge + 0.23) continue
      const k = index(Math.floor(x + i), Math.floor(y + r))
      if (Math.abs(s) > edge) {
        for (let c = 0; c < 3; c++) rgb[3 * k + c] *= 0.76
        continue
      }
      const rib = Math.abs(s) < 0.085 && !needle ? 0.24 : 0
      const value = tone * (0.83 + 0.17 * s + rib + random() * 0.25)
      rgb[3 * k] = value
      rgb[3 * k + 1] = value * green
      rgb[3 * k + 2] = value * green * 0.54
      height[k] += needle ? 0.48 : 0.7 + Math.abs(s) * 0.8 + rib
      rough[k] = 112 + 55 * random()
    }
}
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const k = index(x, y),
      dx = height[index(x - 1, y)] - height[index(x + 1, y)],
      dy = height[index(x, y + 1)] - height[index(x, y - 1)],
      f = 127 / Math.hypot(dx, dy, 1.85)
    normal[3 * k] = 128 + dx * f
    normal[3 * k + 1] = 128 + dy * f
    normal[3 * k + 2] = 128 + 1.85 * f
  }
for (const [name, data] of [
  ['duff', rgb],
  ['duffN', normal],
  ['duffR', rough],
]) {
  await sharp(Buffer.from(data), {
    raw: { width: size, height: size, channels: data.length / count },
  })
    .webp({ quality: name === 'duffN' ? 87 : 81 })
    .toFile('game/public/' + name + '.webp')
}
