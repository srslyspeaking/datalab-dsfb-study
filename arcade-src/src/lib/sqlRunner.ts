import initSqlJs, { type Database } from 'sql.js'
import { SQL } from './data'

let dbP: Promise<Database> | null = null
// One in-memory SQLite database per page load; the wasm file sits next to index.html.
export function getDb(): Promise<Database> {
  dbP = dbP || initSqlJs({ locateFile: f => `${import.meta.env.BASE_URL}${f}` }).then(S => { const db = new S.Database(); db.exec(SQL.schema); db.exec(SQL.seed); return db })
  return dbP
}
export interface Result { columns: string[]; rows: (string | number | null)[][] }
export async function run(sql: string): Promise<Result> {
  const db = await getDb()
  db.exec('SAVEPOINT play')
  try {
    const r = db.exec(sql)
    const last = r[r.length - 1]
    return last ? { columns: last.columns, rows: last.values as Result['rows'] } : { columns: [], rows: [] }
  } finally { db.exec('ROLLBACK TO play'); db.exec('RELEASE play') }
}
const norm = (v: unknown) => v === null ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v)
export function compare(exp: Result, act: Result, ordered: boolean) {
  const key = (r: unknown[]) => r.map(norm).join('\u241F')
  if (exp.columns.length !== act.columns.length) return { ok: false, reason: `列数不同：应该是 ${exp.columns.length} 列，你的结果有 ${act.columns.length} 列。`, missing: exp.rows.map(key), extra: [] as string[] }
  const e = exp.rows.map(key), a = act.rows.map(key)
  if (ordered) { const ok = e.length === a.length && e.every((x, i) => x === a[i]); if (ok) return { ok, reason: '', missing: [], extra: [] } }
  const bag = new Map<string, number>(); e.forEach(x => bag.set(x, (bag.get(x) || 0) + 1))
  const extra: string[] = []
  for (const x of a) { const n = bag.get(x) || 0; if (n) bag.set(x, n - 1); else extra.push(x) }
  const missing = [...bag.entries()].flatMap(([k, n]) => Array(n).fill(k))
  const sameSet = !missing.length && !extra.length
  return { ok: sameSet && !ordered, reason: sameSet && ordered ? '行都对，但顺序不对：这题要求排序。' : '', missing, extra }
}
