// Usage: node tools/check-option-lengths.cjs [pdbm]
// Flags multiple-choice questions whose options give the answer away by length
// ("three short, one long" / "three long, one short"), and reports how often the right answer is the longest option.
const fs = require('fs'), vm = require('vm'), path = require('path')
const dir = path.resolve(__dirname, '..', process.argv[2] || 'pdbm')
const ctx = { window: { PDBM: { lessons: [], qs: [], ex: [], gl: [], an: {}, titles: {}, on: {} } } }; vm.createContext(ctx)
for (const f of ['lessons', 'questions', 'extra', 'analysis', 'variants', 'options', 'titles', 'ch14']) vm.runInContext(fs.readFileSync(path.join(dir, 'data', f + '.js'), 'utf8'), ctx)
const W = s => [...s].reduce((a, c) => a + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? 2 : 1), 0)   // CJK counts double
function bad(q) {
  const L = q.o.map(W), mx = Math.max(...L), mn = Math.min(...L), s = [...L].sort((a, b) => b - a)
  if (mx <= 24) return (L[q.a] === mx && L[q.a] >= s[1] * 1.8) || (L[q.a] === mn && L[q.a] * 1.8 <= s[2])   // short term answers
  const om = (L.reduce((a, b) => a + b, 0) - L[q.a]) / 3
  return mx / mn > 1.6 || (L[q.a] === mx && L[q.a] > s[1] * 1.15 && L[q.a] - s[1] >= 8) || (L[q.a] === mn && L[q.a] < s[2] * 0.85 && s[2] - L[q.a] >= 6) || L[q.a] > om * 1.35 || L[q.a] < om * 0.7
}
const qs = ctx.window.PDBM.qs, flagged = qs.filter(bad)
let longest = 0; for (const q of qs) { const L = q.o.map(W), m = Math.max(...L); if (L[q.a] === m && L.filter(x => x === m).length === 1) longest++ }
for (const q of flagged) console.log(q.id, q.o.map(W).join('/'), 'answer', 'ABCD'[q.a])
console.log(`${qs.length} questions · ${flagged.length} with a length give-away · right answer is the single longest option in ${longest} (${Math.round(longest / qs.length * 100)}%, ~25% expected by chance)`)
process.exit(flagged.length ? 1 : 0)
