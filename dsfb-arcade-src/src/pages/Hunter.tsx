import { beginSet } from '../lib/score'
import { MathText } from '../components/MathText'
import { SourceFigure } from '../components/SourceFigure'
import { useHistory } from '../components/History'
import { useRound,useCheckpoint } from '../lib/round'
import { QMAP } from '../lib/data'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { ARCADE } from '../lib/config'
import { QUESTIONS, shuffle } from '../lib/data'
import { useStore } from '../lib/store'
import { sfx } from '../lib/sound'
import type { Question } from '../lib/types'
import { useCountdown } from '../lib/useTimer'
import { Float } from '../components/Float'
import { WrongTagger } from '../components/WrongTagger'
import { Arena } from '../components/Arena'
import { FightLayout } from '../components/FightLayout'
import { useBattle } from '../lib/battle'

type Seg = { text: string; key?: string; word?: boolean }
const ascii = (s: string) => /^[\x00-\x7f]+$/.test(s)
// DSFB rows often have no author-supplied constraint labels. Match words actually in the stem.
const pattern=/\b(?:at least|at most|more than|less than|only|not|never|except|always|every|all|true|false|incorrect|correct|best|worst|maximum|minimum|highest|lowest|first|last|most|least|same|different|before|after|without|given|expected|absolute|mean|average|positive|negative|training|test|validation|binary|linear|logistic|regression|probability|threshold|cost|loss|fraud|prediction|PD|LGD|EAD|AUC|ROC|precision|recall|[0-9]+(?:\.[0-9]+)?)\b|至少|至多|不超过|小于|大于|低于|高于|不能|不适合|不正确|错误|正确|只有|仅有|所有|最符合|最大|最小|最高|最低|平均|违约|概率|损失|成本|风险|阈值|欺诈|预测|分类|训练集|测试集|验证集|正例|负例|样本|准确率|召回率|[0-9]+(?:\.[0-9]+)?%/gi
function keysFor(q:Question){
  if(q.keys.length>=2)return q.keys
  return [...new Set((q.q.match(pattern)||[]).map(k=>k.toLowerCase()))].slice(0,4)
}
function segment(q: Question): { segs: Seg[]; need: string[] } {
  const text = q.q, spans: [number, number, string][] = []
  for (const k of keysFor(q)) {
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = ascii(k) && !k.endsWith('%') ? new RegExp(`(^|[^A-Za-z0-9_])(${esc})(?![A-Za-z0-9_])`, 'g' + (k === k.toUpperCase() ? '' : 'i')) : new RegExp(`()(${esc})`, 'g')
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) { const s = m.index + m[1].length; spans.push([s, s + m[2].length, k.toLowerCase()]) }
  }
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const keep: typeof spans = []
  for (const s of spans) if (!keep.length || s[0] >= keep[keep.length - 1][1]) keep.push(s)
  const segs: Seg[] = []; let pos = 0
  const seg = new Intl.Segmenter('zh', { granularity: 'word' })
  const plain = (t: string) => { for (const p of seg.segment(t)) segs.push({ text: p.segment, word: !!p.isWordLike }) }
  for (const [s, e, k] of keep) { if (s > pos) plain(text.slice(pos, s)); segs.push({ text: text.slice(s, e), key: k }); pos = e }
  if (pos < text.length) plain(text.slice(pos))
  return { segs, need: [...new Set(keep.map(k => k[2]))] }
}

const eligible=QUESTIONS.filter(x=>keysFor(x).length>=2 && segment(x).need.length>=2)
export default function Hunter() {
  const ck=useRound('hunter')
  const { record, addScore, setBest, save } = useStore()
  const [phase, setPhase] = useState<'menu' | 'play' | 'end'>(ck?'play':'menu')
  const [deck, setDeck] = useState<Question[]>(()=>ck?.ids.map(id=>QMAP[id])??[])
  const [i, setI] = useState(ck?.i??0)
  const [found, setFound] = useState<string[]>(ck?.found??[])
  const [miss, setMiss] = useState<number | null>(null)
  const [stage, setStage] = useState<'find' | 'answer' | 'judged'>(ck?.stage??'find')
  const [pick, setPick] = useState<number | null>(ck?.pick??null)
  const [picks,setPicks]=useState<(number|null)[]>(ck?.picks??[])
  const history=useHistory(deck,i,picks,true)
  const [pts, setPts] = useState(ck?.pts??0), [wrong, setWrong] = useState<string[]>(ck?.wrong??[]), [right, setRight] = useState(ck?.right??0)
  const [fx, setFx] = useState({ id: 0, text: '', color: '' })
  const shake = useAnimationControls()
  const battle = useBattle(ck?.battle)
  const [streak, setStreak] = useState(ck?.streak??0)
  const q = deck[i]
  const { segs, need } = useMemo(() => q ? segment(q) : { segs: [], need: [] }, [q])

  const endRound = useCallback(() => { setPhase('end'); sfx('over') }, [])
  const [roundLeft, setRoundLeft] = useCountdown(ARCADE.hunterRoundSeconds, phase === 'play' && !history.viewing, endRound,undefined,ck?.left)
  const judgedRef = useRef(ck?.stage==='judged')
  const judge = useCallback((k: number | null) => {
    if (!q || judgedRef.current) return
    judgedRef.current = true
    setPicks(p=>{const a=p.slice();a[i]=k;return a})
    const ok = k === q.answer
    record(q.id, ok, { points: false, combo: false })
    setPick(k); setStage('judged')
    if (ok) { const st = streak + 1; setStreak(st); battle.hit(100, st, 100); setPts(p => p + 150); setRight(r => r + 1); setFx(f => ({ id: f.id + 1, text: '+150', color: 'var(--green)' })) }
    else { setStreak(0); battle.counter(Math.max(0, 4 - wrong.length), k === null ? '超时！' : undefined); setWrong(w => [...w, q.id]); if (save.fx === 'full') shake.start({ x: [0, -8, 8, 0], transition: { duration: .3 } }) }
  }, [i,q, record, shake, streak, battle, wrong.length, save.fx])
  const [findLeft, setFindLeft] = useCountdown(ARCADE.hunterFindSeconds, phase === 'play' && !history.viewing && stage === 'find', () => { setFound(need); setStage('answer'); setAnsLeft(ARCADE.hunterAnswerSeconds * 10) },undefined,ck?.findLeft)
  const [answerLeft, setAnsLeft] = useCountdown(ARCADE.hunterAnswerSeconds, phase === 'play' && !history.viewing && stage === 'answer', () => judge(null),undefined,ck?.answerLeft)
  useCheckpoint('hunter',phase==='play',{picks,ids:deck.map(q=>q.id),i,pts,streak,wrong,right,found,stage,pick,findLeft,answerLeft,left:roundLeft,battle:battle.s})
  const [ansLeftView, setAnsView] = useState(ck?.answerLeft??ARCADE.hunterAnswerSeconds * 10)
  useEffect(() => { if (history.viewing || stage !== 'answer') return; const t = setInterval(() => setAnsView(v => Math.max(0, v - 1)), 100); return () => clearInterval(t) }, [stage,history.viewing])

  const next = useCallback(() => {
    if (i + 1 >= deck.length) { endRound(); return }
    battle.setTier(deck[i + 1].difficulty)
    judgedRef.current = false
    setI(i + 1); setFound([]); setStage('find'); setPick(null); setFindLeft(ARCADE.hunterFindSeconds * 10); setAnsView(ARCADE.hunterAnswerSeconds * 10)
  }, [i, deck, endRound, setFindLeft, battle])

  const begin = () => {
    beginSet();history.reset();setPicks([])
    const d = shuffle(eligible).slice(0, 10); setDeck(d); setStreak(0)
    battle.reset({ foeMax: Math.max(800,d.length*100), foeHp: Math.max(800,d.length*100), heroHp: 5, heroMax: 5, tier: d[0].difficulty }); setI(0); setFound([]); setStage('find'); setPick(null)
    setPts(0); setWrong([]); setRight(0); setRoundLeft(ARCADE.hunterRoundSeconds * 10); setFindLeft(ARCADE.hunterFindSeconds * 10); judgedRef.current = false; setPhase('play'); sfx('start')
  }
  useEffect(() => { if (phase === 'end') { addScore(pts); setBest('hunter', pts) } }, [phase]) // eslint-disable-line

  const clickTok = (s: Seg, idx: number) => {
    if (stage !== 'find') return
    if (s.key) {
      if (found.includes(s.key)) return
      const f = [...found, s.key]; setFound(f); setPts(p => p + 50); sfx('right')
      setFx(x => ({ id: x.id + 1, text: '+50', color: 'var(--amber)' }))
      if (need.every(k => f.includes(k))) { setStage('answer'); setAnsLeft(ARCADE.hunterAnswerSeconds * 10); setAnsView(ARCADE.hunterAnswerSeconds * 10); sfx('combo') }
    } else if (s.word) {
      setMiss(idx); setTimeout(() => setMiss(null), 300); setFindLeft(l => Math.max(1, l - ARCADE.hunterMissPenalty * 10)); sfx('wrong')
      setFx(x => ({ id: x.id + 1, text: `-${ARCADE.hunterMissPenalty}s`, color: 'var(--red)' }))
      if (save.fx === 'full') shake.start({ x: [0, -5, 5, 0], transition: { duration: .2 } })
    }
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phase !== 'play' || history.viewing || (e.key==='Enter' && (e.target as HTMLElement)?.closest('button:not(.opt)'))) return
      if (stage === 'answer' && ['1', '2', '3', '4'].includes(e.key)) judge(+e.key - 1)
      else if (stage === 'judged' && e.key === 'Enter') next()
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  })

  if (phase === 'menu') return (
    <section className="frame amber p-6 grid gap-4">
      <h1 className="px text-[20px] text-[var(--amber)] m-0">CONSTRAINT HUNTER · 审题拆弹</h1>
      <p className="m-0 text-[var(--muted)]">每题先在 {ARCADE.hunterFindSeconds} 秒内点中题干里所有<b className="text-[var(--amber)]">关键条件与概念</b>（比如 NOT、at least、违约、阈值、题目中的数值）。点错普通词扣 {ARCADE.hunterMissPenalty} 秒。全部点中才解锁选项，然后有 {ARCADE.hunterAnswerSeconds} 秒作答。</p>
      <p className="m-0 text-[var(--muted)]">一局 {ARCADE.hunterRoundSeconds / 60} 分钟、最多 10 题。题库里能玩这个模式的题有 {eligible.length} 道。最高分 {save.best['hunter'] || 0}。</p>
      <button className="btn amber justify-self-start" onClick={begin}>▶ START</button>
    </section>
  )
  if (phase === 'end') return (
    <section className="frame cyan p-6 grid gap-4 text-center">
      <h1 className="px text-[23px] text-[var(--cyan)] m-0">ROUND OVER</h1>
      <div className="px text-[32px] text-[var(--amber)]">{pts}</div>
      <p className="m-0">答对 {right} · 答错/超时 {wrong.length}</p>
      <WrongTagger ids={wrong} onDone={() => setPhase('menu')} />
    </section>
  )
  const warn = (stage === 'find' && findLeft <= 50) || (stage === 'answer' && ansLeftView <= 50)
  return (
    <FightLayout questionId={q?.id} arena={<Arena s={battle.s} warn={warn} chapter={q?.chapter} note="命中一次扣 100 HP" />}>
    {history.review??<motion.section animate={shake} className="frame amber p-5 relative">
      <Float {...fx} />
      <div className="mb-3">{history.previous}</div>
      <div className="flex justify-between flex-wrap gap-3 mb-2">
        <span className="px text-[14px] text-[var(--amber)]">PTS {pts}</span>
        <span className="px text-[14px] text-[var(--muted)]">Q {i + 1}/{deck.length}</span>
        <span className="px text-[14px]">ROUND {(roundLeft / 10).toFixed(0)}s</span>
      </div>
      <div className="vt text-[14px] text-[var(--muted)]">{stage === 'find' ? `找约束词：${found.length}/${need.length} · ${(findLeft / 10).toFixed(1)}s` : stage === 'answer' ? `解锁！作答 ${(ansLeftView / 10).toFixed(1)}s（1–4）` : 'Enter 下一题'}</div>
      <div className={`bar ${stage === 'find' && findLeft < 60 ? 'warn' : ''} mb-4`}><i style={{ width: `${stage === 'find' ? findLeft / ARCADE.hunterFindSeconds * 10 : stage === 'answer' ? ansLeftView / ARCADE.hunterAnswerSeconds * 10 : 0}%` }} /></div>
      <h2 className="text-[18px] font-bold m-0 mb-5 leading-loose select-none">
        {stage!=='find'?<MathText text={q.q}/>:segs.map((s, k) => s.key || s.word
          ? <span key={k} onClick={() => clickTok(s, k)} className={`tok ${s.key && found.includes(s.key) ? 'hit' : ''} ${miss === k ? 'miss' : ''}`}>{s.text}</span>
          : <span key={k}>{s.text}</span>)}
      </h2>
      <SourceFigure q={q}/>
      <div className="grid gap-3">{q?.options.map((o, k) => {
        const cls = stage === 'judged' ? (k === q.answer ? 'right' : k === pick ? 'wrong' : '') : ''
        return <button key={k} className={`opt ${cls}`} disabled={stage !== 'answer'} onClick={() => judge(k)} style={{ filter: stage === 'find' ? 'blur(3px)' : 'none' }}><span className="key">{k + 1}</span><span><MathText text={o.text}/></span></button>
      })}</div>
      {stage === 'judged' && <div className="mt-4 grid gap-2"><p className="m-0 text-[var(--muted)] text-[14px]"><MathText text={q.oneLine}/></p><button className="btn cyan justify-self-start" onClick={next}>下一题 ENTER ▶</button></div>}
    </motion.section>}
    </FightLayout>
  )
}
