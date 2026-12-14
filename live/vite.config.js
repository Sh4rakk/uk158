import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Het adres waar de site komt te staan. Verhuist de site, dan is dit de enige plek om aan te passen:
// de canonical, de deelgegevens, robots.txt en sitemap.xml nemen het over.
const SITE = 'https://www.uk158.nl/'

function vindbaar() {
  return {
    name: 'uk158-vindbaar',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE%', SITE) },
    generateBundle() {
      // Alle foto's uit de pagina ook in de sitemap, voor Google Afbeeldingen
      const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
      const fotos = [...new Set([...html.matchAll(/<img[^>]+src="\/(img\/[^"]+)"/g)].map((m) => m[1]))]
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n` })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE}</loc>
${fotos.map((f) => `    <image:image><image:loc>${SITE}${f}</image:loc></image:image>`).join('\n')}
  </url>
</urlset>
`,
      })
    },
  }
}

export default defineConfig({ base: './', plugins: [vindbaar()] })
