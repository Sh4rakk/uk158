// De duik: je zakt van het schip langs de kabels naar de vier netten op de bodem.
// Eén eenheid is ongeveer een meter; diepte en afstanden zijn ingekort.
// Zo zit een quadrig in elkaar: drie vislijnen lopen vanaf het achterdek. Aan de buitenste twee
// zitten de scheerborden, aan de middelste de klomp. Daarachter vier netten; elk paar deelt in
// het midden een knoop, die met een lijn aan een bord en met een lijn aan de klomp zit.
import { programmas, lus, camera, rooster, scherpte } from './gl.js'
import { bouwer } from './tuig.js'

const NETTEN = [-12, -4, 4, 12]
const VLAK = 14 // hoogte van het wateroppervlak boven de bodem
const HEK = -46 // achterkant van het schip
const BORD = 17 // zo ver opzij staan de borden
const BEUGEL = -14 // borden en klomp
const MOND = 3.1 // halve breedte van een net
const GALG = [VLAK + 5, HEK] // hoogte en plek van de blokken waar de vislijnen over het hek gaan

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
  // Vorm van een net: lage, wijde mond met vleugels, dan een smalle zak met de vangst.
  // Bij de mond is het een liggende rechthoek; de bovenkant steekt iets voor de onderkant uit.
  vec3 net(float u, float v, float x) {
    float a = u * 6.28318, s = smoothstep(0., .74, v), m = mix(.35, 1., smoothstep(0., .5, v));
    float c = cos(a), d = sin(a), hoek = pow(.70711, m), bol = v > .8 ? 1. + .35 * sin((v - .8) / .2 * 2.6) : 1.;
    float rond = smoothstep(0., .5, v);
    float X = clamp(sign(c) * pow(abs(c), m) / mix(hoek, 1., rond), -1., 1.), Y = clamp(sign(d) * pow(abs(d), m) / mix(hoek, 1., rond), -1., 1.);
    float sluit = 1. - smoothstep(.965, 1., v), vleugel = X * X * X * X, voor = (1. - v) * (1. - v);
    float hoog = mix(1.9 - .8 * vleugel, 1.05, s);
    vec3 p = vec3(x + mix(${MOND.toFixed(1)}, .55, s) * X * bol * sluit, .1 + hoog * .5 * (1. + Y * sluit) * bol, v * 16. - voor * (3.4 * vleugel + .5 * (Y + 1.) * (1. - vleugel)));
    p.x += sin(t * 1.15 - v * 4. + x) * .34 * v * v;
    p.y += (sin(t * 1.7 - v * 5. + x * 2.) * .5 + .5) * .16 * v;
    return p;
  }`

const ACHTER = [`
  out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(v, .99999, 1); }`,
  GEDEELD + `uniform mat3 stand; uniform vec2 lens, schuif; in vec2 v; out vec4 kleur;
  void main() { kleur = vec4(water(normalize(stand * vec3((v - schuif) * lens, -1.))), 1); }`]

// Vlakken: 0 bodem, 1 net, 2 vangst, 4 wateroppervlak, 6 kielzog
const VORM = [GEDEELD + `
  uniform int soort; uniform float x; layout(location = 0) in vec2 q; out vec3 plek; out vec2 w;
  void main() {
    w = q; vec3 p;
    if (soort == 0) { vec2 g = (q - .5) * vec2(150., 150.); p = vec3(g.x, 0, g.y); vec2 b = vec2(g.x, g.y - t * 1.9); p.y = (wolk(b * .09) - .6) * 1.1 * smoothstep(17., 30., abs(g.x)) + (ruis(b * .5) - .5) * .12; }
    else if (soort == 1) p = net(q.x, q.y, x);
    else if (soort == 2) { p = net(q.x, mix(.77, .985, q.y), x); vec3 as = net(.25, mix(.77, .985, q.y), x); vec3 on = net(.75, mix(.77, .985, q.y), x); p = mix((as + on) * .5, p, .86 * sqrt(clamp(q.y * 6., 0., 1.))); }
    else if (soort == 4) { vec2 g = (q - .5) * 220.; p = vec3(g.x, ${VLAK}., g.y - 20.); p.y += (ruis(g * .12 + t * .4) - .5) * .9; }
    else { p = vec3((q.x - .5) * mix(4., 17., q.y), ${VLAK}. - .25, ${HEK}. + q.y * 74.); }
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
      float spoor = 0.; for (int i = -1; i < 2; i++) spoor = max(spoor, smoothstep(1., .25, abs(plek.x - float(i) * ${BORD}. + (ruis(b * .6) - .5) * .5)) * smoothstep(-14., -11., plek.z));
      k *= 1. - .38 * spoor;
      k += vec3(.30, .42, .26) * (vlek(plek.xz * .62) * .6 + vlek(plek.xz * 1.1 + 9.) * .4) * .42;
      // Schaduw onder de netten
      for (int i = 0; i < 4; i++) { float c = float(i) * 8. - 12.; float br = mix(3., .7, smoothstep(0., 11., plek.z)); k *= 1. - .42 * smoothstep(br + .5, br - .4, abs(plek.x - c)) * smoothstep(-2., 1., plek.z) * smoothstep(17., 15.5, plek.z); }
    } else if (soort == 1) {
      float fijn = mix(1., .62, smoothstep(.55, .75, w.y));
      alfa = maas(vec2(w.x * 34., w.y * 50.)) * mix(.95, 1., w.y);
      k = mix(vec3(.50, .82, .58), vec3(.86, .97, .84), vlek(plek.xz * .5) * .8 + n.y * .25) * zon * fijn * 1.25;
      alfa = max(alfa, .07); 
    } else if (soort == 2) {
      vec2 g = vec2(w.x * 13., w.y * 11.); float c = ruis(g * 1.6), d = ruis(g * 4. + 3.);
      k = mix(vec3(.50, .15, .06), vec3(.96, .50, .28), c * .65 + d * .5) * (zon + .15) * 1.15; alfa = smoothstep(0., .12, w.y);
    } else if (soort == 4) {
      vec2 b = plek.xz; float g = ruis(b * .35 + t * .5) + ruis(b * .8 - t * .7) * .5;
      vec3 d = normalize(plek - oog); float venster = smoothstep(.12, .85, d.y);
      k = mix(vec3(.05, .34, .25), vec3(.62, .90, .74), clamp(venster * .85 + (g - .75) * .55, 0., 1.));
    }
    else { float s = wolk(vec2(w.x * 9., w.y * 16. - t * 1.1)); alfa = smoothstep(.42, .78, s + .22 * (1. - w.y)) * smoothstep(0., .25, w.x) * smoothstep(1., .75, w.x) * pow(1. - w.y, 1.2) * .85; k = vec3(.85, .97, .90); }
    kleur = vec4(mist(k, plek), alfa);
  }`]

// Lijnen met dikte en materiaal. Soort: 0 staaldraad, 1 rubberkabel, 2 ketting, 3 klossenpees, 4 bovenpees
const LIJN = [GEDEELD + `
  uniform vec2 scherm; layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in vec3 m;
  out vec3 plek; out float dwars, langs; flat out int soort;
  void main() {
    float e = float(gl_VertexID & 1), z = float(gl_VertexID >> 1) * 2. - 1.;
    vec4 p = kijk * vec4(a, 1), q = kijk * vec4(b, 1); plek = mix(a, b, e); dwars = z; soort = int(m.y + .5); langs = m.z + distance(a, b) * e;
    float na = .12; if (p.w < na && q.w < na) { gl_Position = vec4(2, 2, 2, 1); return; }
    if (p.w < na) p = mix(p, q, (na - p.w) / (q.w - p.w)); else if (q.w < na) q = mix(q, p, (na - q.w) / (p.w - q.w));
    vec2 r = normalize((q.xy / q.w - p.xy / p.w) * scherm + 1e-5); vec4 o = mix(p, q, e);
    o.xy += vec2(-r.y, r.x) * z * max(m.x * kijk_y * scherm.y / o.w, .9) / scherm * o.w; gl_Position = o;
  }`.replace('uniform vec2 scherm;', 'uniform vec2 scherm; uniform float kijk_y;'), GEDEELD + `
  in vec3 plek; in float dwars, langs; flat in int soort; out vec4 kleur;
  void main() {
    float bol = sqrt(max(0., 1. - dwars * dwars)), fijn = fwidth(langs); vec3 k; float p = 0.;
    if (soort == 0) { k = vec3(.50, .54, .52); p = .45 * sin((langs * 9. + dwars * .3) * 6.283) * smoothstep(.07, .02, fijn); }
    else if (soort == 1) { k = vec3(.17, .16, .14); p = sin(langs * 8. * 6.283) * smoothstep(.08, .02, fijn); }
    else if (soort == 2) { k = vec3(.56, .50, .42); float f = fract(langs * 2.6); if (fijn < .12 && abs(dwars) > (f < .5 ? 1. : .45)) discard; if (fijn < .06 && f < .5 && abs(dwars) < .38 && f > .12 && f < .38) discard; }
    else if (soort == 3) { float f = fract(langs * 3.2); bool klos = f < .62; if (!klos && abs(dwars) > .5 && fijn < .1) discard; k = klos ? vec3(.10, .10, .09) : vec3(.42, .40, .34); }
    else { k = vec3(.80, .42, .12); p = sin((langs * 4. + dwars * .4) * 6.283) * smoothstep(.12, .03, fijn); }
    k *= (.45 + .75 * bol) * (1. + .28 * p) * (1. + .25 * vlek(plek.xz * .6 + plek.y));
    kleur = vec4(mist(k, plek), 1);
  }`]

// Borden, klomp, romp, schroef en roer. Soort: 0 verf, 3 staal, 10 schip, 11 schroef, 12 romp
const VAST = [GEDEELD + `
  layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; layout(location = 2) in vec3 k; layout(location = 3) in float s;
  out vec3 plek, norm, verf; flat out int soort;
  void main() {
    soort = int(s + .5); plek = p; norm = n; verf = k;
    if (soort == 11) { // de schroef draait om zijn as
      float a = t * 7., c = cos(a), d = sin(a); vec2 h = vec2(0, ${(VLAK - 2.15).toFixed(2)});
      plek.xy = h + mat2(c, d, -d, c) * (p.xy - h); norm.xy = mat2(c, d, -d, c) * n.xy;
    }
    if (soort >= 10) plek.y += sin(t * .9) * .12 + plek.x * sin(t * .7) * .035;
    gl_Position = kijk * vec4(plek, 1);
  }`, GEDEELD + `
  in vec3 plek, norm, verf; flat in int soort; out vec4 kleur;
  void main() {
    vec3 n = normalize(norm), d = normalize(plek - oog); if (dot(n, d) > 0.) n = -n;
    vec3 k = verf;
    if (soort == 12) { // groen boven, rood onder de waterlijn, met plaatnaden en wat aangroei
      float h = plek.y - ${VLAK}.; k = mix(vec3(.40, .07, .05), vec3(.03, .30, .11), smoothstep(.1, .2, h));
      k *= 1. - .2 * smoothstep(.04, .0, abs(fract(plek.z * .42) - .5) * 2.4) ; k = mix(k, vec3(.16, .17, .09), .5 * smoothstep(.45, .8, wolk(plek.xz * .9 + plek.y)));
    }
    k *= .42 + .5 * clamp(n.y, 0., 1.) + .22 * abs(n.x) + .16 * max(0., n.z);
    if (soort >= 10) k *= 1.25 + .4 * vlek(plek.xz * .9); else k *= .85 + .3 * ruis(plek.xz * 5. + plek.y * 7.) + .4 * vlek(plek.xz * .6);
    if (soort == 3 || soort == 11) k += water(reflect(d, n)) * (.3 + .5 * pow(1. - max(dot(n, -d), 0.), 4.));
    kleur = vec4(mist(k, plek), 1);
  }`]

// Punten: 0 opgewerveld zand, 1 zweefdeeltjes, 2 drijvers op de bovenpees, 3 belletjes waar de vislijnen het water in gaan
const STIP = [GEDEELD + `
  uniform int soort; uniform float hoog; uniform vec3 duikt[3]; out float alfa; out vec3 plek; out float n;
  void main() {
    float i = float(gl_VertexID); uvec4 z = uvec4(gl_VertexID, gl_VertexID + 7919, gl_VertexID + 15401, gl_VertexID + 27011) * 2654435761u; z ^= z >> 15; z *= 2246822519u; z ^= z >> 13; vec4 r = vec4(z >> 8) / 16777216.; vec3 p; float m; n = r.w;
    if (soort == 0) { float l = fract(r.x + t * .13); int b = int(i) % 5; vec2 bron = b == 0 ? vec2(-17, -14) : b == 1 ? vec2(17, -14) : b == 2 ? vec2(0, -14) : vec2((float(int(i) / 5 % 4) * 8. - 12.) + (r.y > .5 ? 2.8 : -2.8), -2.);
      p = vec3(bron.x + (r.y - .5) * (1. + l * 4.5), .15 + r.z * 2.6 * pow(l, .55), bron.y + l * 20.); alfa = .2 * smoothstep(0., .08, l) * pow(1. - l, 1.3); m = 1.3 + l * 4.2; }
    else if (soort == 1) { vec3 vak = vec3(34., 13., 34.); p = r.xyz * vak + vec3(sin(t * .3 + i) * .4, -t * .12, t * 1.1); p = mod(p - oog, vak) - vak * .5 + oog; p.y = clamp(p.y, .2, 13.); alfa = .5 * r.w; m = .05 + .05 * r.w; }
    else if (soort == 3) { float l = fract(r.x + t * .5); vec3 bron = duikt[int(i) % 3]; p = bron + vec3((r.y - .5) * (.5 + l * 1.6), -.1 - l * (.3 + r.z * 1.1) * (1. - l), (r.z - .3) * .6 + l * 3.4); alfa = .5 * (1. - l); m = .10 + .22 * l; }
    else { float k = mod(i, 9.), j = floor(i / 9.); p = net(.13 + k / 8. * .24, .004, j * 8. - 12.); p.y += .1; alfa = 1.; m = .24; }
    plek = p; gl_Position = kijk * vec4(p, 1); gl_PointSize = clamp(m * hoog / gl_Position.w, 1., 160.);
    if (soort == 1) alfa *= smoothstep(1., 4., gl_Position.w); if (soort == 0) alfa *= smoothstep(1.5, 6., gl_Position.w);
  }`, GEDEELD + `
  uniform int soort; in float alfa; in vec3 plek; in float n; out vec4 kleur;
  void main() { vec2 c = gl_PointCoord * 2. - 1.; float d = dot(c, c); if (d > 1.) discard; vec3 k; float a = alfa;
    if (soort == 0) { a *= pow(1. - d, 2.2) * (.55 + .9 * ruis(gl_PointCoord * 3.5 + n * 40.)); k = vec3(.56, .58, .40); }
    else if (soort == 1) { a *= 1. - d; k = vec3(.75, .92, .80); }
    else if (soort == 3) { a *= 1. - d * d; k = vec3(.86, .97, .92); }
    else { k = vec3(.95, .42, .10) * (.75 + .5 * (1. - d) - .35 * c.y); }
    kleur = vec4(mist(k, plek), a); }`]

// Waar de camera is en waar die naar kijkt, per stuk van de scroll
const ROUTE = [
  [0, [5, 9.4, -28], [-3.4, 12.3, -44]],
  [0.14, [8, 8.8, -27], [-2, 11.4, -43]],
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
// De lijnen, per stukje: begin, eind, dikte, soort en hoe ver het stukje langs de lijn zit
function kabels() {
  const uit = []
  const langs = (ps, dik, soort) => {
    let l = 0
    ps.slice(1).forEach((p, i) => { uit.push(...ps[i], ...p, dik, soort, l); l += Math.hypot(...p.map((v, j) => v - ps[i][j])) })
  }
  const touw = (a, b, dik, soort, zak = 0, n = zak ? 18 : 1) =>
    langs(Array.from({ length: n + 1 }, (_, i) => { const f = i / n; return a.map((v, j) => v + (b[j] - v) * f - (j === 1 ? zak * 4 * f * (1 - f) : 0)) }), dik, soort)
  // Drie vislijnen over de galg op het achterdek. Het gewicht van de draad trekt er een bocht in.
  const galg = (k) => [2.6 * k, ...GALG]
  for (const k of [-1, 1]) touw(galg(k), [(BORD - 0.75) * k, 1.05, BEUGEL - 0.75], 0.04, 0, 1.1)
  touw(galg(0), [0, 0.75, BEUGEL - 1.5], 0.04, 0, 1.1)
  // Vork naar één kant van een net: de bovenste stropt aan de bovenpees, de onderste aan de onderpees
  const vork = (van, x) => { for (const y of [0.14, 1.18]) touw(van, [x, y, -3.4], 0.035, 0) }
  for (const k of [-1, 1]) {
    // Achter het bord: twee bordenstroppen die bij elkaar komen
    const achter = [(BORD - 1.1) * k, 0.75, BEUGEL + 3.4]
    for (const y of [0.45, 1.5]) touw([(BORD - 0.72) * k, y, BEUGEL + 1.02], achter, 0.04, 2)
    const buiten = [(12 + MOND) * k, 0.62, -5.6]
    touw(achter, buiten, 0.06, 1)
    vork(buiten, (12 + MOND) * k)
    // De knoop tussen de twee netten van een paar: een lijn van het bord en een van de klomp
    const knoop = [8 * k, 0.35, -7.6]
    const ketting = [8 * k, 0.4, -6.2]
    touw(achter, knoop, 0.06, 1)
    touw([0.25 * k, 0.5, BEUGEL + 0.9], knoop, 0.06, 1)
    touw(knoop, ketting, 0.07, 2)
    vork(ketting, (12 - MOND) * k)
    vork(ketting, (4 + MOND) * k)
    const binnen = [(4 - MOND) * k, 0.62, -5.6]
    touw([0.5 * k, 0.5, BEUGEL + 0.9], binnen, 0.06, 1)
    vork(binnen, (4 - MOND) * k)
  }
  // Bovenpees en klossenpees langs de mond van elk net (zelfde vorm als 'net' in de shader)
  for (const x of NETTEN) {
    const mond = (hoog) => Array.from({ length: 25 }, (_, i) => {
      const X = i / 12 - 1
      const v = X ** 4
      return [x + MOND * X, hoog ? 2 - 0.8 * v : 0.14, -3.4 * v - (hoog ? 1 - v : 0)]
    })
    langs(mond(true), 0.045, 4)
    langs(mond(false), 0.12, 3)
  }
  return new Float32Array(uit)
}

// Borden, klomp en de onderkant van het schip
function bouwVast() {
  const { uit, zet, blok, buis, plaat } = bouwer()
  const STAAL = [0.42, 0.42, 0.4]
  const ROEST = [0.36, 0.25, 0.18]
  const VERF = [0.13, 0.22, 0.4]
  const ROOD = [0.46, 0.08, 0.055]
  const BRONS = [0.5, 0.38, 0.2]

  // Scheerbord: schuin op de vaarrichting, voorkant naar buiten. Zo duwt het water hem opzij.
  for (const k of [-1, 1]) {
    const hoek = 0.6
    const L = [-Math.sin(hoek) * k, 0, Math.cos(hoek)] // van voor naar achter
    const N = [Math.cos(hoek) * k, 0, Math.sin(hoek)] // naar buiten
    const P = (l, y, n) => [BORD * k + L[0] * l + N[0] * n, y, BEUGEL + L[2] * l + N[2] * n]
    const maal = (v, m) => v.map((w) => w * m)
    const schuin = (l, n) => [0, 1, 2].map((i) => L[i] * l + N[i] * n)
    // Drie gebogen platen achter elkaar, met spleten ertussen; boven en onder in een flauwe V
    for (const [l, b] of [[-0.95, 0.3], [-0.08, 0.5], [0.85, 0.42]]) {
      for (const [y, kant] of [[0.62, -1], [1.42, 1]]) {
        plaat(P(l, y, -0.07), schuin(b, l < -0.5 ? 0.12 : 0.04), [N[0] * -0.1, 0.39 * kant, N[2] * -0.1], maal(N, 0.035), VERF)
      }
    }
    for (const l of [-1.28, -0.5, 0.42, 1.3]) plaat(P(l, 1.02, -0.02), maal(L, 0.035), [0, 0.82, 0], maal(N, 0.13), STAAL, 3) // schotten
    plaat(P(0, 1.84, -0.06), maal(L, 1.3), [0, 0.04, 0], maal(N, 0.12), VERF)
    plaat(P(0, 1.02, 0.02), maal(L, 1.3), [0, 0.05, 0], maal(N, 0.1), STAAL, 3)
    plaat(P(0, 0.12, -0.04), maal(L, 1.38), [0, 0.12, 0], maal(N, 0.16), ROEST, 3) // zware zool
    // Beugel aan de binnenkant, waar de vislijn aan vastzit
    const oog = [(BORD - 0.75) * k, 1.05, BEUGEL - 0.75]
    for (const [l, y] of [[-1.1, 1.02], [0.3, 1.5], [0.3, 0.55]]) buis(P(l, y, -0.12), oog, 0.045, STAAL, 3, 6)
  }

  // De klomp: een zware rol in een frame
  buis([-0.95, 0.48, BEUGEL], [0.95, 0.48, BEUGEL], 0.46, ROEST, 3, 20)
  for (const x of [-0.95, -0.32, 0.32, 0.95]) buis([x - 0.06, 0.48, BEUGEL], [x + 0.06, 0.48, BEUGEL], 0.52, STAAL, 3, 20)
  for (const k of [-1, 1]) {
    plaat([1.1 * k, 0.6, BEUGEL], [0.05, 0, 0], [0, 0.3, 0], [0, 0, 0.75], VERF)
    plaat([0.95 * k, 0.48, BEUGEL], [0.01, 0, 0], [0, 0.44, 0], [0, 0, 0.18], STAAL, 3)
    buis([1.1 * k, 0.75, BEUGEL - 0.7], [0, 0.75, BEUGEL - 1.5], 0.06, STAAL, 3, 6)
  }
  blok(-1.15, 1.15, 0.5, 0.64, BEUGEL + 0.72, BEUGEL + 0.9, VERF)
  blok(-1.15, 1.15, 1.02, 1.14, BEUGEL - 0.25, BEUGEL + 0.25, VERF)

  // Romp onder water, naar de foto's op de wal: vlak oplopend achterschip met een ronde spiegel
  const glad = (a, b, v) => { const f = Math.min(1, Math.max(0, (v - a) / (b - a))); return f * f * (3 - 2 * f) }
  const huid = (z, u) => { // z meter voor de spiegel, u van -1 (bakboord aan dek) tot 1
    const rond = Math.cbrt(1 - Math.max(0, 1 - z / 1.8) ** 3)
    const b = 3.35 * rond * Math.sqrt(Math.max(0, 1 - Math.max(0, (z - 10) / 13.6) ** 2.6))
    const d = 0.55 * rond + 2.25 * glad(1.5, 10, z) - 1.1 * glad(19, 24, z)
    const m = 5 - 2.2 * glad(2, 10, z) - 1.2 * glad(14, 22, z)
    const a = Math.abs(u)
    if (a > 0.7) return [Math.sign(u) * b, VLAK + ((a - 0.7) / 0.3) * 2.2, HEK - z]
    const h = (a / 0.7) * Math.PI * 0.5
    return [Math.sign(u) * b * Math.sin(h) ** (2 / m), VLAK - d * Math.cos(h) ** (2 / m), HEK - z]
  }
  const zs = Array.from({ length: 41 }, (_, i) => 23.6 * (i / 40) ** 1.5)
  const NU = 40
  const normaal = (z, u) => {
    const [e, f] = [0.06, 0.012]
    const [a, b, c, d] = [huid(Math.min(23.6, z + e), u), huid(Math.max(0, z - e), u), huid(z, Math.min(1, u + f)), huid(z, Math.max(-1, u - f))]
    const [p, q] = [a.map((v, i) => v - b[i]), c.map((v, i) => v - d[i])]
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
    const l = Math.hypot(...n) || 1
    return n.map((v) => v / l)
  }
  for (let i = 0; i < 40; i++) for (let j = 0; j < NU; j++) {
    const r = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([m, n]) => [zs[m], (n / NU) * 2 - 1])
    for (const m of [0, 1, 2, 0, 2, 3]) zet(huid(...r[m]), normaal(...r[m]), ROOD, 12)
  }
  // Kiel, hak onder de schroef, straalbuis, schroef en roer
  const [AS, SZ] = [VLAK - 2.15, HEK - 3]
  blok(-0.2, 0.2, VLAK - 3.65, VLAK - 1.6, HEK - 21, SZ - 2.1, ROOD, 10)
  plaat([0, VLAK - 2.5, SZ - 1.7], [0.16, 0, 0], [0, 1.1, 0.35], [0, 0, 0.5], ROOD, 10)
  blok(-0.13, 0.13, VLAK - 3.65, VLAK - 3.45, SZ - 2.2, HEK - 0.9, ROOD, 10)
  const R = 1.2
  for (let i = 0; i < 32; i++) {
    const [a, b] = [i, i + 1].map((v) => (v / 32) * Math.PI * 2)
    const Q = (h, r, z) => [Math.cos(h) * r, AS + Math.sin(h) * r, SZ + z]
    const n = (h, k) => [Math.cos(h) * k, Math.sin(h) * k, 0]
    const wand = (r1, z1, r2, z2, k) => { for (const [h, r, z] of [[a, r1, z1], [b, r1, z1], [b, r2, z2], [a, r1, z1], [b, r2, z2], [a, r2, z2]]) zet(Q(h, r, z), n(h, k), ROOD, 10) }
    wand(R + 0.2, -0.65, R + 0.08, 0.65, 1)
    wand(R + 0.06, -0.65, R, 0, -1)
    wand(R, 0, R + 0.02, 0.65, -1)
    wand(R + 0.06, -0.65, R + 0.2, -0.65, 1)
    wand(R + 0.02, 0.65, R + 0.08, 0.65, 1)
  }
  plaat([0, VLAK - 0.75, SZ], [0.22, 0, 0], [0, 0.35, 0], [0, 0, 0.5], ROOD, 10) // de straalbuis hangt aan de romp
  buis([0, AS, SZ - 1.6], [0, AS, SZ + 0.35], 0.17, BRONS, 11, 12)
  for (let i = 0; i < 4; i++) { // vier bladen, schuin op de as
    const h = (i / 4) * Math.PI * 2
    const [c, s] = [Math.cos(h), Math.sin(h)]
    for (const [r, l, b, d] of [[0.24, 0.1, 0.17, 0.95], [0.4, 0.08, 0.24, 0.8], [0.55, 0.08, 0.31, 0.68], [0.7, 0.08, 0.36, 0.58], [0.84, 0.07, 0.37, 0.5], [0.96, 0.06, 0.33, 0.44], [1.06, 0.05, 0.24, 0.4]]) {
      plaat([c * r, AS + s * r, SZ], [c * l, s * l, 0], [-s * b * Math.cos(d), c * b * Math.cos(d), b * Math.sin(d)], [s * 0.025 * Math.sin(d), -c * 0.025 * Math.sin(d), 0.025 * Math.cos(d)], BRONS, 11)
    }
  }
  blok(-0.11, 0.11, VLAK - 3.35, VLAK - 0.85, HEK - 1.95, HEK - 0.65, ROOD, 10)
  buis([0, VLAK - 0.95, HEK - 1.6], [0, VLAK - 0.2, HEK - 1.6], 0.14, ROOD, 10, 10)
  return new Float32Array(uit)
}

export async function duik(vak, doek) {
  const gl = doek.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const [achter, vorm, lijn, stip, vast] = await programmas(gl, [ACHTER, VORM, LIJN, STIP, VAST])

  const grof = rooster(gl, 90, 90)
  const buis = rooster(gl, 40, 56)
  const plat = rooster(gl, 1, 1)
  const leeg = gl.createVertexArray()

  const draad = kabels()
  const touw = gl.createVertexArray()
  gl.bindVertexArray(touw)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, draad, gl.STATIC_DRAW)
  for (const i of [0, 1, 2]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12)
    gl.vertexAttribDivisor(i, 1)
  }
  // Waar de drie vislijnen door het wateroppervlak gaan: daar bruist het
  const duikt = [0, 18, 36].flatMap((begin) => {
    let j = begin
    while (draad[j * 9 + 4] > VLAK) j++
    const [a, b] = [draad.subarray(j * 9, j * 9 + 3), draad.subarray(j * 9 + 3, j * 9 + 6)]
    const f = (a[1] - VLAK) / (a[1] - b[1])
    return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * f)
  })
  const blokken = bouwVast()
  const staal = gl.createVertexArray()
  gl.bindVertexArray(staal)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, blokken, gl.STATIC_DRAW)
  ;[3, 3, 3, 1].reduce((begin, n, i) => {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, begin)
    return begin + n * 4
  }, 0)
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
    const vlak = (soort, [vao, aantal], waar = 0) => {
      gl.uniform1i(u.soort, soort)
      gl.uniform1f(u.x, waar)
      gl.bindVertexArray(vao)
      gl.drawElements(gl.TRIANGLES, aantal, gl.UNSIGNED_SHORT, 0)
    }
    vlak(0, grof)
    vlak(4, grof)
    for (const k of NETTEN) vlak(2, buis, k)

    zet(vast)
    gl.bindVertexArray(staal)
    gl.drawArrays(gl.TRIANGLES, 0, blokken.length / 10)

    u = zet(lijn)
    gl.uniform2f(u.scherm, doek.width / 2, doek.height / 2)
    gl.uniform1f(u.kijk_y, 1 / ty)
    gl.bindVertexArray(touw)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, draad.length / 9)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    u = zet(vorm)
    vlak(6, plat)
    for (const k of [...NETTEN].sort((p, q) => Math.abs(q - oog[0]) - Math.abs(p - oog[0]))) vlak(1, buis, k)
    u = zet(stip)
    gl.uniform1f(u.hoog, doek.height / ty / 2)
    gl.uniform3fv(u['duikt[0]'], duikt)
    gl.bindVertexArray(leeg)
    for (const [soort, aantal] of [[2, 36], [0, 600], [1, 420], [3, 240]]) {
      gl.uniform1i(u.soort, soort)
      gl.drawArrays(gl.POINTS, 0, aantal)
    }
  }
  const loop = lus(doek, teken, maat)
  return { beweeg: loop.beweeg, stop() { loop.stop(); gl.getExtension('WEBGL_lose_context')?.loseContext() } }
}
