const fs = require('fs'); global.window = global
const R = '/home/claude/datalab-dsfb-study/'
require(R + 'practice-data.js'); require(R + 'extra-questions.js')
const { bad } = require('./crit.cjs')
const P = PRACTICE_DATA, X = DSFB_EXTRA_QUESTIONS, Q = Object.fromEntries(P.map(q => [q.i, q]))
const key = (t, o) => t + '\u0001' + o.join('\u0002')
const xmap = new Map(); X.forEach(x => xmap.set(key(x.question, x.options), x))
let np = 0, nx = 0
for (const f of fs.readdirSync(__dirname + '/batches').sort()) {
  const b = JSON.parse(fs.readFileSync(__dirname + '/batches/' + f))
  for (const [id, e] of Object.entries(b)) {
    const q = Q[id], old = q.o.slice(), ans = old[q.a]
    let o = q.o.map((x, i) => e.o[i] ?? x), oz = q.oz ? q.oz.map((x, i) => (e.oz && e.oz[i]) ?? x) : null
    if (e.drop != null) { o = o.filter((_, i) => i !== e.drop); if (oz) oz = oz.filter((_, i) => i !== e.drop); if (e.drop < q.a) q.a-- }
    const x = xmap.get(key(q.q, old))
    q.o = o; if (oz) q.oz = oz; np++
    if (x) { x.options = o.slice(); if (oz && x.optionZh) x.optionZh = oz.slice(); if (typeof x.answer === 'number') x.answer = q.a; nx++ }
  }
}
let stillP = P.filter(q => bad(q.o, q.a)).length
fs.writeFileSync(R + 'practice-data.js', 'window.PRACTICE_DATA=' + JSON.stringify(P) + ';')
fs.writeFileSync(R + 'extra-questions.js', 'window.DSFB_EXTRA_QUESTIONS=' + JSON.stringify(X) + ';')
console.log('practice edited', np, 'extra edited', nx, 'practice still flagged', stillP)
