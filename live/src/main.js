import { doorsnede } from './doorsnede.js'

clearTimeout(window.wacht)
document.documentElement.classList.add('js')

const rustig = matchMedia('(prefers-reduced-motion: reduce)')
const zacht = 'cubic-bezier(.2, .8, .2, 1)'

// Beweging met de animatie van de browser zelf (geen extra bibliotheek nodig).
// Aan het einde blijft de laatste stand staan als gewone stijl.
function animate(el, frames, { duration = 0.3, delay = 0, ease = zacht } = {}) {
  const a = el.animate(frames, { duration: duration * 1000, delay: delay * 1000, easing: ease, fill: 'both' })
  a.finished.then(() => { a.commitStyles(); a.cancel() }, () => {})
  return a
}

// ---- Kop: wit zodra de foto voorbij is ------------------------------------
const kop = document.querySelector('[data-kop]')
new IntersectionObserver(([e]) => kop.classList.toggle('is-wit', !e.isIntersecting), { rootMargin: '-72px 0px 0px' })
  .observe(document.querySelector('.hero'))

// Markeer in het menu het deel dat in beeld is.
const links = [...document.querySelectorAll('.kop__menu a')]
const kijker = new IntersectionObserver((items) => {
  for (const { target, isIntersecting } of items) {
    const link = links.find((l) => l.hash === `#${target.id}`)
    if (isIntersecting) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  }
}, { rootMargin: '-45% 0px -54%' })
links.forEach((l) => kijker.observe(document.querySelector(l.hash)))

// ---- Schepen: kies een jaar, veeg over de foto of gebruik de pijltjes ------
const vloot = document.querySelector('[data-vloot]')
const schepen = [...vloot.children]
const jaren = schepen.map((s) => s.querySelector('button'))
const melding = document.querySelector('[data-melding]')
const lopend = new Map() // per schip de beweging die nog bezig is
let nu = 0
let laag = 0
let opruimen

function beweeg(i, ...delen) {
  lopend.get(i)?.forEach((a) => a.cancel())
  lopend.set(i, delen.map(([el, van, hoe]) => animate(el, van, { ease: zacht, ...hoe })))
}

function kies(i) {
  if (i === nu || !schepen[i]) return
  const vorig = nu
  const later = i > nu
  const foto = schepen[i].querySelector('.schip__foto')
  const tekst = schepen[i].querySelector('.schip__tekst')
  nu = i
  schepen.forEach((s, n) => {
    s.classList.toggle('is-aan', n === i)
    if (n === i || rustig.matches) s.classList.remove('was-aan')
    jaren[n].setAttribute('aria-pressed', n === i)
  })
  // Het nieuwe schip ligt altijd bovenop, ook als je snel doortikt.
  foto.style.zIndex = ++laag
  clearTimeout(opruimen)

  if (rustig.matches) {
    beweeg(i)
    for (const el of [foto, foto.firstElementChild, tekst]) {
      el.style.opacity = el.style.transform = el.style.clipPath = ''
    }
    return
  }

  // Een later schip vaart van rechts binnen, een ouder schip van links.
  const kant = later ? 1 : -1
  schepen[vorig].classList.add('was-aan')
  // Via beweeg, zodat een fade-in die van dit schip nog loopt eerst stopt.
  beweeg(vorig, [schepen[vorig].querySelector('.schip__tekst'), { opacity: 0 }, { duration: 0.12, ease: 'linear' }])
  beweeg(i,
    [foto, { clipPath: [later ? 'inset(0% 0% 0% 100% round 16px)' : 'inset(0% 100% 0% 0% round 16px)', 'inset(0% 0% 0% 0% round 16px)'] }, { duration: 0.6 }],
    [foto.firstElementChild, { transform: [`translateX(${12 * kant}%)`, 'translateX(0%)'] }, { duration: 0.8 }],
    [tekst, { opacity: [0, 1], transform: [`translateX(${28 * kant}px)`, 'translateX(0px)'] }, { duration: 0.45 }],
  )
  opruimen = setTimeout(() => schepen.forEach((s) => s.classList.remove('was-aan')), 850)
}

const meld = () => { melding.textContent = [...schepen[nu].querySelectorAll('h3, .schip__periode')].map((e) => e.textContent).join(', ') }

// Op een groot scherm blijft het deel staan en bladert scrollen door de jaren.
// De voorwaarde moet gelijk zijn aan die bij '--baan' in stijl.css.
const vast = matchMedia('(min-width: 900px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)')
const schepenVak = document.querySelector('#schepen')
const schepenInhoud = schepenVak.querySelector('.vak')
const scrolltip = schepenVak.querySelector('[data-scrolltip]')
let onderweg = null // een gekozen jaar waar de pagina nog naartoe scrolt

// Hoe ver je door de jaren bent (0 tot 1), en hoeveel pixels dat hele stuk is
function voortgang() {
  const baan = parseFloat(getComputedStyle(schepenVak, '::after').height)
  const begin = schepenVak.getBoundingClientRect().top + parseFloat(getComputedStyle(schepenVak).paddingTop)
  return { baan, deel: (parseFloat(getComputedStyle(schepenInhoud).top) - begin) / baan }
}

function volgScroll() {
  if (!vast.matches) return
  const { deel } = voortgang()
  const jaar = Math.min(schepen.length - 1, Math.max(0, Math.floor(deel * schepen.length)))
  // De uitleg staat er zolang de pagina stilstaat en er nog schepen komen.
  scrolltip.classList.toggle('is-zichtbaar', deel >= 0 && jaar < schepen.length - 1)
  if (onderweg !== null && jaar !== onderweg) return
  onderweg = null
  kies(jaar)
}

// Kies een jaar met een klik of toets, en zet de pagina op de plek die daarbij hoort.
function gaNaarJaar(i) {
  if (vast.matches) {
    const { baan, deel } = voortgang()
    const staatVast = deel >= 0 && deel <= 1
    onderweg = i
    scrollBy({ top: ((i + 0.5) / schepen.length - deel) * baan, behavior: staatVast ? 'instant' : 'smooth' })
  }
  kies(i)
}

let scrollWacht = 0
const opJarenScroll = () => (scrollWacht ||= requestAnimationFrame(() => { scrollWacht = 0; volgScroll() }))
new IntersectionObserver(([e]) => {
  if (e.isIntersecting) addEventListener('scroll', opJarenScroll, { passive: true })
  else removeEventListener('scroll', opJarenScroll)
  opJarenScroll()
}).observe(schepenVak)
// Wie zelf verder scrolt, onderbreekt het scrollen naar een gekozen jaar.
for (const soort of ['wheel', 'touchmove']) addEventListener(soort, () => (onderweg = null), { passive: true })
vast.addEventListener('change', () => { onderweg = null; opJarenScroll() })

// Op de telefoon: een knop op de foto naar het volgende schip
schepen.slice(0, -1).forEach((s, i) => {
  const knop = document.createElement('button')
  knop.type = 'button'
  knop.className = 'knop schip__volgende'
  knop.textContent = `Volgende: ${jaren[i + 1].textContent} →`
  knop.addEventListener('click', () => {
    kies(i + 1)
    meld()
    // De knop verdwijnt met de oude foto, dus de focus gaat mee naar het nieuwe schip.
    ;(schepen[i + 1].querySelector('.schip__volgende') ?? jaren[i + 1]).focus({ preventScroll: true })
  })
  s.querySelector('.schip__foto').append(knop)
})

jaren.forEach((j, i) => {
  j.addEventListener('click', () => gaNaarJaar(i))
  j.addEventListener('keydown', (e) => {
    const stap = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!stap || !jaren[i + stap]) return
    e.preventDefault()
    jaren[i + stap].focus({ preventScroll: true })
    gaNaarJaar(i + stap)
  })
})

let begin
vloot.addEventListener('touchstart', (e) => {
  // Vanaf de schermrand vegen is 'terug' op de iPhone, dus dat laten we met rust.
  const vinger = e.touches[0]
  begin = e.target.closest('.schip__foto') && e.touches.length === 1 && vinger.clientX > 28 && vinger.clientX < innerWidth - 28 ? vinger : null
}, { passive: true })
vloot.addEventListener('touchend', (e) => {
  if (!begin) return
  const x = e.changedTouches[0].clientX - begin.clientX
  const y = e.changedTouches[0].clientY - begin.clientY
  if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) {
    kies(nu + (x < 0 ? 1 : -1))
    meld()
  }
})

// ---- Aan boord: de stappen langs de opengewerkte kotter ----------------------
const lijst = document.querySelector('[data-stappen]')
const haltes = [...lijst.children]
const stappen = haltes.length
doorsnede(document.querySelector('[data-doorsnede]'), haltes, rustig)

// Klik op een foto: hij gaat groot open, met de tekst erbij. Pijltjes en Esc werken ook.
const groot = document.createElement('dialog')
groot.className = 'groot'
groot.setAttribute('aria-labelledby', 'groot-titel')
groot.innerHTML = `
  <figure class="groot__vak">
    <img class="groot__foto" alt="">
    <figcaption class="groot__tekst">
      <p class="groot__teller" aria-live="polite"></p>
      <h3 id="groot-titel"></h3>
      <p class="groot__uitleg"></p>
    </figcaption>
  </figure>
  <button type="button" class="groot__dicht" aria-label="Sluiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <button type="button" class="rond groot__pijl groot__pijl--terug" data-groot="-1" aria-label="Vorige stap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
  <button type="button" class="rond groot__pijl groot__pijl--door" data-groot="1" aria-label="Volgende stap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`
document.body.append(groot)
const naamVan = (h) => h.querySelector('h3').lastChild.textContent
let grootNu = 0
let grootVan = null // de knop die hem opende, daar gaat de focus weer heen
function toonGroot(i) {
  grootNu = (i + stappen) % stappen
  const h = haltes[grootNu]
  const img = h.querySelector('img')
  const foto = groot.querySelector('.groot__foto')
  foto.src = img.currentSrc || img.src
  foto.alt = img.alt
  foto.width = img.width
  foto.height = img.height
  groot.querySelector('.groot__teller').textContent = `Stap ${grootNu + 1} van ${stappen}`
  groot.querySelector('h3').textContent = naamVan(h)
  groot.querySelector('.groot__uitleg').textContent = h.querySelector('p').textContent
}
haltes.forEach((h, i) => {
  const vak = h.querySelector('.stap__foto')
  const knop = document.createElement('button')
  knop.type = 'button'
  knop.className = 'stap__foto'
  knop.setAttribute('aria-label', `Vergroot foto: ${naamVan(h)}`)
  knop.append(...vak.childNodes)
  vak.replaceWith(knop)
  knop.addEventListener('click', () => {
    grootVan = knop
    toonGroot(i)
    groot.showModal()
    groot.querySelector('.groot__dicht').focus()
  })
})
groot.querySelectorAll('[data-groot]').forEach((k) => k.addEventListener('click', () => toonGroot(grootNu + Number(k.dataset.groot))))
groot.querySelector('.groot__dicht').addEventListener('click', () => groot.close())
// Klik naast de foto (op het donker) sluit hem
groot.addEventListener('click', (e) => { if (e.target === groot) groot.close() })
groot.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') toonGroot(grootNu - 1)
  else if (e.key === 'ArrowRight') toonGroot(grootNu + 1)
})
// Na het sluiten ga je verder bij de foto die je als laatste zag
groot.addEventListener('close', () => {
  const knop = haltes[grootNu].querySelector('.stap__foto')
  knop.focus({ preventScroll: true })
  if (knop !== grootVan) haltes[grootNu].scrollIntoView({ behavior: 'instant' })
})


// Haal de foto's van een deel alvast op als het dichtbij komt, zodat je bij
// slecht bereik geen lege vakken ziet. Niet als databesparing aan staat.
if (!navigator.connection?.saveData) {
  for (const deel of [vloot, lijst]) {
    const op = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      deel.querySelectorAll('img').forEach((i) => (i.loading = 'eager'))
      op.disconnect()
    }, { rootMargin: '400px 0px' })
    op.observe(deel)
  }
}

// ---- Beweging bij het scrollen ----------------------------------------------
// Luistert ook als iemand 'minder beweging' aanzet terwijl de pagina open is.
const zee = document.querySelector('.nu__foto')
const nummer = document.querySelector('.voet__nummer')
let stop = []
let stil = false // de knop 'Stop beweging'

function zetBeweging() {
  stop.forEach((s) => s())
  stop = []
  if (rustig.matches) return
  // Het schip op zee vaart naar je toe terwijl je langs de foto scrolt: van de
  // bovenkant van de foto onderaan het scherm tot het midden van de foto in het midden.
  const laag = zee.firstElementChild
  let wacht = 0
  const zetVaart = () => {
    wacht = 0
    const r = zee.getBoundingClientRect()
    const v = Math.min(1, Math.max(0, (innerHeight - r.top) / ((innerHeight + r.height) / 2)))
    laag.style.transform = `scale(${1.22 - 0.2 * v}) translateY(${-7 + 7 * v}%)`
  }
  const opScroll = () => (wacht ||= requestAnimationFrame(zetVaart))
  const vaart = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      addEventListener('scroll', opScroll, { passive: true })
      zetVaart()
    } else removeEventListener('scroll', opScroll)
  })
  vaart.observe(zee)
  stop.push(() => {
    vaart.disconnect()
    removeEventListener('scroll', opScroll)
    cancelAnimationFrame(wacht)
    wacht = 0
    laag.style.transform = ''
  })
  // Het nummer rijst aan het einde letter voor letter op, als op de romp.
  // Eén keer, de eerste keer dat de voet in beeld komt.
  const rijs = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    rijs.disconnect()
    ;[...nummer.children].forEach((letter, i) =>
      animate(letter, { transform: ['translateY(60%)', 'translateY(0%)'] }, { duration: 0.8, delay: i * 0.06 }))
  }, { threshold: 0.2 })
  rijs.observe(nummer)
  stop.push(() => rijs.disconnect())
  // Het schip vaart één keer binnen als de zee boven de voet in beeld komt.
  const schip = document.querySelector('[data-vaart]')
  let invaart = null
  const binnen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    binnen.disconnect()
    if (!stil) invaart = schip.animate({ transform: ['translateX(-75vw)', 'none'] }, { duration: 4800, easing: 'cubic-bezier(.2, .6, .3, 1)' })
  }, { threshold: 0.5 })
  binnen.observe(schip.parentElement)
  stop.push(() => { binnen.disconnect(); invaart?.cancel() })
}
rustig.addEventListener('change', zetBeweging)
zetBeweging()

// ---- Levende beelden: de havenfoto en de duik ------------------------------
// Ze laden pas na de rest, en niet bij databesparing of 'minder beweging'.
const pauzes = [...document.querySelectorAll('[data-pauze]')]
const voet = document.querySelector('[data-voet]')
new IntersectionObserver(([e]) => voet.classList.toggle('is-in-beeld', e.isIntersecting)).observe(voet)
const duikVak = document.querySelector('[data-duik]')

// Dezelfde uitleg als bij de schepen, tot het laatste stuk tekst in beeld komt
const duikTip = duikVak.querySelector('[data-scrolltip]')
const duikStukken = [...duikVak.querySelectorAll('.duik__stuk')]
let duikWacht = 0
const volgDuik = () => (duikWacht ||= requestAnimationFrame(() => {
  duikWacht = 0
  const { top, height } = duikVak.getBoundingClientRect()
  // Op de telefoon staat de tekst vast onderaan: laat het stuk zien dat bij deze diepte hoort
  const deel = Math.min(1, Math.max(0, -top / Math.max(1, height - duikTip.parentElement.clientHeight)))
  const nu = Math.round(deel * (duikStukken.length - 1))
  duikStukken.forEach((s, i) => s.classList.toggle('is-nu', i === nu))
  duikTip.classList.toggle('is-zichtbaar', top < innerHeight * 0.15 && nu < duikStukken.length - 1)
}))
new IntersectionObserver(([e]) => {
  if (e.isIntersecting) addEventListener('scroll', volgDuik, { passive: true })
  else removeEventListener('scroll', volgDuik)
  volgDuik()
}).observe(duikVak)

const zeeVak = document.querySelector('[data-zee]')
// De boomkor en de pulswing: zelfde soort beeld, ander tuig
const tuigVakken = [...document.querySelectorAll('[data-tuig]')]
let zeeBeeld = null
let zeeNu = null
const spaar = navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType ?? '')
let beelden = []
let wachters = []
let ronde = 0

function toon(beeld, doek, knop) {
  beelden.push(beeld)
  beeld.beweeg(!stil)
  if (knop) knop.hidden = false
  requestAnimationFrame(() => doek.classList.add('is-klaar'))
}

// Alleen beweren dat de golven echt zijn als dat ook zo is.
function zetGolftekst() {
  zeeVak.querySelector('[data-golven]').hidden = !(zeeNu && zeeBeeld)
}

function zetBeelden() {
  const dit = ++ronde
  beelden.forEach((b) => b.stop())
  wachters.forEach((w) => w.disconnect())
  beelden = []
  wachters = []
  zeeBeeld = null
  zeeVak.querySelector('.zee__draai').hidden = true
  zeeVak.classList.remove('is-foto')
  zetGolftekst()
  pauzes.forEach((p) => (p.hidden = true))
  // De golven in de voet zijn gewone CSS en hebben geen WebGL nodig.
  voet.querySelector('[data-voet-pauze]').hidden = rustig.matches
  duikVak.classList.remove('is-levend')
  tuigVakken.forEach((v) => {
    v.classList.remove('is-stil')
    v.querySelector('.puls__draai').hidden = true
  })
  if (rustig.matches || spaar || !window.WebGL2RenderingContext) {
    zeeVak.classList.add('is-foto')
    tuigVakken.forEach((v) => v.classList.add('is-stil'))
    return
  }

  const start = (foto, naam, knop) => import('./haven.js').then(async (m) => {
    const beeld = await m[naam](foto)
    if (dit !== ronde) beeld?.stop()
    else if (beeld) toon(beeld, beeld.doek, knop)
  }).catch(() => {})
  const foto = document.querySelector('.hero__foto')
  if (foto.complete) start(foto, 'haven', pauzes[0])
  else foto.addEventListener('load', () => start(foto, 'haven', pauzes[0]), { once: true })
  const boven = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    boven.disconnect()
    start(zee.querySelector('img'), 'lucht')
  }, { rootMargin: '100px 0px' })
  boven.observe(zee)
  wachters.push(boven)

  // De hoogte ligt meteen vast, het tekenen begint pas als je in de buurt bent.
  duikVak.classList.add('is-levend')
  straks(duikVak, () => import('./duik.js').then((m) => m.duik), () => duikVak.classList.remove('is-levend'))
  straks(zeeVak, () => import('./zee.js').then((m) => m.zee), () => zeeVak.classList.add('is-foto'), (beeld) => {
    zeeBeeld = beeld
    if (zeeNu) beeld.zetZee(zeeNu)
    zetGolftekst()
    zeeVak.querySelector('.zee__draai').hidden = false
  })

  for (const v of tuigVakken) {
    straks(v, () => import('./puls.js').then((m) => m[v.dataset.tuig]), () => v.classList.add('is-stil'), () => {
      v.querySelector('.puls__draai').hidden = false
    })
  }

  function straks(vak, haal, mis, klaar) {
    const bijna = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      bijna.disconnect()
      haal().then(async (maak) => {
        if (dit !== ronde) return
        // Een gestopt doek kan niet opnieuw gebruikt worden, dus steeds een vers exemplaar.
        const oud = vak.querySelector('canvas')
        const doek = oud.cloneNode()
        doek.classList.remove('is-klaar')
        oud.replaceWith(doek)
        // Het opbouwen gaat in stukjes; intussen kan 'minder beweging' aan zijn gezet.
        const beeld = await maak(vak, doek)
        if (dit !== ronde) return beeld?.stop()
        if (!beeld) throw new Error('geen WebGL2')
        // Raakt de browser het beeld kwijt, dan terug naar de foto of het onderschrift.
        doek.addEventListener('webglcontextlost', () => {
          doek.classList.remove('is-klaar')
          beeld.stop()
          beelden = beelden.filter((b) => b !== beeld)
          mis()
        })
        toon(beeld, doek, vak.querySelector('[data-pauze]'))
        klaar?.(beeld)
      }).catch(() => dit === ronde && mis())
    }, { rootMargin: '900px 0px' })
    bijna.observe(vak)
    wachters.push(bijna)
  }
}
pauzes.forEach((p) => p.addEventListener('click', () => {
  stil = !stil
  beelden.forEach((b) => b.beweeg(!stil))
  voet.classList.toggle('is-stil', stil)
  pauzes.forEach((q) => {
    q.setAttribute('aria-pressed', stil)
  })
}))
rustig.addEventListener('change', zetBeelden)
zetBeelden()

// ---- Zee: golven, wind en water van het weermodel, boven Lauwersoog ---------
const HOEK = ['noorden', 'noordoosten', 'oosten', 'zuidoosten', 'zuiden', 'zuidwesten', 'westen', 'noordwesten']
const BFT = [0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7]
const getal = (n, cijfers) => n.toLocaleString('nl-NL', { minimumFractionDigits: cijfers, maximumFractionDigits: cijfers })

async function haalZee() {
  const plek = 'latitude=53.75&longitude=6.1&timezone=Europe%2FAmsterdam'
  const vraag = async (url) => {
    const a = await fetch(url, { signal: AbortSignal.timeout(12000) })
    if (!a.ok) throw new Error(a.status)
    return (await a.json()).current
  }
  const [zee, wind] = await Promise.all([
    vraag(`https://marine-api.open-meteo.com/v1/marine?${plek}&current=wave_height,wave_period,sea_surface_temperature`),
    vraag(`https://api.open-meteo.com/v1/forecast?${plek}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=ms`),
  ])
  const alles = [zee.wave_height, zee.wave_period, zee.sea_surface_temperature, wind.wind_speed_10m, wind.wind_direction_10m]
  if (!alles.every(Number.isFinite)) throw new Error('onvolledig')
  zeeNu = { hoogte: zee.wave_height, periode: zee.wave_period, wind: wind.wind_speed_10m }
  zeeBeeld?.zetZee(zeeNu)
  zetGolftekst()
  const kracht = BFT.filter((g) => wind.wind_speed_10m >= g).length
  const zet = (naam, tekst) => (zeeVak.querySelector(`[data-${naam}]`).textContent = tekst)
  zet('golf', `${getal(zee.wave_height, 1)} meter`)
  zet('wind', `Kracht ${kracht}`)
  zet('water', `${getal(zee.sea_surface_temperature, 0)} °C`)
  const uur = zee.time.slice(11, 16).replace(':', '.')
  zet('zeetekst', `Boven Lauwersoog, om ${uur} uur. De wind komt uit het ${HOEK[Math.round(wind.wind_direction_10m / 45) % 8]}.`)
}
const bijZee = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return
  bijZee.disconnect()
  haalZee().catch(() => {
    zeeVak.querySelector('[data-zeetekst]').textContent = 'De cijfers zijn nu niet te laden.'
  })
}, { rootMargin: '600px 0px' })
bijZee.observe(zeeVak)

// ---- Positie: pas na een tik gaat er iets naar VesselFinder ----------------
const kaart = document.querySelector('[data-kaart]')
kaart.querySelector('button').addEventListener('click', () => {
  const venster = document.createElement('iframe')
  venster.src = 'kaart.html'
  venster.title = 'Kaart met de laatste positie van de UK158'
  kaart.classList.add('is-open')
  kaart.querySelector('button').replaceWith(venster)
  venster.focus()
})

// ---- Voet: het mailadres kopiëren, voor wie geen mailprogramma heeft ---------
const kopieer = document.querySelector('[data-kopieer]')
if (navigator.clipboard) {
  const tekst = kopieer.textContent
  const melding = document.querySelector('[data-kopieer-melding]')
  let terug = 0
  kopieer.hidden = false
  kopieer.addEventListener('click', async () => {
    let gelukt = true
    try { await navigator.clipboard.writeText(kopieer.dataset.kopieer) } catch { gelukt = false }
    kopieer.textContent = gelukt ? 'Gekopieerd' : 'Kopiëren lukt niet'
    melding.textContent = gelukt ? 'Het mailadres is gekopieerd' : 'Kopiëren is niet gelukt'
    clearTimeout(terug)
    terug = setTimeout(() => { kopieer.textContent = tekst; melding.textContent = '' }, 3000)
  })
}
