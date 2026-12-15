// Klein beetje gereedschap voor WebGL2, gedeeld door de foto, de zee, de duik en de puls.

// Wacht een beeldje, zodat de pagina tussendoor kan scrollen en tekenen.
export const adem = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)))

// Vertaalt alle shaders tegelijk op de achtergrond. Zonder dit staat de pagina
// op Windows soms twee seconden stil, omdat de browser elke shader naar Direct3D
// omzet en wij meteen op het antwoord wachten.
export async function programmas(gl, lijst) {
  const snel = gl.getExtension('KHR_parallel_shader_compile')
  const ruw = lijst.map(([hoek, kleur]) => {
    const p = gl.createProgram()
    for (const [soort, bron] of [[gl.VERTEX_SHADER, hoek], [gl.FRAGMENT_SHADER, kleur]]) {
      const s = gl.createShader(soort)
      gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + bron)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    return p
  })
  // Zonder de uitbreiding kan het niet op de achtergrond; dan in elk geval na een beeldje.
  // Met: hooguit 20 seconden wachten, daarna vragen we het gewoon (dat blokkeert dan even).
  const tot = performance.now() + 20000
  do await adem()
  while (snel && !ruw.every((p) => gl.getProgramParameter(p, snel.COMPLETION_STATUS_KHR)) && performance.now() < tot)
  if (gl.isContextLost()) throw new Error('context kwijt')
  return ruw.map((p) => klaar(gl, p))
}

function klaar(gl, p) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error([gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s))].join('\n'))
  }
  const u = {}
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(p, i)
    u[name] = gl.getUniformLocation(p, name)
  }
  return { p, u }
}

// Draait alleen als het in beeld is, het tabblad open staat en beweging aan staat.
export function lus(element, teken, maat) {
  let zicht = false
  let aan = true
  let frame = 0
  let vorige = 0
  let tijd = 0
  const stap = (nu) => {
    frame = requestAnimationFrame(stap)
    const dt = Math.min(0.1, (nu - vorige) / 1000)
    vorige = nu
    if (aan) tijd += dt
    const gemeten = maat?.voor(dt)
    try {
      teken(tijd, dt, aan)
    } finally {
      maat?.na(gemeten)
    }
  }
  const zet = () => {
    const moet = zicht && !document.hidden
    if (moet && !frame) {
      vorige = performance.now()
      frame = requestAnimationFrame(stap)
    } else if (!moet && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
  const kijk = new IntersectionObserver(([e]) => {
    zicht = e.isIntersecting
    zet()
  })
  kijk.observe(element)
  document.addEventListener('visibilitychange', zet)
  return {
    beweeg(v) { aan = v },
    stop() {
      kijk.disconnect()
      document.removeEventListener('visibilitychange', zet)
      cancelAnimationFrame(frame)
      frame = 0
      zicht = false
    },
  }
}

export const min = (a, b) => a.map((x, i) => x - b[i])
export const norm = (a) => a.map((x) => x / Math.hypot(...a))
export const kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// Camera: tx en ty zijn de halve beeldhoeken, sx en sy schuiven het beeld opzij of omhoog.
export function camera(oog, naar, tx, ty, sx = 0, sy = 0, n = 0.1, f = 260) {
  const z = norm(min(oog, naar))
  const x = norm(kruis([0, 1, 0], z))
  const y = kruis(z, x)
  const A = (f + n) / (n - f)
  const B = (2 * f * n) / (n - f)
  const rij = (k) => [x[k] / tx - sx * z[k], y[k] / ty - sy * z[k], A * z[k], -z[k]]
  const e = [-dot(x, oog), -dot(y, oog), -dot(z, oog)]
  return {
    kijk: [...rij(0), ...rij(1), ...rij(2), e[0] / tx - sx * e[2], e[1] / ty - sy * e[2], A * e[2] + B, -e[2]],
    stand: [...x, ...y, ...z],
  }
}

export function rooster(gl, nx, ny) {
  const p = []
  const r = []
  for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) p.push(x / nx, y / ny)
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const a = y * (nx + 1) + x
    r.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1)
  }
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(r), gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  return [vao, r.length]
}

// Past het doek aan het scherm aan en houdt het werk van de videokaart binnen een budget.
// Een zware scène op een gewone laptop (Intel) liet anders de hele pagina haperen,
// want de browser tekent de pagina zelf op dezelfde videokaart.
// Met de klok van de videokaart meten we precies hoeveel tijd elk beeld kost en
// passen we de scherpte aan: grover als het te zwaar is, weer scherper als er ruimte is.
const BUDGET = 5 // milliseconden videokaart per beeld
const PIXELS = 600000 // waarmee we beginnen, hooguit

export function scherpte(doek, gl, hoogste = 1.5) {
  const plafond = () => Math.min(devicePixelRatio, hoogste)
  let s = Math.min(plafond(), Math.sqrt(PIXELS / Math.max(1, doek.clientWidth * doek.clientHeight)))
  const klok = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const open = []
  let gemiddeld = 0
  let metingen = 0
  // Zonder klok (Firefox, Safari) zien we alleen de tijd tussen beelden. We zakken als er
  // beelden te laat komen en klimmen weer terug na een rustige tijd, maar nooit boven
  // de scherpte waarmee we begonnen. Zo blijft één hapering (laden, scrollen) niet
  // voor altijd hangen, en gaat een zwakke videokaart niet steeds weer haperen.
  const begin = s
  const vloer = Math.min(begin, 0.45)
  // Tijd tussen beelden als alles meezit. We gaan uit van 60 Hz: een beeld is te laat na
  // ongeveer 29 ms. Een sneller scherm leren we bewust niet; dan telt gewone onrust
  // (variabele verversing, een browser zonder vaste maat) al snel als te laat.
  // Een trager scherm (30 Hz, stroombesparing) leren we pas als we al op de vloer zitten.
  let ritme = 1 / 60
  const tijden = [] // de laatste 30 tijden tussen beelden
  let rij = [] // per beeld: te laat of niet, de laatste 180
  let grens = Infinity // de scherpte die laatst te zwaar bleek
  let geduld = 15 // seconden voor we die grens opnieuw proberen
  let sinds = 0 // seconden sinds we zakten
  let herkansing = false // zitten we nu op of boven de grens?
  let opVloer = 0 // seconden te laat terwijl we al op de vloer zitten
  let hermeten = false // het ritme opnieuw meten doen we één keer

  function zonderKlok(dt) {
    if (!(dt > 0)) return
    sinds += dt
    tijden.push(dt)
    if (tijden.length > 30) tijden.shift()
    rij.push(dt > ritme * 1.5 + 0.004)
    if (rij.length > 180) rij.shift()
    let laat = 0
    for (let i = Math.max(0, rij.length - 60); i < rij.length; i++) laat += rij[i]

    // Zes of meer van de laatste zestig beelden te laat: grover. Een los te laat beeld
    // (opruimen, een foto laden, scrollen) ligt niet aan de scène; daarvoor zakken we niet.
    if (rij.length >= 30 && laat >= 6) {
      if (s > vloer) {
        if (herkansing) geduld = Math.min(300, geduld * 2) // de herkansing mislukte
        herkansing = false
        grens = Math.min(grens, s)
        s = Math.max(vloer, s * 0.85)
        sinds = opVloer = 0
        rij = []
      } else if (!hermeten && (opVloer += dt) > 3) {
        // Al zo grof als het gaat en nog steeds te laat: dan tekent de browser zelf
        // trager (een 30 Hz-scherm, of de stroombesparing op een telefoon). Eén keer
        // opnieuw meten, nooit trager dan 30 Hz, en het zakken ongedaan maken: dat lag
        // aan het verkeerde ritme. Is de videokaart zelf zo traag, dan zakken we hierna
        // gewoon weer en blijven we op de vloer.
        hermeten = true
        ritme = Math.min(1 / 30, [...tijden].sort((a, b) => a - b)[tijden.length >> 1])
        s = begin
        grens = Infinity
        geduld = 15
        herkansing = false
        opVloer = 0
        rij = []
      }
      return
    }
    opVloer = 0

    // Drie seconden met hooguit één te laat beeld: weer wat scherper.
    if (rij.length === 180 && rij.filter(Boolean).length <= 1) {
      if (herkansing) {
        // De grens loopt nu wel vlot: vergeten.
        grens = Infinity
        geduld = 15
        herkansing = false
      }
      if (s < begin) {
        // Tot vlak onder de grens meteen, daarboven pas na het geduld.
        const mag = sinds > geduld ? begin : Math.min(begin, grens * 0.95)
        if (s < mag) {
          s = Math.min(mag, s * 1.1)
          herkansing = s > grens * 0.95
        }
      }
      rij = []
    }
  }

  function bijstellen(ms) {
    gemiddeld = metingen ? gemiddeld * 0.85 + ms * 0.15 : ms
    if (++metingen < 20) return
    // De kosten groeien met het aantal pixels, dus met s in het kwadraat.
    if (gemiddeld > BUDGET * 1.25 && s > 0.45) s = Math.max(0.45, s * Math.max(0.6, Math.sqrt(BUDGET / gemiddeld)))
    else if (gemiddeld < BUDGET * 0.5 && s < plafond()) s = Math.min(plafond(), s * 1.12)
    else return
    metingen = 0
  }

  return {
    voor(dt) {
      if (klok) {
        // Uitkomsten komen een paar beelden later binnen.
        while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) {
          const q = open.shift()
          const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
          gl.deleteQuery(q)
          if (!gl.getParameter(klok.GPU_DISJOINT_EXT)) bijstellen(ms)
        }
      } else zonderKlok(dt)
      const b = Math.max(1, Math.round(doek.clientWidth * s))
      const h = Math.max(1, Math.round(doek.clientHeight * s))
      if (doek.width !== b || doek.height !== h) Object.assign(doek, { width: b, height: h })
      if (klok && open.length < 6) {
        const q = gl.createQuery()
        gl.beginQuery(klok.TIME_ELAPSED_EXT, q)
        open.push(q)
        return true
      }
      return false
    },
    na(gemeten) {
      if (gemeten) gl.endQuery(klok.TIME_ELAPSED_EXT)
    },
  }
}
