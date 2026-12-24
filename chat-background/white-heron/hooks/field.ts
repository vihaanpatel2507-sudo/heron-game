// The living layer over the painted pictures. It is see-through: at a stop it adds wind, leaves, water, fire and rain
// and stirs his cape. While he runs it draws the meadow rushing by and plays his stride.
import {
  PI, abs, atan, buffer, clamp, cos, dot, dt, exp, first, floor, fract, fwidth, length, max, min, mix, mod, picture,
  pointers, pow, scene, shader, shapes, sin, size, smoothstep, step, table, tanh, time, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const V = values({
  /** 0 home, 1 torii, 2 lake, 3 bamboo, 4 camp, 5 banners, 6 on the path. */
  stop: [0, 6],
  /** 0 day, 1 golden hour, 2 night. */
  hour: [0, 2],
  /** 1 while mist covers a change of picture. */
  veil: [0, 1],
  rain: [0, 1],
  /** Metres a second. */
  wind: [0, 12],
})

const stop = () => floor(V.stop + 0.5)
const hour = () => floor(V.hour + 0.5)
const isStop = (n: number) => step(abs(V.stop - n), 0.5)
const isNight = () => step(1.5, V.hour)
const isDusk = () => step(abs(V.hour - 1), 0.5)

// The colour of the grass in each picture: in shade, then in light. Rows run stop by stop, day, dusk, night.
const SHADE = table([
  [0.11, 0.13, 0.06], [0.07, 0.1, 0.04], [0.1, 0.12, 0.09],
  [0.16, 0.16, 0.07], [0.09, 0.1, 0.05], [0.1, 0.13, 0.09],
  [0.16, 0.14, 0.06], [0.09, 0.09, 0.04], [0.11, 0.12, 0.09],
  [0.24, 0.2, 0.09], [0.14, 0.13, 0.06], [0.13, 0.13, 0.1],
  [0.2, 0.13, 0.05], [0.11, 0.07, 0.04], [0.16, 0.08, 0.05],
  [0.18, 0.15, 0.07], [0.09, 0.09, 0.05], [0.08, 0.1, 0.08],
  [0.11, 0.13, 0.06], [0.07, 0.1, 0.04], [0.1, 0.12, 0.09],
])
const LIT = table([
  [0.42, 0.4, 0.18], [0.27, 0.27, 0.12], [0.3, 0.31, 0.21],
  [0.47, 0.43, 0.21], [0.23, 0.24, 0.12], [0.26, 0.3, 0.22],
  [0.5, 0.43, 0.21], [0.25, 0.25, 0.13], [0.31, 0.33, 0.25],
  [0.58, 0.48, 0.25], [0.33, 0.3, 0.16], [0.34, 0.34, 0.26],
  [0.62, 0.45, 0.2], [0.55, 0.3, 0.12], [0.6, 0.34, 0.15],
  [0.55, 0.46, 0.22], [0.31, 0.29, 0.16], [0.36, 0.36, 0.28],
  [0.42, 0.4, 0.18], [0.27, 0.27, 0.12], [0.3, 0.31, 0.21],
])
const MIST = table([[0.4, 0.46, 0.52], [0.5, 0.43, 0.31], [0.1, 0.13, 0.17]])
const LEAF = table([
  [0.62, 0.07, 0.05], [0.6, 0.16, 0.06], [0.5, 0.46, 0.34], [0.46, 0.5, 0.18], [0.5, 0.36, 0.14], [0.55, 0.46, 0.24],
  [0.62, 0.07, 0.05],
])
const shade = () => SHADE.at(stop() * 3 + hour())
const lit = () => LIT.at(stop() * 3 + hour())
const mist = () => MIST.at(hour())

const hash = (n: number) => fract(sin(n * 127.1) * 43758.5453)
const hash2 = (x: number, y: number) => fract(sin(x * 127.1 + y * 311.7) * 43758.5453)
const step1 = () => clamp(dt, 0.004, 0.05)

// The pictures fill the window as a 1440 by 900 sheet that keeps its shape, so everything here is placed on that sheet:
// u from its middle, v from its foot, both in sheet heights.
const tall = () => max(size.x / 1.6, size.y)
const onSheet = (at: vec2) => vec2((at.x - size.x * 0.5) / tall(), (at.y - size.y * 0.5) / tall() + 0.5)
const clip = (s: vec2) => vec2((s.x * tall()) / (size.x * 0.5), ((s.y - 0.5) * tall()) / (size.y * 0.5))
const uvOf = (s: vec2) => vec2((s.x * tall()) / size.x + 0.5, ((s.y - 0.5) * tall()) / size.y + 0.5)
const wide = () => size.x / tall()

// Noise that repeats, kept as a picture: x soft, y soft again, z fine.
const tile = (x: number, y: number, n: number, seed: number) => {
  const i = floor(x)
  const j = floor(y)
  const u = smoothstep(0, 1, x - i)
  const v = smoothstep(0, 1, y - j)
  const at = (a: number, b: number) => hash2(mod(i + a, n) + seed, mod(j + b, n) + seed * 3.1)
  return mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v)
}
const noise: Buffer = buffer({ size: [256, 256], float: 16, filter: 'mipmap', wrap: 'repeat', once: true }, p => {
  let soft = 0
  let other = 0
  for (let o = 0; o < 5; o++) {
    const n = 4 * pow(2, o)
    const a = pow(0.5, o + 1)
    soft += tile(p.uv.x * n, p.uv.y * n, n, o) * a
    other += tile(p.uv.x * n, p.uv.y * n, n, o + 20) * a
  }
  return vec4(soft, other, tile(p.uv.x * 64, p.uv.y * 64, 64, 9), 1)
})

// 0: mist, whether he is running, metres run, metres of wind gone by.
const state: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const s = state.at(vec2(0, 0))
  const h = step1()
  // The strip of his stride carries a pink mark in its corner; a stop's picture is clear there.
  const mark = scene.sample(vec2(0.004, 0.003))
  const running = step(0.5, mark.r) * step(mark.g, 0.3)
  const cover = mix(s.x, V.veil, 1 - exp(-h * mix(2.1, 6, step(s.x, V.veil))))
  if (first) return vec4(V.veil, running, 0, 0)
  return vec4(cover, running, (s.z + h * 5) * running, mod(s.w + h * (0.4 + V.wind), 4096))
})
const veil = () => state.at(vec2(0, 0)).x
const running = () => state.at(vec2(0, 0)).y
const run = () => state.at(vec2(0, 0)).z
const blown = () => state.at(vec2(0, 0)).w

// Gust fronts roll across the field. Drag grows with the square of the wind, against the stem's stiffness.
const gust = (x: number, z: number) => {
  const g = noise.sample(vec2(x * 0.045 - blown() * 0.021, z * 0.03 + time * 0.004), 0).x
  return V.wind * (0.35 + 1.4 * smoothstep(0.3, 0.7, g))
}
const lean = (w: number) => tanh(0.018 * w * w + 0.012 * w)

// Damped springs across the window: the pointer parts the stems and they swing back. A click sends a ring out.
const push: Buffer = buffer({ size: [64, 36], float: 16, filter: 'linear' }, p => {
  const s = push.at(p.cell)
  const h = min(step1(), 0.034)
  let force = vec2(0, 0)
  for (const q of pointers) {
    const away = vec2(p.point - q.at)
    const near = exp(-dot(away, away) / 15000)
    const v = vec2(clamp((q.at - q.was) / h, -1500, 1500))
    force = vec2(force + (v * 0.075 + (away / max(length(away), 8)) * 46) * near * step(q.gone, 0))
    const ring = exp(-pow((length(away) - q.age * 420) / 60, 2)) * q.down * smoothstep(0.8, 0, q.age)
    force = vec2(force + (away / max(length(away), 1)) * ring * 70)
  }
  const vel = vec2(s.zw + (force - s.xy * 55 - s.zw * 4.5) * h)
  return first ? vec4(0) : vec4(clamp(s.xy + vel * h, -1.5, 1.5), clamp(vel, -30, 30))
})
const pushed = (at: vec2) => push.sample(uvOf(at)).xy

// The camera behind him while he runs: focal length in sheet heights, horizon, eye height, his distance and side.
const F = 1.1
const HOR = 0.4
const EYE = 1.4
const HE = 4.75
const SIDE = 2.05
const onScreen = (x: number, y: number, z: number) => vec2((F * x) / z, HOR + (F * (y - EYE)) / z)
/** The brow of the meadow he runs over, kept high enough to hide the strip of his stride on any window. */
const brow = (u: number) =>
  max(0.336 + 0.005 * sin(u * 4 + 1) + 0.007 * u, 0.5 + ((0.292 - 0.5) * size.y) / tall())

const under = picture(p => {
  const s = onSheet(p.point)
  const u = s.x
  const v = s.y
  let c = vec3(0, 0, 0)
  let a = 0

  if (running() > 0.5) {
    // The meadow floor, passing under him.
    const z = min((F * EYE) / max(HOR - v, 0.02), 60)
    const x = (u * z) / F
    const far = z + run()
    const lod = clamp(z * 0.09, 0, 5)
    const n = noise.sample(vec2(x * 0.16, far * 0.1), lod)
    const m = noise.sample(vec2(x * 0.9, far * 0.42), lod + 1.5)
    const trail = smoothstep(0.75, 0.2, abs(x - SIDE + (n.y - 0.5) * 0.9))
    const tone = 0.08 + 0.55 * n.x + 0.55 * (m.x - 0.4) + 0.16 * m.z
    const grass = vec3(mix(shade(), lit(), clamp(tone, 0, 1)))
    const soil = vec3(mix(shade(), lit(), 0.32 + 0.3 * m.y) * vec3(1.02, 0.86, 0.72))
    const near = vec3(mix(grass, soil, trail * 0.55) * mix(0.55, 1, smoothstep(3, 9, z)))
    c = vec3(mix(near * 1.1, mist(), 0.55 * smoothstep(9, 40, z)))
    a = smoothstep(0.0016, -0.0016, v - brow(u))
    c = vec3(c * a)
  } else {
    // His cape and the grass round him stir; the warp dies out before the edge of his patch.
    const isLow = isStop(4)
    const isWider = isStop(3)
    const at = vec2((u - mix(0.504, 0.48, max(isWider, isStop(6))) + isLow * 0.184) / 0.19, (v - 0.38 + isLow * 0.08) / 0.42)
    const inside = smoothstep(1, 0.55, length(at))
    if (inside > 0.001) {
      const g = gust(u * 9, 3) * 0.13
      const cape = exp(-pow((at.x + 0.38) / 0.36, 2) - pow((at.y - 0.02) / 0.42, 2)) * (1 - isStop(3) * 0.4)
      const wave = sin(time * 2.1 - at.y * 7 + at.x * 5) * 0.6 + sin(time * 3.4 - at.y * 12 + 2) * 0.28
      const stems = smoothstep(-0.35, -0.75, at.y)
      const blow = sin(time * 1.7 + u * 60 + noise.sample(vec2(u * 2, v * 2 - time * 0.05), 0).x * 9)
      const breath = sin(time * 1.25) * exp(-pow(at.x / 0.4, 2) - pow((at.y - 0.42) / 0.3, 2))
      const hit = pushed(s)
      const d = vec2(
        cape * wave * (0.0012 + 0.0028 * g) + stems * (blow * (0.0008 + 0.0018 * g) + hit.x * 0.006),
        cape * wave * 0.0009 - breath * 0.0011,
      )
      const q = scene.sample(uvOf(vec2(s - d * inside)))
      c = vec3(q.rgb)
      a = q.a
    }
    // The pond: light slides over it.
    const water = isStop(2) * smoothstep(0.285, 0.33, v + 0.012 * sin(u * 23)) * smoothstep(0.56, 0.52, v) * (1 - a)
    if (water > 0.001) {
      const z = 0.3 / max(0.62 - v, 0.05)
      const r1 = noise.sample(vec2(u * z * 0.9 + time * 0.012, z * 5.5 - time * 0.03), 1).x
      const r2 = noise.sample(vec2(u * z * 1.7 - time * 0.017, z * 11 + time * 0.041), 1).y
      const glint = smoothstep(0.52, 0.72, r1 * 0.5 + r2 * 0.5)
      // A ring spreads now and then from where the heron stands.
      const t = fract(time / 7)
      const w = length(vec2((u - 0.16) * 1, (v - 0.37) * 3.4))
      const ring = exp(-pow((w - t * 0.34) / 0.006, 2)) * smoothstep(1, 0.1, t) * smoothstep(0, 0.05, t)
      c = vec3(c + mist() * (glint * 0.16 + ring * 0.22) * water)
    }
  }
  // Mist lies in the valley and drifts with the wind.
  const band = smoothstep(0.3, 0.4, v) * smoothstep(0.62, 0.44, v) * (1 - a) * (1 - isStop(3)) * (1 - isStop(2) * 0.7)
  const puff = noise.sample(vec2(u * 0.28 - blown() * 0.0012, v * 0.9 + time * 0.002), 0)
  const fog = band * smoothstep(0.4, 0.75, puff.x * 0.6 + puff.y * 0.4) * mix(0.26, 0.5, V.rain)
  c = vec3(c + mist() * fog)
  a = a + (1 - a) * fog
  return vec4(clamp(c, 0, 1), clamp(a, 0, 1))
})

// One blade of grass, a bent strip that narrows to its tip. `rows` is how many bends it has.
const blade = (vertex: number, rows: number, root: vec2, high: number, thick: number, bend: number) => {
  const s = floor(vertex / 2) / rows
  const side = (vertex % 2) * 2 - 1
  const w = thick * (1 - s * s * 0.92)
  return {
    at: vec2(root.x + bend * s * s * high + side * w, root.y + high * s * (1 - 0.3 * bend * bend * s)),
    side,
    s,
  }
}
const bladePaint = (a: vec4, b: vec4) => {
  // Widened by a pixel and faded at the edge, so thin blades stay smooth.
  const cover = clamp((1 - abs(a.x)) / max(fwidth(a.x), 0.05) + 0.15, 0, 1) * (1 - veil()) * b.w
  const s = a.y
  const base = vec3(mix(shade() * 0.7, lit(), clamp(s * (0.45 + 0.75 * a.z), 0, 1)))
  // Light comes through the upper half of a blade.
  const through = vec3(lit() * vec3(1.12, 1.16, 0.8) * smoothstep(0.35, 1, s) * a.w * 0.6)
  // On the run the blades whip past, so their light and dark are drawn closer together and the field never flickers.
  const even = vec3(mix(base + through, mix(shade(), lit(), 0.5), running() * 0.24))
  const c = vec3(mix(even * (0.9 + 0.14 * a.x), mist(), b.x))
  return vec4(clamp(c, 0, 1) * cover, cover)
}
/** Row `i` of a stretch of meadow, farthest first. Each blade keeps its own shape as it comes nearer. */
const meadow = (vertex: number, i: number, count: number, near: number, long: number, across: number, rows: number) => {
  const run1 = (run() * count) / long
  const id = floor(run1) - i
  const z = near + long * (1 - (i + fract(run1)) / count)
  const aside = hash(mod(id, 7919) + 0.37) * 2 - 1
  const x = aside * (0.62 + 0.38 * abs(aside)) * across * 0.5
  const at = onScreen(x, 0, z)
  const trail = abs(x - SIDE)
  if (running() < 0.5 || abs(at.x) > wide() * 0.5 + 0.12 || trail < 0.08) return { hide: true as const }
  const seed = hash(mod(id, 7919) * 1.7 + 3)
  const patch = noise.sample(vec2(x * 0.07, (z + run()) * 0.07), 0).x
  const high = (0.16 + 0.62 * patch + 0.26 * seed) * smoothstep(-0.15, 0.9, trail) * (F / z)
  // He leaves the stems beside the trail swinging.
  const wake = smoothstep(1.3, 0.3, trail) * smoothstep(HE + 2.5, HE - 1, z) * sin(z * 5 + time * 5) * 0.4
  const hit = pushed(vec2(at.x, at.y + high * 0.6)).x
  const bend = clamp(lean(gust(x, z + run())) * 1.1 + (hash(mod(id, 7919) * 3.1) - 0.5) * 0.7 + wake + hit * 1.2, -1.3, 1.3)
  const b = blade(vertex, rows, at, high, max((0.0095 * F) / z, 0.0008), bend)
  const lift = smoothstep(brow(at.x) + 0.01, brow(at.x) - 0.004, at.y)
  return {
    at: clip(b.at),
    a: vec4(b.side, b.s, 0.35 + 0.9 * seed * (0.5 + patch), hash(mod(id, 7919) * 7.3)),
    b: vec4(0.58 * smoothstep(9, 30, z), 0, 0, lift * smoothstep(near, near + long * 0.1, z)),
  }
}
const farGrass = shapes(
  { count: 5, instances: 2600, cover: 0.3, draw: 'strip' },
  (v, i) => meadow(v, i, 2600, 16.8, 15, 50, 2),
  s => bladePaint(s.a, s.b),
)
const midGrass = shapes(
  { count: 5, instances: 3100, cover: 0.5, draw: 'strip' },
  (v, i) => meadow(v, i, 3100, 9.2, 8, 27, 2),
  s => bladePaint(s.a, s.b),
)
const hisGrass = shapes(
  { count: 7, instances: 3200, cover: 0.7, draw: 'strip' },
  (v, i) => meadow(v, i, 3200, HE, 4.7, 15.5, 3),
  s => bladePaint(s.a, s.b),
)

const corner = (v: number) => vec2(v === 1 || v === 3 || v === 4 ? 1 : -1, v === 2 || v === 4 || v === 5 ? 1 : -1)

// Silver-grass plumes and red spider lilies, standing a little above the meadow.
const heads = shapes(
  { count: 6, instances: 320, cover: 0.12 },
  (v, i) => {
    const pass = (run() * 320) / 15
    const id = mod(floor(pass) - i, 7919)
    const z = HE + 0.1 + 15 * (1 - (i + fract(pass)) / 320)
    const lily = step(0.62, hash(id * 5.7 + 1))
    // They grow in drifts, lilies near the trail.
    const x = mix((hash(id + 0.37) - 0.5) * 36, SIDE - 1.2 - 7 * pow(hash(id + 0.37), 1.6), lily)
    const at = onScreen(x, 0, z)
    const crowd = noise.sample(vec2(x * 0.05 + 0.4, (z + run()) * 0.05), 0).y
    if (running() < 0.5 || abs(at.x) > wide() * 0.5 + 0.1 || abs(x - SIDE) < 0.5 || crowd < mix(0.5, 0.42, lily)) {
      return { hide: true as const }
    }
    const seed = hash(id * 1.7 + 3)
    const bend = clamp(lean(gust(x, z + run())) * 1.2 + (seed - 0.5) * 0.5 + pushed(at).x, -1.2, 1.2)
    const high = mix(0.74 + 0.24 * seed, 0.56 + 0.2 * seed, lily)
    const q = corner(v)
    const s = q.y * 0.5 + 0.5
    const long = mix(0.42, 0.15, lily)
    const w = mix(0.075, 0.1, lily) * q.x
    const turn = bend * mix(0.8 + 0.6 * s, 0.4, lily)
    const spot = onScreen(
      x + bend * high * 0.5 + long * (s - lily * 0.5) * sin(turn) + w * cos(turn),
      high * (1 - 0.2 * bend * bend) + long * (s - lily * 0.5) * cos(turn) - w * sin(turn),
      z,
    )
    return {
      at: clip(spot),
      a: vec4(q, seed, lily),
      b: vec4(0.58 * smoothstep(9, 30, z), smoothstep(HE + 15, HE + 13, z), 0, 0),
    }
  },
  s => {
    let mask = 0
    let c = vec3(0, 0, 0)
    if (s.a.w > 0.5) {
      const r = length(s.a.xy)
      const th = atan(s.a.y, s.a.x)
      const petal = smoothstep(0.1, 0.32, (0.35 + 0.65 * pow(abs(cos(th * 2.5 + s.a.z * 6)), 0.7)) * 0.72 - r)
      const hair = smoothstep(0.9, 0.99, abs(cos(th * 5 + s.a.z * 9))) * smoothstep(1, 0.85, r) * step(-0.25, s.a.y)
      mask = max(petal, hair * 0.8)
      c = vec3(vec3(0.72, 0.075, 0.055) * (0.55 + 0.6 * r) * mix(mix(1, 0.85, isDusk()), 0.5, isNight()))
    } else {
      const y = s.a.y * 0.5 + 0.5
      const n = noise.sample(vec2(s.a.x * 0.1 + s.a.z, y * 0.05 - abs(s.a.x) * 0.05 + s.a.z * 7), 0)
      const body = pow(sin(PI * clamp(y * 0.9 + 0.07, 0, 1)), 0.7) * mix(0.95, 0.3, y)
      mask = smoothstep(0.05, 0.6, body - abs(s.a.x) + (n.z * 0.6 + n.x * 0.6 - 0.62) * 1.3) * 0.85
      c = vec3((lit() * 1.15 + 0.1) * (0.62 + 0.5 * n.z))
    }
    const cover = mask * s.b.y * (1 - veil())
    return vec4(clamp(mix(c, mist(), s.b.x), 0, 1) * cover, cover)
  },
)

// Him, running: twelve moments of one stride, kept side by side along the foot of the picture under this shader.
const runner = shapes(
  { count: 6, instances: 1, cover: 0.075 },
  v => {
    if (running() < 0.5) return { hide: true as const }
    const q = corner(v)
    const foot = onScreen(SIDE, 0, HE)
    return { at: clip(vec2(foot.x + q.x * 0.128, foot.y + (q.y * 0.5 + 0.5) * 0.414 - 0.004)), a: vec4(q * 0.5 + 0.5, 0, 0) }
  },
  s => {
    const f = floor(mod((run() / 3.8) * 12, 12))
    const at = (dx: number, dy: number) =>
      scene.sample(vec2((f + clamp(s.a.x + dx, 0.006, 0.994)) / 12, clamp(s.a.y + dy, 0.002, 0.995) * 0.28))
    const c = at(0, 0)
    // The strip is drawn small, so its edges are brought back up a little.
    const round = vec4((at(0.008, 0) + at(-0.008, 0) + at(0, 0.005) + at(0, -0.005)) * 0.25)
    const cover = clamp((c.a - 0.5) * 1.6 + 0.5, 0, 1) * (1 - veil())
    const sharp = vec3(clamp((c.rgb + (c.rgb - round.rgb) * 0.35) / max(c.a, 0.2), 0, 1))
    // Pink is the strip's own mark, never his.
    const isMark = step(0.5, sharp.r) * step(sharp.g, 0.25) * step(0.5, sharp.b)
    // The meadow shades his feet.
    const low = mix(0.62, 1.06, smoothstep(0, 0.35, s.a.y))
    return vec4(clamp(sharp * low, 0, 1) * cover * (1 - isMark), cover * (1 - isMark))
  },
)

// Close to the eye. On the run it is the meadow whipping past; at a stop, a fringe along the foot of the window.
const NEAR = 1150
const nearGrass = shapes(
  { count: 9, instances: NEAR, cover: 0.7, draw: 'strip' },
  (v, i) => {
    if (running() > 0.5) return meadow(v, i, NEAR, 1.7, HE - 1.9, 8.2, 4)
    if (i > 420) return { hide: true as const }
    const seed = hash(i * 1.7 + 3)
    const u = (hash(i + 0.37) - 0.5) * (wide() + 0.1)
    const patch = noise.sample(vec2(u * 0.9 + stop() * 0.31, 0.2), 0).x
    // Short under the message box, taller toward the corners.
    const edge = smoothstep(0.22, 0.75, abs(u))
    const high = (0.018 + 0.1 * smoothstep(0.35, 0.75, patch) * (0.4 + 0.6 * seed)) * (0.35 + 0.9 * edge)
    const root = vec2(u, 0.5 - (0.5 * size.y) / tall() - 0.012)
    const hit = pushed(vec2(u, root.y + high * 0.7)).x
    const bend = clamp(lean(gust(u * 5, 1)) * 1.2 + (hash(i * 3.1) - 0.5) * 0.9 + 0.05 * sin(time * 2.2 + u * 20) + hit * 1.6, -1.3, 1.3)
    const b = blade(v, 4, root, high, 0.0016 + 0.0016 * seed, bend)
    return { at: clip(b.at), a: vec4(b.side, b.s, 0.25 + 0.7 * seed, hash(i * 7.3)), b: vec4(0, 0, 0, 1) }
  },
  s => bladePaint(s.a, s.b),
)

// Leaves: maple at home, pine and maple at the shrine, reed down at the pond, bamboo in the grove.
const leaves = shapes(
  { count: 6, instances: 54, cover: 0.05 },
  (v, i) => {
    const seed = hash(i * 1.31 + 0.7)
    const deep = 0.35 + 0.9 * hash(i * 2.17)
    const roll = time * (0.8 + seed) + seed * 40
    const across = wide() + 0.3
    const flutter = sin(time * (1.1 + seed) + seed * 40)
    let at = vec2(
      mod(seed * 9 + (blown() * 0.03 + time * 0.02) * deep + flutter * 0.02, across) - across * 0.5,
      1.06 - mod(hash(i * 3.3) + time * (0.035 + 0.02 * seed) * deep + 0.012 * flutter, 1.12),
    )
    let grow = deep
    if (running() > 0.5) {
      // Running into them, they stream outward from the way ahead.
      const z = 0.8 + mod(hash(i * 5.1) * 9 - run() * 0.8, 9)
      const spot = onScreen((hash(i * 7.7) - 0.5) * 9, 0.4 + 2.6 * hash(i * 3.3) + 0.1 * flutter, z)
      at = vec2(spot)
      grow = min(2.6 / z, 1.3) * smoothstep(9.8, 7.5, z)
    }
    at = vec2(at + pushed(at) * 0.06 * deep)
    const q = corner(v)
    const w = 0.0068 * grow * mix(1, 0.6, isStop(2))
    const flat = 0.25 + 0.7 * abs(cos(roll * 0.8))
    const t = vec2(q.x * w, q.y * w * flat)
    const turn = roll * 0.6
    const spun = vec2(t.x * cos(turn) - t.y * sin(turn), t.x * sin(turn) + t.y * cos(turn))
    return { at: clip(vec2(at + spun)), a: vec4(q, seed, flat), b: vec4(grow, 0, 0, 0) }
  },
  s => {
    const slim = mix(1.15, 2.2, isStop(3))
    const mask = smoothstep(1, 0.72, length(vec2(s.a.x, s.a.y * (slim + 0.35 * s.a.x)))) * 0.92 * (1 - veil())
    const dim = mix(mix(1, 0.8, isDusk()), 0.42, isNight())
    const c = vec3(LEAF.at(stop()) * (0.6 + 0.5 * s.a.z) * (0.62 + 0.5 * s.a.w) * dim)
    return vec4(clamp(c, 0, 1) * mask, mask)
  },
)

// Sparks over the fire, and fireflies at night. Both only add light.
const sparks = shapes(
  { count: 6, instances: 34, cover: 0.06, blend: 'add' },
  (v, i) => {
    const seed = hash(i * 1.31 + 0.7)
    const fire = isStop(4)
    if (fire + isNight() < 0.5 || (fire < 0.5 && i > 15)) return { hide: true as const }
    const q = corner(v)
    if (fire > 0.5) {
      const life = fract(time * (0.16 + 0.14 * seed) + seed * 7)
      const sway = sin(time * 1.6 + seed * 50) * 0.022 * life + blown() * 0
      const at = vec2(0.299 + (hash(i * 4.7) - 0.5) * 0.05 + sway + life * life * 0.004 * gust(i * 0.3, 1), 0.2 + life * (0.2 + 0.32 * seed))
      const w = 0.0055 * (1 - life * 0.6)
      return { at: clip(vec2(at + pushed(at) * 0.05 + q * w)), a: vec4(q, smoothstep(0, 0.06, life) * smoothstep(1, 0.4, life), 0), b: vec4(1, 0.46, 0.13, 0) }
    }
    const slow = time * (0.05 + 0.04 * seed)
    const at = vec2(
      (hash(i * 4.7) - 0.5) * wide() + 0.09 * sin(slow * 5 + seed * 30),
      0.1 + 0.36 * hash(i * 8.3) + 0.035 * sin(slow * 7 + seed * 80),
    )
    const glow = smoothstep(0.1, 0.8, sin(time * (0.7 + 0.5 * seed) + seed * 60))
    return { at: clip(vec2(at + pushed(at) * 0.05 + q * 0.009)), a: vec4(q, glow * 0.8, 0), b: vec4(0.62, 0.86, 0.34, 0) }
  },
  s => {
    const r = length(s.a.xy)
    const glow = (smoothstep(0.34, 0.08, r) + 0.24 * pow(max(1 - r, 0), 2)) * s.a.z * (1 - veil())
    return vec4(s.b.rgb * glow, 0)
  },
)

// Last, the air in front of everything: fire light, sunbeams, rain, and the mist that hides a change of picture.
const air = shapes(
  { count: 3, instances: 1, cover: 1 },
  v => ({ at: vec2(v === 1 ? 3 : -1, v === 2 ? 3 : -1) }),
  p => {
    const s = onSheet(p.point)
    const u = s.x
    const v = s.y
    let c = vec3(0, 0, 0)
    let a = 0
    const calm = running()

    // Fire: tongues of flame climb over the painted ones, and their light breathes on the grass.
    const fire = isStop(4) * (1 - calm)
    if (fire > 0.5) {
      const d = vec2(u - 0.299, v - 0.155)
      const beat = noise.sample(vec2(time * 0.11, 0.3), 0).x * 0.7 + noise.sample(vec2(time * 0.31, 0.7), 0).y * 0.3
      const n = noise.sample(vec2(d.x * 2.6, d.y * 1.5 - time * 0.24), 0).x + 0.5 * noise.sample(vec2(d.x * 5.2 + 0.3, d.y * 2.8 - time * 0.4), 0).y
      const body = 1 - abs(d.x + (n - 0.75) * d.y * 0.55) / max(0.05 * (1 - d.y / 0.24), 0.004)
      const flame = smoothstep(0, 0.9, body) * smoothstep(-0.015, 0.02, d.y) * smoothstep(0.55, 0.95, n + 0.35 - d.y * 1.7)
      c = vec3(c + mix(vec3(0.9, 0.26, 0.05), vec3(1, 0.72, 0.32), flame) * flame * 0.55)
      c = vec3(c + vec3(0.34, 0.13, 0.035) * exp(-dot(d, d) * 9) * (beat - 0.3) * 1.1)
    }
    // The stone lantern at home.
    const lamp = isStop(0) * (1 - calm) * max(isNight(), isDusk() * 0.3)
    if (lamp > 0.05) {
      const d = vec2(u + 0.378, v - 0.335)
      const beat = noise.sample(vec2(time * 0.09, 0.6), 0).x
      c = vec3(c + vec3(0.4, 0.2, 0.06) * exp(-dot(d, d) * 42) * beat * lamp)
    }
    // Sunbeams slant down from the right.
    const beam = (1 - isNight()) * (1 - V.rain) * mix(0.35, 1, max(isDusk(), isStop(3)))
    if (beam > 0.01) {
      const w = u * 0.86 + v * 0.5
      const n = noise.sample(vec2(w * 0.55 + time * 0.0016, 0.13 + time * 0.0021), 1)
      const ray = smoothstep(0.46, 0.72, n.x * 0.7 + n.y * 0.3) * smoothstep(-0.5, 0.7, u) * smoothstep(0.12, 0.6, v)
      c = vec3(c + vec3(0.16, 0.125, 0.07) * ray * beam)
    }
    // Rain falls at terminal speed, so its slant is wind over fall speed.
    if (V.rain > 0.01) {
      let wet = 0
      for (const k of [0, 1, 2]) {
        const fall = 8 - k * 0.6
        const gap = 0.042 - k * 0.011
        const z = 2.2 + k * 2.4
        const x = (u + (v * V.wind) / fall) / gap + k * 17.3
        const col = floor(x)
        const along = fract(((v * z) / F + time * fall) / 5.2 + hash(col + k * 71))
        const streak = smoothstep(0, 0.012, along) * smoothstep(0.11, 0.012, along)
        wet += streak * smoothstep(0.0013 / gap, 0, abs(fract(x) - 0.5 - (hash(col * 3.3) - 0.5) * 0.7)) * (0.3 - k * 0.07)
      }
      const dull = 0.3 * V.rain
      c = vec3(c * (1 - dull) + mist() * 0.24 * V.rain * 0.55 + mist() * wet * V.rain)
      a = dull
    }
    // Mist rolls over everything while the picture changes.
    const cover = veil()
    if (cover > 0.002) {
      const n = noise.sample(vec2(u * 0.3 - time * 0.05, v * 0.5 + time * 0.01), 0)
      const m = noise.sample(vec2(u * 0.8 - time * 0.11, v * 1.1), 0)
      const thick = clamp(cover * 1.55 - (n.x * 0.75 + m.y * 0.35 - 0.2) * (1 - cover), 0, 1)
      const tint = vec3(mist() * (0.72 + 0.34 * n.y + 0.12 * m.x) * mix(0.72, 1, smoothstep(0, 0.6, v)))
      c = vec3(mix(c, tint, thick))
      a = mix(a, 1, thick)
    }
    return vec4(clamp(c, 0, 1), clamp(a, 0, 1))
  },
)

export default shader({
  fps: 30,
  passes: [noise, state, push, under, farGrass, midGrass, hisGrass, heads, runner, nearGrass, leaves, sparks, air],
})
