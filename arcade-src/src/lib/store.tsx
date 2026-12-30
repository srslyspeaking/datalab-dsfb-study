import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ErrorTag, Save, BossRun } from './types'
import { RULES, STAGES } from './config'
import { byStage, today } from './data'
import { sfx, setMuted } from './sound'

const KEY = 'pdbm-arcade-v1'
// Device preferences are excluded by the site's cloud sync script.
const deviceTheme='pdbm-sync-local-pdbm-theme'
function preferredTheme():Save['theme'] {
  try {
    const t=localStorage.getItem(deviceTheme)
    if(t==='paper'||t==='night') return t
  } catch { /* use viewport */ }
  return matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)').matches?'night':'paper'
}
const fresh = (): Save => ({
  v: 1, score: 0, combo: 0, bestCombo: 0, hp: { day: today(), value: RULES.dailyHp }, coins: [],
  sound: true, crt: false, theme: preferredTheme(), fx: 'full', stats: {}, favorites: [], graveyard: {}, sqlSolved: {}, best: {}, bossRuns: [],
  hero: 'neon', weapon: 'own', scene: 'chapter', pantry: {}, notes: {}, gold: 0, chp: 100, shield: 0,
})
function restore(data: Partial<Save>): Save {
  try {
    if (!localStorage.getItem(deviceTheme) && (data.theme==='night'||data.theme==='paper'))
      localStorage.setItem(deviceTheme,data.theme)
  } catch { /* use viewport */ }
  return { ...fresh(), ...data, theme: preferredTheme(), crt: data.crt===true }
}
function load(): Save {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fresh()
    const s = restore(JSON.parse(raw))
    if (s.hp.day !== today()) s.hp = { day: today(), value: RULES.dailyHp }
    return s
  } catch { return fresh() }
}

export const multiplierOf = (combo: number) => Math.min(RULES.maxMultiplier, 1 + Math.floor(combo / RULES.comboEvery))

export function masteryOf(s: Save, stage: string) {
  const qs = byStage(stage)
  if (!qs.length) return 0
  return qs.filter(q => s.stats[q.id]?.last === 1).length / qs.length
}
export function accuracyOf(s: Save, stage: string) {
  let c = 0, w = 0
  for (const q of byStage(stage)) { const st = s.stats[q.id]; if (st) { c += st.correct; w += st.wrong } }
  return c + w ? c / (c + w) : null
}
export function weakestStage(s: Save): string | null {
  let best: string | null = null, low = 2
  for (const st of STAGES) {
    const a = accuracyOf(s, st.id); const tries = byStage(st.id).reduce((n, q) => n + (s.stats[q.id]?.seen || 0), 0)
    if (a !== null && tries >= 5 && a < low) { low = a; best = st.id }
  }
  return best
}

interface Ctx {
  save: Save
  record: (qid: string, correct: boolean, opt?: { hinted?: boolean; points?: boolean; combo?: boolean; hp?: boolean }) => { gained: number; mult: number }
  bury: (qid: string, tag: ErrorTag) => void
  revive: (qid: string, correct: boolean) => void
  toggleCrt: () => void
  toggleSound: () => void
  setTheme: (t: Save['theme']) => void
  setFx: (f: Save['fx']) => void
  toggleFav: (qid: string) => void
  solveSql: (id: string) => void
  setBest: (k: string, v: number) => void
  addBoss: (r: BossRun) => void
  addScore: (n: number) => void
  setLook: (l: Partial<Pick<Save, 'hero' | 'weapon' | 'weaponColors' | 'skyArmor' | 'scene'>>) => void
  grantHit: (gold:number,heal:number,food?:string)=>boolean
  addFood: (id: string) => void
  setNote: (qid: string, text: string) => void
  addGold: (n: number) => void
  setChp: (v: number | ((v: number) => number)) => void
  buy: (item: ShopItem) => boolean
  setRunState: (r: Save['run'], restartRound?:string) => void
  setLastPath: (p: string) => void
  importSave: (s: Save) => void
  reset: () => void
}
export type ShopItem = 'potion' | 'elixir' | 'shield'
export const SHOP: Record<ShopItem, { zh: string; cost: number; icon: string; desc: string }> = {
  potion: { zh: '治疗药水', cost: 30, icon: '🧪', desc: '战斗 HP +40' },
  elixir: { zh: '满血药剂', cost: 80, icon: '❤️', desc: '战斗 HP 回满，并补 1 颗今日心' },
  shield: { zh: '容错护盾', cost: 60, icon: '🛡️', desc: '下次答错：不扣今日心，也挡住怪物一次反击（最多 3 层）' },
}
export const CHP_MAX = 100
const C = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<Save>(load)
  const ref = useRef(save); ref.current = save
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({...save,theme:undefined})) } catch { /* storage may be unavailable */ } }, [save])
  const previousNotes=useRef(save.notes)
  // The shared client merges notes per question and handles offline retries.
  useEffect(()=>{
    if(previousNotes.current===save.notes) return
    previousNotes.current=save.notes
    const api=window.PDBMSync
    if(!api?.status().connected) return
    const id=setTimeout(()=>{if(api.status().connected) void api.sync()},1100)
    return ()=>clearTimeout(id)
  },[save.notes])
  useEffect(() => { setMuted(!save.sound) }, [save.sound])
  // the cloud brought newer progress: read it again from storage (cloud-sync.js already wrote it there)
  useEffect(() => { const f = () => setSave(load()); window.addEventListener('pdbm-sync-remote', f); return () => window.removeEventListener('pdbm-sync-remote', f) }, [])
  useEffect(() => { document.documentElement.dataset.crt = save.crt ? 'on' : 'off' }, [save.crt])
  useEffect(() => { document.documentElement.dataset.theme = save.theme }, [save.theme])

  const update = useCallback((f: (s: Save) => Save) => setSave(s => {
    const n = f(s)
    // stage coins
    const coins = STAGES.filter(st => masteryOf(n, st.id) >= RULES.masteryForCoin).map(st => st.id)
    if (coins.length > n.coins.length) sfx('coin')
    return { ...n, coins }
  }), [])

  const record: Ctx['record'] = useCallback((qid, correct, opt = {}) => {
    const s = ref.current
    const useCombo = opt.combo !== false
    const combo = correct ? s.combo + 1 : 0
    const mult = multiplierOf(useCombo ? combo : 0)
    const hpLeft = s.hp.day === today() ? s.hp.value : RULES.dailyHp
    // a shield takes the hit for a wrong answer: no heart lost, and the arena shows the block
    const shielded = !correct && opt.hp !== false && (s.shield || 0) > 0
    if (shielded) window.dispatchEvent(new CustomEvent('pdbm-shield'))
    const earns = opt.points !== false && hpLeft > 0
    const gained = correct && earns ? Math.round(RULES.pointsPerCorrect * mult * (opt.hinted ? RULES.hintCost : 1)) : 0
    update(p => {
      const st = p.stats[qid] || { seen: 0, correct: 0, wrong: 0, last: 0, at: 0 }
      const hp = p.hp.day === today() ? p.hp : { day: today(), value: RULES.dailyHp }
      return {
        ...p,
        score: p.score + gained,
        combo: useCombo ? combo : p.combo,
        bestCombo: Math.max(p.bestCombo, useCombo ? combo : 0),
        hp: correct || opt.hp === false || shielded ? hp : { ...hp, value: Math.max(0, hp.value - 1) },
        shield: shielded ? Math.max(0, (p.shield || 0) - 1) : p.shield,
        stats: { ...p.stats, [qid]: { seen: st.seen + 1, correct: st.correct + (correct ? 1 : 0), wrong: st.wrong + (correct ? 0 : 1), last: correct ? 1 : 0, at: Date.now() } },
      }
    })
    sfx(correct ? (combo > 1 && combo % RULES.comboEvery === 0 ? 'combo' : 'right') : 'wrong')
    return { gained, mult }
  }, [update])

  const bury: Ctx['bury'] = useCallback((qid, tag) => update(p => {
    const g = p.graveyard[qid]
    return { ...p, graveyard: { ...p.graveyard, [qid]: { qid, tag, level: 0, due: Date.now() + RULES.graveIntervalsMin[0] * 60000, misses: (g?.misses || 0) + 1, since: g?.since || Date.now() } } }
  }), [update])

  const revive: Ctx['revive'] = useCallback((qid, correct) => update(p => {
    const g = p.graveyard[qid]; if (!g) return p
    const gy = { ...p.graveyard }
    if (!correct) gy[qid] = { ...g, level: 0, misses: g.misses + 1, due: Date.now() + RULES.graveIntervalsMin[0] * 60000 }
    else if (g.level + 1 >= RULES.graveIntervalsMin.length) delete gy[qid]
    else gy[qid] = { ...g, level: g.level + 1, due: Date.now() + RULES.graveIntervalsMin[g.level + 1] * 60000 }
    return { ...p, graveyard: gy, score: p.score + (correct && !gy[qid] ? 200 : 0) }
  }), [update])

  const value = useMemo<Ctx>(() => ({
    save, record, bury, revive,
    toggleCrt: () => update(p => ({...p, crt: !p.crt})),
    toggleSound: () => update(p => ({ ...p, sound: !p.sound })),
    setTheme: t => {
      try { localStorage.setItem(deviceTheme,t) } catch { /* session only */ }
      update(p => ({ ...p, theme: t }))
    },
    setFx: f => update(p => ({ ...p, fx: f })),
    toggleFav: q => update(p => ({ ...p, favorites: p.favorites.includes(q) ? p.favorites.filter(x => x !== q) : [...p.favorites, q] })),
    solveSql: id => update(p => ({ ...p, sqlSolved: { ...p.sqlSolved, [id]: Date.now() }, score: p.score + (p.sqlSolved[id] ? 0 : 150) })),
    setBest: (k, v) => update(p => ({ ...p, best: { ...p.best, [k]: Math.max(p.best[k] || 0, v) } })),
    addBoss: r => update(p => ({ ...p, bossRuns: [r, ...p.bossRuns].slice(0, 30) })),
    addScore: n => update(p => ({ ...p, score: p.score + n })),
    setLook: l => update(p => ({ ...p, ...l })),
    // Persist the earned items once on submission. Animations can be skipped or interrupted.
    grantHit:(gold,heal,food)=>{
      const day=today(),hp=ref.current.hp
      update(p=>({...p,gold:(p.gold||0)+gold,
        chp:Math.min(CHP_MAX,(p.chp??CHP_MAX)+heal),
        hp:{day,value:Math.min(RULES.dailyHp,(p.hp.day===day?p.hp.value:RULES.dailyHp)+1)},
        pantry:food?{...p.pantry,[food]:(p.pantry[food]||0)+1}:p.pantry}))
      return hp.day===day && hp.value<RULES.dailyHp
    },
    addGold: n => update(p => ({ ...p, gold: Math.max(0, (p.gold || 0) + n) })),
    setChp: v => update(p => ({ ...p, chp: Math.max(0, Math.min(CHP_MAX, typeof v === 'function' ? v(p.chp ?? CHP_MAX) : v)) })),
    buy: item => {
      const s = ref.current, it = SHOP[item]
      if ((s.gold || 0) < it.cost) return false
      if (item === 'shield' && (s.shield || 0) >= 3) return false
      if (item === 'potion' && (s.chp ?? CHP_MAX) >= CHP_MAX) return false
      update(p => {
        const n = { ...p, gold: p.gold - it.cost }
        if (item === 'potion') n.chp = Math.min(CHP_MAX, (p.chp ?? CHP_MAX) + 40)
        if (item === 'elixir') { n.chp = CHP_MAX; const hp = p.hp.day === today() ? p.hp : { day: today(), value: RULES.dailyHp }; n.hp = { ...hp, value: Math.min(RULES.dailyHp, hp.value + 1) } }
        if (item === 'shield') n.shield = Math.min(3, (p.shield || 0) + 1)
        return n
      })
      sfx('coin'); return true
    },
    setRunState: (r, restartRound) => update(p => ({
      ...p, run:r, ...(restartRound && r ? {practiceRounds:{...p.practiceRounds,[restartRound]:r.at}} : {})
    })),
    setLastPath: lp => update(p => p.lastPath === lp ? p : { ...p, lastPath: lp }),
    setNote: (qid, text) => update(p => { const notes = { ...p.notes }; if (text.trim()) notes[qid] = { text, at: Date.now() }; else delete notes[qid]; return { ...p, notes } }),
    addFood: id => update(p => ({ ...p, pantry: { ...p.pantry, [id]: (p.pantry[id] || 0) + 1 } })),
    importSave: s => update(() => restore({ ...s, v: 1 })),
    reset: () => update(() => fresh()),
  }), [save, record, bury, revive, update])
  return <C.Provider value={value}>{children}</C.Provider>
}
export const useStore = () => { const c = useContext(C); if (!c) throw new Error('no store'); return c }
