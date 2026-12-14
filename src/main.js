import Alpine from 'alpinejs'
import focus from '@alpinejs/focus'
import intersect from '@alpinejs/intersect'

import '@fontsource-variable/inter'
import '@fontsource-variable/rokkitt'
import './styles/main.css'
import './styles/components.scss'

// De data van de site staat in JSON-bestanden in src/data.
import site from './data/site.json'
import begrippen from './data/begrippen.json'
import home from './data/home.json'
import geschiedenis from './data/geschiedenis.json'
import vismethodes from './data/vismethodes.json'
import verwerking from './data/verwerking.json'
import seo from './data/seo.json'

// SVG-paden voor de reclame-iconen in sidebar B.
const iconen = {
  vis: 'M2 12c3-5 9-7 14-4l4-3v14l-4-3c-5 3-11 1-14-4Zm13-1h.01',
  anker: 'M12 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm0 4v14m-7-7a7 7 0 0 0 14 0M8 11h8',
  kaart: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
  megafoon: 'M3 10v4h3l7 5V5L6 10H3Zm14-2a5 5 0 0 1 0 8',
}

const data = { site, home, geschiedenis, vismethodes, verwerking, seo }

// Zet [[begrip]] in een tekst om naar een knop met uitleg. De uitleg staat ook
// verborgen in de pagina, zodat een schermlezer hem kan voorlezen.
let begripNummer = 0
function metBegrippen(tekst) {
  return tekst.replace(/\[\[([^\]]+)\]\]/g, (_, woord) => {
    const uitleg = begrippen[woord.toLowerCase()]
    if (!uitleg) return woord
    const id = `begrip-${++begripNummer}`
    return `<button type="button" class="begrip" aria-describedby="${id}">${woord}</button><span id="${id}" hidden>${uitleg}</span>`
  })
}

// Voorkomt dat tekst uit de JSON als HTML wordt uitgevoerd, behalve de begrippen.
function veilig(tekst) {
  const escaped = tekst.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  return metBegrippen(escaped)
}

document.addEventListener('alpine:init', () => {
  const pagina = document.body.dataset.pagina

  // Gedeelde data die elke pagina kan gebruiken.
  Alpine.store('data', { ...data, pagina, tekst: veilig, iconen })

  // Snackbar: korte melding onderin beeld in plaats van een alert().
  Alpine.store('snackbar', {
    zichtbaar: false,
    bericht: '',
    timer: null,
    toon(bericht) {
      this.bericht = bericht
      this.zichtbaar = true
      clearTimeout(this.timer)
      this.timer = setTimeout(() => (this.zichtbaar = false), 6000)
    },
  })

  // Welke dialog open is: 'contact', 'inloggen', 'wachtwoord', 'meerInfo' of null.
  Alpine.store('dialog', {
    open: null,
    onderwerp: 'Algemene vraag',
    openen(naam, onderwerp = 'Algemene vraag') {
      if (naam === 'contact') this.onderwerp = onderwerp
      this.open = naam
    },
    sluiten() {
      this.open = null
    },
  })

  // Afbeelding uitvergroten (lightbox), met vorige/volgende binnen de reeks.
  Alpine.store('lightbox', {
    afbeelding: null,
    reeks: [],
    openen(afbeelding, reeks = [afbeelding]) {
      this.reeks = reeks
      this.afbeelding = afbeelding
    },
    stap(richting) {
      if (!this.afbeelding || this.reeks.length < 2) return
      const i = this.reeks.findIndex((a) => a.src === this.afbeelding.src)
      this.afbeelding = this.reeks[(i + richting + this.reeks.length) % this.reeks.length]
    },
    get bijschrift() {
      if (!this.afbeelding) return ''
      if (this.reeks.length < 2) return this.afbeelding.alt
      const i = this.reeks.findIndex((a) => a.src === this.afbeelding.src)
      return `${this.afbeelding.alt} (${i + 1} van ${this.reeks.length})`
    },
    sluiten() {
      this.afbeelding = null
    },
  })

  // Ingelogde gebruiker (alleen visueel, er is geen echte login).
  Alpine.store('gebruiker', {
    naam: localStorage.getItem('uk158-gebruiker') || '',
    inloggen(naam) {
      this.naam = naam
      localStorage.setItem('uk158-gebruiker', naam)
    },
    uitloggen() {
      this.naam = ''
      localStorage.removeItem('uk158-gebruiker')
    },
  })

  // De pagina erachter scrolt niet zolang er een dialog of foto open staat.
  Alpine.effect(() => {
    const open = Alpine.store('dialog').open || Alpine.store('lightbox').afbeelding
    document.documentElement.style.overflow = open ? 'hidden' : ''
  })

  // Controleert de velden van een formulier. Zet bij elk fout veld een
  // Nederlandse melding en springt naar het eerste foute veld.
  const controles = {
    naam: (w) => (w.trim() ? '' : 'Vul je naam in.'),
    email: (w) => {
      if (!w.trim()) return 'Vul je e-mailadres in.'
      return /^\S+@\S+\.\S+$/.test(w.trim()) ? '' : 'Dit e-mailadres klopt niet, bijvoorbeeld naam@voorbeeld.nl.'
    },
    bericht: (w) => (w.trim() ? '' : 'Schrijf je bericht.'),
    wachtwoord: (w) => (w ? '' : 'Vul een wachtwoord in.'),
  }
  const isGoed = (formulier, velden) => {
    formulier.fouten = Object.fromEntries(velden.map((v) => [v, controles[v](formulier[v])]).filter(([, fout]) => fout))
    const eerste = velden.find((v) => formulier.fouten[v])
    if (eerste) formulier.$root.querySelector(`[name="${eerste}"]`).focus()
    return !eerste
  }

  // Contactformulier in de dialog. Er is geen backend, dus dat zeggen we eerlijk.
  Alpine.data('contactFormulier', () => ({
    naam: '',
    email: '',
    bericht: '',
    fouten: {},
    init() {
      this.$watch('$store.dialog.open', () => (this.fouten = {}))
    },
    versturen() {
      if (!isGoed(this, ['naam', 'email', 'bericht'])) return
      Alpine.store('dialog').sluiten()
      Alpine.store('snackbar').toon(`Gelukt, bedankt ${this.naam.trim()}! Dit is een demo: je bericht is niet echt verzonden.`)
      this.naam = this.email = this.bericht = ''
      Alpine.store('dialog').onderwerp = 'Algemene vraag'
    },
  }))

  Alpine.data('loginFormulier', () => ({
    naam: '',
    wachtwoord: '',
    fouten: {},
    init() {
      this.$watch('$store.dialog.open', () => (this.fouten = {}))
    },
    inloggen() {
      if (!isGoed(this, ['naam', 'wachtwoord'])) return
      Alpine.store('gebruiker').inloggen(this.naam.trim())
      Alpine.store('dialog').sluiten()
      Alpine.store('snackbar').toon(`Welkom aan boord, ${this.naam.trim()}!`)
      this.wachtwoord = ''
    },
  }))

  Alpine.data('wachtwoordFormulier', () => ({
    email: '',
    fouten: {},
    init() {
      this.$watch('$store.dialog.open', () => (this.fouten = {}))
    },
    versturen() {
      if (!isGoed(this, ['email'])) return
      Alpine.store('dialog').sluiten()
      Alpine.store('snackbar').toon('Gelukt! Dit is een demo: er is geen echte link verstuurd.')
      this.email = ''
    },
  }))

  // Tabs op de pagina Vismethodes.
  Alpine.data('vismethodes', () => ({
    v: vismethodes,
    actief: 0,
    kies(i) {
      this.actief = (i + this.v.methodes.length) % this.v.methodes.length
      document.getElementById(`tab-${this.actief}`).focus()
    },
    toon(i) {
      this.kies(i)
      document.getElementById('methodes').scrollIntoView()
    },
  }))

  // Popup aan het einde van een informatieve pagina: "Wil je meer informatie?"
  // Komt één keer per bezoek, pas als de bezoeker even onderaan blijft.
  Alpine.data('eindePagina', () => ({
    init() {
      const sleutel = 'uk158-meerinfo'
      let timer
      let observer

      const toon = () => {
        if (sessionStorage.getItem(sleutel)) return
        // Niet storen als er al iets open staat: probeer het zo nog eens.
        if (Alpine.store('dialog').open || Alpine.store('lightbox').afbeelding) {
          timer = setTimeout(toon, 2000)
          return
        }
        sessionStorage.setItem(sleutel, '1')
        observer?.disconnect()
        Alpine.store('dialog').openen('meerInfo')
      }

      observer = new IntersectionObserver(([entry]) => {
        clearTimeout(timer)
        if (entry.isIntersecting) timer = setTimeout(toon, 2000)
        // Ruime marge boven: op een klein scherm is dit punt onderaan al voorbij.
      }, { rootMargin: '100000px 0px 0px 0px' })
      // Pas kijken nadat de bezoeker zelf gescrold heeft.
      window.addEventListener('scroll', () => observer.observe(this.$el), { once: true })

      // Past de pagina in één scherm? Dan na 20 seconden lezen.
      setTimeout(() => {
        if (document.documentElement.scrollHeight <= window.innerHeight + 50) toon()
      }, 20000)
    },
  }))
})

// Uitleg bij een begrip: verschijnt bij mouseover, toetsenbordfocus en tikken,
// en blijft altijd binnen het scherm.
const vak = document.getElementById('uitleg')
let verbergTimer
let actiefBegrip = null

function toonUitleg(knop) {
  clearTimeout(verbergTimer)
  vak.textContent = document.getElementById(knop.getAttribute('aria-describedby')).textContent
  actiefBegrip = knop
  plaatsUitleg()
}

function plaatsUitleg() {
  const k = actiefBegrip.getBoundingClientRect()
  vak.hidden = k.bottom < 0 || k.top > window.innerHeight
  if (vak.hidden) return
  const marge = 12
  const links = k.left + k.width / 2 - vak.offsetWidth / 2
  const boven = k.top - vak.offsetHeight - 8
  vak.style.left = `${Math.max(marge, Math.min(links, document.documentElement.clientWidth - vak.offsetWidth - marge))}px`
  vak.style.top = `${boven < marge ? k.bottom + 8 : boven}px`
}
const verbergUitleg = () => {
  actiefBegrip = null
  vak.hidden = true
}

const begripBij = (e) => e.target.closest?.('.begrip')
for (const soort of ['pointerover', 'focusin', 'click']) {
  document.addEventListener(soort, (e) => {
    if (begripBij(e)) toonUitleg(begripBij(e))
    else if (vak.contains(e.target)) clearTimeout(verbergTimer)
    else if (soort === 'click') verbergUitleg()
  })
}
for (const soort of ['pointerout', 'focusout']) {
  document.addEventListener(soort, (e) => {
    // Kleine pauze, zodat je met de muis naar de uitleg zelf kunt gaan.
    if (e.pointerType === 'touch') return
    if (begripBij(e) || vak.contains(e.target)) {
      clearTimeout(verbergTimer)
      verbergTimer = setTimeout(verbergUitleg, 200)
    }
  })
}
document.addEventListener('keydown', (e) => e.key === 'Escape' && verbergUitleg())
// Met het toetsenbord scrolt de pagina naar het woord toe: dan schuift de uitleg mee.
window.addEventListener('scroll', () => {
  if (actiefBegrip && actiefBegrip === document.activeElement) plaatsUitleg()
  else verbergUitleg()
}, { passive: true })

// De volgende informatieve pagina, dezelfde als in het "Lees verder"-blok.
window.volgendePagina = () => {
  const paginas = site.menu.filter((m) => !['home', 'seo'].includes(m.id))
  const i = paginas.findIndex((m) => m.id === document.body.dataset.pagina)
  return paginas[(i + 1) % paginas.length]
}

window.Alpine = Alpine
Alpine.plugin(focus)
Alpine.plugin(intersect)
Alpine.start()
