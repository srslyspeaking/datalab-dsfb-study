import { STAGES } from './config'
import qsRaw from '../data/questions.json'
import sqlRaw from '../data/sql.json'
import type { Question, SqlChallenge } from './types'

const bank = qsRaw as unknown as Question[]
// Random order separates follow-up questions from their shared setup.
// Use the setup from the original question without exposing its answer.
const setup = new Map([
  ['c07-11','c07-10'], ['c07-12','c07-10'],
  ['c17-27','c17-26'], ['c17-28','c17-26'],
])
export const QUESTIONS = bank.map(q=>{
  if(q.id==='z7-5')return {...q,q:q.q.replace('同上数据','产品 0178 的价格为 NULL、16.99、17.99、16.99、18.00')}
  const id=setup.get(q.id)
  if(!id)return q
  const source=bank.find(item=>item.id===id)
  if(!source)return q
  const intro=source.q.split('. ')[0]
  const chinese=source.zh?.split('。')[0]
  return { ...q,
    q:intro+'. '+q.q.replace(/^Same (data|table)\. /,'').replace('on the same table','on SALESTABLE'),
    zh:chinese&&q.zh?chinese+'。'+q.zh.replace(/^(同样的数据|同一张表上?)，/,''):q.zh
  }
})
export const QMAP: Record<string, Question> = Object.fromEntries(QUESTIONS.map(q => [q.id, q]))
export const SQL = sqlRaw as { schema: string; seed: string; challenges: SqlChallenge[] }
export const byStage = (s: string) => QUESTIONS.filter(q => q.stage === s)

export function shuffle<T>(a: T[]): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}
export const today = () => new Date().toISOString().slice(0, 10)

export const ORDERED = STAGES.flatMap(s=>s.chapters.flatMap(ch=>QUESTIONS.filter(q=>q.stage===s.id && q.chapter===ch)))
