import { supplyContext } from './courseContext'
import { STAGES } from './config'
import qsRaw from '../data/questions.json'
import type { Question } from './types'

export const QUESTIONS = (qsRaw as unknown as Question[]).map(supplyContext)
export const QMAP: Record<string, Question> = Object.fromEntries(QUESTIONS.map(q => [q.id, q]))
export const byStage = (s: string) => QUESTIONS.filter(q => q.stage === s)

export function shuffle<T>(a: T[]): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}
export const today = () => new Date().toISOString().slice(0, 10)

// Exam rows interleave lessons. Keep file order within each lesson.
export const ORDERED = STAGES.flatMap(s=>s.chapters.flatMap(ch=>QUESTIONS.filter(q=>q.stage===s.id && q.chapter===ch)))
