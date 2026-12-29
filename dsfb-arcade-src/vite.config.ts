import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// every build gets an id; the page compares it with version.txt (never cached) and reloads itself when a newer build is out
const BUILD = String(Date.now())
const stamp = { name: 'build-stamp', generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: string }) => void }) { this.emitFile({ type: 'asset', fileName: 'version.txt', source: BUILD }) } }

// base './' keeps every asset path relative, so the build works from any sub-folder
// (e.g. https://<user>.github.io/<repo>/arcade/) and from file previews.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), stamp, {
    name:'katex-woff2',enforce:'pre',
    transform(css,id){
      if(!id.endsWith('/katex.min.css'))return
      // Only the modern webfont is needed. Vite embeds it with the math CSS.
      return css.replace(/,url\([^)]+\.(?:woff|ttf)\) format\([^)]+\)/g,'')
    },
  }],
  define: { __BUILD__: JSON.stringify(BUILD) },
  build: { outDir: 'dist', assetsInlineLimit: (file)=>file.includes('KaTeX_') && file.endsWith('.woff2'), chunkSizeWarningLimit: 1500 },
})
