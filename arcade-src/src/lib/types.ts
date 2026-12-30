export type Origin = 'past_exam' | 'generated'
export type Kind = 'exam_style' | 'concept_check' | 'exercise_variant' | 'slide_exercise'
export interface Option { text: string; note: string; zh?: string }
export interface Step { label: string; text: string }
export interface Ref { lesson: string; page: number; file: string; title: string }
export interface Question {
  id: string; stage: string; chapter: string; type: 'mcq'; difficulty: 1 | 2 | 3
  origin: Origin; kind: Kind; source_file: string; source_page: number | null
  q: string; zh?: string; img?: string; slide?: string; verified?: boolean; options: Option[]; answer: number; oneLine: string
  steps: Step[]; traps: string[]; refs: Ref[]; hint: string; keys: string[]
}
export interface SqlChallenge {
  id: string; page: number; chapter: string; difficulty: 1 | 2 | 3; title: string
  prompt: string; solution: string; ordered: boolean; hint: string; trap: string; keys: string[]
}
export type ErrorTag = 'misread' | 'confused' | 'skipped_step' | 'edge_case' | 'negation' | 'term' | 'forgot' | 'wrong_tool' | 'formula' | 'arith' | 'distractor' | 'two_left' | 'changed' | 'guess' | 'rushed' | 'careless'
export interface GraveEntry { qid: string; tag: ErrorTag; level: number; due: number; misses: number; since: number }
export interface QStat { seen: number; correct: number; wrong: number; last: 0 | 1; at: number }
export interface BossRun { at: number; score20: number; raw: number; correct: number; wrong: number; skipped: number; minutes: number }
export interface Save {
  v: 1
  score: number; combo: number; bestCombo: number
  hp: { day: string; value: number }
  coins: string[]
  sound: boolean; crt: boolean; theme: 'night' | 'paper'; fx: 'full' | 'lite' | 'off'
  stats: Record<string, QStat>
  favorites: string[]
  graveyard: Record<string, GraveEntry>
  sqlSolved: Record<string, number>
  best: Record<string, number>
  bossRuns: BossRun[]
  hero: string; weapon: string; weaponColors?: Record<string,string>; skyArmor?: boolean; scene: string   // scene: 'chapter' | 'shuffle' | a theme id
  pantry: Record<string, number>               // food rewards collected in fights
  notes: Record<string, { text: string; at: number }>   // the user's own notes per question
  gold: number; chp: number; shield: number    // battle gold, battle HP (0–100), shield layers (0–3)
  practiceRounds?: Record<string,number>
  run?: PracticeRun | null                      // the practice run in progress, so a refresh or another device picks it up
  lastPath?: string                             // last page visited, opened again when the site is opened without a page
}
export interface PracticeRun {
  ids: string[]; i: number; streak: number; correct: boolean[]; choices?: (number|null)[]
  filter: Record<string, string | number>; foeHp: number; foeMax: number; at: number
}
