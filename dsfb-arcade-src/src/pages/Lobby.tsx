import { Link, useNavigate } from 'react-router-dom'
import { STAGES } from '../lib/config'
import { byStage, QUESTIONS } from '../lib/data'
import { accuracyOf, masteryOf, useStore, weakestStage } from '../lib/store'
import { sfx } from '../lib/sound'

const Stars = ({ m }: { m: number }) => <span className="px text-[16px] text-[var(--amber)]">{[0.3, 0.6, 0.85].map(t => m >= t ? '★' : '☆').join('')}</span>

export default function Lobby() {
  const { save } = useStore()
  const nav = useNavigate()
  const weak = weakestStage(save)
  const due = Object.values(save.graveyard).filter(g => g.due <= Date.now()).length
  return (
    <div className="grid gap-6">
      <section className="frame violet p-6 md:p-8 text-center overflow-hidden">
        <div className="px text-[13px] text-[var(--muted)] tracking-[.25em]">DATA SCIENCE FOR BUSINESS · D0I74A</div>
        <h1 className="px text-[38px] md:text-[52px] my-3 leading-tight" style={{ background: 'linear-gradient(90deg,#7FD8FF,#C49BFF,#FF9ED2,#FFD36E)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 4px 14px rgba(196,155,255,.45))' }}>DSFB ARCADE</h1>
        <div className="px text-[17px] text-[var(--pink)] mb-2">✦ 数据科学冒险 · 每答对一题就前进一步 ✦</div>
        <p className="text-[var(--muted)] m-0">{QUESTIONS.length} 道选择题 · 7 个篇章 · 英文题都带可折叠的中文翻译</p>
        <button className="btn violet mt-6 text-[18px] px-8 py-3" onClick={() => { sfx('start'); nav('/arcade/blitz?t=180&auto=1') }}>✦ 出击：3 分钟速攻</button>
        <div className="mt-4 flex justify-center gap-3 flex-wrap">
          {due > 0 && <Link to="/graveyard" className="btn red sm no-underline">♻ {due} 道错题等着复活</Link>}
          <Link to="/arcade/boss" className="btn amber sm no-underline">♛ 最终 BOSS · 仿真套卷</Link>
        </div>
      </section>

      <section>
        <h2 className="px text-[17px] text-[var(--text)] mb-4">选择篇章 <span className="text-[var(--pink)]">✦</span></h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STAGES.map(st => {
            const m = masteryOf(save, st.id), acc = accuracyOf(save, st.id), n = byStage(st.id).length
            const isWeak = weak === st.id, coin = save.coins.includes(st.id)
            return (
              <Link key={st.id} to={`/practice?stage=${st.id}`} className={`frame ${isWeak ? 'violet' : coin ? 'green' : ''} p-4 no-underline text-[var(--text)] block hover:-translate-y-1 transition-transform`}>
                <div className="flex justify-between items-start gap-2">
                  <span className="px text-[13px] text-[var(--cyan)]">{st.code}</span>
                  <span className="flex gap-1">{isWeak && <span className="badge text-[var(--violet)]">BOSS · 薄弱</span>}{coin && <span className="badge text-[var(--amber)]">COIN</span>}</span>
                </div>
                <div className="px text-[17px] my-3 leading-relaxed">{st.title}</div>
                <p className="text-[13px] text-[var(--muted)] m-0 mb-3 min-h-[44px]">{st.blurb}</p>
                <div className="flex justify-between items-center mb-1"><Stars m={m} /><span className="vt text-[14px] text-[var(--muted)]">掌握 {Math.round(m * 100)}% · {n} 题</span></div>
                <div className="bar"><i style={{ width: `${m * 100}%` }} /></div>
                <div className="vt text-[14px] text-[var(--muted)] mt-2">正确率 {acc === null ? '—' : Math.round(acc * 100) + '%'} · 推荐难度 {m < 0.3 ? '★' : m < 0.7 ? '★★' : '★★★'}</div>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
