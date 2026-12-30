import { QuestionMedia } from '../components/QuestionMedia'
import { CopyQuestion } from '../components/CopySupport'
import { NoteBox } from '../components/NoteBox'
import { beginSet } from '../lib/score'
import { MathText } from '../components/MathText'
import { Arena } from '../components/Arena'
import { FightLayout } from '../components/FightLayout'
import { useBattle } from '../lib/battle'
import { useRound,useCheckpoint } from '../lib/round'
import { QMAP } from '../lib/data'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ARCADE, STAGES } from '../lib/config'
import { QUESTIONS, shuffle } from '../lib/data'
import { useStore } from '../lib/store'
import { sfx } from '../lib/sound'
import type { Question } from '../lib/types'
import { useCountdown } from '../lib/useTimer'
import { WrongTagger } from '../components/WrongTagger'

const L = 'ABCD'
function buildExam(n: number): Question[] {
  const pool = QUESTIONS.filter(q => q.kind !== 'concept_check')
  const sizes = STAGES.map(s => pool.filter(q => q.stage === s.id).length), total = sizes.reduce((a, b) => a + b, 0)
  const raw = sizes.map(s => (s / total) * n), alloc = raw.map(Math.floor)
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).slice(0, n - alloc.reduce((a, b) => a + b, 0)).forEach(([, i]) => alloc[i]++)
  return STAGES.flatMap((s, i) => shuffle(pool.filter(q => q.stage === s.id)).slice(0, alloc[i]))
}
type Cat = 'over' | 'snap' | 'safe' | 'slow' | 'miss' | 'blank'
const CAT: Record<Cat, [string, string]> = {
  over: ['严重超时', 'var(--red)'], snap: ['秒错', 'var(--violet)'], safe: ['稳赚分', 'var(--green)'],
  slow: ['慢但对', 'var(--amber)'], miss: ['答错', '#b34a63'], blank: ['留空', 'var(--line)'],
}

export default function Boss() {
  const ck=useRound('boss')
  const { record, addBoss, save } = useStore()
  const battle=useBattle()
  const cfg = ARCADE.boss
  const [n, setN] = useState<number>(ck?.ids.length??cfg.questions), [mins, setMins] = useState<number>(ck?.mins??cfg.minutes)
  const [phase, setPhase] = useState<'menu' | 'play' | 'end' | 'tag'>(ck?'play':'menu')
  const [exam, setExam] = useState<Question[]>(()=>ck?.ids.map(id=>QMAP[id])??[])
  const [ans, setAns] = useState<(number | null)[]>(ck?.ans??[])
  const [time, setTime] = useState<number[]>(ck?.time??[])
  const [cur, setCur] = useState(ck?.i??0)
  const curRef = useRef(0); curRef.current = cur

  const submit = useCallback(() => {
    setPhase('end'); sfx('over')
  }, [])
  const [left, setLeft] = useCountdown(mins * 60, phase === 'play', submit, s => { if (s <= 60 && s % 10 === 0) sfx('tick') },ck?.left)
  useCheckpoint('boss',phase==='play',{ids:exam.map(q=>q.id),i:cur,ans,time,mins,left})
  useEffect(()=>{
    if(phase==='play' && ans[cur]!=null){
      battle.set({foeMax:exam.length,foeHp:Math.max(1,ans.filter(v=>v===null).length), event:{id:Date.now(),kind:'pose'}})
    }
  },[cur,ans,phase])
  useEffect(() => {
    if (phase !== 'play') return
    const t = setInterval(() => setTime(ts => { const c = ts.slice(); c[curRef.current] = (c[curRef.current] || 0) + 1; return c }), 1000)
    return () => clearInterval(t)
  }, [phase])

  const recorded = useRef(false)
  useEffect(() => {
    if (phase !== 'end' || recorded.current) return
    recorded.current = true
    let c = 0, w = 0
    exam.forEach((q, i) => { const a = ans[i]; if (a === null) return; const ok = a === q.answer; ok ? c++ : w++; record(q.id, ok, { points: false, combo: false, hp: false }) })
    const raw = c - w * cfg.wrongPenalty
    addBoss({ at: Date.now(), raw, correct: c, wrong: w, skipped: exam.length - c - w, score20: Math.max(0, raw) / exam.length * 20, minutes: Math.round((mins * 600 - left) / 600) })
  }, [phase]) // eslint-disable-line

  const begin = () => { beginSet();const e = buildExam(n); setExam(e); setAns(e.map(() => null)); setTime(e.map(() => 0)); setCur(0); setLeft(mins * 600); recorded.current = false; setPhase('play'); sfx('start') }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phase !== 'play') return
      if (['1', '2', '3', '4'].includes(e.key)) setAns(a => { const c = a.slice(); c[curRef.current] = +e.key - 1; return c })
      else if (e.key === 'Enter' || e.key === 'ArrowRight') setCur(c => Math.min(exam.length - 1, c + 1))
      else if (e.key === 'ArrowLeft') setCur(c => Math.max(0, c - 1))
      else if (e.key === '0' || e.key === 'Backspace') setAns(a => { const c = a.slice(); c[curRef.current] = null; return c })
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [phase, exam.length])

  if (phase === 'menu') return (
    <section className="frame violet p-6 grid gap-4">
      <h1 className="px text-[20px] text-[var(--violet)] m-0">FINAL BOSS EXAM · 仿真套卷</h1>
      <p className="m-0">按考试规则计分：答对 +1，答错 −⅓（guess correction），留空 0，最后换算成 20 分制。</p>
      <p className="m-0 text-[var(--muted)] text-[14px]">课件第 0 章 p.11 只写了「选择题、答错扣分、满分 20」，没写题数和时长。下面的默认值是可调的假设，按你知道的真实考试改。题目按每个关卡在题库里的比例抽取，不含中文概念速测题。</p>
      <div className="flex gap-6 flex-wrap items-end">
        <label className="grid gap-1"><span className="px text-[12px] text-[var(--muted)]">题数</span><input type="number" min={5} max={60} value={n} onChange={e => setN(Math.max(5, Math.min(60, +e.target.value)))} className="bg-[var(--panel2)] text-[var(--text)] p-2 mono w-24" style={{ boxShadow: '0 0 0 2px var(--line)' }} /></label>
        <label className="grid gap-1"><span className="px text-[12px] text-[var(--muted)]">分钟</span><input type="number" min={5} max={180} value={mins} onChange={e => setMins(Math.max(5, Math.min(180, +e.target.value)))} className="bg-[var(--panel2)] text-[var(--text)] p-2 mono w-24" style={{ boxShadow: '0 0 0 2px var(--line)' }} /></label>
        <span className="vt text-[14px] text-[var(--muted)]">每题预算 {Math.round(mins * 60 / n)} 秒</span>
      </div>
      <button className="btn violet justify-self-start" onClick={begin}>▶ ENTER THE BOSS ROOM</button>
      {save.bossRuns.length > 0 && <div className="text-[14px] text-[var(--muted)]">历史：{save.bossRuns.slice(0, 5).map(r => `${r.score20.toFixed(1)}/20`).join(' · ')}</div>}
    </section>
  )

  if (phase === 'play') {
    const q = exam[cur], done = ans.filter(a => a !== null).length
    const warn = left <= 600
    return (
      <FightLayout questionId={q.id} arena={<Arena s={battle.s} chapter={q.chapter} visualOnly note="交卷后判分"/>}>
      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_200px]">
        <article className="frame violet p-5">
          <div className="flex justify-between mb-2 flex-wrap gap-2"><span className="px text-[14px] text-[var(--violet)]">Q {cur + 1}/{exam.length}</span><span className="vt text-[14px] text-[var(--muted)]">本题已用 {time[cur] || 0}s</span></div>
          <CopyQuestion key={q.id} q={q}/>
          <h2 className="text-[17px] font-bold m-0 mb-4"><MathText text={q.q}/></h2>
      <QuestionMedia key={q.id} id={q.id}/>
          <div className="grid gap-3">{q.options.map((o, k) => <button key={k} className={`opt ${ans[cur] === k ? 'sel' : ''}`} onClick={() => setAns(a => { const c = a.slice(); c[cur] = a[cur] === k ? null : k; return c })}><span className="key">{k + 1}</span><span><b className="text-[var(--muted)] mr-2">{L[k]}.</b><MathText text={o.text}/></span></button>)}</div>
          <div className="flex gap-3 mt-5 flex-wrap">
            <button className="btn" disabled={cur === 0} onClick={() => setCur(cur - 1)}>◀ 上一题</button>
            <button className="btn" onClick={() => setAns(a => { const c = a.slice(); c[cur] = null; return c })}>留空 0</button>
            <button className="btn cyan" disabled={cur === exam.length - 1} onClick={() => setCur(cur + 1)}>下一题 ▶</button>
          </div>
          <p className="vt text-[14px] text-[var(--muted)] mt-3 mb-0">1–4 选择（再点一次取消）· Enter/→ 下一题 · ← 上一题 · 0 留空</p>
        </article>
        <aside className="frame p-4 grid gap-3 content-start">
          <div className={`px text-[23px] ${warn ? 'text-[var(--red)] blink' : 'text-[var(--amber)]'}`}>{Math.floor(left / 600)}:{String(Math.floor(left / 10) % 60).padStart(2, '0')}</div>
          <div className={`bar ${warn ? 'warn' : ''}`}><i style={{ width: `${left / (mins * 600) * 100}%` }} /></div>
          <div className="vt text-[14px] text-[var(--muted)]">已答 {done}/{exam.length}</div>
          <div className="grid grid-cols-5 gap-2">{exam.map((_, k) => <button key={k} onClick={() => setCur(k)} className="px text-[12px] h-8" style={{ background: k === cur ? 'var(--violet)' : ans[k] !== null ? 'var(--panel2)' : 'var(--bg)', color: 'var(--text)', boxShadow: `0 0 0 2px ${ans[k] !== null ? 'var(--cyan)' : 'var(--line)'}` }}>{k + 1}</button>)}</div>
          <button className="btn red" onClick={() => { if (confirm(`交卷？还有 ${exam.length - done} 题没答（留空记 0 分）。`)) submit() }}>交卷 SUBMIT</button>
        </aside>
      </section></FightLayout>
    )
  }

  // results
  const budget = mins * 60 / exam.length
  const rows = exam.map((q, i) => {
    const a = ans[i], t = time[i] || 0, ok = a === q.answer
    const cat: Cat = a === null ? 'blank' : t > budget * 2 ? 'over' : !ok && t < 20 ? 'snap' : ok ? (t <= budget ? 'safe' : 'slow') : 'miss'
    return { q, a, t, ok, cat }
  })
  const c = rows.filter(r => r.a !== null && r.ok).length, w = rows.filter(r => r.a !== null && !r.ok).length
  const raw = c - w * cfg.wrongPenalty, s20 = Math.max(0, raw) / exam.length * 20
  const per = STAGES.map(s => { const rs = rows.filter(r => r.q.stage === s.id); const pts = rs.reduce((n, r) => n + (r.a === null ? 0 : r.ok ? 1 : -cfg.wrongPenalty), 0); return { s, n: rs.length, pts, rate: rs.length ? pts / rs.length : 1 } }).filter(x => x.n)
  const weak = per.slice().sort((a, b) => a.rate - b.rate)[0]
  const wrongIds = rows.filter(r => r.a !== null && !r.ok).map(r => r.q.id)
  return (
    <section className="grid gap-5">
      <div className="frame violet p-6 text-center">
        <h1 className="px text-[20px] text-[var(--violet)] m-0">BOSS DEFEATED?</h1>
        <div className="px text-[44px] my-4" style={{ color: s20 >= 10 ? 'var(--green)' : 'var(--red)' }}>{s20.toFixed(1)}<span className="text-[14px] text-[var(--muted)]"> / 20</span></div>
        <p className="m-0">对 {c} · 错 {w} · 留空 {exam.length - c - w} · 原始分 {raw.toFixed(2)}（= {c} − {w} × ⅓）</p>
      </div>
      <div className="frame p-5">
        <h2 className="px text-[16px] mt-0">时间分配与失误热力图 <span className="text-[var(--muted)] text-[9px]">每题预算 {Math.round(budget)}s</span></h2>
        <div className="flex flex-wrap gap-3 mb-3">{(Object.keys(CAT) as Cat[]).map(k => <span key={k} className="vt text-[14px] flex items-center gap-1"><i style={{ width: 12, height: 12, background: CAT[k][1], display: 'inline-block' }} />{CAT[k][0]} {rows.filter(r => r.cat === k).length}</span>)}</div>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {rows.map((r, i) => <div key={i} title={`${i + 1}. ${CAT[r.cat][0]} · ${r.t}s`} className="h-14 grid place-items-center text-center" style={{ background: CAT[r.cat][1], color: '#0B0E17', boxShadow: '0 0 0 2px #000' }}>
            <span className="px text-[12px] leading-tight">{i + 1}<br />{r.t}s</span></div>)}
        </div>
      </div>
      <div className="frame p-5">
        <h2 className="px text-[16px] mt-0">各关卡得分</h2>
        <div className="grid gap-2">{per.map(x => <div key={x.s.id} className="grid grid-cols-[220px_1fr_80px] gap-3 items-center text-[14px]">
          <span>{x.s.code} {x.s.title}</span><div className="bar"><i style={{ width: `${Math.max(0, x.rate) * 100}%` }} /></div><span className="vt text-[14px]">{x.pts.toFixed(1)}/{x.n}</span></div>)}</div>
        {weak && <p className="mt-4 mb-0">下一局建议加练：<Link to={`/practice?stage=${weak.s.id}`} className="px text-[14px]">{weak.s.code} {weak.s.title} ▶</Link></p>}
      </div>
      <div className="frame p-5">
        <h2 className="px text-[16px] mt-0">逐题复盘</h2>
        <ol className="m-0 pl-6 grid gap-2 text-[14px]">{rows.map((r, i) => <li key={i}><span style={{ color: r.a === null ? 'var(--muted)' : r.ok ? 'var(--green)' : 'var(--red)' }}>{r.a === null ? '—' : r.ok ? '✓' : `✗ 你选 ${L[r.a]}`}</span> · 正确 {L[r.q.answer]} · <MathText text={r.q.q}/><br /><span className="text-[var(--muted)]"><MathText text={r.q.oneLine}/></span><div className="my-2"><NoteBox q={r.q} compact/></div></li>)}</ol>
      </div>
      {phase === 'end' && <WrongTagger ids={wrongIds} onDone={() => setPhase('tag')} />}
      {phase === 'tag' && <button className="btn violet justify-self-start" onClick={() => setPhase('menu')}>再战一次</button>}
    </section>
  )
}
