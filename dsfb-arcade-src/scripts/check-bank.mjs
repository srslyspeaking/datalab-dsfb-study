// Validates src/data/questions.json and src/data/sql.json before a build.
import fs from 'node:fs'
const qs = JSON.parse(fs.readFileSync('src/data/questions.json', 'utf8'))
const sql = fs.existsSync('src/data/sql.json') ? JSON.parse(fs.readFileSync('src/data/sql.json', 'utf8')) : { challenges: [] }
const stages = new Set(['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'])
const errs = [], ids = new Set()
for (const q of qs) {
  const at = `question ${q.id}`
  if (!q.id || ids.has(q.id)) errs.push(`${at}: missing or duplicate id`); ids.add(q.id)
  if (!stages.has(q.stage)) errs.push(`${at}: stage must be S1–S7`)
  if (!['past_exam', 'generated'].includes(q.origin)) errs.push(`${at}: origin must be "past_exam" or "generated"`)
  if (!q.source_file) errs.push(`${at}: source_file is required`)
  if (!Array.isArray(q.options) || q.options.length < 2) errs.push(`${at}: needs at least 2 options`)
  if (!(q.answer >= 0 && q.answer < q.options.length)) errs.push(`${at}: answer index out of range`)
  if (![1, 2, 3].includes(q.difficulty)) errs.push(`${at}: difficulty must be 1, 2 or 3`)
  for (const k of ['q', 'oneLine']) if (typeof q[k] !== 'string' || !q[k]) errs.push(`${at}: ${k} is required`)
  for (const k of ['steps', 'traps', 'refs', 'keys']) if (!Array.isArray(q[k])) errs.push(`${at}: ${k} must be an array`)
}
for (const c of sql.challenges) if (!c.id || !c.solution || !c.prompt) errs.push(`sql ${c.id}: id, prompt and solution are required`)
if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
console.log(`bank ok: ${qs.length} questions (${qs.filter(q => q.origin === 'past_exam').length} past_exam), ${sql.challenges.length} SQL challenges`)
