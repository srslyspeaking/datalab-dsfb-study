// Builds src/data/questions.json from the DSFB study site's banks (practice-data.js + extra-questions.js).
const fs = require('fs'), path = require('path')
const SITE = process.argv[2] || '/home/claude/datalab-dsfb-study'
global.window = global
require(path.join(SITE, 'practice-data.js')); require(path.join(SITE, 'extra-questions.js'))
const STAGE = { 'dsfb-01': 'S1', 'dsfb-02': 'S1', 'dsfb-03': 'S2', 'dsfb-04': 'S2', 'dsfb-05': 'S3', 'dsfb-06': 'S3',
  'dsfb-07': 'S4', 'dsfb-08': 'S4', 'dsfb-09': 'S5', 'dsfb-10': 'S5', 'credit-01': 'S6', 'credit-02': 'S6',
  'guest-03': 'S7', 'guest-04': 'S7', 'guest-05': 'S7' }
const DIFF = { 'exam-photo': 3, official: 3, mock: 2, 'exam-style': 2, scenario: 2, generated: 1, calc: 3 }
const KIND = { 'exam-photo': 'exam_style', official: 'exam_style', mock: 'exam_style', 'exam-style': 'exam_style', scenario: 'exercise_variant', generated: 'concept_check', calc: 'exercise_variant' }
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
const firstSentence = e => { const m = String(e).match(/^.*?[。！？!?](?=\s|$)|^.{0,120}/); return (m ? m[0] : e).trim() }
const out = [], seen = new Set(), stats = { skipped: 0, dup: 0 }
function add(r) {
  if (!r.q || !Array.isArray(r.o) || r.o.length < 2 || r.o.length > 4 || !(r.a >= 0 && r.a < r.o.length)) { stats.skipped++; return }
  const key = norm(r.q) + '|' + r.o.map(norm).sort().join('|')
  if (seen.has(key)) { stats.dup++; return } seen.add(key)
  out.push({
    id: r.id, stage: STAGE[r.l] || 'S7', chapter: r.l, type: 'mcq', difficulty: DIFF[r.s] || 2,
    origin: (r.s === 'exam-photo' || r.s === 'official') ? 'past_exam' : 'generated', kind: KIND[r.s] || 'exam_style',
    source_file: r.l, source_page: r.p || null, q: r.q, ...(r.qz && r.qz !== r.q ? { zh: r.qz } : {}),
    options: r.o.map((t, i) => ({ text: String(t), note: '', ...(r.oz && r.oz[i] && r.oz[i] !== t ? { zh: String(r.oz[i]) } : {}) })),
    answer: r.a, oneLine: firstSentence(r.e || '') || ('正确答案：' + String.fromCharCode(65 + r.a)), steps: r.e ? [{ label: '解析', text: String(r.e) }] : [], traps: [],
    refs: r.p ? [{ lesson: r.l, page: r.p, file: r.l, title: r.t || '' }] : [], hint: r.t ? `相关课件：${r.l} p.${r.p} · ${r.t}` : '回想这一章的核心定义', keys: [],
    src: r.s, ...(r.img ? { img: r.img } : {}), ...(r.p ? { slide: `slide-pages/${r.l}/page-${String(r.p).padStart(3, '0')}.webp` } : {}), ...(r.v ? { verified: true } : {}),
  })
}
for (const q of PRACTICE_DATA) add({ id: q.i, s: q.s, l: q.l, p: q.p, t: q.t, q: q.q, qz: q.qz, o: q.o, oz: q.oz, a: q.a, e: q.e, img: q.img, v: q.v })
for (const q of DSFB_EXTRA_QUESTIONS) add({ id: q.id, s: 'exam-style', l: q.lessonId, p: q.lessonPage, t: q.lessonPageTitle, q: q.question, qz: q.questionZh, o: q.options, oz: q.optionZh, a: q.answer, e: q.explanation })
const ids = new Set(); for (const q of out) { if (ids.has(q.id)) q.id += '-x'; ids.add(q.id) }
fs.writeFileSync(path.join(__dirname, '../src/data/questions.json'), JSON.stringify(out))
const by = {}; out.forEach(q => by[q.chapter] = (by[q.chapter] || 0) + 1)
console.log('questions', out.length, stats, by, 'opts', [...new Set(out.map(q => q.options.length))])
