// De UK158 in 3D, opgemeten van foto's. Maten in meters: 24 lang, 7 breed.
// x = opzij (plus is bakboord), y = omhoog (0 is de waterlijn), z = vooruit.
import { min, norm, kruis, dot } from './gl.js'

const WIT = [0.93, 0.94, 0.91], GEEL = [0.80, 0.57, 0.25], ROOD = [0.58, 0.085, 0.06], GROEN = [0.03, 0.37, 0.12]
const GLAS = [0.035, 0.06, 0.07], DEK = [0.30, 0.45, 0.35], BAK = [0.50, 0.66, 0.54], BLAUW = [0.05, 0.16, 0.34]
const ZWART = [0.07, 0.075, 0.08], STAAL = [0.46, 0.48, 0.48], ORANJE = [0.95, 0.33, 0.05], NET = [0.07, 0.24, 0.25]
// Soort materiaal voor de shader
const VERF = 0, ROMP = 1, RUIT = 2, VLOER = 3, WANT = 4

const WAPEN = 113 // midden van het wapen in de schildering, in beeldpunten

const trap = (a, b, v) => { const f = Math.min(1, Math.max(0, (v - a) / (b - a))); return f * f * (3 - 2 * f) }
const TAU = Math.PI * 2

// Bovenkant van de verschansing: hoog aan de boeg, laagste punt midscheeps
export const dekhoogte = (s) => 2.22 + 2.55 * Math.pow(Math.max(0, (s - 0.44) / 0.56), 1.55) + 0.12 * Math.pow(1 - s, 3)
// Achterkant in bovenaanzicht: breed, met ronde hoeken (0 op de spiegel, 1 vanaf 2 meter daarvoor)
const hek = (s) => { const u = Math.max(0, 1 - s / 0.1); return Math.cbrt(1 - u * u * u) }
function vorm(s, v, kant) {
  const top = dekhoogte(s)
  const y = -2.2 + v * (top + 2.2)
  // Aan dek is de boeg vol en rond, op de waterlijn loopt hij scherp toe
  const dek = 3.4 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (s - 0.42) / 0.58), 3))) * (0.93 + 0.07 * trap(0, 0.22, s)) * hek(s)
  // Deze lijn staat ook in de watershader van zee.js (functie 'lijn')
  const lijn = 3.15 * (1 - Math.pow(Math.max(0, (s - 0.38) / 0.62), 2.9)) * (0.88 + 0.12 * trap(0, 0.3, s)) * hek(s)
  const diep = 1.3 + 0.9 * trap(0, 0.3, s) // de bodem loopt achter omhoog
  const b = y < 0 ? lijn * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, -y / diep), 3.2))) : lijn + (dek - lijn) * Math.pow(y / top, 0.8)
  const onder = y < 0 ? -y * 0.5 * Math.max(0, 1 - s / 0.2) : 0
  return [kant * b, y, -11.6 + s * 21.6 + Math.pow(s, 5) * (y / 4.8) * 2.35 + onder]
}
// Richting naar buiten, recht op de romp in bovenaanzicht
function buiten(s, v, kant) {
  const e = 0.004 * Math.min(1, s * 12, (1 - s) * 12) + 1e-6
  const d = min(vorm(Math.min(1, s + e), v, kant), vorm(Math.max(0, s - e), v, kant))
  const l = Math.hypot(d[0], d[2]) || 1
  return [(kant * d[2]) / l, 0, (-kant * d[0]) / l]
}
// Punt op de romp: s van achter (0) naar voor (1), v van kiel (0) naar rand (1), 'uit' meters naar buiten
export function romp(s, v, kant, uit = 0) {
  const p = vorm(s, v, kant)
  if (!uit) return p
  const n = buiten(s, v, kant)
  const x = p[0] + n[0] * uit
  return [x * kant < 0 ? 0 : x, p[1], p[2] + n[2] * uit] // nooit voorbij het midden
}
const bijZ = (z) => { // welke s hoort bij deze plek langs het schip, op dekhoogte
  let [a, b] = [0, 1]
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; romp(m, 1, 1)[2] < z ? (a = m) : (b = m) }
  return a
}

export function bouwSchip() {
  const punten = []
  const lijn = []
  const zet = (p, n, k, m) => punten.push(...p, ...n, ...k, -1, m)

  // Driehoek met vlakke kant, naar buiten gekeerd vanaf 'hart'
  const drie = (a, b, c, k, m = VERF, hart = null) => {
    let n = kruis(min(b, a), min(c, a))
    if (Math.hypot(...n) < 1e-9) return
    n = norm(n)
    if (hart && dot(n, min(a, hart)) < 0) n = n.map((x) => -x)
    for (const p of [a, b, c]) zet(p, n, k, m)
  }
  const vier = (a, b, c, d, k, m, hart) => { drie(a, b, c, k, m, hart); drie(a, c, d, k, m, hart) }
  const glad = (p, n, k, m = VERF) => { for (const i of [0, 1, 2, 0, 2, 3]) zet(p[i], n[i], k, m) }

  // Blok met afgeschuinde randen: die vangen het licht zoals echt plaatstaal
  const blok = (x0, x1, y0, y1, z0, z1, k, { r = 0.035, m = VERF, buig = (p) => p } = {}) => {
    const [lo, hi] = [[Math.min(x0, x1), y0, z0], [Math.max(x0, x1), y1, z1]]
    r = Math.min(r, ...hi.map((h, i) => (h - lo[i]) * 0.3))
    const hart = buig(lo.map((l, i) => (l + hi[i]) / 2))
    const hoek = (t, vrij) => buig(t.map((v, i) => (v > 0 ? hi[i] - (i === vrij ? 0 : r) : lo[i] + (i === vrij ? 0 : r))))
    const V = (t, a) => hoek(t, a)
    for (let a = 0; a < 3; a++) {
      const [b, c] = [(a + 1) % 3, (a + 2) % 3]
      const T = (sa, sb, sc) => { const t = []; t[a] = sa; t[b] = sb; t[c] = sc; return t }
      for (const s of [-1, 1]) {
        vier(V(T(s, -1, -1), a), V(T(s, 1, -1), a), V(T(s, 1, 1), a), V(T(s, -1, 1), a), k, m, hart)
        for (const u of [-1, 1]) vier(V(T(-1, s, u), b), V(T(1, s, u), b), V(T(1, s, u), c), V(T(-1, s, u), c), k, m, hart)
      }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) drie(V([x, y, z], 0), V([x, y, z], 1), V([x, y, z], 2), k, m, hart)
  }

  // Ronde buis met gladde schaduw en dichte uiteinden
  const buis = (a, b, r, k, q = r, n = 12, m = VERF) => {
    const as = norm(min(b, a))
    const u = norm(kruis(Math.abs(as[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], as))
    const w = kruis(as, u)
    const R = (i) => u.map((v, j) => v * Math.cos((i / n) * TAU) + w[j] * Math.sin((i / n) * TAU))
    const P = (c, d, e) => c.map((v, j) => v + e[j] * d)
    for (let i = 0; i < n; i++) {
      const [e, f] = [R(i), R(i + 1)]
      glad([P(a, r, e), P(a, r, f), P(b, q, f), P(b, q, e)], [e, f, f, e], k, m)
      drie(b, P(b, q, e), P(b, q, f), k, m, a)
      drie(a, P(a, r, e), P(a, r, f), k, m, b)
    }
  }
  const pijp = (ps, r, k) => ps.slice(1).forEach((p, i) => buis(ps[i], p, r, k, r, 8))
  const bol = (c, r, k, plat = 1, m = VERF, N = 18) => {
    const p = (a, b) => [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]
    for (let i = 0; i < N; i++) for (let j = 0; j < N / 2; j++) {
      const A = [i, i + 1].map((v) => (v / N) * TAU), B = [j, j + 1].map((v) => (v / (N / 2) - 0.5) * Math.PI)
      const n = [p(A[0], B[0]), p(A[1], B[0]), p(A[1], B[1]), p(A[0], B[1])]
      glad(n.map((v) => [c[0] + v[0] * r, c[1] + v[1] * r * plat, c[2] + v[2] * r]), n, k, m)
    }
  }
  const ring = (c, R, r, k, kant) => { // reddingsboei tegen een zijwand
    for (let i = 0; i < 20; i++) for (let j = 0; j < 8; j++) {
      const P = (g, h) => { const [a, b] = [(g / 20) * TAU, (h / 8) * TAU]; const n = [Math.sin(b) * kant, Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a)]; return [[c[0] + n[0] * r, c[1] + Math.sin(a) * R + n[1] * r, c[2] + Math.cos(a) * R + n[2] * r], n] }
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
      glad(q.map((v) => v[0]), q.map((v) => v[1]), i % 5 ? k : WIT)
    }
  }
  const TOUW = [0.11, 0.115, 0.12], REL = [0.94, 0.95, 0.93]
  const trek = (a, b, k = TOUW, d = 0.022, zak = 0) => {
    const n = zak ? 8 : 1
    const p = (f) => a.map((v, i) => v + (b[i] - v) * f - (i === 1 ? zak * 4 * f * (1 - f) : 0))
    for (let i = 0; i < n; i++) lijn.push(...p(i / n), ...p((i + 1) / n), ...k, d)
  }

  // ---- Romp -------------------------------------------------------------------
  const NV = 22
  const normaal = (s, v, kant) => {
    const h = Math.min(Math.max(v, 0.05), 0.985)
    const e = 0.012 * Math.min(1, s * 12, (1 - s) * 12) + 1e-6
    const n = norm(kruis(min(romp(Math.min(1, s + e), h, kant), romp(Math.max(0, s - e), h, kant)), min(romp(s, h + 0.012, kant), romp(s, h - 0.012, kant))))
    return dot(n, buiten(s, h, kant)) < 0 ? n.map((x) => -x) : n
  }
  // Plakken langs het schip: dicht op elkaar waar de romp rond loopt, met een naad precies bij de bak
  const BAKS = bijZ(1.75) // hier begint de bak
  const plakken = [...Array.from({ length: 16 }, (_, i) => 0.1 * Math.pow(i / 16, 3)), ...Array.from({ length: 81 }, (_, i) => 1 - 0.9 * Math.pow(1 - i / 80, 1.9))]
  plakken[plakken.reduce((b, s, i) => (Math.abs(s - BAKS) < Math.abs(plakken[b] - BAKS) ? i : b), 0)] = BAKS
  // De bak: een dek boven de romp, met een wit, schuin oplopend vlak eromheen
  const BAKDEK = 0.55
  const vloer = (s, bak = s >= BAKS) => {
    if (bak) { const p = romp(s, 1, 1, -0.8); return [p[0], dekhoogte(s) + BAKDEK, p[2]] }
    return romp(s, 3.32 / (dekhoogte(s) + 2.2), 1, -0.12)
  }
  for (let i = 0; i < plakken.length - 1; i++) {
    const [s, r] = [plakken[i], plakken[i + 1]]
    const bak = s >= BAKS
    for (const kant of [-1, 1]) {
      for (let j = 0; j < NV; j++) {
        const [a, b] = [j / NV, (j + 1) / NV]
        glad([romp(s, a, kant), romp(r, a, kant), romp(r, b, kant), romp(s, b, kant)], [normaal(s, a, kant), normaal(r, a, kant), normaal(r, b, kant), normaal(s, b, kant)], GROEN, ROMP)
      }
      // Binnenkant van de verschansing (op de bak: het schuine witte vlak), en de brede rand erbovenop
      const [p, q] = [romp(s, 1, kant, -0.1), romp(r, 1, kant, -0.1)]
      const [g, h] = [vloer(s, bak), vloer(r, bak)].map((f) => [f[0] * kant, f[1], f[2]])
      if (bak) { // bol: halverwege al bijna op hoogte
        const half = (a, b) => [(a[0] + b[0]) / 2, a[1] + (b[1] - a[1]) * 0.72, (a[2] + b[2]) / 2]
        const [k, l] = [half(p, g), half(q, h)]
        vier(p, q, l, k, WIT, VERF, [0, -50, p[2]])
        vier(k, l, h, g, WIT, VERF, [0, -50, p[2]])
      } else vier(p, q, h, g, [0.80, 0.60, 0.28], VERF, [p[0] * 9, p[1], p[2] - 9 * Math.max(0, 0.1 - s) * 50])
      const [u, w] = [romp(s, 1, kant, 0.05), romp(r, 1, kant, 0.05)]
      const op = (v) => [v[0], v[1] + 0.07, v[2]]
      const rand = bak ? ZWART : GROEN
      vier(op(p), op(q), op(w), op(u), rand, VERF, [0, -50, p[2]])
      vier(op(u), op(w), w, u, rand, VERF, [0, p[1], Math.min(6, Math.max(-9, p[2]))])
      vier(op(p), op(q), q, p, WIT, VERF, [p[0] * 9, p[1], p[2]])
      // Stootrand langs de romp, tot aan de schildering
      if (s < 0.53) {
        const y = (t) => (2.2 + 1.18 + 1.75 * Math.pow(Math.max(0, (t - 0.44) / 0.56), 1.6)) / (dekhoogte(t) + 2.2)
        buis(romp(s, y(s), kant, 0.01), romp(Math.min(r, 0.97), y(Math.min(r, 0.97)), kant, 0.01), 0.075, GROEN, 0.075, 8)
      }
      // Spuigaten waar het water van dek loopt
      if (s > 0.1 && !bak && i % 5 === 2) { const c = (t, h) => romp(t, (h + 2.2) / (dekhoogte(t) + 2.2), kant, 0.015); vier(c(s, 1.33), c(r, 1.33), c(r, 1.5), c(s, 1.5), ZWART, VERF, [0, 1.4, c(s, 1.4)[2]]) }
    }
    const [g, h] = [vloer(s, bak), vloer(r, bak)]
    vier([-g[0], g[1], g[2]], [-h[0], h[1], h[2]], h, g, bak ? BAK : DEK, VLOER, [0, -50, g[2]])
  }
  { const [g, e] = [vloer(BAKS, true), romp(BAKS, 1, 1, -0.1)] // schot onder de bak, met deuren
    const l = romp(BAKS, 3.3 / (dekhoogte(BAKS) + 2.2), 1, -0.1)
    vier([-l[0], 1.1, e[2]], [l[0], 1.1, e[2]], e, [-e[0], e[1], e[2]], WIT, VERF, [0, 2, 9])
    vier([-e[0], e[1], e[2]], e, g, [-g[0], g[1], g[2]], WIT, VERF, [0, 2, 9])
    blok(-1.9, -1.1, 1.15, 2.95, e[2] - 0.06, e[2] + 0.02, GEEL)
    blok(0.9, 1.7, 1.15, 2.95, e[2] - 0.06, e[2] + 0.02, GEEL) }

  // Afstand langs de romp vanaf de voorsteven, zodat de letters om de ronde boeg heen niet uitrekken
  const langs = [[0, 1]]
  for (let i = 1, p = romp(1, 0.8, 1); i <= 400; i++) { const s = 1 - 0.56 * Math.pow(i / 400, 2), q = romp(s, 0.8, 1); langs.push([langs[i - 1][0] + Math.hypot(...min(q, p)), s]); p = q }
  const opAfstand = (m) => {
    const i = Math.min(langs.length - 1, Math.max(1, langs.findIndex((l) => l[0] >= m)))
    const [a, b] = [langs[i - 1], langs[i]]
    return a[1] + (b[1] - a[1]) * ((m - a[0]) / (b[0] - a[0]))
  }
  // Schildering op de boeg: het nummer, de naam, de strepen en het wapen. Het midden van het
  // wapen (WAPEN in de tekening) zit precies op de voorsteven, half op elke kant.
  const PM = 98 // beeldpunten per meter
  for (const kant of [-1, 1]) for (let i = 0; i < 72; i++) for (let j = 0; j < 10; j++) {
    const [a, b, c, d] = [i / 72, (i + 1) / 72, j / 10, (j + 1) / 10]
    for (const n of [0, 1, 2, 0, 2, 3]) {
      const [x, y] = [[a, c], [b, c], [b, d], [a, d]][n]
      const s = opAfstand((x * (1024 - WAPEN)) / PM), v = 0.505 + y * 0.45
      punten.push(...romp(s, v, kant, 0.035), ...normaal(s, v, kant), 2, 2, 2, (WAPEN + x * (1024 - WAPEN)) / 1024, 1 - y)
    }
  }
  // Ankerkluis: een vierkante nis, alleen aan stuurboord
  { const P = (m, v, d) => romp(opAfstand(m), v, -1, d)
    const [A, B, C, D] = [[1.3, 0.6], [2.15, 0.6], [2.15, 0.73], [1.3, 0.73]]
    vier(P(...A, 0.03), P(...B, 0.03), P(...C, 0.03), P(...D, 0.03), ZWART, VERF, [0, 2, 0])
    for (const [a, b] of [[A, B], [B, C], [C, D], [D, A]]) buis(P(...a, 0.03), P(...b, 0.03), 0.045, GROEN, 0.045, 8) }

  // ---- Dekhuis en stuurhuis ------------------------------------------------------
  // Wand rond een plattegrond; ramen per zijde
  const wand = (grond, y0, y1, k, { in: naar = 0, dak = k } = {}) => {
    const c = [grond.reduce((s, p) => s + p[0], 0) / grond.length, (y0 + y1) / 2, grond.reduce((s, p) => s + p[1], 0) / grond.length]
    const op = (p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[2]); return [p[0] - ((p[0] - c[0]) / l) * naar, y1, p[1] - ((p[1] - c[2]) / l) * naar] }
    grond.forEach((p, i) => {
      const q = grond[(i + 1) % grond.length]
      vier([p[0], y0, p[1]], [q[0], y0, q[1]], op(q), op(p), k, VERF, c)
      drie([c[0], y1, c[2]], op(p), op(q), dak, dak === k ? VERF : VLOER, [c[0], y0 - 9, c[2]])
    })
  }
  const ramen = (p, q, y0, y1, n, speling = 0.16, rand = 0.2) => { // p en q: [x, z] van de zijde, naar buiten gezien
    const L = Math.hypot(q[0] - p[0], q[1] - p[1])
    const u = [(q[0] - p[0]) / L, 0, (q[1] - p[1]) / L]
    let uit = [u[2], 0, -u[0]]
    if (uit[0] * (p[0] + q[0]) + uit[2] * ((p[1] + q[1]) / 2 + 4) < 0) uit = uit.map((v) => -v)
    const b = (L - 2 * rand + speling) / n - speling
    for (let i = 0; i < n; i++) {
      const van = rand + i * (b + speling)
      const P = (f, y, d) => [p[0] + u[0] * (van + f * b) + uit[0] * d, y, p[1] + u[2] * (van + f * b) + uit[2] * d]
      // Ronde hoeken: zoals de stuurhuisramen van een kotter
      const om = []
      const [rx, ry] = [0.13 / b, 0.13]
      for (const [cx, cy, a0] of [[1 - rx, y1 - ry, 0], [rx, y1 - ry, 1], [rx, y0 + ry, 2], [1 - rx, y0 + ry, 3]]) for (let h = 0; h <= 3; h++) { const a = (a0 + h / 3) * (TAU / 4); om.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]) }
      const c = P(0.5, (y0 + y1) / 2, 0)
      om.forEach((g, j) => {
        const h = om[(j + 1) % om.length]
        drie(P(0.5, (y0 + y1) / 2, 0.02), P(...g, 0.02), P(...h, 0.02), GLAS, RUIT, min(c, uit))
        const R = (v, s) => [0.5 + (v[0] - 0.5) * (1 + (s * 0.1) / b), (y0 + y1) / 2 + (v[1] - (y0 + y1) / 2) * (1 + (s * 0.1) / (y1 - y0))]
        vier(P(...g, 0.02), P(...h, 0.02), P(...R(h, 1), 0.045), P(...R(g, 1), 0.045), [0.24, 0.25, 0.25], VERF, min(c, uit))
      })
    }
  }
  const spiegel = (ps) => [...ps, ...ps.slice().reverse().map(([x, z]) => [-x, z])]
  // Onderbouw: okergeel, loopt door tot het achterdek
  wand(spiegel([[1.9, 0.75], [2.45, 0.1], [2.45, -8.2]]), 1.1, 3.1, GEEL)
  // Stuurhuis: wit, geknikte voorkant, ramen rondom
  const huis = [[1.45, 0.85], [2.3, 0.05], [2.3, -7.4]]
  wand(spiegel([[1.6, 1.15], [2.72, 0.25], [2.72, -8.5]]), 3.06, 3.18, WIT, { dak: BAK })
  wand(spiegel(huis), 3.18, 6.1, WIT, { in: 0.05 })
  wand(spiegel([[1.62, 1.2], [2.55, 0.2], [2.55, -7.7]]), 6.1, 6.24, WIT, { dak: BAK })
  wand(spiegel([[1.62, 1.2], [2.55, 0.2], [2.55, -7.7]]), 6.02, 6.1, ROOD)
  ramen([-1.43, 0.84], [1.43, 0.84], 4.75, 5.72, 3, 0.1, 0.06)
  for (const k of [-1, 1]) {
    ramen([1.45 * k, 0.84], [2.29 * k, 0.04], 4.75, 5.72, 1, 0, 0.09)
    ramen([2.28 * k, 0], [2.28 * k, -4.9], 4.8, 5.65, 5, 0.14, 0.12)
    ramen([2.28 * k, -5.3], [2.28 * k, -7.3], 4.9, 5.55, 2, 0.3, 0.1)
    blok(2.29 * k, 2.325 * k, 4.34, 4.42, -7.35, 0, ROOD, { r: 0.005 })
    // Deur, boei, vlag en lampen
    blok(2.29 * k, 2.35 * k, 3.2, 5.1, -5.3 - 0.02, -4.92 + 0.02, [0.86, 0.87, 0.84])
    ring([2.38 * k, 3.82, -3.1], 0.34, 0.075, ORANJE, k)
    ;[[0.66, 0.05, 0.07], WIT, [0.03, 0.12, 0.40]].forEach((c, i) => blok(2.3 * k, 2.34 * k, 3.98 - i * 0.19, 4.17 - i * 0.19, -6.9, -5.95, c, { r: 0.002 }))
    for (let i = 0; i < 4; i++) { // patrijspoorten onderin
      const z = -7.3 + i * 1.75
      buis([2.42 * k, 2.15, z], [2.52 * k, 2.15, z], 0.24, [0.75, 0.56, 0.26], 0.22, 20)
      buis([2.5 * k, 2.15, z], [2.535 * k, 2.15, z], 0.17, GLAS, 0.17, 20, RUIT)
    }
    blok(2.43 * k, 2.5 * k, 1.14, 2.9, -0.95, -0.25, [0.80, 0.58, 0.25])
    blok(2.5 * k, 2.54 * k, 2, 2.5, -0.8, -0.4, GLAS, { m: RUIT })
    // Trap naar boven en reling op de gang
    for (let i = 0; i < 7; i++) blok(1.75 * k, 2.35 * k, 1.3 + i * 0.27, 1.34 + i * 0.27, -8.95 + i * 0.1, -8.75 + i * 0.1, STAAL)
    const R = (y) => [[1.58 * k, y, 1.1], [2.68 * k, y, 0.22], [2.68 * k, y, -8.4]]
    for (const h of [3.55, 3.9, 4.22]) for (let i = 0; i < 2; i++) trek(R(h)[i], R(h)[i + 1], REL, 0.026)
    for (let i = 0; i <= 8; i++) trek([2.68 * k, 3.18, 0.22 - i * 1.078], [2.68 * k, 4.22, 0.22 - i * 1.078], REL, 0.03)
    // Reling en schijnwerpers op het dak
    for (const h of [6.65, 7.05]) trek([2.45 * k, h, 0], [2.45 * k, h, -7.5], REL, 0.026)
    for (let i = 0; i <= 6; i++) trek([2.45 * k, 6.24, -i * 1.25], [2.45 * k, 7.05, -i * 1.25], REL, 0.03)
    for (const z of [0.2, -7.4]) { buis([1.9 * k, 6.24, z], [1.9 * k, 6.62, z], 0.035, STAAL); blok(1.72 * k, 2.08 * k, 6.6, 6.86, z - 0.12, z + 0.12, ZWART); blok(1.75 * k, 2.05 * k, 6.63, 6.83, z + 0.1, z + 0.14, WIT, { r: 0.005 }) }
    // Reddingsvlotten en antennes
    buis([1.55 * k, 6.62, -6.6], [1.55 * k, 6.62, -5.3], 0.33, WIT, 0.33, 18)
    trek([2.1 * k, 6.24, -2.2], [2.25 * k, 10.4, -2.4], REL, 0.03)
  }
  for (const h of [6.65, 7.05]) trek([-2.45, h, -7.5], [2.45, h, -7.5], REL, 0.026)
  blok(-0.75, 0.75, 6.24, 6.75, -1.1, -0.2, WIT)
  buis([-0.95, 6.2, -7], [-0.95, 8.2, -7.2], 0.17, ZWART, 0.17, 14)
  buis([-0.55, 6.2, -7], [-0.55, 7.8, -7.2], 0.12, ZWART, 0.12, 14)

  // Rode mast op het dak, met radars en witte bol
  buis([0, 6.24, -3.9], [0, 9.4, -3.9], 0.72, ROOD, 0.4, 20)
  buis([0, 9.4, -3.9], [0, 10.3, -3.9], 0.4, ROOD, 0.3, 20)
  blok(-1.45, 1.45, 8.2, 8.32, -4.4, -2.9, ROOD)
  blok(-1.05, 1.05, 9.5, 9.6, -4.3, -3.2, ROOD)
  for (const k of [-1, 1]) { buis([0.4 * k, 7.5, -3.6], [1.3 * k, 8.2, -3.5], 0.05, ROOD); trek([1.4 * k, 8.32, -2.95], [1.4 * k, 9, -2.95], ROOD, 0.03); trek([1.4 * k, 9, -2.95], [1.4 * k, 9, -4.35], ROOD, 0.03); blok(1.05 * k, 1.35 * k, 8.32, 8.6, -3.4, -3.1, ZWART) }
  trek([-1.4, 9, -2.95], [1.4, 9, -2.95], ROOD, 0.03)
  blok(-0.2, 0.2, 8.32, 8.62, -3.25, -2.95, WIT)
  blok(-1.05, 1.05, 8.62, 8.76, -3.2, -3.02, WIT)
  buis([0, 10.3, -3.9], [0, 10.5, -3.9], 0.45, WIT, 0.5, 20)
  bol([0, 10.95, -3.9], 0.58, WIT, 1.05)

  // ---- Voormast: portaal, schoren, platform en witte topmast ------------------------
  const MZ = 2.35
  for (const k of [-1, 1]) {
    buis([1.65 * k, 1.1, MZ], [1.2 * k, 11.5, MZ], 0.21, GEEL, 0.18, 16)
    buis([1.35 * k, 3.4, 7.2], [1.15 * k, 9.3, MZ + 0.1], 0.11, GEEL, 0.1)
    buis([1.48 * k, 5.1, 5.75], [1.48 * k, 5.1, MZ], 0.075, GEEL)
    // De bomen, opgetopt: ze hellen naar achteren en iets naar buiten
    const [voet, tip] = [[2.35 * k, 2.5, MZ - 0.75], [4.15 * k, 14.9, -2.6]]
    buis(voet, tip, 0.2, GEEL, 0.13, 16)
    blok(2.1 * k, 2.6 * k, 1.1, 2.75, MZ - 1.05, MZ - 0.45, ROOD)
    buis([2.0 * k, 2.5, MZ - 0.75], [2.7 * k, 2.5, MZ - 0.75], 0.17, ROOD, 0.17, 16)
    blok(tip[0] - 0.17, tip[0] + 0.17, 14.65, 15.2, -2.95, -2.4, ROOD, { r: 0.08 })
    // Katrollen aan de boomtop
    for (const [dy, dz, r] of [[-0.75, -0.35, 0.26], [-0.45, 0.45, 0.2], [-1.75, -0.2, 0.3]]) {
      const c = [tip[0], 14.9 + dy, -2.6 + dz]
      buis([c[0] - 0.09, c[1], c[2]], [c[0] + 0.09, c[1], c[2]], r, ROOD, r, 18)
      buis([c[0] - 0.12, c[1], c[2]], [c[0] + 0.12, c[1], c[2]], r * 0.35, ZWART, r * 0.35, 10)
      trek([tip[0], 14.7, -2.6], [c[0], c[1] + r, c[2]], TOUW, 0.03)
    }
    const op = (z, h = 0.1) => { const p = romp(bijZ(z), 1, k, -0.1); return [p[0], p[1] + h, p[2]] }
    for (const [x, y] of [[0.5, 11.9], [0.8, 11.85], [1.05, 11.8]]) trek([tip[0], 14.95, -2.5], [x * k, y, MZ], TOUW, 0.024, 0.05)
    trek([tip[0], 15, -2.5], [0.05 * k, 15.6, MZ], TOUW, 0.02, 0.1)
    trek([tip[0], 14.3, -2.8], op(-8.7), TOUW, 0.024, 0.25)
    trek([tip[0], 14.2, -2.3], op(10.6, 0.3), TOUW, 0.024, 0.35)
    trek([tip[0], 13, -2.8], [2.6 * k, 2.2, -9.2], TOUW, 0.028, 0.15)
    trek([tip[0], 13, -2.8], [1.7 * k, 2, 0.95], TOUW, 0.028)
    trek([0, 16.2, MZ], op(-0.2), TOUW, 0.018)
    trek([1.2 * k, 11.5, MZ], op(11.4, 0.3), TOUW, 0.026, 0.1)
    trek([1.2 * k, 11.5, MZ], [0.6 * k, 9.5, -3.6], TOUW, 0.022, 0.12)
    trek([0.9 * k, 11.5, MZ], [0.7 * k, 2, 0.9], TOUW, 0.024)
    trek([0.6 * k, 11.5, MZ], [0.5 * k, 3.6, 4.6], TOUW, 0.024)
    // Platform met reling
    for (const h of [12.15, 12.55]) { trek([1.75 * k, h, MZ - 0.75], [1.75 * k, h, MZ + 0.75], GEEL, 0.035); trek([-1.75 * k, h, MZ + 0.75 * k], [1.75 * k, h, MZ + 0.75 * k], GEEL, 0.035) }
    for (const x of [0.6, 1.75]) for (const z of [-0.75, 0.75]) trek([x * k, 11.7, MZ + z], [x * k, 12.55, MZ + z], GEEL, 0.035)
    blok(1.25 * k, 1.6 * k, 11.1, 11.4, MZ + 0.55, MZ + 0.75, ZWART)
    bol([1.95 * k, 11.4, MZ - 0.3], 0.3, ROOD, 1.2, VERF, 14)
    buis([1.2 * k, 10.6, MZ - 0.3], [2 * k, 11.5, MZ - 0.3], 0.07, GEEL)
  }
  blok(-1.8, 1.8, 11.55, 11.7, MZ - 0.8, MZ + 0.8, GEEL)
  blok(-1.55, 1.55, 11, 11.5, MZ - 0.24, MZ + 0.24, GEEL)
  blok(-1.4, 1.4, 9.1, 9.4, MZ - 0.15, MZ + 0.15, GEEL)
  blok(-1.55, 1.55, 6, 6.28, MZ - 0.15, MZ + 0.15, GEEL)
  for (const k of [-1, 1]) buis([1.38 * k, 6.3, MZ], [-1.3 * k, 9.1, MZ], 0.06, GEEL)
  for (let i = 0; i < 26; i++) trek([-0.62, 1.6 + i * 0.37, MZ - 0.22], [-0.2, 1.6 + i * 0.37, MZ - 0.22], STAAL, 0.022)
  for (const x of [-0.62, -0.2]) trek([x, 1.2, MZ - 0.22], [x, 11.6, MZ - 0.22], STAAL, 0.03)
  // Topmast: witte vakwerkmast
  const M = (x, z, f) => [x * (1 - f * 0.45), 11.7 + f * 4.6, MZ + z * (1 - f * 0.45)]
  for (const [x, z] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) pijp([M(x, z, 0), M(x, z, 1)], 0.04, WIT)
  for (let i = 0; i < 7; i++) for (const [a, b] of [[[0.3, 0.3], [-0.3, 0.3]], [[-0.3, 0.3], [-0.3, -0.3]], [[-0.3, -0.3], [0.3, -0.3]], [[0.3, -0.3], [0.3, 0.3]]]) { trek(M(...a, i / 7), M(...b, (i + 1) / 7), REL, 0.03); trek(M(...a, i / 7), M(...b, i / 7), REL, 0.03) }
  blok(-0.35, 0.35, 16.3, 16.38, MZ - 0.35, MZ + 0.35, WIT)
  buis([0, 16.38, MZ], [0, 16.75, MZ], 0.16, WIT)
  blok(-1.3, 1.3, 16.75, 16.92, MZ - 0.09, MZ + 0.09, WIT)
  blok(-1.1, 1.1, 14.3, 14.38, MZ - 0.05, MZ + 0.05, WIT)
  for (const x of [-1, -0.55, 0.55, 1]) { buis([x, 14.38, MZ], [x, 14.62, MZ], 0.07, ZWART); trek([x, 14.6, MZ], [x, 15.3, MZ], REL, 0.02) }

  // ---- Bak: reling, lier, bolders, luik ---------------------------------------------------
  for (const k of [-1, 1]) {
    const rel = (s, h) => { const p = vloer(s, true); return [p[0] * k * 0.97, p[1] + h, p[2] - 0.05] }
    const [van, tot, n] = [BAKS + 0.005, 1, 16]
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((v) => tot - (tot - van) * Math.pow(1 - v / n, 1.9))
      for (const h of [0.42, 0.75, 1.1]) trek(rel(a, h), rel(b, h), REL, h === 1.1 ? 0.035 : 0.024)
      trek(rel(a, 0), rel(a, 1.1), REL, 0.034)
    }
    for (const z of [8.2, 4.2]) { const p = vloer(bijZ(z)); for (const d of [-0.2, 0.2]) buis([(p[0] - 0.45) * k, p[1], z + d], [(p[0] - 0.45) * k, p[1] + 0.4, z + d], 0.1, ZWART, 0.1, 12) }
    // Rode kappen aan de achterkant van de bak
    blok(1.75 * k, 2.75 * k, 2.4, 3.75, 1.2, 2.0, ROOD, { r: 0.12 })
  }
  { // Bijna leeg dek: twee lage luiken, een golfbreker in V-vorm en een boldertje voorop
    const y = (z) => vloer(bijZ(z))[1]
    for (const k of [-1, 1]) {
      blok(0.35 * k, 1.15 * k, y(4.6), y(4.6) + 0.3, 4.2, 5.0, BAK)
      buis([0, y(8.4) + 0.12, 8.4], [1.75 * k, y(7.2) + 0.12, 7.2], 0.13, BAK, 0.13, 10)
    }
    buis([0, y(9.9) - 0.05, 9.9], [0, y(9.9) + 0.45, 9.9], 0.13, WIT, 0.12, 14) }

  // ---- Werkdek en achterdek ------------------------------------------------------------------
  blok(-1.1, 1.1, 1.12, 1.95, 0.85, 1.6, STAAL)
  for (const k of [-1, 1]) { // okergele verschansing met ronde gaten, achterop
    const P = (s, y, d) => { const p = romp(s, 1, k, d); return [p[0], y, p[2]] }
    const eind = bijZ(-8.1)
    for (let i = 0; i < 26; i++) {
      const [s, r] = [i, i + 1].map((v) => eind * Math.pow(v / 26, 2.6))
      const onder = dekhoogte(s)
      vier(P(s, onder, -0.02), P(r, onder, -0.02), P(r, 3, -0.02), P(s, 3, -0.02), GEEL, VERF, [0, 2.6, -8.5])
      vier(P(s, onder, -0.14), P(r, onder, -0.14), P(r, 3, -0.14), P(s, 3, -0.14), GEEL)
      vier(P(s, 3, -0.02), P(r, 3, -0.02), P(r, 3, -0.14), P(s, 3, -0.14), GEEL, VERF, [0, -50, -10])
    }
    for (let i = 0; i < 4; i++) { const s = bijZ(-10.5 + i * 0.66); buis(P(s, 2.66, -0.16), P(s, 2.66, 0.01), 0.19, ZWART, 0.19, 18) }
    // Galg en nettentrommel
    buis([2.1 * k, 1.1, -8.85], [1.95 * k, 5.9, -9.35], 0.17, GEEL, 0.15, 14)
    buis([2.1 * k, 1.1, -10.9], [1.95 * k, 5.75, -9.5], 0.12, GEEL, 0.11)
    blok(1.8 * k, 2.15 * k, 1.1, 3.6, -10.3, -9.5, GEEL)
    buis([1.6 * k, 3.6, -9.9], [1.72 * k, 3.6, -9.9], 1.25, BLAUW, 1.25, 28)
    trek([1.1 * k, 5.9, -9.4], [0.9 * k, 4.3, -9.7], TOUW, 0.03)
    const c = [0.7 * k, 5.35, -9.4]
    buis([c[0] - 0.1, c[1], c[2]], [c[0] + 0.1, c[1], c[2]], 0.28, ROOD, 0.28, 18)
  }
  blok(-2.25, 2.25, 5.75, 6.1, -9.6, -9.2, GEEL)
  buis([-1.62, 3.6, -9.9], [1.62, 3.6, -9.9], 1.02, NET, 1.02, 28, WANT)
  for (let i = 0; i < 7; i++) buis([-1.4 + i * 0.44, 3.6, -9.9], [-1.15 + i * 0.44, 3.6, -9.9], 1.07 + (i % 3) * 0.04, i % 2 ? NET : [0.10, 0.30, 0.18], 1.07 + (i % 2) * 0.05, 24, WANT)
  // Kisten aan dek en een bemanningslid in oliegoed
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2 + (i % 2); j++) blok(-1.9 + i * 0.75, -1.25 + i * 0.75, 1.13 + j * 0.3, 1.41 + j * 0.3, -11.1, -10.55, i % 2 ? [0.85, 0.63, 0.10] : ORANJE)
  for (const [x, z] of [[2.78, 1.05]]) {
    for (const d of [-0.1, 0.1]) buis([x, 1.12, z + d], [x, 1.95, z + d * 0.9], 0.085, ORANJE, 0.1, 10)
    buis([x, 1.9, z], [x, 2.5, z], 0.2, ORANJE, 0.23, 14)
    buis([x, 2.45, z - 0.25], [x + 0.12, 2.0, z - 0.32], 0.075, ORANJE)
    buis([x, 2.45, z + 0.25], [x + 0.2, 2.12, z + 0.36], 0.075, ORANJE)
    bol([x, 2.7, z], 0.135, [0.78, 0.55, 0.42], 1.15, VERF, 12)
    bol([x, 2.78, z], 0.145, [0.05, 0.10, 0.22], 0.85, VERF, 12)
  }
  return { vlakken: new Float32Array(punten), lijnen: new Float32Array(lijn) }
}

// De witte schildering, van de boeg (links) naar achteren. 'bak' tekent alles gespiegeld.
export function schildering(bak = false) {
  const d = document.createElement('canvas')
  d.width = 2048
  d.height = 512
  const c = d.getContext('2d')
  c.scale(2, 2)
  const wit = '#f1f3ee'
  c.fillStyle = c.strokeStyle = wit
  for (let i = 0; i < 3; i++) { // drie strepen vanaf het wapen
    c.beginPath()
    c.moveTo(150, 40 + i * 21)
    c.lineTo(392 - i * 40, 40 + i * 21)
    c.lineTo(372 - i * 40, 51 + i * 21)
    c.lineTo(150, 51 + i * 21)
    c.fill()
  }
  c.save()
  if (bak) { c.translate(WAPEN * 2, 0); c.scale(-1, 1) } // het wapen loopt door over de voorsteven, dus niet spiegelen
  c.beginPath() // wapen
  c.moveTo(78, 28); c.lineTo(148, 28); c.lineTo(146, 84); c.lineTo(113, 114); c.lineTo(80, 84)
  c.closePath()
  c.fillStyle = '#16233f'
  c.fill()
  c.lineWidth = 5
  c.stroke()
  c.strokeStyle = '#b3262a' // rode U met een vis erdoor, zoals het Urker wapen
  c.lineWidth = 9
  c.beginPath()
  c.moveTo(99, 42); c.lineTo(99, 70); c.quadraticCurveTo(99, 88, 113, 88); c.quadraticCurveTo(127, 88, 127, 70); c.lineTo(127, 42)
  c.stroke()
  c.fillStyle = c.strokeStyle = wit
  c.beginPath()
  c.ellipse(111, 64, 18, 6, 0, 0, 7)
  c.moveTo(126, 64); c.lineTo(138, 57); c.lineTo(138, 71)
  c.fill()
  c.restore()
  c.save()
  c.translate(565, 52)
  if (bak) c.scale(-1, 1)
  c.textAlign = 'center'
  c.font = '750 33px "Archivo Variable", Arial, sans-serif'
  c.fillText('WILLEM JACOB', 0, 0)
  c.restore()
  // Het nummer met de rechte, blokvormige letters van het echte schip
  const letters = [
    [[14, 2, 14, 82, 26, 98, 50, 98, 62, 82, 62, 2], [0, 2, 28, 2], [48, 2, 76, 2]],
    [[14, 2, 14, 98], [60, 4, 20, 52], [32, 42, 62, 96], [0, 2, 28, 2], [0, 98, 28, 98], [46, 2, 74, 2], [48, 98, 76, 98]],
    [[10, 54, 46, 54]],
    [[8, 22, 28, 4, 28, 98], [8, 98, 48, 98]],
    [[62, 2, 14, 2, 14, 42, 48, 42, 62, 56, 62, 84, 48, 98, 22, 98, 8, 86]],
    [[24, 2, 50, 2, 62, 14, 62, 36, 50, 48, 24, 48, 12, 36, 12, 14, 24, 2], [24, 48, 50, 48, 64, 62, 64, 84, 50, 98, 24, 98, 10, 84, 10, 62, 24, 48]],
  ]
  const breedte = [94, 90, 60, 64, 88, 78]
  c.save()
  c.translate(bak ? 905 : 415, 78)
  c.scale(bak ? -1.03 : 1.03, 1.03)
  c.lineWidth = 18
  c.lineJoin = 'miter'
  letters.forEach((halen, i) => {
    for (const h of halen) {
      c.beginPath()
      for (let n = 0; n < h.length; n += 2) c.lineTo(h[n], h[n + 1])
      c.stroke()
    }
    c.translate(breedte[i], 0)
  })
  c.restore()
  c.fillRect(330, 206, 640, 9)
  c.fillRect(961, 66, 9, 149)
  // Slijtage: hier en daar is de verf dun
  c.globalCompositeOperation = 'destination-out'
  let z = 7
  const toeval = () => (z = (z * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) {
    c.globalAlpha = toeval() * 0.55
    c.fillRect(toeval() * 1024, toeval() * 256, 1 + toeval() * 2.2, 1 + toeval() * 7)
  }
  return d
}
