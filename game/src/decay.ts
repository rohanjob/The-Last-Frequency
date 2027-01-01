import * as T from 'three'

// One shared tuft per block batch. The curved blades darken towards the roots.
export function sedge() {
  const vertices: number[] = [],
    colors: number[] = []
  for (let i = 0; i < 15; i++) {
    const a = i * 2.39996,
      x = Math.cos(a),
      z = Math.sin(a)
    const r = 0.19 * Math.sqrt(i / 15),
      h = 0.54 + 0.22 * Math.cos(i * 71) - r
    const w = 0.007 + 0.006 * Math.sin(i * 21) ** 2
    function point(t: number, side: number) {
      const d = r + t * t * (r + 0.05)
      vertices.push(x * d - z * side * w, t * h - 0.04, z * d + x * side * w)
      const shade = (0.29 + 0.71 * t) * (0.7 + 0.28 * Math.cos(32 * i))
      colors.push(shade, shade, shade * 0.83)
    }
    point(0, -1)
    point(0, 1)
    point(0.6, -0.62)
    point(0.6, -0.62)
    point(0, 1)
    point(0.6, 0.62)
    point(0.6, -0.62)
    point(0.6, 0.62)
    point(1, 0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

// The duff UVs are continuous in world space, including across streamed seams.
export function rainSoaked(soil: T.MeshStandardMaterial) {
  soil.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float grade;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      grade=normal.y;
    `,
      )
    shader.fragmentShader =
      'varying float grade;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      vec2 f=vMapUv;
      float cut=texture2D(map,f*.39).g;
      float pool=sin(3.7*f.x+2.1*sin(f.y*3.))+sin(6.3*f.y+1.5*sin(f.x*4.))
          +.34*sin(15.*f.y+5.*f.x)+.22*sin(f.y*24.+sin(f.x*19.));
      float wet=smoothstep(1.11,1.49,pool-2.1*cut)*smoothstep(.96,.994,grade);
      diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.019,.027,.025),wet*.85);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.115,wet);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec3 soilNormal=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,soilNormal,wet*.95));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=vec3(.054,.084,.086)*grazing*wet;
      #include <opaque_fragment>
    `,
        )
  }
}

export function plaster(wall: T.MeshStandardMaterial, striped: boolean) {
  const m = wall.clone()
  m.customProgramCacheKey = () => 'plaster' + striped
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 paper;\n' +
      s.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      vec2 size=vec2(length(instanceMatrix[0].xyz)+length(instanceMatrix[2].xyz),length(instanceMatrix[1].xyz));
      paper=uv*size;
      vMapUv=paper*.36+fract(instanceMatrix[3].xz*.57);
      vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;
    `,
      )
    s.fragmentShader =
      'varying vec2 paper;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec2 q=paper;
      float spots=texture2D(map,q*vec2(.81,.46)).r;
      float streak=texture2D(map,q*vec2(2.6,.23)).g;
      float damp=1.-smoothstep(.75,1.72,q.y+1.6*spots+1.2*streak-.48);
      float stripe=abs(fract(q.x*3.85)-.5);
      float printMask=1.-smoothstep(.125,.14,stripe)+.85*(1.-smoothstep(.009,.02,abs(stripe-.205)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.43,.35,.32),printMask*${striped ? '1.' : '0.'});
      diffuseColor.rgb*=mix(vec3(1.),vec3(.21,.17,.115),damp);
      diffuseColor.rgb*=.74+.64*streak;
    `,
      )
  }
  return m
}

export const partitions = [
  { x: -1.48, from: -5.35, to: -1.38 },
  { x: -1.48, from: 0.76, to: 2.87 },
  { x: 1.48, from: -2.93, to: 2.87 },
]

type Put = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  mat?: string,
  geo?: string,
  yaw?: number,
  lean?: number,
) => void

export function corridor(put: Put, base: number, hospital: boolean, rand: () => number) {
  const paper = hospital ? 'plaster' : 'paper',
    tone = hospital ? 0xb4c3a0 : 0xe6d6bd
  const trim = hospital ? 0x466760 : 0x825139
  const dado = hospital ? 'tile' : 'wood'
  for (const { x, from, to } of partitions) {
    const z = (from + to) / 2,
      span = to - from
    put(x, base + 1.62, z, 0.13, 3.24, span, tone, paper)
    put(x, base + 0.49, z, 0.166, 0.98, span, trim, dado)
    for (const y of [0.11, 1, 3.08]) put(x, base + y, z, 0.22, 0.096, span, trim, 'wood')
    for (let k = from + 0.15; k < to; k += 0.32)
      put(x, base + 0.53, k, 0.19, 0.79, 0.024, trim, 'wood')
    for (const end of [from, to]) put(x, base + 1.58, end, 0.23, 3.16, 0.11, trim, 'wood')
  }
  // Open door frame into the records room, with a transom above it.
  put(-1.48, base + 2.82, -0.31, 0.15, 0.8, 2.14, tone, paper)
  put(-1.48, base + 2.38, -0.31, 0.22, 0.12, 2.22, trim, 'wood')
  for (const side of [-1, 1]) {
    for (const z of [-5.34, 5.34]) {
      put(side * 3.78, base + 0.49, z, 5.13, 0.98, 0.072, trim, dado)
      put(side * 3.78, base + 1, z, 5.17, 0.08, 0.14, trim, 'wood')
      put(side * 3.78, base + 1.81, z, 2.53, 1.44, 0.08, 0x435663, 'pane')
      for (let i = -2; i <= 2; i++)
        put(
          side * 3.78 + i * 0.61,
          base + 1.81,
          z - 0.06 * Math.sign(z),
          0.065,
          1.52,
          0.09,
          trim,
          'wood',
        )
      for (let i = 0; i < 3; i++)
        put(
          side * 3.78,
          base + 1.39 + i * 0.41,
          z - (0.12 + i * 0.018) * Math.sign(z),
          2.86,
          0.173,
          0.04,
          0x987653,
          'wood',
          'box',
          0,
          (rand() - 0.5) * 0.35,
        )
    }
    // Rusted pipework just below the ceiling.
    put(side * 1.19, base + 2.97, 0, 0.072, 0.072, 10.55, 0x99593b, 'metal')
    for (let z = -5; z < 5; z += 1.5)
      put(side * 1.19, base + 2.98, z, 0.101, 0.12, 0.08, 0x584b37, 'metal')
  }
  for (let z = -4.8; z < 5; z += 1.94) put(0, base + 3.11, z, 12.69, 0.12, 0.12, 0x735847, 'wood')
  // A boarded recess at the end of the hall.
  put(0, base + 1.24, -5.32, 1.58, 2.47, 0.105, 0x332b24, 'wood')
  put(0, base + 1.19, -5.24, 1.34, 2.34, 0.09, 0xb4ac91, 'wall')
  for (const s of [-1, 1]) {
    for (const h of [0.61, 1.71])
      put(s * 0.306, base + h, -5.175, 0.5, 0.95, 0.05, 0x9d9e85, 'wall')
    put(0, base + 1.15 + s * 0.32, -5.095, 1.87, 0.16, 0.064, 0x866856, 'wood', 'box', 0, s * 0.31)
  }
  put(0, base + 2.7, -5.14, 0.56, 0.19, 0.13, 0x3a3430, 'metal')
  put(0, base + 2.68, -5.06, 0.45, 0.096, 0.045, 0xb56431, 'lit')
  if (!hospital) {
    // Offset the board ends on adjacent rows and leave the stair opening clear.
    for (let k = 0; k < 50; k++) {
      const x = -6.37 + 0.26 * k
      const board = (a: number, b: number) => {
        for (let from = a; from < b;) {
          const end = Math.min(b, from + 1.4 + rand() * 2.3)
          if (end - from > 0.015)
            put(
              x,
              base + 0.031,
              (from + end) / 2,
              0.254,
              0.026,
              end - from - 0.009,
              rand() > 0.5 ? 0xae8062 : 0x90664e,
              'wood',
            )
          from = end
        }
      }
      if (base && x > 3.32) {
        board(-5.37, -3)
        board(3, 5.37)
      } else board(-5.37, 5.37)
    }
  }
  const surface = base + (hospital ? 0.069 : 0.047)
  for (let i = 0; i < 14; i++) {
    const x = 0.17 * (i % 2 ? 1 : -1) + Math.sin(i * 0.5) * 0.28,
      z = 3.9 - i * 0.59
    const yaw = (rand() - 0.5) * 0.45
    for (let k = 0; k < 8; k++)
      put(
        x + (rand() - 0.5) * 0.16,
        surface + rand() * 0.001,
        z + (rand() - 0.5) * 0.31,
        0.018 + rand() * 0.079,
        0.002,
        0.012 + rand() * 0.109,
        0x4f100e,
        'plain',
        'stone',
        yaw,
      )
  }
}
