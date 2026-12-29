import { Link, useNavigate } from 'react-router-dom'
import { CHAPTER_LABEL, STAGES } from '../lib/config'
import { byStage, QUESTIONS } from '../lib/catalog'
import { accuracyOf, masteryOf, useStore, weakestStage } from '../lib/store'
import { sfx } from '../lib/sound'

export default function Lobby() {
  const { save } = useStore()
  const nav = useNavigate()
  let last:{search:string;id:string;i:number;n:number}|undefined
  try {last=JSON.parse(localStorage.getItem('dsfb-last-bank')||'null')}catch{ /* no bank */ }
  const lastQ=QUESTIONS.find(q=>q.id===last?.id)
  const weak = weakestStage(save)
  const due = Object.values(save.graveyard).filter(g => g.due <= Date.now()).length
  return (
    <div className="grid gap-6">
      <section className="welcome">
        <div><div className="kicker">Data Science for Business</div>
        <h1>课程大纲</h1><p>{STAGES.length} 个章节 · {Object.keys(CHAPTER_LABEL).length} 个单元 · {QUESTIONS.length} 道题</p></div>
        <div className="flex flex-wrap gap-2">
          <Link to="/bank" className="btn cyan no-underline">全部题库</Link>
          <button className="btn" onClick={()=>{sfx('start');nav('/arcade/blitz?t=180&auto=1')}}>3 分钟速练</button>
          <Link to="/arcade/boss" className="btn no-underline">仿真套卷</Link>
          {due>0 && <Link to="/graveyard" className="btn no-underline">复习 {due} 道错题</Link>}
        </div>
      </section>

      {last && lastQ && <Link className="frame p-3 no-underline text-[var(--text)]" to={'/bank?'+last.search}>继续题库　{CHAPTER_LABEL[lastQ.chapter]} · 第 {last.i+1} / {last.n} 题 →</Link>}
      <section>
        <h2 className="sectionTitle">按章节刷题</h2>
        <div className="chapterGrid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STAGES.map(st => {
            const m = masteryOf(save, st.id), acc = accuracyOf(save, st.id), n = byStage(st.id).length
            const isWeak = weak === st.id, coin = save.coins.includes(st.id)
            return (
              <div key={st.id} className="unitCard frame"><Link to={`/bank?stage=${st.id}`} className={`${isWeak ? 'violet' : coin ? 'green' : ''} p-4 no-underline text-[var(--text)] block hover:-translate-y-1 transition-transform`}>
                <div className="flex justify-between items-start gap-2">
                  <span className="px text-[13px] text-[var(--cyan)]">{st.code}</span>
                  <span className="flex gap-1">{isWeak && <span className="badge text-[var(--violet)]">建议复习</span>}{coin && <span className="badge text-[var(--amber)]">已掌握</span>}</span>
                </div>
                <div className="px text-[17px] my-3 leading-relaxed">{st.title}</div>
                <p className="text-[13px] text-[var(--muted)] m-0 mb-3 min-h-[44px]">{st.blurb}</p>
                <div className="flex justify-between items-center mb-1"><span className="vt text-[14px] text-[var(--muted)]">掌握 {Math.round(m * 100)}% · {n} 题</span></div>
                <div className="bar"><i style={{ width: `${m * 100}%` }} /></div>
                <div className="vt text-[14px] text-[var(--muted)] mt-2">正确率 {acc === null ? '—' : Math.round(acc * 100) + '%'}</div>
              </Link>
              <div className="unitLinks">{st.chapters.map(ch=><Link key={ch} to={'/bank?chapter='+ch}>{CHAPTER_LABEL[ch]} <span>{QUESTIONS.filter(q=>q.chapter===ch).length} 题 →</span></Link>)}</div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
