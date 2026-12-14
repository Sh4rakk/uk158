import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Kleine eigen plugin: vervangt <!-- include:bestand.html --> door de inhoud
// van dat bestand uit /partials. Zo staat de layout (header, menu, sidebars,
// footer, dialogs) maar op één plek, terwijl elke pagina een echte HTML-pagina
// blijft met eigen <title> en meta-tags (beter voor SEO).
function htmlIncludes() {
  return {
    name: 'html-includes',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<!--\s*include:([\w./-]+)\s*-->/g, (_, file) =>
          readFileSync(resolve(__dirname, 'partials', file), 'utf-8')
        )
      },
    },
  }
}

const pages = ['index', 'geschiedenis', 'vismethodes', 'verwerking', 'seo']

export default defineConfig({
  base: './',
  plugins: [htmlIncludes(), tailwindcss()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(__dirname, `${p}.html`)])),
    },
  },
})
