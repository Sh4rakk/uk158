// De pulswing en de boomkor in 3D, vereenvoudigd. Het tuig schuift over de bodem. Bij de
// pulswing geven elektroden korte stroompulsen; bij de boomkor slepen er wekkerkettingen.
// De platvis schrikt op en komt in het net. Beide delen alles behalve het tuig zelf:
// in de shaders is KOR 1 bij de boomkor en 0 bij de pulswing.
// Eén eenheid is ongeveer een meter. Het tuig staat stil, de bodem schuift eronderdoor.
import { programmas, adem, lus, camera, rooster, scherpte } from './gl.js'
import { bouwer } from './tuig.js'

const VAART = 1.4 // meter per seconde over de bodem
const BREED = 6.1 // halve breedte van de wing
const LIJNEN = 12 // elektroden naast elkaar
const VAN = -1.0 // begin van de elektroden op de bodem
const TOT = -7.6 // einde
const TEL = 1.4 // seconden tussen twee pulsen: ruim onder drie flitsen per seconde
const VISSEN = 90
const KETTINGEN = [1.3, 2.5, 3.7, 4.9] // hoe ver elke wekkerketting naar achteren hangt
const PEES = 6 // en de onderkant van het net

const GEDEELD = `
  uniform mat4 kijk; uniform vec3 oog; uniform float t;
  const float VAART = ${VAART.toFixed(2)}, BREED = ${BREED.toFixed(2)}, VAN = ${VAN.toFixed(2)}, TOT = ${TOT.toFixed(2)};
  // Waar een ketting of de onderpees ligt: een boog tussen de twee sloffen, 'diep' meter naar achteren
  float boog(float x, float diep) { float a = clamp(x / BREED, -1., 1.); return -.35 - diep * (1. - a * a); }
  // Hier schrikt de vis op
  float schrik(float x) { return KOR == 1 ? boog(x, ${KETTINGEN[0].toFixed(2)}) : VAN; }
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
  float puls() { if (KOR == 1) return 0.; float f = fract(t / ${TEL.toFixed(2)}); return smoothstep(0., .05, f) * exp(-f * 6.5); }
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
    float spoor = 0.; for (int i = -1; i < 2; i++) if (KOR == 1 ? i != 0 : i == 0) spoor = max(spoor, smoothstep(.45, .1, abs(plek.x - float(i) * BREED)) * step(plek.z, KOR == 1 ? -.6 : 2.2));
    k *= 1. - .22 * spoor;
    // De kettingen woelen de bodem over de hele breedte los
    if (KOR == 1) {
      float los = smoothstep(BREED, BREED - .3, abs(plek.x)) * smoothstep(.1, -.4, plek.z - boog(plek.x, ${KETTINGEN[0].toFixed(2)}));
      k = mix(k, vec3(.36, .37, .26) * (.6 + .7 * ruis(vec2(b.x * 5., b.y * .7))), los * .6);
    }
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
    float van = schrik(x0);
    float op = binnen * smoothstep(van + .2, van - 1.6, z);
    float net = binnen * smoothstep(van, -15., z);
    float hw = wijd(clamp((-.45 - z) / 15.5, 0., 1.));
    float x = mix(x0, x0 / BREED * hw * .8, smoothstep(van, van - 4., z) * binnen);
    float y = .05 + op * (.18 + .45 * r.w + .12 * sin(t * 3. + i)) * (1. - .55 * net);
    float draai = mix(r2.x * 6.283, 3.1416 + (r2.y - .5) * .6, smoothstep(0., .5, op));
    float rol = op * sin(t * 13. + i * 2.) * .5 * exp(-max(0., van - .8 - z) * .45);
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
    // Bij de boomkor begint de onderkant van het net pas bij de pees
    if (KOR == 1 && plek.z > boog(plek.x, ${PEES.toFixed(2)}) && plek.y < .5) discard;
    float a = maas(vec2(w.x * 44., w.y * 30.));
    vec3 k = mix(vec3(.45, .74, .55), vec3(.80, .94, .80), vlek(plek.xz * .5) * .8) * .95;
    // De kuil achteraan zit vol
    float vol = smoothstep(.86, .93, w.y);
    k = mix(k, vec3(.40, .33, .22) * (.7 + .5 * ruis(w * vec2(30., 60.))), vol);
    kleur = vec4(mist(k, plek), max(a * (KOR == 1 ? mix(.32, .55, smoothstep(.3, .5, w.y)) : .55), .03 + vol * .9));
  }`]

// Gloed op de geleiders en zwevende deeltjes
const STIP = [GEDEELD + `
  uniform int soort; uniform float hoog; out float alfa; out vec3 plek;
  void main() {
    float i = float(gl_VertexID); float m;
    if (soort == 2) {
      // Opgewerveld zand achter de kettingen: kort, laag en steeds op een andere plek
      uvec4 z = uvec4(gl_VertexID, gl_VertexID + 7919, gl_VertexID + 15401, gl_VertexID + 27011) * 2654435761u; z ^= z >> 15; z *= 2246822519u; z ^= z >> 13; vec4 r = vec4(z >> 8) / 16777216.;
      float f = fract(t * .28 + r.w), x = (r.x * 2. - 1.) * BREED;
      float rand = step(.72, r.y); // een deel komt van de sloffen
      x = mix(x, sign(x) * BREED, rand);
      plek = vec3(x + (r.z - .5) * f, .12 + f * (.35 + .5 * r.z), mix(boog(x, 1.3 + 3.6 * fract(r.z * 7.)), -.5, rand) - f * 3.6);
      alfa = smoothstep(0., .15, f) * (1. - f) * .5; m = .7 + 1.5 * f;
    } else if (soort == 0) {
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
    else if (soort == 2) { float a = alfa * pow(1. - d, 1.5); kleur = vec4(mist(vec3(.42, .44, .31), plek) * a, a); }
    else kleur = vec4(mist(vec3(.75, .92, .80), plek) * alfa * (1. - d), 0.); }`]

// ---- Het tuig als driehoeken: p, n, kleur, soort --------------------------------
function bouwTuig(kor) {
  const { uit, blok, buis, plaat } = bouwer()
  const GEEL = [0.86, 0.5, 0.12]
  const STAAL = [0.42, 0.45, 0.45]
  const KOPER = [0.78, 0.5, 0.28]
  const ZWART = [0.06, 0.07, 0.07]

  if (kor) {
    const ROEST = [0.74, 0.62, 0.5]
    const ORANJE = [0.85, 0.3, 0.1]
    // De boom: een zware stalen buis, aan elk eind op een slof
    buis([-BREED, 0.95, 0.1], [BREED, 0.95, 0.1], 0.17, GEEL, 0, 14)
    for (const x of [-4, -2, 0, 2, 4]) buis([x - 0.12, 0.95, 0.1], [x + 0.12, 0.95, 0.1], 0.21, STAAL, 3, 14)
    for (const k of [-1, 1]) {
      const x = k * BREED
      blok(x - 0.3, x + 0.3, 0.02, 0.12, -0.85, 0.75, STAAL, 3)
      blok(x - 0.06, x + 0.06, 0.1, 1.1, -0.7, 0.45, GEEL)
      buis([x - 0.3, 0.1, 0.75], [x + 0.3, 0.1, 0.75], 0.09, STAAL)
      buis([x, 0.95, 0.3], [0, 2.9, 6.6], 0.04, STAAL, 3, 6)
    }
    buis([0, 0.95, 0.3], [0, 2.9, 6.6], 0.04, STAAL, 3, 6)
    buis([0, 2.9, 6.6], [0, 8, 18], 0.045, STAAL)
    // Wekkerkettingen: schakels om en om plat en rechtop, in een boog over de bodem
    const boog = (x, diep) => -0.35 - diep * (1 - (x / BREED) ** 2)
    const langs = (diep, stap, doe) => {
      let x = -BREED
      let i = 0
      while (x < BREED) {
        const helling = (2 * diep * x) / BREED ** 2
        const x2 = Math.min(BREED, x + stap / Math.hypot(1, helling))
        doe([x, boog(x, diep)], [x2, boog(x2, diep)], i++)
        x = x2
      }
    }
    for (const diep of KETTINGEN) {
      langs(diep, 0.36, ([x, z], [x2, z2], i) => {
        const l = Math.hypot(x2 - x, z2 - z) || 1
        const dik = 0.085
        const [nx, nz] = [(-(z2 - z) / l) * dik, ((x2 - x) / l) * dik]
        for (const k of [-1, 1]) {
          if (i % 2) buis([x + nx * k, 0.12, z + nz * k], [x2 + nx * k, 0.12, z2 + nz * k], 0.045, ROEST, 3, 6)
          else buis([x, 0.12 + dik * k, z], [x2, 0.12 + dik * k, z2], 0.045, ROEST, 3, 6)
        }
      })
    }
    // De onderpees met klossen, waar het net aan vastzit
    langs(PEES, 0.34, ([x, z], [x2, z2], i) => buis([x, 0.12, z], [x2, 0.12, z2], i % 2 ? 0.06 : 0.12, i % 2 ? ZWART : ORANJE, 0, 8))
    return new Float32Array(uit)
  }

  // De wing, naar de foto van de UK158: een blauwe vleugel die vlak boven de bodem zweeft.
  // Er zitten geen sloffen onder; alleen de neus in het midden voelt de bodem.
  const BLAUW = [0.1, 0.17, 0.42]
  blok(-BREED, BREED, 0.5, 0.66, -0.45, 0.3, BLAUW)
  buis([-BREED, 0.58, 0.3], [BREED, 0.58, 0.3], 0.09, BLAUW, 0, 10)
  blok(-BREED, BREED, 0.54, 0.62, -0.7, -0.45, BLAUW)
  for (const k of [-1, 1]) plaat([k * BREED, 0.6, -0.1], [0.03, 0, 0], [0, 0.16, 0], [0, 0, 0.6], BLAUW)
  plaat([0, 0.46, 1.35], [0.2, 0, 0], [0, 0.11, 0.03], [0, -0.23, 1.15], BLAUW)
  plaat([0, 0.16, 2.45], [0.16, 0, 0], [0, 0.1, 0.02], [0, -0.04, 0.28], STAAL, 3)
  // Kettingen naar de vislijn, en de vislijn naar de boom van het schip
  for (const x of [-BREED * 0.8, BREED * 0.8]) buis([x, 0.66, 0.1], [0, 3, 7], 0.045, ZWART, 3, 6)
  buis([0, 0.6, 1.6], [0, 3, 7], 0.035, ZWART, 3, 6)
  buis([0, 3, 7], [0, 8, 18], 0.05, STAAL)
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

export const puls = (vak, doek) => tuigbeeld(vak, doek, false)
export const boomkor = (vak, doek) => tuigbeeld(vak, doek, true)

async function tuigbeeld(vak, doek, kor) {
  const gl = doek.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const shaders = programmas(gl, [ACHTER, BODEM, TUIG, VIS, NET, STIP].map((p) => p.map((bron) => `#define KOR ${kor ? 1 : 0}\n${bron}`)))
  shaders.catch(() => {}) // de fout komt hieronder bij 'await shaders'
  const tuig = bouwTuig(kor)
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
    // Gloed en deeltjes (alfa 0) tellen op bij wat er al staat; het zand dekt ook af
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    u = zet(pStip)
    gl.uniform1f(u.hoog, doek.height / ty / 2)
    gl.bindVertexArray(leeg)
    for (const [soort, aantal] of [kor ? [2, 420] : [0, geleiders], [1, 260]]) {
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
