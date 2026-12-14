// Onderdelen van vistuig als driehoeken, voor de duik, de boomkor en de pulswing.
// Per hoekpunt 10 getallen: plek (3), richting (3), kleur (3) en soort materiaal (1).
export function bouwer() {
  const uit = []
  const zet = (p, n, k, s) => uit.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0], k[1], k[2], s)
  const vier = (a, b, c, d, n, k, s) => { for (const p of [a, b, c, a, c, d]) zet(p, n, k, s) }
  const blok = (x0, x1, y0, y1, z0, z1, k, s = 0) => {
    const P = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0]
    vier(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), [-1, 0, 0], k, s)
    vier(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1), [1, 0, 0], k, s)
    vier(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), [0, -1, 0], k, s)
    vier(P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), [0, 1, 0], k, s)
    vier(P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0), [0, 0, -1], k, s)
    vier(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), [0, 0, 1], k, s)
  }
  const buis = (a, b, r, k, s = 3, n = 8) => {
    const as = b.map((v, i) => v - a[i])
    const l = Math.hypot(...as)
    const e = as.map((v) => v / l)
    const h = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    const u = [h[1] * e[2] - h[2] * e[1], h[2] * e[0] - h[0] * e[2], h[0] * e[1] - h[1] * e[0]]
    const ul = Math.hypot(...u)
    u.forEach((v, i) => (u[i] = v / ul))
    const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]]
    const R = (i) => u.map((v, j) => v * Math.cos((i / n) * Math.PI * 2) + w[j] * Math.sin((i / n) * Math.PI * 2))
    const P = (c, d) => c.map((v, j) => v + d[j] * r)
    for (let i = 0; i < n; i++) {
      const [f, g] = [R(i), R(i + 1)]
      for (const [p, m] of [[P(a, f), f], [P(b, f), f], [P(b, g), g], [P(a, f), f], [P(b, g), g], [P(a, g), g]]) zet(p, m, k, s)
    }
  }
  // Plaat in elke stand: 'hart' met drie halve assen
  const plaat = (hart, A, B, C, k, s = 0) => {
    const P = (a, b, c) => hart.map((v, i) => v + A[i] * a + B[i] * b + C[i] * c)
    const n = (v, r) => { const l = Math.hypot(...v); return v.map((w) => (w / l) * r) }
    for (const r of [-1, 1]) {
      vier(P(r, -1, -1), P(r, 1, -1), P(r, 1, 1), P(r, -1, 1), n(A, r), k, s)
      vier(P(-1, r, -1), P(1, r, -1), P(1, r, 1), P(-1, r, 1), n(B, r), k, s)
      vier(P(-1, -1, r), P(1, -1, r), P(1, 1, r), P(-1, 1, r), n(C, r), k, s)
    }
  }
  return { uit, zet, vier, blok, buis, plaat }
}
