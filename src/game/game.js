import * as THREE from 'three'
import { APP_VERSION, STORAGE_KEYS } from './config.js'
if (typeof verTag !== 'undefined') verTag.textContent = APP_VERSION
const T = THREE,
  V = (...a) => new T.Vector3(...a),
  R = new T.WebGLRenderer({ canvas: world, antialias: true }),
  S = new T.Scene(),
  C = new T.PerspectiveCamera(75, 1, 0.4, 3800),
  g = fx.getContext('2d')
let W, H
onresize = () => {
  W = fx.width = innerWidth
  H = fx.height = innerHeight
  R.setSize(W, H)
  C.aspect = W / H
  C.updateProjectionMatrix()
}
onresize()
S.fog = new T.FogExp2(0x344862, 0.0029)
const box = new T.BoxGeometry(),
  obj = (geo, mat) => {
    let o = new T.Mesh(geo, mat)
    S.add(o)
    return o
  }
function surface(roof) {
  let c = document.createElement('canvas'),
    x = c.getContext('2d')
  c.width = 512
  c.height = 1024
  x.fillStyle = roof ? '#223448' : '#071120'
  x.fillRect(0, 0, 512, 1024)
  for (let i = 0; i < 512; i += 32) {
    x.fillStyle = roof ? '#182332' : '#152335'
    x.fillRect(i, 0, 2, 1024)
    for (let j = 0; j < 1024; j += 32) {
      let r = Math.random()
      x.fillStyle = roof ? '#081525' : r < 0.59 ? '#16273b' : r < 0.85 ? '#335678' : r < 0.94 ? '#8ed4ed' : '#ffc788'
      x.fillRect(i + 4, j + 5, 25, roof ? 2 : 18)
    }
  }
  if (roof) {
    x.strokeStyle = '#7392a1'
    x.lineWidth = 4
    x.strokeRect(10, 10, 492, 1004)
  } else {
    for (let i of [0, 128, 384, 504]) {
      x.fillStyle = '#040917'
      x.fillRect(i, 0, 8, 1024)
    }
    x.fillStyle = '#070e1c'
    for (let j = 0; j < 1024; j += 256) x.fillRect(0, j, 512, 5)
  }
  let t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return new T.MeshBasicMaterial({ map: t })
}
let wall = surface(false),
  roof = surface(true)
function batch(mat, n = 5000) {
  let o = new T.InstancedMesh(box, mat, n)
  o.frustumCulled = false
  S.add(o)
  return o
}
let towers = batch([wall, wall, roof, wall, wall, wall], 8000),
  trim = batch(new T.MeshBasicMaterial(), 8000),
  bits = batch(new T.MeshBasicMaterial(), 6000),
  dummy = new T.Object3D(),
  tmpColor = new T.Color()
function put(o, x, y, z, w, h, d, color, a = 0) {
  dummy.position.set(x, y, z)
  dummy.scale.set(w, h, d)
  dummy.rotation.set(a, a * 0.4, a * 0.7)
  dummy.updateMatrix()
  if (color) {
    tmpColor.set(color)
    o.setColorAt(o.count, tmpColor)
  }
  o.setMatrixAt(o.count++, dummy.matrix)
}
function finish(o) {
  o.instanceMatrix.needsUpdate = true
  if (o.instanceColor) o.instanceColor.needsUpdate = true
}
const ground = obj(new T.PlaneGeometry(5400, 5400), roof)
ground.rotation.x = -Math.PI / 2
let time = { value: 0 }
const lightning = { value: 0 },
  boltAxis = { value: new T.Vector2() },
  spreadTime = 0.38
const boltCanvas = document.createElement('canvas')
boltCanvas.width = 2048
boltCanvas.height = 1024
const ink = boltCanvas.getContext('2d'),
  boltMap = new T.CanvasTexture(boltCanvas)
boltMap.generateMipmaps = false
boltMap.minFilter = T.LinearFilter
let arcs = [],
  drawn = 0
function buildStorm() {
  arcs = []
  drawn = 0
  ink.clearRect(0, 0, 2048, 1024)
  const rand = () => Math.random() - 0.5
  function path(a, b, start, duration, width, depth) {
    let pts = [a, b]
    for (let n = 0; n < depth; n++) {
      let next = []
      for (let i = 1; i < pts.length; i++) {
        let [x, y] = pts[i - 1],
          [X, Y] = pts[i],
          k = rand() * 0.56
        next.push(pts[i - 1], [(x + X) / 2 - (Y - y) * k, (y + Y) / 2 + (X - x) * k])
      }
      pts = [...next, b]
    }
    for (let i = 1; i < pts.length; i++)
      arcs.push({ a: pts[i - 1], b: pts[i], at: start + (duration * i) / (pts.length - 1), width })
    return pts
  }
  function split(pts, start, duration, count, size) {
    for (let i = 0; i < count; i++) {
      let j = 1 + Math.floor(Math.random() * (pts.length - 2)),
        a = pts[j],
        at = start + (duration * j) / (pts.length - 1)
      let x = (i % 2 ? 1 : -1) * size * (0.45 + Math.random()),
        y = size * (rand() + 0.28)
      let twig = path(a, [a[0] + x, a[1] + y], at, 0.068, 1.6, 5)
      let m = twig[16]
      path(m, [m[0] + x * 0.42, m[1] + rand() * size], at + 0.034, 0.045, 0.9, 4)
    }
  }
  const root = [965 + rand() * 230, 445 + rand() * 100]
  for (let sign of [-1, 1]) {
    let wing = path(root, [1024 + sign * 850, 400 + rand() * 260], 0, spreadTime, 3, 7)
    split(wing, 0, spreadTime, 12, 145)
    let a = wing[38]
    let side = path(a, [a[0] + sign * 160, 810 + rand() * 205], spreadTime + 0.025, 0.084, 2.6, 7)
    split(side, spreadTime + 0.025, 0.084, 5, 124)
  }
  split(path(root, [1024 + rand() * 330, 1030], spreadTime, 0.055, 4.8, 8), spreadTime, 0.055, 10, 190)
  arcs.sort((a, b) => a.at - b.at)
}
function paintStorm(u) {
  let first = drawn
  ink.lineCap = 'round'
  ink.strokeStyle = 'white'
  while (drawn < arcs.length && arcs[drawn].at <= u) {
    let { a, b, width } = arcs[drawn++]
    ink.beginPath()
    ink.moveTo(...a)
    ink.lineTo(...b)
    ink.lineWidth = width
    ink.globalAlpha = Math.min(1, width * 0.36)
    ink.stroke()
  }
  if (first !== drawn || !drawn) boltMap.needsUpdate = true
}
function shader(geo, body, extra = {}) {
  return obj(
    geo,
    new T.ShaderMaterial({
      uniforms: { t: time, lightning, boltAxis, boltMap: { value: boltMap } },
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
 varying vec3 v;uniform float t,lightning;uniform vec2 boltAxis;uniform sampler2D boltMap;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,79.3)))*43758.54);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fb(vec2 p){return noise(p)*.5+noise(p*2.1)*.26+noise(p*4.4)*.14+noise(p*9.)*.07+noise(p*18.)*.03;}
 void main(){${body}}`,
      ...extra,
    })
  )
}
let sky = shader(
  new T.SphereGeometry(3400, 40, 24),
  `
 vec3 d=normalize(v);vec2 p=d.xz/(max(d.y,0.)+.15)*2.;
 vec2 wind=vec2(.057,.012)*t;
 float mass=fb(p*.7+wind);
 float f=fb(p+1.4*mass+wind*1.35)+.15*fb(p*5.+mass+wind*3.);
 float gap=smoothstep(.36,.87,f);
 float glow=pow(max(0.,dot(d,normalize(vec3(.65,.38,-.7)))),5.);
 float lowCloud=fb(p*vec2(.52,1.16)-wind*.67+mass*.75);
 float cover=smoothstep(.24,.67,lowCloud);
 vec3 c=mix(vec3(.005,.009,.016),vec3(.105,.132,.174),gap*gap*(1.-.77*cover));
 c+=vec3(.13,.15,.18)*glow*gap*(1.-.83*cover);
 c=mix(vec3(.067,.086,.113),c,smoothstep(.0,.18+.12*lowCloud,d.y));
 if(lightning>.001&&dot(d.xz,boltAxis)>0.){
 float x=dot(d.xz,vec2(-boltAxis.y,boltAxis.x)),h=d.y;
 float halo=exp(-2.6*x*x-4.2*(h-.66)*(h-.66));
 vec2 uv=vec2(.5+atan(x,dot(d.xz,boltAxis))*.46,clamp((asin(h)-.26)/1.08,0.,1.));
 float line=texture2D(boltMap,uv).a;
 float veil=smoothstep(.24,.44,h)*(1.-smoothstep(.92,1.,h))*(1.-smoothstep(.45,.5,abs(uv.x-.5)));
 c+=vec3(.68,.84,1.)*lightning*(halo*(.28+.95*gap)+veil*line*4.4);
 }
 gl_FragColor=vec4(c,1.);`,
  { side: T.BackSide }
)
let spawn = V(0, 149.8, -10),
  p = spawn.clone(),
  vel = V(),
  yaw = 0,
  pitch = 0,
  mode = 'intro',
  keys = {},
  hook,
  hover,
  age,
  dead,
  blocks,
  particles,
  cell
const isMobile =
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (matchMedia('(pointer:coarse)').matches && 'ontouchstart' in window)
const joy = { id: null, sx: 0, sy: 0, x: 0, y: 0, boost: false, moved: false, t0: 0 }
const look = { id: null, sx: 0, sy: 0, x: 0, y: 0, moved: false, t0: 0 }
const hash = (i, j, k) => {
  let v = Math.sin(i * 78.233 + j * 13.71 + k * 43.3) * 43458.37
  return v - Math.floor(v)
}
const normalMax = 241
function building(i, j) {
  // Alternating urban skyline zones: ~650m low-rise flats <-> ~350m dense skyscraper CBD, repeating!
  let dist = Math.max(0, -j)
  let phase = (dist % 20) / 20 + Math.sin(i * 0.27 + j * 0.11) * 0.04
  let u = Math.abs((((phase % 1) + 1) % 1) - 0.55)
  let cbd = 1 - T.MathUtils.smoothstep(u, 0.11, 0.27)
  const empty = () => ({
    i,
    j,
    x: i * 55,
    z: j * 55,
    w: 0,
    h: 0,
    d: 0,
    type: 'empty',
    cbd,
    id: i + ',' + j,
    b: new T.Box3(),
  })
  const nearSpawn = Math.abs(i) <= 2 && j >= -3 && j <= 3
  // Greatly thin out buildings outside the player's forward corridor (especially in the deep ocean!)
  if (!nearSpawn && typeof course !== 'undefined') {
    const bx = i * 55,
      bz = j * 55,
      off = Math.abs(bx - corridorCenter(bz))
    if (off > 340) {
      if (hash(i, j, 613) < 0.94) return empty()
    } else if (off > 210) {
      if (hash(i, j, 613) < 0.78) return empty()
    }
  }
  // Cyclic Ruin Gap Zones after ~1210m (275m sparse stretches every 1100m testing long-range grapple aim!)
  const ruinZone = dist >= 22 && dist % 20 >= 12 && dist % 20 <= 16
  if (ruinZone && hash(i, j, 511) < 0.58) return empty()
  // Macro-block 4x4 grid for 8-9x mega-blocks & 3-block-long horizontal/vertical slabs
  let mi = Math.floor(i / 4),
    mj = Math.floor(j / 4),
    li = i - mi * 4,
    lj = j - mj * 4
  if (!nearSpawn && !ruinZone && !(mi === 0 && (mj === 0 || mj === -1))) {
    let macro = hash(mi, mj, 201)
    if (macro < 0.22) {
      // Mega-complex: 8 to 9 blocks fused into one colossal wide building!
      let shape = hash(mi, mj, 202)
      if (shape < 0.55) {
        // 3x3 fused mega-block (9 blocks combined, ~135m x 135m)
        if (li < 3 && lj < 3) {
          if (li !== 1 || lj !== 1) return empty()
          let w = 128 + hash(mi, mj, 203) * 24,
            d = 128 + hash(mi, mj, 204) * 24
          let h = cbd > 0.45 ? 135 + hash(mi, mj, 205) * 65 : 108 + hash(mi, mj, 205) * 42
          let x = i * 55,
            z = j * 55
          return {
            i,
            j,
            x,
            z,
            w,
            h,
            d,
            type: 'mega',
            cbd,
            id: i + ',' + j,
            b: new T.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)),
          }
        }
      } else {
        // 2x4 or 4x2 fused mega-block (8 blocks combined, ~92m x 185m)
        let alongZ = shape < 0.78
        let inFoot = alongZ ? li < 2 : lj < 2
        if (inFoot) {
          let isCenter = alongZ ? li === 0 && lj === 1 : li === 1 && lj === 0
          if (!isCenter) return empty()
          let w = alongZ ? 86 + hash(mi, mj, 203) * 16 : 176 + hash(mi, mj, 203) * 22
          let d = alongZ ? 176 + hash(mi, mj, 204) * 22 : 86 + hash(mi, mj, 204) * 16
          let h = cbd > 0.45 ? 128 + hash(mi, mj, 205) * 62 : 102 + hash(mi, mj, 205) * 38
          let x = (i + (alongZ ? 0.5 : 1)) * 55,
            z = (j + (alongZ ? 1 : 0.5)) * 55
          return {
            i,
            j,
            x,
            z,
            w,
            h,
            d,
            type: 'mega',
            cbd,
            id: i + ',' + j,
            b: new T.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)),
          }
        }
      }
    } else if (macro < 0.68) {
      // Long horizontal (3x1) or vertical (1x3) slab building (~118-142m long!)
      let horiz = hash(mi, mj, 206) < 0.5
      if (horiz && lj === 1 && li < 3) {
        if (li !== 1) return empty()
        let w = 118 + hash(mi, mj, 207) * 24,
          d = 17 + hash(mi, mj, 208) * 9
        let h = cbd > 0.45 ? 122 + hash(mi, mj, 209) * 66 : 94 + hash(mi, mj, 209) * 28
        let x = i * 55,
          z = j * 55
        return {
          i,
          j,
          x,
          z,
          w,
          h,
          d,
          type: 'long',
          cbd,
          id: i + ',' + j,
          b: new T.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)),
        }
      }
      if (!horiz && li === 1 && lj < 3) {
        if (lj !== 1) return empty()
        let w = 17 + hash(mi, mj, 207) * 9,
          d = 118 + hash(mi, mj, 208) * 24
        let h = cbd > 0.45 ? 122 + hash(mi, mj, 209) * 66 : 94 + hash(mi, mj, 209) * 28
        let x = i * 55,
          z = j * 55
        return {
          i,
          j,
          x,
          z,
          w,
          h,
          d,
          type: 'long',
          cbd,
          id: i + ',' + j,
          b: new T.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)),
        }
      }
    }
  }
  // Wider streets & spacing: smaller regular footprints (~14-28m inside 55m cells -> 27-41m gaps!)
  let arch = hash(i, j, 5),
    type = 'shop',
    w,
    d,
    h
  if (hash(i, j, 55) < cbd) {
    // Dense Skyscraper CBD zone
    if (arch < 0.16) {
      type = 'spire'
      w = 11 + hash(i, j, 1) * 5
      d = 11 + hash(i, j, 2) * 5
      h = 185 + hash(i, j, 3) * 115
    } else if (arch < 0.32) {
      type = 'trade'
      w = 28 + hash(i, j, 1) * 8
      d = 28 + hash(i, j, 2) * 8
      h = 128 + hash(i, j, 3) * 64
    } else if (arch < 0.5) {
      type = 'hotel'
      let rot = hash(i, j, 6) > 0.5
      w = rot ? 32 + hash(i, j, 1) * 7 : 14 + hash(i, j, 1) * 5
      d = rot ? 14 + hash(i, j, 2) * 5 : 32 + hash(i, j, 2) * 7
      h = 136 + hash(i, j, 3) * 85
    } else if (arch < 0.52) {
      // Greatly reduced top-heavy cantilevers (only 2%)
      type = 'cantilever'
      w = 14 + hash(i, j, 1) * 5
      d = 14 + hash(i, j, 2) * 5
      h = 132 + hash(i, j, 3) * 76
    } else if (arch < 0.67) {
      type = 'ziggurat'
      w = 29 + hash(i, j, 1) * 7
      d = 29 + hash(i, j, 2) * 7
      h = 116 + hash(i, j, 3) * 38
    } else if (arch < 0.8) {
      type = 'hollow'
      w = 32 + hash(i, j, 1) * 6
      d = 18 + hash(i, j, 2) * 8
      h = 90 + hash(i, j, 3) * 8
    } else if (arch < 0.91) {
      type = 'terrace'
      w = 28 + hash(i, j, 1) * 7
      d = 24 + hash(i, j, 2) * 8
      h = 106 + hash(i, j, 3) * 24
    } else {
      type = 'cathedral'
      let rot = hash(i, j, 6) > 0.5
      w = rot ? 26 + hash(i, j, 1) * 6 : 18 + hash(i, j, 1) * 4
      d = rot ? 18 + hash(i, j, 2) * 4 : 26 + hash(i, j, 2) * 6
      h = 112 + hash(i, j, 3) * 26
    }
  } else {
    // Low-rise realistic district: spacious gaps between flats/shops
    if (arch < 0.6) {
      type = 'shop'
      w = 14 + hash(i, j, 1) * 13
      d = 14 + hash(i, j, 2) * 12
      h = 86 + hash(i, j, 3) * 13
    } else if (arch < 0.76) {
      type = 'industrial'
      w = 18 + hash(i, j, 1) * 11
      d = 18 + hash(i, j, 2) * 10
      h = 92 + hash(i, j, 3) * 14
    } else if (arch < 0.83) {
      type = 'cathedral'
      let rot = hash(i, j, 6) > 0.5
      w = rot ? 24 + hash(i, j, 1) * 6 : 16 + hash(i, j, 1) * 4
      d = rot ? 16 + hash(i, j, 2) * 4 : 24 + hash(i, j, 2) * 6
      h = 94 + hash(i, j, 3) * 11
    } else if (arch < 0.9) {
      type = 'terrace'
      w = 24 + hash(i, j, 1) * 8
      d = 22 + hash(i, j, 2) * 8
      h = 90 + hash(i, j, 3) * 10
    } else if (arch < 0.965) {
      type = 'trade'
      w = 30 + hash(i, j, 1) * 8
      d = 28 + hash(i, j, 2) * 8
      h = 136 + hash(i, j, 3) * 44
    } else {
      type = 'spire'
      w = 11 + hash(i, j, 1) * 5
      d = 11 + hash(i, j, 2) * 5
      h = 168 + hash(i, j, 3) * 64
    }
  }
  if (!i && j < 0 && j >= -3) {
    type = 'shop'
    w = 22
    d = 22
    h = [0, 96, 110, 102][-j]
  }
  if (!i && !j) {
    type = 'std'
    w = d = 30
    h = 148
  }
  if (Math.abs(i) <= 1 && j > 0 && j <= 3) {
    type = 'shop'
    w = 20
    d = 20
    h = 86 + hash(i, j, 4) * 14
  }
  // Keep all surrounding buildings near spawn clearly lower than the 148m spawn rooftop
  if (nearSpawn && (i || j)) h = Math.min(h, 92 + hash(i, j, 47) * 24)
  // Keep the opening route clear. Hook raycasts and city rebuilds share this roll.
  // 1/2000 rare colossal sky-piercing megatower reaching up into the lightning clouds!
  if ((Math.abs(i) > 1 || Math.abs(j) > 3) && hash(i, j, 181) < 1 / 2000) {
    type = 'monolith'
    w = 42 + hash(i, j, 183) * 8
    d = 42 + hash(i, j, 184) * 8
    h = 660 + hash(i, j, 182) * 160
  }
  let x = i * 55,
    z = j * 55
  return {
    i,
    j,
    x,
    z,
    w,
    h,
    d,
    type,
    cbd,
    id: i + ',' + j,
    b: new T.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)),
  }
}
const rigScene = new T.Scene(),
  eyeCam = new T.PerspectiveCamera(57, 1, 0.01, 5),
  gun = new T.Group()
rigScene.add(gun, new T.HemisphereLight(0xcdeaff, 0x413a56, 1.5))
function lamp(scene, color, power, x, y, z) {
  let l = new T.DirectionalLight(color, power)
  l.position.set(x, y, z)
  scene.add(l)
}
lamp(rigScene, 0xe3edf5, 3.3, 1, 4, 2)
lamp(rigScene, 0x99b5c8, 3.2, -3, 2, -4)
lamp(rigScene, 0xffc6a6, 2, 3, 1, -3)
const steel = 0x8b9293,
  black = 0x323539,
  edge = 0xcad1d2,
  castIron = 0xaca197,
  ice = 0x71b8c1
// Shared cast-metal grain, chipped edges and scoring. Green stores roughness.
function foundryMaps(rim) {
  const n = 512,
    canvas = () => {
      const c = document.createElement('canvas')
      c.width = c.height = n
      return c
    }
  const albedo = canvas(),
    relief = canvas(),
    paint = albedo.getContext('2d'),
    height = relief.getContext('2d')
  const color = paint.createImageData(n, n),
    surface = height.createImageData(n, n)
  let seed = 731
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const layers = [8, 32, 128].map((size) => Float32Array.from({ length: size * size }, random))
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (x + n * y),
        grain = random() - 0.5
      let stain = 0
      for (let k = 0; k < 3; k++) {
        const size = 8 << (2 * k),
          u = (x * size) / n,
          v = (y * size) / n,
          X = u | 0,
          Y = v | 0,
          fx = u - X,
          fy = v - Y
        const data = layers[k],
          r = Y * size,
          s = ((Y + 1) % size) * size,
          j = (X + 1) % size
        stain +=
          ((data[r + X] * (1 - fx) + data[r + j] * fx) * (1 - fy) +
            (data[s + X] * (1 - fx) + data[s + j] * fx) * fy -
            0.5) /
          (k + 1)
      }
      const dist = Math.min(y, n - 1 - y, rim ? Math.min(x, n - 1 - x) : n)
      const chip = dist < 9 + stain * 26 + grain * 14,
        pit = random() < 0.026
      const v = chip ? 255 : 154 + stain * 144 + grain * 82 - (pit ? 82 : 0)
      color.data.set([v, v - 4, v - 8, 255], i)
      surface.data.set(
        [128 + grain * 42 + stain * 35 - (pit ? 65 : 0), chip ? 105 : 205 - stain * 67 + grain * 43, 0, 255],
        i
      )
    }
  paint.putImageData(color, 0, 0)
  height.putImageData(surface, 0, 0)
  for (let i = 0; i < 420; i++) {
    const x = random() * n,
      y = random() * n,
      l = 4 + random() ** 5 * 115,
      dx = (random() - 0.5) * l
    paint.strokeStyle = i % 3 ? '#24222090' : '#ffffffc0'
    paint.lineWidth = 0.7 + random() * 2.4
    paint.beginPath()
    paint.moveTo(x, y)
    paint.lineTo(x + dx, y + l)
    paint.stroke()
  }
  const tex = (c) => {
    const map = new T.CanvasTexture(c)
    map.anisotropy = 4
    return map
  }
  const bumpMap = tex(relief)
  return { map: tex(albedo), bumpMap, roughnessMap: bumpMap }
}
const panelFinish = foundryMaps(true),
  turnedFinish = foundryMaps(false),
  armMaterials = new Map()
function part(geo, c, x, y, z, parent = gun) {
  const key = c + ':' + (geo === box)
  if (!armMaterials.has(key)) {
    const polished = c === edge
    armMaterials.set(
      key,
      c === ice
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({
            color: c,
            ...(geo === box ? panelFinish : turnedFinish),
            metalness: polished ? 0.64 : 0.38,
            roughness: polished ? 0.46 : 0.93,
            bumpScale: polished ? 0.00021 : 0.0028,
          })
    )
  }
  const m = new T.Mesh(geo, armMaterials.get(key))
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function plate(c, x, y, z, w, h, d, a = 0, parent) {
  let o = part(box, c, x, y, z, parent)
  o.scale.set(w, h, d)
  o.rotation.z = a
  return o
}
function tube(c, z, r, len, x = 0, y = 0) {
  let o = part(new T.CylinderGeometry(r, r, len, 12), c, x, y, z)
  o.rotation.x = Math.PI / 2
  return o
}
function pad(c, x, y, z, w, h, d) {
  let o = part(new T.SphereGeometry(1, 16, 12), c, x, y, z)
  o.scale.set(w, h, d)
  return o
}
// Cybernetic / industrial forearm-mounted Grapple Arm (replaces gun silhouette: no pistol grip, no iron sights, no rail!)
// 1. Armored exoskeleton forearm cuff & segmented gauntlet plates extending from lower-right
plate(black, 0.01, -0.015, 0.22, 0.145, 0.135, 0.34)
plate(castIron, 0.082, 0.005, 0.16, 0.024, 0.105, 0.26)
plate(steel, -0.074, 0.005, 0.16, 0.022, 0.095, 0.25)
plate(steel, 0, 0.066, 0.19, 0.118, 0.024, 0.28)
plate(black, 0, -0.078, 0.17, 0.116, 0.024, 0.29)
// Segmented forearm armor ribs + recessed glowing cyan hydraulic spine
for (let i = 0; i < 5; i++) {
  const rz = 0.3 - i * 0.062
  plate(i % 2 ? steel : black, 0, 0.082, rz, 0.098, 0.014, 0.032)
  plate(ice, 0, 0.087, rz, 0.026, 0.007, 0.022)
}
// 2. Twin external hydraulic actuator pistons bridging forearm to mechanical wrist
for (let s of [-1, 1]) {
  tube(black, 0.04, 0.024, 0.26, 0.092 * s, 0.038)
  tube(edge, -0.11, 0.013, 0.24, 0.092 * s, 0.038)
  tube(castIron, -0.03, 0.029, 0.042, 0.092 * s, 0.038)
  tube(black, -0.19, 0.026, 0.038, 0.092 * s, 0.038)
  // Lower structural brace bar
  plate(steel, 0.072 * s, -0.052, -0.04, 0.018, 0.022, 0.34, s * 0.18)
}
// 3. Articulated mechanical wrist cuff & recessed cable emitter core
tube(black, -0.05, 0.092, 0.16)
tube(steel, -0.15, 0.084, 0.08)
tube(castIron, -0.21, 0.088, 0.055)
tube(black, -0.26, 0.076, 0.065)
tube(ice, -0.295, 0.068, 0.012)
tube(black, -0.33, 0.062, 0.055)
// Glowing core emitter ring inside the palm of the grapple arm
tube(ice, -0.365, 0.026, 0.016)
// Wrist armor shroud plates (top & bottom curved shields)
plate(castIron, 0, 0.095, -0.13, 0.092, 0.022, 0.16)
plate(black, 0, 0.104, -0.14, 0.052, 0.012, 0.12)
plate(steel, 0, -0.092, -0.14, 0.088, 0.022, 0.18)
// 4. Exposed side-mounted motorized winch drum (spins rapidly during grapple pull!)
let spool = new T.Group()
gun.add(spool)
spool.position.set(-0.096, 0.012, 0.03)
spool.rotation.y = Math.PI / 2
part(new T.CylinderGeometry(0.058, 0.058, 0.038, 16), black, 0, 0, 0, spool).rotation.x = Math.PI / 2
part(new T.CylinderGeometry(0.046, 0.046, 0.044, 16), steel, 0, 0, 0, spool).rotation.x = Math.PI / 2
for (let i = 0; i < 8; i++) {
  let a = (i * Math.PI) / 4
  plate(i % 2 ? ice : castIron, 0.038 * Math.sin(a), 0.038 * Math.cos(a), 0.022, 0.015, 0.008, 0.006, -a, spool)
}
part(new T.CylinderGeometry(0.016, 0.016, 0.052, 12), edge, 0, 0, 0, spool).rotation.x = Math.PI / 2
// 5. Detachable 3-prong hydraulic grapple claw head (IS the actual flying grapple hook!)
const clawHead = new T.Group(),
  claws = []
gun.add(clawHead)
part(new T.CylinderGeometry(0.068, 0.076, 0.05, 16), black, 0, 0, -0.305, clawHead).rotation.x = Math.PI / 2
part(new T.CylinderGeometry(0.058, 0.062, 0.025, 16), edge, 0, 0, -0.34, clawHead).rotation.x = Math.PI / 2
for (let i = 0; i < 3; i++) {
  let jaw = new T.Group()
  clawHead.add(jaw)
  jaw.rotation.z = (i * 2 * Math.PI) / 3 + 0.52
  claws.push(jaw)
  const pin = part(new T.CylinderGeometry(0.021, 0.021, 0.048, 12), edge, 0, 0.092, -0.31, jaw)
  pin.rotation.z = Math.PI / 2
  plate(black, 0, 0.104, -0.355, 0.046, 0.032, 0.13, 0, jaw)
  plate(castIron, 0, 0.118, -0.4, 0.038, 0.026, 0.15, 0, jaw)
  plate(steel, 0, 0.106, -0.505, 0.03, 0.024, 0.12, 0, jaw).rotation.x = -0.48
  plate(edge, 0, 0.072, -0.575, 0.02, 0.016, 0.085, 0, jaw).rotation.x = -0.88
  plate(ice, 0, 0.132, -0.395, 0.01, 0.008, 0.11, 0, jaw)
}
let fired = -10,
  dockedAt = -10,
  wasHooked = false,
  muzzle = [0, 0],
  flash = new T.PointLight(0x66e8ff, 0, 1.2)
gun.add(flash)
flash.position.set(0, 0.04, -0.42)
function weapon(t) {
  let u = t - fired,
    k = Math.max(0, Math.sin(Math.min(1, u / 0.14) * Math.PI)) * Math.exp(-u * 5.2)
  let walk = Math.min(1, Math.hypot(vel.x, vel.z) / 15)
  gun.position.set(
    0.3 + 0.009 * walk * Math.sin(t * 10),
    -0.235 + 0.005 * Math.sin(t * 3) + 0.008 * walk * Math.cos(t * 17) - speed * 0.034,
    -0.56 + k * 0.095
  )
  gun.rotation.set(0.1 + k * 0.19 - speed * 0.08, 0.2, -0.08 - 0.11 * k)
  // The arm's own front claw head detaches when fired and snaps back into the wrist socket on retract!
  if (!hook && wasHooked) dockedAt = t
  wasHooked = !!hook
  clawHead.visible = !hook
  if (clawHead.visible) {
    const du = T.MathUtils.clamp((t - dockedAt) / 0.11, 0, 1)
    clawHead.position.z = -0.22 * (1 - du) * (1 - du)
  }
  spool.rotation.z -= speed * 0.45
  flash.intensity = 2.2 * Math.max(0, 1 - u / 0.14)
  eyeCam.aspect = W / H
  eyeCam.updateProjectionMatrix()
  gun.updateWorldMatrix(true, false)
  let a = gun.localToWorld(V(0, 0, -0.36)).project(eyeCam)
  muzzle = [((1 + a.x) * W) / 2, ((1 - a.y) * H) / 2]
}
// Retractable three-tine anchor, pointing down its local -Z axis.
const anchorHead = new T.Group(),
  teeth = []
S.add(anchorHead)
function collar(z, r, len, color) {
  const m = part(new T.CylinderGeometry(r, r, len, 16), color, 0, 0, z, anchorHead)
  m.rotation.x = Math.PI / 2
}
collar(0.22, 0.065, 0.36, steel)
collar(0.35, 0.084, 0.055, castIron)
collar(0.39, 0.054, 0.07, black)
collar(0.13, 0.102, 0.08, edge)
for (let i = 0; i < 3; i++) {
  let hub = new T.Group(),
    tooth = new T.Group()
  anchorHead.add(hub)
  hub.rotation.z = (i * 2 * Math.PI) / 3 + 0.3
  hub.add(tooth)
  tooth.position.set(0, 0.065, 0.17)
  teeth.push(tooth)
  const pin = part(new T.CylinderGeometry(0.041, 0.041, 0.085, 12), castIron, 0, 0, 0, tooth)
  pin.rotation.z = Math.PI / 2
  plate(steel, 0, 0.094, 0.03, 0.056, 0.21, 0.054, 0, tooth).rotation.x = 0.31
  plate(edge, 0, 0.196, -0.035, 0.046, 0.054, 0.21, 0, tooth).rotation.x = 0.14
  const tip = part(new T.ConeGeometry(0.039, 0.118, 6), castIron, 0, 0.15, -0.137, tooth)
  tip.rotation.x = Math.PI + 0.48
}
// Dangling pendant removed — the grapple arm's own front clawHead detaches on fire and snaps back into the wrist socket!
// Reuse the tube buffers. More rings near the muzzle keep the bend smooth.
const rings = 56,
  sides = 12,
  ropeGeo = new T.BufferGeometry(),
  ropeIndex = []
const ropePos = new T.BufferAttribute(new Float32Array((rings + 1) * (sides + 1) * 3), 3)
const ropeUV = new T.BufferAttribute(new Float32Array((rings + 1) * (sides + 1) * 2), 2)
for (let i = 0; i < rings; i++)
  for (let j = 0; j < sides; j++) {
    let a = i * (sides + 1) + j,
      b = a + sides + 1
    ropeIndex.push(a, b, a + 1, b, b + 1, a + 1)
  }
ropeGeo.setIndex(ropeIndex)
ropeGeo.setAttribute('position', ropePos)
ropeGeo.setAttribute('uv', ropeUV)
const rope = obj(
  ropeGeo,
  new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec2 braid;
 void main(){braid=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 braid;
 void main(){
 float a=braid.x*6.283185;
 float thread=braid.y*66.;
 float weave=sin(5.*a+thread)*sin(5.*a-thread*.76);
 float fiber=1.-smoothstep(.6,3.,fwidth(thread));
 float stripe=smoothstep(.68,.84,cos(2.*a+thread*.22));
 vec3 yarn=mix(vec3(.34,.29,.21),vec3(.64,.35,.075),stripe);
 float light=.23+.77*max(0.,cos(a-1.1));
 gl_FragColor=vec4(yarn*light*(1.+fiber*.65*weave),1.);
 }`,
  })
)
rope.frustumCulled = false
const trail = Array.from({ length: rings + 1 }, () => V())
function towLine() {
  rope.visible = anchorHead.visible = mode === 'play' && !!hook
  if (!rope.visible) return
  let start = V((muzzle[0] * 2) / W - 1, 1 - (muzzle[1] * 2) / H, 0)
    .unproject(C)
    .sub(C.position)
    .normalize()
    .multiplyScalar(1.15)
    .add(C.position)
  let dir = hook.pos.clone().sub(start),
    length = dir.length()
  if (length < 0.12) {
    rope.visible = anchorHead.visible = false
    return
  }
  dir.normalize()
  let scale = Math.min(8, 1 + length * 0.052)
  anchorHead.position.copy(hook.pos)
  anchorHead.quaternion.setFromUnitVectors(V(0, 0, -1), dir)
  anchorHead.scale.setScalar(scale)
  for (let tooth of teeth) tooth.rotation.x = hook.hit ? 0 : 0.64
  let end = hook.pos.clone().addScaledVector(dir, -Math.min(length * 0.66, 0.41 * scale))
  let right = V(1, 0, 0).applyQuaternion(C.quaternion)
  let slack = Math.min(length * 0.028, 1.7) * (hook.hit ? 0.09 : 1)
  for (let i = 0; i <= rings; i++) {
    let u = (i / rings) ** 2,
      bend = 4 * u * (1 - u),
      pt = trail[i]
    pt.lerpVectors(start, end, u)
    pt.y -= slack * bend
    pt.addScaledVector(right, slack * bend * 0.24 * Math.sin(12 * u - age * 21))
  }
  let span = 0
  for (let i = 0; i <= rings; i++) {
    let pt = trail[i],
      tangent = trail[Math.min(i + 1, rings)]
        .clone()
        .sub(trail[Math.max(0, i - 1)])
        .normalize()
    if (i) span += pt.distanceTo(trail[i - 1])
    let axis = V()
      .crossVectors(tangent, Math.abs(tangent.y) > 0.97 ? right : V(0, 1, 0))
      .normalize()
    let up = V().crossVectors(axis, tangent)
    let radius = 0.018 + Math.min(0.24, span * 0.004)
    for (let j = 0; j <= sides; j++) {
      let a = (j * 2 * Math.PI) / sides,
        k = i * (sides + 1) + j
      let point = pt
        .clone()
        .addScaledVector(axis, radius * Math.cos(a))
        .addScaledVector(up, radius * Math.sin(a))
      ropePos.setXYZ(k, point.x, point.y, point.z)
      ropeUV.setXY(k, j / sides, span)
    }
  }
  ropePos.needsUpdate = ropeUV.needsUpdate = true
}
function cable(t) {
  let u = t - fired,
    [x, y] = muzzle
  if (u >= 0.26) return
  g.save()
  g.translate(x, y)
  g.scale(H / 760, H / 760)
  g.globalCompositeOperation = 'lighter'
  let f = 1 - u / 0.26
  let grad = g.createRadialGradient(0, 0, 0, 0, 0, 96 * f)
  grad.addColorStop(0, '#fffbc5')
  grad.addColorStop(0.25, '#ff8512a0')
  grad.addColorStop(1, '#ff370000')
  g.fillStyle = grad
  g.fillRect(-100, -100, 200, 200)
  for (let i = 0; i < 44; i++) {
    let a = hash(i, 7, 3) * 6.28,
      l = (0.18 + hash(i, 8, 2)) * u * 870,
      dx = Math.cos(a) - 0.38,
      dy = Math.sin(a) - 0.28
    g.strokeStyle = i % 3 ? '#ff922b' : '#ffefab'
    g.lineWidth = f * 2
    g.globalAlpha = f
    g.beginPath()
    g.moveTo(dx * l, dy * l + 480 * u * u)
    g.lineTo(dx * (l + 27 * f), dy * (l + 27 * f) + 480 * u * u)
    g.stroke()
  }
  g.restore()
}
const ribs = batch(new T.MeshLambertMaterial(), 120000)
S.add(new T.HemisphereLight(0xcadfff, 0x55516a, 1.04))
lamp(S, 0xbcd8ff, 1.72, -4, 6, 2)
const grit = new T.DataTexture(
  Uint8Array.from({ length: 256 * 256 }, () => Math.random() * 256),
  256,
  256,
  T.RedFormat
)
grit.wrapS = grit.wrapT = T.RepeatWrapping
grit.magFilter = T.LinearFilter
grit.minFilter = T.LinearMipMapLinearFilter
grit.generateMipmaps = true
grit.needsUpdate = true
// Height gradients in metres, lit by a fixed overcast key. Filter fine relief at distance.
const castConcrete = `
vec2 castSurface(vec2 q){
 vec2 tile=vec2(2.4,1.2);
 vec2 local=(fract(q/tile+.5)-.5)*tile;
 float footprint=max(length(dFdx(q)),length(dFdy(q)));
 float fine=1.-smoothstep(.013,.095,footprint);
 float seam=1.-smoothstep(.003,.019,min(abs(local.x),abs(local.y)));
 float tie=1.-smoothstep(.014,.037,length(abs(local)-vec2(.6,.3)));
 float sand=texture2D(grain,q*.122).r;
 float holes=smoothstep(.68,.91,sand);
 float stone=texture2D(grain,q*.032).r;
 float grainLine=texture2D(grain,q*vec2(.18,.004)).r;
 float h=(stone*.013+grainLine*.004+sand*.006-holes*.008-seam*.013-tie*.021)*fine;
 vec2 dx=dFdx(q),dy=dFdy(q);
 float det=dx.x*dy.y-dx.y*dy.x;
 vec2 slope=(vec2(dy.y,-dy.x)*dFdx(h)+vec2(-dx.y,dx.x)*dFdy(h))*sign(det)/max(abs(det),1.e-9);
 vec3 N=normalize(vec3(-clamp(slope,-1.,1.),1.));
 float light=.45+.87*max(0.,dot(N,normalize(vec3(-.46,.72,.61))));
 float panelTone=texture2D(grain,(floor(q/tile)+.5)/256.).r;
 float tone=.73+.28*stone+.23*panelTone-fine*(.26*holes+.36*seam+.56*tie);
 return vec2(light,tone);
}
`
// Solid facade zones in local bays and storeys, shared by glass, trim and collision.
towers.geometry = box.clone()
const zones = Array.from({ length: 4 }, (_, k) => {
  const a = new T.InstancedBufferAttribute(new Float32Array(8000 * 4), 4)
  towers.geometry.setAttribute('blank' + k, a)
  return a
})
function layoutWalls(i, j, h, type, part = 0) {
  const floors = Math.max(1, Math.round(h / 3.75))
  const chance = type === 'industrial' ? 0.68 : type === 'hotel' ? 0.24 : 0.38
  for (let k = 0; k < 4; k++) {
    const seed = 372 + k * 8 + part * 37
    const dest = zones[k],
      idx = towers.count
    if (hash(i, j, seed) >= chance) {
      dest.setXYZW(idx, 0, 0, 0, 0)
      continue
    }
    const style = hash(i, j, seed + 1)
    const width = style < 0.25 ? 8 : 3 + Math.floor(4 * hash(i, j, seed + 2))
    const rows = Math.min(floors, style > 0.78 ? floors : 5 + Math.floor(hash(i, j, seed + 3) * 12))
    const col = style > 0.78 ? (k % 2 ? 0 : 8 - width) : Math.floor(hash(i, j, seed + 4) * (9 - width))
    const low = part ? 0 : Math.min(20, floors - rows)
    const row = low + Math.floor(hash(i, j, seed + 5) * (floors - rows - low + 1))
    dest.setXYZW(idx, col, row, col + width, row + rows)
  }
}
function weather(mat, glass) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grit }
    const vars = 'varying vec3 wp,wn,extent;\n' + (glass ? 'varying vec4 solid;varying float bayCoord;\n' : '')
    const bounds = glass ? 'attribute vec4 blank0,blank1,blank2,blank3;\n' : ''
    s.vertexShader =
      bounds +
      vars +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 ${
   glass
     ? `solid=normal.x<-.5?blank2:normal.x>.5?blank3:normal.z<0.?blank0:blank1;
 bayCoord=((abs(normal.x)>.5?position.z:position.x)+.5)*8.;`
     : ''
 }
 wp=(instanceMatrix*vec4(position,1.)).xyz;wn=normal;
 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));`
      )
    s.fragmentShader =
      vars +
      'uniform sampler2D grain;\n' +
      castConcrete +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec2 xy=abs(wn.y)>.5?wp.xz:vec2(wp.x+wp.z,wp.y);
 vec2 relief=castSurface(xy);
 float castShade=relief.x*relief.y;
 float streak=texture2D(grain,xy*vec2(.079,.0014)).r;
 float patchiness=texture2D(grain,xy*.0018).r;
 float gritValue=texture2D(grain,xy*.15).r;
 float stain=.26+.46*gritValue+.33*patchiness+.27*streak-.28*smoothstep(.53,.77,streak)*patchiness;
 ${
   glass
     ? `
 vec2 cells=vec2(8.,floor(extent.y/3.75+.5));
 vec2 st=vMapUv*cells, u=fract(st);
 vec2 id=floor(st);
 vec2 rnd=texture2D(grain,(id+floor((wp-wn*extent*.5).xz*abs(wn.xz))+.5)/256.).rg;
 float r=rnd.x;
 vec2 border=min(u,1.-u);
 float face=.72+.28*wn.z;
 vec3 concrete=vec3(.127,.129,.132)*stain*face*castShade;
 vec3 result=concrete;
 float jamb=min(border.x-.252,border.y-.235);
 bool sealedBay=bayCoord>=solid.x&&bayCoord<solid.z&&st.y>=solid.y&&st.y<solid.w;
 if(jamb>0.&&!sealedBay){
 vec3 skyLight=vec3(.018,.024,.032)*(.45+.55*r);
 float shade=smoothstep(.012,.057,jamb)*smoothstep(.235,.34,1.-u.y);
 float curtain=.65+.35*abs(sin(u.x*41.+r*11.));
 float blinds=1.-.34*step(.78,fract(u.y*18.))*step(.43,u.y);
 float lampOn=step(.776,r);
 vec3 bulb=r>.955?vec3(.32,.48,.54):vec3(1.,.55,.215);
 result=(skyLight*.52+bulb*lampOn*curtain*blinds*(.42+.32*u.y))*shade+.004;
 if(jamb<.025||abs(u.x-.5)<.012||abs(u.y-.666)<.012)result=vec3(.012,.017,.022);
 if(abs(u.x-.49)<.003||abs(u.y-.65)<.004)result=vec3(.13,.14,.16);
 }
 diffuseColor.rgb=result;
 `
     : 'diffuseColor.rgb*=stain*mix(1.,castShade,smoothstep(.045,.16,diffuseColor.r));'
 }
 `
      )
  }
}
weather(wall, true)
weather(ribs.material, false)
// Local UVs keep wet patches fixed to a rooftop as its sections tip.
roof.onBeforeCompile = (s) => {
  s.uniforms.grain = { value: grit }
  s.uniforms.rainTime = time
  s.fragmentShader =
    'uniform sampler2D grain;uniform float rainTime;\n' +
    castConcrete +
    s.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
  vec2 q=vMapUv*vec2(36.,36.);
 float stone=texture2D(grain,q*.19).r;
 float pools=texture2D(grain,q*.0016).r*.67+texture2D(grain,q*.007).r*.33;
 float wet=smoothstep(.34,.56,pools+.12*stone);
 vec2 cell=q*2.35, id=floor(cell);
 float seed=texture2D(grain,(id+.5)/256.).r;
 float pulse=fract(rainTime*2.85+seed*17.);
 float radius=length(fract(cell)-.5-.27*(fract(vec2(23.,62.)*seed)-.5));
 float ring=(1.-smoothstep(.005,.052,abs(radius-.35*pulse)))*(1.-pulse)*step(.24,seed);
 vec2 relief=castSurface(q);
 diffuseColor.rgb=vec3(.069,.076,.082)*relief.x*relief.y*(.62+.53*stone+.25*pools-.38*wet)
 +vec3(.11,.135,.15)*wet*ring;`
    )
}
const balconies = new Map(),
  facadeRanges = new Map(),
  towerRanges = new Map(),
  trimRanges = new Map()
function facade({ x, z, w, d, h, i, j, id }) {
  let range = Math.hypot(x - p.x, z - p.z)
  if (range > 112) return
  let floors = Math.round(h / 3.75),
    fh = h / floors,
    style = hash(i, j, 12)
  let cement = style < 0.33 ? 0x817973 : style < 0.66 ? 0x777a7c : 0x666972,
    iron = 0x272e36
  let slabs = []
  balconies.set(id, slabs)
  for (let axis = 0; axis < 2; axis++)
    for (let side of [-1, 1]) {
      if (side * (axis ? x - p.x : z - p.z) > 32) continue
      let width = axis ? d : w,
        depth = axis ? w : d,
        bay = width / 8
      const zone = zones[axis * 2 + (side > 0 ? 1 : 0)],
        slot = towers.count
      const left = zone.getX(slot),
        bottom = zone.getY(slot),
        right = zone.getZ(slot),
        top = zone.getW(slot)
      // Local coordinates run across, up and out from each wall.
      function piece(u, y, out, a, b, c, col) {
        let o = side * (depth / 2 + out)
        if (ribs.count < ribs.instanceMatrix.count)
          put(ribs, x + (axis ? o : u), y, z + (axis ? u : o), axis ? c : a, b, axis ? a : c, col)
      }
      // Cover the projecting rails with one continuous cast panel.
      if (right > left)
        piece(
          ((left + right) * 0.5 - 4) * bay,
          (bottom + top) * fh * 0.5,
          0.245,
          (right - left) * bay,
          (top - bottom) * fh,
          0.55,
          cement
        )
      for (let k = 0; k <= 8; k++) {
        let outer = k === 0 || k === 8
        piece((k - 4) * bay * (outer ? 0.956 : 1), h / 2, 0.126, bay * 0.49, h, 0.26, cement)
        if (k === 2 || k === 6) {
          piece((k - 4) * bay, h / 2, 0.34, 0.145, h, 0.16, 0x54433b)
          piece((k - 4) * bay + 0.22, h / 2, 0.31, 0.069, h, 0.09, iron)
        }
      }
      let close = range < 68
      for (let n = 0; n < floors; n++) {
        let y = n * fh
        const solidRow = n >= bottom && n < top
        piece(0, y + 0.115 * fh, 0.125, width, fh * 0.23, 0.255, cement)
        piece(0, y + 0.885 * fh, 0.125, width, fh * 0.23, 0.255, cement)
        piece(0, y + 0.045, 0.22, width + 0.21, 0.126, 0.32, iron)
        if (n % 5 === 0) piece(0, y + 0.19, 0.23, width + 0.32, 0.24, 0.48, cement)
        if (range > 100 && n % 2 === 0) continue
        let detail = close && Math.abs(p.y - y) < 37
        if (detail)
          for (let m = 0; m < 8; m++) {
            if (solidRow && m >= left && m < right) continue
            let u = (m - 3.5) * bay
            piece(u, y + 0.235 * fh, 0.22, 0.56 * bay, 0.105, 0.48, 0x979591)
            piece(u, y + 0.765 * fh, 0.18, 0.56 * bay, 0.105, 0.37, iron)
            piece(u, y + 0.5 * fh, 0.056, 0.07, 0.61 * fh, 0.13, iron)
            if (hash(i + m, j, n) > 0.76 && !(solidRow && m + 1 === left)) {
              let ac = u + bay * 0.49
              piece(ac, y + 1.14, 0.47, 1, 0.67, 0.51, 0x9c9990)
              piece(ac, y + 1.14, 0.74, 0.87, 0.52, 0.04, iron)
              for (let k = -1; k <= 1; k += 2) piece(ac, y + 1.14 + k * 0.14, 0.77, 0.88, 0.032, 0.04, 0x808487)
              piece(ac, y + 0.77, 0.46, 1.12, 0.097, 0.61, iron)
            }
          }
        if (n === 0 || (axis && style < 0.46)) continue
        for (let m of style > 0.66 ? [1, 4, 6] : [1, 6]) {
          if (solidRow && m >= left && m < right) continue
          let u = (m - 3.5) * bay,
            span = bay * 1.14
          let level = y + 0.33
          piece(u, level - 0.13, 1.13, span, 0.26, 2.29, cement)
          piece(u, level + 0.19, 2.16, span, 0.38, 0.165, cement)
          piece(u, level + 1.09, 2.16, span, 0.088, 0.098, iron)
          if (close) piece(u, level + 0.57, 2.16, span, 0.06, 0.071, iron)
          for (let s of [-1, 1]) {
            let end = u + s * (span / 2 - 0.065)
            piece(end, level + 0.55, 2.16, 0.1, 1.1, 0.1, iron)
            if (close) piece(end, level + 1.09, 1.15, 0.08, 0.09, 2.07, iron)
            piece(end, level + 0.22, 1.15, 0.12, 0.44, 2.07, cement)
            if (detail) for (let k = 1; k < 6; k++) piece(end, level + 0.76, 0.24 + k * 0.31, 0.04, 0.62, 0.04, iron)
          }
          if (detail)
            for (let k = 1; k < 15; k++) piece(u + span * (k / 15 - 0.5), level + 0.73, 2.16, 0.045, 0.7, 0.045, iron)
          let off = side * (depth / 2 + 1.13)
          slabs.push(
            new T.Box3().setFromCenterAndSize(
              V(x + (axis ? off : u), level - 0.13, z + (axis ? u : off)),
              V(axis ? 2.29 : span, 0.26, axis ? span : 2.29)
            )
          )
        }
      }
    }
} // Reuse a single texture per campaign and batch the frames and light bars.
const signFaces = Array.from(document.querySelectorAll('.work-thumb img'), (img) => {
  const map = new T.TextureLoader().load(img.src)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy())
  const m = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ map, color: 0xe2ecf2 }), 900)
  m.frustumCulled = false
  S.add(m)
  return m
})
const signSteel = batch(new T.MeshLambertMaterial({ color: 0x2b3643 }), 9000)
const signDark = batch(new T.MeshLambertMaterial({ color: 0x171f28 }), 4500)
const bulbs = batch(new T.MeshBasicMaterial({ color: 0xe6f8ff }), 2400)
const signMeshes = [...signFaces, signSteel, signDark, bulbs],
  signPose = new T.Matrix4(),
  signPart = new T.Matrix4()
let signs = [],
  signOffset = Math.floor(Math.random() * signFaces.length)
const grappleSigns = new Map()
let paidH = [],
  paidV = [],
  premH = [],
  premV = [],
  sharedFace = null,
  sharedVert = false
function campaignFace(value, feature = false, vertical = false) {
  if (feature && sharedFace && sharedVert === vertical) return sharedFace
  const list = vertical ? (feature ? premV : paidV) : feature ? premH : paidH
  return list.length ? list[Math.floor(value * list.length) % list.length] : null
}
function registerSign(s) {
  const { b, style, sideDir, w, h } = s
  let ox = 0,
    wy = 0,
    oz = 0,
    bw = w + 1.8,
    bh = h + 1.8,
    bd = 2.4
  if (style === 'monoSign') {
    ox = 0
    wy = s.y
    oz = b.d * 0.5 + 3.6
    bw = w + 4.8
    bh = h + 4.8
    bd = 5.6
  } else if (style === 'colossal') {
    ox = 0
    wy = s.y
    oz = -2.3
    bw = w + 4.8
    bh = h + 4.8
    bd = 5.6
  } else if (style === 'mini') {
    ox = sideDir * (b.w * 0.5 + 1.8 + w * 0.5)
    wy = s.y
    oz = s.z - 0.39
    bw = w + 0.7
    bh = h + 0.7
    bd = 1.2
  } else if (style === 'hookAd') {
    ox = s.x
    wy = s.y
    oz = s.z
    if (s.axis === 'x') {
      bw = 1.1
      bh = h + 0.6
      bd = w + 0.6
    } else {
      bw = w + 0.6
      bh = h + 0.6
      bd = 1.1
    }
  } else if (style === 'roof') {
    wy = b.h + 5.2 + h * 0.5
    oz = b.d * 0.5 - 3.65
    bd = 2.6
  } else if (style === 'side') {
    ox = sideDir * (b.w * 0.5 + 2.4 + w * 0.5)
    wy = Math.max(deckY + h * 0.5 + 6, Math.min(b.h - h * 0.5 - 3, b.h * 0.72))
    oz = b.d * 0.22 - 0.8
    bd = 2.2
  } else {
    wy = Math.max(deckY + h * 0.5 + 8, b.h - h * 0.5 - 4)
    oz = b.d * 0.5 + 1.45
    bd = 2.2
  }
  s.box = new T.Box3().setFromCenterAndSize(V(b.x + ox, wy, b.z + oz), V(bw, bh, bd))
  s.localBox = new T.Box3().setFromCenterAndSize(V(ox, wy - b.h * 0.5, oz), V(bw, bh, bd))
  signs.push(s)
}
function maybeSpawnHookAd(b, hitPos) {
  if (!b || b.type === 'empty' || b.type === 'cathedral' || b.h < deckY + 10 || grappleSigns.has(b.id)) return
  if (Math.random() >= 0.35) return
  // Avoid stacking if another billboard is already right next to the anchor point
  for (const s of signs) {
    if (s.b.id === b.id && s.box && s.box.distanceToPoint(hitPos) < 18) return
  }
  const vert = paidV.length > 0 && (paidH.length === 0 || Math.random() < 0.35)
  const dx = hitPos.x - b.x,
    dz = hitPos.z - b.z
  const onX = Math.abs(dx) / (b.w * 0.5 + 0.01) > Math.abs(dz) / (b.d * 0.5 + 0.01)
  const span = onX ? b.d : b.w
  let mw, mh
  if (vert) {
    mh = 10.4 + Math.random() * 4.4
    mw = mh * 0.48
  } else {
    mw = Math.min(span - 1.6, 10.4 + Math.random() * 4.4)
    if (mw < 5.5) return
    mh = mw * (0.46 + 0.08 * Math.random())
  }
  const minY = deckY + mh * 0.5 + 3.5,
    maxY = b.h - mh * 0.5 - 2
  if (maxY <= minY) return
  // Snap vertically to the nearest window floor band (~4.2m per story)
  const wy = Math.max(minY, Math.min(maxY, Math.round(hitPos.y / 4.2) * 4.2))
  const standOff = 0.62
  let ox, oz, rotY, axis
  if (onX) {
    axis = 'x'
    const dir = dx >= 0 ? 1 : -1
    rotY = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
    ox = dir * (b.w * 0.5 + standOff)
    const lim = b.d * 0.5 - mw * 0.5 - 0.8
    if (lim <= 0) return
    const shift = (dz > 0 ? -1 : 1) * (mw * 0.5 + 2.2)
    oz = Math.max(-lim, Math.min(lim, dz + shift))
  } else {
    axis = 'z'
    const dir = dz >= 0 ? 1 : -1
    rotY = dir > 0 ? 0 : Math.PI
    oz = dir * (b.d * 0.5 + standOff)
    const lim = b.w * 0.5 - mw * 0.5 - 0.8
    if (lim <= 0) return
    const shift = (dx > 0 ? -1 : 1) * (mw * 0.5 + 2.2)
    ox = Math.max(-lim, Math.min(lim, dx + shift))
  }
  const face = vert
    ? campaignFace(Math.random(), false, true)
    : campaignFace(Math.random(), false, false) ||
      signFaces[(signOffset + Math.floor(Math.random() * signFaces.length)) % signFaces.length]
  if (!face) return
  const spec = { b, style: 'hookAd', sideDir: 1, w: mw, h: mh, x: ox, y: wy, z: oz, rotY, axis, face }
  grappleSigns.set(b.id, spec)
  registerSign(spec)
}
function planSigns(byId) {
  signs = []
  const pool = new Map(byId)
  for (const [id, a] of remnants) if (!pool.has(id)) pool.set(id, a.b)
  const addSign = registerSign
  for (const b of pool.values()) {
    if (!b.j || b.type === 'empty' || b.type === 'cathedral' || Math.abs(b.x - p.x) > 390) continue
    // 0. Sky-piercing monolith megatower gets a colossal vertical OR horizontal high-altitude billboard!
    if (b.type === 'monolith') {
      const hasV = premV.length > 0 || (sharedFace && sharedVert)
      const vertical = hasV && (premH.length === 0 || hash(b.i, b.j, 435) < 0.5)
      const mw = vertical ? 56 + hash(b.i, b.j, 436) * 14 : 112 + hash(b.i, b.j, 436) * 36
      const mh = vertical ? 118 + hash(b.i, b.j, 437) * 36 : mw * 0.48
      const my = Math.max(
        deckY + mh * 0.5 + 90,
        Math.min(b.h - mh * 0.5 - 40, b.h * (0.42 + 0.18 * hash(b.i, b.j, 438)))
      )
      const face = vertical
        ? campaignFace(hash(b.i, b.j, 439), true, true)
        : campaignFace(hash(b.i, b.j, 439), true, false) ||
          signFaces[(signOffset + Math.floor(hash(b.i, b.j, 439) * signFaces.length)) % signFaces.length]
      if (face) addSign({ b, style: 'monoSign', sideDir: 1, w: mw, h: mh, y: my, z: 0, vertical, face })
      continue
    }
    // 4. Colossal landmark gantry billboard tower (~8x scale: 112-156m wide x 54-75m tall!)
    if (b.j <= -3 && b.type !== 'mega' && b.type !== 'monolith' && b.h > deckY + 8 && hash(b.i, b.j, 430) < 0.008) {
      const cw = 112 + hash(b.i, b.j, 431) * 44,
        ch = cw * 0.48
      const cy = Math.max(b.h + ch * 0.5 + 14, deckY + ch * 0.5 + 42)
      const face =
        campaignFace(hash(b.i, b.j, 432), true, false) ||
        signFaces[(signOffset + Math.floor(hash(b.i, b.j, 432) * signFaces.length)) % signFaces.length]
      addSign({ b, style: 'colossal', sideDir: 1, w: cw, h: ch, y: cy, z: 0, face })
      continue
    }
    const feature = (b.j === -2 && !b.i) || (b.j === -1 && b.i === 1 && b.h > 93)
    if (feature || (b.h >= 93 && b.w >= 15 && hash(b.i, b.j, 411) <= 0.09)) {
      const roll = hash(b.i, b.j, 412)
      // 3 medium structural 3D billboard types (1.5x scale): rooftop truss tower, cantilevered street-side lightbox, heavy wall-mounted frame
      let style = feature
        ? !b.i
          ? 'roof'
          : 'side'
        : b.h < 112
          ? 'roof'
          : roll < 0.34
            ? 'roof'
            : roll < 0.7
              ? 'side'
              : 'wall'
      let sideDir = hash(b.i, b.j, 414) < 0.5 ? -1 : 1
      if (feature && b.i === 1) sideDir = -1
      let w,
        h,
        vert = false
      if (style === 'roof') {
        w = Math.min(51, Math.max(21, b.w * 1.38))
        h = w * 0.48
      } else if (style === 'side') {
        const allowV = feature
          ? sharedFace && sharedVert
          : paidV.length > 0 && (paidH.length === 0 || hash(b.i, b.j, 425) < 0.38)
        if (allowV) {
          vert = true
          h = Math.min(33, Math.max(16.5, (13 + hash(b.i, b.j, 415) * 9) * 1.5))
          w = h * 0.48
        } else {
          w = Math.min(33, Math.max(16.5, (13 + hash(b.i, b.j, 415) * 9) * 1.5))
          h = w * 0.48
        }
      } else {
        w = Math.min(66, Math.max(21, b.w * 1.26))
        h = w * 0.48
        if (h > b.h - deckY - 10) {
          style = 'roof'
          w = Math.min(48, Math.max(21, b.w * 1.35))
          h = w * 0.48
        }
      }
      const face = vert
        ? campaignFace(hash(b.i, b.j, 413), feature, true)
        : campaignFace(hash(b.i, b.j, 413), feature, false) ||
          signFaces[
            (signOffset + (feature ? Math.abs(b.i) : Math.floor(hash(b.i, b.j, 413) * signFaces.length))) %
              signFaces.length
          ]
      if (face) addSign({ b, style, sideDir, w, h, face })
    }
    // Street-canyon mini lightboxes (2x scale) projecting between buildings across all heights!
    if (b.h > deckY + 7 && b.w >= 11 && hash(b.i, b.j, 416) < 0.32) {
      const tall = b.h - deckY
      const count = Math.min(2, 1 + Math.floor(tall / 75))
      for (let k = 0; k < count; k++) {
        const vert = paidV.length > 0 && (paidH.length === 0 || hash(b.i + k, b.j + k, 424) < 0.35)
        let mw, mh
        if (vert) {
          mh = 9.2 + hash(b.i + k, b.j, 418) * 7.6
          mw = mh * 0.48
        } else {
          mw = 9.2 + hash(b.i + k, b.j, 418) * 7.6
          mh = mw * (0.46 + 0.08 * hash(b.i, b.j + k, 419))
        }
        const sideDir = hash(b.i + k, b.j, 420) < 0.5 ? -1 : 1
        const maxY = b.h - mh * 0.5 - 1.5,
          minY = deckY + mh * 0.5 + 4.5
        if (maxY <= minY) continue
        const my = minY + ((k + hash(b.i, b.j + k, 421)) / count) * (maxY - minY)
        const mz = (hash(b.i + k, b.j + k, 422) - 0.5) * Math.max(2, b.d - 4)
        const face = vert
          ? campaignFace(hash(b.i + k, b.j, 423), false, true)
          : campaignFace(hash(b.i + k, b.j, 423), false, false) ||
            signFaces[(signOffset + Math.floor(hash(b.i + k, b.j, 423) * signFaces.length)) % signFaces.length]
        if (face) addSign({ b, style: 'mini', sideDir, w: mw, h: mh, y: my, z: mz, face })
      }
    }
  }
  // Re-attach any active >300m grapple-landing window ads and prune buildings that left the scene
  for (const [id, spec] of grappleSigns) {
    if (!pool.has(id)) {
      grappleSigns.delete(id)
      continue
    }
    spec.b = pool.get(id)
    registerSign(spec)
  }
}
function drawSigns() {
  for (const m of signMeshes) m.count = 0
  function emit(m, x, y, z, w, h, d, rz, ry) {
    if (m.count >= m.instanceMatrix.count) return
    if (ry) signPart.makeRotationY(ry)
    else signPart.makeRotationZ(rz)
    signPart.scale(tmpV.set(w, h, d)).setPosition(x, y, z)
    m.setMatrixAt(m.count++, signPart.premultiply(signPose))
  }
  for (const { b, style, sideDir, w, h, x: mx, y: my, z: mz, rotY, face } of signs) {
    const a = remnants.get(b.id)
    if (dead.has(b.id) && !a) continue
    const part = (m, x, y, z, pw, ph, pd, rz = 0, ry = 0) => emit(m, x, y, z, pw, ph, pd, rz, ry)
    const framedBox = (bw, bh, depth, f, doubleSided, bd = 0.85) => {
      const bt = depth + bd * 0.45
      part(signDark, 0, 0, -depth * 0.5, bw + 0.15, bh + 0.15, depth)
      part(signSteel, 0, bh * 0.5 + bd * 0.5, -depth * 0.5 + bd * 0.14, bw + bd * 2, bd, bt)
      part(signSteel, 0, -bh * 0.5 - bd * 0.5, -depth * 0.5 + bd * 0.14, bw + bd * 2, bd, bt)
      part(signSteel, -bw * 0.5 - bd * 0.5, 0, -depth * 0.5 + bd * 0.14, bd, bh, bt)
      part(signSteel, bw * 0.5 + bd * 0.5, 0, -depth * 0.5 + bd * 0.14, bd, bh, bt)
      part(f, 0, 0, 0.08, bw, bh, 1)
      if (doubleSided) part(f, 0, 0, -depth - 0.08, bw, bh, 1, 0, Math.PI)
    }
    if (style === 'monoSign') {
      // Colossal vertical or horizontal skyscraper billboard mounted onto the 1/1000 sky-piercing monolith!
      const standOff = 5.8,
        z = b.d * 0.5 + standOff
      signPose.makeTranslation(0, my - b.h * 0.5, z)
      if (a) signPose.premultiply(a.parts[0].matrix)
      else signPose.setPosition(b.x, my, b.z + z)
      framedBox(w, h, 4.4, face, false, 2.4)
      // Heavy bottom catwalk + structural truss beams anchoring deep into the monolith facade
      part(signSteel, 0, -h * 0.5 - 2.8, 1.2, w + 5, 1.1, 4.6)
      const rows = h > w ? [-0.42, -0.14, 0.14, 0.42] : [-0.36, 0, 0.36]
      const cols = w > h ? [-0.32, 0, 0.32] : [-0.34, 0.34]
      for (const ry of rows)
        for (const rx of cols) {
          const lx = rx * Math.min(w, b.w * 0.85),
            ly = ry * h
          part(signSteel, lx, ly, -4.4 - standOff * 0.5, 2.2, 2.2, standOff + 4.8)
        }
      // Giant top floodlights + wide glowing lamp bars
      const lights = w > h ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.28, 0, 0.28]
      for (const rx of lights) {
        const lx = rx * w
        part(signSteel, lx, h * 0.5 + 2.6, 3.2, 0.95, 0.95, 7.2)
        part(bulbs, lx, h * 0.5 + 1.8, 6.2, 10, 0.65, 1.1)
      }
    } else if (style === 'colossal') {
      // 4. Colossal standalone skyscraper-scale gantry billboard (112-156m wide, twin grounded steel truss towers!)
      signPose.makeTranslation(0, my - b.h * 0.5, 0)
      if (a) signPose.premultiply(a.parts[0].matrix)
      else signPose.setPosition(b.x, my, b.z)
      framedBox(w, h, 4.6, face, true, 2.4)
      // Massive horizontal catwalk deck below the bottom frame (never piercing the poster faces!)
      part(signSteel, 0, -h * 0.5 - 3.0, 1.2, w + 6, 1.1, 4.6)
      // 5 giant overhead floodlight truss arms & bright wide light bars on both front & back
      for (const rx of [-0.38, -0.19, 0, 0.19, 0.38]) {
        const lx = rx * w
        part(signSteel, lx, h * 0.5 + 2.6, 3.2, 0.95, 0.95, 7.2)
        part(bulbs, lx, h * 0.5 + 1.8, 6.2, 11, 0.65, 1.1)
        part(signSteel, lx, h * 0.5 + 2.6, -7.8, 0.95, 0.95, 7.2)
        part(bulbs, lx, h * 0.5 + 1.8, -10.8, 11, 0.65, 1.1)
      }
      // Twin grounded heavy steel lattice leg towers anchored strictly below the bottom bezel (botY = -h/2 - 2.4)!
      const botY = -h * 0.5 - 2.4,
        groundOff = deckY - 12 - my,
        legH = Math.max(24, botY - groundOff),
        legCy = botY - legH * 0.5
      const legX = w * 0.38
      // Heavy full-width horizontal gantry girder supporting the billboard from below
      part(signSteel, 0, botY - 1.4, -2.3, legX * 2 + 4, 2.8, 4.2)
      for (const s of [-1, 1]) {
        const lx = s * legX
        part(signDark, lx, legCy, -1.0, 3.6, legH, 3.6)
        part(signDark, lx, legCy, -6.4, 3.6, legH, 3.6)
        part(signDark, lx, groundOff + 4, -3.7, 8.5, 8, 11)
        const bays = Math.max(2, Math.min(5, Math.round(legH / 28))),
          bayH = legH / bays
        for (let k = 0; k < bays; k++) {
          const by = botY - (k + 0.5) * bayH
          part(signSteel, lx, by, -3.7, 2.4, 1.2, 6.2)
          part(signSteel, lx - s * 2.2, by, -3.7, 1.4, bayH, 1.4)
        }
      }
    } else if (style === 'hookAd') {
      // Window-side wall-mounted lightbox spawned near >300m grapple anchor points
      signPose.makeRotationY(rotY || 0)
      if (a) {
        signPose.setPosition(mx, my - b.h * 0.5, mz)
        signPose.premultiply(a.parts[0].matrix)
      } else {
        signPose.setPosition(b.x + mx, my, b.z + mz)
      }
      framedBox(w, h, 0.56, face, false, 0.28)
      part(signDark, 0, 0, -0.58, w * 0.92, h * 0.82, 0.24)
      part(signSteel, -w * 0.36, 0, -0.62, 0.28, h + 0.4, 0.3)
      part(signSteel, w * 0.36, 0, -0.62, 0.28, h + 0.4, 0.3)
      part(bulbs, 0, h * 0.5 + 0.32, 0.14, w * 0.84, 0.16, 0.18)
    } else if (style === 'mini') {
      // Window-sized double-sided street lightbox jutting clearly out between buildings
      const gap = 1.8,
        ox = sideDir * (b.w * 0.5 + gap + w * 0.5)
      signPose.makeTranslation(ox, my - b.h * 0.5, mz)
      if (a) signPose.premultiply(a.parts[0].matrix)
      else signPose.setPosition(b.x + ox, my, b.z + mz)
      framedBox(w, h, 0.78, face, true, 0.34)
      const wallX = -sideDir * (w * 0.5 + gap),
        armCx = -sideDir * (w * 0.5 + 0.34 + (gap - 0.34) * 0.5)
      part(signDark, wallX, 0, -0.39, 0.55, h + 1.1, 1.15)
      part(signSteel, armCx, h * 0.38, -0.39, gap - 0.25, 0.34, 0.34)
      part(signSteel, armCx, -h * 0.38, -0.39, gap - 0.25, 0.34, 0.34)
      part(bulbs, 0, h * 0.5 + 0.36, 0.22, w * 0.85, 0.18, 0.22)
      part(bulbs, 0, h * 0.5 + 0.36, -1.0, w * 0.85, 0.18, 0.22)
    } else if (style === 'roof') {
      // 1. Rooftop heavy steel truss billboard tower with concrete/steel plinths & catwalk
      const legH = 5.2,
        y = b.h + legH + h * 0.5,
        z = b.d * 0.5 - 2.6
      signPose.makeTranslation(0, y - b.h * 0.5, z)
      if (a) signPose.premultiply(a.parts[0].matrix)
      else signPose.setPosition(b.x, y, b.z + z)
      framedBox(w, h, 2.1, face, false)
      // Catwalk deck under billboard
      part(signSteel, 0, -h * 0.5 - 1.15, 0.65, w + 2.2, 0.45, 2.2)
      const spanX = Math.min(w * 0.34, b.w * 0.36),
        colTop = -h * 0.5 - 0.85,
        colH = legH - 0.85
      for (const s of [-1, 1]) {
        const lx = s * spanX
        // Heavy base plinth anchored on roof + main steel column + rear buttress (strictly below bottom frame!)
        part(signDark, lx, -h * 0.5 - legH + 0.75, -1.05, 2.2, 1.5, 2.6)
        part(signSteel, lx, colTop - colH * 0.5, -1.05, 0.95, colH, 0.95)
        part(signSteel, lx, colTop - colH * 0.5, -2.6, 0.55, colH, 0.55)
        // Top floodlight arm + glowing lamp bar
        part(signSteel, lx, h * 0.5 + 0.95, 1.2, 0.36, 0.36, 2.8)
        part(bulbs, lx, h * 0.5 + 0.7, 2.35, 3.2, 0.26, 0.48)
      }
      // X-bracing cross truss strictly inside the leg bay below the bottom frame
      const diagLen = Math.hypot(spanX * 2, colH),
        ang = Math.atan2(spanX * 2, colH)
      part(signSteel, 0, colTop - colH * 0.5, -1.05, 0.35, diagLen, 0.35, ang)
      part(signSteel, 0, colTop - colH * 0.5, -1.05, 0.35, diagLen, 0.35, -ang)
    } else if (style === 'side') {
      // 2. Cantilevered double-sided lightbox projecting out from the building flank into the street!
      const gap = 2.4,
        ox = sideDir * (b.w * 0.5 + gap + w * 0.5)
      const y = Math.max(deckY + h * 0.5 + 6, Math.min(b.h - h * 0.5 - 3, b.h * 0.72))
      const z = b.d * 0.22
      signPose.makeTranslation(ox, y - b.h * 0.5, z)
      if (a) signPose.premultiply(a.parts[0].matrix)
      else signPose.setPosition(b.x + ox, y, b.z + z)
      framedBox(w, h, 1.6, face, true)
      // Heavy wall anchor plate + top/bottom cantilevered I-beams + diagonal gusset strut into the building wall
      const wallX = -sideDir * (w * 0.5 + gap),
        armCx = -sideDir * (w * 0.5 + 0.85 + (gap - 0.85) * 0.5)
      part(signDark, wallX, 0, -0.8, 1.2, h + 3.2, 2.4)
      part(signSteel, armCx, h * 0.42, -0.8, gap - 0.6, 0.85, 0.85)
      part(signSteel, armCx, -h * 0.42, -0.8, gap - 0.6, 0.85, 0.85)
      // Bottom support beam cleanly under the bottom frame (never poking into the poster!)
      part(signSteel, armCx, -h * 0.5 - 1.4, -0.8, gap + 1.4, 0.6, 0.85)
      // Top light bars on both front & back faces
      part(bulbs, 0, h * 0.5 + 0.95, 0.55, w * 0.72, 0.22, 0.32)
      part(bulbs, 0, h * 0.5 + 0.95, -2.15, w * 0.72, 0.22, 0.32)
    } else {
      // 3. Heavy stand-off architectural steel wall frame (clearly offset from facade, never flat paper!)
      const standOff = 2.2,
        y = Math.max(deckY + h * 0.5 + 8, b.h - h * 0.5 - 4),
        z = b.d * 0.5 + standOff
      signPose.makeTranslation(0, y - b.h * 0.5, z)
      if (a) signPose.premultiply(a.parts[0].matrix)
      else signPose.setPosition(b.x, y, b.z + z)
      framedBox(w, h, 1.5, face, false)
      // Maintenance catwalk along bottom + 4 stand-off steel arms bolted into the building facade
      part(signSteel, 0, -h * 0.5 - 1.1, 0.4, w + 1.8, 0.45, 2.0)
      for (const sx of [-0.38, 0, 0.38]) {
        const lx = sx * w
        part(signSteel, lx, h * 0.36, -1.5 - standOff * 0.5, 0.7, 0.7, standOff + 1.2)
        part(signSteel, lx, -h * 0.36, -1.5 - standOff * 0.5, 0.7, 0.7, standOff + 1.2)
        if (sx !== 0) {
          part(signSteel, lx, h * 0.5 + 0.95, 1.1, 0.34, 0.34, 2.5)
          part(bulbs, lx, h * 0.5 + 0.7, 2.15, 3.0, 0.24, 0.45)
        }
      }
    }
  }
  for (const m of signMeshes) {
    m.instanceMatrix.clearUpdateRanges?.()
    m.instanceMatrix.addUpdateRange?.(0, m.count * 16)
    finish(m)
  }
}

function rebuild() {
  ribs.count = 0
  balconies.clear()
  facadeRanges.clear()
  towerRanges.clear()
  trimRanges.clear()
  towers.count = trim.count = 0
  const byId = new Map()
  for (let blk of blocks) {
    if (blk.h <= 0 || blk.z - blk.d / 2 > front + 195 || dead.has(blk.id)) continue
    byId.set(blk.id, blk)
  }
  planSigns(byId)
  for (let { x, z, w, h, d, type, cbd, i, j, id } of byId.values()) {
    let first = ribs.count
    facade({ x, z, w, d, h, i, j, id })
    if (ribs.count > first) facadeRanges.set(id, [first, ribs.count])
    put(towers, x, h / 2, z, w, h, d)
    let tFirst = towers.count,
      trFirst = trim.count
    if ((!i && !j) || h <= deckY + 2) continue
    buildMasses({ x, z, w, h, d, type, cbd, i, j, id }, byId)
    if (towers.count > tFirst) towerRanges.set(id, [tFirst, towers.count])
    if (trim.count > trFirst) trimRanges.set(id, [trFirst, trim.count])
  }
  for (const a of zones) a.needsUpdate = true
  finish(ribs)
  finish(towers)
  finish(trim)
}
// Share the complete architectural silhouette across both distance bands.
function buildMasses({ x, z, w, h, d, type, cbd, i, j, id }, byId, far = null) {
  let extras = far ? null : balconies.get(id)
  const addBox = (cx, cy, cz, bw, bh, bd) => {
    if (!extras) {
      extras = []
      balconies.set(id, extras)
    }
    extras.push(new T.Box3().setFromCenterAndSize(V(cx, cy, cz), V(bw, bh, bd)))
  }
  const addTower = (cx, cy, cz, bw, bh, bd) => {
    if (far) {
      far.push(cx, cy, cz, bw, bh, bd)
      return
    }
    if (towers.count >= 7985) return
    put(towers, cx, cy, cz, bw, bh, bd)
    addBox(cx, cy, cz, bw, bh, bd)
  }
  let topX = x,
    topZ = z,
    topY = h,
    topW = w,
    topD = d,
    allowPenthouse = true
  if (type === 'monolith') {
    // Colossal sky-piercing monolith reaching ~860-1060m into the lightning clouds!
    allowPenthouse = false
    const mSlabs = balconies.get(id) || []
    balconies.set(id, mSlabs)
    // Heavy flared buttress plinth at lower-mid section
    let bw = Math.min(52, w + 6),
      bd = Math.min(52, d + 6)
    addTower(x, deckY + 75, z, bw, 150, bd)
    mSlabs.push(new T.Box3(V(x - bw / 2, deckY, z - bd / 2), V(x + bw / 2, deckY + 150, z + bd / 2)))
    // Massive structural dark rings + eerie faint high-altitude beacon bands every ~140m
    if (!far && trim.count < 7950) {
      for (let ry = deckY + 150; ry < h - 20; ry += 135) {
        put(trim, x, ry, z, w + 2.8, 3.6, d + 2.8, 0x1a222d)
        put(trim, x, ry + 2.4, z, w + 3.1, 1.1, d + 3.1, ry > h * 0.6 ? 0xb8291e : 0x3f88a8)
      }
    }
    // 4 monumental stepped upper tiers piercing into the storm canopy (all grappleable!)
    let curY = h,
      curW = w,
      curD = d
    for (let tier = 0; tier < 4; tier++) {
      curW *= 0.74
      curD *= 0.74
      let th = 52 + tier * 10 + hash(i + tier, j, 185) * 18
      addTower(x, curY + th * 0.5, z, curW, th, curD)
      mSlabs.push(new T.Box3(V(x - curW / 2, curY, z - curD / 2), V(x + curW / 2, curY + th, z + curD / 2)))
      if (!far && trim.count < 7970) {
        put(trim, x, curY + 1.4, z, curW + 2.2, 2.8, curD + 2.2, 0x1d2633)
        put(trim, x, curY + th - 0.8, z, curW + 1.4, 1.2, curD + 1.4, tier >= 2 ? 0xd93224 : 0x4ea6c8)
      }
      curY += th
    }
    topY = curY
    topW = curW
    topD = curD
  } else if (type === 'mega') {
    // Colossal 8-9x mega-complex: wide stepped podium + multiple rising towers/halls (no poles!)
    let p1w = w * 0.78,
      p1d = d * 0.78,
      p1h = 18 + hash(i, j, 61) * 18
    addTower(x, h + p1h * 0.5, z, p1w, p1h, p1d)
    if (!far && trim.count < 7975) {
      put(trim, x, h + 0.5, z, w + 1, 1, d + 1, 0x222c38)
      put(trim, x, h + p1h + 0.5, z, p1w + 1, 1, p1d + 1, 0x2f3c4c)
    }
    let layout = hash(i, j, 62)
    if (layout < 0.55) {
      // Twin or triple monumental towers rising from the huge mega-podium
      let alongX = w >= d
      let span = alongX ? p1w : p1d,
        cross = alongX ? p1d : p1w
      let sep = span * 0.27,
        tw = span * 0.32,
        td = cross * 0.68
      let h1 = 28 + hash(i, j, 63) * 52,
        h2 = 22 + hash(i, j, 64) * 48
      if (alongX) {
        addTower(x - sep, h + p1h + h1 * 0.5, z, tw, h1, td)
        addTower(x + sep, h + p1h + h2 * 0.5, z, tw, h2, td)
        if (hash(i, j, 65) < 0.65) addTower(x, h + p1h + Math.min(h1, h2) - 5, z, sep * 2 + tw * 0.3, 8, td * 0.45)
      } else {
        addTower(x, h + p1h + h1 * 0.5, z - sep, td, h1, tw)
        addTower(x, h + p1h + h2 * 0.5, z + sep, td, h2, tw)
        if (hash(i, j, 65) < 0.65) addTower(x, h + p1h + Math.min(h1, h2) - 5, z, td * 0.45, 8, sep * 2 + tw * 0.3)
      }
      topY = h + p1h + Math.max(h1, h2)
      topW = tw
      topD = td
      allowPenthouse = false
    } else {
      // Giant stepped convention / trade hall crown
      let p2w = p1w * 0.68,
        p2d = p1d * 0.68,
        p2h = 16 + hash(i, j, 66) * 22
      addTower(x, h + p1h + p2h * 0.5, z, p2w, p2h, p2d)
      topY = h + p1h + p2h
      topW = p2w
      topD = p2d
    }
  } else if (type === 'long') {
    // Super-long horizontal or vertical modern slab building (~118-142m long!)
    let wideX = w > d
    if (!far && trim.count < 7975) put(trim, x, h + 0.45, z, w + 0.8, 0.9, d + 0.8, 0x273342)
    let sw = wideX ? w * 0.66 : w * 0.82,
      sd = wideX ? d * 0.82 : d * 0.66,
      sh = 10 + hash(i, j, 67) * 16
    let off = (hash(i, j, 68) - 0.5) * (wideX ? (w - sw) * 0.6 : (d - sd) * 0.6)
    let lx = x + (wideX ? off : 0),
      lz = z + (wideX ? 0 : off)
    addTower(lx, h + sh * 0.5, lz, sw, sh, sd)
    topX = lx
    topZ = lz
    topY = h + sh
    topW = sw
    topD = sd
  } else if (type === 'spire') {
    // Stepped tapering spire tower (no pole!)
    let cw1 = w * 0.74,
      cd1 = d * 0.74,
      ch1 = 16 + hash(i, j, 61) * 14
    addTower(x, h + ch1 * 0.5, z, cw1, ch1, cd1)
    let cw2 = w * 0.48,
      cd2 = d * 0.48,
      ch2 = 14 + hash(i, j, 62) * 12
    addTower(x, h + ch1 + ch2 * 0.5, z, cw2, ch2, cd2)
    let cw3 = w * 0.26,
      cd3 = d * 0.26,
      ch3 = 12 + hash(i, j, 63) * 10
    addTower(x, h + ch1 + ch2 + ch3 * 0.5, z, cw3, ch3, cd3)
    topY = h + ch1 + ch2 + ch3
    topW = cw3
    topD = cd3
  } else if (type === 'trade') {
    let rh = 8 + hash(i, j, 64) * 6
    if (h > deckY + rh + 16) {
      let ringY = Math.min(h - rh * 0.5 - 2, Math.max(deckY + 14, h * 0.62)),
        rw = Math.min(44, w + 5),
        rd = Math.min(44, d + 5)
      addTower(x, ringY, z, rw, rh, rd)
      if (!far && trim.count < 7980) {
        put(trim, x, ringY - rh * 0.5 - 0.3, z, rw + 0.5, 0.6, rd + 0.5, 0x1a222c)
        put(trim, x, ringY + rh * 0.5 + 0.3, z, rw + 0.5, 0.6, rd + 0.5, 0x2f3b48)
      }
    }
    if (hash(i, j, 65) < 0.62) {
      let th = 24 + hash(i, j, 66) * 34,
        tw = w * 0.34,
        td = d * 0.64,
        sep = w * 0.26
      addTower(x - sep, h + th * 0.5, z, tw, th, td)
      addTower(x + sep, h + th * 0.5, z, tw, th, td)
      if (hash(i, j, 67) < 0.55) addTower(x, h + th - 4, z, sep * 2 + tw * 0.4, 7, td * 0.55)
      topY = h + th
      topW = tw
      topD = td
      allowPenthouse = false
    } else {
      let aw = w * 0.7,
        ad = d * 0.7,
        ah = 11 + hash(i, j, 68) * 10
      addTower(x, h + ah * 0.5, z, aw, ah, ad)
      topY = h + ah
      topW = aw
      topD = ad
    }
  } else if (type === 'hotel') {
    let wideX = w > d
    let bw = wideX ? Math.min(45, w + 6) : Math.min(30, w + 6)
    let bd = wideX ? Math.min(30, d + 6) : Math.min(45, d + 6)
    let bh = 9 + hash(i, j, 69) * 6
    addTower(x, h + bh * 0.5, z, bw, bh, bd)
    if (!far && trim.count < 7980) {
      put(trim, x, h + bh + 0.45, z, bw + 0.6, 0.7, bd + 0.6, 0x2a3644)
      put(trim, x, h + 0.3, z, bw + 0.4, 0.55, bd + 0.4, 0x78563a)
    }
    topY = h + bh
    topW = bw
    topD = bd
  } else if (type === 'shop') {
    if (!far && trim.count < 7975) {
      put(trim, x, h + 0.5, z, w + 0.6, 1, d + 0.6, 0x2a333e)
    }
    if (hash(i, j, 115) < 0.55) {
      let pw = Math.min(w * 0.45, 4.5 + hash(i, j, 74) * 4.5),
        pd = Math.min(d * 0.45, 4 + hash(i, j, 75) * 4.5),
        ph = 2.8 + hash(i, j, 76) * 2.6
      addTower(
        x + (hash(i, j, 77) - 0.5) * Math.max(0, w - pw - 3),
        h + ph * 0.5,
        z + (hash(i, j, 78) - 0.5) * Math.max(0, d - pd - 3),
        pw,
        ph,
        pd
      )
    }
  } else if (type === 'cantilever') {
    let ovH = (16 + hash(i, j, 79) * 20) * (1 + 0.55 * (cbd || 0))
    let ovW = Math.min(40, w + 14 + hash(i, j, 80) * 8),
      ovD = Math.min(40, d + 12 + hash(i, j, 81) * 8)
    let shiftX = (hash(i, j, 82) - 0.5) * 8,
      shiftZ = (hash(i, j, 83) - 0.5) * 8
    addTower(x + shiftX, h + ovH * 0.5, z + shiftZ, ovW, ovH, ovD)
    if (!far && trim.count < 7980) put(trim, x + shiftX, h - 0.4, z + shiftZ, ovW + 0.6, 0.8, ovD + 0.6, 0x1e2530)
    topX = x + shiftX
    topZ = z + shiftZ
    topY = h + ovH
    topW = ovW
    topD = ovD
  } else if (type === 'ziggurat') {
    let curY = h,
      curW = w,
      curD = d
    for (let tier = 0; tier < 3; tier++) {
      curW *= 0.74
      curD *= 0.74
      let th = 12 + hash(i + tier, j, 84) * 12
      addTower(x, curY + th * 0.5, z, curW, th, curD)
      curY += th
    }
    topY = curY
    topW = curW
    topD = curD
  } else if (type === 'industrial') {
    if (h > deckY + 22 && hash(i, j, 85) < 0.5) {
      let gy = Math.min(h - 5, Math.max(deckY + 12, h * 0.55)),
        gw = Math.min(38, w + 6),
        gd = Math.min(38, d + 6)
      addTower(x, gy, z, gw, 6, gd)
    }
    if (!far && trim.count < 7975) {
      let tx = x + (hash(i, j, 86) - 0.5) * (w * 0.42),
        tz = z + (hash(i, j, 87) - 0.5) * (d * 0.42)
      put(trim, tx, h + 3, tz, 5.5, 6, 5.5, 0x444e59)
      put(trim, tx, h + 6.4, tz, 6.1, 0.8, 6.1, 0x272f38)
    }
  } else if (type === 'cathedral') {
    // Gothic multi-spire cathedral with stepped stone spires & courtyard walls (no thin poles!)
    const addSpire = (sx, sz, baseW, towerH) => {
      addTower(sx, h + towerH * 0.5, sz, baseW, towerH, baseW)
      addTower(sx, h + towerH + towerH * 0.28, sz, baseW * 0.56, towerH * 0.56, baseW * 0.56)
      addTower(sx, h + towerH * 1.56 + towerH * 0.22, sz, baseW * 0.28, towerH * 0.44, baseW * 0.28)
    }
    let bx = w * 0.38,
      bz = d * 0.38,
      th = 15 + hash(i, j, 101) * 14
    for (let sx of [-1, 1]) for (let sz of [-1, 1]) addSpire(x + sx * bx, z + sz * bz, 5.2, th)
    addSpire(x, z, 8, th + 15)
    if (!far && trim.count < 7960) {
      let cw = Math.min(40, w + 9),
        cd = Math.min(40, d + 9),
        wh = 7,
        wy = deckY + wh * 0.5
      put(trim, x, wy, z - cd * 0.5, cw, wh, 1.5, 0x2a323d)
      put(trim, x, wy, z + cd * 0.5, cw, wh, 1.5, 0x2a323d)
      put(trim, x - cw * 0.5, wy, z, 1.5, wh, cd, 0x2a323d)
      put(trim, x + cw * 0.5, wy, z, 1.5, wh, cd, 0x2a323d)
      for (let sx of [-1, 1])
        for (let sz of [-1, 1]) put(trim, x + sx * cw * 0.5, wy + 1.6, z + sz * cd * 0.5, 2.8, wh + 3.2, 2.8, 0x3d4856)
    }
    topY = h + (th + 15) * 2
    topW = 8
    topD = 8
  } else if (type === 'terrace') {
    let axisX = hash(i, j, 104) > 0.5,
      dir = hash(i, j, 105) > 0.5 ? 1 : -1
    let steps = 3 + Math.floor(hash(i, j, 106) * 2),
      curY = h,
      stepH = 9 + hash(i, j, 107) * 6
    for (let s = 1; s <= steps; s++) {
      let frac = 1 - s / (steps + 1.15)
      let sw = axisX ? w * frac : w,
        sd = axisX ? d : d * frac
      let ox = axisX ? dir * (w - sw) * 0.5 : 0,
        oz = axisX ? 0 : dir * (d - sd) * 0.5
      addTower(x + ox, curY + stepH * 0.5, z + oz, sw, stepH, sd)
      if (!far && trim.count < 7980) put(trim, x + ox, curY + stepH + 0.35, z + oz, sw + 0.4, 0.7, sd + 0.4, 0x324152)
      curY += stepH
      topX = x + ox
      topZ = z + oz
      topW = sw
      topD = sd
    }
    topY = curY
  } else if (type === 'hollow') {
    let axisX = hash(i, j, 108) > 0.5
    let colH = (52 + hash(i, j, 109) * 48) * (1 + 0.45 * (cbd || 0)),
      beamH = 15 + hash(i, j, 110) * 12
    let span = axisX ? w : d,
      thick = axisX ? d : w
    let colW = span * 0.25,
      sep = span * 0.375
    if (axisX) {
      addTower(x - sep, h + colH * 0.5, z, colW, colH, thick)
      addTower(x + sep, h + colH * 0.5, z, colW, colH, thick)
      addTower(x, h + colH + beamH * 0.5, z, span + 2, beamH, thick + 1)
      if (!far && trim.count < 7975) {
        put(trim, x, h + colH - 0.5, z, span - colW * 2 + 1, 1, thick + 1.4, 0x273545)
        put(trim, x, h + colH + beamH + 0.45, z, span + 2.6, 0.9, thick + 1.6, 0x3e5266)
      }
    } else {
      addTower(x, h + colH * 0.5, z - sep, thick, colH, colW)
      addTower(x, h + colH * 0.5, z + sep, thick, colH, colW)
      addTower(x, h + colH + beamH * 0.5, z, thick + 1, beamH, span + 2)
      if (!far && trim.count < 7975) {
        put(trim, x, h + colH - 0.5, z, thick + 1.4, 1, span - colW * 2 + 1, 0x273545)
        put(trim, x, h + colH + beamH + 0.45, z, thick + 1.6, 0.9, span + 2.6, 0x3e5266)
      }
    }
    topY = h + colH + beamH
    topW = w
    topD = d
  }
  // Inter-building skybridges spanning across wide streets between adjacent tall buildings
  if (
    type !== 'shop' &&
    type !== 'cathedral' &&
    type !== 'mega' &&
    type !== 'long' &&
    type !== 'hollow' &&
    h > deckY + 26
  ) {
    for (let [di, dj, seed] of [
      [1, 0, 111],
      [0, 1, 112],
    ]) {
      if (hash(i, j, seed) >= 0.22) continue
      let nb = far ? building(i + di, j + dj) : byId.get(i + di + ',' + (j + dj))
      if (!nb && !far) {
        const neighbor = building(i + di, j + dj)
        if (!erased(neighbor)) nb = neighbor
      }
      if (
        !nb ||
        nb.type === 'shop' ||
        nb.type === 'cathedral' ||
        nb.type === 'mega' ||
        nb.type === 'long' ||
        nb.type === 'hollow' ||
        nb.h <= deckY + 26
      )
        continue
      let maxH = Math.min(h, nb.h) - 10,
        minH = deckY + 20
      if (maxH <= minH) continue
      let bridges = hash(i + di, j + dj, 113) < 0.28 ? 2 : 1
      for (let bIdx = 0; bIdx < bridges; bIdx++) {
        let frac = bridges === 1 ? 0.48 + 0.32 * hash(i, j, seed + 10) : bIdx === 0 ? 0.44 : 0.78
        let by = minH + (maxH - minH) * frac,
          bh = 5.2 + hash(i, j, seed + 20) * 2.4,
          bw = 7 + hash(i, j, seed + 30) * 3.5
        let bx = x + di * 27.5,
          bz = z + dj * 27.5
        let spanLen = di ? 55 - w * 0.5 - nb.w * 0.5 + 6 : 55 - d * 0.5 - nb.d * 0.5 + 6
        if (spanLen < 5) continue
        let sx = di ? spanLen : bw,
          sz = di ? bw : spanLen
        addTower(bx, by, bz, sx, bh, sz)
        if (!far && trim.count < 7975) {
          put(trim, bx, by - bh * 0.5 - 0.35, bz, sx + 0.3, 0.7, sz + 0.5, 0x212c38)
          put(trim, bx, by + bh * 0.5 + 0.35, bz, sx + 0.3, 0.7, sz + 0.5, 0x496178)
        }
      }
    }
  }
  // Rooftop penthouse shacks anchored strictly on the actual top deck (no floating pieces!)
  if (allowPenthouse && type !== 'shop' && type !== 'spire' && type !== 'cathedral') {
    if (hash(i, j, 88) < 0.45) {
      let pw = Math.min(topW * 0.42, 5.5 + hash(i, j, 89) * 6),
        pd = Math.min(topD * 0.42, 5.5 + hash(i, j, 90) * 6),
        ph = 3.8 + hash(i, j, 91) * 3.6
      let ox = (hash(i, j, 92) - 0.5) * Math.max(0, topW - pw - 3),
        oz = (hash(i, j, 93) - 0.5) * Math.max(0, topD - pd - 3)
      addTower(topX + ox, topY + ph * 0.5, topZ + oz, pw, ph, pd)
    }
  }
}
const skyline = batch(new T.MeshBasicMaterial(), 20000)
skyline.count = 0
// Both passes converge to identical shading before the detailed grid ends.
for (const mat of [wall, roof, skyline.material]) {
  const original = mat.onBeforeCompile
  mat.onBeforeCompile = function (s, renderer) {
    original.call(this, s, renderer)
    s.vertexShader =
      'varying vec3 cityView,cityFace;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
   cityView=mvPosition.xyz;cityFace=normal;`
      )
    s.fragmentShader =
      'varying vec3 cityView,cityFace;\n' +
      s.fragmentShader.replace(
        '#include <fog_fragment>',
        `
   float cityRange=length(cityView);
   float facadeLight=.5+.22*cityFace.x+.14*cityFace.z-.33*cityFace.y;
   vec3 mass=mix(vec3(.017,.024,.037),vec3(.061,.073,.089),facadeLight);
   vec3 detail=mix(gl_FragColor.rgb,mass,smoothstep(355.,535.,cityRange));
   float mist=1.-exp(-.00162*cityRange);
   vec3 haze=mix(vec3(.039,.061,.092),vec3(.067,.086,.113),smoothstep(460.,1850.,cityRange));
   gl_FragColor.rgb=mix(detail,haze,mist);
   if(cityRange>1550.){
    float grainFade=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if(grainFade<smoothstep(1550.,2090.,cityRange))discard;
   }`
      )
  }
}
// Narrow parapets dissolve before the full-detail grid ends.
trim.material.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 trimView;\n' +
    s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ntrimView=mvPosition.xyz;')
  s.fragmentShader =
    'varying vec3 trimView;\n' +
    s.fragmentShader.replace(
      '#include <fog_fragment>',
      `
  float rangeTrim=length(trimView);
  if(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))<smoothstep(350.,530.,rangeTrim))discard;
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.039,.061,.092),1.-exp(-.00162*rangeTrim));`
    )
}
let horizonCache = new Map(),
  horizonCell = ''
function extendCity(i, j) {
  const key = i + ',' + j
  if (horizonCell === key) return
  horizonCell = key
  const next = new Map()
  skyline.count = 0
  for (let dx = -42; dx <= 42; dx++)
    for (let dz = -42; dz <= 9; dz++) {
      if (dx * dx + dz * dz > 42 * 42 || (Math.abs(dx) <= 12 && Math.abs(dz) <= 17)) continue
      const x = i + dx,
        z = j + dz,
        id = x + ',' + z
      if (dead.has(id)) continue
      let data = horizonCache.get(id)
      if (!data) {
        const b = building(x, z)
        data = []
        if (b.h > 0) {
          data.push(b.x, b.h / 2, b.z, b.w, b.h, b.d)
          if (b.h > deckY + 2) buildMasses(b, null, data)
        }
      }
      next.set(id, data)
      if (data.length && data[2] - data[5] * 0.5 > front + 195) continue
      for (let n = 0; n < data.length; n += 6)
        put(skyline, data[n], data[n + 1], data[n + 2], data[n + 3], data[n + 4], data[n + 5])
    }
  horizonCache = next
  finish(skyline)
}
function city() {
  let i = Math.round(p.x / 55),
    j = Math.round(p.z / 55),
    id = i + ',' + j + ',' + Math.floor(p.y / 22)
  if (cell === id) return
  cell = id
  blocks = []
  extendCity(i, j)
  for (let a = -12; a <= 12; a++) for (let b = -17; b <= 17; b++) blocks.push(building(i + a, j + b))
  ground.position.set(i * 55, 0, j * 55)
  rebuild()
}
const initialRear = 212,
  closingTime = 22,
  runMinimum = 30 / 48
let aperture = 1,
  furthestZ = spawn.z,
  openingSlope = Math.tan((24 * Math.PI) / 180)
const segLen = 125
const makeCourse = () => ({
  nodes: [{ x: 0, m: 0 }],
  trend: Math.random() < 0.5 ? -1 : 1,
  hold: 2 + Math.floor(Math.random() * 3),
  d: Math.random() * 6.283,
  e: Math.random() * 6.283,
  f: Math.random() * 6.283,
  g: Math.random() * 6.283,
})
let course = makeCourse()
horizonCache.clear()
horizonCell = ''
const remnants = new Map(),
  exposed = new Map()
let front = initialRear,
  flight = 0,
  wetLeft = null,
  wetPause = 0,
  wetPauseUsed = false
let surgeEnd = 0,
  nextSurgeDist = 1000,
  surgeCount = 0,
  stumbleUntil = 0,
  hitAt = -10
const runDist = () => Math.max(0, -furthestZ)
const baseDiff = () => T.MathUtils.clamp((runDist() - 750) / 5250, 0, 1)
const surgeLevel = () => (age < surgeEnd ? Math.min(1, (surgeEnd - age) / 1.2, 1) : 0)
const inBreather = () => surgeEnd > 0 && age >= surgeEnd && age < surgeEnd + 5.5
const deckY = 81,
  paving = new Map(),
  sunk = new Set()
let erosionAt = 0
function clockText() {
  let n = Math.floor(age * 10)
  return (
    String(Math.floor(n / 600)).padStart(2, '0') +
    ':' +
    String(Math.floor(n / 10) % 60).padStart(2, '0') +
    '.' +
    (n % 10)
  )
}
// In plan view these banks divide the dry street from the flood.
function bankNoise(d, t, seed) {
  let value = 0
  for (let octave = 0; octave < 4; octave++) {
    let scale = 1 << octave
    let u = (d * scale) / 62 + t * (0.29 + 0.053 * octave) + seed
    let i = Math.floor(u),
      f = u - i
    f = f * f * (3 - 2 * f)
    value += ((1 - f) * hash(i, seed, octave) + f * hash(i + 1, seed, octave)) * (0.54 / scale)
  }
  return value
}
function corridorState(z) {
  let s = Math.max(0, spawn.z - z)
  if (s <= 0) return [0, 0]
  let k = Math.floor(s / segLen)
  while (course.nodes.length <= k + 1) {
    let prev = course.nodes[course.nodes.length - 1],
      idx = course.nodes.length
    if (idx > 1 && --course.hold <= 0) {
      course.trend = -course.trend
      course.hold = 2 + Math.floor(Math.random() * 3)
    }
    let mag = idx === 1 ? 0.85 + Math.random() * 0.35 : 1.15 + Math.random() * 0.95
    let nextM = course.trend * mag
    let nextX = prev.x + (prev.m + nextM) * 0.5 * segLen
    course.nodes.push({ x: nextX, m: nextM })
  }
  let a = course.nodes[k],
    b = course.nodes[k + 1],
    u = (s - k * segLen) / segLen
  return [a.x + segLen * (a.m * u + 0.5 * (b.m - a.m) * u * u), a.m + (b.m - a.m) * u]
}
function corridorCenter(z) {
  return corridorState(z)[0]
}
function banks(z, t = age) {
  let d = Math.max(0, front - z)
  let s = Math.max(0, spawn.z - z)
  let [cx, slope] = corridorState(z)
  let slant = Math.min(1.55, Math.hypot(1, slope))
  // Shallow water reaches the foundations well before the breaker.
  let base = d * openingSlope
  base -= Math.min(38, Math.max(0, base - 20) * 0.55)
  if (base > 56) base = 56 + (base - 56) * 0.04
  base *= 0.5 * slant
  let big = 1 - Math.exp(-d / 65)
  let warp = T.MathUtils.smoothstep(s, 15, 100) * big
  function wing(seed, p1, p2, sign) {
    let n = bankNoise(d, t, seed)
    let curl = big * (Math.pow(n, 1.6) * 62 - 11 + 5 * Math.sin(d * 0.083 + t * 0.64 + seed))
    let pinch =
      warp * (24 * Math.sin(s * 0.024 + sign * t * 0.16 + p1) + 14 * Math.sin(s * 0.048 - sign * t * 0.11 + p2))
    return base + aperture * (curl * 0.5 + pinch + 3) - 3.5 * (1 - T.MathUtils.smoothstep(aperture, 0, 0.075))
  }
  let l = cx - wing(37, course.d, course.e, 1),
    r = cx + wing(93, course.f, course.g, -1)
  if (d > 12 && aperture > 0.1) {
    let minW = Math.min(d * 0.48, (34 * aperture + 10) * 0.62 * slant)
    if (r - l < minW) {
      let mid = (l + r) * 0.5
      l = mid - minW * 0.5
      r = mid + minW * 0.5
    }
  }
  return [l, r]
}
function margins(a) {
  let [l, r] = banks(a.z)
  return [a.x - l, r - a.x, front - a.z]
}
function clearance(a) {
  return Math.min(...margins(a))
}
// A single height field rises from the street to the crest. Distance is
// measured inland from each receding bank; the surface has no overhang.
const runout = 520,
  rise = 150
function waterHeight(a, t = age) {
  let depth = -clearance(a),
    x = a.x,
    z = a.z
  let wet = T.MathUtils.smoothstep(depth, -1.2, 2.6)
  let u = T.MathUtils.clamp(depth / runout, 0, 1)
  let ramp = u * (0.62 + 0.38 * u)
  let rim = T.MathUtils.smoothstep(u, 0.89, 1)
  let swell =
    0.75 * Math.sin(depth * 0.31 + t * 3.7 + Math.sin(z * 0.19 + x * 0.063 + t)) +
    0.49 * Math.sin(z * 0.46 + x * 0.28 + t * 2.7) +
    0.25 * Math.sin(depth * 0.83 + z * 0.4 + t * 6.1)
  let heave =
    2.2 * Math.sin(depth * 0.081 + t * 1.72 + 0.73 * Math.sin(z * 0.06)) +
    1.52 * Math.sin(z * 0.063 - x * 0.039 + t * 1.3)
  let top = 1.7 * Math.sin(z * 0.049 + x * 0.019 + t * 0.8) + 1.3 * Math.sin(z * 0.113 - t)
  return deckY - 1.4 + wet * (1.92 + rise * ramp + (0.48 + u) * swell + u * heave + rim * top)
}
function currentAt(a) {
  let [l, r, back] = margins(a)
  if (back <= Math.min(l, r)) return V(0, 0, -1)
  return V(l < r ? 0.72 : -0.72, 0, -0.7)
}
function floorAt(a) {
  if (a.y < deckY - 1) return null
  return paving.get(Math.round(a.x / 8) + ',' + Math.round(a.z / 8))
}
function intact(tile) {
  return tile && tile.birth > age
}
function supportedAt(a) {
  let feet = a.y - 1.8
  if (Math.abs(feet - deckY) < 0.001 && intact(floorAt(a))) return true
  for (let ruin of remnants.values())
    if (Math.abs(feet - brokenRoof(ruin, a.x, a.z, age - ruin.start)) < 0.002) return true
  for (let b of blocks) {
    if (Math.abs(a.x - b.x) > b.w / 2 + 2.6 || Math.abs(a.z - b.z) > b.d / 2 + 2.6 || erased(b)) continue
    if (Math.abs(feet - b.h) < 0.001 && Math.abs(a.x - b.x) < b.w / 2 + 0.56 && Math.abs(a.z - b.z) < b.d / 2 + 0.56)
      return true
    for (let slab of balconies.get(b.id) || [])
      if (
        Math.abs(feet - slab.max.y) < 0.001 &&
        a.x >= slab.min.x &&
        a.x <= slab.max.x &&
        a.z >= slab.min.z &&
        a.z <= slab.max.z
      )
        return true
  }
  return false
}
let sound, rumble, ambience, sfx, playingThunder, nextBolt, boltAt, thunderAt, stormDistance
import { makeAmbience, makeSfx } from './audio.js'
function enableThunder() {
  if (!window.AudioContext) return
  try {
    sound ??= new AudioContext()
    sound.resume().catch(() => {})
    if (rumble) return
    const hz = sound.sampleRate
    rumble = sound.createBuffer(1, Math.floor(hz * 4.8), hz)
    const data = rumble.getChannelData(0)
    let low = 0,
      mid = 0,
      dc = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / hz,
        n = Math.random() * 2 - 1
      low += ((n - low) * 650) / hz
      mid += ((n - mid) * 2900) / hz
      dc += ((low - dc) * 170) / hz
      const roll = 0.65 + 0.19 * Math.cos(t * 9) + 0.16 * Math.sin(t * 17)
      data[i] =
        Math.tanh((low - dc) * 9 * roll + mid * 1.9 * Math.exp(-t * 6)) *
        Math.min(1, t * 95) *
        Math.exp(-t * 0.76) *
        Math.min(1, 4.8 - t)
    }
    ambience = makeAmbience(sound)
    sfx = makeSfx(sound, ambience)
  } catch {
    sound = null
  }
}
const strikeLight = { value: 0 }
let strikeFrames = 0,
  boltShakeAt = -10
function updateLightning() {
  strikeLight.value = 0
  lightning.value = 0
  if (mode !== 'play') return
  if (age >= nextBolt) {
    const angle = yaw + (Math.random() - 0.5) * 1.25
    boltAxis.value.set(-Math.sin(angle), -Math.cos(angle))
    buildStorm()
    strikeFrames = 3
    stormDistance = 0.06 + Math.random() * 0.24
    boltAt = age
    nextBolt = age + (surgeLevel() > 0 ? 2.2 + Math.random() * 3.0 : 7 + Math.random() * 11)
    thunderAt = boltAt + spreadTime + 0.05 + stormDistance * 0.18
  }
  const u = age - boltAt
  // Count displayed frames, independent of the physics step and refresh rate.
  if (u >= spreadTime && strikeFrames > 0) {
    strikeLight.value = strikeFrames === 3 ? 1.15 : strikeFrames === 2 ? 0.82 : 0.45
    if (strikeFrames === 3) boltShakeAt = age
    strikeFrames--
  }
  if (u < 2) paintStorm(u)
  const post = u - spreadTime
  const shakeT = age - boltShakeAt
  if (shakeT >= 0 && shakeT < 0.22) {
    const amp = 0.009 * (1 - shakeT / 0.22)
    C.rotation.x += amp * Math.sin(shakeT * 90)
    C.rotation.z += amp * 0.5 * Math.cos(shakeT * 110)
  }
  lightning.value =
    (1 - 0.22 * stormDistance) *
    (u < spreadTime ? 0.22 + (0.36 * u) / spreadTime : Math.exp(-Math.max(0, post - 0.09) * 4.8))
  if (age >= thunderAt) {
    thunderAt = Infinity
    if (!sound || !rumble) return
    const src = sound.createBufferSource(),
      volume = sound.createGain()
    src.buffer = rumble
    src.playbackRate.value = 1.16 - 0.2 * stormDistance
    volume.gain.value = 0.9 - 0.35 * stormDistance
    src.connect(volume).connect(sound.destination)
    src.start()
    playingThunder = src
  }
}
// Compensate for applying gravity before movement at 120 Hz (snappier gravity = less floaty hang-time).
const jumpGravity = 56,
  jumpSpeed = Math.sqrt(2 * jumpGravity * 40) + jumpGravity / 240
let coasting = false,
  jumpsLeft = 2
// Each foot has its own planted world position, swing arc and landing clock.
function makeCrawler() {
  const tau = Math.PI * 2,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    ease = (x) => {
      x = clamp(x)
      return x * x * (3 - 2 * x)
    }
  const root = V(),
    legs = [],
    Y = V(0, 1, 0)
  const dark = 0x12151a,
    iron = 0x38414a,
    lip = 0x64696c,
    rust = 0x82452c,
    red = 0xff3511
  const metal = new T.MeshStandardMaterial({ roughness: 0.46, metalness: 0.18, fog: false })
  metal.onBeforeCompile = (s) => {
    s.uniforms.dents = { value: grit }
    s.vertexShader =
      'varying vec3 shell;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n shell=position;')
    s.fragmentShader =
      'varying vec3 shell;uniform sampler2D dents;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   vec2 st=vec2(shell.x+shell.z,shell.y);
   float wear=texture2D(dents,st*vec2(.24,.036)).r;
   float pitting=texture2D(dents,st*1.3).r;
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   vec3 sky=vec3(.061,.096,.147);
   outgoingLight=(outgoingLight+diffuseColor.rgb*.56+rim*sky)*(.53+.54*wear+.46*pitting);
   outgoingLight+=sky*(.042+.16*smoothstep(120.,650.,length(vViewPosition)));
   #include <opaque_fragment>`
      )
  }
  const glow = new T.ShaderMaterial({
    vertexShader: `varying vec3 tint;varying float facing;
   void main(){vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
   facing=abs(dot(normalize(mat3(modelViewMatrix*instanceMatrix)*normal),normalize(-eye.xyz)));
   tint=instanceColor;gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying vec3 tint;varying float facing;
   void main(){gl_FragColor=vec4(tint*(.38+.7*facing)+vec3(.36,.125,.035)*pow(facing,5.),1.);}`,
  })
  const pools = []
  function pool(geometry, n, material = metal) {
    const m = new T.InstancedMesh(geometry, material, n)
    m.frustumCulled = false
    m.count = 0
    S.add(m)
    pools.push(m)
    return m
  }
  const plate = pool(box, 3000),
    tube = pool(new T.CylinderGeometry(1, 1, 1, 14), 2200)
  const guard = pool(new T.CylinderGeometry(0.84, 1, 1, 14), 700)
  const orb = pool(new T.SphereGeometry(1, 24, 14), 50)
  const lamp = pool(new T.CylinderGeometry(1, 1, 1, 16), 600, glow)
  const lens = pool(new T.SphereGeometry(1, 16, 10), 50, glow)
  const iris = pool(
    new T.SphereGeometry(1, 64, 36),
    1,
    new T.ShaderMaterial({
      vertexShader: `varying vec2 disk;
   void main(){disk=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 disk;
   void main(){
    float r=length(disk),a=atan(disk.y,disk.x);
    float threads=.48+.22*sin(a*91.+r*7.)+.18*sin(a*147.-r*4.)+.12*sin(a*43.);
    float rim=1.-smoothstep(.76,1.,r);
    float heat=exp(-4.*length(disk*vec2(1.6,.78)));
    vec3 ember=vec3(.82,.067,.014)*(.38+.9*threads)*rim;
    ember+=vec3(1.,.37,.069)*(heat*2.3+.34*exp(-abs(r-.84)*68.));
    gl_FragColor=vec4(ember+vec3(.042,.004,.002),1.);
   }`,
    })
  )
  const talon = pool(new T.CylinderGeometry(0.09, 1, 1, 6), 40)
  const mat = new T.Matrix4(),
    color = new T.Color(),
    q = new T.Quaternion(),
    spin = new T.Quaternion()
  const loc = V(),
    scale = V(),
    basis = new T.Matrix4(),
    axis = V(),
    right = V(),
    side = V()
  // Local Y follows the spinal tangent. Transport the radial axis through bends.
  function orient(d, r) {
    axis.copy(d).normalize()
    if (axis.lengthSq() < 1e-8) axis.copy(Y)
    right.copy(r).addScaledVector(axis, -r.dot(axis)).normalize()
    if (right.lengthSq() < 1e-8) right.crossVectors(axis, Math.abs(axis.y) < 0.95 ? Y : V(1, 0, 0)).normalize()
    side.crossVectors(right, axis)
    q.setFromRotationMatrix(basis.makeBasis(right, axis, side))
  }
  let base = V()
  let measuring = false,
    nearest = Infinity
  const localPlayer = V(),
    inverseSpin = new T.Quaternion()
  // Use the posed armour and fingers, not the distant centre of the body.
  function measure(m, w, h, d) {
    if (p.distanceToSquared(loc) > (nearest + w + h + d) ** 2) return
    const v = localPlayer.copy(p).sub(loc).applyQuaternion(inverseSpin.copy(spin).conjugate())
    const y = Math.max(0, Math.abs(v.y) - h * 0.5)
    let distance
    if (m === plate) {
      distance = Math.hypot(Math.max(0, Math.abs(v.x) - w * 0.5), y, Math.max(0, Math.abs(v.z) - d * 0.5))
    } else if (m === orb || m === lens) {
      distance = Math.max(0, v.length() - w)
    } else {
      const taper = m === talon ? 0.91 : m === guard ? 0.16 : 0
      const r = w * (1 - taper * clamp(v.y / h + 0.5))
      distance = Math.hypot(y, Math.max(0, Math.hypot(v.x, v.z) - r))
    }
    nearest = Math.min(nearest, distance)
  }
  function piece(m, c, x, y, z, w, h, d, angle = 0) {
    loc.set(x, y, z).applyQuaternion(q).add(base)
    spin.setFromAxisAngle(Y, angle).premultiply(q)
    if (measuring) measure(m, w, h, d)
    mat.compose(loc, spin, scale.set(w, h, d))
    m.setMatrixAt(m.count, mat)
    m.setColorAt(m.count++, color.setHex(c))
  }
  let lastZ, slowTime
  let snare, captive, grabAt
  const urgency = (t) => 0.5 + 0.5 * Math.cos(((t - 10) * tau) / 16)
  const drift = V(),
    load = V()
  let releaseAt = 0,
    compression = 0
  const swingVelocity = V(),
    bank = new T.Quaternion(),
    angles = new T.Euler()
  const bodyAt = () => root.clone().add(load)
  const eyeAt = () => bodyAt().add(V(0, 6, -125).applyQuaternion(bank))
  // Suspended mass: staggered anchors pull the shell off centre, then it coasts back.
  function suspendCore(dt, sway, heave, pull, rush) {
    const phase = clock * 1.8 + 0.44 * Math.sin(clock * 0.92)
    const target = V(
      44 * Math.sin(phase) + 23 * sway - drift.x * 0.3,
      94 + 36 * Math.sin(phase * 1.43 + 0.6) + 12 * heave - 2 * compression - 20 * rush,
      14 * Math.cos(phase) - 26 * pull
    )
    for (let remaining = dt; remaining > 0; remaining -= 1 / 90) {
      const h = Math.min(remaining, 1 / 90)
      swingVelocity.addScaledVector(target.clone().sub(load), 15 * h).multiplyScalar(Math.exp(-4.1 * h))
      load.addScaledVector(swingVelocity, h)
    }
    angles.set(
      -0.19 + 0.00085 * swingVelocity.y - 0.045 * pull,
      0.0014 * load.x,
      -0.0031 * load.x - 0.0007 * swingVelocity.x,
      'YXZ'
    )
    bank.setFromEuler(angles)
  }
  function grabSound(descend) {
    if (!sound || mode !== 'play') return
    sfx?.grab(descend)
  }
  const palm = V(),
    socket = V(),
    aim = V(),
    wristFrame = new T.Quaternion()
  let closeReady = 0
  function palmRest() {
    const b = bodyAt()
    const rest = b.clone().add(V(22 * Math.sin(clock * 1.26), -74 - load.y * 0.88 + 10 * Math.sin(clock * 1.76), -135))
    const offset = p.z + 52 - rest.z
    rest.z += (offset + Math.hypot(offset, 16)) * 0.5
    // Keep the palm strictly in front of the core shell (core front is at b.z - 95) so it never clips into the body!
    rest.z = Math.min(rest.z, b.z - 118)
    return rest
  }
  function facing(direction) {
    if (direction.lengthSq() < 0.0001) return wristFrame.clone()
    return new T.Quaternion().setFromUnitVectors(aim, direction.normalize()).multiply(wristFrame).normalize()
  }
  function movePalm(dt) {
    const rest = palmRest(),
      previous = socket.clone()
    const t = snare ? age - snare.start : 0
    if (snare) {
      const recoil = ease(t / snare.wind),
        back = ease((t - snare.hitAt - 0.09) / 0.67)
      palm.copy(snare.origin).addScaledVector(snare.axis, -snare.pullback * recoil)
      palm
        .lerp(snare.target.clone().addScaledVector(snare.axis, -19), ease((t - snare.wind) / snare.travel))
        .lerp(rest, back)
      wristFrame.copy(snare.rotation).slerp(snare.aligned, recoil)
      aim.copy(Y).applyQuaternion(wristFrame)
      if (back > 0) wristFrame.slerp(facing(p.clone().sub(palm)), back)
    } else {
      palm.lerp(rest, 1 - Math.exp(-12 * dt))
      wristFrame.slerp(facing(p.clone().sub(palm)), 1 - Math.exp(-14 * dt))
    }
    aim.copy(Y).applyQuaternion(wristFrame)
    socket.copy(palm).addScaledVector(aim, 19)
    if (!snare) return
    // Sweep the actual claw centre relative to the player's motion between ticks.
    const a = previous.sub(snare.previous),
      b = socket.clone().sub(p)
    snare.previous.copy(p)
    if (t >= snare.wind && t <= snare.hitAt + 0.09) {
      const delta = b.clone().sub(a)
      const along = clamp(-a.dot(delta) / Math.max(1e-9, delta.lengthSq()))
      if (a.addScaledVector(delta, along).lengthSq() <= 14 * 14) {
        captive = {
          time: 0,
          start: p.clone(),
          rotation: C.quaternion.clone(),
          wrist: wristFrame.clone(),
          offset: palm.clone().sub(p),
        }
        hook = null
        vel.setScalar(0)
        keys = {}
        speed = 0
        thump(0.7, 0.81)
        grabSound(true)
        return
      }
    }
    if (t >= snare.hitAt + 0.76) snare = null
  }
  function animateCapture(dt) {
    captive.time += dt
    if (captive.time >= 2.85) {
      panel('lost', 'swallowed')
    }
  }
  function directCamera() {
    let t = captive.time,
      eye = eyeAt(),
      u = ease((t - 0.34) / 2.36)
    let lift = ease(t / 0.7) * (1 - ease((t - 1.1) / 1.48))
    C.position.copy(captive.start).lerp(eye, u)
    C.position.y += lift * 104
    C.position.x += Math.sin(u * Math.PI) * 37
    C.position.z -= 4 * ease(t / 0.52) * (1 - ease((t - 2.52) / 0.25))
    C.lookAt(eye.clone().add(V(0, 0, 6)))
    C.rotateZ(0.16 * Math.sin(t * 5) * lift)
    C.quaternion.slerp(captive.rotation, 1 - ease(t / 0.53))
    C.fov = 75 + 13 * lift - 26 * ease((t - 1.85) / 0.85)
    C.updateProjectionMatrix()
  }
  function captureFX() {
    let u = captive.time
    let vignette = g.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, W * 0.61)
    vignette.addColorStop(0, 'transparent')
    vignette.addColorStop(1, 'rgba(11,0,0,.85)')
    g.fillStyle = vignette
    g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(207,38,4,' + ease((u - 2.27) / 0.36) + ')'
    g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(4,0,0,' + ease((u - 2.57) / 0.25) + ')'
    g.fillRect(0, 0, W, H)
  }
  const openingGap = (t) => 300 * (1 - ease(t / 9))
  let attack = null,
    next,
    cycle = 0,
    shake = -10,
    clock = 0
  const point = (i, bz, bx) => V(bx + (i % 2 ? 1 : -1) * [240, 435, 318][i >> 1], deckY, bz + [-385, -145, 105][i >> 1])
  function resetHunt() {
    snare = captive = null
    grabAt = 12 + Math.random() * 3
    next = 8 + Math.random() * 4
    attack = null
    shake = -10
    clock = cycle = 0
    lastZ = p.z
    slowTime = 0
    root.set(0, 255, p.z + 405 + openingGap(0))
    legs.length = 0
    load.set(0, 94, 0)
    swingVelocity.set(0, 0, 0)
    bank.identity()
    closeReady = 0
    palm.copy(palmRest())
    aim.copy(p).sub(palm).normalize()
    wristFrame.setFromUnitVectors(Y, aim)
    socket.copy(palm).addScaledVector(aim, 19)
    for (let i = 0; i < 6; i++) {
      let foot = point(i, root.z, root.x)
      legs.push({ foot, from: foot.clone(), goal: foot.clone(), duration: 0, lift: 0, start: -10, landed: -10 })
    }
    releaseAt = compression = 0
    drift.set(0, 0, 0)
  }
  // Release the most stretched anchor first. Each cable has its own reach.
  function castAnchor(rush) {
    if (age < releaseAt || legs.filter((l) => l.duration).length >= 3) return
    let index = -1,
      best = 0
    legs.forEach((l, i) => {
      if (l.duration || attack?.i === i || age - l.landed < 0.46) return
      const stretch = point(i, root.z, root.x).distanceTo(l.foot)
      const score = stretch - (16 + 7 * ((i * 5 + 2) % 6))
      if (score > best) {
        best = score
        index = i
      }
    })
    if (index < 0) return
    const l = legs[index],
      row = index >> 1
    l.start = age
    l.duration = 1.22 + 0.11 * row - 0.32 * rush
    l.from.copy(l.foot)
    l.goal.copy(point(index, root.z, root.x)).addScaledVector(drift, l.duration + 1.12)
    l.height = Math.min(185, 64 + 0.46 * l.goal.distanceTo(l.from))
    releaseAt = age + 0.41 - 0.13 * rush
  }
  function thump(gain, pitch) {
    if (!sound || !rumble || mode !== 'play') return
    let src = sound.createBufferSource(),
      vol = sound.createGain(),
      filter = sound.createBiquadFilter(),
      now = sound.currentTime
    src.buffer = rumble
    src.playbackRate.value = pitch
    filter.frequency.value = 185
    vol.gain.setValueAtTime(gain, now)
    vol.gain.exponentialRampToValueAtTime(0.001, now + 1.24)
    src.connect(filter).connect(vol).connect(sound.destination)
    src.start(now, 0, 1.3)
  }
  function lock() {
    const i = cycle++ % 2
    attack = { i, target: p.clone(), start: age, from: legs[i].foot.clone(), hit: false }
    next = age + 11 + Math.random() * 6
    thump(0.27, 1.55)
  }
  function impact(a) {
    a.hit = true
    shake = age
    const hit = a.target
    thump(0.94, 0.74)
    sfx?.step(
      T.MathUtils.clamp(((hit.x - p.x) * Math.cos(yaw) - (hit.z - p.z) * Math.sin(yaw)) / 270, -0.85, 0.85),
      true,
      1
    )
    for (let i = 0; i < 14; i++)
      burst(hit.x + 38 * Math.sin((i * tau) / 14), hit.y, hit.z + 38 * Math.cos((i * tau) / 14), 18)
    let dirty = false
    for (let b of blocks) {
      if (erased(b) || b.h < hit.y - 9 || Math.hypot(b.x - hit.x, b.z - hit.z) > 49) continue
      dead.add(b.id)
      exposed.delete(b.id)
      dirty = true
      crumble(b, V(b.x - hit.x + 0.1, 0, b.z - hit.z).normalize(), p.distanceTo(hit))
    }
    if (dirty) rebuild()
  }
  function contact() {
    if (age < hitAt + 1.6) return
    for (let i = 0; i < legs.length; i++) {
      const f = legs[i].foot,
        h = p.y - f.y,
        r = Math.hypot(p.x - f.x, p.z - f.z)
      if (h < -1.5 || h > 85 || r > 44) continue
      if (h < 39) {
        let touches = false
        for (let j = 0; j < 5; j++) {
          let a = (j * tau) / 5
          if (Math.hypot(p.x - f.x - 32 * Math.sin(a), p.z - f.z - 32 * Math.cos(a)) < 2 + Math.min(11, (h + 2) * 0.2))
            touches = true
        }
        if (!touches && !(attack?.i === i && h >= -1.5 && h <= 2)) continue
      }
      if (attack?.i === i && !attack.hit && age - attack.start > 2.85) impact(attack)
      hitAt = age
      stumbleUntil = age + 2.5
      vel.multiplyScalar(0.5)
      thump(0.75, 0.82)
      return
    }
  }
  function tick(dt) {
    clock = age
    const d = baseDiff(),
      sv = surgeLevel()
    const rush = Math.min(1, urgency(age) + d * 0.22 + sv * 0.3),
      pressure = ease((age - 3) / 5) * (rush - 0.5)
    const pace = 1 - Math.exp(-dt * (0.55 + 1.15 * rush + d * 0.28 + sv * 0.38))
    // Limit pursuit speed independently of the cable poses.
    const prevRootZ = root.z,
      prevRootX = root.x
    const maxFwd = (42 + d * 26 + sv * 20) * dt,
      maxLat = (48 + d * 18 + sv * 14) * dt
    const dx = (p.x - root.x) * pace
    root.x += T.MathUtils.clamp(dx, -maxLat, maxLat)
    // Accumulate a closing gap when forward progress falls below escalating minimum pace.
    const advance = Math.max(0, lastZ - p.z)
    lastZ = p.z
    slowTime = Math.max(0, Math.min(6, slowTime + dt - advance / (5.5 + d * 6 + sv * 3.5)))
    const closing = ease((slowTime - 1) / 5)
    const targetZ = p.z + (405 - d * 48 - sv * 40) + openingGap(age) - 105 * closing - 85 * pressure
    const dz = (targetZ - root.z) * pace
    // Never backpedal (+Z) when the player flies toward the monster
    if (dz < 0) root.z += Math.max(dz, -maxFwd)
    // Soft fog-edge leash (700m) so the monster never disappears completely off the map
    if (root.z > p.z + 700) root.z = p.z + 700
    drift.lerp(
      V(root.x - prevRootX, 0, root.z - prevRootZ)
        .multiplyScalar(1 / Math.max(0.0001, dt))
        .clampLength(0, 145),
      1 - Math.exp(-dt * 6)
    )
    root.y += (Math.max(232, p.y + 68) - root.y) * pace
    const palmDist = palm.distanceTo(p)
    const maxReach = 145 + sv * 20
    const close = socket.distanceToSquared(p) < (58 + d * 8 + sv * 6) * (58 + d * 8 + sv * 6)
    if (
      !snare &&
      palmDist <= maxReach &&
      (!attack || close) &&
      (age >= grabAt || (close && age >= closeReady && grabAt !== Infinity))
    ) {
      const axis = p.clone().sub(palm)
      if (axis.lengthSq() < 0.001) axis.copy(aim)
      axis.normalize()
      const quick = 1 - d * 0.14 - sv * 0.1
      const wind = (close ? 0.24 : 0.46) * quick,
        travel = (close ? 0.2 : 0.34) * quick
      const reachTarget = palm.clone().addScaledVector(axis, Math.min(palmDist, maxReach))
      snare = {
        start: age,
        target: reachTarget,
        previous: p.clone(),
        axis,
        origin: palm.clone(),
        wind,
        travel,
        hitAt: wind + travel,
        rotation: wristFrame.clone(),
        aligned: facing(axis),
        pullback: close ? 14 : 28,
      }
      closeReady = age + Math.max(3.6, 5.2 - d * 0.9 - sv * 0.6)
      grabAt = age + Math.max(7.0, 14.5 - 3.5 * rush - d * 2.0 - sv * 1.5) + Math.random() * 2
      grabSound(false)
    }
    movePalm(dt)
    if (captive) return
    if (!snare && !attack && age >= next && slowTime >= 5.5 && rush > 0.36) lock()
    castAnchor(rush)
    let sway = 0,
      heave = 0,
      pull = 0
    compression *= Math.exp(-dt * 8)
    for (let i = 0; i < 6; i++) {
      let l = legs[i]
      if (attack?.i === i) {
        const a = attack,
          u = age - a.start
        l.foot.copy(a.from).lerp(a.target, ease(u / 2.24))
        l.foot.y += 310 * ease(u / 1.65) * (1 - Math.pow(clamp((u - 2.24) / 0.66), 3))
        if (u >= 2.9 && !a.hit) impact(a)
        l.duration = 0
        l.lift = clamp((l.foot.y - deckY) / 280)
        if (u >= 3.26) {
          attack = null
          l.landed = age - 0.5
        }
        continue
      }
      const sign = i % 2 ? 1 : -1
      if (!l.duration) {
        const tension = anchorPull(l)
        sway += sign * tension
        pull += tension
        continue
      }
      const u = clamp((age - l.start) / l.duration)
      l.lift = ease((u - 0.09) / 0.46) * (1 - ease((u - 0.55) / 0.45))
      l.foot.copy(l.from).lerp(l.goal, ease((u - 0.25) / 0.67))
      l.foot.y += l.height * l.lift
      l.foot.x += sign * (60 - 18 * (i >> 1)) * l.lift
      l.foot.z += 46 * l.lift * Math.cos(Math.PI * u)
      heave += l.lift
      if (u === 1) {
        l.duration = 0
        l.landed = age
        compression += 6
        const footPan = T.MathUtils.clamp(
          ((l.foot.x - p.x) * Math.cos(yaw) - (l.foot.z - p.z) * Math.sin(yaw)) / 270,
          -0.85,
          0.85
        )
        const footNear = 1 - ease((l.foot.distanceTo(p) - 90) / 520)
        sfx?.step(footPan, false, footNear)
        ambience?.stepMetal(footPan)
        thump(0.13, 0.89)
        const y = waterHeight(l.foot)
        if (y > deckY)
          for (let k = 0; k < 7; k++)
            burst(l.foot.x + 40 * Math.cos((k * tau) / 7), y, l.foot.z + 40 * Math.sin((k * tau) / 7), 20)
      }
    }
    suspendCore(dt, sway, heave, pull, rush)
    contact()
  }
  function anchorPull(l) {
    const t = age - l.landed
    return ease(t / 0.3) * (1 - ease((t - 0.3) / 0.62))
  }
  function limb(i, body) {
    const s = i % 2 ? 1 : -1,
      row = i >> 1,
      l = legs[i],
      foot = l.foot
    const strike = attack?.i === i,
      lift = l.lift
    const wrist = V(-s * 0.72 * lift, -1 + 0.76 * lift, -lift).normalize()
    const end = foot.clone().addScaledVector(wrist, -54)
    const a = body.clone().add(V(s * 70, 12, 55 * (row - 1)).applyQuaternion(bank))
    // The actuator pulse travels along the entire cable, with a locked distal end.
    const phase = clock * 1.42 + i * 2.31
    const curl = strike ? (age - attack.start) / 2.9 : l.duration ? (age - l.start) / l.duration : 2
    const tension = anchorPull(l)
    const controls = [a]
    for (let k = 1; k < 12; k++) {
      const t = k / 12,
        env = Math.sin(Math.PI * t)
      const pulse = Math.exp(-Math.pow((curl - 0.08 - 0.68 * t) / 0.225, 2))
      const wave = Math.sin(phase - t * 6.3)
      const bend = env * (1 - 0.38 * tension)
      const pt = a.clone().lerp(end, ease(t))
      pt.x +=
        s *
        bend *
        ([119, 186, 132][row] + [98, 72, 86][row] * Math.sin(t * 6.28 - 1.06 + row * 0.85) + 46 * wave + 58 * pulse)
      pt.y +=
        bend *
        ([245, 106, 304][row] + 66 * Math.cos(t * 5.1 - 1.4 + row) + 41 * Math.sin(phase - t * 5.6 + 1.6) + 92 * pulse)
      pt.z += bend * (84 * Math.sin(t * 6.28 + row * 1.9) + 48 * wave - 64 * pulse)
      // Roll the wrist back over the anchor before the claw plants.
      pt.x = end.x + (pt.x - end.x) * (1 - ease((t - 0.72) / 0.28))
      pt.z = end.z + (pt.z - end.z) * (1 - ease((t - 0.76) / 0.24))
      pt.lerp(end.clone().addScaledVector(wrist, -(1 - t) * 660), lift * ease((t - 0.68) / 0.23))
      controls.push(pt)
    }
    controls.push(end)
    const spine = new T.CatmullRomCurve3(controls)
    spine.arcLengthDivisions = 70
    // Persistent indices keep armour and lamps attached as the spine bends.
    let n = [42, 32, 32][row],
      pts = spine.getSpacedPoints(n)
    let r = V(0, 0, 1)
    for (let j = 0; j < n; j++) {
      let u = j / n,
        d = pts[j + 1].clone().sub(pts[j]),
        h = d.length(),
        R = 51 - 11 * u
      base = pts[j].clone().lerp(pts[j + 1], 0.5)
      orient(d, r)
      r.copy(right)
      piece(tube, dark, 0, 0, 0, R * 0.87, h + 13, R * 0.87)
      piece(guard, j % 5 === 0 ? iron : 0x343b45, 0, 1, 0, R, h * 0.8, R)
      piece(tube, j % 5 === 0 ? rust : lip, 0, -h * 0.31, 0, R * 1.015, 2.2, R * 1.015)
      for (let k = 0; k < 5; k++) {
        let ang = (k * tau) / 5 + u * 1.9,
          x = Math.sin(ang) * R,
          z = Math.cos(ang) * R
        piece(plate, k % 2 ? iron : dark, x, 0, z, 10, h + 3, 6, ang)
        if (j % 4 === 0) piece(lamp, red, x * 1.08, 0, z * 1.08, 2.3, 6, 2.3)
      }
    }
    base = end
    orient(wrist, V(1, 0, 0))
    piece(tube, dark, 0, 5, 0, 43, 39, 43)
    piece(lamp, strike ? 0xff5511 : 0x932010, 0, 11, 0, 44, 4, 44)
    for (let k = 0; k < 5; k++) {
      let a = (k * tau) / 5
      piece(talon, iron, Math.sin(a) * (32 - 11 * lift), 31 - 4 * lift, Math.cos(a) * (32 - 11 * lift), 12, 56, 12, a)
    }
  }
  function graspArm(body) {
    // Point the whole wrist and all five fingers down the line of sight.
    const t = snare ? age - snare.start : 0
    let end = palm.clone(),
      wrist = wristFrame.clone()
    if (captive) {
      const lift = ease(captive.time / 0.46)
      wrist.copy(captive.wrist).slerp(new T.Quaternion(), lift)
      end.copy(C.position).add(captive.offset.clone().lerp(V(0, -19, 0), lift))
    }
    const dir = Y.clone().applyQuaternion(wrist)
    let start = body.clone().add(V(0, -66, -72).applyQuaternion(bank))
    let mid = start.clone().lerp(end, 0.5)
    mid.y = Math.min(start.y, end.y) - 44
    mid.x += 18 * Math.sin(clock * 1.65)
    const curve = new T.CatmullRomCurve3([
      start,
      start.clone().add(V(0, -42, -26)),
      mid,
      end.clone().addScaledVector(dir, -30),
      end,
    ])
    let n = 44,
      pts = curve.getSpacedPoints(n)
    let ref = V(1, 0, 0)
    for (let j = 0; j < n; j++) {
      const d = pts[j + 1].clone().sub(pts[j]),
        h = d.length(),
        r = 18 - (10 * j) / n
      base = pts[j].clone().lerp(pts[j + 1], 0.5)
      orient(d, ref)
      ref.copy(right)
      piece(tube, dark, 0, 0, 0, r * 0.83, h + 6, r * 0.83)
      piece(guard, iron, 0, 0, 0, r, h * 0.86, r)
      piece(j % 4 === 0 ? lamp : tube, j % 4 === 0 ? red : rust, 0, -h * 0.4, 0, r, 1.2, r)
    }
    base = end
    q.copy(wrist)
    piece(tube, iron, 0, 0, 0, 15, 9, 15)
    piece(tube, lip, 0, 5, 0, 14, 2, 14)
    piece(tube, dark, 0, 6, 0, 10, 3, 10)
    piece(lens, red, 0, 8, 0, 6, 2, 6)
    let open = captive
      ? 1 - ease(captive.time / 0.28)
      : snare
        ? ease(t / snare.wind) * (1 - ease((t - snare.hitAt) / 0.18))
        : 0
    const angle = Math.PI / 5
    for (let k = 0; k < 5; k++) {
      let a = (k * tau) / 5 + angle,
        x = Math.sin(a),
        z = Math.cos(a)
      base = end
      q.copy(wrist)
      piece(plate, dark, x * 12, 6, z * 12, 5, 1.2, 4, a)
      piece(lamp, red, x * 12, 6.8, z * 12, 0.82, 0.48, 0.82)
      const radial = V(x, 0, z).applyQuaternion(wrist),
        tangent = V(z, 0, -x).applyQuaternion(wrist)
      const joint = end
        .clone()
        .addScaledVector(radial, 11 + 9 * open)
        .addScaledVector(dir, 16)
      const tip = end
        .clone()
        .addScaledVector(radial, (captive ? 7 : 2) + 18 * open)
        .addScaledVector(dir, 27)
      let heel = end.clone().addScaledVector(radial, 10)
      base = heel.clone().lerp(joint, 0.5)
      orient(joint.clone().sub(heel), tangent)
      piece(plate, lip, 0, 0, 0, 5, heel.distanceTo(joint) + 2, 5)
      base = joint
      piece(orb, rust, 0, 0, 0, 3, 3, 3)
      base = joint.clone().lerp(tip, 0.5)
      orient(tip.clone().sub(joint), tangent)
      piece(talon, iron, 0, 0, 0, 3, joint.distanceTo(tip), 3)
    }
  }
  function render() {
    if (mode === 'intro') clock = time.value
    if (mode === 'play' && ambience) {
      const [left, right] = margins(p)
      ambience.update(
        sound.currentTime,
        1 - ease(Math.min(left, right, front - p.z) / 77),
        captive ? 1 : 1 - ease((root.distanceTo(p) - 155) / 550),
        clamp(vel.length() / 110),
        Math.cos(yaw) * T.MathUtils.clamp((left - right) / 50, -1, 1)
      )
    }
    for (let m of pools) m.count = 0
    const body = bodyAt()
    if (captive) directCamera()
    nearest = Infinity
    measuring = mode === 'play' && !captive
    for (let i = 0; i < 6; i++) limb(i, body)
    graspArm(body)
    measuring = false
    if (mode === 'play') tentacleGap = captive ? 0 : Math.max(0, body.distanceTo(p) - 105)
    base = body
    orient(V(0, 0, -1).applyQuaternion(bank), V(1, 0, 0).applyQuaternion(bank))
    piece(orb, dark, 0, 0, 0, 122, 109, 95)
    for (let s of [-1, 1]) {
      piece(orb, iron, s * 68, 22, 26, 54, 76, 60)
      for (let k = 0; k < 6; k++) piece(plate, dark, s * 66, 93, 6 + k * 7, 53, 9, 4)
      for (let k = 0; k < 3; k++) piece(lens, red, s * (33 + 16 * k), 104, -10 - k * 8, 7, 7, 5)
    }
    piece(tube, iron, 0, 102, 6, 38, 20, 38)
    piece(tube, dark, 0, 113, 6, 32, 8, 32)
    for (let k = 0; k < 14; k++) {
      let a = (k * tau) / 14
      piece(plate, lip, 34 * Math.sin(a), 113, 6 + 34 * Math.cos(a), 6, 6, 5, a)
      piece(lamp, red, 27 * Math.sin(a), 118, 6 + 27 * Math.cos(a), 1.6, 2, 1.6)
    }
    piece(iris, red, 0, 117, 6, 22, 8, 22)
    piece(lens, 0xffdb93, 0, 125, 6, 6, 2, 14)
    for (let m of pools) finish(m)
    let force = 0.021 * Math.exp(-9 * (age - shake))
    C.rotation.x += force * Math.sin(82 * (age - shake))
    if (age - hitAt < 0.65) {
      const hj = Math.exp(-8.5 * (age - hitAt))
      C.rotation.x += 0.058 * hj * Math.sin(74 * (age - hitAt))
      C.rotation.z += 0.046 * hj * Math.cos(61 * (age - hitAt))
    }
  }
  return {
    reset: resetHunt,
    tick,
    render,
    contact,
    animateCapture,
    captureFX,
    get captive() {
      return captive
    },
    get snare() {
      return snare
    },
    get feet() {
      return legs.map((l) => l.foot.clone())
    },
    get frontFeet() {
      return legs.slice(0, 2).map((l) => l.foot.z)
    },
    get attack() {
      return attack
    },
    set next(t) {
      next = t
    },
    set grabAt(t) {
      grabAt = t
    },
  }
}
let tentacleGap = Infinity
const crawler = makeCrawler()
// A single dynamic surface batch for the brine colony: mantle, forks and webbing.
const seaTentacles = (() => {
  const MAX_W = 24,
    N = 32,
    F = 16,
    TAU = 2 * Math.PI
  const clock = { value: 0 },
    flash = { value: 0 }
  const skin = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock, flash },
    vertexShader: `varying vec3 world,norm;varying vec2 flow;
   void main(){
    world=position;norm=normal;flow=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `varying vec3 world,norm;varying vec2 flow;
   uniform float clock,flash;
   void main(){
    vec3 V=normalize(cameraPosition-world);
    float d=length(cameraPosition-world);
    vec3 N=normalize(norm);
    if(dot(N,V)<0.)N=-N;
    float t=flow.y, a=flow.x*6.283185;
    float fold=sin(a*3.+t*6.-clock*.87)+.5*sin(a*5.-t*13.+clock);
    float fiber=sin(9.*a+2.1*fold+t*17.-clock*1.6);
    float wet=sin(t*17.-clock*2.2+fold);
    N=normalize(N+vec3(.036*fold,.017*fiber,.033*wet)* (1.-smoothstep(50.,260.,d)));
    float edge=pow(1.-abs(dot(N,V)),3.);
    vec3 R=reflect(-V,N);
    // Broad storm sky reflection and a broken narrow strip of light on the oil film.
    float broad=smoothstep(.03,.98,R.y+.12*fold);
    float strip=exp(-abs(R.y-.38-.1*R.x-.074*fold-.014*fiber)*31.);
    float seam=pow(max(0.,fiber),8.)*smoothstep(.25,1.,wet)*(.5+.5*sin(a*2.+t*8.));
    vec3 col=vec3(.002,.003,.005)+vec3(.068,.003,.004)*seam;
    col+=vec3(.048,.071,.10)*(broad*broad*.78+edge*.58);
    col+=vec3(.23,.31,.37)*strip*(.56+.38*wet+.34*edge);
    col+=vec3(.19,.27,.38)*flash*(.12+broad+strip);
    col=mix(col,vec3(.039,.061,.092),1.-exp(-.00136*d));
    gl_FragColor=vec4(col,1.);
   }`,
  })
  const geo = new T.BufferGeometry(),
    indices = [],
    uvs = []
  function grid(rows, cols, start, span) {
    const base = uvs.length / 2
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        uvs.push(j / cols, start + (span * i) / rows)
        if (i && j) {
          const k = base + i * (cols + 1) + j
          indices.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1)
        }
      }
  }
  for (let i = 0; i < MAX_W; i++) {
    grid(N, 14, 0, 1)
    for (let j = 0; j < 2; j++) {
      grid(F, 9, 0.34, 0.66)
      grid(8, 4, 0.34, 0.31)
      grid(10, 5, 0, 1)
    }
    grid(12, 10, 0, 1)
  }
  const attribute = () => new T.BufferAttribute(new Float32Array((uvs.length / 2) * 3), 3).setUsage(T.DynamicDrawUsage)
  const pos = attribute(),
    norm = attribute()
  geo.setIndex(indices)
  geo.setAttribute('position', pos)
  geo.setAttribute('normal', norm)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  const colony = new T.Mesh(geo, skin)
  colony.frustumCulled = false
  S.add(colony)
  const list = [],
    spine = Array.from({ length: N + 1 }, () => V()),
    branch = Array.from({ length: F + 1 }, () => V())
  const thread = Array.from({ length: 11 }, () => V()),
    rootLink = Array.from({ length: 13 }, () => V())
  const tangent = V(),
    side = V(),
    normal = V(),
    other = V(),
    tip = V(),
    delta = V(),
    across = V(),
    point = V()
  const smooth = (x) => T.MathUtils.smoothstep(x, 0, 1)
  let cursor = 0,
    grab = null,
    pullCd = 0
  function vertex(pt, n) {
    pos.setXYZ(cursor, pt.x, pt.y, pt.z)
    norm.setXYZ(cursor++, n.x, n.y, n.z)
  }
  // Transport a single frame down the curve so neighbouring rings share their edges.
  function tubeSkin(path, sides, radius, phase, axis, link = false) {
    const end = path.length - 1
    side.set(Math.cos(axis), 0, Math.sin(axis))
    for (let i = 0; i <= end; i++) {
      const f = i / end
      tangent.subVectors(path[Math.min(end, i + 1)], path[Math.max(0, i - 1)]).normalize()
      side.addScaledVector(tangent, -side.dot(tangent))
      if (side.lengthSq() < 0.0001) side.set(0, 1, 0).cross(tangent)
      side.normalize()
      other.crossVectors(tangent, side)
      const swell = 1 + 0.13 * Math.sin(f * 12 - phase) + 0.07 * Math.sin(f * 20 + phase * 0.7)
      const r =
        radius * swell * (link ? 1 - 0.61 * Math.sin(Math.PI * f) : Math.pow(1 - f, 1.03) * (1 - 0.3 * smooth(f * 4))) +
        0.018
      for (let j = 0; j <= sides; j++) {
        const a = (TAU * j) / sides,
          flute = Math.sin(3 * a + f * 5 - phase * 0.55)
        normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a))
        point.copy(path[i]).addScaledVector(normal, r * (1 + 0.115 * flute + 0.05 * Math.sin(5 * a - f * 9 + phase)))
        normal.addScaledVector(tangent, 0.1).normalize()
        vertex(point, normal)
      }
    }
  }
  function membrane(start, sag) {
    for (let i = 0; i <= 8; i++) {
      const a = spine[start + i],
        b = branch[i]
      across.subVectors(b, a)
      tangent.subVectors(spine[start + i + 1], spine[start + i - 1])
      normal.crossVectors(tangent, across).normalize()
      if (normal.lengthSq() < 0.01) normal.set(0, 1, 0)
      for (let j = 0; j <= 4; j++) {
        const u = j / 4
        point.copy(a).lerp(b, u)
        point.y -= 4 * u * (1 - u) * sag * Math.pow(i / 8, 3)
        vertex(point, normal)
      }
    }
  }
  function placeWorm(w) {
    for (let tries = 0; tries < 18; tries++) {
      const z = front - 80 + Math.random() * 145
      const cx = corridorCenter(z)
      const x = cx + (Math.random() - 0.5) * 460
      const wy = waterHeight({ x, z })
      if (wy < deckY + 20) continue
      let crowded = false
      for (const o of list)
        if (o !== w && o.active && Math.hypot(o.x - x, o.z - z) < 31) {
          crowded = true
          break
        }
      if (crowded) continue
      w.x = x
      w.z = z
      w.active = true
      w.rad = 10 + Math.random() * 7
      w.breach = 48 + Math.random() * 48
      w.arch = (Math.random() - 0.5) * 54
      w.archZ = (Math.random() - 0.5) * 48
      w.phase = Math.random() * 6.283
      w.freq = 1.02 + Math.random() * 0.68
      w.wy = wy
      w.born = age < 0.01 ? -2 : age
      w.released = -10
      w.recoil = V()
      w.momentum = V()
      w.lastTip = V(x, wy, z)
      return true
    }
    w.active = false
    return false
  }
  function reset() {
    list.length = 0
    pullCd = 0
    grab = null
    for (let i = 0; i < MAX_W; i++) {
      const w = { active: false }
      placeWorm(w)
      list.push(w)
    }
  }
  function release() {
    for (const w of grab.worms) {
      w.released = age
      w.recoil.copy(w.lastTip)
      w.momentum.copy(grab.target).sub(w).setY(0).clampLength(0, 14)
    }
    grab = null
  }
  function cancelPull() {
    if (grab?.phase === 'drag') release()
  }
  function tick(dt) {
    for (const w of list) {
      if (grab?.worms.includes(w)) continue
      if (!w.active || w.z > front + 105 || w.z < front - 125) {
        placeWorm(w)
        continue
      }
      w.wy = waterHeight(w)
      if (w.wy < deckY + 16) {
        w.active = false
        continue
      }
      if (
        !grab &&
        age >= pullCd &&
        age - w.born > 0.6 &&
        waterHeight(p) >= deckY + 14 &&
        Math.hypot(p.x - w.x, p.z - w.z) < 46 &&
        p.y <= w.wy + w.breach + 20 &&
        p.y >= deckY
      ) {
        const worms = [w]
        for (const o of list)
          if (o !== w && o.active && worms.length < 3 && Math.hypot(o.x - p.x, o.z - p.z) < 78) worms.push(o)
        grab = { worms, start: age, target: p.clone(), wind: 0.29, lunge: 0.46, drag: 0.42, phase: 'wind', rem: 18 }
        pullCd = age + 5.2
        sfx?.grab(false)
      }
    }
    if (!grab) return
    if (mode !== 'play' || crawler.captive) {
      release()
      return
    }
    const t = age - grab.start
    if (t < grab.wind) {
      grab.target.copy(p)
      return
    }
    if (t < grab.lunge) {
      grab.phase = 'lunge'
      return
    }
    if (grab.phase !== 'drag') {
      if (grab.target.distanceTo(p) > 18) {
        release()
        return
      }
      grab.phase = 'drag'
      if (hook?.hit) releaseGrip()
      hitAt = age
      vel.y = Math.min(vel.y, -48)
      sfx?.grab(true)
    }
    if (t >= grab.lunge + grab.drag) {
      release()
      return
    }
    const down = Math.min(grab.rem, (18 * dt) / grab.drag)
    p.y = Math.max(deckY + 1.8, p.y - down)
    vel.y = Math.min(vel.y, -42)
    grab.rem -= down
  }
  function render() {
    clock.value = age
    flash.value = strikeLight.value
    cursor = 0
    for (const w of list) {
      if (!w.active) continue
      const isGrab = grab?.worms.includes(w),
        phase = age * w.freq + w.phase
      const growth = smooth((age - w.born) / 0.85) * smooth((w.wy - deckY - 16) / 9)
      const axis = w.phase + 0.42 * Math.sin(phase * 0.51),
        x = Math.cos(axis),
        z = Math.sin(axis)
      const r = w.rad * (0.72 + 0.28 * growth),
        base = w.wy - r * 1.35
      const lean = 0.38 * smooth(1 - Math.hypot(w.x - p.x, w.z - p.z) / 145)
      const t = isGrab ? age - grab.start : 0
      const lash = isGrab ? smooth((t - grab.wind) / (grab.lunge - grab.wind)) : 0
      const coil = isGrab ? smooth(t / grab.wind) * (1 - lash) : 0
      const recover = smooth((age - w.released) / 0.85)
      const pulse = Math.sin(phase * 0.85) * 0.13 + Math.sin(phase * 0.37) * 0.11
      tip.set(
        w.x + w.arch + 12 * Math.sin(phase),
        w.wy + w.breach * (0.82 + pulse),
        w.z + w.archZ + 14 * Math.cos(phase * 0.79)
      )
      tip.x += (p.x - tip.x) * lean
      tip.z += (p.z - tip.z) * lean
      tip.y -= coil * 18
      if (isGrab) {
        delta.set(w.x - grab.target.x, 0, w.z - grab.target.z).normalize()
        tip.addScaledVector(delta, coil * 13)
        tip.lerp(grab.phase === 'drag' ? p : grab.target, lash)
        tip.y -= lash * 1.5
      } else if (recover < 1) {
        tip.lerp(w.recoil, 1 - recover).addScaledVector(w.momentum, Math.sin(6 * recover) * (1 - recover))
        tip.y -= 17 * Math.sin(Math.PI * recover)
      }
      tip.y = base + (tip.y - base) * growth
      w.lastTip.copy(tip)
      const bend = (1 - 0.79 * (isGrab ? lash : 1 - recover)) * (1 + coil * 0.6) * growth
      for (let i = 0; i <= N; i++) {
        const f = i / N,
          arc = Math.sin(Math.PI * f) * bend
        const bow = arc * (14 + 7 * Math.sin(phase - f * 4)),
          curl = arc * (9 * Math.cos(f * 6 - phase * 0.86) + 6 * Math.sin(f * 10 - phase))
        spine[i].set(
          w.x + (tip.x - w.x) * f + x * bow - z * curl,
          base + (tip.y - base) * f + arc * (7 + 9 * smooth((f - 0.6) * 3)) + lash * 13 * Math.sin(Math.PI * f),
          w.z + (tip.z - w.z) * f + z * bow + x * curl
        )
      }
      tubeSkin(spine, 14, r * (1 + 0.17 * coil), phase, axis)
      for (let j = 0; j < 2; j++) {
        const start = j ? 14 : 8,
          sign = j ? 1 : -1,
          spread = (j ? 14 : 23) * (1 - 0.66 * lash) * growth
        for (let i = 0; i <= F; i++) {
          const f = i / F,
            index = start + i
          const reach = sign * spread * smooth(f * 1.65) * (0.93 + 0.27 * Math.sin(phase + f * 4 + j))
          const twist = spread * 0.52 * Math.sin(phase * 1.25 - f * 5) * f
          branch[i].copy(spine[index])
          branch[i].x += x * twist - z * reach
          branch[i].z += z * twist + x * reach
          branch[i].y += growth * f * (8 * Math.sin(phase * 0.85 + j + f * 3) + 5)
        }
        tubeSkin(branch, 9, r * (j ? 0.28 : 0.42), phase + j, axis)
        membrane(start, spread * 0.51)
        // A thin neck of fluid stretches below the separated fork.
        for (let k = 0; k <= 10; k++) {
          const u = k / 10
          thread[k].copy(spine[start + 12]).lerp(branch[13], u)
          thread[k].y -= 4 * u * (1 - u) * spread * (0.34 + 0.16 * Math.sin(phase))
        }
        tubeSkin(thread, 5, r * (0.045 + 0.018 * Math.sin(phase * 1.4)), phase, axis, true)
      }
      // Low, broad connections let neighbouring stalks share a heaving base.
      let near = null,
        limit = 84
      for (const o of list) {
        if (!o.active || o.x <= w.x) continue
        const gap = Math.hypot(w.x - o.x, w.z - o.z)
        if (gap < limit) {
          limit = gap
          near = o
        }
      }
      const end = near || w,
        depth = near ? Math.min(growth, smooth((age - end.born) / 0.85)) : growth
      for (let k = 0; k <= 12; k++) {
        const u = k / 12,
          arch = Math.sin(Math.PI * u)
        rootLink[k].set(
          w.x + (end.x - w.x) * u + (near ? 6 * arch * x : 24 * u * x),
          w.wy + (end.wy - w.wy) * u - 5 + (near ? arch * (9 + 5 * Math.sin(phase)) : -20 * u) - 22 * (1 - depth),
          w.z + (end.z - w.z) * u + (near ? 6 * arch * z : 24 * u * z)
        )
      }
      tubeSkin(rootLink, 10, r * 0.87, phase, axis, true)
    }
    geo.setDrawRange(0, Math.round((cursor / (uvs.length / 2)) * indices.length))
    pos.needsUpdate = norm.needsUpdate = true
  }
  const pullAlpha = () =>
    grab && grab.phase === 'drag'
      ? Math.sin(T.MathUtils.clamp((age - grab.start - grab.lunge) / grab.drag, 0, 1) * Math.PI)
      : 0
  return { reset, tick, render, cancelPull, pullAlpha }
})()
function reset() {
  signOffset = (signOffset + 1) % signFaces.length
  strikeFrames = 0
  strikeLight.value = 0
  playingThunder?.stop()
  nextBolt = 4 + Math.random() * 5
  boltAt = -10
  thunderAt = Infinity
  stormDistance = 1
  jumpsLeft = 2
  coasting = false
  horizonCell = ''
  horizonCache.clear()
  remnants.clear()
  exposed.clear()
  drops.length = 0
  grappleSigns.clear()
  paving.clear()
  sunk.clear()
  erosionAt = 0
  course = makeCourse()
  horizonCache.clear()
  horizonCell = ''
  aperture = 1
  furthestZ = spawn.z
  openingSlope = Math.tan((24 * Math.PI) / 180)
  flight = 0
  front = initialRear
  bits.count = 0
  wetLeft = null
  wetPause = 0
  wetPauseUsed = false
  surgeEnd = 0
  nextSurgeDist = 1000
  surgeCount = 0
  stumbleUntil = 0
  hitAt = -10
  if (typeof resetBoardRun === 'function') resetBoardRun()
  p.copy(spawn)
  vel.setScalar(0)
  hover = age = 0
  dead = new Set()
  particles = []
  cell = hook = null
  yaw = 0
  pitch = 0.015
  city()
  erode()
  crawler.reset()
  seaTentacles.reset()
}
function erased(b) {
  return b.h <= 0 || dead.has(b.id) || b.b.min.z > front + 195
}
ground.visible = false
const slabs = batch(new T.MeshLambertMaterial(), 5400),
  sparks = batch(new T.MeshBasicMaterial(), 5000)
const broken = batch(new T.MeshLambertMaterial(), 12000)
// Sample the untouched scene once so overlapping slabs form a single silhouette.
const backdrop = { value: new T.FramebufferTexture(W, H) },
  viewport = { value: new T.Vector2(W, H) }
const shadowMat = new T.ShaderMaterial({
  uniforms: { backdrop, viewport },
  vertexShader: `varying float opacity;
 void main(){
 opacity=instanceColor.r;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
  fragmentShader: `varying float opacity;uniform sampler2D backdrop;uniform vec2 viewport;
 void main(){
 vec3 behind=texture2D(backdrop,gl_FragCoord.xy/viewport).rgb;
 gl_FragColor=vec4(mix(behind,vec3(0.),opacity),1.);
 }`,
})
const solidTowers = batch([wall, wall, roof, wall, wall, wall], 2500),
  solidRibs = batch(ribs.material, 45000),
  solidTrim = batch(new T.MeshBasicMaterial(), 2500)
solidTowers.count = solidRibs.count = solidTrim.count = 0
bits.material = shadowMat
bits.layers.set(1)
bits.setColorAt(0, new T.Color(0))
bits.count = 0
const fadeInk = new T.Color()
const partMatrix = new T.Matrix4(),
  pieceMatrix = new T.Matrix4(),
  invMatrix = new T.Matrix4(),
  localRay = new T.Ray(),
  localBox = new T.Box3(),
  tmpV = V()
function poseBand(a, s, t) {
  // Whole building tilts cleanly along the surge and sinks smoothly down through the ground (no shattering).
  let h = s.cy - deckY
  let rot = Math.min(1.18, a.rate * t * t)
  let sink = 5.2 * t * t
  let lateral = h * Math.sin(rot)
  let y = deckY + h * Math.cos(rot) - sink
  let center = V(a.b.x, y, a.b.z).addScaledVector(a.dir, lateral)
  s.rot = rot
  s.matrix.makeRotationAxis(a.axis, rot)
  s.matrix.setPosition(center)
  s.center.copy(center)
}
function renderFailures() {
  solidTowers.count = solidRibs.count = solidTrim.count = 0
  for (let [id, a] of remnants) {
    let t = age - a.start,
      b = a.b,
      remaining = false
    for (let s of a.parts) {
      poseBand(a, s, t)
      let x = s.center.x,
        y = s.center.y,
        z = s.center.z
      // Keep rendering and collision on the same lifetime, including submerged roofs.
      const e = s.matrix.elements
      const top = y + 0.5 * (Math.abs(e[1]) * s.size.x + Math.abs(e[5]) * s.size.y + Math.abs(e[9]) * s.size.z)
      if (top < -40) continue
      remaining = true
      if (solidTowers.count < 2495) {
        partMatrix.copy(s.matrix).scale(s.size)
        solidTowers.setMatrixAt(solidTowers.count++, partMatrix)
      }
      for (let detail of s.towerDetails) {
        if (solidTowers.count >= 2495) break
        partMatrix.multiplyMatrices(s.matrix, detail.local)
        solidTowers.setMatrixAt(solidTowers.count++, partMatrix)
      }
      for (let detail of s.ribDetails) {
        if (solidRibs.count >= 44990) break
        partMatrix.multiplyMatrices(s.matrix, detail.local)
        solidRibs.setMatrixAt(solidRibs.count, partMatrix)
        solidRibs.setColorAt(solidRibs.count++, detail.color)
      }
      for (let detail of s.trimDetails) {
        if (solidTrim.count >= 2495) break
        partMatrix.multiplyMatrices(s.matrix, detail.local)
        solidTrim.setMatrixAt(solidTrim.count, partMatrix)
        solidTrim.setColorAt(solidTrim.count++, detail.color)
      }
      if (!s.hit && t > 0.15 && y - s.size.y * 0.5 <= waterHeight(s.center)) {
        s.hit = true
        for (let k = -2; k <= 2; k++) burst(x + k * b.w * 0.19, waterHeight(s.center), z, b.w * 0.5)
      }
    }
    if (!remaining) remnants.delete(id)
  }
  finish(solidTowers)
  finish(solidRibs)
  finish(solidTrim)
}
function brokenRoof(a, x, z, t) {
  let s = a.parts[a.parts.length - 1]
  poseBand(a, s, t)
  if (s.rot > 1.02) return -Infinity
  let e = s.matrix.elements,
    dx = x - s.center.x,
    dz = z - s.center.z
  if (Math.abs(dx) > s.radius || Math.abs(dz) > s.radius) return -Infinity
  let dy = (s.size.y * 0.5 - dx * e[4] - dz * e[6]) / e[5]
  if (
    Math.abs(dx * e[0] + dy * e[1] + dz * e[2]) > a.b.w / 2 ||
    Math.abs(dx * e[8] + dy * e[9] + dz * e[10]) > a.b.d / 2
  )
    return -Infinity
  return s.center.y + dy
}
function fissure(q) {
  let seed = q.x * 3 + q.z * 17
  for (let side = 0; side < 2; side++) {
    let x = q.x + q.w * (side - 0.5),
      z = q.z + q.d * (0.5 - side)
    for (let i = 1; i <= 10; i++) {
      let offset = i === 10 ? 0 : (hash(seed, i, side) - 0.5) * 0.62
      let X = q.x + (side ? q.w * 0.5 + offset : q.w * (i / 10 - 0.5))
      let Z = q.z + (side ? q.d * (i / 10 - 0.5) : q.d * 0.5 + offset)
      if (sparks.count >= 4800) return
      dummy.position.set((x + X) * 0.5, q.y + q.h * 0.5 + 0.014, (z + Z) * 0.5)
      dummy.rotation.set(0, Math.atan2(z - Z, X - x), 0)
      dummy.scale.set(Math.hypot(X - x, Z - z) + 0.028, 0.026, 0.03 + 0.055 * hash(i, seed, 0))
      dummy.updateMatrix()
      sparks.setColorAt(sparks.count, new T.Color(i % 4 ? 0x07101b : 0x97bbce))
      sparks.setMatrixAt(sparks.count++, dummy.matrix)
      if (i === 3 || i === 7) {
        let a = hash(seed, i, side) * 1.5 + 0.52
        dummy.rotation.set(0, a, 0)
        dummy.scale.set(0.94, 0.021, 0.026)
        dummy.position.set(X + 0.46 * Math.cos(a), q.y + q.h * 0.5 + 0.014, Z - 0.46 * Math.sin(a))
        dummy.updateMatrix()
        sparks.setColorAt(sparks.count, new T.Color(0x111c25))
        sparks.setMatrixAt(sparks.count++, dummy.matrix)
      }
      x = X
      z = Z
    }
  }
}
const drops = [],
  sprayGeo = new T.BufferGeometry()
const dropPos = new T.BufferAttribute(new Float32Array(4200 * 3), 3)
sprayGeo.setAttribute('position', dropPos)
let plume = new T.Points(
  sprayGeo,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(182./max(1.,-p.z),1.,10.);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `void main(){float a=1.-smoothstep(.13,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.66,.88,1.,a*.76);}`,
  })
)
plume.frustumCulled = false
S.add(plume)
function burst(x, y, z, w) {
  if (drops.length > 4100) return
  for (let i = 0; i < Math.min(68, w * 6); i++) {
    let a = Math.random() * Math.PI * 2,
      s = 2 + Math.random() * 7
    drops.push({
      x,
      y,
      z,
      dx: Math.sin(a) * s,
      dz: Math.cos(a) * s - 3,
      dy: 4 + Math.random() * Math.min(13, w * 2),
      start: age,
    })
  }
}
function updateDrops() {
  let n = 0
  for (let i = drops.length - 1; i >= 0; i--) {
    let d = drops[i],
      t = age - d.start
    if (t > d.dy / 14) {
      drops[i] = drops[drops.length - 1]
      drops.pop()
      continue
    }
    dropPos.setXYZ(n++, d.x + t * d.dx, d.y + t * d.dy - t * t * 14, d.z + t * d.dz)
  }
  sprayGeo.setDrawRange(0, n)
  dropPos.needsUpdate = true
}
function floodVisual() {
  bits.count = slabs.count = sparks.count = broken.count = 0
  renderFailures()
  const highCam = C.position.y - deckY > 65
  for (let q of paving.values()) {
    if (q.birth !== Infinity) continue
    put(slabs, q.x, q.y, q.z, 7.96, 0.8, 7.96, q.color)
    if (!highCam && Math.abs(q.x) === 24) put(slabs, q.x, q.y + 0.43, q.z, 0.18, 0.04, 4, 0xc1ad82)
  }
  for (let q of particles) {
    let u = Math.max(0, (age - q.birth) / q.life)
    if (u >= 1) continue
    if (!q.tiled && q.birth > age) continue
    let dt = Math.max(0, age - q.birth),
      rot = q.spin * u
    let dx = q.dx,
      dz = q.dz
    let x = q.x + dx * dt,
      z = q.z + dz * dt
    let y = q.y + q.lift * dt - 11.7 * dt * dt
    let k = 1 - u * u * 0.36
    // Slabs drop under gravity, then bob, roll with the current and sink.
    if (dt > 0 && y < deckY + rise + 12 && q.y >= deckY - 1) {
      let level = waterHeight({ x, z })
      if (y < level) {
        let drift = Math.min(dt, (level - y) / Math.max(6, 23.4 * dt - q.lift))
        x += q.flowX * drift
        z += q.flowZ * drift
        if (q.hot) continue
        y = level + Math.sin(5 * dt + q.spin) * 0.33 - Math.max(0, drift - 0.25) * 3.6 - q.h * 0.22
        rot *= 0.48
        if (!q.splashed && Math.abs(x - p.x) < 165 && Math.abs(z - p.z) < 165) {
          q.splashed = true
          burst(x, level, z, q.w)
        }
      }
    }
    if (q.tiled && u === 0) {
      put(slabs, x, y, z, q.w, q.h, q.d, q.color)
      // Fresh cracks appear before a slab is carried away.
      if (q.birth - age < 0.74) fissure(q)
      continue
    }
    if (q.collapseStart !== undefined) {
      let alpha = collapseOpacity(age - q.collapseStart)
      if (alpha > 0 && bits.count < 6000) put(bits, x, y, z, q.w * k, q.h * k, q.d * k, fadeInk.setScalar(alpha), rot)
    } else if (q.hot) {
      if (u > 0 && sparks.count < 4900) put(sparks, x, y, z, 0.11 * k, 0.18 * k, 0.88 * k, q.color, rot)
    } else if (broken.count < 11990) {
      put(broken, x, y, z, q.w * k, q.h * k, q.d * k, q.color, rot)
    }
  }
  for (let m of [bits, slabs, sparks, broken]) finish(m)
  updateDrops()
}
function splinter(x, y, z, w, h, d, dir, birth, color, tiled = false) {
  let r = Math.random(),
    lift = y <= deckY + 1 ? 6 + r * 5 : 1 + r * 3
  let q = {
    x,
    y,
    z,
    w,
    h,
    d,
    dx: dir.x * 2 + (r - 0.5) * 6,
    dz: dir.z * 2 + (Math.random() - 0.5) * 6,
    flowX: dir.x * 11,
    flowZ: dir.z * 11,
    lift,
    spin: (r - 0.5) * 8,
    birth,
    life: Math.sqrt(Math.max(y - deckY, 0) / 11.7) + 2.8 + r,
    color,
    tiled,
  }
  if (tiled) q.box = new T.Box3().setFromCenterAndSize(V(x, y, z), V(w, h, d))
  particles.push(q)
  return q
}
function spray(x, y, z, dir, start, n, collapseStart) {
  for (let m = 0; m < n; m++) {
    let v = dir
      .clone()
      .multiplyScalar(0.84)
      .add(V(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5))
    let s = 0.2 + Math.random() * 1.1
    let q = splinter(
      x + (Math.random() - 0.5) * 5,
      y,
      z + (Math.random() - 0.5) * 6,
      s,
      0.4 * s,
      1.6 * s,
      v,
      start + Math.random() * 0.37,
      m % 3 ? 0xa6dcea : 0x4a4350
    )
    q.collapseStart = collapseStart
    q.hot = collapseStart === undefined && m % 3 !== 0
    q.spin *= 2
    q.life *= 0.49
  }
}
function crumble(b, dir, distance) {
  let axis = V(dir.z, 0, -dir.x).normalize()
  let a = { b, axis, dir: dir.clone().normalize(), start: age, rate: 0.062 + 0.022 * hash(b.i, b.j, 18), parts: [] }
  let size = V(b.w, b.h, b.d),
    cy = b.h * 0.5
  let s = {
    lo: 0,
    hi: b.h,
    cy,
    size,
    radius: size.length() * 0.5,
    center: V(b.x, cy, b.z),
    matrix: new T.Matrix4(),
    rot: 0,
    towerDetails: [],
    ribDetails: [],
    trimDetails: [],
  }
  poseBand(a, s, 0)
  a.parts.push(s)
  const offset = V(-b.x, -cy, -b.z)
  s.targets = (balconies.get(b.id) || []).map((box) => box.clone().translate(offset))
  // Snapshot the whole intact building (main tower, extensions, facade ribs, trim) as one rigid sinking body.
  const snapWhole = (mesh, span, targetList, hasColor) => {
    if (!span) return
    for (let i = span[0]; i < span[1]; i++) {
      mesh.getMatrixAt(i, partMatrix)
      let e = partMatrix.elements,
        dx = e[12] - b.x,
        dy = e[13] - cy,
        dz = e[14] - b.z
      let sx = e[0],
        sy = e[5],
        sz = e[10]
      let local = new T.Matrix4().makeScale(sx, sy, sz)
      local.setPosition(dx, dy, dz)
      s.radius = Math.max(s.radius, Math.hypot(dx, dy, dz) + Math.hypot(sx, sy, sz) * 0.5)
      if (hasColor) {
        let col = new T.Color(0xffffff)
        if (mesh.instanceColor) mesh.getColorAt(i, col)
        targetList.push({ local, color: col })
      } else {
        targetList.push({ local })
      }
    }
  }
  snapWhole(ribs, facadeRanges.get(b.id), s.ribDetails, true)
  snapWhole(towers, towerRanges.get(b.id), s.towerDetails, false)
  snapWhole(trim, trimRanges.get(b.id), s.trimDetails, true)
  // If the player's hook is currently anchored on this building, preserve it as a local attachment point.
  if (hook?.hit && hook.id === b.id && !hook.localPos) {
    invMatrix.copy(s.matrix).invert()
    hook.localPos = hook.pos.clone().applyMatrix4(invMatrix)
  }
  remnants.set(b.id, a)
}
function releaseGrip() {
  if (hook?.hit) coasting = true
  hook = null
  hover = 0
}
function street() {
  const j0 = Math.round(p.z / 8),
    i0 = Math.round(p.x / 8)
  for (let [key, q] of paving) if (Math.abs(q.z - p.z) > 236 || Math.abs(q.x - p.x) > 235) paving.delete(key)
  for (let j = j0 - 27; j <= j0 + 18; j++) {
    let z = j * 8
    for (let i = i0 - 23; i <= i0 + 23; i++) {
      let id = i + ',' + j
      if (!paving.has(id))
        paving.set(id, {
          x: i * 8,
          y: deckY - 0.4,
          z,
          birth: Infinity,
          color: hash(i, j, 42) > 0.5 ? 0x363d4a : 0x41434d,
        })
    }
  }
}
function erode() {
  street()
  let dirty = false
  for (let b of blocks) {
    if (dead.has(b.id) || Math.abs(b.z - p.z) > 465 || Math.abs(b.x - p.x) > 430) continue
    let [l, r, back] = margins(b)
    // Require sustained water contact at the foundation before the tower fails.
    let side = Math.min(l, r) - b.w * 0.5,
      rearEdge = back - b.d * 0.5
    let nearest = Math.min(side, rearEdge)
    if (nearest > 0) {
      exposed.delete(b.id)
      continue
    }
    if (!exposed.has(b.id)) exposed.set(b.id, age)
    let elapsed = age - exposed.get(b.id)
    if (elapsed < 3.2 - baseDiff() * 1.1 - surgeLevel() * 0.6 + hash(b.i, b.j, 29) * 1.8) continue
    dead.add(b.id)
    exposed.delete(b.id)
    dirty = true
    let distance = Math.hypot(b.z - p.z, b.x - p.x)
    if ((distance < 475 && b.h > deckY) || hook?.id === b.id) {
      let dir = currentAt(b)
      crumble(b, dir, distance)
    }
  }
  if (dirty) rebuild()
  particles = particles.filter((q) => age < q.birth + q.life)
}
function storm(dt) {
  // Count new forward ground only. Strafing and jumps do not buy space.
  let gain = Math.max(0, furthestZ - p.z)
  furthestZ = Math.min(furthestZ, p.z)
  // Trigger cyclic 14s Tidal Surges every ~1100m
  if (runDist() >= nextSurgeDist) {
    surgeCount++
    surgeEnd = age + 14
    nextSurgeDist += 1100
    nextBolt = Math.min(nextBolt, age + 0.4)
  }
  const d = baseDiff(),
    sv = surgeLevel(),
    breathe = inBreather()
  let floor = gain > 1e-8 ? Math.min(runMinimum, aperture + gain * 0.005) : 0
  const closeRate = closingTime * (1 - d * 0.28 - sv * 0.22)
  aperture = Math.min(1, Math.max(floor, aperture - dt / Math.max(8, closeRate) + (gain * (1 - aperture)) / 95))
  const maxAngle = 24 - d * 6.5 - sv * 3.0
  openingSlope = Math.tan((maxAngle * aperture * Math.PI) / 180)
  // Escalating wave chase + cyclic Surge bursts + 5.5s breather recovery
  const speedNow = 9.5 + Math.min(13, age * 0.155) + d * 24 + sv * (14 + d * 8) - (breathe ? 6 : 0)
  let chase = front - dt * Math.max(8, speedNow)
  const rearBuf = (148 - d * 54 - sv * 26 + (breathe ? 18 : 0)) * aperture
  front = Math.min(front, p.z + 222, Math.max(chase, p.z + Math.max(44, rearBuf)))
  if (age >= erosionAt) {
    erode()
    erosionAt = age + 0.12
  }
}
function checkFlood(dt) {
  // Breath only resets when the player actually breaches above the water surface.
  if (p.y > waterHeight(p) + 0.7) {
    wetLeft = null
    wetPause = 0
    wetPauseUsed = false
    return
  }
  if (wetLeft === null) {
    wetLeft = 1.3
    wetPause = 0
    wetPauseUsed = false
  }
  if (hook?.hit) {
    if (!wetPauseUsed) {
      wetPause = 1.3
      wetPauseUsed = true
    }
    if (wetPause > 0) wetPause = Math.max(0, wetPause - dt)
    else wetLeft -= dt * 0.08
  } else {
    wetLeft -= dt
  }
  if (wetLeft <= 0) panel('lost')
}
reset()
function fire() {
  if (mode !== 'play' || crawler.captive) return
  if (hook?.hit) releaseGrip()
  seaTentacles.cancelPull()
  fired = performance.now() / 1000
  hook = { pos: p.clone(), dir: C.getWorldDirection(V()), hit: false }
  sfx?.fire()
}
function shoot(dt) {
  let { pos, dir } = hook,
    ray = new T.Ray(pos, dir),
    range = 410 * dt,
    nearest = range,
    hit = null
  function test(q, id, tile, bldg) {
    if (q && q.distanceTo(pos) <= nearest) {
      nearest = q.distanceTo(pos)
      hit = { q, id, tile, bldg }
    }
  }
  if (dir.y < 0 && pos.y >= deckY) {
    let a = ray.at((deckY - pos.y) / dir.y, V()),
      tile = floorAt(a)
    if (intact(tile)) test(a, 'ground', tile)
  }
  let i = Math.round(pos.x / 55),
    j = Math.round(pos.z / 55)
  for (let a = i - 2; a <= i + 2; a++)
    for (let b = j - 2; b <= j + 2; b++) {
      let o = building(a, b)
      if (!erased(o)) {
        test(ray.intersectBox(o.b, V()), o.id, null, o)
        const slabs = balconies.get(o.id)
        if (slabs) {
          for (let slab of slabs) test(ray.intersectBox(slab, V()), o.id, null, o)
        } else if (o.type === 'monolith') {
          // Even far-away monoliths not yet in balconies have full upper-tier & buttress grapple hitboxes!
          let bw = Math.min(52, o.w + 6),
            bd = Math.min(52, o.d + 6)
          test(
            ray.intersectBox(
              new T.Box3(V(o.x - bw / 2, deckY, o.z - bd / 2), V(o.x + bw / 2, deckY + 150, o.z + bd / 2)),
              V()
            ),
            o.id,
            null,
            o
          )
          let cy = o.h,
            cw = o.w,
            cd = o.d
          for (let tier = 0; tier < 4; tier++) {
            cw *= 0.74
            cd *= 0.74
            let th = 52 + tier * 10 + hash(o.i + tier, o.j, 185) * 18
            test(
              ray.intersectBox(
                new T.Box3(V(o.x - cw / 2, cy, o.z - cd / 2), V(o.x + cw / 2, cy + th, o.z + cd / 2)),
                V()
              ),
              o.id,
              null,
              o
            )
            cy += th
          }
        }
      }
    }
  // Allow grappling onto tilting buildings throughout their descent.
  for (let a of remnants.values()) {
    let t = age - a.start
    let s = a.parts[0]
    poseBand(a, s, t)
    if (pos.distanceTo(s.center) > s.radius + range) continue
    invMatrix.copy(s.matrix).invert()
    localRay.copy(ray).applyMatrix4(invMatrix)
    localBox.setFromCenterAndSize(tmpV.set(0, 0, 0), s.size)
    let q = localRay.intersectBox(localBox, V())
    if (q) {
      let wq = q.clone().applyMatrix4(s.matrix)
      if (wq.distanceTo(pos) <= nearest) {
        nearest = wq.distanceTo(pos)
        hit = { q: wq, id: a.b.id, tile: null, localPos: q }
      }
    }
    for (let box of s.targets) {
      let q2 = localRay.intersectBox(box, V())
      if (q2) {
        let wq2 = q2.clone().applyMatrix4(s.matrix)
        if (wq2.distanceTo(pos) <= nearest) {
          nearest = wq2.distanceTo(pos)
          hit = { q: wq2, id: a.b.id, tile: null, localPos: q2 }
        }
      }
    }
  }

  // Allow grappling onto all 3D billboards (standing or falling)!
  for (const s of signs) {
    const a = remnants.get(s.b.id)
    if (a) {
      const t = age - a.start
      const p0 = a.parts[0]
      poseBand(a, p0, t)
      if (pos.distanceTo(p0.center) > p0.radius + s.w + range) continue
      invMatrix.copy(p0.matrix).invert()
      localRay.copy(ray).applyMatrix4(invMatrix)
      const q = localRay.intersectBox(s.localBox, V())
      if (q) {
        const wq = q.clone().applyMatrix4(p0.matrix)
        if (wq.distanceTo(pos) <= nearest) {
          nearest = wq.distanceTo(pos)
          hit = { q: wq, id: s.b.id, tile: null, localPos: q }
        }
      }
    } else if (!dead.has(s.b.id) && s.box) {
      test(ray.intersectBox(s.box, V()), s.b.id)
    }
  }

  if (hit) {
    pos.copy(hit.q)
    hook.hit = true
    hook.id = hit.id
    hook.tile = hit.tile
    hook.localPos = hit.localPos || null
    pos.y = Math.max(1.8, pos.y)
    if (hit.bldg && !hit.localPos && p.distanceTo(pos) >= 150) maybeSpawnHookAd(hit.bldg, pos)
    jumpsLeft = 2
  } else pos.addScaledVector(dir, range)
}
function step(dt) {
  if (mode !== 'play') return
  if (crawler.captive) {
    crawler.animateCapture(dt)
    return
  }
  age += dt
  storm(dt)
  crawler.tick(dt)
  seaTentacles.tick(dt)
  if (mode !== 'play' || crawler.captive) return
  if (hook && !hook.hit) shoot(dt)
  if (hook) {
    let rem = remnants.get(hook.id)
    if (rem && hook.localPos) {
      let s = rem.parts[0]
      poseBand(rem, s, age - rem.start)
      hook.pos.copy(hook.localPos).applyMatrix4(s.matrix)
    } else if (dead.has(hook.id) || (hook.tile && !intact(hook.tile))) {
      releaseGrip()
    }
  }
  let pull = hook?.hit,
    old = p.clone()
  let incoming
  if (pull) {
    coasting = false
    let d = hook.pos.clone().sub(p),
      n = d.length()
    // Roof and balcony contacts constrain movement, but only proximity finishes a pull.
    let stop = d.y < -0.7 * n ? 1.81 : 1.05
    let slowMul = age < stumbleUntil ? 0.5 : 1
    let rate = (boosting() ? 150 : 106) * slowMul
    // Shorten only the final displacement, retaining the approach velocity.
    incoming = d.normalize().multiplyScalar(rate)
    vel.copy(incoming).multiplyScalar(Math.min(1, Math.max(0, n - stop) / (rate * dt)))
    hook.stop = stop
  } else {
    let inW = p.y <= waterHeight(p) + 0.7
    let slowMul = (age < stumbleUntil ? 0.5 : 1) * (inW ? 0.32 : 1)
    let move = V(+!!keys.KeyD - !!keys.KeyA + joy.x, 0, +!!keys.KeyS - !!keys.KeyW + joy.y)
    if (boosting() && !move.lengthSq()) move.z = -1
    if (move.lengthSq() > 1) move.normalize()
    move.applyAxisAngle(V(0, 1, 0), yaw).multiplyScalar((boosting() ? 39 : 15) * slowMul)
    if (vel.y <= 0 && supportedAt(p)) coasting = false
    if (vel.y <= 0) hover -= dt
    if (coasting) {
      let drag = move.lengthSq() ? (boosting() ? 3.6 : 2.1) : 0.86
      let blend = 1 - Math.exp(-drag * dt)
      vel.x += (move.x - vel.x) * blend
      vel.z += (move.z - vel.z) * blend
    } else {
      vel.x = move.x
      vel.z = move.z
    }
    // Underwater surge undertow: drags submerged players backward (+Z into the tsunami) and downward!
    if (inW) {
      const depth = Math.max(0, waterHeight(p) - p.y)
      const undertow = 14 + Math.min(24, depth * 0.9)
      vel.z += (undertow - vel.z) * (1 - Math.exp(-3.2 * dt))
      vel.y -= Math.min(18, 5 + depth * 0.45) * dt
    }
    if (hover > 0 && vel.y <= 0) vel.y = hover > 0.22 ? -1.8 : -7.5
    else vel.y = vel.y < -95 ? -95 + (vel.y + 95) * Math.exp(-2 * dt) : Math.max(-95, vel.y - jumpGravity * dt)
  }
  for (let k of ['y', 'x', 'z']) {
    p[k] += vel[k] * dt
    if (k === 'y' && vel.y < 0) {
      function land(top) {
        if (old.y >= top && p.y < top) {
          p.y = top
          vel.y = 0
        }
      }
      if (intact(floorAt(p))) land(deckY + 1.8)
      for (let a of remnants.values()) {
        if (Math.abs(p.x - a.b.x) > a.b.w + 60 || Math.abs(p.z - a.b.z) > a.b.d + 60) continue
        let t = age - a.start,
          now = brokenRoof(a, p.x, p.z, t) + 1.8
        if (!Number.isFinite(now)) continue
        let prev = brokenRoof(a, old.x, old.z, Math.max(0, t - dt)) + 1.8
        if (Math.abs(old.y - prev) < 0.05) {
          p.y = now
          vel.y = 0
        } else land(now)
      }
    }
    for (let o of blocks) {
      if (erased(o) || Math.abs(p.x - o.x) > o.w / 2 + 2.6 || Math.abs(p.z - o.z) > o.d / 2 + 2.6) continue
      if (k === 'y' && vel.y < 0)
        for (let slab of balconies.get(o.id) || []) {
          let top = slab.max.y + 1.8
          if (
            old.y >= top &&
            p.y < top &&
            p.x >= slab.min.x &&
            p.x <= slab.max.x &&
            p.z >= slab.min.z &&
            p.z <= slab.max.z
          ) {
            p.y = top
            vel.y = 0
          }
        }
      if (Math.abs(p.x - o.x) >= o.w / 2 + 0.56 || Math.abs(p.z - o.z) >= o.d / 2 + 0.56 || p.y >= o.h + 1.8) continue
      if (k === 'y') p.y = o.h + 1.8
      else if (!pull && hover > 0 && vel.y <= 0 && (keys.KeyW || joy.y < -0.35)) {
        p.y = Math.min(o.h + 1.8, old.y + 24 * dt)
        if (p.y < o.h + 1.8) p[k] = old[k]
      } else p[k] = old[k]
      vel[k] = 0
    }
  }
  // Solid OBB collision against tilting buildings throughout their descent.
  for (let a of remnants.values()) {
    let t = age - a.start
    let s = a.parts[0]
    poseBand(a, s, t)
    if (p.distanceToSquared(s.center) > (s.radius + 4) * (s.radius + 4)) continue
    invMatrix.copy(s.matrix).invert()
    tmpV.copy(p).applyMatrix4(invMatrix)
    let hw = s.size.x * 0.5 + 0.56,
      hd = s.size.z * 0.5 + 0.56,
      hy = s.size.y * 0.5
    if (Math.abs(tmpV.x) < hw && Math.abs(tmpV.z) < hd && tmpV.y < hy + 1.75 && tmpV.y > -hy - 0.5) {
      let dx = hw - Math.abs(tmpV.x),
        dz = hd - Math.abs(tmpV.z),
        dy = hy + 1.78 - tmpV.y
      if (dy <= dx && dy <= dz) {
        tmpV.y = hy + 1.8
        if (vel.y < 0) vel.y = 0
      } else if (dx < dz) {
        tmpV.x = tmpV.x < 0 ? -hw : hw
        vel.x = 0
      } else {
        tmpV.z = tmpV.z < 0 ? -hd : hd
        vel.z = 0
      }
      p.copy(tmpV).applyMatrix4(s.matrix)
    }
  }
  if (pull && p.distanceTo(hook.pos) <= Math.max(hook.stop + 0.02, vel.y === 0 ? 1.86 : 0)) {
    hook = null
    hover = 0.42
    // Arrival launches the first jump. Hover begins at its apex.
    for (let axis of ['x', 'z']) if (vel[axis] !== 0) vel[axis] = incoming[axis]
    vel.y = jumpSpeed
    jumpsLeft = 1
    coasting = true
  }
  const supported = supportedAt(p)
  if (supported && vel.y <= 0 && p.y > waterHeight(p) + 0.7) jumpsLeft = 2
  if (p.y !== old.y || !supported) flight += old.distanceTo(p)
  crawler.contact()
  if (mode !== 'play') return
  checkFlood(dt)
  city()
}
import { I18N, resolveLang, persistLang } from './i18n.js'
let lang = resolveLang()
let lostReason = 'washed',
  sinkStart = 0
const cards = Array.from(document.querySelectorAll('.work-card'))
let slide = Math.floor(Math.random() * cards.length) - 1,
  rotation
const picks = cards.map((card, i) => {
  const el = document.createElement('button')
  el.append(card.querySelector('img').cloneNode())
  el.onclick = () => showSlide(i)
  thumbs.append(el)
  return el
})
const prevAd = document.getElementById('adPrev'),
  nextAd = document.getElementById('adNext')
prevAd.onclick = () => showSlide(slide - 1)
nextAd.onclick = () => showSlide(slide + 1)
function showSlide(i) {
  clearTimeout(rotation)
  slide = (i + cards.length) % cards.length
  cards.forEach((card, n) => {
    card.classList.toggle('active', slide === n)
    card.inert = slide !== n
    picks[n].setAttribute('aria-pressed', String(slide === n))
  })
  adCount.textContent = String(slide + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0')
  rotation = setTimeout(function cycle() {
    if (menu.hidden) return
    if (document.hidden || moreWorks.matches(':hover') || document.activeElement === cards[slide])
      rotation = setTimeout(cycle, 900)
    else showSlide(slide + 1)
  }, 4500)
}
import { compareRun } from './result.js'
let personalBest = 0,
  newBest = false,
  deliveryRun = false
try {
  personalBest = Number(localStorage.getItem(STORAGE_KEYS.best)) || 0
} catch {}
function recordRun() {
  const m = Math.floor(flight)
  deliveryRun = flight >= 3000 && flight <= 6000 && Math.random() < 0.3
  newBest = personalBest > 0 && m > personalBest
  if (m > personalBest) {
    personalBest = m
    try {
      localStorage.setItem(STORAGE_KEYS.best, String(m))
    } catch {}
  }
}
function drawResult(L) {
  const m = Math.floor(flight),
    zh = lang === 'zh',
    lost = mode === 'lost'
  const note = document.getElementById('runScale')
  note.hidden = !lost
  score.classList.toggle('highlight', lost && (m >= 5000 || newBest))
  score.classList.toggle('epic', lost && m >= 10000)
  if (!lost) {
    score.textContent = L.score(m, clockText())
    return
  }
  const value = document.createElement('span')
  value.className = 'runMeters'
  value.textContent = m.toLocaleString(zh ? 'zh-CN' : 'en-US') + (zh ? ' 米' : ' M')
  const tag = newBest
    ? zh
      ? '个人新纪录'
      : 'NEW BEST'
    : m >= 10000
      ? zh
        ? '突破万米'
        : '10K+'
      : m >= 5000
        ? zh
          ? '突破五公里'
          : '5K+'
        : zh
          ? '你的本局成绩'
          : 'YOUR RUN'
  const badge = document.createElement('span'),
    timeLabel = document.createElement('span')
  badge.textContent = tag
  timeLabel.textContent = (zh ? '/ 生存 ' : '/ ') + clockText()
  score.replaceChildren(badge, value, timeLabel)
  note.textContent = compareRun(m, zh, deliveryRun)
}
function applyLang() {
  const L = I18N[lang]
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'
  document.title = L.docTitle
  if (typeof hudFlight !== 'undefined') hudFlight.textContent = L.flight
  if (typeof hudSurvival !== 'undefined') hudSurvival.textContent = L.survival
  document.getElementById('hudReach').textContent = L.reach
  if (typeof langBtn !== 'undefined') langBtn.textContent = L.toggle
  document.getElementById('worksTitle').textContent = lang === 'zh' ? '广告展示' : 'AD SHOWCASE'
  picks.forEach((el, n) => el.setAttribute('aria-label', cards[n].dataset.custom || L.works[n][0]))
  prevAd.setAttribute('aria-label', lang === 'zh' ? '上一条广告' : 'Previous ad')
  nextAd.setAttribute('aria-label', lang === 'zh' ? '下一条广告' : 'Next ad')
  pitchBox.href =
    (location.protocol === 'file:' ? 'https://stormrun.lawsquare.cc' : '') + '/advertise.html?lang=' + lang
  pitchBox.querySelector('.pitch-title').textContent =
    lang === 'zh' ? '把你的作品在摩天大楼展示30天' : 'Display your work on the skyline for 30 days'
  pitchBox.querySelector('.pitch-go').textContent = lang === 'zh' ? '投放广告' : 'Advertise'
  if (typeof jumpBtn !== 'undefined') jumpBtn.setAttribute('aria-label', lang === 'zh' ? '跳跃' : 'Jump')
  if (typeof pauseBtn !== 'undefined') pauseBtn.setAttribute('aria-label', lang === 'zh' ? '暂停' : 'Pause')
  if (typeof rotateText !== 'undefined') rotateText.textContent = lang === 'zh' ? '请横屏游玩' : 'Rotate to landscape'
  if (typeof updateBoardLang === 'function') updateBoardLang()
  document.querySelectorAll('[data-work]').forEach((el) => {
    const [idx, field] = el.dataset.work.split('-')
    el.textContent = L.works[+idx][field === 'name' ? 0 : 1]
  })
  if (mode === 'intro') {
    titleText.textContent = L.gameTitle
    go.textContent = L.start
  } else if (mode === 'lost' || mode === 'pause') {
    titleText.textContent = mode === 'lost' ? L[lostReason] || L.washed : L.pause
    drawResult(L)
    go.textContent = mode === 'lost' ? L.retry : L.resume
  }
}
if (typeof langBtn !== 'undefined') {
  langBtn.onclick = (e) => {
    e.stopPropagation()
    lang = lang === 'zh' ? 'en' : 'zh'
    try {
      persistLang(lang)
    } catch {}
    applyLang()
  }
}
applyLang()
// The two result lines are the actual menu nodes. Preserve their layout slots
// while the leaderboard and campaign cards load underneath the transition.
let finishReveal = null
function revealResult() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !titleText.animate) return
  const animations = [],
    veil = document.createElement('div')
  veil.className = 'resultVeil'
  veil.setAttribute('aria-hidden', 'true')
  menu.prepend(veil)
  menu.scrollTop = 0
  menu.classList.add('revealing')
  const controls = [go, globalStats, boardBox, moreWorks, langBtn]
  const motion = 'cubic-bezier(.32,0,.13,1)',
    rise = 'cubic-bezier(.18,.72,.2,1)'
  const play = (el, frames, duration, delay = 0, easing = 'linear') => {
    const anim = el.animate(frames, { duration, delay, easing, fill: 'both' })
    animations.push(anim)
    return anim
  }
  for (const el of controls) el.inert = true
  const lines = [titleText, score, document.getElementById('runScale')]
  const big = score.classList.contains('highlight'),
    epic = score.classList.contains('epic')
  const boxes = lines.map((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return { text: range.getBoundingClientRect(), box: el.getBoundingClientRect() }
  })
  const scales = boxes.map(({ text }, i) =>
    Math.min([1.08, big ? 1.62 : 1.36, 1.27][i], (innerWidth * 0.85) / Math.max(1, text.width))
  )
  const height = boxes[0].box.height * scales[0]
  const center = innerHeight * 0.42
  const rowY = center + height / 2 + (big ? Math.min(56, innerHeight * 0.106) : Math.min(38, innerHeight * 0.083))
  const landing = big ? 3180 : 2920
  lines.forEach((el, i) => {
    const { text, box } = boxes[i]
    const x = innerWidth / 2 - text.left - text.width / 2
    const y = [center, rowY, rowY + Math.min(42, innerHeight * 0.09)][i] - box.top - box.height / 2
    el.style.transformOrigin = text.left + text.width / 2 - box.left + 'px 50%'
    const pose = (dy, scale) => 'translate3d(' + x + 'px,' + (y + dy) + 'px,0) scale(' + scale + ')'
    const still = pose(0, scales[i])
    const delay = [60, 520, big ? 1110 : 930][i],
      duration = landing - delay
    play(
      el,
      [
        { offset: 0, opacity: 0, transform: pose(i ? 14 : 19, scales[i] * (i ? 1 : 1.045)), easing: rise },
        { offset: [670, 440, 470][i] / duration, opacity: 1, transform: still },
        { offset: 1 - 720 / duration, opacity: 1, transform: still, easing: motion },
        { offset: 1, opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
      ],
      duration,
      delay
    )
  })
  if (big) {
    for (const label of score.querySelectorAll('span:not(.runMeters)')) {
      play(label, [{ opacity: 0 }, { opacity: 1 }], 285, 985)
    }
    const digits = score.querySelector('.runMeters')
    const punch = Math.min(
      innerHeight < 450 ? 1.6 : epic ? 2.05 : 1.72,
      (innerWidth * 0.76) / (digits.offsetWidth * scales[1])
    )
    play(
      digits,
      [
        { opacity: 0, transform: 'scale(.48) rotate(-6deg)', easing: rise },
        {
          offset: 0.32,
          opacity: 1,
          transform: 'scale(' + punch + ') rotate(-3deg)',
          textShadow: '0 0 21px currentColor',
          easing: motion,
        },
        { offset: 0.72, opacity: 1, transform: 'scale(.96) rotate(0deg)', easing: rise },
        { opacity: 1, transform: 'scale(1)', textShadow: '0 0 0 transparent' },
      ],
      640,
      525
    )
  }
  play(veil, [{ opacity: 0 }, { opacity: 1, offset: 0.23 }, { opacity: 1, offset: 0.73 }, { opacity: 0 }], landing)
  let last
  controls.forEach((el, i) => {
    const skew = el === go || el === langBtn ? ' skew(-9deg)' : ''
    last = play(
      el,
      [
        { opacity: 0, transform: 'translateY(14px)' + skew },
        { opacity: 1, transform: 'translateY(0)' + skew },
      ],
      390,
      landing - 220 + i * 85,
      rise
    )
  })
  function done() {
    if (finishReveal !== done) return
    finishReveal = null
    for (const a of animations) a.cancel()
    for (const el of lines) el.style.transformOrigin = ''
    for (const el of controls) el.inert = false
    veil.remove()
    menu.classList.remove('revealing')
    window.removeEventListener('resize', done)
    window.removeEventListener('keydown', skip)
    menu.removeEventListener('click', done, true)
    if (mode === 'lost' && !menu.hidden) showSlide(slide)
  }
  function skip(e) {
    if (['Space', 'Enter', 'Escape'].includes(e.code) && !e.repeat) {
      e.preventDefault()
      done()
    }
  }
  finishReveal = done
  clearTimeout(rotation)
  window.addEventListener('resize', done)
  window.addEventListener('keydown', skip)
  menu.addEventListener('click', done, true)
  last.onfinish = done
}
function panel(m, reason = 'washed') {
  finishReveal?.()
  sfx?.muteWater(m === 'pause')
  ambience?.fade(0)
  sfx?.zip(0)
  playingThunder?.stop()
  mode = m
  if (m === 'lost') {
    lostReason = reason
    sinkStart = time.value
    recordRun()
  }
  keys = {}
  resetTouch()
  menu.hidden = hud.hidden = false
  if (typeof touchHud !== 'undefined') touchHud.hidden = true
  if (typeof langBtn !== 'undefined') langBtn.hidden = false
  if (typeof moreWorks !== 'undefined') {
    moreWorks.hidden = m !== 'lost' && m !== 'pause'
    moreWorks.classList.remove('show')
    if (m === 'lost' || m === 'pause') {
      showSlide(slide + 1)
    }
  }
  if (document.pointerLockElement) document.exitPointerLock()
  score.hidden = false
  applyLang()
  if (typeof onBoardPanel === 'function') onBoardPanel(m)
  if (m === 'lost') revealResult()
}
go.onclick = () => {
  finishReveal?.()
  enableThunder()
  ambience?.fade(1)
  if (mode !== 'pause') reset()
  mode = 'play'
  menu.hidden = true
  hud.hidden = false
  if (typeof langBtn !== 'undefined') langBtn.hidden = true
  if (typeof moreWorks !== 'undefined') {
    moreWorks.hidden = true
    clearTimeout(rotation)
  }
  if (isMobile) {
    if (typeof touchHud !== 'undefined') touchHud.hidden = false
    document.documentElement.requestFullscreen?.().catch(() => {})
    screen.orientation?.lock?.('landscape').catch(() => {})
  } else {
    world.requestPointerLock()
  }
}
document.onpointerlockchange = () => {
  if (!isMobile && !document.pointerLockElement && mode === 'play') panel('pause')
}
onblur = () => {
  if (mode === 'play') panel('pause')
}
function boosting() {
  return mode === 'play' && (keys.ShiftLeft || keys.ShiftRight || joy.boost)
}
function jump() {
  if (crawler.captive || jumpsLeft <= 0) return
  const isAir = jumpsLeft === 1
  jumpsLeft--
  if (hook?.hit) releaseGrip()
  seaTentacles.cancelPull()
  hover = 0
  const jv = p.y <= waterHeight(p) + 0.7 ? jumpSpeed * 0.36 : jumpSpeed
  vel.y = coasting ? Math.max(jv, vel.y) : jv
  sfx?.jump(isAir)
}
onkeydown = (e) => {
  if (e.code === 'Space' && mode === 'play') {
    e.preventDefault()
    if (!e.repeat && !keys.Space) jump()
  }
  keys[e.code] = true
  if (e.code === 'Escape' && mode === 'play') panel('pause')
}
onkeyup = (e) => (keys[e.code] = false)
onmousemove = (e) => {
  if (!isMobile && mode === 'play' && !crawler.captive) {
    yaw -= e.movementX * 0.002
    pitch = T.MathUtils.clamp(pitch - e.movementY * 0.002, -1.55, 1.55)
  }
}
onmousedown = (e) => {
  if (!isMobile && e.button === 0) fire()
}

// Mobile landscape + floating left joystick + right-side look + tap-to-grapple + jump button
const joyMaxR = 52
function resetTouch() {
  joy.id = look.id = null
  joy.x = joy.y = 0
  joy.boost = joy.moved = look.moved = false
  if (typeof joyRing !== 'undefined') joyRing.style.opacity = joyDot.style.opacity = '0'
  if (typeof jumpBtn !== 'undefined') jumpBtn.classList.remove('pressed')
}
if (isMobile) {
  const syncOrientation = () => {
    const portrait = innerHeight > innerWidth
    if (typeof rotateHint !== 'undefined') rotateHint.hidden = !portrait
    if (portrait && mode === 'play') panel('pause')
  }
  addEventListener('resize', syncOrientation)
  addEventListener('orientationchange', syncOrientation)
  syncOrientation()
  if (typeof jumpBtn !== 'undefined') {
    jumpBtn.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault()
        e.stopPropagation()
        jumpBtn.classList.add('pressed')
        if (mode === 'play') jump()
      },
      { passive: false }
    )
    const endJump = (e) => {
      e.preventDefault()
      e.stopPropagation()
      jumpBtn.classList.remove('pressed')
    }
    jumpBtn.addEventListener('touchend', endJump, { passive: false })
    jumpBtn.addEventListener('touchcancel', endJump, { passive: false })
  }
  if (typeof pauseBtn !== 'undefined') {
    pauseBtn.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault()
        e.stopPropagation()
        if (mode === 'play') panel('pause')
      },
      { passive: false }
    )
    pauseBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (mode === 'play') panel('pause')
    })
  }
  const isTouchUi = (el) => el && (el === jumpBtn || el === pauseBtn || el.closest?.('#menu,#langBtn,#rotateHint'))
  addEventListener(
    'touchstart',
    (e) => {
      if (mode !== 'play' || isTouchUi(e.target)) return
      e.preventDefault()
      const now = performance.now()
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.5 && joy.id === null) {
          joy.id = t.identifier
          joy.sx = t.clientX
          joy.sy = t.clientY
          joy.x = joy.y = 0
          joy.boost = false
          joy.moved = false
          joy.t0 = now
        } else if (look.id === null) {
          look.id = t.identifier
          look.sx = look.x = t.clientX
          look.sy = look.y = t.clientY
          look.moved = false
          look.t0 = now
        }
      }
    },
    { passive: false }
  )
  addEventListener(
    'touchmove',
    (e) => {
      if (mode !== 'play') return
      let handled = false
      for (const t of e.changedTouches) {
        if (t.identifier === joy.id) {
          handled = true
          let dx = t.clientX - joy.sx,
            dy = t.clientY - joy.sy,
            dist = Math.hypot(dx, dy)
          if (!joy.moved && dist > 10) {
            joy.moved = true
            joyRing.style.left = joy.sx + 'px'
            joyRing.style.top = joy.sy + 'px'
            joyRing.style.opacity = joyDot.style.opacity = '1'
          }
          if (joy.moved) {
            const cl = Math.min(dist, joyMaxR),
              nx = dist > 0 ? dx / dist : 0,
              ny = dist > 0 ? dy / dist : 0
            joyDot.style.left = joy.sx + nx * cl + 'px'
            joyDot.style.top = joy.sy + ny * cl + 'px'
            joy.x = (nx * cl) / joyMaxR
            joy.y = (ny * cl) / joyMaxR
            joy.boost = joy.y < -0.72 && cl > joyMaxR * 0.78
          }
        } else if (t.identifier === look.id) {
          handled = true
          const dx = t.clientX - look.x,
            dy = t.clientY - look.y
          look.x = t.clientX
          look.y = t.clientY
          if (!look.moved && Math.hypot(t.clientX - look.sx, t.clientY - look.sy) > 10) look.moved = true
          if (!crawler.captive) {
            yaw -= dx * 0.0052
            pitch = T.MathUtils.clamp(pitch - dy * 0.0044, -1.55, 1.55)
          }
        }
      }
      if (handled) e.preventDefault()
    },
    { passive: false }
  )
  const endTouch = (e) => {
    if (mode !== 'play') return
    const now = performance.now()
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        if (!joy.moved && now - joy.t0 < 260) fire()
        joy.id = null
        joy.x = joy.y = 0
        joy.boost = joy.moved = false
        joyRing.style.opacity = joyDot.style.opacity = '0'
      } else if (t.identifier === look.id) {
        if (!look.moved && now - look.t0 < 260) fire()
        look.id = null
        look.moved = false
      }
    }
  }
  addEventListener('touchend', endTouch, { passive: false })
  addEventListener('touchcancel', endTouch, { passive: false })
}

function screen(v) {
  let a = v.clone().applyMatrix4(C.matrixWorldInverse)
  if (a.z >= 0) return null
  a.applyMatrix4(C.projectionMatrix)
  return [((1 + a.x) * W) / 2, ((1 - a.y) * H) / 2]
}
let speed = 0
const rainLayers = [
  [340, 0.11, 0.65, 980, 15],
  [180, 0.18, 0.88, 1480, 26],
  [85, 0.26, 1.12, 2020, 40],
  [28, 0.34, 1.45, 2650, 56],
].map(([count, alpha, lw, vy, lenBase], layer) => {
  const a = new Float32Array(count),
    rx = new Float32Array(count),
    len = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    a[i] = hash(i, layer, 2)
    rx[i] = hash(i, layer, 4)
    len[i] = lenBase + a[i] * (11 + layer * 7)
  }
  return { count, alpha, lw, vy, pad: lenBase + 32, a, rx, len }
})
const reachDisplay = document.getElementById('reachMeters')
function drawProximity() {
  const value = String(Math.round(tentacleGap))
  if (reachDisplay.textContent !== value) reachDisplay.textContent = value
  const strength = 1 - T.MathUtils.smoothstep(tentacleGap, 0, 180)
  if (strength <= 0) return
  const width = Math.min(W, H) * 0.21
  g.save()
  g.globalAlpha = 0.17 * strength
  for (const [x, y, dx, dy] of [
    [0, 0, width, 0],
    [W, 0, -width, 0],
    [0, 0, 0, width],
    [0, H, 0, -width],
  ]) {
    const red = g.createLinearGradient(x, y, x + dx, y + dy)
    red.addColorStop(0, '#e51612')
    red.addColorStop(0.4, '#be100c66')
    red.addColorStop(1, '#96080000')
    g.fillStyle = red
    g.fillRect(Math.min(x, x + dx), Math.min(y, y + dy), Math.abs(dx) || W, Math.abs(dy) || H)
  }
  g.restore()
}
function draw(t) {
  g.clearRect(0, 0, W, H)
  if (crawler.captive) {
    crawler.captureFX()
    return
  }
  let v = g.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, W * 0.65)
  v.addColorStop(0, 'transparent')
  v.addColorStop(1, '#010407b5')
  g.fillStyle = v
  g.fillRect(0, 0, W, H)
  const gust = 0.25 + 0.08 * Math.sin(t * 0.73) + 0.03 * Math.sin(t * 2.1)
  const flash = strikeLight.value
  for (let layer = 0; stretch.uniforms.immersion.value < 0.5 && layer < rainLayers.length; layer++) {
    const L = rainLayers[layer],
      { count, lw, vy, pad, a, rx, len } = L
    const span = H + pad
    g.strokeStyle = `rgba(205,228,248,${Math.min(0.62, L.alpha + (0.12 + layer * 0.02) * flash)})`
    g.lineWidth = lw
    g.beginPath()
    for (let i = 0; i < count; i++) {
      let ai = a[i],
        y = ((ai * span + t * (vy + 520 * ai)) % span) - pad
      let x = (((rx[i] * W - y * gust) % W) + W) % W,
        l = len[i]
      g.moveTo(x, y)
      g.lineTo(x - l * gust, y + l)
    }
    g.stroke()
  }
  if (mode !== 'play') return
  if (speed > 0.05) {
    g.save()
    g.translate(W / 2, H / 2)
    for (let i = 0; i < 115; i++) {
      let a = Math.random() * 6.28,
        x = Math.cos(a) * W * 0.56,
        y = Math.sin(a) * H * 0.56,
        k = 0.45 + Math.random() * 0.6
      g.strokeStyle = 'rgba(164,231,255,' + Math.random() * 0.38 * speed + ')'
      g.beginPath()
      g.moveTo(x * k, y * k)
      g.lineTo(x * (k + 0.4), y * (k + 0.4))
      g.stroke()
    }
    g.restore()
  }
  cable(t)
  drawProximity()
  if (wetLeft !== null) {
    const rem = T.MathUtils.clamp(wetLeft / 1.3, 0, 1)
    const bw = 84,
      bh = 3,
      bx = Math.round(W / 2 - bw / 2),
      by = Math.round(H / 2 + 28)
    g.fillStyle = 'rgba(0,0,0,.45)'
    g.fillRect(bx, by, bw, bh)
    const r = Math.round(220 + 35 * (1 - rem)),
      gr = Math.round(245 * rem * rem),
      bl = Math.round(255 * rem * rem * rem)
    g.fillStyle = `rgb(${r},${gr},${bl})`
    g.fillRect(bx, by, bw * rem, bh)
  }
  const sp = seaTentacles.pullAlpha()
  if (sp > 0) {
    const tv = g.createLinearGradient(0, H * 0.55, 0, H)
    tv.addColorStop(0, 'rgba(140,14,28,0)')
    tv.addColorStop(1, `rgba(155,16,32,${(sp * 0.42).toFixed(3)})`)
    g.fillStyle = tv
    g.fillRect(0, H * 0.55, W, H * 0.45)
  }
  if (age < stumbleUntil) {
    const rem = T.MathUtils.clamp((stumbleUntil - age) / 2.5, 0, 1),
      burst = Math.exp(-5 * (age - hitAt))
    const rv = g.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, W * 0.62)
    rv.addColorStop(0, `rgba(210,18,32,${(burst * 0.22).toFixed(3)})`)
    rv.addColorStop(1, `rgba(205,16,30,${Math.min(0.78, rem * 0.45 + burst * 0.38).toFixed(3)})`)
    g.fillStyle = rv
    g.fillRect(0, 0, W, H)
  }
  g.save()
  g.translate(W / 2, H / 2)
  g.strokeStyle = '#dcffff'
  g.lineWidth = 2
  g.shadowColor = 'black'
  g.shadowBlur = 4
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2)
    g.beginPath()
    g.moveTo(7, 0)
    g.lineTo(13, 0)
    g.stroke()
  }
  g.fillStyle = '#aaffff'
  g.fillRect(-1, -1, 3, 3)
  g.restore()
  meters.textContent = Math.floor(flight).toString().padStart(4, 0)
  survival.textContent = clockText()
}
const target = new T.WebGLRenderTarget(W, H),
  post = new T.Scene(),
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
// One continuous wave surface. The shore and water physics use the same banks.
const bankData = new Float32Array(2048 * 4)
const bankMap = new T.DataTexture(bankData, 2048, 1, T.RGBAFormat, T.FloatType)
const footprints = new Float32Array(40 * 40 * 4)
const footMap = new T.DataTexture(footprints, 40, 40, T.RGBAFormat, T.FloatType)
const mirrorRT = new T.WebGLRenderTarget(320, 180)
const mirrorCam = C.clone(),
  mirrorScene = new T.Scene(),
  mirroredSky = sky.clone()
mirrorScene.fog = S.fog
mirrorScene.add(mirroredSky)
let mirrorGlass = wall.clone()
mirrorGlass.onBeforeCompile = (s) => {
  wall.onBeforeCompile(s)
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if(wp.y<83.0) discard;')
}
const mirrorCity = new T.InstancedMesh(towers.geometry, mirrorGlass, 1)
mirrorCity.instanceMatrix = towers.instanceMatrix
mirrorCity.frustumCulled = false
mirrorScene.add(mirrorCity)
const flowVars = {
  rise: { value: rise },
  runout: { value: runout },
  t: { value: 0 },
  banks: { value: bankMap },
  startZ: { value: 0 },
  back: { value: 0 },
  grid: { value: footMap },
  gridBase: { value: new T.Vector2() },
  grain: { value: grit },
  center: { value: new T.Vector2() },
  reflection: { value: mirrorRT.texture },
  refVP: { value: new T.Matrix4() },
}
// Road in the distance continues beyond the individual breakable blocks.
const distantRoad = obj(
  new T.PlaneGeometry(5100, 5100),
  new T.ShaderMaterial({
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
    vertexShader: `varying vec2 lane;void main(){vec4 q=modelMatrix*vec4(position,1.);lane=q.xz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `varying vec2 lane;void main(){
 vec2 r=lane-cameraPosition.xz;
 if(abs(r.x)<180.&&r.y> -210.&&r.y<137.)discard;
 float fade=1.-exp(-.000011*dot(r,r));
 vec2 grid=lane/8.;
 vec2 fw=max(fwidth(grid),vec2(1e-4));
 vec2 tiling=abs(fract(grid+.5)-.5);
 vec2 line=1.-smoothstep(vec2(0.),fw*1.5,vec2(.5)-tiling);
 float seam=max(line.x,line.y)*smoothstep(.35,.05,max(fw.x,fw.y));
 vec3 base=vec3(.026,.036,.057)*(1.-seam*.53);
 gl_FragColor=vec4(mix(mix(base,vec3(.041,.082,.154),fade),vec3(.067,.086,.113),smoothstep(650.,1750.,length(r))),1.);
 }`,
  })
)
distantRoad.rotation.x = -Math.PI / 2
const stream = obj(
  new T.PlaneGeometry(2, 2, 220, 220),
  new T.ShaderMaterial({
    uniforms: flowVars,
    side: T.DoubleSide,
    vertexShader: `
 uniform sampler2D banks;
 uniform float startZ,t,back,runout,rise;
 uniform vec2 center;
 uniform mat4 refVP;
 varying vec3 P;
 varying vec4 projected;
 varying float edge,crest;
 varying vec3 waveNormal;
 float waveY(vec2 a){
 float row=clamp(a.y-startZ,0.,2046.);
 vec2 bank=mix(texture2D(banks,vec2((floor(row)+.5)/2048.,.5)).xy,
 texture2D(banks,vec2((floor(row)+1.5)/2048.,.5)).xy,fract(row));
 edge=min(back-a.y,min(a.x-bank.x,bank.y-a.x));
 float x=a.x,z=a.y;
 float depth=-edge;
 float wet=smoothstep(-1.2,2.6,depth);
 float u=clamp(depth/runout,0.,1.);
 float ramp=u*(.62+.38*u);
 crest=smoothstep(.89,1.,u);
 float swell=.75*sin(depth*.31+t*3.7+sin(z*.19+x*.063+t))+
 .49*sin(z*.46+x*.28+t*2.7)+.25*sin(depth*.83+z*.4+t*6.1);
 float heave=2.2*sin(depth*.081+t*1.72+.73*sin(z*.06))+
 1.52*sin(z*.063-x*.039+t*1.3);
 float top=1.7*sin(z*.049+x*.019+t*.8)+1.3*sin(z*.113-t);
 float dryDrop=smoothstep(-1.2,-5.,depth)*6.;
 return 79.6-dryDrop+wet*(1.92+rise*ramp+(.48+u)*swell+u*heave+crest*top);
 }
 void main(){
 vec2 q=position.xy;
 vec2 a=center+q*(109.+q*q*164.+q*q*q*q*542.);
 float u=waveY(a+vec2(.28,0.))-waveY(a-vec2(.28,0.));
 float v=waveY(a+vec2(0.,.28))-waveY(a-vec2(0.,.28));
 float y=waveY(a);
 waveNormal=normalize(vec3(-u,.56,-v));
 P=vec3(a.x,y,a.y);
 projected=refVP*vec4(a.x,84.,a.y,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,
    fragmentShader: `
 uniform sampler2D reflection,grain,grid;
 uniform vec2 gridBase;
 uniform float t,runout;
 varying vec3 P;
 varying vec4 projected;
 varying float edge,crest;
 varying vec3 waveNormal;
 float rough(vec2 p){return texture2D(grain,p/256.).r;}
 float billow(vec2 a){
 return .51*rough(a)+.27*rough(a*2.13)+.15*rough(a*4.2)+.07*rough(a*8.5);
 }
 void main(){
 if(edge>10.)discard;
 vec2 xz=P.xz;
 vec2 cell=floor(xz/55.+.5);
 vec4 dims=texture2D(grid,(cell-gridBase+.5)/40.);
 vec2 q=abs(xz-cell*55.)-dims.xy;
 float wallDist=dims.x<.1?100.:length(max(q,0.))+min(max(q.x,q.y),0.);
 float depth=-edge;
 float up=clamp(depth/runout,0.,1.);
 float along=xz.y+.41*xz.x;
 float downhill=depth+t*14.;
 vec2 run=vec2(along,downhill);
 float roll=billow(run*vec2(.078,.043));
 vec2 bent=run+vec2(7.8*roll+1.85*sin(downhill*.09),5.5*roll);
 float ribbons=billow(bent*vec2(.67,.115));
 float low=billow(bent*vec2(.24,.12));
 float textureGrain=billow(bent*vec2(1.2,.8)+vec2(3.5*low,t*2.));
 float chop=.51*low+.27*textureGrain+.22*ribbons;
 // Keep contact foam near the waterline. Fade before the next parcel.
 vec2 local=xz-cell*55.;
 float inset=27.5-max(abs(local.x),abs(local.y));
 float contact=smoothstep(0.,4.,inset)*smoothstep(-1.,3.,dims.w-P.y);
 float brokenEdge=wallDist+(roll-.5)*5.+(low-.5)*2.;
 float wake=contact*dims.z*exp(-abs(brokenEdge)*.42)*(.48+.94*ribbons);
 vec3 N=normalize(waveNormal+vec3((ribbons-.5)*1.45,0.,(textureGrain-.5)*1.18));
 vec3 V=normalize(cameraPosition-P);
 float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
 vec2 uv=projected.xy/projected.w*.5+.5;
 uv=clamp(uv+N.xz*.043+vec2(chop-.5,ribbons-.5)*.05,.004,.996);
 vec3 reflected=texture2D(reflection,uv).rgb;
 float light=smoothstep(.28,.78,.56*chop+.44*roll);
 vec3 water=mix(vec3(.002,.023,.049),vec3(.015,.23,.31),light);
 water+=vec3(.052,.22,.26)*up*roll+vec3(.048,.124,.15)*smoothstep(.58,.85,ribbons);
 water=mix(water,reflected*1.17,(.27+.48*fresnel)*(1.-smoothstep(0.,.32,up)));
 vec3 H=normalize(V+normalize(vec3(-.36,.8,-.52)));
 water+=vec3(.52,.85,1.)*pow(max(0.,dot(H,N)),64.);
 float whitecap=smoothstep(.27,.98,sin(downhill*.31+roll*4.))*smoothstep(.43,.73,low);
 float toe=1.-smoothstep(.1,4.4,abs(depth-1.8));
 float foam=smoothstep(.637,.86,chop+.19*whitecap+.17*crest+.255*wake+.28*toe+.19*(textureGrain-.5));
 vec3 col=mix(water,vec3(.64,.87,.97)*(.51+textureGrain*.57),foam);
 float dist=length(cameraPosition-P);
 float farFog=1.-exp(-.00000255*dist*dist);
 gl_FragColor=vec4(mix(col,vec3(.041,.082,.154),farFog),1.);
 }`,
  })
)
stream.frustumCulled = false
{
  // The rolling lip occupies only the last few metres of the long slope.
  // Both ends of its section are buried in the same water surface.
  const lipPath = new T.CatmullRomCurve3([
    V(-123, -62, 0),
    V(-82, -28, 0),
    V(-41, -3, 0),
    V(-29, 17, 0),
    V(-39, 25, 0),
    V(-55, 20, 0),
    V(-63, 6, 0),
    V(-64, 22, 0),
    V(-51, 38, 0),
    V(-33, 46, 0),
    V(-12, 41, 0),
    V(10, 17, 0),
    V(24, -19, 0),
  ])
  const lipGeo = new T.PlaneGeometry(2, 1, 260, 24)
  for (let i = 0; i < lipGeo.attributes.position.count; i++) {
    const a = lipPath.getPoint(lipGeo.attributes.uv.getY(i))
    lipGeo.attributes.position.setY(i, a.x)
    lipGeo.attributes.position.setZ(i, a.y)
  }
  const lipVertex = `
 uniform sampler2D banks,grain;
 uniform float t,startZ,shore,runout,rise,back;
 uniform vec2 center;
 varying float along,phase;
 varying vec3 P;
 vec3 rollLip(float line,vec2 profile){
 float s=line+shore*147.;
 float roll=sin(s*.047+t*1.87+1.6*sin(s*.014-t*.47));
 float surge=.54*sin(s*.029+t*.74)+.32*sin(s*.091-t*1.24)+.14*sin(s*.18+t*2.);
 phase=roll;
 float across=shore==0.?abs(line-center.x):line-back;
 float endFade=smoothstep(runout-55.,runout+4.,across);
 float r=clamp(line-startZ,0.,2046.);
 vec2 bank=mix(texture2D(banks,vec2((floor(r)+.5)/2048.,.5)).xy,
 texture2D(banks,vec2((floor(r)+1.5)/2048.,.5)).xy,fract(r));
 float high=smoothstep(-42.,21.,profile.y);
 float outwards=runout+profile.x+high*(10.*surge-9.*roll);
 float h=81.52+rise+profile.y+high*(23.*surge+6.*roll)-94.*endFade;
 if(shore==0.)return vec3(line,h,back+outwards);
 return vec3((shore<0.?bank.x:bank.y)+shore*outwards,h,line);
 }`
  const sprayGeo = new T.BufferGeometry()
  const seeds = new Float32Array(2000 * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = hash(i, 2, 51)
  sprayGeo.setAttribute('position', new T.BufferAttribute(seeds, 3))
  for (let shore of [-1, 0, 1]) {
    const uniforms = { ...flowVars, shore: { value: shore } }
    const lip = obj(
      lipGeo,
      new T.ShaderMaterial({
        uniforms,
        side: T.DoubleSide,
        vertexShader:
          lipVertex +
          `
 varying float arc;
 void main(){
 along=shore==0.?position.x*550.+floor(center.x/3.5)*3.5:position.x*840.+floor(center.y/3.5)*3.5;
 arc=uv.y;
 P=rollLip(along,position.yz);
 float wind=texture2D(grain,vec2(along*.0018,arc*.083-t*.029)).r;
 P.y+=smoothstep(.27,.62,arc)*(wind-.5)*15.;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,
        fragmentShader: `
 varying float along,arc,phase;
 varying vec3 P;
 uniform sampler2D grain;
 uniform float t;
 float n(vec2 a){return texture2D(grain,a/256.).r;}
 void main(){
 vec2 flow=vec2(along,arc*195.-t*32.);
 float churn=n(flow*.061);
 flow+=vec2(11.*churn,15.*churn+6.*phase);
 float lace=.48*n(flow*vec2(.31,.084))+.32*n(flow*.46)+.2*n(flow*.91);
 float streak=n(flow*vec2(.72,.038));
 float curl=smoothstep(.34,.56,arc+.25*(lace-.5)+.07*phase);
 float froth=smoothstep(.48,.82,.53*lace+.28*streak+.19*churn+.26*curl);
 float under=1.-.88*smoothstep(.13,.29,arc);
 vec3 sea=mix(vec3(.004,.023,.034),vec3(.03,.21,.26),under*streak);
 vec3 foam=vec3(.78,.89,.95)*(.36+.76*lace+.19*churn);
 vec3 col=mix(sea,foam,froth*(.48+.52*curl));
 float dist=length(cameraPosition-P);
 float toe=1.-smoothstep(.09,.22,arc);
 vec3 face=vec3(.025,.15,.21)*(.74+.55*churn);
 col=mix(col,mix(face,foam,smoothstep(.57,.88,lace+.14*churn)),toe);
 gl_FragColor=vec4(mix(vec3(.041,.082,.154),col,exp(-mix(.00000185,.00000255,toe)*dist*dist)),1.);
 }`,
      })
    )
    lip.frustumCulled = false
    const spray = new T.Points(
      sprayGeo,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader:
          lipVertex +
          `
 varying float opacity;
 void main(){
 float f=fract(position.y+t*(.38+position.z*.17));
 along=(position.x-.5)*(shore==0.?1060.:1660.);
 if(shore==0.)along+=floor(center.x/83.)*83.;
 else along+=floor(center.y/83.)*83.;
 P=rollLip(along,vec2(-56.,34.));
 P.x+=f*6.;P.y+=f*(37.+66.*position.z)-119.*f*f;
 P.xz-=vec2(shore,1.-abs(shore))*f*(16.+position.z*42.);
 vec4 clip=projectionMatrix*viewMatrix*vec4(P,1.);
 opacity=(1.-smoothstep(.5,1.,f))*smoothstep(0.,.15,f)*(.21+.12*phase);
 gl_PointSize=clamp((960.+4100.*position.z)/max(1.,clip.w),1.,30.);
 gl_Position=clip;
 }`,
        fragmentShader: `
 varying float opacity;
 void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(.61,.73,.8,opacity*(1.-smoothstep(.02,.5,r)));
 }`,
      })
    )
    spray.frustumCulled = false
    S.add(spray)
  }
}
{
  // Wind-whipped newspapers & street trash: 1 InstancedMesh draw call, 0 per-frame CPU work.
  const dc = document.createElement('canvas')
  dc.width = dc.height = 256
  const dx = dc.getContext('2d')
  // Cell (0,0): Newspaper
  dx.fillStyle = '#c9c6bc'
  dx.fillRect(10, 12, 108, 102)
  dx.fillStyle = '#24272c'
  dx.fillRect(18, 20, 92, 14)
  dx.fillStyle = '#5c6169'
  dx.fillRect(18, 40, 42, 32)
  dx.fillStyle = '#72767d'
  for (let r = 0; r < 7; r++) {
    dx.fillRect(66, 40 + r * 8, 44, 4)
    if (r < 3) dx.fillRect(18, 78 + r * 8, 42, 4)
  }
  // Cell (1,0): Crumpled plastic bag
  dx.fillStyle = '#cfdce6'
  dx.beginPath()
  dx.moveTo(154, 28)
  dx.lineTo(170, 14)
  dx.lineTo(182, 42)
  dx.lineTo(202, 42)
  dx.lineTo(214, 14)
  dx.lineTo(232, 32)
  dx.lineTo(240, 86)
  dx.lineTo(222, 114)
  dx.lineTo(164, 112)
  dx.lineTo(144, 82)
  dx.closePath()
  dx.fill()
  dx.fillStyle = '#9eb2c2'
  dx.beginPath()
  dx.moveTo(164, 58)
  dx.lineTo(222, 68)
  dx.lineTo(208, 98)
  dx.lineTo(172, 92)
  dx.closePath()
  dx.fill()
  // Cell (0,1): Torn cardboard scrap
  dx.fillStyle = '#7d5e42'
  dx.beginPath()
  dx.moveTo(14, 142)
  dx.lineTo(96, 136)
  dx.lineTo(116, 162)
  dx.lineTo(106, 238)
  dx.lineTo(26, 244)
  dx.lineTo(10, 202)
  dx.closePath()
  dx.fill()
  dx.fillStyle = '#5e452f'
  for (let r = 0; r < 6; r++) dx.fillRect(22, 152 + r * 14, 76, 4)
  // Cell (1,1): Street flyer / red-banded scrap
  dx.fillStyle = '#cfd3d6'
  dx.fillRect(142, 140, 94, 104)
  dx.fillStyle = '#a83232'
  dx.fillRect(148, 148, 82, 22)
  dx.fillStyle = '#464d56'
  for (let r = 0; r < 6; r++) dx.fillRect(150, 178 + r * 10, 76 - r * 6, 4)
  const debrisMap = new T.CanvasTexture(dc)
  debrisMap.colorSpace = T.SRGBColorSpace
  debrisMap.minFilter = T.LinearMipMapLinearFilter
  const basePlane = new T.PlaneGeometry(1, 1, 2, 1)
  const debrisGeo = new T.InstancedBufferGeometry()
  debrisGeo.index = basePlane.index
  debrisGeo.attributes.position = basePlane.attributes.position
  debrisGeo.attributes.uv = basePlane.attributes.uv
  const debrisCount = 240,
    debrisSeeds = new Float32Array(debrisCount * 4)
  for (let i = 0; i < debrisCount; i++) {
    debrisSeeds[i * 4] = hash(i, 11, 3)
    debrisSeeds[i * 4 + 1] = hash(i, 17, 7)
    debrisSeeds[i * 4 + 2] = hash(i, 23, 13)
    debrisSeeds[i * 4 + 3] = hash(i, 31, 19)
  }
  debrisGeo.setAttribute('aSeed', new T.InstancedBufferAttribute(debrisSeeds, 4))
  debrisGeo.instanceCount = debrisCount
  const debris = new T.Mesh(
    debrisGeo,
    new T.ShaderMaterial({
      uniforms: { t: time, map: { value: debrisMap }, strikeLight },
      side: T.DoubleSide,
      vertexShader: `
 attribute vec4 aSeed;
 uniform float t;
 varying vec2 vUv;
 varying float vDist,vShade;
 mat3 rot3(vec3 a){
 vec3 c=cos(a),s=sin(a);
 return mat3(
  c.y*c.z, c.z*s.x*s.y-c.x*s.z, c.x*c.z*s.y+s.x*s.z,
  c.y*s.z, c.x*c.z+s.x*s.y*s.z, c.x*s.y*s.z-c.z*s.x,
  -s.y,    c.y*s.x,             c.x*c.y
 );
 }
 void main(){
 float spd=.7+aSeed.w*.9;
 vec3 box=vec3(115.,74.,125.);
 vec3 wind=vec3(-26.,4.5,-34.)*spd*t;
 vec3 swirl=vec3(
  sin(t*1.35*spd+aSeed.x*25.)*9.,
  sin(t*1.7*spd+aSeed.y*25.)*5.5+cos(t*.8+aSeed.z*19.)*3.5,
  cos(t*1.2*spd+aSeed.z*25.)*9.
 );
 vec3 rel=mod(aSeed.xyz*box+wind+swirl-cameraPosition+box*.5,box)-box*.5;
 vec3 wp=cameraPosition+rel;
 wp.y=max(wp.y,82.4+fract(aSeed.y*7.)*12.);
 float cellIdx=floor(aSeed.w*4.);
 vec2 cell=vec2(mod(cellIdx,2.),floor(cellIdx*.5));
 vUv=(uv+cell)*.5;
 float sz=.42+.52*fract(aSeed.w*13.7);
 vec3 local=vec3(position.x*sz,position.y*sz*(.72+.38*fract(aSeed.x*9.)),0.);
 float flutter=sin(t*(11.+9.*spd)+aSeed.x*31.)*.24*sz;
 local.z+=abs(position.x)*flutter;
 vec3 ang=aSeed.xyz*6.283+t*vec3(3.4,4.8,2.9)*(spd+.3);
 wp+=rot3(ang)*local;
 vec4 mv=viewMatrix*vec4(wp,1.);
 vDist=-mv.z;
 vShade=.42+.45*abs(sin(ang.x+ang.y));
 gl_Position=projectionMatrix*mv;
 }`,
      fragmentShader: `
 uniform sampler2D map;
 uniform float strikeLight;
 varying vec2 vUv;
 varying float vDist,vShade;
 void main(){
 if(vDist<1.8)discard;
 vec4 tex=texture2D(map,vUv);
 if(tex.a<.45)discard;
 vec3 col=tex.rgb*(.46+.44*vShade)+vec3(.32,.42,.52)*strikeLight;
 float fog=1.-exp(-.000003*vDist*vDist);
 gl_FragColor=vec4(mix(col,vec3(.041,.082,.154),fog),1.);
 }`,
    })
  )
  debris.frustumCulled = false
  S.add(debris)
}
let mirrorTick = 0
function renderRiver() {
  let start = Math.floor(p.z) - 1024
  let prev = banks(start)
  bankData[0] = prev[0]
  bankData[1] = prev[1]
  for (let i = 4; i <= 2044; i += 4) {
    let cur = banks(start + i),
      l0 = prev[0],
      r0 = prev[1],
      dl = (cur[0] - l0) * 0.25,
      dr = (cur[1] - r0) * 0.25
    for (let k = 1; k <= 4; k++) {
      let idx = (i - 4 + k) * 4
      bankData[idx] = l0 + dl * k
      bankData[idx + 1] = r0 + dr * k
    }
    prev = cur
  }
  let tail = banks(start + 2047)
  for (let i = 2045; i < 2048; i++) {
    let f = (i - 2044) / 3
    bankData[i * 4] = prev[0] + (tail[0] - prev[0]) * f
    bankData[i * 4 + 1] = prev[1] + (tail[1] - prev[1]) * f
  }
  bankMap.needsUpdate = true
  distantRoad.position.set(p.x, 80.15, p.z)
  flowVars.startZ.value = start
  flowVars.back.value = front
  flowVars.center.value.set(Math.round(p.x), Math.round(p.z))
  flowVars.t.value = mode === 'intro' ? time.value : age
  let i0 = Math.round(p.x / 55) - 20,
    j0 = Math.round(p.z / 55) - 20
  flowVars.gridBase.value.set(i0, j0)
  footprints.fill(0)
  for (let b of blocks) {
    let k = 4 * (b.i - i0 + 40 * (b.j - j0))
    if (b.h < deckY || (erased(b) && !remnants.has(b.id))) continue
    const falling = remnants.get(b.id)
    footprints[k] = b.w * 0.5
    footprints[k + 1] = b.d * 0.5
    footprints[k + 2] = falling ? 1 - T.MathUtils.smoothstep(age - falling.start, 0, 2.5) : 1
    footprints[k + 3] = b.h
  }
  footMap.needsUpdate = true
  if ((mirrorTick++ & 1) === 0) {
    mirrorCam.copy(C)
    mirrorCam.position.y = 168 - C.position.y
    let gaze = C.getWorldDirection(V())
    gaze.y *= -1
    let up = V(0, 1, 0).applyQuaternion(C.quaternion)
    up.y *= -1
    mirrorCam.up.copy(up)
    mirrorCam.lookAt(mirrorCam.position.clone().add(gaze))
    mirrorCam.updateMatrixWorld()
    flowVars.refVP.value.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse)
    mirroredSky.position.copy(mirrorCam.position)
    mirrorCity.count = towers.count
    R.setRenderTarget(mirrorRT)
    R.render(mirrorScene, mirrorCam)
    R.setRenderTarget(null)
  }
}
const rigTarget = new T.WebGLRenderTarget(W, H, { samples: R.capabilities.isWebGL2 ? 2 : 0 })
const originPx = new T.Vector2()
const stretch = new T.ShaderMaterial({
  uniforms: {
    src: { value: target.texture },
    power: { value: 0 },
    immersion: { value: 0 },
    weaponMap: { value: rigTarget.texture },
    armed: { value: 0 },
    clock: time,
    strikeLight,
    px: { value: new T.Vector2() },
  },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v;
 uniform sampler2D src,weaponMap;
 uniform float power,armed,clock,strikeLight,immersion;
 uniform vec2 px;
 vec3 cityAt(vec2 a){
 return texture2D(src,a).rgb;
 }
 void main(){
 vec2 d=v-.5;float f=power*dot(d,d);
 vec2 uv=v-d*f*.32;
 float submerged=smoothstep(0.,.45,immersion);
 uv+=submerged*.003*vec2(sin(v.y*35.+clock*2.+v.x*7.),cos(v.x*23.-clock*1.6));
 vec3 c=cityAt(uv);
 if(power>.02){
 for(int i=1;i<8;i++)c+=cityAt(uv-d*f*float(i)*.025);
 c*=.125;
 }else{
 vec2 o=px*.56;
 vec3 around=cityAt(v-o)+cityAt(v+o)+cityAt(v+vec2(o.x,-o.y))+cityAt(v+vec2(-o.x,o.y));
 c=mix(c,around*.25,.26);
 }
 float gunMask=0.;
 if(armed>.5){
 vec4 gun=texture2D(weaponMap,v);
 gunMask=gun.a;
 c=c*(1.-gun.a)+gun.rgb;
 }
 // Cool shadows, subdued cyan and a warmer shoulder on lit windows.
 c+=vec3(.72,.86,1.)*strikeLight*(.055+min(c,vec3(.32))*4.8);
 float y=dot(c,vec3(.25,.63,.12));
 float warm=smoothstep(.04,.35,c.r-c.b);
 c=mix(vec3(y),c,.29+.32*warm+.38*warm*gunMask);
 c*=mix(vec3(.91,.988,1.04),vec3(1.09,1.04,.97),smoothstep(.145,.8,y));
 c=max(vec3(0.),c-.006);
 c=.0035+c*(.69+1.6*c)/(.93+.78*c+1.04*c*c);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+fract(clock*17.)));
 if(immersion>0.){
   float depth=smoothstep(0.,9.,immersion);
   float light=dot(c,vec3(.22,.68,.10));
   float shafts=.5+.5*sin(18.*v.x+4.*v.y+clock*.46+sin(v.x*31.-clock*.7));
   vec3 haze=vec3(.002,.024,.112)+vec3(.002,.061,.135)*v.y*v.y*(.6+.4*shafts);
   vec3 sea=haze*(1.-.48*depth)+vec3(.022,.33,.85)*light*(1.-.52*depth);
   c=mix(c,sea,submerged);
 }
 c+=(noise-.5)*.043*sqrt(c);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
})
post.add(new T.Mesh(new T.PlaneGeometry(2, 2), stretch))
let last = performance.now()
function frame(now) {
  let dt = Math.min(0.5, (now - last) / 1000)
  last = now
  time.value = now / 1000
  if (mode === 'play') for (let n = Math.ceil(dt * 120), i = 0; i < n; i++) step(dt / n)
  speed += ((hook?.hit ? 1 : boosting() ? 0.37 : 0) - speed) * (1 - Math.exp(-dt * 9))
  C.fov = 75 + speed * 41
  C.updateProjectionMatrix()
  C.position.copy(p)
  C.rotation.set(pitch + 0.033 * Math.sin(Math.min(1, (time.value - fired) / 0.17) * Math.PI), yaw, 0, 'YXZ')
  if (mode === 'intro') {
    C.position.set(26, 186, 22)
    C.rotation.set(-0.16, Math.PI - 0.35, 0.028, 'YXZ')
  }
  crawler.render()
  seaTentacles.render()
  // Only sink the camera after a washout. Keep the recorded player position intact.
  if (mode === 'lost' && lostReason === 'washed') {
    const sink = 1 - Math.exp(-2.4 * (time.value - sinkStart))
    C.position.y -= 9 * sink
    C.rotateX(0.18 * sink)
  }
  stretch.uniforms.immersion.value = mode === 'intro' ? 0 : Math.max(0, waterHeight(C.position) - C.position.y)
  C.updateMatrixWorld()
  if (mode === 'play') {
    weapon(time.value)
    sfx?.water(stretch.uniforms.immersion.value)
  }
  sfx?.zip(mode === 'play' && !crawler.captive ? (hook?.hit ? (boosting() ? 1.25 : 1) : hook ? 0.38 : 0) : 0)
  towLine()
  updateLightning()
  floodVisual()
  drawSigns()
  sky.position.copy(C.position)
  renderRiver()
  target.setSize(W, H)
  stretch.uniforms.power.value = speed
  const uniforms = stretch.uniforms
  uniforms.px.value.set(1 / W, 1 / H)
  R.setRenderTarget(target)
  R.render(S, C)
  if (bits.count) {
    if (viewport.value.x !== W || viewport.value.y !== H) {
      backdrop.value.dispose()
      backdrop.value = new T.FramebufferTexture(W, H)
      viewport.value.set(W, H)
    }
    R.copyFramebufferToTexture(originPx, backdrop.value)
    C.layers.set(1)
    R.autoClear = false
    R.render(S, C)
    R.autoClear = true
    C.layers.set(0)
  }
  uniforms.armed.value = mode === 'play' && !crawler.captive ? 1 : 0
  if (uniforms.armed.value) {
    rigTarget.setSize(W, H)
    R.setRenderTarget(rigTarget)
    R.setClearAlpha(0)
    R.clear()
    R.render(rigScene, eyeCam)
    R.setClearAlpha(1)
  }
  R.setRenderTarget(null)
  R.render(post, flat)
  draw(time.value)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// Keep the original cards and GPU assets as offline fallbacks.
const originalAds = cards.map((c) => c.cloneNode(true))
let adVersion = '',
  adBusy = false,
  liveMeshes = []
const requestedBuilding = new URLSearchParams(location.search).get('building')
function installAds(entries) {
  for (const m of liveMeshes) {
    S.remove(m)
    signMeshes.splice(signMeshes.indexOf(m), 1)
    m.dispose()
    m.material.map.dispose()
    m.material.dispose()
  }
  paidH = []
  paidV = []
  premH = []
  premV = []
  sharedFace = null
  sharedVert = false
  liveMeshes = []
  const menuAds = []
  for (const { ad, img } of entries) {
    const isVert = img.naturalHeight > img.naturalWidth
    const map = new T.Texture(img)
    map.colorSpace = T.SRGBColorSpace
    map.needsUpdate = true
    const mat = signFaces[0].material.clone()
    mat.map = map
    const m = new T.InstancedMesh(signFaces[0].geometry, mat, 600)
    m.count = 0
    m.frustumCulled = false
    S.add(m)
    signMeshes.push(m)
    liveMeshes.push(m)
    if (ad.id === requestedBuilding) {
      sharedFace = m
      sharedVert = isVert
    }
    for (let n = 0; n < [1, 1, 4, 10][ad.tier]; n++) {
      ;(isVert ? paidV : paidH).push(m)
      if (ad.tier >= 2) (isVert ? premV : premH).push(m)
    }
    if (ad.tier >= 2) menuAds.push({ ad, img })
  }
  cell = null
  city()
  cards.forEach((old, i) => {
    const card = originalAds[i].cloneNode(true),
      item = menuAds[i]
    if (item) {
      const { ad, img } = item
      card.href = ad.url
      card.dataset.custom = ad.name
      card.dataset.campaign = ad.id
      card.addEventListener('click', () => logCampaign(ad.id, 'clicks'))
      card.querySelector('img').replaceWith(img.cloneNode())
      card.querySelector('.work-tag').textContent = 'AD'
      for (const [j, el] of card.querySelectorAll('[data-work]').entries()) {
        el.removeAttribute('data-work')
        el.textContent = j ? ad.description : ad.name
      }
    }
    old.replaceWith(card)
    cards[i] = card
    picks[i].replaceChildren(card.querySelector('img').cloneNode())
  })
  applyLang()
  if (!menu.hidden && mode !== 'intro') showSlide(Math.max(0, slide))
}
async function syncCityAds() {
  if (adBusy || document.hidden) return
  adBusy = true
  try {
    const response = await fetch('/api/ads', { cache: 'no-store', signal: AbortSignal.timeout(9000) })
    if (!response.ok) throw Error()
    const list = await response.json()
    const version = JSON.stringify(list) + '|' + Math.floor(Date.now() / 120000)
    if (adVersion === version || (!list.length && !liveMeshes.length)) return
    for (const ad of list)
      ad.rank = ad.id === requestedBuilding ? -1 : -Math.log(Math.random()) / [1, 1, 4, 10][ad.tier]
    list.sort((a, b) => a.rank - b.rank)
    const chosen = [...new Set([...list.filter((a) => a.tier >= 2).slice(0, 3), ...list.slice(0, 12)])]
    const loaded = await Promise.allSettled(
      chosen.map(async (ad) => {
        const img = new Image()
        img.alt = ad.name
        img.src = '/api/ads?image=' + encodeURIComponent(ad.id)
        await img.decode()
        return { ad, img }
      })
    )
    installAds(loaded.filter((x) => x.status === 'fulfilled').map((x) => x.value))
    adVersion = loaded.every((x) => x.status === 'fulfilled') ? version : ''
  } catch {
    if (liveMeshes.length) installAds([])
    adVersion = ''
  } finally {
    adBusy = false
  }
}
function logCampaign(id, action) {
  fetch('/api/ads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, id }),
    keepalive: true,
  }).catch(() => {})
}
if (location.protocol === 'https:' || location.hostname === 'localhost') {
  let current = '',
    since = 0
  setInterval(() => {
    const card = cards[slide],
      id = card?.dataset.campaign
    const rect = card?.getBoundingClientRect()
    if (
      !id ||
      finishReveal ||
      document.hidden ||
      menu.hidden ||
      !rect.height ||
      rect.top < -rect.height / 2 ||
      rect.bottom > innerHeight + rect.height / 2
    ) {
      current = ''
      return
    }
    if (current !== id) {
      current = id
      since = performance.now()
    } else if (performance.now() - since >= 1000) {
      logCampaign(id, 'views')
      since = Infinity
    }
  }, 300)
  syncCityAds()
  setInterval(syncCityAds, 30000)
  document.addEventListener('visibilitychange', syncCityAds)
}

import { createLeaderboard } from './leaderboard.js'
// Global Leaderboard (Cloudflare D1 via /api/scores)
var updateBoardLang, onBoardPanel, resetBoardRun
{
  ;({ updateBoardLang, onBoardPanel, resetBoardRun } = createLeaderboard({
    getLang: () => lang,
    getFlight: () => flight,
    getAge: () => age,
    getMode: () => mode,
  }))
}
