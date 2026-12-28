const fs = require('fs'), path = require('path'); global.window = global
require('/home/claude/datalab-dsfb-study/practice-data.js')
const { bad, W } = require('./crit.cjs')
const done = {}; for (const f of fs.readdirSync(__dirname + '/batches')) Object.assign(done, JSON.parse(fs.readFileSync(__dirname + '/batches/' + f)))
const todo = PRACTICE_DATA.filter(q => bad(q.o, q.a) && !done[q.i]), n = +process.argv[2] || 25
console.log('todo', todo.length)
for (const q of todo.slice(0, n)) {
  console.log(`## ${q.i} [${q.s}] ans ${'ABCD'[q.a]} | ${q.o.map(W).join('/')} | Q: ${q.q.slice(0, 160)}`)
  q.o.forEach((o, i) => console.log(`${'ABCD'[i]}) ${o}`))
}
