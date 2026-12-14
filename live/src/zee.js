// De UK158 op zee. Golfhoogte, golfperiode en wind komen van het weermodel (zie main.js).
// De golven staan op ware hoogte naast een schip van 24 meter.
import { programmas, adem, lus, camera, rooster, scherpte, kruis, norm, dot } from './gl.js'
import { bouwSchip, schildering } from './schip.js'

// Zon en vijf stukken hemel, als richtingen
const LICHTEN = [[-0.55, 0.5, 0.62], [0.05, 1, 0.1], [0.85, 0.5, 0.25], [-0.85, 0.5, -0.25], [0.15, 0.5, 0.9], [-0.15, 0.5, -0.9]].map(norm)

const VAART = 4.2 // meter per seconde
const DEEL = [[1, 1, 0.35], [0.66, 0.62, -0.25], [0.41, 0.42, 0.95], [0.25, 0.22, -0.8], [0.15, 0.12, 0.1]] // lengte, hoogte, richting

const GEDEELD = `
  uniform mat4 kijk; uniform vec3 oog; uniform float t, wit; uniform sampler2D korrels; uniform vec4 golf[5]; // k*x, k*z, omega, hoogte
  const vec3 ZON = normalize(vec3(-.55, .50, .62));
  float ruis(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(korrels, (i + f + .5) / 256., 0.).r; }
  float wolk(vec2 p) { return ruis(p) * .5 + ruis(p * 2.03 + 7.) * .28 + ruis(p * 4.1 + 3.) * .15 + ruis(p * 8.3) * .07; }
  vec3 lucht(vec3 d) {
    float h = max(d.y, 0.);
    vec3 k = mix(vec3(.86, .91, .89), vec3(.40, .60, .68), pow(h, .55));
    vec2 w = d.xz / (h + .16); float c = smoothstep(.46, .78, wolk(w * .75 + t * .008));
    k = mix(k, vec3(.97, .98, .97), c * .75 * smoothstep(.0, .25, h));
    return k + vec3(1., .85, .6) * pow(max(dot(d, ZON), 0.), 24.) * .22;
  }
  vec3 nevel(vec3 k, vec3 p) { vec3 d = p - oog; float l = length(d); return mix(k, lucht(vec3(d.x, abs(d.y) * .1, d.z) / l), 1. - exp(-pow(l * .0058, 1.6))); }`

const LUCHT = [`out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(v, .99999, 1); }`,
  GEDEELD + `uniform mat3 stand; uniform vec2 lens, schuif; in vec2 v; out vec4 kleur; void main() { kleur = vec4(lucht(normalize(stand * vec3((v - schuif) * lens, -1.))), 1); }`]

const WATER = [GEDEELD + `
  uniform float schokgolf; layout(location = 0) in vec2 q; out vec3 plek; out vec2 w;
  void main() {
    vec2 r = q * 2. - 1.; w = sign(r) * (abs(r) * 34. + pow(abs(r), vec2(4.)) * 330.); vec3 p = vec3(w.x, 0, w.y);
    for (int i = 0; i < 5; i++) { vec4 g = golf[i]; float f = dot(g.xy, w) - g.z * t; vec2 ri = g.xy / length(g.xy); p.y += g.w * sin(f); p.xz += ri * g.w * .55 * cos(f); }
    // Boeggolf: loopt schuin van de boeg weg
    float a = 10.2 - w.y, b = abs(w.x) - .7 - a * .34; if (a > -1.) p.y += .55 * schokgolf * exp(-b * b * .55) * exp(-max(a, 0.) * .085) * smoothstep(-1., 1.2, a);
    plek = p; gl_Position = kijk * vec4(p, 1);
  }`, GEDEELD + `
  uniform sampler2D beeld; uniform vec2 scherm; in vec3 plek; in vec2 w; out vec4 kleur;
  float lijn(float z) { float s = clamp((z + 11.6) / 21.8, 0., 1.); float u = max(0., 1. - s / .1);
    return 3.1 * (1. - pow(max(0., (s - .38) / .62), 2.9)) * (.87 + .13 * smoothstep(0., .3, s)) * pow(max(0., 1. - u * u * u), 1. / 3.); }
  void main() {
    float ver = length(plek - oog), breed = lijn(plek.z), langs = step(-11.5, plek.z) * step(plek.z, 10.);
    if (langs > .5 && plek.z < 8. && abs(plek.x) < breed - .55) discard;
    vec2 h = vec2(0); float top = 0.;
    for (int i = 0; i < 5; i++) { vec4 g = golf[i]; float f = dot(g.xy, w) - g.z * t; h += g.xy * g.w * cos(f); top += g.w * sin(f); }
    vec2 groot = h; vec2 b = w + vec2(0, t * ${VAART.toFixed(1)}); float fijn = exp(-ver * .018);
    // Rimpels: helling van ruis op twee schalen
    const float e = .12; float r0 = wolk(b * .9 + t * .35), r1 = wolk(b * .9 + vec2(e, 0) + t * .35), r2 = wolk(b * .9 + vec2(0, e) + t * .35);
    h += vec2(r1 - r0, r2 - r0) / e * .52 * (.35 + wit * .65) * mix(.25, 1., fijn);
    float s0 = ruis(b * 3.6 - t * .9), s1 = ruis(b * 3.6 + vec2(.3, 0) - t * .9), s2 = ruis(b * 3.6 + vec2(0, .3) - t * .9);
    groot += (h - groot) * .35; h += vec2(s1 - s0, s2 - s0) * .34 * exp(-ver * .05);
    vec3 n = normalize(vec3(-h.x, 1, -h.y)), d = normalize(plek - oog);
    float f = .02 + .98 * pow(1. - max(dot(n, -d), 0.), 5.); f *= mix(.62, 1., fijn);
    vec3 r = reflect(d, n); r.y = abs(r.y);
    vec3 diep = mix(vec3(.018, .115, .095), vec3(.075, .29, .225), clamp(.45 + top * .28 + h.y * .35, 0., 1.));
    // Het schip weerspiegelt in het water, gebroken door de rimpels
    vec4 sp = textureLod(beeld, gl_FragCoord.xy / (scherm * 2.) + vec2(-groot.x, -abs(groot.y) * .6 - groot.y * .5) * vec2(.10, .16) * min(1., 26. / ver), 1.6);
    vec3 k = mix(diep, lucht(r) * .86 * (1. - sp.a) + sp.rgb * .9, max(f, sp.a * .20));
    k += vec3(1., .92, .75) * pow(max(dot(r, ZON), 0.), 180.) * 1.1;
    // Donkere weerspiegeling en schaduw naast het schip
    float naast = max(abs(plek.x) - breed, 0.); k *= 1. - .45 * smoothstep(-13., -10.5, plek.z) * smoothstep(11., 8.5, plek.z) * exp(-naast * .9);
    // Schuim: koppen bij wind, langs de romp, de boeggolf en het kielzog
    float korrel = wolk(b * 1.2 + wolk(b * .5) * 1.5) * .8 + (1. - abs(wolk(b * 2.6 - t * .12) - .5) * 4.) * .2;
    float schuim = smoothstep(.70 - wit * .16, .94 - wit * .14, wolk(b * vec2(.22, .5) + 5.) * .78 + top * .15 / max(golf[0].w, .2) + .1) * smoothstep(.1, .5, wit) * .8;
    float a = 10.3 - plek.z, boeg = abs(abs(plek.x) - .75 * smoothstep(-.5, 2., a) - max(a, 0.) * .34) + max(-a, 0.) * 1.3;
    schuim += exp(-boeg * 1.15) * exp(-max(a, 0.) * .05) * 1.25;
    schuim += smoothstep(-12.8, -11., plek.z) * smoothstep(11.4, 9., plek.z) * exp(-naast * 1.5) * (.75 + .5 * smoothstep(0., 10., plek.z));
    schuim += smoothstep(0., 2.5, a) * smoothstep(.6, -.6, abs(plek.x) - .75 - a * .34) * smoothstep(.45, .7, korrel) * exp(-a * .06) * .5;
    float na = -11.2 - plek.z; schuim += smoothstep(-.4, .9, na) * smoothstep(3. + na * .05, 1.4, abs(plek.x)) * exp(-na * .022) * 1.05;
    float wolkje = smoothstep(.95 - schuim * .75, 1.12 - schuim * .55, korrel + .32);
    k = mix(k, vec3(.93, .97, .95) * (.70 + .42 * wolk(b * 5.)), clamp(wolkje, 0., 1.) * min(schuim * 1.4, 1.));
    kleur = vec4(pow(nevel(k, plek), vec3(.94)), 1);
  }`]

const SCHIP = [GEDEELD + `
  uniform mat4 schip; layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; layout(location = 2) in vec3 k; layout(location = 3) in vec2 uv;
  out vec3 plek, norm, verf, eigen, recht; out vec2 w;
  void main() { vec4 q = schip * vec4(p, 1); plek = q.xyz; norm = mat3(schip) * n; recht = n; verf = k; eigen = p; w = uv; gl_Position = kijk * q; }`, GEDEELD + `
  precision highp sampler2DArrayShadow;
  uniform sampler2D schildering; uniform sampler2DArrayShadow schaduw; uniform mat4 zicht[${LICHTEN.length}]; uniform vec3 licht[${LICHTEN.length}]; uniform float spiegel;
  in vec3 plek, norm, verf, eigen, recht; in vec2 w; out vec4 kleur;
  float vrij(int i, vec3 p, vec2 o) { vec3 q = (zicht[i] * vec4(p, 1)).xyz * .5 + .5; return texture(schaduw, vec4(q.xy + o, float(i), q.z - .0012)); }
  void main() {
    if (spiegel > .5 && plek.y < -.25) discard;
    vec3 n = normalize(norm), e = normalize(recht), d = normalize(plek - oog); if (dot(n, d) > 0.) { n = -n; e = -e; }
    float soort = w.x < -.5 ? floor(w.y + .5) : 1.; vec3 k = verf; float glans = .25, ruw = 28.;
    if (soort == 1.) {
      // Romp: groen boven de waterlijn, roestrood eronder, turquoise vlak achterop
      float y = eigen.y, z = eigen.z; k = vec3(.022, .33, .105);
      if (z < -8.3 && y > .72 && y < 1.95 && abs(e.x) > .6) k = vec3(.05, .48, .43) * (.86 + .14 * step(.08, abs(fract(z * 1.55) - .5)));
      k = mix(vec3(.34, .075, .055), k, smoothstep(.16, .19, y));
      if (w.x > -.5) { vec4 s = texture(schildering, vec2(eigen.x < 0. ? w.x * .5 + .5 : w.x * .5, w.y)); if (s.a < .35) discard; k = s.rgb; }
      // Spanten die door de platen schijnen, roestlopers, vuil en een natte onderkant
      float spant = sin(z * 5.2), vlekken = wolk(vec2(z * .7, y * .6) + 3.);
      e = normalize(e + vec3(0, 0, spant * .035 + (vlekken - .5) * .10)); n = normalize(n + vec3(0, 0, spant * .035 + (vlekken - .5) * .10));
      float loper = smoothstep(.62, .86, ruis(vec2(z * 5.5, y * .42))) * smoothstep(2.6, .2, y) * smoothstep(-.3, .5, y);
      k = mix(k, vec3(.30, .13, .05), loper * .55); k *= .84 + .30 * vlekken;
      k *= 1. - .10 * smoothstep(.03, .0, abs(fract(z * .41) - .5)) - .08 * smoothstep(.05, .0, abs(y - 1.0));
      float nat = smoothstep(.95, .25, y + .25 * ruis(vec2(z * 1.8, t * .5))); k *= 1. - .34 * nat; glans = mix(.34, .9, nat); ruw = mix(34., 90., nat);
    } else if (soort == 2.) { glans = 1.; ruw = 220.; }
    else if (soort == 3.) { k *= .78 + .34 * wolk(eigen.xz * 1.7); k = mix(k, vec3(.30, .20, .13), smoothstep(.62, .85, wolk(eigen.xz * .9 + 4.)) * .5); glans = .5; ruw = 60.; }
    else if (soort == 4.) { k *= .55 + .9 * ruis(vec2(eigen.x * 26., atan(eigen.y - 3.6, eigen.z + 9.9) * 34.)); glans = .05; }
    else { k *= .90 + .16 * wolk(vec2(eigen.z + eigen.x, eigen.y) * 1.5); float vuil = smoothstep(.66, .9, ruis(vec2((eigen.x + eigen.z) * 6., eigen.y * .7))); k = mix(k, k * vec3(.72, .56, .42), vuil * .5 * smoothstep(.7, .2, abs(e.y))); }

    k = mix(vec3(dot(k, vec3(.3, .59, .11))), k, .84) * vec3(.93, .94, .95);

    // Zon met zachte schaduw; de hemel wordt uit vijf richtingen bekeken, zo worden hoeken en holtes donker
    vec3 p = eigen + e * .10; float zon = 0., schuin = dot(n, ZON);
    if (spiegel > .5) zon = .7; else for (int i = 0; i < 4; i++) zon += vrij(0, p, (vec2(i & 1, i >> 1) - .5) * .0026) * .25;
    zon *= smoothstep(.02, .3, schuin) * max(schuin, 0.);
    vec3 hemel = vec3(0); float som = 0.;
    for (int i = 1; i < ${LICHTEN.length}; i++) { float g = max(dot(e, licht[i]), 0.) + .12; hemel += g * (spiegel > .5 ? .6 : vrij(i, p, vec2(0))) * mix(vec3(.60, .70, .73), vec3(.80, .86, .86), licht[i].y); som += g; }
    hemel *= (.42 + .34 * n.y + .1) / som * 1.45;
    vec3 water = vec3(.10, .19, .165) * (.75 - .55 * n.y);
    vec3 c = k * (hemel + water + vec3(1.16, 1.06, .90) * zon);
    vec3 r = reflect(d, n); float f = .04 + .96 * pow(1. - max(dot(n, -d), 0.), 5.);
    vec3 rond = r.y > 0. ? lucht(r) : vec3(.07, .17, .14);
    if (soort == 2.) c = k * .6 + rond * mix(.42, 1., f) * (.55 + .45 * smoothstep(-.1, .25, r.y)); else c += rond * f * glans * .55;
    c += vec3(1., .93, .8) * pow(max(dot(r, ZON), 0.), ruw) * glans * (zon > 0. ? 1. : 0.) * .75;
    c = mix(c, 1. - exp((.55 - c) / .45) * .45, step(.55, c));
    kleur = vec4(nevel(c, plek), 1);
  }`]

const TOUW = [GEDEELD + `
  uniform mat4 schip; uniform vec2 scherm; layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in vec3 k; layout(location = 3) in float dik; out vec3 plek, verf; out float dun;
  void main() {
    float e = float(gl_VertexID & 1), z = float(gl_VertexID >> 1) * 2. - 1.; vec4 A = schip * vec4(a, 1), B = schip * vec4(b, 1), p = kijk * A, q = kijk * B; plek = mix(A, B, e).xyz; verf = k;
    vec2 r = normalize((q.xy / q.w - p.xy / p.w) * scherm + 1e-5); vec4 o = mix(p, q, e); float px = dik * scherm.y * 1.4 / o.w; dun = clamp(px / .75, .35, 1.);
    o.xy += vec2(-r.y, r.x) * z * max(px, .75) / scherm * o.w; gl_Position = o;
  }`, GEDEELD + `uniform float spiegel; in vec3 plek, verf; in float dun; out vec4 kleur; void main() { if (spiegel > .5 && plek.y < 0.) discard; kleur = vec4(nevel(verf * .86, plek), dun); }`]

// Eén keer vanuit elke lichtrichting kijken hoe diep het schip is
const DIEPTE = [`uniform mat4 zicht; layout(location = 0) in vec3 p; void main() { gl_Position = zicht * vec4(p, 1); }`, `void main() {}`]

// Meeuwen achter het schip
const MEEUW = [GEDEELD + `
  out vec3 plek; out float tip;
  void main() {
    float i = float(gl_InstanceID), z = float(gl_VertexID / 6) * 2. - 1.; int v = gl_VertexID % 6; float ti = t * (.22 + .05 * sin(i * 3.)) + i * 2.4;
    vec3 m = vec3(sin(ti) * (5. + mod(i, 4.) * 1.6), 6.5 + mod(i * 1.7, 5.) + sin(ti * 1.7) * 1.1, -14. - mod(i * 2.3, 11.) + cos(ti * .8) * 3.5);
    float slag = sin(t * (6.5 + mod(i, 3.)) + i * 1.9) * (.35 + .65 * smoothstep(-.2, .6, sin(t * .4 + i * 2.))), hel = cos(ti) * .45;
    // binnenvleugel, dan de punt
    vec3 A = vec3(0, 0, .30), C = vec3(.52, .10 + slag * .26, .16), D = vec3(.50, .08 + slag * .24, -.14), E = vec3(1.02, slag * .52, -.16);
    vec3 p = v == 0 ? A : v == 1 ? C : v == 2 ? D : v == 3 ? C : v == 4 ? E : D;
    tip = v == 4 ? 1. : 0.; p.x *= z; p = vec3(p.x * cos(hel) - p.y * sin(hel), p.x * sin(hel) + p.y * cos(hel), p.z);
    plek = m + p; gl_Position = kijk * vec4(plek, 1);
  }`, GEDEELD + `in vec3 plek; in float tip; out vec4 kleur; void main() { vec3 n = normalize(cross(dFdx(plek), dFdy(plek))); kleur = vec4(nevel(mix(vec3(.96, .97, .96), vec3(.25, .28, .29), smoothstep(.55, .8, tip)) * (.74 + .26 * abs(n.y)), plek), 1); }`]

// Het model rekenen we in een eigen werker uit; lukt dat niet, dan hier.
function bouw() {
  return new Promise((ok, mis) => {
    const hier = () => { try { ok(bouwSchip()) } catch (fout) { mis(fout) } }
    let werker
    try {
      werker = new Worker(new URL('./schip-werker.js', import.meta.url), { type: 'module' })
    } catch {
      return adem().then(hier)
    }
    werker.onmessage = (e) => { werker.terminate(); ok(e.data) }
    werker.onerror = (e) => { e.preventDefault(); werker.terminate(); hier() }
  })
}

export async function zee(vak, doek, gegevens) {
  const gl = doek.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  // In stukjes opbouwen, met een beeldje ertussen, zodat scrollen niet hapert.
  const shaders = programmas(gl, [LUCHT, WATER, SCHIP, TOUW, MEEUW, DIEPTE])
  shaders.catch(() => {}) // de fout komt hieronder bij 'await shaders'
  const model = await bouw()
  const vlakte = rooster(gl, 160, 160)
  const leeg = gl.createVertexArray()
  const buffer = (data, vormen, deler = 0) => {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    const stap = vormen.reduce((a, b) => a + b) * 4
    vormen.reduce((begin, n, i) => {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stap, begin)
      gl.vertexAttribDivisor(i, deler)
      return begin + n * 4
    }, 0)
    gl.bindVertexArray(null)
    return [vao, (data.length * 4) / stap]
  }
  const vlakken = buffer(model.vlakken, [3, 3, 3, 2])
  const lijnen = buffer(model.lijnen, [3, 3, 3, 1], 1)

  // Links in het plaatje bakboord, rechts stuurboord (tekst leesbaar aan beide kanten)
  const blad = document.createElement('canvas')
  blad.width = 4096
  blad.height = 512
  const c = blad.getContext('2d')
  c.drawImage(schildering(false), 0, 0)
  await adem()
  c.drawImage(schildering(true), 2048, 0)
  await adem()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blad)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)

  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  let zaad = 158
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 65536 }, () => (zaad = (zaad * 16807) % 2147483647) >> 11))
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)

  const [pLucht, pWater, pSchip, pTouw, pMeeuw, pDiepte] = await shaders

  // Schaduwkaarten: het schip verandert niet, dus één keer tekenen is genoeg.
  const KAART = 1024
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
  const kaart = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, KAART, KAART, LICHTEN.length)
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v)
  const zichten = LICHTEN.map((d) => {
    const x = norm(kruis(Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d))
    const y = kruis(d, x)
    const [R, m] = [15.5, [0, 6.6, 0.3]]
    return [0, 1, 2].flatMap((i) => [x[i] / R, y[i] / R, -d[i] / 22, 0]).concat([-dot(x, m) / R, -dot(y, m) / R, dot(d, m) / 22, 1])
  })
  const lijst = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, lijst)
  gl.useProgram(pDiepte.p)
  gl.viewport(0, 0, KAART, KAART)
  gl.enable(gl.DEPTH_TEST)
  gl.bindVertexArray(vlakken[0])
  zichten.forEach((m, i) => {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, kaart, 0, i)
    gl.drawBuffers([gl.NONE])
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(pDiepte.u.zicht, false, m)
    gl.drawArrays(gl.TRIANGLES, 0, vlakken[1])
  })
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  // Het spiegelbeeld in het water, op een derde van de grootte: het is toch wazig
  const spiegeling = gl.createFramebuffer()
  const spiegelbeeld = gl.createTexture()
  const spiegeldiepte = gl.createRenderbuffer()
  let spiegelmaat = ''
  function zetSpiegel() {
    const [b, h] = [doek.width, doek.height].map((m) => Math.max(1, Math.round(m / 3)))
    if (spiegelmaat !== `${b}x${h}`) {
      spiegelmaat = `${b}x${h}`
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, spiegelbeeld)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, b, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
      gl.bindRenderbuffer(gl.RENDERBUFFER, spiegeldiepte)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, b, h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, spiegeling)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, spiegelbeeld, 0)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, spiegeldiepte)
    }
    // Niet tegelijk lezen en schrijven
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, spiegeling)
    gl.viewport(0, 0, b, h)
  }

  // Van golfhoogte en periode naar vijf golven. Significante hoogte = 4 x wortel van de variantie.
  let golven
  let schuimkoppen = 0.3
  function zetZee({ hoogte = 1, periode = 5, wind = 6 } = {}) {
    const lengte = Math.min(120, Math.max(9, (9.81 * periode * periode) / 6.2832))
    const som = DEEL.reduce((s, [, h]) => s + (h * h) / 2, 0)
    const a0 = hoogte / (4 * Math.sqrt(som))
    golven = DEEL.map(([l, h, r]) => {
      const k = 6.2832 / (lengte * l)
      const [kx, kz] = [k * Math.sin(r), -k * Math.cos(r)]
      // We varen mee met het schip, dus de golven komen sneller op ons af.
      return [kx, kz, Math.sqrt(9.81 * k) - kz * VAART, a0 * h]
    })
    schuimkoppen = Math.min(1, Math.max(0, (wind - 3) / 11))
  }
  zetZee(gegevens)
  const hoogte = (x, z, t) => golven.reduce((s, [kx, kz, w, a]) => s + a * Math.sin(kx * x + kz * z - w * t), 0)

  // Draaien met de vinger of muis; verticaal vegen blijft gewoon scrollen.
  let hoek = 0
  let gedraaid = 0
  let begin = null
  const pak = (e) => { begin = [e.clientX, hoek]; doek.setPointerCapture(e.pointerId) }
  const sleep = (e) => { if (begin) hoek = begin[1] - ((e.clientX - begin[0]) / doek.clientWidth) * 3.4 }
  const los = () => (begin = null)
  doek.addEventListener('pointerdown', pak)
  doek.addEventListener('pointermove', sleep)
  for (const s of ['pointerup', 'pointercancel']) doek.addEventListener(s, los)

  const maat = scherpte(doek, gl)
  const schip = { y: 0, helling: 0, rol: 0 }
  let eerste = true
  function teken(t, dt, aan) {
    const r = vak.getBoundingClientRect()
    const v = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + doek.clientHeight)))
    gedraaid += (hoek - gedraaid) * (1 - Math.exp(-dt * 9))
    const b = doek.width / doek.height
    const smal = b < 1

    // Het schip rijdt op de golven: voor, achter, links en rechts gemeten.
    const [voor, achter, l, s] = [hoogte(0, 8, t), hoogte(0, -8, t), hoogte(-2.8, 0, t), hoogte(2.8, 0, t)]
    // Op pauze ligt het schip stil; het eerste beeld begint meteen op de golf.
    const f = eerste ? 1 : aan ? 1 - Math.exp(-dt * 3.5) : 0
    eerste = false
    schip.y += ((voor + achter + l + s) / 4 - 0.1 - schip.y) * f
    schip.helling += (Math.atan2(voor - achter, 16) * 0.85 - schip.helling) * f
    schip.rol += (Math.atan2(s - l, 5.6) * 0.6 + Math.sin(t * 0.9) * 0.018 - schip.rol) * f
    const [ch, sh, cr, sr] = [Math.cos(schip.helling), Math.sin(schip.helling), Math.cos(schip.rol), Math.sin(schip.rol)]
    const X = [cr, sr, 0]
    const Z = [0, sh, ch]
    const Y = kruis(Z, X)
    const M = [...X, 0, ...Y, 0, ...Z, 0, 0, schip.y, 0, 1]

    const a = -0.92 + (v - 0.5) * 1.15 + gedraaid
    const ver = smal ? 58 : 37
    const oog = [Math.sin(a) * ver, (smal ? 7.5 : 6) + Math.max(0, 0.52 - v) * 46, Math.cos(a) * ver]
    oog[1] = Math.max(oog[1], hoogte(oog[0], oog[2], t) + 1.6)
    const ty = Math.tan(((smal ? 46 : 40) * Math.PI) / 360)
    const tx = ty * b
    const [sx, sy] = smal ? [0, -0.2] : [0.2, -0.06]
    const { kijk, stand } = camera(oog, [0, 6, 0], tx, ty, sx, sy, 0.5, 700)

    const omgekeerd = kijk.map((v, i) => (i >= 4 && i < 8 ? -v : v))
    let spiegel = false
    const zet = ({ p, u }) => {
      gl.useProgram(p)
      if (u.kijk) gl.uniformMatrix4fv(u.kijk, false, spiegel ? omgekeerd : kijk)
      if (u.schip) gl.uniformMatrix4fv(u.schip, false, M)
      if (u.oog) gl.uniform3f(u.oog, oog[0], spiegel ? -oog[1] : oog[1], oog[2])
      if (u.t) gl.uniform1f(u.t, t)
      if (u.wit) gl.uniform1f(u.wit, schuimkoppen)
      if (u.spiegel) gl.uniform1f(u.spiegel, spiegel ? 1 : 0)
      if (u['golf[0]']) gl.uniform4fv(u['golf[0]'], golven.flat())
      if (u['zicht[0]']) gl.uniformMatrix4fv(u['zicht[0]'], false, zichten.flat())
      if (u['licht[0]']) gl.uniform3fv(u['licht[0]'], LICHTEN.flat())
      if (u.scherm) gl.uniform2f(u.scherm, doek.width / 2, doek.height / 2)
      if (u.schildering) gl.uniform1i(u.schildering, 0)
      if (u.schaduw) gl.uniform1i(u.schaduw, 1)
      if (u.beeld) gl.uniform1i(u.beeld, 2)
      if (u.korrels) gl.uniform1i(u.korrels, 3)
      return u
    }
    const tekenSchip = () => {
      zet(pSchip)
      gl.bindVertexArray(vlakken[0])
      gl.drawArrays(gl.TRIANGLES, 0, vlakken[1])
    }
    const tekenTouw = () => {
      zet(pTouw)
      gl.bindVertexArray(lijnen[0])
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lijnen[1])
    }
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.clearColor(0, 0, 0, 0)

    spiegel = true
    zetSpiegel()
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    tekenSchip()
    spiegel = false
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, spiegelbeeld)
    gl.generateMipmap(gl.TEXTURE_2D)

    gl.viewport(0, 0, doek.width, doek.height)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    tekenSchip()
    let u = zet(pWater)
    gl.uniform1f(u.schokgolf, 1)
    gl.bindVertexArray(vlakte[0])
    gl.drawElements(gl.TRIANGLES, vlakte[1], gl.UNSIGNED_SHORT, 0)
    zet(pMeeuw)
    gl.bindVertexArray(leeg)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, 11)
    u = zet(pLucht)
    gl.uniformMatrix3fv(u.stand, false, stand)
    gl.uniform2f(u.lens, tx, ty)
    gl.uniform2f(u.schuif, sx, sy)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    // Touwen als laatste: dunne lijnen mengen met wat erachter zit
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
    gl.depthMask(false)
    tekenTouw()
    gl.depthMask(true)
  }
  const loop = lus(doek, teken, maat)
  return { beweeg: loop.beweeg, zetZee, stop() { loop.stop(); gl.getExtension('WEBGL_lose_context')?.loseContext() } }
}
