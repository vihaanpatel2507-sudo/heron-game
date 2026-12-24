// Sculpts the country around the field: ridged noise first, then rain. Each drop runs downhill, picks up
// soil where it is fast and drops it where it slows, which cuts ridges, gullies and fans.
import fs from 'node:fs'
const N = 1024, S = 10240, CELL = S / N
let seed = 7
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const P = new Float32Array(65536 * 2); for (let i = 0; i < 65536; i++) { const a = rnd() * 6.2832; P[i * 2] = Math.cos(a); P[i * 2 + 1] = Math.sin(a) }
const g = (ix, iy, fx, fy) => { const k = ((ix * 374761393 + iy * 668265263) >>> 0) % 65536 * 2; return P[k] * fx + P[k + 1] * fy }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10)
  const p = g(i, j, a, b), q = g(i + 1, j, a - 1, b), r = g(i, j + 1, a, b - 1), s = g(i + 1, j + 1, a - 1, b - 1)
  return (p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v) * 1.45 }
const fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += noise(x, y) * a; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= .5 } return s }
const ridged = (x, y, o) => { let s = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let r = 1 - Math.abs(noise(x, y)); r = r * r * w; w = Math.min(1, Math.max(0, r * 2)); s += r * a; x = x * 2.05 + 3.1; y = y * 2.05 + 7.7; a *= .48 } return s }
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const H = new Float32Array(N * N)
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = (i / N - .5) * S, z = (j / N - .5) * S, r = Math.hypot(x, z)
  const wx = x + fbm(x / 1900 + 9, z / 1900, 4) * 700, wz = z + fbm(x / 1900, z / 1900 + 20, 4) * 700
  const front = sm(-.1, .75, -z / (r + 1)), side = 1 - Math.exp(-(((x + 380) / (300 + r * .16)) ** 2))   // a valley opens ahead, a little left
  const big = ridged(wx / 3300 + 1.7, wz / 3300 + 4.2, 6)
  const rise = sm(700, 4200, r)
  let h = big * (520 + 1250 * front) * rise * (.34 + .66 * side) * (1 - .25 * sm(4300, 5100, r))
  h += (ridged(wx / 900 + 8, wz / 900, 4)) * 120 * sm(260, 1500, r) * (.35 + .65 * side)
  h += fbm(x / 420, z / 420, 4) * 26 * sm(160, 700, r)
  H[j * N + i] = h
}
// Rain
const R = 3, off = [], wt = []; let tot = 0
for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y); if (d < R) { off.push(y * N + x); wt.push(1 - d / R); tot += 1 - d / R } }
for (let i = 0; i < wt.length; i++) wt[i] /= tot
const flow = new Float32Array(N * N), M = off.length, DROPS = +process.argv[2] || 1300000
const t0 = Date.now()
for (let n = 0; n < DROPS; n++) {
  let x = R + 1 + rnd() * (N - 2 * R - 3), y = R + 1 + rnd() * (N - 2 * R - 3), dx = 0, dy = 0, v = 1, w = 1, s = 0
  for (let k = 0; k < 64; k++) {
    const i = x | 0, j = y | 0, a = x - i, b = y - j, c = j * N + i, h0 = H[c], h1 = H[c + 1], h2 = H[c + N], h3 = H[c + N + 1]
    const gx = ((h1 - h0) * (1 - b) + (h3 - h2) * b) / CELL, gy = ((h2 - h0) * (1 - a) + (h3 - h1) * a) / CELL
    const h = h0 * (1 - a) * (1 - b) + h1 * a * (1 - b) + h2 * (1 - a) * b + h3 * a * b
    dx = dx * .06 - gx * .94; dy = dy * .06 - gy * .94; const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l
    x += dx; y += dy; if (x < R + 1 || y < R + 1 || x > N - R - 2 || y > N - R - 2) break
    const I = x | 0, J = y | 0, A = x - I, B = y - J, C = J * N + I
    const nh = H[C] * (1 - A) * (1 - B) + H[C + 1] * A * (1 - B) + H[C + N] * (1 - A) * B + H[C + N + 1] * A * B, dh = (nh - h) / CELL
    flow[c] += w
    const cap = Math.min(Math.max(-dh, .012), .9) * Math.min(v, 3) * w * 2.2
    if (s > cap || dh > 0) { const d = dh > 0 ? Math.min(dh, s) : (s - cap) * .28; s -= d; const D = d * CELL; H[c] += D * (1 - a) * (1 - b); H[c + 1] += D * a * (1 - b); H[c + N] += D * (1 - a) * b; H[c + N + 1] += D * a * b }
    else { const e = Math.min((cap - s) * .3, -dh * .5, .35), E = e * CELL; for (let m = 0; m < M; m++) H[c + off[m]] -= E * wt[m]; s += e }
    v = Math.min(3, Math.sqrt(Math.max(v * v * .9 - dh * 3, .01))); w *= .985
  }
}
// Loose slopes slump until they rest at about 48 degrees.
for (let it = 0; it < 12; it++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = j * N + i; for (const o of [1, -1, N, -N]) { const d = H[c] - H[c + o] - CELL * 1.12; if (d > 0) { H[c] -= d * .2; H[c + o] += d * .2 } } }
let lo = 1e9, hi = -1e9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h) }
console.log('metres', lo.toFixed(0), hi.toFixed(0), 'seconds', ((Date.now() - t0) / 1000).toFixed(1))
const out = Buffer.alloc(N * N * 3); let fm = 0; for (const f of flow) fm = Math.max(fm, f)
for (let c = 0; c < N * N; c++) { const q = Math.round((H[c] - lo) / (hi - lo) * 65535); out[c * 3] = q >> 8; out[c * 3 + 1] = q & 255; out[c * 3 + 2] = Math.min(255, Math.log(1 + flow[c]) / Math.log(1 + fm) * 330) }
fs.writeFileSync('land.raw', out); fs.writeFileSync('../samurai-field/data/land.json', JSON.stringify([{ size: N, metres: S, low: +lo.toFixed(2), high: +hi.toFixed(2) }]))
