// Usage (from the repo root):  node pdbm-combat/tools/reconcile.cjs
// Loads the original study site's data (pdbm/data) and this copy's data (pdbm-combat/data),
// writes the full exported question bank, and prints a reconciliation table. Exits 1 on any mismatch.
const fs = require('fs'), path = require('path')
const ROOT = path.resolve(__dirname, '../..')
const FILES = ['lessons', 'questions', 'extra', 'analysis', 'variants', 'options', 'titles', 'ch14']
function load(dir) {
  const window = { PDBM: { lessons: [], qs: [], ex: [], gl: [], an: {}, titles: {}, on: {} } }
  for (const f of FILES) new Function('window', fs.readFileSync(path.join(dir, f + '.js'), 'utf8'))(window)
  return window.PDBM
}
const A = load(path.join(ROOT, 'pdbm/data')), B = load(path.join(ROOT, 'pdbm-combat/data'))
const L = Object.fromEntries(A.lessons.map(l => [l.id, l]))
const bank = B.qs.map((q, i) => ({ order: i + 1, id: q.id, chapter: L[q.l].ch, lesson: q.l, page: q.p, source: q.src, question: q.q, options: q.o, answer: q.a, oneLine: q.ex, optionNotes: B.on[q.id] || null, analysis: B.an[q.id] || null }))
fs.writeFileSync(path.join(ROOT, 'pdbm-combat/export/pdbm-question-bank.json'), JSON.stringify({ generated: new Date().toISOString(), count: bank.length, questions: bank }, null, 1))
const exported = JSON.parse(fs.readFileSync(path.join(ROOT, 'pdbm-combat/export/pdbm-question-bank.json'), 'utf8')).questions

const rows = [], bad = []
const row = (k, a, b, c) => { const ok = a === b && (c === undefined || b === c); rows.push([k, a, b, c === undefined ? '' : c, ok ? 'OK' : 'MISMATCH']); if (!ok) bad.push(k) }
row('题目总数 (原站 / 新站 / 导出 JSON)', A.qs.length, B.qs.length, exported.length)
row('题目 ID 顺序完全一致', A.qs.map(q => q.id).join(), B.qs.map(q => q.id).join(), exported.map(q => q.id).join())
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y)
row('题干/选项/答案/一句话/来源/章节/页码逐字段一致', A.qs.length, A.qs.filter((q, i) => same(q, B.qs[i])).length, exported.filter((e, i) => { const q = A.qs[i]; return e.question === q.q && same(e.options, q.o) && e.answer === q.a && e.oneLine === q.ex && e.source === q.src && e.lesson === q.l && e.page === q.p }).length)
row('逐项拆解 (option notes)', Object.keys(A.on).length, Object.keys(B.on).length, exported.filter(e => e.optionNotes).length)
row('学术解析 + 回溯课件 (analysis)', Object.keys(A.an).length, Object.keys(B.an).length, exported.filter(e => e.analysis).length)
for (const src of [...new Set(A.qs.map(q => q.src))]) row(`来源：${src}`, A.qs.filter(q => q.src === src).length, B.qs.filter(q => q.src === src).length, exported.filter(e => e.source === src).length)
for (const ch of [...new Set(A.lessons.map(l => l.ch))]) row(`刷题章节 Ch${ch}`, A.qs.filter(q => L[q.l].ch === ch).length, B.qs.filter(q => L[q.l].ch === ch).length, exported.filter(e => e.chapter === ch).length)
for (let v = 1; v <= 8; v++) row(`练习变形组 v${v}`, A.qs.filter(q => q.id.startsWith(`v${v}-`)).length, B.qs.filter(q => q.id.startsWith(`v${v}-`)).length)
row('模拟考题池（不含中文概念速测）', A.qs.filter(q => q.src !== '中文概念速测').length, B.qs.filter(q => q.src !== '中文概念速测').length)
const cpIds = P => P.lessons.flatMap(l => l.cps.flatMap(c => c.quiz))
row('小白课关卡小测引用的题', cpIds(A).length, cpIds(B).length)
row('关卡数 (checkpoints)', A.lessons.reduce((n, l) => n + l.cps.length, 0), B.lessons.reduce((n, l) => n + l.cps.length, 0))
row('课件讲解条目 (notes)', A.lessons.reduce((n, l) => n + l.notes.length, 0), B.lessons.reduce((n, l) => n + l.notes.length, 0))
row('大题 (exercises)', A.ex.length, B.ex.length)
row('词汇卡 (glossary)', A.gl.length, B.gl.length)
const w = [44, 9, 9, 9, 9]
console.log(['项目', '原站', '新站', '导出', '结果'].map((s, i) => String(s).padEnd(w[i])).join(''))
for (const r of rows) console.log(r.map((s, i) => String(typeof s === 'string' && s.length > 40 && i > 0 ? (s.length + ' chars') : s).padEnd(w[i])).join(''))
if (bad.length) { console.error('\nMISMATCH: ' + bad.join('; ')); process.exit(1) }
console.log('\n0 遗漏：所有项目一致')
