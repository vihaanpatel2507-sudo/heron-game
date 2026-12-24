import {
  PI, abs, atan, buffer, clamp, composer, cos, dot, dt, exp, first, floor, fract, fwidth, length, max, min, mix, mod,
  normalize, picture, pointers, pow, px, shader, shapes, sin, size, smoothstep, sqrt, step, table, tanh, time, turn,
  values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Angles are radians. Azimuth 0 is straight ahead and grows to the right. Wind is metres a second.
const V = values({
  sunAlt: [-1.6, 1.6], sunAz: [-3.2, 3.2], moonAlt: [-1.6, 1.6], moonAz: [-3.2, 3.2],
  rain: [0, 1], stance: [0, 1], wind: [0, 12],
  /** How clear the scene is behind the words, 0 to 1. */
  see: [0, 1],
})

// The camera: focal length in window heights, the horizon, eye height and the samurai's distance in metres.
const F = 1.1
const HOR = 0.4
const EYE = 1
const HERO = 3.1

const hash = (n: number) => fract(sin(n * 127.1) * 43758.5453)
const hash2 = (x: number, y: number) => fract(sin(x * 127.1 + y * 311.7) * 43758.5453)
const cross = (a: vec3, b: vec3) => vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
const spin = (v: vec2, a: number) => vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a))
const luma = (c: vec3) => dot(c, vec3(0.25, 0.6, 0.15))

const aspect = () => size.x / max(size.y, 1)
const step1 = () => clamp(dt, 0.004, 0.04)
const dir = (alt: number, az: number) => vec3(sin(az) * cos(alt), sin(alt), cos(az) * cos(alt))
const day = () => smoothstep(-0.25, 0.12, V.sunAlt)

// The chat column, from the message box.
const colL = () => mix(0.27, composer.x, step(0.1, composer.z - composer.x))
const colR = () => mix(0.73, composer.z, step(0.1, composer.z - composer.x))
const heroX = () => (clamp(mix(colR(), 1, 0.5), 0.76, 0.87) - 0.5) * aspect() * HERO / F

// Noise that repeats, kept as a picture: x soft, y ridged, z fine, w soft again.
const tile = (x: number, y: number, n: number, seed: number) => {
  const i = floor(x)
  const j = floor(y)
  const u = smoothstep(0, 1, x - i)
  const v = smoothstep(0, 1, y - j)
  const at = (a: number, b: number) => hash2(mod(i + a, n) + seed, mod(j + b, n) + seed * 3.1)
  return mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v)
}
const noise: Buffer = buffer({ size: [512, 512], float: 16, filter: 'linear', wrap: 'repeat', once: true }, p => {
  const u = p.uv
  let soft = 0
  let ridge = 0
  let other = 0
  let weight = 1
  for (let o = 0; o < 6; o++) {
    const n = 4 * pow(2, o)
    const a = pow(0.5, o + 1)
    soft += tile(u.x * n, u.y * n, n, o) * a
    other += tile(u.x * n, u.y * n, n, o + 20) * a
    // Ridges carry detail only where they are high, as worn rock does.
    const r = 1 - abs(tile(u.x * n, u.y * n, n, o + 40) * 2 - 1)
    ridge += r * r * a * weight
    weight = clamp(r * r * 1.7, 0, 1)
  }
  return vec4(soft, ridge, tile(u.x * 128, u.y * 128, 128, 9), other)
})
const soft = (x: number, y: number) => noise.sample(vec2(x, y)).x

// One wind for everything: gust fronts roll downwind over the field.
const windAt = (x: number, z: number) => {
  const g = noise.sample(vec2((x - time * V.wind * 0.8) * 0.021, z * 0.012 + time * 0.004))
  return V.wind * (0.3 + 1.45 * smoothstep(0.28, 0.72, g.x)) * (0.92 + 0.16 * g.z)
}
// Drag grows with the square of the wind, against the stem's stiffness.
const lean = (w: number) => tanh(0.02 * w * abs(w))

// Eased pointer, for parallax and where he looks.
const cam: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  let x = 0.5
  let y = 0.5
  for (const p of pointers) {
    if (p.gone <= 0) {
      x = p.where.x
      y = p.where.y
    }
  }
  const was = cam.at(vec2(0, 0))
  const now = vec2(mix(was.xy, vec2(x, y), 1 - exp(-2.5 * step1())))
  return first ? vec4(0.5, 0.5, 0, 0) : vec4(now, 0, 0)
})
const eye = () => vec2((cam.at(vec2(0, 0)).x - 0.5) * 0.42, (cam.at(vec2(0, 0)).y - 0.5) * 0.12)
const project = (x: number, y: number, z: number, e: vec2) => vec2(F * (x - e.x) / z, HOR + F * (y - EYE - e.y) / z)
const clip = (s: vec2) => vec2(s.x / aspect() * 2, s.y * 2 - 1)

// Damped springs across the window: the pointer pushes the stems and they swing back.
const push: Buffer = buffer({ size: [64, 36], float: 16, filter: 'linear' }, p => {
  const s = push.at(p.cell)
  const h = step1()
  let force = vec2(0, 0)
  for (const q of pointers) {
    const away = vec2(p.point - q.at)
    const near = exp(-dot(away, away) / 9000)
    const v = vec2(clamp((q.at - q.was) / h, -1500, 1500))
    force = vec2(force + v * near * 0.05 * step(q.gone, 0))
    const ring = exp(-pow((length(away) - q.age * 420) / 60, 2)) * q.down * smoothstep(0.8, 0, q.age)
    force = vec2(force + away / max(length(away), 1) * ring * 70)
  }
  const vel = vec2(s.zw + (force - s.xy * 55 - s.zw * 4.5) * h)
  return first ? vec4(0) : vec4(clamp(s.xy + vel * h, -1.5, 1.5), clamp(vel, -30, 30))
})

// Sky light: Rayleigh and Mie scattering along the view, with the sunlight reddened by the air it crossed.
const BETA = vec3(0.055, 0.13, 0.3)
const RED = vec3(0.05, 0.165, 0.36)
const sky = (d: vec3) => {
  const S = dir(V.sunAlt, V.sunAz)
  const mu = dot(d, S)
  const view = 1 / (max(d.y, 0) + 0.1)
  const sun = 1 / (max(sin(V.sunAlt), 0) + 0.055)
  const lit = exp(min(V.sunAlt, 0) * 12)
  const tight = 0.1 / pow(max(1.62 - 1.6 * mu, 0.02), 1.5)
  const wide = 0.24 / pow(max(1.25 - 1 * mu, 0.02), 1.5)
  const thick = vec3(1 - exp(-BETA * view * 2.2))
  const tint = vec3(exp(-RED * sun * 0.85))
  const scatter = vec3((0.7 * (1 + mu * mu) * thick + (tight + wide) * mix(vec3(0.3, 0.27, 0.23), vec3(0.15, 0.19, 0.24), smoothstep(0.15, 0.6, V.sunAlt)) * (0.25 + 0.75 * thick.x)) * tint * lit)
  const dusk = vec3(vec3(0.03, 0.06, 0.15) * exp(-pow((V.sunAlt + 0.1) * 7, 2)) * (0.35 + max(d.y, 0)))
  const M = dir(V.moonAlt, V.moonAz)
  const moon = vec3(vec3(0.012, 0.019, 0.032) * (0.5 - 0.5 * dot(S, M)) * smoothstep(-0.05, 0.2, V.moonAlt) * (1 + 0.6 * pow(max(dot(d, M), 0), 6)))
  const clear = vec3(scatter + dusk + moon + vec3(0.003, 0.0055, 0.011))
  return vec3(mix(clear, vec3(luma(clear) * vec3(0.66, 0.74, 0.8) * 0.75), V.rain * 0.97))
}
// The cape's net of points, and the upright bands it is drawn in.
const COLS = 12
const DOWN = 16
const BANDS = 22
const bandDepth = (b: number) => {
  const x = (b + 0.5) / BANDS * (COLS - 1)
  const i = floor(x)
  return mix(cape.at(vec2(i, 10)).z + cape.at(vec2(i, 5)).z, cape.at(vec2(i + 1, 10)).z + cape.at(vec2(i + 1, 5)).z, x - i)
}
// Folds overlap, so the bands go farthest first. This finds which band is drawn at each turn.
const bandAt = (slot: number) => {
  let found = slot
  for (let a = 0; a < BANDS; a++) {
    const mine = bandDepth(a)
    let behind = 0
    for (let b = 0; b < BANDS; b++) {
      const z = bandDepth(b)
      if (z > mine || (z === mine && b < a)) behind += 1
    }
    if (behind === slot) found = a
  }
  return found
}
// Worked out once a frame. 0 key light, 1 its direction, 2 sky light from above, 3 light from the horizon.
const light: Buffer = buffer({ size: [BANDS, 2], float: 32, filter: 'nearest' }, p => {
  if (p.cell.y > 0.5) return vec4(bandAt(p.cell.x), 0, 0, 0)
  const S = dir(V.sunAlt, V.sunAz)
  const M = dir(V.moonAlt, V.moonAz)
  const up = smoothstep(-0.05, 0.04, V.sunAlt)
  const sun = vec3(exp(-(RED + 0.02) / (max(sin(V.sunAlt), 0) + 0.065)) * 4.2 * up)
  const moon = vec3(vec3(0.05, 0.075, 0.115) * (0.5 - 0.5 * dot(S, M)) * smoothstep(-0.03, 0.12, V.moonAlt) * (1 - up))
  const L = up > 0.5 ? S : M
  if (p.cell.x < 0.5) return vec4(vec3((sun + moon) * (1 - V.rain * 0.88)), 1)
  if (p.cell.x < 1.5) return vec4(normalize(vec3(L.x, max(L.y, 0.06), L.z)), 1)
  if (p.cell.x < 2.5) return vec4(sky(vec3(0, 0.9, 0.43)) * 0.65 + sky(vec3(0, 0.3, -0.95)) * 0.35, 1)
  return vec4(sky(vec3(-0.6, 0.12, 0.79)) * 0.5 + sky(vec3(0.6, 0.12, 0.79)) * 0.5, 1)
})
const keyLight = () => light.at(vec2(0, 0)).rgb
const keyDir = () => light.at(vec2(1, 0)).xyz
const skyLight = () => light.at(vec2(2, 0)).rgb
const haze = () => light.at(vec2(3, 0)).rgb

// Where the sun and moon hang in the window.
const bodyAt = (alt: number, az: number) => vec2(aspect() * 0.5 * clamp(az / 1.75, -1.6, 1.6), HOR + 0.56 * sin(alt))
const keyAt = () => (V.sunAlt > -0.05 ? bodyAt(V.sunAlt, V.sunAz) : bodyAt(V.moonAlt, V.moonAz))
const viewOf = (X: number, Y: number) => {
  const y = max(Y - HOR, 0) / (1 - HOR)
  const a = X / max(aspect() * 0.5, 0.1) * 1.75
  return vec3(normalize(vec3(sin(a), y * 1.1 + 0.012, cos(a))))
}

// Sky and clouds. Each cloud is lit by how much cloud stands between it and the sun.
const heavens = buffer({ scale: 0.3, float: 16, filter: 'linear' }, p => {
  const X = (p.uv.x - 0.5) * aspect()
  const y = max(p.uv.y - HOR, 0) / (1 - HOR)
  const d = viewOf(X, p.uv.y)
  const base = sky(d)
  const far = 1 / (y + 0.13)
  const drift = time * V.wind * 0.00022
  const q = vec2(X * far * 0.085 - drift, far * 0.16)
  const thick = (r: vec2) => {
    const a = noise.sample(vec2(r))
    const b = noise.sample(vec2(r * 3.1 + vec2(a.x * 0.22 - drift, a.w * 0.12)))
    return a.x * 0.66 + b.w * 0.34
  }
  const lo = mix(0.5, 0.3, V.rain)
  const n = thick(q)
  const cover = smoothstep(lo, lo + 0.2, n) * smoothstep(0, 0.1, y)
  const to = vec2(keyAt() - vec2(X, p.uv.y))
  const aim = vec2(to / max(length(to), 0.05) * vec2(0.022, -0.03))
  const block = smoothstep(lo - 0.05, lo + 0.3, thick(vec2(q + aim))) * 1.7
  const mu = max(dot(d, V.sunAlt > -0.05 ? dir(V.sunAlt, V.sunAz) : dir(V.moonAlt, V.moonAz)), 0)
  const silver = 0.35 + 1.5 * pow(mu, 10)
  const cloud = vec3(keyLight() * 0.34 * exp(-block * 1.5) * silver * (1 - V.rain * 0.5) + skyLight() * mix(0.62, 0.5, V.rain) * (1.15 - 0.45 * cover) + base * 0.22)
  return vec4(mix(base, cloud, cover * 0.93), cover)
})
// Haze takes the colour of the sky behind it, so it glows under the sun.
const airAt = (uvx: number) => heavens.sample(vec2(uvx, HOR + 0.035)).rgb
const fogged = (c: vec3, uvx: number, amount: number) => vec3(mix(c, airAt(uvx), clamp(amount, 0, 1)))

// The country beyond the field, in metres: foothills, then mountains, open down a valley.
const ground = (x: number, z: number) => {
  const b = noise.sample(vec2(x / 9000 + 0.63, z / 9000 + 0.21))
  const big = b.y * 0.72 + b.x * 0.34
  const mid = noise.sample(vec2(x / 2300 + 0.1, z / 2300 + 0.4)).y
  const fine = noise.sample(vec2(x / 420, z / 420)).x
  const wall = smoothstep(0, 1, abs(x + 260 + z * 0.1) / (260 + z * 0.33))
  const far = smoothstep(900, 6800, z)
  return (big * 1350 * far + mid * mix(60, 520, far)) * (0.28 + 0.85 * wall) * smoothstep(180, 1500, z) + fine * mix(10, 75, far) - 9
}
// Its shape never changes, so it is found once: how far each point is, and which way it faces.
const shape = buffer({ size: [960, 256], float: 32, filter: 'nearest', once: true }, p => {
  const slope = (p.uv.y * 0.3 - 0.012) / F
  const side = (p.uv.x - 0.5) * aspect() * 1.04 / F
  let z = 200
  let was = 200
  let hit = 0
  for (let i = 0; i < 60; i++) {
    if (EYE + slope * z < ground(side * z, z)) {
      hit = 1
      break
    }
    was = z
    z *= 1.07
  }
  if (hit < 0.5) return vec4(0)
  for (let i = 0; i < 6; i++) {
    const m = (was + z) * 0.5
    if (EYE + slope * m < ground(side * m, m)) z = m
    else was = m
  }
  const x = side * z
  const s = 5 + z * 0.005
  const n = vec3(normalize(vec3(ground(x - s, z) - ground(x + s, z), 2 * s, ground(x, z - s) - ground(x, z + s))))
  return vec4(z, n)
})
// The same country from above, for the shadows the hills cast as the sun moves.
const relief = buffer({ size: [512, 512], float: 16, filter: 'linear', once: true }, p => vec4(ground((p.uv.x - 0.5) * 16000, p.uv.y * 14000), 0, 0, 0))
const country = buffer({ size: [960, 256], float: 16, filter: 'linear' }, p => {
  const g0 = shape.at(p.cell)
  const z = g0.x
  if (z < 1) return vec4(0)
  const n = vec3(g0.yzw)
  const x = (p.uv.x - 0.5) * aspect() * 1.04 * z / F
  const y = EYE + (p.uv.y * 0.3 - 0.012) / F * z
  const L = keyDir()
  let sun = 1
  for (let i = 1; i < 2; i++) {
    const d = 170 + z * 0.09
    const top = relief.sample(vec2((x + L.x * d) / 16000 + 0.5, (z + L.z * d) / 14000)).x
    sun = min(sun, clamp(1.1 + (y + L.y * d - top) / (d * 0.2), 0, 1))
  }
  // Cedar on the slopes, autumn maple in patches, bare rock where it is steep.
  const h = noise.sample(vec2(x / 47, (z + y * 2) / 47))
  const wood = vec3(mix(vec3(0.022, 0.036, 0.026), vec3(0.2, 0.045, 0.02), smoothstep(0.52, 0.66, h.w) * 0.8) * (0.4 + 1.2 * h.z))
  const rock = vec3(vec3(0.13, 0.125, 0.12) * (0.55 + 0.9 * h.x))
  const skin = mix(wood, rock, smoothstep(0.8, 0.6, n.y + (h.x - 0.5) * 0.25))
  const c = vec3(skin * (keyLight() * max(dot(n, L), 0) * sun * 0.9 + skyLight() * (0.65 + 0.5 * n.y) + haze() * 0.25))
  // Fog thins with height and pools in the valleys, stirred by the wind.
  const pool = 0.6 + 0.9 * noise.sample(vec2(x / 3800 - time * V.wind * 0.00012, z / 5200)).x
  const low = 95 + V.rain * 260
  const dense = mix(0.00095, 0.0028, V.rain) * pool
  const depth = dense * z * low / max(y, 4) * (1 - exp(-max(y, 4) / low)) + z * mix(0.000075, 0.00022, V.rain)
  return vec4(fogged(c, p.uv.x, 1 - exp(-depth)), 1)
})

// The whole picture is drawn in linear light first, then developed like film at the end.
const back = buffer({ scale: 0.55, float: 16, filter: 'linear' }, p => {
  const e = eye()
  const X = (p.uv.x - 0.5) * aspect()
  const Y = p.uv.y
  const air = heavens.sample(p.uv)
  const open = 1 - air.a * 0.94
  const S = dir(V.sunAlt, V.sunAz)
  const M = dir(V.moonAlt, V.moonAz)
  let c = air.rgb

  // Stars, once the sun is well down.
  const g = vec2(vec2(X, Y) * 62)
  const id = vec2(floor(g))
  const h = hash2(id.x, id.y)
  const off = vec2(fract(g) - 0.5 - (vec2(hash(h * 91), hash(h * 57)) - 0.5) * 0.7)
  const star = smoothstep(0.08, 0, length(off)) * step(0.78, h) * (0.15 + 0.85 * pow(hash(h * 33), 3))
  c = vec3(c + star * vec3(0.16, 0.17, 0.2) * smoothstep(-0.12, -0.3, V.sunAlt) * open * (1 - V.rain) * smoothstep(HOR, 0.62, Y))

  // The sun, and a moon lit from where the sun really is, which gives its phase.
  const s = vec2(vec2(X, Y) - bodyAt(V.sunAlt, V.sunAz))
  const hot = vec3(exp(-RED / (max(S.y, 0) + 0.07)))
  c = vec3(c + hot * (smoothstep(0.03, 0.026, length(s)) * 11 + 0.014 / (0.012 + dot(s, s) * 30)) * smoothstep(-0.06, 0, V.sunAlt) * mix(1, 0.004, V.rain) * open)
  const m = vec2((vec2(X, Y) - bodyAt(V.moonAlt, V.moonAz)) / 0.034)
  const mr = dot(m, m)
  const right = vec3(normalize(vec3(M.z, 0, -M.x)))
  const over = vec3(normalize(vec3(-M.y * M.x, 1 - M.y * M.y, -M.y * M.z)))
  const n = vec3(right * m.x + over * m.y - M * sqrt(max(1 - mr, 0)))
  const spot = noise.sample(vec2(m * 0.09 + 0.3))
  const seas = 0.55 + 0.75 * smoothstep(0.36, 0.6, spot.x) + 0.12 * spot.z
  c = vec3(c + vec3(0.12, 0.12, 0.115) * (0.012 + smoothstep(0, 0.2, dot(n, S))) * seas * smoothstep(1, 0.94, mr) * smoothstep(-0.05, 0.02, V.moonAlt) * open * (1 - V.rain * 0.95) * (1 - day() * 0.6))

  // Mountains.
  // Low cloud swallows most of them in a storm.
  const land = vec4(country.sample(vec2((p.uv.x - 0.5) / 1.04 + 0.5 + e.x * 0.012, (Y - HOR + 0.012) / 0.3)) * (1 - V.rain * 0.72))
  const inside = step(HOR - 0.011, Y) * step(Y, HOR + 0.285)
  c = vec3(c * (1 - land.a * inside) + land.rgb * inside)

  // Two lines of trees across the plain, thinned by gaps and mist.
  for (const k of [0, 1]) {
    const z = 300 - k * 165
    const x = X * z / F + e.x
    const row = noise.sample(vec2(x / (420 - k * 130) + k * 0.37, 0.13 + k * 0.4))
    const leaf = noise.sample(vec2(x / 34, (Y - HOR) * z / F / 34 + k * 0.5))
    const tall = (smoothstep(0.42, 0.72, row.x) * 15 + 1.2) * (0.55 + 0.75 * row.z) + (leaf.x - 0.5) * 7 + (leaf.z - 0.5) * 1.4
    const top = HOR + (tall - EYE) * F / z
    const bark = vec3(mix(vec3(0.02, 0.028, 0.018), vec3(0.17, 0.05, 0.018), smoothstep(0.5, 0.62, row.w)) * (0.35 + 1.3 * leaf.x))
    const lit = vec3(bark * (skyLight() * 1.2 + keyLight() * 0.35 * (0.5 + leaf.z)))
    c = vec3(mix(c, fogged(lit, p.uv.x, 1 - exp(-z * mix(0.0021, 0.006, V.rain))), smoothstep(-0.0012, 0.0012, top - Y)))
  }

  // The field in perspective, with gusts rolling over it and cloud shadow.
  const depth = min(F * (EYE + e.y - 0.35) / max(HOR - Y, 0.0004), 900)
  const wx = X * depth / F + e.x
  const gust = windAt(wx, depth)
  const fine = noise.sample(vec2(wx * 0.23, depth * 0.045))
  const patch = noise.sample(vec2(wx * 0.013, depth * 0.009))
  const straw = vec3(mix(vec3(0.2, 0.11, 0.028), vec3(0.3, 0.22, 0.1), smoothstep(0.35, 0.65, patch.x)))
  const field = vec3(mix(straw, vec3(0.2, 0.05, 0.03), smoothstep(0.55, 0.68, patch.w) * 0.35) * (0.12 + 1.15 * fine.x * (0.45 + 0.9 * fine.z)))
  const back = pow(max(dot(normalize(vec3(X, (Y - HOR), F)), keyDir()), 0), 4)
  const shine = 0.25 + 0.11 * gust + back * 1.1
  // Close by, only shaded earth shows between the stems.
  const lit = vec3(field * (skyLight() * 0.85 + keyLight() * 0.34 * shine) * mix(0.22, 1, smoothstep(3, 14, depth)))
  const mist = 1 - exp(-depth * mix(0.0035, 0.012, V.rain) * (0.5 + patch.x))
  c = vec3(mix(c, fogged(lit, p.uv.x, mist), smoothstep(0.0012, -0.0012, Y - HOR)))
  // Ground mist drifting along the far edge.
  const bank = noise.sample(vec2(X * 0.12 - time * V.wind * 0.0006, Y * 0.9)).x
  c = fogged(c, p.uv.x, exp(-pow((Y - HOR - 0.004) * 38, 2)) * smoothstep(0.3, 0.75, bank) * 0.75)
  return vec4(c, 1)
})

const stage: Buffer = buffer({ float: 16, filter: 'mipmap' }, p => back.sample(p.uv))

// Stems grow in clumps that share a lean, a height and a colour.
const stemAt = (i: number, order: number, far: number, near: number) => {
  const z = 1 / mix(1 / far, 1 / near, order)
  const x = (hash(i + 0.37) - 0.5) * (aspect() + 0.3) * z / F
  const cx = floor(x * 2.6 + 0.4 * hash(floor(z * 2.6)))
  const cz = floor(z * 2.6)
  const clump = hash2(cx, cz)
  const by = x - heroX()
  const tall = 0.3 + 0.34 * clump + 0.2 * hash(i * 1.7 + 3) + 0.12 * exp(-by * by * 2 - pow(z - HERO, 2) * 2)
  return { x, z, tall, clump, turn: hash2(cx + 7, cz) - 0.5 }
}
const swayAt = (x: number, z: number, y: number, e: vec2) => {
  const base = project(x, y, z, e)
  const hit = push.sample(vec2(base.x / aspect() + 0.5, base.y))
  return clamp(lean(windAt(x, z)) * 1.05 + 0.05 * sin(time * 2.3 + x * 7 + z * 3) + hit.x * 1.3, -1.2, 1.2)
}
// Each instance is a curved tuft; six tapered blades are drawn on it.
const tuft = (vertex: number, i: number, order: number, far: number, near: number) => {
  const e = eye()
  const r = stemAt(i, order, far, near)
  const s = floor(vertex / 2) / 3
  const flip = vertex % 2 * 2 - 1
  const bend = swayAt(r.x, r.z, r.tall * 0.6, e) + r.turn * 0.35
  const out = bend * s * s * r.tall
  const high = r.tall * s * (1 - 0.3 * bend * bend * s)
  const wide = (0.042 + 0.0085 * r.z) * (0.75 + 0.45 * s)
  const at = project(r.x + out + flip * wide, high, r.z, e)
  return { at: clip(at), a: vec4(flip, s, r.clump, r.z), b: vec4(bend, hash(i * 3.1), at.x, at.y) }
}
const tuftPaint = (a: vec4, b: vec4) => {
  const L = keyDir()
  const uvx = b.z / aspect() + 0.5
  const view = normalize(vec3(b.z, b.w - HOR, F))
  // Light comes through a blade when the sun is behind it.
  const through = pow(max(dot(view, L), 0), 6) * 1.5
  const dry = vec3(mix(vec3(0.27, 0.15, 0.035), vec3(0.4, 0.3, 0.14), a.z))
  const soft = max(fwidth(a.x), 0.004)
  const fog = 1 - exp(-a.w * mix(0.0045, 0.016, V.rain))
  const fill = vec3(skyLight() * 0.95 + haze() * 0.25)
  const key = keyLight()
  const spread = a.y * a.y * 1.1 + 0.3
  const root = vec3(0.035, 0.04, 0.014)
  let tone = 0
  let red = 0
  let high = 0
  let cover = 0
  for (let k = 0; k < 5; k++) {
    const h = fract(b.y * 17.31 + k * 0.618)
    const g = fract(b.y * 31.73 + k * 0.381)
    const s = a.y / (0.5 + 0.5 * h)
    const w = (0.06 + 0.04 * g) * (1 - s * s)
    const off = a.x - (k * 0.325 - 0.65) - (g - 0.5) * spread
    const on = clamp((w - abs(off)) / soft + 0.5, 0, 1) * step(s, 1)
    tone = mix(tone, (0.5 + 0.75 * h) * (0.6 + 0.1 * k) * (0.75 + 2.5 * abs(off)), on)
    red = mix(red, step(0.9, g), on)
    high = mix(high, s, on)
    cover = cover + (1 - cover) * on
  }
  const hue = vec3(mix(root, mix(dry, vec3(0.2, 0.032, 0.022), red * 0.85), smoothstep(0.1, 0.8, high)))
  const face = 0.17 + 0.14 * abs(b.x) + 0.17 * max(L.y, 0) + through
  const c = vec3(hue * tone * mix(0.08, 1, smoothstep(0, 0.85, a.y)) * (fill + key * face) * max(cover, 0.01))
  return vec4(fogged(vec3(c / max(cover, 0.01)), uvx, fog) * cover, cover)
}
const FAR = 1500
const MID = 640
const NEAR = 520
const farStems = shapes({ count: 8, instances: FAR, cover: 0.9, draw: 'strip', into: stage }, (v, i) => tuft(v, i, i / FAR, 36, 8), s => tuftPaint(s.a, s.b))
const midStems = shapes({ count: 8, instances: MID, cover: 1.7, draw: 'strip', into: stage }, (v, i) => tuft(v, i + 2000, i / MID, 8, HERO + 0.08), s => tuftPaint(s.a, s.b))
const nearStems = shapes({ count: 8, instances: NEAR, cover: 1.6, draw: 'strip', into: stage }, (v, i) => tuft(v, i + 4000, i / NEAR, HERO - 0.02, 1.35), s => tuftPaint(s.a, s.b))

const corner = (v: number) => vec2(v === 1 || v === 3 || v === 4 ? 1 : -1, v === 2 || v === 4 || v === 5 ? 1 : -1)

// Silver-grass plumes: soft heads that droop downwind and burn white against the sun.
const plume = (v: number, i: number, order: number, far: number, near: number) => {
  const e = eye()
  const r = stemAt(i + 0.5, order, far, near)
  const tall = r.tall * 1.12 + 0.2
  const bend = swayAt(r.x, r.z, tall * 0.7, e) * 1.15 + r.turn * 0.4
  const q = corner(v)
  const s = q.y * 0.5 + 0.5
  const long = 0.19 + 0.1 * hash(i * 7.1)
  // The head bends further than the stem and keeps its length.
  const turn2 = bend * (0.85 + 0.5 * s)
  const w = 0.042 * q.x
  const x = r.x + bend * tall * 0.85 + long * s * sin(turn2) + w * cos(turn2)
  const y = tall * (1 - 0.26 * bend * bend) + long * s * cos(turn2) - w * sin(turn2)
  const at = project(x, y, r.z, e)
  if (abs(r.x - heroX() + 0.1) < 0.75 && r.z < HERO + 0.5) return { hide: true as const }
  return { at: clip(at), a: vec4(q.x, s, hash(i * 5.3), r.z), b: vec4(at, bend, 0) }
}
const plumePaint = (a: vec4, b: vec4) => {
  const n = noise.sample(vec2(a.x * 0.05 + a.z, a.y * 0.02 - abs(a.x) * 0.02 + a.z * 7))
  const m = noise.sample(vec2(a.x * 0.017 + a.z * 3, a.y * 0.05 + a.z))
  const body = pow(sin(PI * clamp(a.y * 0.9 + 0.07, 0, 1)), 0.7) * mix(0.95, 0.35, a.y)
  const strand = 0.45 * n.z + 0.35 * m.x + 0.4 * m.z
  const cover = smoothstep(0.08, 0.62, body * 0.9 - abs(a.x) + (strand - 0.62) * 1.5) * 0.72
  const through = pow(max(dot(normalize(vec3(b.x, b.y - HOR, F)), keyDir()), 0), 4) * 1.5
  const c = vec3(vec3(0.27, 0.215, 0.15) * (0.3 + 0.9 * strand) * (skyLight() + haze() * 0.35 + keyLight() * (0.22 + through)))
  return vec4(fogged(c, b.x / aspect() + 0.5, 1 - exp(-a.w * mix(0.0045, 0.016, V.rain))) * cover, cover)
}
const farPlumes = shapes({ count: 6, instances: 260, cover: 0.15, into: stage }, (v, i) => plume(v, i, i / 260, 24, HERO + 0.1), s => plumePaint(s.a, s.b))

// ---- The samurai. Modelled in metres from his own left, up and forward, then turned to look out over the field.
const TURN_S = 0.865
const TURN_C = 0.502
const place = (b: vec3) => vec3(-TURN_S * b.x - TURN_C * b.z, b.y, -TURN_C * b.x + TURN_S * b.z)
const unplace = (w: vec3) => vec3(-TURN_S * w.x - TURN_C * w.z, w.y, -TURN_C * w.x + TURN_S * w.z)

// Every part is a tube or shell between two points. Rows of five:
// top xyz and half width; foot xyz and half width; bow of the middle and swell; depth, squareness, arc, material;
// where the arc is centred in turns, flare of each row, number of rows, dome.
// 0 silk, 1 laced plates, 2 printed leather, 3 lacquered iron, 4 gilt, 5 skin, 6 scabbard, 7 steel, 8 cord, 9 feather silver, 10 riveted bowl
const PARTS = table([
  [-0.2, 1.41, 0, 0.08], [0, 0, 0, 0.09], [0, 0, 0, 0.02], [1, 2, 1, 0], [0, 0, 6, 0],
  [0, 0, 0, 0.064], [0, 0, 0, 0.04], [0, 0, 0, 0.004], [0.9, 2, 1, 3], [0, 0, 5, 0],
  [0, 0, 0, 0.034], [0, 0, 0, 0.028], [0, 0, 0, 0.012], [0.65, 2.2, 1, 2], [0, 0, 4, 0],
  [0, 0, 0, 0.015], [0, 0, 0, 0.005], [0, 0, -0.03, 0], [0.2, 2, 1, 7], [0, 0, 8, 0],
  [0, 0, 0, 0.016], [0, 0, 0, 0.015], [0, 0, 0, 0], [0.75, 2, 1, 8], [0, 0, 4, 0],
  [-0.045, 1.465, 0, 0.23], [-0.15, 1.13, 0, 0.24], [0, 0, 0, 0], [1, 2, 0.2, 1], [0.5, 0.005, 7, 0],
  [-0.1, 0.98, 0, 0.13], [-0.17, 0.25, 0.1, 0.1], [0, 0, 0, 0.05], [1, 2, 1, 0], [0, 0, 7, 0],
  [-0.16, 0.46, 0.1, 0.08], [-0.17, 0.05, 0.06, 0.055], [0, 0, 0, 0], [1, 2, 1, 3], [0, 0, 4, 0],
  [0.1, 0.98, 0, 0.13], [0.16, 0.25, -0.1, 0.1], [0, 0, 0, 0.05], [1, 2, 1, 0], [0, 0, 7, 0],
  [0.15, 0.46, -0.1, 0.08], [0.16, 0.05, -0.16, 0.055], [0, 0, 0, 0], [1, 2, 1, 3], [0, 0, 4, 0],
  [0, 1, 0, 0.19], [-0.01, 0.62, 0, 0.315], [0, 0, 0, -0.01], [0.86, 2.3, 0.235, 1], [0.5, 0.006, 5, 0],
  [0, 1, 0, 0.19], [0, 0.6, 0.02, 0.32], [0, 0, 0, -0.016], [0.86, 2.3, 0.235, 1], [0.25, 0.006, 5, 0],
  [0, 1, 0, 0.19], [0, 0.63, -0.015, 0.31], [0, 0, 0, -0.018], [0.86, 2.3, 0.235, 1], [0.75, 0.006, 5, 0],
  [0, 1, 0, 0.19], [0.015, 0.595, 0.01, 0.325], [0, 0, 0, -0.012], [0.86, 2.3, 0.245, 1], [0, 0.006, 5, 0],
  [0, 1.42, 0, 0.205], [0, 0.99, 0, 0.185], [0, 0, 0, 0.022], [0.8, 2.5, 1, 1], [0, 0.004, 8, 0],
  [0, 1.035, 0, 0.194], [0, 0.985, 0, 0.198], [0, 0, 0, 0.014], [0.82, 2.4, 1, 8], [0, 0, 3, 0],
  [0, 1.53, -0.01, 0.075], [0, 1.4, 0, 0.208], [0, 0, 0, 0.03], [0.74, 2.2, 1, 2], [0, 0, 5, 0],
  [0.24, 1, 0.2, 0.021], [0.3, 0.84, -0.66, 0.015], [0, -0.06, 0, 0], [0.55, 2, 1, 6], [0, 0, 8, 0],
  [0.236, 1.01, 0.2, 0.017], [0.2, 1.1, 0.42, 0.016], [0, -0.01, 0, 0], [0.75, 2, 1, 8], [0, 0, 5, 0],
  [0.238, 1, 0.2, 0.038], [0.234, 1.006, 0.216, 0.038], [0, 0, 0, 0], [0.9, 2, 1, 4], [0, 0, 1, 0],
  [0.2, 1.41, 0, 0.08], [0.34, 1.13, -0.07, 0.09], [0, 0, 0, 0.02], [1, 2, 1, 0], [0, 0, 6, 0],
  [0.34, 1.13, -0.07, 0.066], [0.25, 1.03, 0.15, 0.04], [0, 0, 0, 0.004], [0.9, 2, 1, 3], [0, 0, 5, 0],
  [0.25, 1.03, 0.15, 0.034], [0.225, 1.01, 0.23, 0.027], [0, 0, 0, 0.012], [0.65, 2.2, 1, 2], [0, 0, 4, 0],
  [0.045, 1.465, 0, 0.23], [0.15, 1.13, 0, 0.24], [0, 0, 0, 0], [1, 2, 0.2, 1], [0, 0.005, 7, 0],
  [0, 1.72, 0.02, 0.08], [0, 1.48, 0, 0.066], [0, 0, 0, 0.01], [1.1, 2, 1, 5], [0, 0, 5, 0],
  [0.025, 1.69, 0.125, 0.008], [0.14, 2.02, -0.06, 0.002], [0.045, 0.01, 0.03, 0.027], [0.12, 2, 1, 9], [0, 0, 8, 0],
  [0.03, 1.67, 0.125, 0.008], [0.26, 1.89, -0.08, 0.002], [0.045, 0.02, 0.03, 0.025], [0.12, 2, 1, 9], [0, 0, 8, 0],
  [-0.025, 1.69, 0.125, 0.008], [-0.14, 2.02, -0.06, 0.002], [-0.045, 0.01, 0.03, 0.027], [0.12, 2, 1, 9], [0, 0, 8, 0],
  [-0.03, 1.67, 0.125, 0.008], [-0.26, 1.89, -0.08, 0.002], [-0.045, 0.02, 0.03, 0.025], [0.12, 2, 1, 9], [0, 0, 8, 0],
  [0, 1.645, -0.01, 0.145], [0, 1.47, -0.03, 0.225], [0, 0, 0, 0], [1, 2, 0.72, 1], [0.75, 0.006, 5, 0],
  [0, 1.64, -0.005, 0.142], [0, 1.8, -0.005, 0.142], [0, 0, 0, 0], [1.08, 2, 1, 10], [0, 0, 8, 1],
  [0, 1.655, 0.02, 0.138], [0, 1.625, 0.06, 0.175], [0, 0, 0, 0], [1, 2, 0.34, 3], [0.25, 0, 2, 0],
  [0, 1.665, 0.03, 0.15], [0, 1.565, 0.05, 0.19], [0, 0, 0, 0], [1, 2, 0.1, 2], [0.07, 0, 3, 0],
  [0, 1.665, 0.03, 0.15], [0, 1.565, 0.05, 0.19], [0, 0, 0, 0], [1, 2, 0.1, 2], [0.43, 0, 3, 0],
  [0, 1.8, -0.005, 0.024], [0, 1.828, -0.005, 0.012], [0, 0, 0, 0.006], [1, 2, 1, 4], [0, 0, 3, 0],
])
const AROUND = 20

const figureAt = (vertex: number, instance: number, from: number) => {
  const id = floor(instance / 8) + from
  const seg = instance % 8
  const k1 = PARTS.at(id * 5 + 3)
  const k2 = PARTS.at(id * 5 + 4)
  const p0 = PARTS.at(id * 5)
  const p1 = PARTS.at(id * 5 + 1)
  const bow = PARTS.at(id * 5 + 2)
  const rows = k2.z
  if (seg >= rows) return { hide: true as const }
  const row = rows - 1 - seg
  const plates = k1.w === 1 ? 1 : 0
  const edge = vertex % 2
  const u = floor(vertex / 2) / AROUND
  const v = min((row + edge * (1 + 0.3 * plates)) / rows, 1.02)

  // The sword arm swings from his side to a guard in front of him.
  let A = vec3(p0.xyz)
  let B = vec3(p1.xyz)
  if (id < 4.5) {
    const t = V.stance
    const swing = t * t * (3 - 2 * t)
    const elbow = vec3(mix(vec3(-0.33, 1.13, -0.03), vec3(-0.43, 1.19, 0.1), swing))
    const hand = vec3(mix(vec3(-0.31, 0.89, 0.1), vec3(-0.33, 1.4, 0.2), swing))
    const way = vec3(normalize(mix(vec3(0.5, 0.1, 0.8), vec3(-0.2, 0.95, -0.1), swing)))
    if (id === 0) B = elbow
    if (id === 1) { A = elbow; B = hand }
    if (id === 2) { A = hand; B = vec3(hand + mix(vec3(0, -0.085, 0.01), vec3(0.05, 0.05, 0.03), swing)) }
    if (id === 3) { A = vec3(hand + way * 0.13); B = vec3(A + way * 0.76) }
    if (id === 4) { A = vec3(hand - way * 0.12); B = vec3(hand + way * 0.13) }
    if (id >= 2.5 && t < 0.12) return { hide: true as const }
  }
  if ((id === 18 || id === 19) && V.stance > 0.12) return { hide: true as const }
  // Breath, and the skirt stirring in the wind.
  const breath = 0.004 * sin(time * 1.5) * smoothstep(0.9, 1.3, A.y)
  const stir = id >= 10 && id < 14 ? lean(windAt(heroX(), HERO)) * 0.09 : 0
  const look = id >= 24 ? clamp((cam.at(vec2(0, 0)).x - 0.45) * -0.8, -0.45, 0.45) : 0

  const axis = vec3(normalize(B - A))
  const e1 = vec3(normalize(vec3(1, 0, 0) - axis * axis.x))
  const e2 = cross(axis, e1)
  const point = (uu: number, vv: number) => {
    const angle = (k2.x + (uu - 0.5) * k1.z) * 2 * PI
    const c = cos(angle)
    const s = sin(angle)
    const box = pow(pow(abs(c) + 0.0001, k1.y) + pow(abs(s) + 0.0001, k1.y), -1 / k1.y)
    const inRow = clamp(vv * rows - row, 0, 1.3)
    let w = mix(p0.w, p1.w, vv) + bow.w * 4 * vv * (1 - vv) + k2.y * inRow * inRow
    let along = vv
    if (k2.w > 0.5) {
      w = p0.w * cos(min(vv, 0.985) * PI * 0.5)
      along = sin(vv * PI * 0.5)
    }
    // Baggy silk gathers in folds.
    if (k1.w < 0.5) w += 0.008 * sin(angle * 5 + vv * 9 + id) * (0.3 + vv)
    const mid = vec3(mix(A, B, along) + bow.xyz * 4 * vv * (1 - vv))
    const q = vec3(mid + (e1 * c + e2 * s * k1.x) * w * box)
    const moved = vec3(q.x - stir * vv * vv * 0.6, q.y + breath, q.z - stir * vv * vv * 0.8)
    const h = spin(vec2(moved.x, moved.z), look)
    return vec3(h.x, moved.y, h.y)
  }
  const p = point(u, v)
  const pu = vec3(point(u + 0.012, v) - p)
  const pv = vec3(point(u, v + 0.03) - p)
  const n = place(vec3(normalize(cross(pu, pv))))
  const w = place(p)
  const e = eye()
  const z = HERO + w.z
  const wide = mix(p0.w, p1.w, v) * 2 * PI * k1.z
  return { at: clip(project(heroX() + w.x, w.y, z, e)), a: vec4(n, z), b: vec4((u - 0.5) * wide, plates > 0.5 ? row / max(rows - 1, 1) : v, edge * (1 + 0.3 * plates), id + k1.w * 64) }
}

// How much of the sun a round body between here and there blocks.
const block = (p: vec3, c: vec3, r: number, L: vec3) => {
  const d = vec3(c - p)
  const b = dot(d, L)
  const off = sqrt(max(dot(d, d) - b * b, 0))
  return 1 - smoothstep(r * 1.25, r * 0.6, off) * step(0.02, b)
}
const lit = (base: vec3, rough: number, metal: number, n: vec3, ray: vec3, sun: number, open: number) => {
  const L = keyDir()
  const back = vec3(-ray)
  const nl = max(dot(n, L), 0)
  const nv = max(dot(n, back), 0.02)
  const half = vec3(normalize(L + back))
  const nh = max(dot(n, half), 0)
  const a = rough * rough
  const d = nh * nh * (a * a - 1) + 1
  const shine = min(a * a / (PI * d * d), 30) * 0.25 / max(mix(nl, 1, a) * mix(nv, 1, a), 0.08)
  const f0 = vec3(mix(vec3(0.055), base, metal))
  const f = vec3(f0 + (1 - f0) * pow(1 - max(dot(back, half), 0), 5))
  // What the surface mirrors: straw below, haze at the horizon, sky above.
  const r = vec3(ray - n * 2 * dot(n, ray))
  const straw = vec3(vec3(0.2, 0.13, 0.05) * (skyLight() + keyLight() * 0.3))
  const around = vec3(mix(straw, mix(haze() * 1.25, skyLight(), smoothstep(0.1, 0.8, r.y)), smoothstep(-0.25, 0.08, r.y)))
  const edge = pow(1 - nv, 5)
  const mirror = vec3((f0 + (1 - f0) * edge * (1 - rough)) * around * (1 - rough * 0.55))
  // Open sky is brighter toward the sun, so even the shaded side turns from light to dark.
  const toward = clamp(dot(n, vec3(normalize(vec3(L.x, 0.25, L.z)))) * 0.5 + 0.5, 0, 1)
  const fill = vec3(mix(straw * 0.8, skyLight(), n.y * 0.5 + 0.5) * 0.7 + haze() * (0.06 + 0.75 * toward * toward * toward) * (1 - 0.6 * abs(n.y)))
  return vec3(base * (1 - metal) * (fill * open * 1.3 + keyLight() * nl * sun * 0.8) + f * shine * keyLight() * nl * sun * 0.7 + mirror * open)
}

const figurePaint = (a: vec4, b: vec4, uv: vec2) => {
  const e = eye()
  const ray = vec3(normalize(vec3((uv.x - 0.5) * aspect() / F, (uv.y - HOR) / F, 1)))
  let n = vec3(normalize(a.xyz))
  const facing = -dot(n, ray)
  const cover = smoothstep(0, max(fwidth(facing) * 1.3, 0.03), facing)
  if (facing < 0) return vec4(0)
  const w = vec3((uv.x - 0.5) * aspect() * a.w / F + e.x - heroX(), EYE + e.y + (uv.y - HOR) * a.w / F, a.w - HERO)
  const q = unplace(w)
  const m = floor((b.w + 0.5) / 64)
  const id = floor(b.w + 0.5) - m * 64
  const down = vec3(normalize(vec3(0, -1, 0) + n * n.y))
  const side = cross(n, down)
  const g = noise.sample(vec2(b.x * 1.7 + id * 0.13, b.y * 0.6 + id * 0.31))
  const worn = g.w
  const wet = V.rain

  let base = vec3(0.03, 0.045, 0.09)
  let rough = 0.8
  let metal = 0
  let open = 1
  if (m === 0) {
    // Silk: a small woven lozenge, and creases.
    const lattice = abs(fract(b.x * 21 + b.y * 9) - 0.5) + abs(fract(b.x * 21 - b.y * 9) - 0.5)
    base = vec3(mix(vec3(0.022, 0.045, 0.1), vec3(0.07, 0.11, 0.18), smoothstep(0.3, 0.2, abs(lattice - 0.5))))
    n = vec3(normalize(n + side * (g.x - 0.5) * 1.1 + down * (g.w - 0.5) * 0.7))
    rough = 0.62
  }
  if (m === 1) {
    // A laced row: silk cords stand side by side, and lacquered scale heads show at its foot.
    const r = clamp(b.z / 1.3, 0, 1)
    const row = b.y
    const cord = b.x / 0.0125
    const c = fract(cord) * 2 - 1
    const fine = smoothstep(0.9, 0.35, fwidth(cord))
    const scale = b.x / 0.025
    const h = fract(scale) * 2 - 1
    const scales = smoothstep(0.8, 0.84, r)
    // Lacing runs from heron white at the top to deep indigo at the hem.
    const silk = vec3(mix(mix(vec3(0.42, 0.38, 0.31), vec3(0.075, 0.12, 0.17), smoothstep(0, 0.4, row)), vec3(0.014, 0.03, 0.065), smoothstep(0.35, 0.95, row)))
    // Corner lacing: a wedge of undyed silk climbing one edge of the guards and skirt.
    const reach = id === 5 || id === 23 ? 0.15 : id >= 10 && id < 14 ? 0.25 : 0
    const wedge = reach > 0 ? smoothstep(-0.03, 0.03, b.x / reach * 0.5 + 0.5 + row * 0.62 - 1.12) : 0
    const mixed = vec3(mix(silk, vec3(0.36, 0.32, 0.26), wedge * 0.8))
    const plait = 0.82 + 0.18 * sin((r * 26 + abs(c) * 2) * 3)
    const lace = vec3(mixed * mix(0.8, (1 - 0.55 * c * c) * plait, fine) * (0.35 + 1.15 * worn) * (0.8 + 0.4 * hash(floor(cord) * 1.7 + row * 31)))
    const knot = smoothstep(0.35, 0.2, abs(abs(h) - abs(r - 0.92) * 9)) * step(0.99, row) * fine
    const plate = vec3(mix(vec3(0.012, 0.011, 0.012), vec3(0.55, 0.12, 0.03), knot))
    base = vec3(mix(lace, plate, scales))
    rough = mix(0.72, mix(0.24, 0.6, knot), scales)
    n = vec3(normalize(n + side * (mix(c * 0.55, h * 0.4, scales)) * fine - down * mix(0.12, 0.45 * smoothstep(0.9, 1, r), scales)))
    open = mix(1, 0.35, smoothstep(0.28, 0, r)) * (0.75 + 0.25 * mix(1, 1 - c * c, fine))
  }
  if (m === 2) {
    // Smoked deerskin, stencilled small, edged in gilt where it turns back beside the face.
    const dots = length(vec2(fract(b.x * 34) - 0.5, fract(b.y * 7) - 0.5))
    base = vec3(mix(vec3(0.05, 0.06, 0.1), vec3(0.4, 0.31, 0.19), smoothstep(0.3, 0.2, dots) * 0.6) * (0.7 + 0.6 * g.x))
    rough = 0.7
  }
  if (m === 3) {
    base = vec3(vec3(0.02, 0.018, 0.018) * (0.7 + 0.8 * worn))
    const strip = fract(b.x / 0.024) * 2 - 1
    n = vec3(normalize(n + side * strip * 0.5))
    rough = 0.3 + 0.25 * worn
  }
  if (m === 4) { base = vec3(0.75, 0.5, 0.2); metal = 1; rough = 0.35 }
  if (m === 5) { base = vec3(0.26, 0.14, 0.085); rough = 0.55; open = 0.35 }
  if (m === 6) {
    base = vec3(mix(vec3(0.035, 0.006, 0.005), vec3(0.6, 0.4, 0.16), step(0.92, fract(b.y * 5 + 0.05))))
    rough = 0.2
  }
  if (m === 7) { base = vec3(0.72, 0.75, 0.78); metal = 1; rough = 0.12 + 0.12 * smoothstep(-0.2, 0.2, b.x * 60 + 0.4 * sin(b.y * 38)) }
  if (m === 8) {
    const wrap = abs(fract(b.y * 7 + b.x * 26) - 0.5) + abs(fract(b.y * 7 - b.x * 26) - 0.5)
    base = vec3(vec3(0.5, 0.11, 0.03) * (0.45 + 0.7 * smoothstep(0.2, 0.7, wrap)))
    rough = 0.7
  }
  if (m === 9) {
    // White feathers: a quill with barbs slanting off it, tipped in black.
    const barb = 0.8 + 0.2 * sin(b.y * 210 - abs(b.x) * 500)
    base = vec3(mix(vec3(0.68, 0.67, 0.63) * barb, vec3(0.03), smoothstep(0.8, 0.9, b.y)))
    rough = 0.45
  }
  if (m === 10) {
    // The bowl: plates meeting at ribs, each with a line of rivets.
    const rib = fract(b.x / 0.056) * 2 - 1
    const stud = length(vec2(rib * 1.9, fract(b.y * 9) * 2 - 1))
    base = vec3(mix(vec3(0.03, 0.03, 0.034), vec3(0.6, 0.56, 0.48), smoothstep(0.93, 0.98, abs(rib))))
    n = vec3(normalize(n + side * (smoothstep(0.75, 1, abs(rib)) * rib * 0.9 + rib * 1.4 * smoothstep(0.62, 0.45, stud)) + down * (fract(b.y * 9) * 2 - 1) * 0.7 * smoothstep(0.62, 0.45, stud)))
    metal = 0.75
    rough = 0.34 + 0.2 * worn
  }
  rough = mix(rough, rough * 0.45, wet)
  base = vec3(base * (1 - wet * 0.35 * (1 - metal)))

  // Shadow of helmet, body, skirt and shoulder guard on whatever lies behind them.
  const L = unplace(keyDir())
  let sun = 1
  if (id < 24 && q.y < 1.55) sun = sun * block(q, vec3(0, 1.62, 0), 0.19, L)
  if (id < 14 || (id > 16.5 && id < 23.5)) sun = sun * block(q, vec3(0, 1.24, 0), 0.2, L)
  if (id < 10) sun = sun * block(q, vec3(0, 0.82, 0), 0.26, L)
  if (id !== 23 && id < 24) sun = sun * block(q, vec3(0.3, 1.3, 0), 0.14, L)
  if (id === 24) sun = 0
  // Creases darken where parts meet: under the helmet, under the arms, below the skirt.
  const tuck = 1 - 0.6 * smoothstep(0.12, 0.02, abs(q.y - 1.46)) * step(id, 23.5) * (1 - step(16.5, id) * 0.5)
  const under = id > 5.5 && id < 10 ? mix(0.25, 0.7, smoothstep(0.65, 0.3, q.y)) : 1
  const arm = (id === 14 || id === 15) ? mix(0.4, 1, smoothstep(0.02, 0.2, abs(q.x - 0.13) + max(q.z, 0) * 0.4)) : 1
  const c = lit(base, clamp(rough, 0.08, 1), metal, n, ray, sun, open * tuck * under * arm)
  return vec4(fogged(c, uv.x, 0.015 + 0.05 * V.rain) * cover, cover)
}
const figureBack = shapes({ count: 42, instances: 136, cover: 0.28, draw: 'strip', into: stage }, (v, i) => figureAt(v, i, 0), s => figurePaint(s.a, s.b, s.uv))
const figureFront = shapes({ count: 42, instances: 144, cover: 0.13, draw: 'strip', into: stage }, (v, i) => figureAt(v, i, 17), s => figurePaint(s.a, s.b, s.uv))

// ---- The cape: real cloth. A net of points falls, catches the wind, and is pulled back to its own lengths.
// Rows 0 to 15 hold where each point is, rows 16 to 31 where it was a step ago. Metres, from his feet.
const LONG = 1.12 / (DOWN - 1)
const wideAt = (j: number) => mix(0.46, 1.25, j / (DOWN - 1)) / (COLS - 1)
const pinAt = (i: number) => {
  const s = i / (COLS - 1) - 0.5
  return place(vec3(-0.42 * s, 1.455 - 0.05 * abs(s) + 0.004 * sin(time * 1.5), -0.135 - 0.05 * cos(s * PI) + 0.012 * sin(i * 2.4)))
}
const cape: Buffer = buffer({ size: [COLS, DOWN * 2], float: 32, filter: 'nearest', repeat: 14 }, c => {
  const i = c.cell.x
  const old = c.cell.y >= DOWN
  const j = old ? c.cell.y - DOWN : c.cell.y
  const pin = pinAt(i)
  const s = i / (COLS - 1) - 0.5
  if (first) return vec4(pin + vec3(s * 0.2 * j / DOWN + 0.02 * j, -LONG * j * 0.93, -0.012 * j), 0)
  const now = cape.at(vec2(i, j)).xyz
  const h = step1()
  if (turn === 0) {
    if (old) return vec4(now, 0)
    if (j === 0) return vec4(pin, 0)
    const was = cape.at(vec2(i, j + DOWN)).xyz
    const vel = vec3(clamp((now - was) / h, -9, 9))
    const l = cape.at(vec2(max(i - 1, 0), j)).xyz
    const r = cape.at(vec2(min(i + 1, COLS - 1), j)).xyz
    const u = cape.at(vec2(i, j - 1)).xyz
    const d = cape.at(vec2(i, min(j + 1, DOWN - 1))).xyz
    const n = vec3(normalize(cross(vec3(r - l), vec3(d - u)) + vec3(0, 0, 0.00001)))
    // Only wind across the cloth pushes it. Eddies make it snap and roll.
    const w = windAt(heroX() + now.x, HERO) * 1.05
    const t = noise.sample(vec2(now.x * 0.35 - time * 0.42, now.y * 0.4 + time * 0.11))
    const air = vec3(w * (0.4 + 0.7 * t.x), w * (t.w - 0.4) * 0.9, w * (-1.25 + 0.9 * t.y))
    const rel = vec3(air - vel)
    const across = dot(rel, n)
    const raw = vec3(n * across * abs(across) * 0.3 + rel * 0.3)
    // Heavy wool, heavier still when soaked, never lifts much past the slant of a strong wind.
    const most = mix(11, 6.5, V.rain)
    const push1 = vec3(raw * most / (most + length(raw)) * 1.35)
    const acc = vec3(vec3(0, -9.8, 0) + push1)
    return vec4(now + vel * h * 0.985 + acc * h * h, 0)
  }
  if (old || j === 0) {
    // The older copy waits until the end of the step, when it takes the place before the pull.
    return cape.at(c.cell)
  }
  let sum = vec3(0, 0, 0)
  let count = 0
  const pull = (di: number, dj: number, rest: number, stiff: number) => {
    const a = i + di
    const b = j + dj
    if (a >= 0 && a < COLS && b >= 0 && b < DOWN) {
      const to = vec3(cape.at(vec2(a, b)).xyz - now)
      const len = max(length(to), 0.0001)
      sum = vec3(sum + to * (1 - rest / len) * stiff * (b === 0 ? 1 : 0.5))
      count += 1
    }
  }
  const across = wideAt(j)
  pull(-1, 0, across, 1)
  pull(1, 0, across, 1)
  pull(0, -1, LONG, 1)
  pull(0, 1, LONG, 1)
  const slant = sqrt(across * across + LONG * LONG)
  pull(-1, -1, slant, 0.5)
  pull(1, -1, slant, 0.5)
  pull(-1, 1, slant, 0.5)
  pull(1, 1, slant, 0.5)
  let next = vec3(now + sum / max(count, 1) * 1.7)
  // Never further from its pin than the cloth is long.
  const line = vec3(next - pin)
  const far = length(line)
  const most = LONG * j * 1.03 + abs(s) * 0.35 * j / DOWN
  if (far > most) next = vec3(pin + line * most / far)
  // Keep it outside his back and skirt.
  const body = unplace(next)
  const girth = body.y > 1 ? 0.225 : mix(0.24, 0.4, clamp((1 - body.y) / 0.4, 0, 1))
  const round = length(vec2(body.x, body.z * 1.18))
  if (round < girth) {
    const out = girth / max(round, 0.01)
    next = place(vec3(body.x * out, body.y, body.z * out))
  }
  return vec4(next.x, max(next.y, 0.05), next.z, 0)
})
const clothAt = (u: number, v: number) => {
  const x = clamp(u, 0, 1) * (COLS - 1)
  const y = clamp(v, 0, 1) * (DOWN - 1)
  const i = min(floor(x), COLS - 2)
  const j = min(floor(y), DOWN - 2)
  const s = x - i
  const t = y - j
  const g = (a: number, b: number) => cape.at(vec2(clamp(i + a, 0, COLS - 1), clamp(j + b, 0, DOWN - 1))).xyz
  // Smooth across and down so the folds are round.
  const bend = (a: vec3, b: vec3, c: vec3, d: vec3, k: number) =>
    vec3(b + (c - a) * 0.5 * k + (a - b * 2.5 + c * 2 - d * 0.5) * k * k + (b * 1.5 - a * 0.5 - c * 1.5 + d * 0.5) * k * k * k)
  const line = (b: number) => bend(g(-1, b), g(0, b), g(1, b), g(2, b), s)
  return bend(line(-1), line(0), line(1), line(2), t)
}
const drape = shapes({ count: 58, instances: BANDS, cover: 0.3, draw: 'strip', into: stage }, (vertex, i) => {
  const u = (light.at(vec2(i, 1)).x + vertex % 2) / BANDS
  const v = floor(vertex / 2) / 28
  const p = clothAt(u, v)
  const du = vec3(clothAt(u + 0.04, v) - clothAt(u - 0.04, v))
  const dv = vec3(clothAt(u, v + 0.035) - clothAt(u, v - 0.035))
  const n = vec3(normalize(cross(du, dv)))
  const z = HERO + p.z
  return { at: clip(project(heroX() + p.x, p.y, z, eye())), a: vec4(n, z), b: vec4(u, v, 0, 0) }
}, s => {
  const ray = vec3(normalize(vec3((s.uv.x - 0.5) * aspect() / F, (s.uv.y - HOR) / F, 1)))
  const g = noise.sample(vec2(s.b.x * 0.55, s.b.y * 0.42))
  const f = noise.sample(vec2(s.b.x * 3.1, s.b.y * 0.35 + 0.4))
  let n = vec3(normalize(s.a.xyz))
  if (dot(n, ray) > 0) n = vec3(-n)
  n = vec3(normalize(n + vec3((g.x - 0.5) * 0.7, (f.x - 0.5) * 0.25, (g.w - 0.5) * 0.7)))
  // Madder-dyed wool, darker at the hem where mud and rain have worked in, with a frayed edge.
  const hem = smoothstep(0.78, 1, s.b.y + (g.x - 0.5) * 0.3)
  const weave = 0.86 + 0.14 * sin(s.b.x * 520) * sin(s.b.y * 560)
  const stripe = smoothstep(0.012, 0.007, abs(s.b.y - 0.9)) * (0.4 + 0.6 * f.x)
  const dye = vec3(mix(vec3(0.12, 0.02, 0.016), vec3(0.032, 0.012, 0.012), hem) * (0.65 + 0.7 * f.x) * weave)
  const base = vec3(mix(dye, vec3(0.34, 0.3, 0.22), clamp(stripe, 0, 1) * 0.75) * (1 - V.rain * 0.35))
  const L = keyDir()
  const w = vec3((s.uv.x - 0.5) * aspect() * s.a.w / F + eye().x - heroX(), EYE + eye().y + (s.uv.y - HOR) * s.a.w / F, s.a.w - HERO)
  const q = unplace(w)
  const sun = block(q, vec3(0, 1.62, 0), 0.18, unplace(L)) * block(q, vec3(0, 1.2, 0), 0.19, unplace(L))
  const through = max(-dot(n, L), 0) * 0.3 * sun
  const c = vec3(lit(base, mix(0.85, 0.5, V.rain), 0, n, ray, sun, mix(0.45, 1, smoothstep(0, 0.3, s.b.y))) + base * vec3(1.3, 0.7, 0.5) * keyLight() * through)
  const torn = 1 - 0.035 * f.z - 0.03 * smoothstep(0.55, 0.75, f.x)
  const cover = smoothstep(torn, torn - 0.012, s.b.y) * smoothstep(0, 0.012, s.b.x) * smoothstep(1, 0.988, s.b.x)
  return vec4(fogged(c, s.uv.x, 0.015 + 0.05 * V.rain) * cover, cover)
})

// Petals: two rows of texels, position then velocity. Gravity, drag with the square of the speed, wind and the pointer.
const COUNT = 90
const petals: Buffer = buffer({ size: [COUNT, 2], float: 32, filter: 'nearest' }, p => {
  const i = p.cell.x
  const wide = aspect() * 0.62
  const seed = hash(i * 1.31 + 0.7)
  const z = 1.5 + 8 * hash(i * 2.17)
  const reach = wide * z / F
  if (first) {
    return p.cell.y < 0.5 ? vec4((seed * 2 - 1) * reach, 0.1 + 3 * hash(i * 3.3), z, 0) : vec4(1, -0.5, 0, 0)
  }
  const pos = petals.at(vec2(i, 0))
  const vel = petals.at(vec2(i, 1))
  const h = step1()
  // Lift swings side to side as a petal tumbles.
  const flutter = sin(time * (2 + 1.5 * seed) + seed * 40)
  const air = vec2(windAt(pos.x, pos.z) * 0.6 + flutter * 0.5, 0.25 * flutter * flutter)
  const rel = vec2(vel.xy - air)
  const fall = 0.85 + 0.5 * seed + V.rain * 1.6
  const acc = vec2(vec2(0, -9.8) - rel * length(rel) * 9.8 / (fall * fall))
  const spot = project(pos.x, pos.y, pos.z, eye())
  const at = vec2((spot.x / aspect() + 0.5) * size.x, spot.y * size.y)
  let kick = vec2(0, 0)
  for (const q of pointers) {
    const away = vec2(at - q.at)
    const v = vec2(clamp((q.at - q.was) / h, -2500, 2500))
    kick = vec2(kick + v * exp(-dot(away, away) / 12000) * 0.02 * step(q.gone, 0))
    kick = vec2(kick + away / max(length(away), 1) * exp(-dot(away, away) / 50000) * 70 * q.down * smoothstep(0.25, 0, q.age))
  }
  // Drag is stiff, so it is held to what one step can take.
  const next = vec2(vel.xy + clamp((acc + kick) * h, -1.6, 1.6))
  const moved = vec2(pos.xy + next * h)
  const lost = moved.y < 0.02 || moved.x > reach * 1.08 || moved.x < -reach * 1.15
  if (p.cell.y > 0.5) return lost ? vec4(V.wind * 0.4, -0.4, 0, 0) : vec4(clamp(next, -9, 9), 0, 0)
  const again = hash(seed * 91 + floor(time * 3) * 0.37)
  const born = again < 0.5
    ? vec4(-reach * 1.1, 0.4 + again * 5, z, 0)
    : vec4((again * 4 - 3) * reach, EYE + (1 - HOR) * z / F + 0.2, z, 0)
  return lost ? born : vec4(moved, z, 0)
})
const drift = shapes({ count: 6, instances: COUNT, cover: 0.06, into: stage }, (v, i) => {
  const pos = petals.at(vec2(i, 0))
  const seed = hash(i * 1.31 + 0.7)
  const at = project(pos.x, pos.y, pos.z, eye())
  const q = corner(v)
  const roll = time * (0.8 + seed) + seed * 20
  const w = (0.013 + 0.007 * seed) * F / pos.z
  const t = spin(vec2(q.x * w, q.y * w * (0.25 + 0.6 * abs(cos(roll * 0.8)))), roll * 0.6)
  return { at: clip(vec2(at + t)), a: vec4(q, seed, pos.z), b: vec4(at, cos(roll * 0.8), 0) }
}, s => {
  const soft = smoothstep(2.6, 1.5, s.a.w) * 0.6
  const mask = smoothstep(1, 0.8 - soft, length(vec2(s.a.x, s.a.y * (1.15 + 0.35 * s.a.x)))) * (1 - soft * 0.4)
  const tint = mix(vec3(0.55, 0.05, 0.035), vec3(0.7, 0.3, 0.05), step(0.62, s.a.z))
  const through = pow(max(dot(normalize(vec3(s.b.x, s.b.y - HOR, F)), keyDir()), 0), 3) * 1.3
  const c = vec3(tint * (0.8 + 0.3 * s.a.x) * (skyLight() * 1.1 + keyLight() * (0.25 + 0.3 * abs(s.b.z) + through)))
  return vec4(c * mask, mask)
})

// A maple over the top left corner: limbs, and leaves in sprays along them.
const limbAt = (k: number, s: number) => {
  const e = eye()
  const gust = lean(windAt(k * 3 - 4, 3))
  const reach = 0.3 + 0.26 * hash(k + 4)
  const drop = 0.03 + 0.055 * k
  return vec2(
    -aspect() * 0.5 - 0.05 + reach * s + 0.02 * sin(s * 9 + k * 2) + gust * 0.035 * s * s - e.x * 0.16,
    1.05 - k * 0.022 - drop * s - 0.1 * s * s + 0.014 * sin(s * 13 + k * 3) + gust * 0.015 * s - e.y * 0.14,
  )
}
const maple = shapes({ count: 6, instances: 920, cover: 0.35, into: stage }, (v, n) => {
  if (n < 70) {
    // The limbs first, ten lengths each.
    const q = corner(v)
    const limb = floor(n / 10)
    const s = (n % 10 + q.x * 0.52 + 0.5) / 10
    const w = q.y * 0.006 * pow(max(1.05 - s, 0), 1.3)
    return { at: clip(vec2(limbAt(limb, s) + vec2(w * 0.35, w))), a: vec4(0, q.y, 0, 0), b: vec4(0, 0, 1, 0) }
  }
  const i = n - 70
  const k = i % 7
  // Leaves crowd into sprays, each spray hanging off its limb.
  const spray = floor(hash(i * 1.9 + 5) * 9)
  const s = pow((spray + 0.6) / 9.4, 0.75)
  const gust = lean(windAt(k * 3 - 4 + s, 3))
  const swing = 0.1 * sin(time * 1.5 + spray + k * 2)
  const lie = hash(i * 3.7) - 0.5
  const hang = vec2(lie * 0.11 + (gust + swing) * 0.02, -abs(hash(i * 4.9) - 0.15) * 0.062 * (1.15 - abs(lie) * 1.4) + 0.008)
  const w = 0.0085 + 0.0065 * hash(i * 6.7)
  const q = corner(v)
  const t = spin(vec2(q.x * w * (0.35 + 0.65 * hash(i * 2.3)), q.y * w), PI + lie * 2 + (hash(i * 8.1) - 0.5) * 1.4 + gust * 0.8 + swing)
  const at = vec2(limbAt(k, s) + hang)
  return { at: clip(vec2(at + t)), a: vec4(q, hash(i * 9.3), hash(i * 4.9)), b: vec4(at, 0, 0) }
}, s => {
  if (s.b.z > 0.5) return vec4(vec3(0.028, 0.02, 0.016) * (0.8 + 0.5 * s.a.y) * (skyLight() + keyLight() * 0.3), 1)
  // Five long pointed lobes with a notch at the stalk.
  const th = atan(s.a.x, s.a.y + 0.25)
  const tip = 1 - abs(fract(th * 1.15 + 0.5) - 0.5) * 2
  const lobe = (0.2 + 0.85 * pow(tip, 1.4)) * (1 - 0.2 * abs(th)) * smoothstep(2.9, 2.5, abs(th))
  const r = length(vec2(s.a.x, s.a.y + 0.25))
  const mask = smoothstep(lobe, lobe - 0.2, r)
  const tint = mix(vec3(0.26, 0.018, 0.016), vec3(0.6, 0.1, 0.025), s.a.z * s.a.z)
  const through = pow(max(dot(normalize(vec3(s.b.x, s.b.y - HOR, F)), keyDir()), 0), 2) * 0.9
  const c = vec3(tint * (0.55 + 0.35 * tip) * (1 - 0.45 * s.a.w) * (skyLight() * 1.1 + keyLight() * (0.22 + through)))
  return vec4(c * mask, mask)
})

// Developing the picture: glow, light shafts, rain, the calm column, then a film curve.
const film = (c: vec3) => {
  const x = vec3(max(c * mix(7, 0.8, day()), 0))
  const y = vec3(clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1))
  return vec3(pow(y, vec3(0.4545)))
}
// Glow and light shafts, soft enough to draw small.
const bloom = buffer({ scale: 0.16, float: 16, filter: 'linear' }, p => {
  const glow = vec3(stage.sample(p.uv, 3).rgb * 0.45 + stage.sample(p.uv, 4.5).rgb * 0.35 + stage.sample(p.uv, 6).rgb * 0.2)
  // Shafts: how much bright sky lies between here and the sun.
  const sun = keyAt()
  const mid = vec2(sun.x / aspect() + 0.5, sun.y)
  let shaft = vec3(0, 0, 0)
  for (let i = 1; i < 11; i++) {
    shaft = vec3(shaft + max(stage.sample(vec2(mix(p.uv, mid, i / 11.5)), 3).rgb - haze() * 1.15, 0) * (1 - i / 16))
  }
  const near = exp(-length(vec2((p.uv.x - 0.5) * aspect(), p.uv.y) - sun) * 1.7)
  // How bright the scene is round about, blurred wide so the dimming behind the words has no edges.
  let round = 0
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) round += luma(stage.sample(vec2(p.uv + vec2(x * 0.055, y * 0.09)), 5.5).rgb) / 9
  return vec4(glow * 0.14 + shaft * 0.04 * near * (1 - V.rain), round)
})
const show = picture(p => {
  const X = (p.uv.x - 0.5) * aspect()
  const Y = p.uv.y
  const calm = smoothstep(colL() - 0.24, colL() + 0.03, p.uv.x) * smoothstep(colR() + 0.2, colR() - 0.03, p.uv.x)
  // The sidebar's words need some of the same care when the morning sun is behind them.
  const quiet = max(calm, 0.6 * smoothstep(0.26, 0.16, p.uv.x))
  const goal = mix(0.1, 0.4, V.see)
  const sharp = stage.sample(p.uv, 0).rgb
  // Behind the words, fine detail melts a little so letters stay clean.
  let c = vec3(mix(sharp, stage.sample(p.uv, 1.6).rgb, calm * 0.6))
  const shine = bloom.sample(p.uv)
  c = vec3(c * 0.86 + shine.rgb)
  // Behind the words the scene is turned down like a lens closing, never covered: each part only as far
  // as its own brightness needs. Dark parts are left alone.
  const about = film(vec3(max(shine.a, 0.00001)))
  const down = min(1, goal / max(about.x, 0.01))
  c = vec3(c * mix(1, pow(down, 1.5), quiet))
  // Turned down, a white midday glow would read as brown, so it takes the blue of the sky around it.
  // Leaves and petals are darker than that sky and keep their own colour.
  const cool = smoothstep(0.1, 0.95, quiet) * smoothstep(0.05, 0.35, 1 - down) * smoothstep(0.15, 0.5, V.sunAlt) * (1 - V.rain)
    * smoothstep(HOR, HOR + 0.12, Y) * smoothstep(0.2, 0.7, luma(sharp) / max(shine.a, 0.00001))

  // Rain falls at terminal speed, so its slant is wind over fall speed.
  let wet = 0
  for (const k of [0, 1, 2]) {
    const z = 2.2 + k * 2.6
    const fall = 8 - k * 0.6
    const wide = 0.042 - k * 0.01
    const u = (X + Y * V.wind / fall) / wide + k * 17.3
    const col = floor(u)
    const run = fract((Y * z / F + time * fall) / 5.2 + hash(col + k * 71))
    const trail = smoothstep(0, 0.015, run) * smoothstep(0.12, 0.015, run)
    wet += trail * smoothstep(0.0014 / wide, 0, abs(fract(u) - 0.5 - (hash(col * 3.3) - 0.5) * 0.7)) * (0.34 - k * 0.07)
  }
  c = vec3(c + (skyLight() * 0.9 + haze() * 0.5) * wet * V.rain * (1 - calm * 0.5))

  let f = film(c)
  // Cool shadows, warm lights.
  const l = luma(f)
  f = vec3(f * mix(vec3(0.93, 1, 1.05), vec3(1.035, 1, 0.95), smoothstep(0.1, 0.75, l)))
  f = vec3(mix(vec3(l), f, 1.08))
  const r = length((p.uv - 0.5) * vec2(1, 0.85))
  f = vec3(f * (1 - 0.42 * smoothstep(0.35, 0.8, r)))
  f = vec3(f + (hash2(p.pixel.x + fract(time) * 61, p.pixel.y) - 0.5) * 0.012)
  // A soft ceiling: light body text keeps better than 4.5 to 1 against the brightest spot behind it.
  const lf = max(luma(f), 0.001)
  const knee = goal - 0.05
  const held = lf < knee ? lf : knee + 0.16 * (1 - exp(-(lf - knee) / 0.16))
  f = vec3(mix(f, f * (held / lf), quiet))
  f = vec3(mix(f, luma(f) * vec3(0.76, 1.01, 1.28), cool * 0.85))
  return vec4(clamp(f, 0, 1), 1)
})

export default shader({
  fps: 30,
  passes: [noise, cam, push, light, heavens, shape, relief, country, petals, cape, back, stage, farStems, farPlumes, midStems, figureBack, drape, figureFront, nearStems, drift, maple, bloom, show],
})
