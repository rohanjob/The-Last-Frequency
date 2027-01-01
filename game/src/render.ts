import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { actors } from './actors'
import { flashlight } from './flashlight'
import type { InfinityRun } from './infinity'
import { Wilderness } from './wilderness'
import { watcherModel } from './watcher'
import { world } from './world'
import { center, outdoors } from './chapters'
import type { Spirit } from './spirits'
import { range, type State, type Hunter, type Point } from './game'
export async function build(canvas: HTMLCanvasElement, settings: Record<string, any>) {
  const renderer = new T.WebGLRenderer({
    canvas,
    powerPreference: 'high-performance',
    antialias: false,
    preserveDrawingBuffer: location.search.includes('qa'),
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.info.autoReset = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(70, 1, 0.055, 100)
  const fog = new T.FogExp2(0x263643, 0.046)
  scene.add(camera)
  const hand = flashlight(camera)
  scene.background = fog.color
  scene.fog = fog
  const clouds = new T.Mesh(
    new T.SphereGeometry(85, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        flash: { value: 0 },
        valley: { value: 0 },
        city: { value: 0 },
        haze: { value: fog.color },
      },
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform float time,flash,valley,city;uniform vec3 haze;
 float h(vec2 p){return fract(sin(dot(p,vec2(115.75,321.578)))*32741.54);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){
 vec3 ray=normalize(dir);vec2 q=ray.xz/max(.09,ray.y+.14)+time*.019;
 float a=0.,w=.5;
 for(int j=0;j<6;j++){a+=noise(q)*w;q=mat2(1.8,1.1,-1.1,1.8)*q;w*=.53;}
 vec3 c=mix(vec3(.005,.009,.017),vec3(.19,.29,.38),pow(a,2.8));
 float moon=clamp(dot(ray,normalize(vec3(-.38,.52,-1.))),0.,1.);
 c+=vec3(.13,.19,.24)*pow(moon,59.)*(1.-smoothstep(.32,.78,a));
 c+=vec3(.67,.78,.93)*smoothstep(.99942,.99962,moon)*(1.-smoothstep(.32,.70,a));
 c+=vec3(.2,.3,.45)*flash*pow(a,1.4);
 c=mix(vec3(.06,.09,.12),c,smoothstep(.0,.37,ray.y));
 if(valley>0.){
  vec2 p=normalize(ray.xz);
  c*=.36+.47*flash;
  for(int i=0;i<3;i++){
   vec2 s=p+float(i)*13.;
   float ridge=.04+.28*noise(s*3.)+.092*noise(s*11.)+.034*noise(s*49.)+.014*noise(s*171.)-.062*float(i);
   c=mix(c,vec3(.012,.025,.038)*(1.-float(i)*.31+flash*2.),1.-smoothstep(ridge-.004,ridge+.002,ray.y));
  }
 }
 // Distant, unlit tenements with a handful of occupied windows.
 if(city>0.){
   float azimuth=atan(ray.z,ray.x)*12.7324;
   float id=floor(azimuth);
   float top=.07+.28*h(vec2(id,13.))+.01*step(.78,fract(azimuth));
   vec2 grid=vec2(azimuth*6.,ray.y*53.);
   vec2 pane=fract(grid);
   float lit=step(.938,h(floor(grid)))*step(.44,pane.x)*step(.59,pane.y);
   vec3 skyline=vec3(.008,.014,.019)+lit*vec3(.15,.082,.034);
   c=mix(c,skyline,city*(1.-smoothstep(top,top+.002,ray.y)));
 }
 c=mix(haze,c,smoothstep(-.12,.32,ray.y));
 gl_FragColor=vec4(c,1.);
 }`,
    }),
  )
  clouds.renderOrder = -100
  scene.add(clouds)
  const hdr = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  // Map coordinates remain shared by navigation, collisions and the radar.
  const site = new T.Scene()
  site.scale.set(2, 1, 2)
  scene.add(site)
  const fright = new T.Scene()
  const closeup = new T.PerspectiveCamera(62, 1, 0.02, 10)
  const rim = new T.PointLight(0xff7455, 2, 4)
  rim.position.set(-0.45, -0.25, 0)
  fright.add(rim, new T.HemisphereLight(0xc4edff, 0x674152, 1.4))
  const [map, cast] = await Promise.all([world(site), actors(scene)])
  const watcher = watcherModel()
  scene.add(watcher.root)
  const shades = [1, 2].map((n) => {
    const g = new T.Group()
    const points = [
      new T.Vector2(0, 2.36),
      new T.Vector2(0.17, 2.31),
      new T.Vector2(0.33, 2.06),
      new T.Vector2(0.36, 1.86),
      new T.Vector2(0.54, 1.64),
      new T.Vector2(0.4, 1.16),
      new T.Vector2(0.46, 0.62),
      new T.Vector2(0.69, 0.07),
    ]
    const cloth = new T.LatheGeometry(points, 34)
    const a = cloth.attributes.position
    for (let i = 0; i < a.count; i++) {
      const f = Math.atan2(a.getX(i), a.getZ(i)),
        w = (2.4 - a.getY(i)) * 0.06 * Math.sin(f * 13)
      a.setXYZ(i, a.getX(i) * (1 + w), a.getY(i) + w * 0.68, a.getZ(i) * (1 + w))
    }
    cloth.computeVertexNormals()
    const body = new T.Mesh(
      cloth,
      new T.MeshStandardMaterial({
        color: n === 1 ? 0x322333 : 0x534f52,
        roughness: 1,
        side: T.DoubleSide,
      }),
    )
    const face = new T.Mesh(
      new T.SphereGeometry(0.24, 20, 16),
      new T.MeshBasicMaterial({ color: 0x050406 }),
    )
    face.position.set(0, 1.969, 0.215)
    face.scale.set(0.86, 1.22, 0.59)
    g.add(body, face)
    for (const s of [-1, 1]) {
      const eye = new T.Mesh(
        new T.SphereGeometry(0.023),
        new T.MeshBasicMaterial({
          color: new T.Color(n === 1 ? 0xcd80ff : 0xff632a).multiplyScalar(4),
        }),
      )
      eye.position.set(s * 0.085, 2, 0.354)
      g.add(eye)
      const arm = new T.Mesh(new T.CylinderGeometry(0.16, 0.048, 1.24, 10), body.material)
      arm.position.set(s * 0.53, 1.14, 0.18)
      arm.rotation.x = -0.3
      arm.rotation.z = 0.21 * s
      g.add(arm)
    }
    if (n === 2) g.scale.set(0.81, 1.25, 0.81)
    scene.add(g)
    return g
  })
  const sky = new T.HemisphereLight(0xb3dfff, 0x756356, 0.48),
    moon = new T.DirectionalLight(0xe2efff, 0.7)
  moon.position.set(7, 20, -12)
  const torch = new T.SpotLight(0xffebca, 28, 21, 0.5, 0.86, 1.52)
  torch.castShadow = true
  torch.shadow.mapSize.set(768, 768)
  torch.penumbra = 0.78
  torch.shadow.normalBias = 0.025
  torch.shadow.bias = -0.0002
  torch.shadow.camera.near = 0.12
  scene.add(torch, torch.target, sky, moon)
  const lights = Array.from({ length: 6 }, () => new T.PointLight(0xffffff, 0, 14, 1.85))
  scene.add(...lights)
  const mirror = new Reflector(new T.PlaneGeometry(130, 120), {
    textureWidth: 640,
    textureHeight: 360,
    multisample: 0,
    clipBias: 0.002,
  })
  mirror.rotation.x = -Math.PI / 2
  mirror.position.y = 0.006
  const water = new T.Mesh(
    new T.PlaneGeometry(15.8, 11.8),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q;uniform float time;
 void main(){float s=sin(q.x*12.+q.y*17.+time)*sin(q.y*35.+4.*sin(q.x*2.+time)+time);
 float r=length(fract(q*.62)-.5);
 float ring=pow(max(0.,cos(r*90.-time*7.)),6.)*(1.-smoothstep(.1,.42,r));
 gl_FragColor=vec4(vec3(.019,.076,.081)+vec3(.22,.46,.54)*(pow(max(0.,s),4.)*.31+.17*ring),.32);}`,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.scale.set(2, 2, 1)
  water.position.set(80, 0.126, -12)
  scene.add(water)
  const mat = mirror.material as T.ShaderMaterial
  mat.transparent = true
  mat.depthWrite = false
  mat.uniforms.clock = { value: 0 }
  mat.uniforms.wet = { value: 0 }
  mat.vertexShader =
    'varying vec2 coord;\n' +
    mat.vertexShader.replace('void main() {', 'void main() {coord=position.xy;')
  mat.fragmentShader = `varying vec2 coord; varying vec4 vUv;uniform sampler2D tDiffuse;uniform float clock,wet;
 void main(){
 vec2 p=coord;
 float n=sin(p.x*2.7+sin(p.y*4.))+sin(p.y*2.2+sin(p.x*4.))+sin(p.y*12.+sin(p.x*8.))*.4;
 float pools=smoothstep(-.7,1.3,n+.35*sin(p.x*.48+p.y));
 float a=mix(.028+.105*pools,.07+.30*pools,wet);
 vec2 uv=vUv.xy/vUv.w;
 vec2 cell=fract(p*1.8)-.5;
 float age=fract(clock*1.23+fract(dot(floor(p*1.8),vec2(.726,.531))));
 float ripple=sin(p.x*12.+clock)*sin(p.y*31.+clock*3.)*.38;
 ripple+=sin(88.*(length(cell)-age*.48))*exp(-28.*abs(length(cell)-age*.48))*(1.-age)*wet;
 uv.y+=.002*n+.003*ripple*(.5+wet);
 vec3 c=texture2D(tDiffuse,uv).rgb*.4;
 for(int i=1;i<=3;i++){vec2 o=vec2(.0007,.003)*float(i);c+=.1*(texture2D(tDiffuse,uv+o).rgb+texture2D(tDiffuse,uv-o).rgb);}
 gl_FragColor=vec4(min(c,vec3(2.)),a);
 }`
  scene.add(mirror)
  const quad = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const un = {
    src: { value: hdr.texture },
    dep: { value: hdr.depthTexture },
    px: { value: new T.Vector2() },
    clock: { value: 0 },
    level: { value: 9 },
    lamp: { value: 0 },
    weather: { value: 0 },
    woodland: { value: 0 },
    rays: { value: new T.Matrix3() },
    eye: { value: new T.Vector3() },
    aspect: { value: 1 },
    hurt: { value: 0 },
  }
  const finish = new T.ShaderMaterial({
    uniforms: un,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D src,dep;
 uniform vec2 px;
 uniform float clock,level,lamp,aspect,hurt,weather;
 uniform float woodland;
 uniform mat3 rays;
 uniform vec3 eye;
 float hash(vec2 p){return fract(52.982*fract(.06711056*p.x+.00583715*p.y));}
 float fogNoise(vec2 at){
   vec2 i=floor(at),f=fract(at);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float depth(vec2 q){return 5.5/(100.-texture2D(dep,q).r*99.945);}
 vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
 vec2 w=v-.5,dir=w*vec2(aspect,1.);
 float r=length(w),d=depth(v),noise=hash(gl_FragCoord.xy+floor(clock*30.));
 vec3 col=texture2D(src,v).rgb;
 if(level>=4.){
 float ao=0.;
 for(int i=0;i<12;i++){
 float a=float(i)*2.39996;
 vec2 offset=vec2(cos(a)/aspect,sin(a))*min(.052,.21/d)*(.14+float(i)*.072);
 float delta=d-depth(v+offset);
 ao+=smoothstep(.015,.12,delta)*(1.-smoothstep(.12,.94,delta));
 }
 col*=1.-.042*ao;
 }
 if(level>=6.){
 vec3 glow=vec3(0.);
 for(int i=0;i<16;i++){
 float a=float(i)*2.39996+noise*6.28;
 vec2 o=vec2(cos(a)/aspect,sin(a))*(.002+.000093*float(i*i));
 vec3 b=texture2D(src,v+o).rgb;
 glow+=min(max(b-.68,0.),2.)*(1.-float(i)*.044);
 }
 col+=glow*.024;
 }
 if(level>=7.){
 float scattering=0.;
 for(int i=0;i<24;i++){
 float t=(float(i)+noise)*min(12.,d)/24.;
 vec2 q=dir*t*1.4-vec2(.17,-.16);
 scattering+=max(0.,1.-length(q)/(.12+.42*t))*(.7+.18*sin(3.*t+clock+dir.y*7.))/(1.+t*.3);
 }
 col+=lamp*vec3(1.,.93,.82)*scattering*min(12.,d)*.00028;
 float mist=smoothstep(4.,28.,d)*(1.-smoothstep(56.,90.,d))*exp(-abs((v.y-.5)*d+1.25)*.64);
 float drift=sin(dir.x*8.+clock*.42)+.5*sin(dir.y*17.+clock*.31);
 col+=vec3(.014,.023,.029)*mist*weather*(1.+.34*drift);
 if(woodland>0.){
   vec3 ray=rays*vec3(dir,-1.);
   float stepsize=min(42.,d)*.2;
   float haze=0.;
   for(int k=0;k<5;k++){
     float dist=(float(k)+.5)*stepsize;
     vec3 p=eye+ray*dist;
     vec2 uv=p.xz*.103+vec2(clock*.024,0.);
     float n=.64*fogNoise(uv)+.36*fogNoise(uv*2.9+vec2(0.,clock*.041));
     float bank=exp(-abs(ray.y*dist+1.36-n*1.48)*.63);
     haze+=stepsize*(.08+bank)*n*n*smoothstep(2.,12.,dist);
   }
   col+=woodland*vec3(.0031,.0052,.0067)*haze;
 }
 }
 if(level>=9.){
 float edge=smoothstep(.28,.72,r);
 col.r=mix(col.r,texture2D(src,v+w*.003).r,edge*.38);
 col.b=mix(col.b,texture2D(src,v-w*.003).b,edge*.38);
 col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),.12);
 col*=mix(vec3(.87,1.,1.1),vec3(1.1,.98,.88),smoothstep(.08,.8,col.g));
 col=film(max(vec3(0.),col-.0011)*1.03)*(1.-edge*.64);
 }else col=col/(1.+col);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 if(level>=9.)gl_FragColor.rgb+=(noise-.5)*(.031+hurt*.14);
 }`,
  })
  quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), finish))
  let seed = 714
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pts = new Float32Array(1800 * 6)
  for (let j = 0; j < pts.length; j += 6) {
    const x = rng() * 25 - 12.5,
      y = rng() * 15,
      z = rng() * 24 - 12
    pts.set([x, y, z, x + 0.038, y - 0.21, z], j)
  }
  const rainG = new T.BufferGeometry()
  rainG.setAttribute('position', new T.BufferAttribute(pts, 3))
  const rain = new T.LineSegments(
    rainG,
    new T.LineBasicMaterial({
      color: 0xcae8ff,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    }),
  )
  const dust = new T.Points(
    rainG,
    new T.PointsMaterial({
      size: 0.016,
      transparent: true,
      opacity: 0.36,
      color: 0xccddd9,
      depthWrite: false,
    }),
  )
  scene.add(rain, dust)
  rain.material.opacity = 0.13
  let budget = 0,
    samples = 0,
    total = 0,
    previousQuality = settings.quality
  function adapt(dt: number) {
    if (dt <= 0 || dt > 0.25 || document.hidden || budget >= 2) return
    total += dt
    if (++samples < 42) return
    if (total / samples > 0.021) {
      budget++
      resize()
    }
    samples = total = 0
  }
  function resize() {
    if (previousQuality !== settings.quality) {
      previousQuality = settings.quality
      samples = total = budget = 0
    }
    const scale = Math.min(
      [0.62, 0.85, 1][settings.quality] * [1, 0.84, 0.68][budget],
      [850, 1250, 1800][settings.quality] / innerWidth,
    )
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale)
    renderer.setSize(w, h, false)
    hdr.setSize(w, h)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    un.px.value.set(1 / w, 1 / h)
    un.aspect.value = camera.aspect
    mirror.getRenderTarget().setSize(Math.round(w / 2), Math.round(h / 2))
  }
  addEventListener('resize', resize)
  resize()
  const vec = new T.Vector3()
  let eye = 1.62
  function frame(
    p: State,
    h: Hunter,
    clip: string,
    ct: number,
    spirits: Spirit[],
    hurt: number,
    scare = 0,
    kind = 0,
    run?: InfinityRun,
  ) {
    site.visible = !run
    if (run && !run.root.parent) scene.add(run.root)
    const t = p.time + ct,
      L = settings.level
    const { doctor, girl } = cast
    watcher.root.visible = !!run?.watcher
    if (run && (run.watcher || (scare && kind === 4))) watcher.pose(t, run, scare)
    doctor.visible = h.state !== 'dormant' && range(h, p) > 0.48
    doctor.position.set(h.x, 0, h.z)
    doctor.rotation.y = h.yaw
    const ghost = spirits.find((s) => s.kind === 0)
    girl.visible = !!ghost && ghost.life > 0
    if (ghost) {
      girl.position.set(ghost.x, 0, ghost.z)
      girl.scale.setScalar(1)
      girl.rotation.y = ghost.yaw
    }
    shades.forEach((g, i) => {
      const s = spirits.find((s) => s.kind === i + 1)
      g.visible = !clip && !!s && s.life > 0
      if (s) {
        g.position.set(s.x, 0.14 + 0.12 * Math.sin(2.3 * t + i), s.z)
        g.rotation.y = s.yaw
        g.rotation.z = 0.043 * Math.sin(3 * t + i)
      }
    })
    const bob = settings.bob && !p.hidden ? 0.023 * Math.sin(p.steps) : 0
    eye += ((p.crouch ? 1.08 : 1.62) - eye) * 0.22
    camera.position.set(p.x, eye + bob, p.z)
    camera.rotation.set(p.pitch + bob * 0.24, p.yaw, hurt * 0.08, 'YXZ')
    const look = (x: number, y: number, z: number, a: number, b: number, c: number) => {
      camera.position.set(x, y, z)
      camera.lookAt(a, y + (b - y) / 2, c)
    }
    if (clip) {
      girl.visible = false
      doctor.visible = false
      girl.scale.setScalar(1)
      if (clip === 'intro')
        look(-3.4 + ct * 0.38, 2.4 - ct * 0.09, 18 - ct * 0.84, 0, 6 - ct * 0.33, 0)
      if (clip === 'girl' || clip === 'tape') {
        const tape = clip === 'tape'
        girl.visible = ct < 4.62
        girl.position.set(tape ? 0 : -6, 0, tape ? -17 : -14 + ct * 0.26)
        girl.rotation.y = tape ? 0 : Math.PI / 2
        if (tape) look(1.72, 2.86, -11.5, 0, 1.32, -16)
        else look(-2.54 - ct * 0.23, 1.41, -13, -6, 1.02, -13.5)
      }
      if (clip === 'doctor') {
        look(1.4, 1.68, -23.1, -4, 1.02, -23)
        doctor.visible = true
        doctor.position.set(-4.5 + ct * 0.76, 0, -23)
        doctor.rotation.y = Math.PI / 2
      }
      if (clip === 'lift') look(p.x, 2.6 - ct * 0.25, -0.75, p.x, 1, -10)
      if (clip === 'forest' || clip === 'graves')
        look(p.x + 2 - ct * 0.32, 2.34 - ct * 0.14, -1 - ct * 0.58, p.x, 1.33, -14)
      if (clip === 'lab') {
        look(40, 1.71, -12.34 - ct * 0.56, 40, 1.29, -19)
        girl.visible = true
        girl.position.set(41.91, 0.11, -19.3)
        girl.rotation.y = 0
      }
      if (clip === 'end') {
        look(196 + ct * 0.55, 1.2 + ct * 0.65, -36 + ct, 200, 2.5 + ct * 0.68, -43)
        girl.visible = ct < 5.5
        girl.position.set(201.6, 0.07, -39.61)
        girl.rotation.y = -0.16
      }
    }
    const pos = camera.position.clone(),
      outside = run ? !run.indoor : outdoors(pos)
    if (!run)
      map.update(
        clip === 'tape' ? { ...p, x: 0 } : p,
        t,
        L,
        outside || pos.z > -7 || clip === 'end' || (pos.x > 22 && pos.z < -17),
      )
    cast.update(
      t,
      clip ? ct * 4 : h.stride,
      h.windup > 0 ? Math.sin((h.windup / 0.45) * Math.PI) : 0,
    )
    for (const [s, obj] of [
      [map.ds, doctor],
      [map.gs, girl],
    ] as const) {
      s.visible = obj.visible
      s.position.x = obj.position.x
      s.position.z = obj.position.z
    }
    const flash = L >= 8 && (t % 18 < 0.22 || Math.abs((t % 18) - 0.42) < 0.05)
    if (run) {
      camera.position.y += run.height
      const ride = run.ride
      if (ride) {
        // Keep the eye above the handlebars or windshield even on steep slopes.
        camera.position
          .set(0, ride.bike ? 1.41 : 1.35, ride.bike ? 0.31 : -0.55)
          .applyQuaternion(ride.root.quaternion)
          .add(ride.root.position)
        camera.rotation.set(
          T.MathUtils.clamp(p.pitch, -0.48, 0.42) + ride.pitch,
          p.yaw,
          ride.bank * 0.55 + (ride.bike ? ride.steer * 0.1 : 0),
          'YXZ',
        )
      }
      girl.position.y = run.girlY
      doctor.position.y = run.doctorY
    } else
      for (const obj of [camera, doctor, girl, ...shades]) {
        obj.position.x *= 2
        obj.position.z *= 2
      }
    clouds.position.copy(camera.position)
    clouds.visible = outside
    clouds.material.uniforms.time.value = t
    clouds.material.uniforms.valley.value = run ? 1 : 0
    clouds.material.uniforms.city.value =
      run?.active.zone === 2
        ? 1 -
          T.MathUtils.smoothstep(
            Math.max(Math.abs(pos.x - run.active.x), Math.abs(pos.z - run.active.z)),
            14,
            24,
          )
        : 0
    clouds.material.uniforms.flash.value = flash ? 1 : 0
    fog.color.set(outside ? (flash ? 0x9cb7cb : 0x394f64) : 0x192833)
    if (pos.x > 140) fog.color.set(flash ? 0x89969f : pos.x > 180 ? 0x323444 : 0x1c3239)
    fog.density = L >= 7 ? (pos.x > 140 ? 0.049 : outside ? 0.029 : 0.038) : 0.018
    sky.intensity = L < 3 ? 1.45 : outside ? 0.68 : 0.39
    moon.intensity = outside ? (flash ? 2.8 : 0.72) : 0.055
    if (run) {
      fog.color.set(flash && outside ? 0x899c9f : outside ? 0x435554 : 0x141a19)
      fog.density = outside ? 0.048 + 0.006 * Math.sin(t * 0.17) : 0.056
      sky.intensity = outside ? 0.48 : 0.13
      moon.intensity = outside ? (flash ? 3 : 0.44) : 0.025
    }
    const on = (p.light && !p.hidden && !clip) || ['girl', 'doctor', 'lab', 'tape'].includes(clip)
    torch.intensity = on ? (p.battery < 16 && Math.sin(t * 43) > 0.65 ? 5 : clip ? 6 : 15) : 0
    const disturbance =
      run?.watcher && (run.watcher.rushing || Math.cos((t - run.watcher.start) * 12) > 0.69)
    if (run) torch.intensity *= disturbance ? 0.31 : outside ? 1.55 : 1.19
    camera.getWorldDirection(vec)
    hand(t, p.steps, on && !clip && !scare && !run?.ride, p.battery, settings.bob)
    torch.distance = run?.ride ? 38 : 21
    if (run?.ride) torch.intensity *= 3.1
    torch.position.copy(camera.position)
    torch.position.y -= 0.12
    torch.target.position.copy(camera.position).addScaledVector(vec, 9)
    if (run?.ride) {
      const reach = run.ride.bike ? 0.95 : 2.52
      torch.position.x -= Math.sin(p.yaw) * reach
      torch.position.z -= Math.cos(p.yaw) * reach
      torch.position.y += Math.sin(run.ride.pitch) * reach - 0.28
      torch.target.position.copy(torch.position).addScaledVector(vec, 13)
    }
    renderer.shadowMap.autoUpdate = L >= 3 && settings.quality > 0 && budget < 2 && on
    torch.castShadow = L >= 3 && settings.quality > 0 && budget < 2
    const lampDistance = (a: (typeof map.lamps)[number]) =>
      run ? (a.x - pos.x) ** 2 + (a.z - pos.z) ** 2 + (a.y - camera.position.y) ** 2 : range(pos, a)
    const nearest = (run ? run.lamps : map.lamps)
      .slice()
      .sort((a, b) => lampDistance(a) - lampDistance(b))
    lights.forEach((l, i) => {
      const a = nearest[i]
      if (!a) {
        l.intensity = 0
        return
      }
      l.position.set(run ? a.x : 2 * a.x, a.y, run ? a.z : 2 * a.z)
      l.color.set(a.color)
      const failing = a.z === -16 && Math.sin(t * 1.74) + Math.cos(t * 4.24) > 1.32
      l.intensity =
        L >= 3 ? 1.85 * a.power * (failing ? 0.15 : 1 + 0.029 * Math.sin(8 * t + a.x)) : 0
      if (run?.indoor) l.intensity *= disturbance ? 0.18 : 0.68
    })
    water.visible = !run && pos.x > 22 && L >= 5
    water.material.uniforms.time.value = t
    if (run) run.land.waveTime.value = t
    if (p.hidden && !clip) {
      camera.position.y = 1.45
    }
    mirror.position.x = 2 * center(pos.x)
    mirror.visible = !run && L >= 5 && settings.quality > 0 && budget === 0
    mat.uniforms.wet.value =
      pos.x > 140 ? 0.24 : outside || (pos.x > 22 && pos.x < 60 && pos.z > -12) ? 1 : 0
    mat.uniforms.clock.value = L >= 8 ? t : 0
    rain.visible = L >= 8 && outside
    const wooded = outside && (run ? run.active.zone !== 2 : pos.x > 140)
    rain.material.opacity = wooded ? 0.045 : 0.084
    dust.visible = L >= 8 && !outside
    rain.position.set(2 * pos.x, 0, 2 * pos.z)
    dust.position.set(2 * pos.x + Math.sin(t * 0.21), Math.sin(t * 0.38) - 3, 2 * pos.z)
    if (run) {
      rain.position.set(pos.x, run.height - 3, pos.z)
      dust.position.set(pos.x + Math.sin(t * 0.21), run.height - 3, pos.z)
    }
    dust.material.opacity = on ? 0.34 : 0.09
    if (rain.visible) {
      for (let j = 0; j < pts.length; j += 6) {
        const y = (((j * 17.17 - t * (8 + (j % 7))) % 15) + 15) % 15
        pts[j + 1] = y
        pts[j + 4] = y - 0.21
      }
      rain.position.x += Math.sin(t) * 0.64
      rainG.attributes.position.needsUpdate = true
    }
    un.level.value = L
    un.clock.value = t
    un.lamp.value = on && !scare ? Math.min(1, torch.intensity / 12) : 0
    un.weather.value = outside ? 1 : 0.12
    un.woodland.value = wooded && !scare ? 1 : 0
    if (wooded) {
      camera.updateMatrixWorld()
      un.eye.value.copy(camera.position)
      const f = 2 * Math.tan(T.MathUtils.degToRad(camera.fov * 0.5))
      un.rays.value
        .setFromMatrix4(camera.matrixWorld)
        .multiply(new T.Matrix3().set(f, 0, 0, 0, f, 0, 0, 0, 1))
    }
    un.hurt.value = hurt
    renderer.info.reset()
    renderer.setRenderTarget(hdr)
    const actor = [girl, ...shades, doctor, watcher.root][kind]
    if (scare) fright.add(actor)
    renderer.render(scene, camera)
    if (scare) {
      const elapsed = 0.74 - scare
      const rush = Math.max(0, 1 - elapsed / 0.2) ** 3
      closeup.aspect = camera.aspect
      closeup.updateProjectionMatrix()
      actor.visible = true
      const masked = kind === 3 && !import.meta.env.LOCAL_CAST
      actor.position.set(
        0.035 * Math.sin(32 * elapsed),
        masked ? -1.72 : -[1.18, 1.97, 1.97, 1.1][kind],
        -(masked ? 1.57 : [0.54, 0.79, 0.79, 1.95][kind]) - rush * 3,
      )
      actor.rotation.y = Math.sin(16 * elapsed) * 0.12
      if (kind === 4) {
        actor.position.set(
          0.018 * Math.sin(41 * elapsed),
          -1.618,
          -0.82 - rush * 1.9 + 0.063 * Math.sin(elapsed * 15),
        )
        actor.rotation.y = 0.055 * Math.sin(elapsed * 22)
      }
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(fright, closeup)
      renderer.autoClear = true
      scene.add(actor)
    }
    renderer.setRenderTarget(null)
    renderer.render(quad, ortho)
  }
  const inspect = location.search.includes('qa')
    ? () => ({
        renderer,
        scene,
        camera,
        hand: camera.children[0],
        ...cast,
        measurements: {
          WebGLRenderTarget: T.WebGLRenderTarget,
          Color: T.Color,
          MeshBasicMaterial: T.MeshBasicMaterial,
          DoubleSide: T.DoubleSide,
        },
      })
    : undefined
  return {
    wilderness: () => new Wilderness(map.library),
    resize,
    frame,
    adapt,
    inspect,
    stats: () => ({ instances: map.count, ...renderer.info.render }),
  }
}
