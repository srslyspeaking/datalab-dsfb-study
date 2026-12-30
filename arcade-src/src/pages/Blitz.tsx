import { QuestionMedia } from '../components/QuestionMedia'
import { CopyQuestion } from '../components/CopySupport'
import { ArcadeReview } from '../components/ArcadeReview'
import { beginSet } from '../lib/score'
import { MathText } from '../components/MathText'
import { useHistory } from '../components/History'
import { useRound,useCheckpoint } from '../lib/round'
import { QMAP } from '../lib/data'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, useAnimationControls } from 'framer-motion'
import { ARCADE, STAGES } from '../lib/config'
import { QUESTIONS, shuffle } from '../lib/data'
import { useStore } from '../lib/store'
import { sfx } from '../lib/sound'
import { useCountdown } from '../lib/useTimer'
import { Float } from '../components/Float'
import { WrongTagger } from '../components/WrongTagger'
import { Arena } from '../components/Arena'
import { FightLayout } from '../components/FightLayout'
import { useBattle } from '../lib/battle'
const FOE_HP = 1600

const HOT = ['S3', 'S4', 'S5']
const multOf = (streak: number) => Math.min(4, 1 + Math.floor(streak / 3))

export default function Blitz() {
  const [params] = useSearchParams()
  const ck=useRound('blitz')
  const { record, addScore, setBest, save } = useStore()
  const [secs, setSecs] = useState(ck?.secs??+(params.get('t') || 90))
  const [scope, setScope] = useState(ck?.scope??'HOT')
  const [phase, setPhase] = useState<'menu' | 'play' | 'end'>(ck || params.get('auto') ? 'play' : 'menu')
  const [deck, setDeck] = useState(() => ck?.ids.map(id=>QMAP[id])??shuffle(QUESTIONS.filter(q => q.difficulty <= 2 && HOT.includes(q.stage))))
  const [i, setI] = useState(ck?.i??0)
  const [picks,setPicks]=useState<(number|null)[]>(ck?.picks??[])
  const history=useHistory(deck,i,picks,true)
  const [pts, setPts] = useState(ck?.pts??0), [streak, setStreak] = useState(ck?.streak??0), [maxStreak, setMax] = useState(ck?.maxStreak??0)
  const [wrong, setWrong] = useState<string[]>(ck?.wrong??[]), [right, setRight] = useState(ck?.right??0)
  const [flash, setFlash] = useState<null | { pick: number }>(()=>ck?.stage==='judged'&&ck.pick!=null?{pick:ck.pick}:null)
  const [fx, setFx] = useState({ id: 0, text: '', color: '' })
  const shake = useAnimationControls()
  const battle = useBattle(ck?.battle??{ foeHp: FOE_HP, foeMax: FOE_HP, tier: 1 })

  const finish = useCallback(() => { setPhase('end'); sfx('over') }, [])
  const [left, setLeft] = useCountdown(secs, phase === 'play' && !history.viewing && !flash, finish, s => { if (s <= ARCADE.blitzWarnAt && s > 0) sfx('tick') },ck?.left)
  const ids=useMemo(()=>deck.map(q=>q.id),[deck])
  useCheckpoint('blitz',phase==='play',{picks,ids,i,pts,streak,maxStreak,wrong,right,left,secs,scope,
    stage:flash?'judged':undefined,pick:flash?.pick,battle:battle.s})

  const begin = () => {
    beginSet();history.reset();setPicks([]);setFlash(null)
    const pool = QUESTIONS.filter(q => q.difficulty <= 2 && (scope === 'ALL' || (scope === 'HOT' ? HOT.includes(q.stage) : q.stage === scope)))
    const d = shuffle(pool); setDeck(d); battle.reset({ foeHp: FOE_HP, foeMax: FOE_HP, heroHp: 5, heroMax: 5, tier: d[0]?.difficulty || 1 }); setI(0); setPts(0); setStreak(0); setMax(0); setWrong([]); setRight(0); setLeft(secs * 10); setPhase('play'); sfx('start')
  }
  useEffect(() => { if (params.get('auto')) sfx('start') }, [params])
  useEffect(() => { if (phase === 'end') { addScore(pts); setBest('blitz' + secs, pts) } }, [phase]) // eslint-disable-line

  const q = deck[i % deck.length]
  const answer = useCallback((pick: number) => {
    if (flash || phase !== 'play' || !q || pick<0 || pick>=q.options.length) return
    setPicks(p=>{const a=p.slice();a[i]=pick;return a})
    const ok = pick === q.answer
    record(q.id, ok, { points: false, combo: false })
    if (ok) {
      const s = streak + 1, m = multOf(s), g = 100 * m
      setStreak(s); setMax(x => Math.max(x, s)); setPts(p => p + g); setRight(r => r + 1)
      setFx(f => ({ id: f.id + 1, text: `+${g}${m > 1 ? ` COMBO x${m}` : ''}`, color: 'var(--green)' }))
      if (m > multOf(streak)) sfx('combo')
      battle.hit(g, s)

    } else {
      battle.counter(Math.max(0, 4 - wrong.length))
      setStreak(0); setWrong(w => w.includes(q.id) ? w : [...w, q.id]); setLeft(l => Math.max(1, l - ARCADE.blitzWrongPenalty * 10))
      setFx(f => ({ id: f.id + 1, text: `-${ARCADE.blitzWrongPenalty}s`, color: 'var(--red)' }))
      if (save.fx === 'full') shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: .3 } })
    }
    setFlash({ pick })
  }, [flash, phase, q, record, streak, setLeft, shake, battle, i, wrong.length, save.fx])

  const next=()=>{
    if(!flash||history.viewing)return
    if(battle.s.foeHp<=0)battle.respawn(FOE_HP,deck[(i+1)%deck.length]?.difficulty||1)
    setFlash(null);setI(i+1)
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if(e.repeat||e.isComposing||e.defaultPrevented||(e.target as HTMLElement)?.closest('textarea,input,select,[contenteditable],[role="separator"]'))return
      if(phase==='play'&&!flash&&!history.viewing&&['1','2','3','4'].includes(e.key))answer(+e.key-1)
      if(phase==='menu'&&e.key==='Enter'&&!(e.target as HTMLElement)?.closest('button,a'))begin()
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  })
  const warn = !flash && left <= ARCADE.blitzWarnAt * 10
  const best = save.best['blitz' + secs] || 0
  const scopes = useMemo(() => [['HOT', '高频：范式 + SQL + 事务'], ['ALL', '全部关卡'], ...STAGES.map(s => [s.id, `${s.code} ${s.title}`])], [])

  if (phase === 'menu') return (
    <section className="frame green p-6 grid gap-4">
      <h1 className="px text-[20px] text-[var(--green)] m-0">BLITZ DEFUSAL · 排雷冲刺</h1>
      <p className="m-0 text-[var(--muted)]">点选项或按 1–4 直接作答，不用确认。判题后计时暂停，可写笔记，按 Enter 继续。连对 3/6/9 题，倍率升到 x2/x3/x4；答错扣 {ARCADE.blitzWrongPenalty} 秒，倍率归零。</p>
      <div className="flex gap-3 flex-wrap">{ARCADE.blitzSeconds.map(s => <button key={s} className={`btn ${secs === s ? 'cyan' : ''}`} onClick={() => setSecs(s)}>{s === 90 ? '90 秒' : '3 分钟'}</button>)}</div>
      <select value={scope} onChange={e => setScope(e.target.value)} className="bg-[var(--panel2)] text-[var(--text)] p-2 mono max-w-md" style={{ boxShadow: '0 0 0 2px var(--line)' }}>
        {scopes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      <button className="btn green justify-self-start" onClick={begin}>▶ START（Enter）</button>
    </section>
  )
  if (phase === 'end') return (
    <section className="frame cyan p-6 grid gap-4 text-center">
      <h1 className="px text-[23px] text-[var(--cyan)] m-0">TIME UP</h1>
      <div className="px text-[32px] text-[var(--amber)]">{pts}</div>
      <p className="m-0">答对 {right} · 答错 {wrong.length} · 最长连击 {maxStreak} · 本模式最高分 {Math.max(best, pts)}</p>
      <WrongTagger ids={wrong} onDone={() => setPhase('menu')} />
    </section>
  )
  return (
    <FightLayout questionId={q?.id} arena={<Arena s={battle.s} warn={warn} chapter={q?.chapter} note={`每只怪 ${FOE_HP} HP`} />}>
    {history.review??<motion.section animate={shake} className={`frame ${warn ? 'red' : 'green'} p-5 relative`}>
      <Float {...fx} />
      <div className="mb-3">{history.previous}</div>
      <div className="flex justify-between items-center gap-3 mb-3 flex-wrap">
        <span className="px text-[14px] text-[var(--amber)]">PTS {pts}</span>
        <span className="px text-[14px]" style={{ color: multOf(streak) > 1 ? 'var(--green)' : 'var(--muted)' }}>COMBO {streak} x{multOf(streak)}</span>
        <span className={`px text-[17px] ${warn ? 'text-[var(--red)] blink' : ''}`}>{(left / 10).toFixed(1)}s</span>
      </div>
      <div className={`bar ${warn ? 'warn' : ''} mb-5`}><i style={{ width: `${(left / (secs * 10)) * 100}%` }} /></div>
      {q && <>
        <CopyQuestion key={q.id} q={q}/>
        <h2 className="text-[17px] font-bold m-0 mb-4"><MathText text={q.q}/></h2>
      <QuestionMedia key={q.id} id={q.id}/>
        <div className="grid gap-3">{q.options.map((o, k) => {
          const cls = flash ? (k === q.answer ? 'right' : k === flash.pick ? 'wrong' : '') : ''
          return <button key={k} className={`opt ${cls}`} onClick={() => answer(k)} disabled={!!flash}><span className="key">{k + 1}</span><span><MathText text={o.text}/></span></button>
        })}</div>
        {flash&&<ArcadeReview key={i} q={q} choice={flash.pick} next={next}/>}
      </>}
    </motion.section>}
    </FightLayout>
  )
}
