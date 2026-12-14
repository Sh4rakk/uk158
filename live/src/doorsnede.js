// De opengewerkte kotter bij 'Van dek tot vrachtwagen'. Bij elke stap schuift het beeld naar
// de plek aan boord en reist de mand mee. De tekening zelf staat in index.html.

// Per stap: midden van het beeld, breedte van het beeld, kamer, en de weg van de mand hierheen
const STAPPEN = [
  { x: 505, y: 500, b: 330, kamer: 1 },
  { x: 515, y: 538, b: 150, kamer: 1 },
  { x: 340, y: 530, b: 230, kamer: 2, weg: [[440, 522], [400, 545], [300, 560]] },
  { x: 278, y: 532, b: 170, kamer: 2, weg: [[267, 560]] },
  { x: 415, y: 572, b: 280, kamer: 3, weg: [[340, 560], [413, 556], [413, 636]] },
  { x: 480, y: 606, b: 200, kamer: 3, weg: [[440, 612], [478, 600], [478, 609]] },
  { x: 552, y: 606, b: 180, kamer: 3, weg: [[478, 596], [552, 600], [552, 634]] },
  { x: 608, y: 606, b: 190, kamer: 3, weg: [[552, 596], [631, 592], [631, 612]] },
  { x: 655, y: 606, b: 170, kamer: 3, weg: [[640, 596], [673, 600], [673, 622]], doos: true },
  { x: 1120, y: 490, b: 620, kamer: 4, weg: [[673, 596], [553, 590], [553, 440], [880, 440], [1000, 526], [1046, 519]], doos: true },
]
const HEEL = { x: 520, y: 420, b: 800 }

export function doorsnede(vak, stappen, rustig) {
  const svg = vak.querySelector('svg')
  const mand = vak.querySelector('[data-mand]')
  const waar = vak.querySelector('[data-waar]')
  const teller = vak.querySelector('[data-teller]')
  const tip = vak.querySelector('[data-scrolltip]')
  const balk = vak.querySelector('[data-balk]')
  const begin = [waar.textContent, teller.textContent]
  let nu = -2
  let beeld = { ...HEEL } // wat je nu ziet
  let loopt = 0
  let los = false // de eerste stand komt zonder beweging

  // Alles gaat via het viewBox: zo tekent de browser elk beeldje opnieuw en blijft het scherp.
  // Met een CSS-transform rekt hij tijdens het zoomen een plaatje op, en dat wordt wazig.
  function teken() {
    const { x, y, b } = beeld
    const [w, h] = [vak.clientWidth, vak.clientHeight]
    if (!w || !h) return
    const s = Math.min(w / b, h / (b * 0.7))
    // Iets boven het midden, want onderaan staat de plek
    svg.setAttribute('viewBox', [x - w / s / 2, y - (h / s) * 0.42, w / s, h / s].map((v) => v.toFixed(3)).join(' '))
  }
  const zetMand = ([x, y]) => mand.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`)
  const zacht = (f) => (f < 0.5 ? 4 * f * f * f : 1 - (2 - 2 * f) ** 3 / 2)

  // Schuif het beeld naar 'naar' en breng de mand langs 'weg'
  function reis(naar, weg) {
    cancelAnimationFrame(loopt)
    const van = { ...beeld }
    const lengte = [0]
    weg?.slice(1).forEach((p, j) => lengte.push(lengte[j] + Math.hypot(p[0] - weg[j][0], p[1] - weg[j][1])))
    const totaal = lengte.at(-1)
    const duur = los && !rustig.matches ? 1300 : 0
    const duurMand = duur && totaal ? Math.min(2200, 900 + totaal * 2.5) : 0
    const begonnen = performance.now()
    const stap = (nuTijd) => {
      const tijd = Math.max(0, nuTijd - begonnen)
      const f = duur ? zacht(Math.min(1, tijd / duur)) : 1
      beeld = { x: van.x + (naar.x - van.x) * f, y: van.y + (naar.y - van.y) * f, b: van.b * (naar.b / van.b) ** f }
      teken()
      if (weg) {
        const d = totaal * (duurMand ? zacht(Math.min(1, tijd / duurMand)) : 1)
        const j = Math.max(1, lengte.findIndex((l) => l >= d))
        if (weg.length < 2 || d >= totaal) zetMand(weg.at(-1))
        else {
          const g = (d - lengte[j - 1]) / (lengte[j] - lengte[j - 1] || 1)
          zetMand([0, 1].map((k) => weg[j - 1][k] + (weg[j][k] - weg[j - 1][k]) * g))
        }
      }
      if (tijd < Math.max(duur, duurMand)) loopt = requestAnimationFrame(stap)
    }
    stap(begonnen)
  }

  function ga(i) {
    if (i === nu) return
    const vorige = nu
    nu = i
    const stap = STAPPEN[i]
    stappen.forEach((s, j) => s.classList.toggle('is-nu', i === j))
    vak.toggleAttribute('data-nu', !!stap)
    vak.querySelectorAll('[data-kamer]').forEach((k) => k.classList.toggle('is-nu', Number(k.dataset.kamer) === stap?.kamer))
    waar.textContent = stap ? stappen[i].dataset.plek : begin[0]
    teller.textContent = stap ? `Stap ${i + 1} van ${stappen.length}` : begin[1]
    tip.classList.toggle('is-zichtbaar', i < stappen.length - 1) // bij de laatste stap is het klaar
    balk.style.transform = `scaleX(${(i + 1) / stappen.length})`

    mand.classList.toggle('is-onderweg', !!stap?.weg)
    mand.classList.toggle('is-doos', !!stap?.doos)
    // Eén stap verder: dezelfde weg als de vangst. Eén stap terug: die weg andersom.
    let weg = stap?.weg && [stap.weg.at(-1)]
    const van = STAPPEN[vorige]?.weg
    if (weg && vorige === i - 1) weg = van ? [van.at(-1), ...stap.weg] : stap.weg
    else if (weg && vorige === i + 1 && van) weg = [...van.slice().reverse(), ...weg]
    reis(stap ?? HEEL, weg)
  }

  // De stap die net voorbij de kijklijn is: op een smal scherm ligt die lager, want daar staat de kotter boven
  let wacht = 0
  const volg = () => {
    wacht = 0
    const onder = vak.getBoundingClientRect().bottom
    const naast = stappen[0].getBoundingClientRect().left > vak.getBoundingClientRect().right
    const lijn = naast ? innerHeight * 0.6 : onder + (innerHeight - onder) * 0.6
    ga(stappen.findLastIndex((s) => s.getBoundingClientRect().top < lijn))
  }
  const opScroll = () => (wacht ||= requestAnimationFrame(volg))
  new IntersectionObserver(([e]) => {
    vak.classList.toggle('is-in-beeld', e.isIntersecting)
    if (e.isIntersecting) addEventListener('scroll', opScroll, { passive: true })
    else removeEventListener('scroll', opScroll)
    volg()
  }).observe(vak)
  new ResizeObserver(teken).observe(vak)
  volg()
  los = true
}
