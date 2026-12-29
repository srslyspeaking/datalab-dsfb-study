import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// every build gets an id; the page compares it with version.txt (never cached) and reloads itself when a newer build is out
// The lobby and progress counters only need question identities.
const questions: {id:string;stage:string;chapter:string}[] = JSON.parse(readFileSync('src/data/questions.json','utf8'))
const catalog = questions.map(({id,stage,chapter})=>[id,stage,chapter])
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
      // Let the browser fetch just the math fonts actually used on a page.
      return css.replace(/,url\([^)]+\.(?:woff|ttf)\) format\([^)]+\)/g,'')
    },
  }],
  define: { __QUESTION_INDEX__: JSON.stringify(catalog), __BUILD__: JSON.stringify(BUILD) },
  build: {
    outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500,
    // Preserve the question bank's content hash when only the game changes.
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'questions', test: /questions\.json$/ },
    ] } } },
  },
})
