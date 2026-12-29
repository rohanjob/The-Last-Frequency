import sharp from 'sharp'
let seed = 9435
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const N = 768,
  noise = new Float32Array(N * N).map(() => rand())
function field(x, y, n) {
  const u = (x * n) / N,
    v = (y * n) / N,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  const f = (x, y) => noise[((x + n) % n) + N * ((y + n) % n)]
  return (
    (1 - a) * ((1 - b) * f(i, j) + b * f(i, j + 1)) + a * ((1 - b) * f(i + 1, j) + b * f(i + 1, j + 1))
  )
}
const byte = (v) => Math.max(0, Math.min(255, v))
for (const name of ['wall', 'tile', 'metal', 'road', 'wood']) {
  const rgb = Buffer.alloc(N * N * 3),
    nr = Buffer.alloc(N * N * 3),
    height = new Float32Array(N * N),
    rough = Buffer.alloc(N * N)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let k = x + y * N,
        a = field(x, y, 5),
        b = field(x, y, 16),
        c = field(x, y, 47),
        d = field(x, y, 150),
        fine = rand() - 0.5
      const cloud = a * 0.34 + b * 0.25 + c * 0.2 + d * 0.12 + fine * 0.09,
        stain = Math.max(0, cloud - 0.5) * 2,
        crack = Math.abs(b * 0.8 + c * 0.16 + d * 0.04 - 0.43) < 0.013 && cloud > 0.47
      let h = cloud * 4 + fine * 0.4,
        t = 195 - stain * 110 + fine * 23,
        r = 1,
        g = 1,
        l = 1,
        s = 0.72
      if (name === 'wall') {
        let drip = field(x, y / 8, 128) * 0.35 + field(x, y / 12, 64) * 0.4 + c * 0.25
        let peel = cloud * 0.8 + drip * 0.2 > 0.61
        t -= drip * 42 + stain * 100
        if (peel) {
          h -= 2
          t = 111 + fine * 59 + 25 * d
          r = 1.09
          l = 0.81
        }
        if (crack) {
          h -= 0.7
          t *= 0.51
        }
      }
      if (name === 'tile') {
        let seam = Math.min(x % 128, y % 128),
          v = field(Math.floor(x / 128) * 128, Math.floor(y / 128) * 128, 6)
        t = 140 + v * 52 - stain * 98 + fine * 19 + 13 * c
        h = h * 0.15 + v * 0.8
        s = 0.24 + stain * 0.7
        if (seam < 3 || seam === 127) {
          t *= 0.29 + d * 0.28
          h -= 1.5
          s = 0.8
        }
        if (crack && v > 0.45) {
          h -= 0.5
          t *= 0.38
        }
      }
      if (name === 'metal') {
        t = 173 + fine * 22 + 15 * c - stain * 74
        s = 0.48
        if (cloud > 0.59) {
          g = 0.58
          l = 0.35
          t *= 0.78
          h += fine * 3
          s = 0.89
        } else h *= 0.18
      }
      if (name === 'road') {
        t = 90 + fine * 66 + 25 * c - stain * 95
        h += fine * 2
        s = 0.18 + stain * 0.8
        if (crack) t *= 0.3
      }
      if (name === 'wood') {
        t = 115 + field(x, y / 14, 170) * 55 + fine * 12 - stain * 91
        g = 0.75
        l = 0.55
        h *= 0.4
      }
      rgb[3 * k] = byte(t * r)
      rgb[3 * k + 1] = byte(t * g)
      rgb[3 * k + 2] = byte(t * l)
      height[k] = h
      rough[k] = byte(s * 255)
    }
  for (let i = 0; i < N * N; i++) {
    nr[i * 3] = byte(128 + (height[i] - height[(i + 1) % height.length]) * 50)
    nr[i * 3 + 1] = byte(128 + (height[(i + N) % height.length] - height[i]) * 50)
    nr[i * 3 + 2] = 252
  }
  for (const [s, data, channels] of [
    ['', rgb, 3],
    ['N', nr, 3],
    ['R', rough, 1],
  ])
    await sharp(data, { raw: { width: N, height: N, channels } })
      .webp({ quality: 86 })
      .toFile('game/public/' + name + s + '.webp')
}
