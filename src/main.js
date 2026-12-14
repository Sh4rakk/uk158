import Alpine from 'alpinejs'
import focus from '@alpinejs/focus'
import intersect from '@alpinejs/intersect'

import '@fontsource-variable/inter'
import '@fontsource-variable/big-shoulders-display'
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

// Zet [[begrip]] in een tekst om naar een span met een tooltip (mouseover).
function metBegrippen(tekst) {
  return tekst.replace(/\[\[([^\]]+)\]\]/g, (_, woord) => {
    const uitleg = begrippen[woord.toLowerCase()]
    if (!uitleg) return woord
    return `<span class="begrip" tabindex="0" data-uitleg="${uitleg.replace(/"/g, '&quot;')}">${woord}</span>`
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
      this.timer = setTimeout(() => (this.zichtbaar = false), 4000)
    },
  })

  // Welke dialog open is: 'contact', 'inloggen', 'wachtwoord', 'meerInfo' of null.
  Alpine.store('dialog', {
    open: null,
    openen(naam) {
      this.open = naam
    },
    sluiten() {
      this.open = null
    },
  })

  // Afbeelding uitvergroten (lightbox).
  Alpine.store('lightbox', {
    afbeelding: null,
    openen(afbeelding) {
      this.afbeelding = afbeelding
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

  // Contactformulier in de dialog.
  Alpine.data('contactFormulier', () => ({
    naam: '',
    email: '',
    onderwerp: 'Algemene vraag',
    bericht: '',
    versturen() {
      // Er is geen backend: we doen alsof het bericht verstuurd is.
      Alpine.store('dialog').sluiten()
      Alpine.store('snackbar').toon(`Bedankt ${this.naam}, je bericht is verstuurd!`)
      this.naam = this.email = this.bericht = ''
      this.onderwerp = 'Algemene vraag'
    },
  }))

  Alpine.data('loginFormulier', () => ({
    naam: '',
    wachtwoord: '',
    inloggen() {
      Alpine.store('gebruiker').inloggen(this.naam)
      Alpine.store('dialog').sluiten()
      Alpine.store('snackbar').toon(`Welkom aan boord, ${this.naam}!`)
      this.wachtwoord = ''
    },
  }))

  Alpine.data('wachtwoordFormulier', () => ({
    email: '',
    versturen() {
      Alpine.store('dialog').sluiten()
      Alpine.store('snackbar').toon('Er is een link gestuurd om je wachtwoord te herstellen.')
      this.email = ''
    },
  }))

  // Popup aan het einde van een informatieve pagina: "Wil je meer informatie?"
  // Komt één keer per pagina per bezoek in beeld.
  Alpine.data('eindePagina', () => ({
    init() {
      const sleutel = `uk158-meerinfo-${pagina}`
      if (sessionStorage.getItem(sleutel)) return

      const toon = () => {
        if (Alpine.store('dialog').open || Alpine.store('lightbox').afbeelding) return false
        sessionStorage.setItem(sleutel, '1')
        Alpine.store('dialog').openen('meerInfo')
        return true
      }

      // Pas kijken nadat de bezoeker zelf gescrold heeft, anders springt de
      // popup bij korte pagina's meteen open.
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && toon()) observer.disconnect()
      })
      window.addEventListener('scroll', () => observer.observe(this.$el), { once: true })

      // Past de pagina in één scherm? Dan na 20 seconden lezen.
      setTimeout(() => {
        const scrollbaar = document.documentElement.scrollHeight > window.innerHeight + 50
        if (!scrollbaar && !sessionStorage.getItem(sleutel)) toon()
      }, 20000)
    },
  }))
})

// De volgende pagina in het menu, voor de "lees verder"-knop in de popup.
window.volgendePagina = () => {
  const menu = site.menu.filter((m) => m.id !== 'seo')
  const i = menu.findIndex((m) => m.id === document.body.dataset.pagina)
  return menu[(i + 1) % menu.length]
}

window.Alpine = Alpine
Alpine.plugin(focus)
Alpine.plugin(intersect)
Alpine.start()
