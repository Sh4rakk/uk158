// De pulswing in 3D, vereenvoudigd. Het tuig schuift over de bodem; de elektroden
// erachter geven korte stroompulsen. De platvis ervoor schrikt op en komt in het net.
// Eén eenheid is ongeveer een meter. Het tuig staat stil, de bodem schuift eronderdoor.
import { programmas, adem, lus, camera, rooster, scherpte } from './gl.js'

const VAART = 1.4 // meter per seconde over de bodem
const BREED = 6.1 // halve breedte van de wing
const LIJNEN = 12 // elektroden naast elkaar
const VAN = -1.0 // begin van de elektroden op de bodem
const TOT = -7.6 // einde
const TEL = 1.4 // seconden tussen twee pulsen: ruim onder drie flitsen per seconde
const VISSEN = 90

const GEDEELD = `
  uniform mat4 kijk; uniform vec3 oog; uniform float t;
  const float VAART = ${VAART.toFixed(2)}, BREED = ${BREED.toFixed(2)}, VAN = ${VAN.toFixed(2)}, TOT = ${TOT.toFixed(2)};
  float hak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruis(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hak(i), hak(i + vec2(1, 0)), f.x), mix(hak(i + vec2(0, 1)), hak(i + 1.), f.x), f.y); }
  float wolk(vec2 p) { return ruis(p) * .55 + ruis(p * 2.1 + 7.) * .3 + ruis(p * 4.3 + 3.) * .15; }
  vec3 water(vec3 d) {
    vec3 k = mix(vec3(.012, .085, .062), vec3(.035, .26, .19), smoothstep(-.35, .3, d.y));
    k = mix(k, vec3(.30, .62, .50), pow(clamp(d.y, 0., 1.), 1.7));
    float hoek = atan(d.x + .25, d.y + .9);
    float straal = ruis(vec2(hoek * 16. + t * .07, t * .05)) * ruis(vec2(hoek * 37. - t * .11, 4.));
    return k + vec3(.10, .22, .15) * straal * smoothstep(-.25, .75, d.y);
  }
  vec3 mist(vec3 k, vec3 plek) { vec3 d = plek - oog; float l = length(d); return mix(k, water(d / l), 1. - exp(-pow(l * .034, 1.6))); }
  // Halve breedte van het net: volle breedte over de elektroden, daarna een fuik naar de kuil
  float wijd(float v) { return mix(BREED - .1, .5, pow(smoothstep(.4, 1., v), .55)); }
  float vlek(vec2 p) { float a = ruis(p + t * .35), b = ruis(p * 1.3 - t * .28 + 5.); return pow(1. - abs(a - b), 9.); }
  // Sterkte van de puls: snel aan, langzaam uit. Eén keer per ${TEL} seconde.
  float puls() { float f = fract(t / ${TEL.toFixed(2)}); return smoothstep(0., .05, f) * exp(-f * 6.5); }
  // Hoe dicht een plek bij een elektrode ligt (0 ver, 1 erop)
  float veld(vec3 p) {
    float binnen = step(abs(p.x), BREED - .1) * smoothstep(VAN + .6, VAN - .2, p.z) * smoothstep(TOT - .6, TOT + .2, p.z);
    float dx = abs(fract(p.x + .5) - .5);
    return binnen * (exp(-dx * dx * 38.) + .22 * exp(-dx * 3.));
  }`

const ACHTER = [`
  out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(v, .99999, 1); }`,
  GEDEELD + `uniform mat3 stand; uniform vec2 lens, schuif; in vec2 v; out vec4 kleur;
  void main() { kleur = vec4(water(normalize(stand * vec3((v - schuif) * lens, -1.))), 1); }`]

const BODEM = [GEDEELD + `
  layout(location = 0) in vec2 q; out vec3 plek;
  void main() {
    vec2 g = (q - .5) * 90.; g.y -= 6.;
    vec2 b = vec2(g.x, g.y + t * VAART);
    float y = (wolk(b * .07) - .55) * 1.4 * smoothstep(9., 26., abs(g.x)) + (ruis(b * .6) - .5) * .06;
    plek = vec3(g.x, y, g.y); gl_Position = kijk * vec4(plek, 1);
  }`, GEDEELD + `
  in vec3 plek; out vec4 kleur;
  void main() {
    vec3 n = normalize(cross(dFdx(plek), dFdy(plek))); if (n.y < 0.) n = -n;
    vec2 b = vec2(plek.x, plek.z + t * VAART);
    float rib = sin(b.y * 2.4 + b.x * .3 + wolk(b * .3) * 8.) * .5 + .5;
    vec3 k = mix(vec3(.25, .31, .21), vec3(.50, .52, .35), wolk(b * .2) * .7 + rib * .25);
    k *= .82 + .3 * ruis(b * 8.);
    // Waar het tuig net langs is gegaan: een lichte streep van de sloffen
    float spoor = 0.; for (int i = -1; i < 2; i++) spoor = max(spoor, smoothstep(.45, .1, abs(plek.x - float(i) * BREED)) * step(plek.z, -.6));
    k *= 1. - .22 * spoor;
    k *= .62 + .38 * n.y;
    k += vec3(.28, .40, .26) * (vlek(plek.xz * .6) * .6 + vlek(plek.xz * 1.2 + 9.) * .4) * .4;
    // Schaduw onder de wing en het net
    k *= 1. - .35 * smoothstep(BREED + .4, BREED - .3, abs(plek.x)) * smoothstep(.9, .3, plek.z) * smoothstep(-16.5, -14., plek.z) * mix(.55, 1., smoothstep(-1., .4, plek.z));
    // Gloed van de puls rond de elektroden
    float g = puls() * veld(plek);
    k += vec3(.35, .85, 1.) * g * .45;
    kleur = vec4(mist(k, plek), 1);
  }`]

// Het tuig: wing, sloffen, kabels en elektroden. Soort: 0 verf, 1 geleider, 2 isolatie, 3 staal
const TUIG = [GEDEELD + `
  layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; layout(location = 2) in vec3 k; layout(location = 3) in float s;
  out vec3 plek, norm, verf; flat out int soort;
  void main() { plek = p; norm = n; verf = k; soort = int(s + .5); gl_Position = kijk * vec4(p, 1); }`, GEDEELD + `
  in vec3 plek, norm, verf; flat in int soort; out vec4 kleur;
  void main() {
    vec3 n = normalize(norm), d = normalize(plek - oog); if (dot(n, d) > 0.) n = -n;
    float licht = .45 + .55 * clamp(n.y, 0., 1.) + .12 * clamp(dot(n, normalize(vec3(-.4, .3, .8))), 0., 1.);
    vec3 k = verf * licht;
    k += vec3(.28, .40, .26) * vlek(plek.xz * .6) * .35 * clamp(n.y, 0., 1.);
    if (soort == 0) k *= .85 + .2 * ruis(plek.xz * 3. + plek.y * 5.);
    vec3 r = reflect(d, n); float f = pow(1. - max(dot(n, -d), 0.), 4.);
    if (soort == 1 || soort == 3) k += water(r) * (.25 + .5 * f);
    if (soort == 1) k += vec3(.45, .9, 1.) * puls() * 1.1;
    kleur = vec4(mist(k, plek), 1);
  }`]

// Platvis: plat op de bodem, of opgeschrikt op weg naar het net
const VIS = [GEDEELD + `
  out vec3 plek; out vec2 w; out float licht;
  vec4 kans(float i) { uvec4 z = uvec4(int(i), int(i) + 7919, int(i) + 15401, int(i) + 27011) * 2654435761u; z ^= z >> 15; z *= 2246822519u; z ^= z >> 13; return vec4(z >> 8) / 16777216.; }
  void main() {
    float i = float(gl_InstanceID); vec4 r = kans(i), r2 = kans(i + 500.);
    int hoek = gl_VertexID % 6; vec2 c = hoek == 0 ? vec2(-1, -1) : hoek == 1 ? vec2(1, -1) : hoek == 2 ? vec2(1, 1) : hoek == 3 ? vec2(-1, -1) : hoek == 4 ? vec2(1, 1) : vec2(-1, 1);
    w = c;
    float x0 = (r.x - .5) * 24., z = mod(r.y * 46. - t * VAART, 46.) - 18.;
    float maat = .75 + .5 * r.z;
    float binnen = step(abs(x0), BREED - .35);
    // Opschrikken zodra de elektroden erboven komen
    float op = binnen * smoothstep(VAN + .2, VAN - 1.6, z);
    float net = binnen * smoothstep(VAN, -15., z);
    float hw = wijd(clamp((-.45 - z) / 15.5, 0., 1.));
    float x = mix(x0, x0 / BREED * hw * .8, smoothstep(VAN, VAN - 4., z) * binnen);
    float y = .05 + op * (.18 + .45 * r.w + .12 * sin(t * 3. + i)) * (1. - .55 * net);
    float draai = mix(r2.x * 6.283, 3.1416 + (r2.y - .5) * .6, smoothstep(0., .5, op));
    float rol = op * sin(t * 13. + i * 2.) * .5 * exp(-max(0., VAN - .8 - z) * .45);
    float kantel = op * (.25 + .15 * sin(t * 2. + i));
    vec3 v = vec3(c.x * .24, 0, c.y * .34) * maat;
    v.y = v.x * sin(rol); v.x *= cos(rol);
    v = vec3(v.x, v.y * cos(kantel) + v.z * sin(kantel), v.z * cos(kantel) - v.y * sin(kantel));
    v = vec3(v.x * cos(draai) + v.z * sin(draai), v.y, v.z * cos(draai) - v.x * sin(draai));
    // In de kuil verdwijnt de vis tussen de rest van de vangst
    float weg = smoothstep(-14.4, -15.6, z) * binnen;
    plek = vec3(x, y, z) + v * (1. - weg); licht = .65 + .35 * cos(rol);
    gl_Position = kijk * vec4(plek, 1);
  }`, GEDEELD + `
  in vec3 plek; in vec2 w; in float licht; out vec4 kleur;
  void main() {
    // Ovaal met een smalle staart
    float staart = smoothstep(.55, 1., -w.y);
    float bx = w.x / mix(1., .35, staart), rand = bx * bx + w.y * w.y;
    if (rand > 1.) discard;
    vec3 k = mix(vec3(.34, .27, .17), vec3(.48, .40, .27), ruis(w * 4. + plek.xz));
    k *= 1. - .35 * smoothstep(.55, .8, ruis(w * 7. + 3.));
    k *= .7 + .3 * (1. - rand);
    if (length(w - vec2(.22, .62)) < .09) k = vec3(.05);
    kleur = vec4(mist(k * licht, plek), 1);
  }`]

// Het net: een rooster dat we in de shader tot een fuik buigen
const NET = [GEDEELD + `
  layout(location = 0) in vec2 q; out vec3 plek; out vec2 w;
  void main() {
    w = q;
    float a = q.x * 6.28318, v = q.y, s = smoothstep(0., 1., v);
    float hw = wijd(v), hh = mix(.82, .5, s);
    float c = cos(a), sn = sin(a), dicht = 1. - smoothstep(.965, 1., v);
    vec3 p = vec3(hw * sign(c) * pow(abs(c), .35) * dicht, .12 + hh * (1. + sign(sn) * pow(abs(sn), .35) * dicht) * .5, -.45 - v * 15.5);
    p.x += sin(t * 1.1 - v * 4.) * .16 * v * v;
    p.y += (sin(t * 1.6 - v * 5.) * .5 + .5) * .08 * v;
    plek = p; gl_Position = kijk * vec4(p, 1);
  }`, GEDEELD + `
  in vec3 plek; in vec2 w; out vec4 kleur;
  float maas(vec2 g) { vec2 f = fwidth(g), l = abs(fract(g) - .5);
    vec2 s = smoothstep(vec2(.5) - .05 - f * 1.1, vec2(.5) - .02, l); return mix(max(s.x, s.y), .2, smoothstep(.3, .75, max(f.x, f.y))); }
  void main() {
    float a = maas(vec2(w.x * 44., w.y * 30.));
    vec3 k = mix(vec3(.45, .74, .55), vec3(.80, .94, .80), vlek(plek.xz * .5) * .8) * .95;
    // De kuil achteraan zit vol
    float vol = smoothstep(.86, .93, w.y);
    k = mix(k, vec3(.40, .33, .22) * (.7 + .5 * ruis(w * vec2(30., 60.))), vol);
    kleur = vec4(mist(k, plek), max(a * .55, .03 + vol * .9));
  }`]

// Gloed op de geleiders en zwevende deeltjes
const STIP = [GEDEELD + `
  uniform int soort; uniform float hoog; out float alfa; out vec3 plek;
  void main() {
    float i = float(gl_VertexID); float m;
    if (soort == 0) {
      float lijn = float(gl_VertexID % ${LIJNEN}), stuk = float(gl_VertexID / ${LIJNEN});
      plek = vec3(lijn - ${((LIJNEN - 1) / 2).toFixed(1)}, .1, VAN - .25 - stuk * 1.15);
      alfa = puls(); m = .55;
    } else {
      uvec4 z = uvec4(gl_VertexID, gl_VertexID + 7919, gl_VertexID + 15401, gl_VertexID + 27011) * 2654435761u; z ^= z >> 15; z *= 2246822519u; z ^= z >> 13; vec4 r = vec4(z >> 8) / 16777216.;
      vec3 vak = vec3(34., 9., 40.);
      plek = r.xyz * vak + vec3(sin(t * .3 + i) * .3, -t * .08, -t * VAART);
      plek = mod(plek - oog, vak) - vak * .5 + oog; plek.y = clamp(plek.y, .2, 9.);
      alfa = .45 * r.w; m = .04 + .04 * r.w;
    }
    gl_Position = kijk * vec4(plek, 1); gl_PointSize = clamp(m * hoog / gl_Position.w, 1., 300.);
    if (soort == 1) alfa *= smoothstep(1., 4., gl_Position.w);
  }`, GEDEELD + `
  uniform int soort; in float alfa; in vec3 plek; out vec4 kleur;
  void main() { vec2 c = gl_PointCoord * 2. - 1.; float d = dot(c, c); if (d > 1.) discard;
    if (soort == 0) kleur = vec4(vec3(.45, .9, 1.) * alfa * pow(1. - d, 2.5) * .55, 0.);
    else kleur = vec4(mist(vec3(.75, .92, .80), plek) * alfa * (1. - d), 0.); }`]

// ---- Het tuig als driehoeken: p, n, kleur, soort --------------------------------
function bouwTuig() {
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
  const GEEL = [0.86, 0.5, 0.12]
  const STAAL = [0.42, 0.45, 0.45]
  const KOPER = [0.78, 0.5, 0.28]
  const ZWART = [0.06, 0.07, 0.07]

  // De wing: een vleugel over de volle breedte, met een ronde voorkant
  blok(-BREED, BREED, 0.52, 0.68, -0.45, 0.32, GEEL)
  buis([-BREED, 0.6, 0.32], [BREED, 0.6, 0.32], 0.1, GEEL, 0, 10)
  blok(-BREED, BREED, 0.56, 0.64, -0.62, -0.45, GEEL)
  // Slof in het midden en aan de uiteinden: die raken de bodem
  for (const x of [-BREED, 0, BREED]) {
    blok(x - 0.18, x + 0.18, 0.02, 0.6, -0.55, 0.55, STAAL, 3)
    buis([x, 0.1, 0.55], [x, 0.45, 0.85], 0.12, STAAL)
  }
  // Kabels naar het schip
  buis([0, 0.7, 0.6], [0, 7.5, 18], 0.035, STAAL)
  for (const k of [-1, 1]) buis([k * BREED, 0.65, 0.3], [0, 2.6, 6.2], 0.025, STAAL, 3, 6)
  // Elektroden: geleider en isolatie om en om, in de lengte over de bodem
  for (let i = 0; i < LIJNEN; i++) {
    const x = i - (LIJNEN - 1) / 2
    buis([x, 0.56, -0.6], [x, 0.07, VAN], 0.045, ZWART, 2, 6)
    let z = VAN
    let geleider = true
    while (z > TOT) {
      const lang = geleider ? 0.5 : 0.65
      const eind = Math.max(TOT, z - lang)
      buis([x, 0.07, z], [x, 0.07, eind], geleider ? 0.05 : 0.04, geleider ? KOPER : ZWART, geleider ? 1 : 2, 6)
      z = eind
      geleider = !geleider
    }
  }
  return new Float32Array(uit)
}

export async function puls(vak, doek) {
  const gl = doek.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const shaders = programmas(gl, [ACHTER, BODEM, TUIG, VIS, NET, STIP])
  shaders.catch(() => {}) // de fout komt hieronder bij 'await shaders'
  const tuig = bouwTuig()
  await adem()
  const bodem = rooster(gl, 150, 150)
  const net = rooster(gl, 56, 72)
  const leeg = gl.createVertexArray()
  const vorm = gl.createVertexArray()
  gl.bindVertexArray(vorm)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, tuig, gl.STATIC_DRAW)
  ;[3, 3, 3, 1].reduce((begin, n, i) => {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, begin)
    return begin + n * 4
  }, 0)
  gl.bindVertexArray(null)
  const driehoeken = tuig.length / 10
  const geleiders = LIJNEN * Math.ceil((VAN - TOT) / 1.15)
  const [pAchter, pBodem, pTuig, pVis, pNet, pStip] = await shaders

  // Draaien met de vinger of muis; verticaal vegen blijft gewoon scrollen.
  let hoek = 0
  let gedraaid = 0
  let begin = null
  doek.addEventListener('pointerdown', (e) => { begin = [e.clientX, hoek]; doek.setPointerCapture(e.pointerId) })
  doek.addEventListener('pointermove', (e) => { if (begin) hoek = begin[1] - ((e.clientX - begin[0]) / doek.clientWidth) * 3.4 })
  for (const s of ['pointerup', 'pointercancel']) doek.addEventListener(s, () => (begin = null))

  // Namen bij de onderdelen, als gewone tekst over het beeld
  const namen = [...vak.querySelectorAll('[data-naam]')].map((el) => [el, el.dataset.naam.split(',').map(Number)])

  const maat = scherpte(doek, gl)
  let zwaai = 0
  function teken(t, dt, aan) {
    gedraaid += (hoek - gedraaid) * (1 - Math.exp(-dt * 9))
    if (aan) zwaai += dt
    const b = doek.width / doek.height
    const smal = b < 1
    const a = 0.78 + Math.sin(zwaai * 0.12) * 0.22 + gedraaid
    const naar = [0, 0.2, smal ? -4.5 : -3.6]
    const ver = smal ? 18 : 14.5
    const oog = [naar[0] + Math.sin(a) * ver, smal ? 8.5 : 5.2, naar[2] + Math.cos(a) * ver]
    const ty = Math.tan(((smal ? 52 : 40) * Math.PI) / 360)
    const tx = ty * b
    const [sx, sy] = smal ? [0, -0.1] : [-0.1, 0.02]
    const { kijk, stand } = camera(oog, naar, tx, ty, sx, sy, 0.3, 200)

    gl.viewport(0, 0, doek.width, doek.height)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    const zet = ({ p, u }) => {
      gl.useProgram(p)
      if (u.kijk) gl.uniformMatrix4fv(u.kijk, false, kijk)
      if (u.oog) gl.uniform3fv(u.oog, oog)
      if (u.t) gl.uniform1f(u.t, t)
      return u
    }
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.disable(gl.BLEND)
    gl.depthMask(false)
    let u = zet(pAchter)
    gl.uniformMatrix3fv(u.stand, false, stand)
    gl.uniform2f(u.lens, tx, ty)
    gl.uniform2f(u.schuif, sx, sy)
    gl.bindVertexArray(leeg)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.depthMask(true)
    zet(pBodem)
    gl.bindVertexArray(bodem[0])
    gl.drawElements(gl.TRIANGLES, bodem[1], gl.UNSIGNED_SHORT, 0)
    zet(pTuig)
    gl.bindVertexArray(vorm)
    gl.drawArrays(gl.TRIANGLES, 0, driehoeken)
    zet(pVis)
    gl.bindVertexArray(leeg)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, VISSEN)

    gl.enable(gl.BLEND)
    gl.depthMask(false)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    zet(pNet)
    gl.bindVertexArray(net[0])
    gl.drawElements(gl.TRIANGLES, net[1], gl.UNSIGNED_SHORT, 0)
    // Gloed en deeltjes tellen op bij wat er al staat
    gl.blendFunc(gl.ONE, gl.ONE)
    u = zet(pStip)
    gl.uniform1f(u.hoog, doek.height / ty / 2)
    gl.bindVertexArray(leeg)
    for (const [soort, aantal] of [[0, geleiders], [1, 260]]) {
      gl.uniform1i(u.soort, soort)
      gl.drawArrays(gl.POINTS, 0, aantal)
    }
    gl.depthMask(true)

    // Namen op hun plek zetten
    const [w, h] = [doek.clientWidth, doek.clientHeight]
    for (const [el, [x, y, z]] of namen) {
      const cw = kijk[3] * x + kijk[7] * y + kijk[11] * z + kijk[15]
      const cx = (kijk[0] * x + kijk[4] * y + kijk[8] * z + kijk[12]) / cw
      const cy = (kijk[1] * x + kijk[5] * y + kijk[9] * z + kijk[13]) / cw
      el.hidden = cw < 0.5 || Math.abs(cx) > 0.92 || Math.abs(cy) > 0.92
      el.style.transform = `translate(${((cx + 1) / 2) * w}px, ${((1 - cy) / 2) * h}px) translate(-50%, -100%)`
    }
  }
  const loop = lus(doek, teken, maat)
  return {
    beweeg: loop.beweeg,
    stop() {
      loop.stop()
      namen.forEach(([el]) => (el.hidden = true))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
