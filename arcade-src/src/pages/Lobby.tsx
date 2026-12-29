import { Link, useNavigate } from 'react-router-dom'
import { CHAPTER_LABEL, STAGES } from '../lib/config'
import { byStage, QUESTIONS, SQL } from '../lib/data'
import { accuracyOf, masteryOf, useStore, weakestStage } from '../lib/store'
import { sfx } from '../lib/sound'

const Stars = ({ m }: { m: number }) => <span className="px text-[11px] text-[var(--amber)]">{[0.3, 0.6, 0.85].map(t => m >= t ? '★' : '☆').join('')}</span>

export default function Lobby() {
  const { save } = useStore()
  const nav = useNavigate()
  let last:{search:string;id:string;i:number;n:number}|undefined
  try {last=JSON.parse(localStorage.getItem('pdbm-last-bank')||'null')}catch{ /* no bank */ }
  const lastQ=QUESTIONS.find(q=>q.id===last?.id)
  const weak = weakestStage(save)
  const due = Object.values(save.graveyard).filter(g => g.due <= Date.now()).length
  return (
    <div className="grid gap-6">
      <section className="frame cyan p-6 text-center">
        <div className="px text-[10px] text-[var(--muted)]">PRINCIPLES OF DATABASE MANAGEMENT · D0I62A</div>
        <h1 className="px text-[20px] md:text-[26px] text-[var(--cyan)] my-4" style={{ textShadow: '4px 4px 0 #000' }}>PDBM ARCADE</h1>
        <p className="text-[var(--muted)] m-0">{QUESTIONS.length} 道选择题 · {SQL.challenges.length} 道可运行 SQL · 7 个关卡 · 考试是选择题，答错倒扣，满分 20</p>
        <button className="btn amber mt-6 text-[13px] px-6 py-4" onClick={() => { sfx('start'); nav('/arcade/blitz?t=180&auto=1') }}>▶ INSERT COIN: 3 MIN BLITZ</button>
        <div className="mt-4 flex justify-center gap-3 flex-wrap">
          <Link to="/bank" className="btn cyan sm no-underline">全部题库</Link>
          {due > 0 && <Link to="/graveyard" className="btn red sm no-underline">☠ {due} 道错题等着复活</Link>}
          <Link to="/arcade/boss" className="btn violet sm no-underline">☗ FINAL BOSS 仿真套卷</Link>
        </div>
      </section>

      {last && lastQ && <Link className="frame p-3 no-underline text-[var(--text)]" to={'/bank?'+last.search}>继续题库　{CHAPTER_LABEL[lastQ.chapter]} · 第 {last.i+1} / {last.n} 题 →</Link>}
      <section>
        <h2 className="px text-[12px] text-[var(--text)] mb-4">SELECT STAGE <span className="blink text-[var(--cyan)]">_</span></h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STAGES.map(st => {
            const m = masteryOf(save, st.id), acc = accuracyOf(save, st.id), n = byStage(st.id).length
            const isWeak = weak === st.id, coin = save.coins.includes(st.id)
            return (
              <div key={st.id} className={`unitCard frame ${isWeak ? 'violet' : coin ? 'green' : ''}`}>
              <Link to={`/bank?stage=${st.id}`} className="p-4 no-underline text-[var(--text)] block hover:-translate-y-1 transition-transform">
                <div className="flex justify-between items-start gap-2">
                  <span className="px text-[9px] text-[var(--cyan)]">{st.code}</span>
                  <span className="flex gap-1">{isWeak && <span className="badge text-[var(--violet)]">BOSS · 薄弱</span>}{coin && <span className="badge text-[var(--amber)]">COIN</span>}</span>
                </div>
                <div className="px text-[12px] my-3 leading-relaxed">{st.title}</div>
                <p className="text-[13px] text-[var(--muted)] m-0 mb-3 min-h-[44px]">{st.blurb}</p>
                <div className="flex justify-between items-center mb-1"><Stars m={m} /><span className="vt text-[18px] text-[var(--muted)]">掌握 {Math.round(m * 100)}% · {n} 题</span></div>
                <div className="bar"><i style={{ width: `${m * 100}%` }} /></div>
                <div className="vt text-[17px] text-[var(--muted)] mt-2">正确率 {acc === null ? '—' : Math.round(acc * 100) + '%'} · 推荐难度 {m < 0.3 ? '★' : m < 0.7 ? '★★' : '★★★'}</div>
              </Link>
              <div className="unitLinks">
                {st.chapters.map(ch=><Link key={ch} to={'/bank?chapter='+ch}>{CHAPTER_LABEL[ch]} <span>{QUESTIONS.filter(q=>q.chapter===ch).length} 题 →</span></Link>)}
                <Link to={'/practice?stage='+st.id}>专项练习 <span>筛选题组 →</span></Link>
              </div>
              </div>
            )
          })}
          <Link to="/sql" className="frame amber p-4 no-underline text-[var(--text)] block hover:-translate-y-1 transition-transform">
            <span className="px text-[9px] text-[var(--amber)]">BONUS STAGE</span>
            <div className="px text-[12px] my-3">SQL 实战终端</div>
            <p className="text-[13px] text-[var(--muted)] m-0 mb-3">在浏览器里真的运行 SQL，对比 EXPECTED 和 ACTUAL。题目来自第 7 章课件的查询类型和课件练习。</p>
            <div className="vt text-[18px] text-[var(--muted)]">已通关 {Object.keys(save.sqlSolved).length}/{SQL.challenges.length}</div>
          </Link>
        </div>
        <p className="vt text-[18px] text-[var(--muted)] mt-4">提示：课程的英文课件和中文教材课件里都没有关系代数，所以这里没做这一关。</p>
      </section>
    </div>
  )
}
