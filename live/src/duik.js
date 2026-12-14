// De duik: je zakt van het schip langs de kabels naar de vier netten op de bodem.
// Eén eenheid is ongeveer een meter; diepte en afstanden zijn ingekort.
import { programmas, lus, camera, rooster, scherpte } from './gl.js'

const NETTEN = [-12, -4, 4, 12]
const VLAK = 14 // hoogte van het wateroppervlak boven de bodem

const GEDEELD = `
  uniform mat4 kijk; uniform vec3 oog; uniform float t;
  float hak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruis(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hak(i), hak(i + vec2(1, 0)), f.x), mix(hak(i + vec2(0, 1)), hak(i + 1.), f.x), f.y); }
  float wolk(vec2 p) { return ruis(p) * .55 + ruis(p * 2.1 + 7.) * .3 + ruis(p * 4.3 + 3.) * .15; }
  vec3 water(vec3 d) {
    vec3 k = mix(vec3(.012, .085, .062), vec3(.035, .26, .19), smoothstep(-.35, .3, d.y));
    k = mix(k, vec3(.36, .70, .55), pow(clamp(d.y, 0., 1.), 1.7));
    // Zonnestralen die door het water vallen
    float hoek = atan(d.x + .25, d.y + .9);
    float straal = ruis(vec2(hoek * 16. + t * .07, t * .05)) * ruis(vec2(hoek * 37. - t * .11, 4.));
    return k + vec3(.10, .22, .15) * straal * smoothstep(-.25, .75, d.y);
  }
  vec3 mist(vec3 k, vec3 plek) { vec3 d = plek - oog; float l = length(d); return mix(k, water(d / l), 1. - exp(-pow(l * .0235, 1.7))); }
  // Lichtvlekken van de golven
  float vlek(vec2 p) { float a = ruis(p + t * .35), b = ruis(p * 1.3 - t * .28 + 5.); return pow(1. - abs(a - b), 9.); }
  // Vorm van een net: wijde mond met vleugels, smalle zak met de vangst
  vec3 net(float u, float v, float x) {
    float a = u * 6.28318, s = smoothstep(0., .74, v);
    float c = cos(a), bol = v > .8 ? 1. + .35 * sin((v - .8) / .2 * 2.6) : 1.;
    float sluit = 1. - smoothstep(.965, 1., v);
    vec3 p = vec3(x + mix(3.1, .55, s) * c * bol * sluit, .1 + mix(1.9, 1.05, s) * .5 * (1. + sin(a) * sluit) * bol, v * 16. - 3.4 * (1. - v) * (1. - v) * c * c);
    p.x += sin(t * 1.15 - v * 4. + x) * .34 * v * v;
    p.y += (sin(t * 1.7 - v * 5. + x * 2.) * .5 + .5) * .16 * v;
    return p;
  }`

const ACHTER = [`
  out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(v, .99999, 1); }`,
  GEDEELD + `uniform mat3 stand; uniform vec2 lens, schuif; in vec2 v; out vec4 kleur;
  void main() { kleur = vec4(water(normalize(stand * vec3((v - schuif) * lens, -1.))), 1); }`]

// Vlakken: 0 bodem, 1 net, 2 vangst, 3 romp, 4 wateroppervlak, 5 scheerbord, 6 kielzog
const VORM = [GEDEELD + `
  uniform int soort; uniform float x; uniform vec4 doos; layout(location = 0) in vec2 q; out vec3 plek; out vec2 w;
  void main() {
    w = q; vec3 p;
    if (soort == 0) { vec2 g = (q - .5) * vec2(150., 150.); p = vec3(g.x, 0, g.y); vec2 b = vec2(g.x, g.y - t * 1.9); p.y = (wolk(b * .09) - .6) * 1.1 * smoothstep(17., 30., abs(g.x)) + (ruis(b * .5) - .5) * .12; }
    else if (soort == 1) p = net(q.x, q.y, x);
    else if (soort == 2) { p = net(q.x, mix(.77, .985, q.y), x); vec3 as = net(.25, mix(.77, .985, q.y), x); vec3 on = net(.75, mix(.77, .985, q.y), x); p = mix((as + on) * .5, p, .86 * sqrt(clamp(q.y * 6., 0., 1.))); }
    else if (soort == 3) { float s = q.y, k = q.x * 2. - 1.; float b = 3.3 * (1. - pow(s, 3.4)) * (.86 + .14 * smoothstep(0., .25, s));
      float diep = 3.2 * (1. - pow(abs(k), mix(3.6, 1.5, s * s))) * (1. - .55 * pow(s, 5.)) * mix(.72, 1., smoothstep(0., .4, s));
      float dicht = smoothstep(0., .035, q.y); // de spiegel sluit het schip aan de achterkant
      p = vec3(b * k * dicht, ${VLAK}. + .25 - diep * dicht, -34. - max(0., s - .035) * 22.); p.y += sin(t * .9) * .12 + k * sin(t * .7) * .12; }
    else if (soort == 4) { vec2 g = (q - .5) * 220.; p = vec3(g.x, ${VLAK}., g.y - 20.); p.y += (ruis(g * .12 + t * .4) - .5) * .9; }
    else if (soort == 5) { p = vec3(x, doos.x, -14.) + vec3((q.x - .5) * doos.y, (q.y - .5) * doos.z, (q.x - .5) * doos.w); p.y += sin(t * 2. + x) * .05; }
    else { p = vec3((q.x - .5) * mix(5., 15., q.y), ${VLAK}. - .25, -34.5 + q.y * 62.); }
    plek = p; gl_Position = kijk * vec4(p, 1);
  }`, GEDEELD + `
  uniform int soort; uniform float x; in vec3 plek; in vec2 w; out vec4 kleur;
  float maas(vec2 p) { vec2 a = vec2(p.x + p.y, p.x - p.y), f = fwidth(a), l = abs(fract(a) - .5);
    vec2 s = smoothstep(vec2(.5) - .085 - f * 1.1, vec2(.5) - .04, l); return mix(max(s.x, s.y), .34, smoothstep(.3, .75, max(f.x, f.y))); }
  void main() {
    vec3 n = normalize(cross(dFdx(plek), dFdy(plek))); if (dot(n, oog - plek) < 0.) n = -n;
    float zon = .55 + .45 * clamp(n.y, 0., 1.), alfa = 1.; vec3 k;
    if (soort == 0) {
      vec2 b = vec2(plek.x, plek.z - t * 1.9);
      float rib = sin(b.y * 2.6 + wolk(b * .35) * 9.) * .5 + .5;
      k = mix(vec3(.23, .30, .20), vec3(.47, .50, .33), wolk(b * .22) * .75 + rib * .22);
      k *= .8 + .35 * ruis(b * 9.);
      // Sporen van de borden en het middengewicht
      float spoor = 0.; for (int i = -1; i < 2; i++) spoor = max(spoor, smoothstep(1., .25, abs(plek.x - float(i) * 17. + (ruis(b * .6) - .5) * .5)) * smoothstep(-14., -11., plek.z));
      k *= 1. - .38 * spoor;
      k += vec3(.30, .42, .26) * (vlek(plek.xz * .62) * .6 + vlek(plek.xz * 1.1 + 9.) * .4) * .42;
      // Schaduw onder de netten
      for (int i = 0; i < 4; i++) { float c = float(i) * 8. - 12.; float br = mix(3., .7, smoothstep(0., 11., plek.z)); k *= 1. - .42 * smoothstep(br + .5, br - .4, abs(plek.x - c)) * smoothstep(-2., 1., plek.z) * smoothstep(17., 15.5, plek.z); }
    } else if (soort == 1) {
      float fijn = mix(1., .62, smoothstep(.55, .75, w.y));
      alfa = maas(vec2(w.x * 22., w.y * 34.)) * mix(.95, 1., w.y);
      k = mix(vec3(.50, .82, .58), vec3(.86, .97, .84), vlek(plek.xz * .5) * .8 + n.y * .25) * zon * fijn * 1.25;
      alfa = max(alfa, .07); 
    } else if (soort == 2) {
      vec2 g = vec2(w.x * 13., w.y * 11.); float c = ruis(g * 1.6), d = ruis(g * 4. + 3.);
      k = mix(vec3(.50, .15, .06), vec3(.96, .50, .28), c * .65 + d * .5) * (zon + .15) * 1.15; alfa = smoothstep(0., .12, w.y);
    } else if (soort == 3) {
      float rand = plek.y - ${VLAK}.; k = mix(vec3(.24, .07, .05), vec3(.03, .30, .11), smoothstep(-.75, -.6, rand));
      k *= .6 + .28 * vlek(plek.xz * .9) + .2 * n.y + .25 * abs(n.x);
    } else if (soort == 4) {
      vec2 b = plek.xz; float g = ruis(b * .35 + t * .5) + ruis(b * .8 - t * .7) * .5;
      vec3 d = normalize(plek - oog); float venster = smoothstep(.12, .85, d.y);
      k = mix(vec3(.05, .34, .25), vec3(.62, .90, .74), clamp(venster * .85 + (g - .75) * .55, 0., 1.));
    } else if (soort == 5) { k = mix(vec3(.20, .13, .08), vec3(.42, .30, .17), ruis(w * vec2(5., 16.))) * (zon + .2); if (w.x < .06 || w.x > .94 || w.y < .05 || w.y > .95) k *= 1.6; }
    else { float s = wolk(vec2(w.x * 9., w.y * 16. - t * 1.1)); alfa = smoothstep(.42, .78, s + .22 * (1. - w.y)) * smoothstep(0., .25, w.x) * smoothstep(1., .75, w.x) * pow(1. - w.y, 1.2) * .85; k = vec3(.85, .97, .90); }
    kleur = vec4(mist(k, plek), alfa);
  }`]

const LIJN = [GEDEELD + `
  uniform vec2 scherm; uniform float dik; layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; out vec3 plek;
  void main() {
    float e = float(gl_VertexID & 1), z = float(gl_VertexID >> 1) * 2. - 1.; 
    vec4 p = kijk * vec4(a + vec3(0, sin(t * 2.2 + a.x + a.z * .3) * .05, 0), 1), q = kijk * vec4(b + vec3(0, sin(t * 2.2 + b.x + b.z * .3) * .05, 0), 1); plek = mix(a, b, e);
    float na = .12; if (p.w < na && q.w < na) { gl_Position = vec4(2, 2, 2, 1); return; }
    if (p.w < na) p = mix(p, q, (na - p.w) / (q.w - p.w)); else if (q.w < na) q = mix(q, p, (na - q.w) / (p.w - q.w));
    vec2 r = normalize((q.xy / q.w - p.xy / p.w) * scherm + 1e-5); vec4 o = mix(p, q, e);
    o.xy += vec2(-r.y, r.x) * z * max(dik * scherm.y / o.w, .9) / scherm * o.w; gl_Position = o;
  }`, GEDEELD + `in vec3 plek; out vec4 kleur; void main() { kleur = vec4(mist(vec3(.80, .86, .70), plek), 1); }`]

// Punten: 0 opgewerveld zand, 1 zweefdeeltjes, 2 drijvers op de bovenkant van het net
const STIP = [GEDEELD + `
  uniform int soort; uniform float hoog; out float alfa; out vec3 plek; out float n;
  void main() {
    float i = float(gl_VertexID); uvec4 z = uvec4(gl_VertexID, gl_VertexID + 7919, gl_VertexID + 15401, gl_VertexID + 27011) * 2654435761u; z ^= z >> 15; z *= 2246822519u; z ^= z >> 13; vec4 r = vec4(z >> 8) / 16777216.; vec3 p; float m; n = r.w;
    if (soort == 0) { float l = fract(r.x + t * .13); int b = int(i) % 5; vec2 bron = b == 0 ? vec2(-17, -14) : b == 1 ? vec2(17, -14) : b == 2 ? vec2(0, -14) : vec2((float(int(i) / 5 % 4) * 8. - 12.) + (r.y > .5 ? 2.8 : -2.8), -2.);
      p = vec3(bron.x + (r.y - .5) * (1. + l * 4.5), .15 + r.z * 2.6 * pow(l, .55), bron.y + l * 20.); alfa = .2 * smoothstep(0., .08, l) * pow(1. - l, 1.3); m = 1.3 + l * 4.2; }
    else if (soort == 1) { vec3 vak = vec3(34., 13., 34.); p = r.xyz * vak + vec3(sin(t * .3 + i) * .4, -t * .12, t * 1.1); p = mod(p - oog, vak) - vak * .5 + oog; p.y = clamp(p.y, .2, 13.); alfa = .5 * r.w; m = .05 + .05 * r.w; }
    else { float k = mod(i, 9.), j = floor(i / 9.); p = net(.06 + k / 8. * .38, .012, j * 8. - 12.); p.y += .1; alfa = 1.; m = .30; }
    plek = p; gl_Position = kijk * vec4(p, 1); gl_PointSize = clamp(m * hoog / gl_Position.w, 1., 160.);
    if (soort == 1) alfa *= smoothstep(1., 4., gl_Position.w); if (soort == 0) alfa *= smoothstep(1.5, 6., gl_Position.w);
  }`, GEDEELD + `
  uniform int soort; in float alfa; in vec3 plek; in float n; out vec4 kleur;
  void main() { vec2 c = gl_PointCoord * 2. - 1.; float d = dot(c, c); if (d > 1.) discard; vec3 k; float a = alfa;
    if (soort == 0) { a *= pow(1. - d, 2.2) * (.55 + .9 * ruis(gl_PointCoord * 3.5 + n * 40.)); k = vec3(.56, .58, .40); }
    else if (soort == 1) { a *= 1. - d; k = vec3(.75, .92, .80); }
    else { k = vec3(.95, .42, .10) * (.75 + .5 * (1. - d) - .35 * c.y); }
    kleur = vec4(mist(k, plek), a); }`]

// Waar de camera is en waar die naar kijkt, per stuk van de scroll
const ROUTE = [
  [0, [16, 5.4, -28], [0, 12.2, -44]],
  [0.14, [17, 5.6, -27], [0, 11.2, -42]],
  [0.42, [19, 8.4, -23], [1, 3, -9]],
  [0.68, [-15, 9.5, 33], [0, 0.6, 2]],
  [0.8, [-16, 8.5, 31], [-1, 0.6, 3]],
  [1, [-9.4, 2.3, 22.5], [-4.6, 0.9, 11]],
]
function route(v) {
  let i = 0
  while (i < ROUTE.length - 2 && v > ROUTE[i + 1][0]) i++
  const [a, b] = [ROUTE[i], ROUTE[i + 1]]
  let f = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0])))
  f = f * f * (3 - 2 * f)
  return [1, 2].map((k) => a[k].map((x, n) => x + (b[k][n] - x) * f))
}
function kabels() {
  const uit = []
  const touw = (a, b, zak = 0, n = zak ? 14 : 1) => {
    const p = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - zak * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f]
    for (let i = 0; i < n; i++) uit.push(...p(i / n), ...p((i + 1) / n))
  }
  const punt = (x) => [x, 1.05, -3.4]
  for (const x of [-17, 0, 17]) touw([x / 9, VLAK + 0.3, -34.5], [x, 1.5, -14.4], 1.1)
  for (const k of [-1, 1]) {
    const knoop = [8 * k, 0.9, -8.5]
    touw([17 * k, 1.3, -13.6], punt(15.1 * k))
    touw([17 * k, 1, -13.6], knoop)
    touw([0, 0.9, -13.6], knoop)
    touw(knoop, punt(8.9 * k))
    touw(knoop, punt(7.1 * k))
    touw([0, 1, -13.6], punt(0.9 * k))
  }
  return new Float32Array(uit)
}

export async function duik(vak, doek) {
  const gl = doek.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const [achter, vorm, lijn, stip] = await programmas(gl, [ACHTER, VORM, LIJN, STIP])

  const grof = rooster(gl, 90, 90)
  const buis = rooster(gl, 40, 56)
  const plat = rooster(gl, 1, 1)
  const leeg = gl.createVertexArray()

  const draad = kabels()
  const touw = gl.createVertexArray()
  gl.bindVertexArray(touw)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, draad, gl.STATIC_DRAW)
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12)
    gl.vertexAttribDivisor(i, 1)
  }
  gl.bindVertexArray(null)

  let plek = null
  const maat = scherpte(doek, gl)

  function teken(t, dt, aan) {
    const r = vak.getBoundingClientRect()
    const doel = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - doek.clientHeight)))
    plek = plek === null ? doel : plek + (doel - plek) * (1 - Math.exp(-dt * 7))
    const [oog, naar] = route(plek)
    const b = doek.width / doek.height
    // Op een smal scherm kijken we breder en van iets verder, zodat alle netten erop passen.
    if (b < 1) oog.forEach((v, i) => (oog[i] = i === 1 ? Math.min(12.6, naar[i] + (v - naar[i]) * 1.12) : naar[i] + (v - naar[i]) * 1.12))
    if (aan) oog[1] += Math.sin(t * 0.5) * 0.12
    const ty = Math.tan(((b < 1 ? 74 : 50) * Math.PI) / 360)
    const tx = ty * b
    // Op de telefoon staat de tekst onderaan: schuif het beeld iets omhoog.
    const sy = b < 1 ? 0.26 : 0
    const sx = b < 1 ? 0 : 0.24
    const { kijk, stand } = camera(oog, naar, tx, ty, sx, sy)

    gl.viewport(0, 0, doek.width, doek.height)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    const zet = ({ p, u }) => {
      gl.useProgram(p)
      if (u.kijk) gl.uniformMatrix4fv(u.kijk, false, kijk)
      if (u.oog) gl.uniform3fv(u.oog, oog)
      gl.uniform1f(u.t, t)
      return u
    }
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.disable(gl.BLEND)
    gl.depthMask(false)
    let u = zet(achter)
    gl.uniformMatrix3fv(u.stand, false, stand)
    gl.uniform2f(u.lens, tx, ty)
    gl.uniform2f(u.schuif, sx, sy)
    gl.bindVertexArray(leeg)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.depthMask(true)
    u = zet(vorm)
    const vlak = (soort, [vao, aantal], waar = 0, doos) => {
      gl.uniform1i(u.soort, soort)
      gl.uniform1f(u.x, waar)
      if (doos) gl.uniform4f(u.doos, ...doos)
      gl.bindVertexArray(vao)
      gl.drawElements(gl.TRIANGLES, aantal, gl.UNSIGNED_SHORT, 0)
    }
    vlak(0, grof)
    vlak(4, grof)
    vlak(3, buis)
    for (const k of [-17, 17]) vlak(5, plat, k, [1.3, 1.4 * Math.sign(k), 2.3, 2.6])
    vlak(5, plat, 0, [0.6, 1.8, 1, 0.5])
    for (const k of NETTEN) vlak(2, buis, k)

    u = zet(lijn)
    gl.uniform2f(u.scherm, doek.width / 2, doek.height / 2)
    gl.uniform1f(u.dik, 0.055)
    gl.bindVertexArray(touw)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, draad.length / 6)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    u = zet(vorm)
    vlak(6, plat)
    for (const k of [...NETTEN].sort((p, q) => Math.abs(q - oog[0]) - Math.abs(p - oog[0]))) vlak(1, buis, k)
    u = zet(stip)
    gl.uniform1f(u.hoog, doek.height / ty / 2)
    gl.bindVertexArray(leeg)
    for (const [soort, aantal] of [[2, 36], [0, 600], [1, 420]]) {
      gl.uniform1i(u.soort, soort)
      gl.drawArrays(gl.POINTS, 0, aantal)
    }
  }
  const loop = lus(doek, teken, maat)
  return { beweeg: loop.beweeg, stop() { loop.stop(); gl.getExtension('WEBGL_lose_context')?.loseContext() } }
}
