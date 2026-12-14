# UK158 – live versie

De echte website van de UK158. Staat los van de schoolopdracht in de map hierboven.

- `index.html`: alle teksten en foto's
- `src/stijl.css`: vormgeving
- `src/doorsnede.js`: de opengewerkte kotter bij "Van dek tot vrachtwagen": het beeld en de mand volgen de stappen (de tekening staat in `index.html`)
- `src/tuig.js`: onderdelen van vistuig, gebruikt door de duik, de boomkor en de pulswing
- `src/main.js`: menu, schepen per jaar, de stappen "Aan boord", de weercijfers en het starten van de bewegende beelden (met de bibliotheek `motion`)
- `src/schip.js`: het 3D-model van de UK158, opgebouwd uit maten in meters
- `src/zee.js`: het schip op de golven; `src/duik.js`: de netten onder water; `src/haven.js`: beweging in de foto's
- `src/gl.js`: gedeeld gereedschap voor die beelden (WebGL2, zonder extra bibliotheek)

De bewegende beelden laden pas als je in de buurt scrolt. Bij "minder beweging", databesparing of een browser zonder WebGL2 staat er een foto.

Van buiten komen alleen:

- golven, wind en watertemperatuur van [Open-Meteo](https://open-meteo.com/): gratis voor niet-commercieel gebruik, de link moet erbij blijven staan
- de kaart van VesselFinder, pas na een tik op de knop

Starten: `npm install` en dan `npm run dev`. Bouwen: `npm run build`.

Vindbaarheid: het adres van de site (`https://www.uk158.nl/`) staat op één plek, bovenin `vite.config.js`. Daaruit komen de canonical, de deelgegevens, `robots.txt` en `sitemap.xml`. `public/_redirects` stuurt de oude pagina's van uk158.nl door (werkt op Netlify).

Online zetten: Netlify bouwt deze map bij elke push naar `main` (instellingen in `netlify.toml` in de hoofdmap). De workflow in `.github/` is alleen voor de opdrachtversie. De oude site staat in de branch `backup/oude-site-2026-12-14`.
