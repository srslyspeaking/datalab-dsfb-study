import qsRaw from '../data/questions.json'
import sqlRaw from '../data/sql.json'
import type { Question, SqlChallenge } from './types'

export const QUESTIONS = qsRaw as unknown as Question[]
export const QMAP: Record<string, Question> = Object.fromEntries(QUESTIONS.map(q => [q.id, q]))
export const SQL = sqlRaw as { schema: string; seed: string; challenges: SqlChallenge[] }
export const byStage = (s: string) => QUESTIONS.filter(q => q.stage === s)

export function shuffle<T>(a: T[]): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}
export const today = () => new Date().toISOString().slice(0, 10)
