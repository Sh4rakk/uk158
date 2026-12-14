# UK158 – website (keuzedeel Frontend Development)

Redesign van de website van de **UK158**, een Urker kotter. De oude site was gemaakt met Mobirise en staat nog in `oud-mobirise/`.

## Techniek

| Onderdeel | Keuze | Waarom |
|---|---|---|
| JS-frontend framework | **Alpine.js** (+ plugins `focus` en `intersect`) | Licht en goed voor interactieve onderdelen zoals dialogs, snackbars en tabs |
| CSS-framework | **Tailwind CSS v4** | Utility-classes, responsive met `lg:`-breakpoints |
| CSS-preprocessor | **SASS** (`src/styles/components.scss`) | Variabelen, mixins, nesting, `@each`/`@for`-loops (levert extra punten op) |
| Data | **JSON-bestanden** in `src/data/` | Alle teksten, menu, tijdlijn, stappen, begrippen en SEO-punten |
| Build tool | **Vite** | Snelle dev-server en een geminificeerde build |

## Starten

```bash
npm install
npm run dev       # ontwikkelserver op http://localhost:5173
npm run build     # bouwt de site in /dist
npm run preview   # bekijk de build op http://localhost:4173
```

> Open de HTML-bestanden niet direct met dubbelklik. Gebruik `npm run dev` of `npm run preview`.

## Structuur

```
index.html, geschiedenis.html, vismethodes.html, verwerking.html, seo.html   ← 5 menu-pagina's
partials/layout-boven.html   ← header, menu, begin content
partials/layout-onder.html   ← sidebar A en B, footer, dialogs, lightbox, snackbar
src/main.js                  ← Alpine stores en componenten
src/data/*.json              ← alle content
src/styles/main.css          ← Tailwind + thema (kleuren, lettertypes)
src/styles/components.scss   ← eigen componenten in SASS
public/                      ← afbeeldingen, robots.txt, sitemap.xml
docs/testplan.md             ← testplan
```

De partials worden tijdens het bouwen met een kleine eigen Vite-plugin (`vite.config.js`) in elke pagina gezet. Zo staat de layout op één plek en houdt elke pagina toch een eigen `<title>` en meta-tags voor SEO.

## Layout (volgens de opdracht)

- **Desktop:** header (rechts de ingelogde naam), menu met 5 items over de volle breedte, sidebar A (info) links, sidebar B (reclame-iconen) rechts en een footer met copyright.
- **Mobiel:** geen header, het menu staat bovenaan en is ingeklapt, sidebar A staat onder de content, en sidebar B en de footer worden niet getoond.

## Interactie

- Contactformulier in een dialog (knop "Contact") met daarna een **snackbar**
- **Afbeeldingen uitvergroten** door erop te klikken (lightbox)
- **Mouseovers** op begrippen (onderstreept, uitleg uit `begrippen.json`) en hover-effecten op knoppen
- **Popup aan het einde** van een informatieve pagina: contact opnemen of verder lezen
- **Inloggen** met een **wachtwoord-vergeten**-dialog. Dit is alleen visueel; na het inloggen staat de naam rechts in de header.
- Tabs op Vismethodes, uitklapbare SEO-punten en animaties bij het scrollen

## Afbeeldingen

De foto's van de oude site zaten niet in deze repository. Daarom staan er nu tijdelijke illustraties in `public/img/`. Wil je echte foto's gebruiken? Zet ze in `public/img/` en pas het pad (`"src"`) aan in het JSON-bestand van die pagina. Voor de grote foto in de header vervang je `public/img/hero.svg` (of je past de url aan in `components.scss`).

## Online zetten (SEO-bonus)

Er staat een GitHub Actions-workflow in `.github/workflows/deploy.yml`. Zet in GitHub bij **Settings → Pages → Source** de optie op **GitHub Actions**. Na een push naar `main` staat de site dan op `https://sh4rakk.github.io/uk158/`. Die URL staat ook in de canonical-tags, `sitemap.xml` en `robots.txt`.
