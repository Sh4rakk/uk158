// De havenfoto komt tot leven: het water stroomt, het schip deint, de vlaggen wapperen.
// Het blijft de echte foto; een klein masker zegt wat water, schip en vlag is.
import { programmas, lus } from './gl.js'

const laad = (src) => new Promise((ok, mis) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = mis
  i.src = src
})

const HAVEN = {
  masker: 'img/haven-masker.webp', maat: [1200, 795], draai: [655, 575], rol: [0.0062, 0.0024], deining: 2.6, tempo: 0.11,
  stroom: 'vec2(-34., 9.) * mix(.16, 1., dichtbij)', dichtbij: '(px.y - 505.) / 290.',
}
// Van boven: het schuim waaiert vanaf de boeg naar achteren en opzij.
const LUCHT = {
  masker: 'img/lucht-masker.webp', maat: [627, 418], draai: [320, 204], rol: [0.008, 0.004], deining: 1.6, tempo: 0.2,
  stroom: `(vec2(-.42, -.62) + vec2(sign(zij), sign(zij) * -.25) * smoothstep(0., 90., abs(zij)) * .55) * 30.`, dichtbij: '.42',
}
export const haven = (foto) => leef(foto, HAVEN)
export const lucht = (foto) => leef(foto, LUCHT)

async function leef(foto, plaat) {
  const [beeld, masker] = await Promise.all([laad(foto.currentSrc), laad(new URL(plaat.masker, document.baseURI).href)])
  const doek = document.createElement('canvas')
  // Niet meer beeldpunten tekenen dan het scherm laat zien, maar ook niet minder dan 0,6 keer de foto
  const [bw, bh] = [beeld.naturalWidth, beeld.naturalHeight]
  const past = Math.max(foto.clientWidth / bw, foto.clientHeight / bh) * Math.min(devicePixelRatio, 2)
  const schaal = Math.min(1, Math.max(0.6, past))
  doek.width = Math.round(bw * schaal)
  doek.height = Math.round(bh * schaal)
  doek.className = `${foto.className} levend`
  doek.setAttribute('aria-hidden', 'true')
  const gl = doek.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null

  const [{ p, u }] = await programmas(gl, [[`
    out vec2 v;
    void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0, 1); v.y = 1. - v.y; }`, `
    uniform sampler2D foto, masker; uniform float t; uniform vec2 snede; in vec2 v; out vec4 kleur;
    const vec2 MAAT = vec2(${plaat.maat.map((m) => m.toFixed(1))});
    // px = plek in de volledige foto; de telefoonfoto is daar een uitsnede van.
    vec3 pak(vec2 px) { return texture(foto, vec2((px.x - snede.x) / snede.y, px.y / MAAT.y)).rgb; }
    vec3 mask(vec2 px) { return texture(masker, px / MAAT).rgb; }
    float ruis(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      vec4 h = fract(sin(vec4(0, 1, 57, 58) + i.x + i.y * 57.) * 43758.5);
      return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
    vec2 binnen(vec2 px, vec2 o, float m) { return o * m * smoothstep(.35, .95, mask(px + o).r); }
    void main() {
      vec2 px = vec2(snede.x + v.x * snede.y, v.y * MAAT.y);
      vec3 m = mask(px);
      // Schip: rustig rollen en deinen rond de waterlijn.
      float rol = ${plaat.rol[0]} * sin(t * .8) + ${plaat.rol[1]} * sin(t * 1.37 + 1.);
      vec2 arm = px - vec2(${plaat.draai.map((m) => m.toFixed(1))});
      vec2 deining = vec2(-arm.y, arm.x) * rol + vec2(0., ${plaat.deining.toFixed(1)} * sin(t * 1.05 + .6));
      px -= deining * m.g;
      m = mask(px);
      // Vlaggen: een golf die van de mast af loopt.
      float g = sin(px.x * .16 - t * 6.5 + px.y * .05);
      px += vec2(.8 * cos(px.y * .12 - t * 5.), 2.4 * g) * m.b;
      vec3 k = pak(px) * (1. + .07 * g * m.b);
      // Water: twee verschoven stromen die in elkaar overvloeien, sneller naar voren toe.
      if (m.r > .01) {
        float dichtbij = clamp(${plaat.dichtbij}, 0., 1.), zij = dot(px - vec2(330., 235.), vec2(.83, -.56));
        vec2 stroom = ${plaat.stroom};
        float lang = mix(.2, .035, dichtbij);
        vec2 golf = vec2(sin(px.y * lang * 2.2 + t * 1.5 + 3. * ruis(px * .012)), cos(px.x * lang * .6 - t * 1.9 + 4. * ruis(px * .01 + 9.)));
        golf *= mix(.5, 4.2, dichtbij);
        float a = fract(t * ${plaat.tempo}), b = fract(a + .5);
        vec3 w = mix(pak(px + binnen(px, golf - stroom * (a - .5), m.r)), pak(px + binnen(px, golf - stroom * (b - .5), m.r)), abs(1. - 2. * a));
        float licht = dot(w, vec3(.3, .5, .2));
        float glans = ruis(vec2(px.x * .07 + t * .9, px.y * .3 - t * 1.6)) * ruis(vec2(px.x * .05 - t * .7, px.y * .22 + t));
        w *= 1. + (glans - .25) * (.35 + licht * 1.5);
        k = mix(k, w, smoothstep(0., .6, m.r));
      }
      kleur = vec4(k, 1);
    }`]])
  gl.useProgram(p)
  ;[[beeld, 'foto'], [masker, 'masker']].forEach(([b, naam], i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.uniform1i(u[naam], i)
  })
  // De telefoonfoto staat rechtop: die begint op 320 van de 1200 en is 720 breed.
  gl.uniform2f(u.snede, ...(plaat === HAVEN && bw < bh ? [320, 720] : [0, plaat.maat[0]]))
  gl.viewport(0, 0, doek.width, doek.height)
  const teken = (t) => {
    gl.uniform1f(u.t, t)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  teken(0)
  const loop = lus(doek, teken)
  doek.addEventListener('webglcontextlost', () => { loop.stop(); doek.remove() })
  ;(foto.closest('picture') ?? foto).after(doek)
  return { doek, beweeg: loop.beweeg, stop() { loop.stop(); doek.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext() } }
}
