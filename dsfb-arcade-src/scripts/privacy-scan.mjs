// Fails if the source or the build contains personal paths, student numbers, e-mail addresses or similar.
import fs from 'node:fs'
import path from 'node:path'
const roots = ['src', 'dist', 'index.html', 'README.md'].filter(p => fs.existsSync(p))
const rules = [
  [/\/(Users|home)\/(?!web_user\b)[A-Za-z0-9_.-]+/, 'absolute local path (sql.js uses the virtual /home/web_user, which is fine)'],
  [/[A-Z]:\\\\Users\\\\/, 'Windows user path'],
  [/\b[rRuUsS]0\d{6}\b/, 'student number (r0123456 style)'],
  [/[\w.+-]+@(student\.)?kuleuven\.be/i, 'university e-mail'],
  [/[\w.+-]+@(gmail|outlook|hotmail|qq|163)\.com/i, 'personal e-mail'],
  [/©\s*\d{4}|All rights reserved|Copyright \d{4}/i, 'copyright notice'],
]
const hits = []
const walk = p => {
  const st = fs.statSync(p)
  if (st.isDirectory()) return fs.readdirSync(p).forEach(f => walk(path.join(p, f)))
  if (!/\.(js|ts|tsx|json|html|css|md|svg|txt)$/.test(p)) return
  const text = fs.readFileSync(p, 'utf8')
  for (const [re, what] of rules) { const m = text.match(re); if (m && !(p.endsWith('privacy-scan.mjs'))) hits.push(`${p}: ${what} → ${m[0].slice(0, 60)}`) }
}
roots.forEach(walk)
if (hits.length) { console.error('privacy scan FAILED\n' + hits.join('\n')); process.exit(1) }
console.log(`privacy scan ok (${roots.join(', ')})`)
