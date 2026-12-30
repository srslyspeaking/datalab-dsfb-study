import { beginSet } from '../lib/score'
import { practiceRound } from '../lib/practiceRound'
import { useHistory } from '../components/History'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CHAPTER_LABEL, KIND_LABEL, STAGES } from '../lib/config'
import { ORDERED as QUESTIONS, QMAP, shuffle } from '../lib/data'
import { useStore } from '../lib/store'
import type { Question } from '../lib/types'
import { QuestionCard, type Outcome } from '../components/QuestionCard'
import { Arena } from '../components/Arena'
import { FightLayout } from '../components/FightLayout'
import { useBattle } from '../lib/battle'

type Filter = { stage: string; kind: string; diff: string; origin: string; scope: string; order: string; n: number }

export default function Practice() {
  const [params,setParams] = useSearchParams()
  const { save, setRunState } = useStore()
  const [f, setF] = useState<Filter>({ stage: params.get('stage') || 'ALL', kind: 'ALL', diff: 'ALL', origin: 'ALL', scope: params.get('scope') || 'all', order: 'random', n: 10 })
  const [run, setRun] = useState<Question[] | null>(null)
  const [i, setI] = useState(0)
  const [log, setLog] = useState<Outcome[]>([])
  const battle = useBattle()
  const [streak, setStreak] = useState(0)
  const [ready, setReady] = useState(false)

  // resume the run in progress (after a refresh, or from another device): same questions, same order, same place,
  // with the newest version of each question; an answered question counts as done
  const restored = useRef(false)
  useEffect(() => {
    if (restored.current) return; restored.current = true
    const r = save.run
    if(!params.has('resume') && !params.has('stage') && !params.has('scope') && !params.has('new') && r && r.i<r.ids.length){
      setParams({resume:'1'},{replace:true});return
    }
    if (!r?.ids?.length || params.has('new') || (!params.has('resume') && r.i>=r.ids.length) || params.has('stage') || params.has('scope')) return
    const list = r.ids.map(id => QMAP[id]).filter(Boolean)
    if (!list.length) return
    const done = Math.min(list.length, r.i)
    setF(x => ({ ...x, ...(r.filter as Partial<Filter>) }))
    setRun(list); setI(done); setStreak(r.streak || 0)
    setLog(r.correct.map((c,k) => ({ correct: c, choice: r.choices?.[k]??(c?list[k]?.answer:null), hinted: false, mult: 1, gained: 0 })))
    battle.reset({ combo:r.streak, foeMax: r.foeMax, foeHp: r.foeHp, heroHp: save.hp.value, heroMax: 5, tier: list[Math.min(done,list.length-1)]?.difficulty||1, foeTier:list[0]?.difficulty||1 })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!restored.current) return
    if (!run) return
    setRunState({ ids: run.map(q => q.id), i, streak, correct: log.map(o => o.correct), choices:log.map(o=>o.choice), filter: f, foeHp: battle.s.foeHp, foeMax: battle.s.foeMax, at: Date.now() })
  }, [run, i, log, streak, battle.s.foeHp]) // eslint-disable-line react-hooks/exhaustive-deps

  const pool = useMemo(() => QUESTIONS.filter(q =>
    (f.stage === 'ALL' || q.stage === f.stage) && (f.kind === 'ALL' || q.kind === f.kind) && (f.diff === 'ALL' || String(q.difficulty) === f.diff) &&
    (f.origin === 'ALL' || q.origin === f.origin) &&
    (f.scope === 'all' || (f.scope === 'new' && !save.stats[q.id]) || (f.scope === 'wrong' && save.stats[q.id]?.last === 0) || (f.scope === 'fav' && save.favorites.includes(q.id)) || (f.scope === 'noted' && !!save.notes[q.id]))
  ), [f, save.stats, save.favorites, save.notes])

  const round = useMemo(()=>practiceRound(pool,save,f),[pool,save.stats,save.practiceRounds,f])
  const count = Math.min(f.n || round.available.length,round.available.length)
  const history=useHistory(run??[],i,log.map(o=>o.choice))
  const start = () => {
    if (!count) return
    const list = (f.order === 'random' ? shuffle(round.available) : round.available).slice(0,count)
    if(params.has('new') && save.run && save.run.i<save.run.ids.length && !confirm('开始新题组将替换当前专项进度，继续吗？'))return
    beginSet()
    history.reset()
    localStorage.removeItem("pdbm-card-practice")
    setRunState({ids:list.map(q=>q.id),i:0,correct:[],streak:0,filter:f,foeHp:Math.max(800,list.length*100),foeMax:Math.max(800,list.length*100),at:Date.now()},round.restart?round.key:undefined)
    if(params.toString()!=='resume=1') { setParams({resume:'1'},{replace:true}); return }
    setReady(false); setRun(list); setI(0); setLog([]); setStreak(0)
    battle.reset({ foeMax: Math.max(800,list.length*100), foeHp: Math.max(800,list.length*100), heroHp: save.hp.value, heroMax: 5, tier: list[0]?.difficulty || 1 })
  }
  const answered = (o: Outcome) => {
    setLog(l => [...l, o])
    if (o.correct) { const st = streak + 1; setStreak(st); battle.hit(100, st, 100) }
    else { setStreak(0); battle.counter(Math.max(0, save.hp.value - 1), 'MISS!') }
  }
  const next = () => {
    if (!run) return
    if (i + 1 < run.length) battle.setTier(run[i + 1].difficulty)
    setI(i + 1)
  }
  // 结算 lives in the bar above the card, away from 下一题: after the last question it lights up;
  // before that it settles early with only the answered questions
  const settle = () => {
    if (!run) return
    if (ready) return next()
    const n = log.length, left = run.length - n
    if (!n) { if (confirm('还一题都没答，直接结束这一局？')) { setRunState(null); setParams({new:'1'}, {replace:true}) }; return }
    if (!confirm(`还有 ${left} 题没做，现在就结算前 ${n} 题？没做的题不算错。`)) return
    setRun(run.slice(0, n)); setI(n)
  }
  const set = (k: keyof Filter) => (e: React.ChangeEvent<HTMLSelectElement>) => setF({ ...f, [k]: k === 'n' ? +e.target.value : e.target.value })
  const Sel = ({ k, label, opts }: { k: keyof Filter; label: string; opts: [string, string][] }) => (
    <label className="grid gap-1"><span className="px text-[12px] text-[var(--muted)]">{label}</span>
      <select value={String(f[k])} onChange={set(k)} className="bg-[var(--panel2)] text-[var(--text)] p-2 mono text-[14px]" style={{ boxShadow: '0 0 0 2px var(--line)' }}>
        {opts.map(([v, t]) => <option key={v} value={v} disabled={k==='origin' && v==='past_exam' && !QUESTIONS.some(q=>q.origin==='past_exam')}>{t}</option>)}</select></label>)

  if (run && i < run.length) return <FightLayout questionId={run[i].id} arena={<Arena s={battle.s} chapter={run[i].chapter} note={`命中一次扣 100 HP`} />}>
    <div className="practiceActions flex flex-wrap items-center gap-3 mb-3 vt text-[14px] text-[var(--muted)]">
      {!history.viewing&&history.previous}
      <span><span className="repeatChapter">{CHAPTER_LABEL[run[i].chapter]} · </span>自动保存</span>
      <button className="btn sm ml-auto" onClick={()=>setParams({new:'1'})}>换题组</button>
      <button className={`btn sm ${ready ? 'green animate-pulse' : ''}`} onClick={settle} title={ready ? '查看本轮结果' : '提前结算已答的题'}>结束练习{ready ? ' ▶' : ''}</button>
    </div>
    {history.review??<QuestionCard key={i} bookmark="pdbm-card-practice" completed={log[i]?.correct} q={run[i]} index={i} total={run.length} onAnswered={answered} onTag={battle.taunt} onNext={next} onSettleReady={setReady} />}
  </FightLayout>
  if (run) {
    const c = log.filter(o => o.correct).length
    return <div className="grid gap-5">{save.fx !== 'off' && <Arena s={battle.s} chapter={run[run.length - 1]?.chapter} note="全部答完" />}<section className="frame green p-6 text-center">
      <h2 className="px text-[23px] text-[var(--green)]">STAGE CLEAR</h2>
      <p className="px text-[17px]">{c} / {run.length} 正确</p>
      <p className="text-[var(--muted)]">答错的题都进了复活队列，按间隔重复再挑战。</p>
      <div className="flex justify-center gap-3 mt-4"><button className="btn cyan" disabled={!pool.length} onClick={start}>{round.restart ? "开启下一轮" : count ? "继续练习 · 剩余 "+round.available.length+" 题" : "暂无更多题目"}</button><button className="btn" onClick={() => { setRunState(null); setParams({new:'1'}, {replace:true}) }}>换筛选条件</button></div>
    </section></div>
  }
  return (
    <section className="practiceSetup">
      <div className="kicker">Practice / {f.stage==='ALL' ? 'All' : f.stage}</div>
      <h1>专项练习</h1>
      {save.run && save.run.i<save.run.ids.length && <button className="btn sm mb-4" onClick={()=>setParams({resume:'1'})}>继续原题组 · 第 {save.run.i+1} 题</button>}
      <div className="practiceForm">
        <div className="setupGrid">
        <Sel k="stage" label="章节" opts={[['ALL', '全部章节'], ...STAGES.map(s => [s.id, `${s.code} ${s.title}`] as [string, string])]} />
        <Sel k="n" label="题数" opts={[['10', '10 题'], ['15', '15 题'], ['30', '30 题'], ['0', '全部']]} />
        <Sel k="order" label="顺序" opts={[['random', '随机'], ['seq', '按章节顺序']]} />
        </div>
        <details className="filters">
          <summary>更多筛选 <small>{[f.kind!=='ALL',f.diff!=='ALL',f.origin!=='ALL',f.scope!=='all'].filter(Boolean).length||'题型、来源、难度'}</small></summary>
          <div className="filterGrid">
        <Sel k="kind" label="题型" opts={[['ALL', '全部题型'], ...Object.entries(KIND_LABEL)]} />
        <Sel k="diff" label="难度" opts={[['ALL', '全部难度'], ['1', '★ 概念'], ['2', '★★ 标准'], ['3', '★★★ BOSS']]} />
        <Sel k="origin" label="来源" opts={[['ALL', '全部'], ['past_exam', '往年真题'], ['generated', '生成题']]} />
        <Sel k="scope" label="范围" opts={[['all', '所有题'], ['new', '没做过的'], ['wrong', '上次做错的'], ['fav', '道具箱（收藏）'], ['noted', '写过笔记的']]} />

          </div>
        </details>
        <div className="setupActions"><span>{round.restart ? "本轮已完成" : "本轮还剩 "+round.available.length+" / "+round.total+" 题"}{count>0 && " · 本组 "+count+" 题"}</span><button className="btn cyan" disabled={!pool.length} onClick={start}>{round.restart?"开启下一轮":"开始练习"} <span aria-hidden="true">→</span></button></div>
      </div>
      {f.origin === 'past_exam' && !pool.length && <p className="text-[var(--amber)] mt-4">当前条件没有匹配的往年真题，请更换筛选条件。</p>}
      <details className="mt-6"><summary className="px text-[13px] text-[var(--muted)] cursor-pointer">题量与快捷键</summary>
        <p>1–4 选择 · Enter 确认或下一题 · H 提示 · F 收藏 · 5–8 标错因</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 text-[14px]">
          {Object.entries(CHAPTER_LABEL).map(([k, v]) => <div key={k}>{v}：{QUESTIONS.filter(q => q.chapter === k).length}</div>)}
        </div></details>
    </section>
  )
}
