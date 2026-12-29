import { beginSet } from '../lib/score'
import { MathText } from '../components/MathText'
import { useHistory } from '../components/History'
import { Link } from 'react-router-dom'
import { useMemo, useState, useEffect } from 'react'
import { ERROR_TAGS, RULES } from '../lib/config'
import { QMAP } from '../lib/data'
import { useStore } from '../lib/store'
import { QuestionCard } from '../components/QuestionCard'
import { Arena } from '../components/Arena'
import { FightLayout } from '../components/FightLayout'
import { useBattle } from '../lib/battle'

const fmt = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} 分钟` : m < 60 * 24 ? `${Math.round(m / 60)} 小时` : `${Math.round(m / 1440)} 天` }

export default function Graveyard() {
  const { save } = useStore()
  const [checkpoint]=useState(()=>{
    try {return JSON.parse(sessionStorage.getItem('pdbm-review')||'null')}catch{return null}
  })
  const [run,setRun]=useState<string[]|null>(checkpoint?.ids??null)
  const [i,setI]=useState<number>(checkpoint?.i??0)
  const [picks,setPicks]=useState<(number|null)[]>(checkpoint?.picks??[])
  const history=useHistory((run??[]).map(id=>QMAP[id]),i,picks)
  const battle=useBattle(checkpoint?.battle)
  useEffect(()=>{
    try {
      if(!run||i>=run.length)sessionStorage.removeItem('pdbm-review')
      else sessionStorage.setItem('pdbm-review',JSON.stringify({ids:run,i,picks,battle:{...battle.s,event:{id:0,kind:'spawn'}}}))
    }catch{ /* session only */ }
  },[run,i,battle.s,picks])
  const [ready, setReady] = useState(false)
  const all = Object.values(save.graveyard).sort((a, b) => a.due - b.due)
  const due = all.filter(g => g.due <= Date.now())
  const byTag = useMemo(() => Object.fromEntries(ERROR_TAGS.map(t => [t.id, all.filter(g => g.tag === t.id).length])), [all])

  if (run && i < run.length && QMAP[run[i]]) return <FightLayout questionId={run[i]} arena={<Arena s={battle.s} chapter={QMAP[run[i]].chapter} note="复活的错题" />}>
    <div className="flex items-center mb-3">{!history.viewing&&history.previous}<button className={`btn sm ml-auto ${ready ? 'green animate-pulse' : ''}`}
      onClick={() => { if (ready || confirm(`还有 ${run.length - i} 题没复活，现在就结束？`)) { setI(run.length) } }}>🏁 结算{ready ? ' ▶' : ''}</button></div>
    {history.review??<QuestionCard key={i} bookmark="pdbm-card-review" revive q={QMAP[run[i]]} index={i} total={run.length} onTag={battle.taunt} onSettleReady={setReady}
      onAnswered={o => {setPicks(p=>{const a=p.slice();a[i]=o.choice;return a});return o.correct ? battle.hit(100, battle.s.combo+1) : battle.counter(Math.max(0, save.hp.value - 1), 'STILL DEAD')}}
      onNext={() => { if (i + 1 < run.length) battle.setTier(QMAP[run[i + 1]]?.difficulty || 1); setI(i + 1) }} />}
  </FightLayout>
  if (run) return <section className="frame green p-6 text-center"><h2 className="px text-[20px] text-[var(--green)]">REVIVE ROUND OVER</h2>
    <p className="text-[var(--muted)]">答对的题会往后推到下一个间隔；连续 {RULES.graveIntervalsMin.length} 次答对就彻底击败，奖励 200 分。</p>
    <button className="btn cyan" onClick={() => { setRun(null); setI(0) }}>回到墓地</button></section>

  return (
    <section className="grid gap-5">
      <div className="frame red p-5">
        <h1 className="px text-[20px] text-[var(--red)] mt-0">GRAVEYARD · 错题复活队列</h1>
        <p className="text-[var(--muted)] m-0">答错或超时的题会留在这里，按 10 分钟 → 1 天 → 3 天 → 7 天的间隔回来。每次答对，它就往后推一格。</p>
        <div className="flex flex-wrap gap-3 mt-4">{ERROR_TAGS.filter(t => byTag[t.id]).map(t => <span key={t.id} className="badge text-[var(--amber)]">{t.label} {byTag[t.id]}</span>)}{!all.length && <span className="badge text-[var(--muted)]">还没有错题</span>}</div>
        <Link to="/notes" className="btn cyan mt-5 mr-3 no-underline">📝 错题笔记本</Link><button className="btn red mt-5" disabled={!due.length} onClick={() => { localStorage.removeItem("pdbm-card-review");beginSet();const ids = due.map(g => g.qid); history.reset();setPicks([]);setRun(ids); setI(0); battle.reset({ foeMax: Math.max(800,ids.length*100), foeHp: Math.max(800,ids.length*100), heroHp: save.hp.value, heroMax: 5, tier: QMAP[ids[0]]?.difficulty || 1 }) }}>☠ 开始复活战（{due.length} 题到期）</button>
      </div>
      <div className="frame p-4">
        {!all.length && <p className="text-[var(--muted)] m-0">墓地还是空的，去练习里答错几道题它们就会出现在这里。</p>}
        <ul className="list-none m-0 p-0 grid gap-2">
          {all.map(g => { const q = QMAP[g.qid]; if (!q) return null
            const left = g.due - Date.now()
            return <li key={g.qid} className="flex flex-wrap gap-3 items-center text-[14px] py-2" style={{ borderBottom: '1px solid var(--line)' }}>
              <span className={`badge ${left <= 0 ? 'text-[var(--red)]' : 'text-[var(--muted)]'}`}>{left <= 0 ? 'DUE' : fmt(left) + '后'}</span>
              <span className="badge text-[var(--amber)]">{ERROR_TAGS.find(t => t.id === g.tag)?.label}</span>
              <span className="vt text-[14px] text-[var(--muted)]">LV {g.level}/{RULES.graveIntervalsMin.length} · 错 {g.misses} 次</span>
              <span className="flex-1 min-w-[200px]"><MathText text={q.q}/></span>
              {save.notes[g.qid] && <span className="basis-full text-[13px] text-[var(--cyan)] pl-2" style={{ borderLeft: '3px solid var(--cyan)' }}>📝 {save.notes[g.qid].text.length > 140 ? save.notes[g.qid].text.slice(0, 140) + '…' : save.notes[g.qid].text}</span>}
            </li> })}
        </ul>
      </div>
    </section>
  )
}
