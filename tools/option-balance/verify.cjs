// applies batches in memory and reports which edited questions still give the answer away
const fs = require('fs'); global.window = global
require('/home/claude/datalab-dsfb-study/practice-data.js')
const { bad, W } = require('./crit.cjs'), Q = Object.fromEntries(PRACTICE_DATA.map(q => [q.i, q]))
let n = 0, still = 0
for (const f of fs.readdirSync(__dirname + '/batches').sort()) {
  const b = JSON.parse(fs.readFileSync(__dirname + '/batches/' + f))
  for (const [id, e] of Object.entries(b)) {
    const q = Q[id]; if (!q) { console.log('NO Q', id); continue }
    if (e.o.length !== q.o.length || (e.oz && e.oz.length !== q.o.length)) console.log('LEN', id)
    let o = q.o.map((x, i) => e.o[i] ?? x); if (e.drop != null) o = o.filter((_, i) => i !== e.drop); n++
    if (bad(o, q.a)) { still++; console.log('STILL', f, id, o.map(W).join('/'), 'ans', 'ABCD'[q.a]) }
  }
}
console.log('edited', n, 'still flagged', still)
