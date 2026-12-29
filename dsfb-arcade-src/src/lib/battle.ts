import { useCallback, useState } from 'react'

export type BattleKind = 'pose' | 'attack' | 'crit' | 'counter' | 'ko' | 'taunt' | 'spawn'
export interface BattleEvent { id: number; kind: BattleKind; text?: string }
export interface BattleState {
  heroHp: number; heroMax: number
  foeHp: number; foeMax: number; tier: 1 | 2 | 3
  combo: number; kos: number; event: BattleEvent
}
const TAUNTS = ['审题漏条件！', '概念混淆！', '推导漏步！', '边界算错！', '再看一眼题干！']

export function useBattle(init: Partial<BattleState> = {}) {
  const [s, setS] = useState<BattleState>({ heroHp: 5, heroMax: 5, foeHp: 100, foeMax: 100, tier: 1, combo: 0, kos: 0, event: { id: 0, kind: 'spawn' }, ...init })
  const ev = (p: BattleState, kind: BattleKind, text?: string): BattleEvent => ({ id: p.event.id + 1, kind, text })
  return {
    s,
    reset: useCallback((v: Partial<BattleState>) => setS(p => ({ ...p, combo: 0, kos: 0, ...v, event: ev(p, 'spawn') })), []),
    set: useCallback((v: Partial<BattleState>) => setS(p => ({ ...p, ...v })), []),
    setTier: useCallback((tier: 1 | 2 | 3) => setS(p => p.tier === tier ? p : { ...p, tier, event: ev(p, 'spawn') }), []),
    // a correct answer: the hero attacks. dmg is taken off the foe bar; every pair in a streak casts a special
    hit: useCallback((dmg: number, combo: number, shown?: number) => setS(p => {
      const foeHp = Math.max(0, p.foeHp - dmg), crit = combo > 0 && combo % 2 === 0
      return { ...p, foeHp, combo, event: ev(p, foeHp <= 0 ? 'ko' : crit ? 'crit' : 'attack', `${crit ? '大招 · ' : ''}-${shown ?? dmg}`) }
    }), []),
    // a wrong answer or a time-out: the foe strikes back
    counter: useCallback((heroHp?: number, text?: string) => setS(p => ({ ...p, combo: 0, heroHp: heroHp ?? Math.max(0, p.heroHp - 1), event: ev(p, 'counter', text || TAUNTS[Math.floor(Math.random() * TAUNTS.length)]) })), []),
    taunt: useCallback((text: string) => setS(p => ({ ...p, event: ev(p, 'taunt', text) })), []),
    ko: useCallback(() => setS(p => ({ ...p, foeHp: 0, event: ev(p, 'ko', 'K.O.') })), []),
    respawn: useCallback((foeMax: number, tier: 1 | 2 | 3) => setS(p => ({ ...p, foeHp: foeMax, foeMax, tier, kos: p.kos + 1, event: ev(p, 'spawn') })), []),
  }
}
