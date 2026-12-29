import { useStore, CHP_MAX } from './store'
import { pickFood } from './themes'
import { useCallback, useState } from 'react'

export type BattleKind = 'pose' | 'attack' | 'crit' | 'counter' | 'ko' | 'taunt' | 'spawn'
export interface BattleEvent { id: number; kind: BattleKind; text?: string; reward?: { gold:number; heal:number; heart:boolean; food?:string } }
export interface BattleState {
  heroHp: number; heroMax: number
  foeTier?: 1|2|3
  foeHp: number; foeMax: number; tier: 1 | 2 | 3
  combo: number; kos: number; event: BattleEvent
}
const TAUNTS = ['审题漏条件！', '概念混淆！', '推导漏步！', '边界算错！', '再看一眼题干！']

export function useBattle(init: Partial<BattleState> = {}) {
  const {grantHit,save}=useStore()
  const [s, setS] = useState<BattleState>(()=>({
    heroHp:5,heroMax:5,foeHp:800,foeMax:800,tier:1,combo:0,kos:0,...init,
    foeTier:init.foeTier??init.tier??1,event:{id:0,kind:'spawn'}
  }))
  const ev = (p: BattleState, kind: BattleKind, text?: string): BattleEvent => ({ id: p.event.id + 1, kind, text })
  return {
    s,
    reset: useCallback((v: Partial<BattleState>) => setS(p => ({ ...p, combo: 0, kos: 0, ...v, foeTier:v.foeTier??v.tier??p.tier, event: ev(p, 'spawn') })), []),
    set: useCallback((v: Partial<BattleState>) => setS(p => ({ ...p, ...v })), []),
    // Difficulty affects rewards immediately. The pet keeps its identity,
    // size and animation until its own health reaches zero.
    setTier: useCallback((tier: 1 | 2 | 3) => setS(p => p.tier === tier ? p : { ...p, tier }), []),
    // a correct answer: the hero attacks. dmg is taken off the foe bar; every pair in a streak casts a special
    hit: useCallback((dmg:number,combo:number,shown?:number)=>{
      const ko=s.foeHp<=dmg
      const gold=[0,5,8,12][s.tier]*(combo>=5?2:1)+(ko?[0,30,60,150][s.tier]:0)
      const heal=Math.max(0,Math.min(CHP_MAX-(save.chp??CHP_MAX),6+(combo>=3?12:0)+(ko?[0,20,35,CHP_MAX][s.tier]:0)))
      const food=ko||combo>0&&combo%3===0?pickFood(s.tier).id:undefined
      const heart=grantHit(gold,heal,food)
      const reward={gold,heal,food,heart}
      setS(p=>{
        const foeHp=Math.max(0,p.foeHp-dmg),crit=combo>0&&combo%2===0
        const base=ev(p,foeHp<=0?'ko':crit?'crit':'attack',`${crit?'大招 · ':''}-${shown??dmg}`)
        return {...p,foeHp,combo,event:{...base,reward}}
      })
    },[s.foeHp,s.tier,grantHit,save.chp]),
    // a wrong answer or a time-out: the foe strikes back
    counter: useCallback((heroHp?: number, text?: string) => setS(p => ({ ...p, combo: 0, heroHp: heroHp ?? Math.max(0, p.heroHp - 1), event: ev(p, 'counter', text || TAUNTS[Math.floor(Math.random() * TAUNTS.length)]) })), []),
    taunt: useCallback((text: string) => setS(p => ({ ...p, event: ev(p, 'taunt', text) })), []),
    ko: useCallback(() => setS(p => ({ ...p, foeHp: 0, event: ev(p, 'ko', 'K.O.') })), []),
    respawn: useCallback((foeMax: number, tier: 1 | 2 | 3) => setS(p => ({ ...p, foeHp: foeMax, foeMax, tier, foeTier:tier, kos: p.kos + 1, event: ev(p, 'spawn') })), []),
  }
}
