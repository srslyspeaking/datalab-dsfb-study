import { lastArcade } from '../lib/round'
import { Link } from 'react-router-dom'
import { ARCADE } from '../lib/config'
import { useStore } from '../lib/store'

export default function Arcade() {
  const { save } = useStore()
  const card = (to: string, color: string, code: string, title: string, desc: string, best?: string) =>
    <Link to={to} className={`frame ${color} p-5 no-underline text-[var(--text)] block hover:-translate-y-1 transition-transform`}>
      <div className="px text-[13px]" style={{ color: `var(--${color})` }}>{code}</div>
      <div className="px text-[19px] my-3">{title}</div>
      <p className="text-[14px] text-[var(--muted)] m-0">{desc}</p>
      {best && <div className="vt text-[14px] text-[var(--amber)] mt-3">{best}</div>}
    </Link>
  const active=lastArcade()
  const last = save.bossRuns[0]
  return (
    <div className="grid gap-5">
      {active!=='/arcade' && <Link to={active} className="btn cyan">继续上次街机 · {active.split('/').pop()?.toUpperCase()} →</Link>}
      <h1 className="px text-[20px] text-[var(--cyan)] m-0">ARCADE · 考场节奏训练</h1>
      <div className="grid gap-5 md:grid-cols-3">
        {card('/arcade/blitz?t=90', 'green', 'MODE 1 · 90 秒 / 3 分钟', '排雷冲刺 BLITZ', `限时快答。连对 3/6/9 题触发 COMBO x2/x3/x4，答错扣 ${ARCADE.blitzWrongPenalty} 秒，最后 ${ARCADE.blitzWarnAt} 秒红灯倒计时。`, `最高分 90s ${save.best['blitz90'] || 0} · 3min ${save.best['blitz180'] || 0}`)}
        {card('/arcade/hunter', 'amber', 'MODE 2 · 3 分钟', '审题拆弹 CONSTRAINT HUNTER', '先在题干里点中所有关键约束词（NOT、at least、ALL、隔离级别……），才能解锁选项。专治考场粗心。', `最高分 ${save.best['hunter'] || 0}`)}
        {card('/arcade/boss', 'violet', `MODE 3 · ${ARCADE.boss.questions} 题 / ${ARCADE.boss.minutes} 分钟`, 'FINAL BOSS 仿真套卷', '按章节配题，答对 +1、答错扣 ⅓、空着 0，最后换算成 20 分制，给出时间分配和失误热力图。', last ? `上次 ${last.score20.toFixed(1)} / 20` : undefined)}
      </div>
    </div>
  )
}
