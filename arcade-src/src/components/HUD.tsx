import { useSiteMusic, toggleMusic, useMusicLevel } from '../lib/score'
import { Music2, Music4 } from 'lucide-react'
import { VolumeControls } from './VolumeControls'
import { lastArcade } from '../lib/round'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useSync } from '../lib/cloud'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore, multiplierOf } from '../lib/store'
import { RULES, STAGES } from '../lib/config'

const Heart = ({ on }: { on: boolean }) => (
  <svg width="16" height="14" viewBox="0 0 8 7" shapeRendering="crispEdges" aria-hidden>
    <path d="M1 0h2v1h2V0h2v1h1v3H7v1H6v1H5v1H3V6H2V5H1V4H0V1h1z" fill={on ? 'var(--red)' : 'var(--line)'} />
  </svg>
)

export function HUD() {
  const { save, toggleCrt, setTheme, setFx } = useStore()
  useSiteMusic(save.scene,save.sound)
  const music=useMusicLevel()
  const mult = multiplierOf(save.combo)
  const [sync, api] = useSync()
  const nav = useNavigate()
  const loc=useLocation()
  const backFromOptions=['/settings','/save','/notes','/credits'].includes(loc.pathname)
  const arcadePath=backFromOptions?lastArcade():'/arcade'
  let bankPath='/bank'
  try{
    const b=JSON.parse(localStorage.getItem('pdbm-last-bank')||'null')
    if(b?.search)bankPath+='?'+b.search
  }catch{ /* no saved deck */ }
  const due = Object.values(save.graveyard).filter(g => g.due <= Date.now()).length
  const link = ({ isActive }: { isActive: boolean }) => `px text-[9px] px-2 py-1 ${isActive ? 'text-[var(--ink)] bg-[var(--cyan)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`
  return (
    <header className="dbHud relative md:sticky top-0 z-50 bg-[var(--bg2)]" style={{ boxShadow: '0 3px 0 0 var(--line)' }}>
      <div className="max-w-6xl mx-auto px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <NavLink to="/" className="px text-[12px] no-underline text-[var(--cyan)]">PDBM<span className="text-[var(--amber)]">▸</span>ARCADE</NavLink>
        <div className="audioTools">
          <VolumeControls />
          <button type="button" className="musicSwitch" aria-label={music?'关闭背景音乐':'开启背景音乐'}
            title={music?'关闭背景音乐（保留音效）':'开启背景音乐'} aria-pressed={music>0} onClick={toggleMusic}>
            {music?<Music2 size={15}/>:<Music4 size={15}/>}<span>配乐{music?'开':'关'}</span>
          </button>
        </div>
        <div className="flex items-center gap-4 flex-wrap" aria-label="status">
          <span className="px text-[9px] text-[var(--muted)]">SCORE <b className="text-[var(--amber)] text-[11px]">{save.score.toLocaleString()}</b></span>
          <span className="px text-[9px] text-[var(--muted)] flex items-center gap-1">COMBO
            <AnimatePresence mode="popLayout"><motion.b key={save.combo} initial={{ scale: 1.8 }} animate={{ scale: 1 }} className={`text-[11px] ${mult > 1 ? 'text-[var(--green)]' : 'text-[var(--text)]'}`}>{save.combo}{mult > 1 ? ` x${mult}` : ''}</motion.b></AnimatePresence>
          </span>
          <span className="px text-[9px] text-[var(--muted)] flex items-center gap-1" title="今日容错生命值，每天重置">HP {Array.from({ length: RULES.dailyHp }, (_, i) => <Heart key={i} on={i < save.hp.value} />)}</span>
          <span className="px text-[9px] text-[var(--muted)]" title="战斗金币：答对、连击、击败怪物都会掉，可在战斗栏下买药水和护盾">GOLD <b className="text-[#ffcf3a] text-[11px]">{(save.gold || 0).toLocaleString()}</b>{save.shield ? <b className="text-[var(--cyan)] text-[11px]"> 🛡{save.shield}</b> : null}</span>
          <span className="px text-[9px] text-[var(--muted)]" title="掌握度达到 80% 的关卡会得到一枚通关金币">COIN <b className="text-[var(--amber)] text-[11px]">{save.coins.length}/{STAGES.length}</b></span>
        </div>
        <nav className="flex items-center gap-1 flex-wrap ml-auto">
          <NavLink to="/" end className={link}>大厅</NavLink>
          <NavLink to={bankPath} className={link}>题库</NavLink>
          <NavLink to="/practice" className={link}>专项</NavLink>
          <NavLink to="/graveyard" className={link}>复活{due ? ` ${due}` : ''}</NavLink>
          <NavLink to={arcadePath} className={link}>街机</NavLink>
          <NavLink to="/sql" className={link}>SQL</NavLink>
          <NavLink to="/notes" className={link}>笔记{Object.keys(save.notes || {}).length ? ` ${Object.keys(save.notes).length}` : ''}</NavLink>
          <NavLink to="/settings" className={link}>设置</NavLink>
          <NavLink to="/save" className={link}>存档</NavLink>
        </nav>
        <div className="hudButtons flex gap-2">
          <button className="btn sm" onClick={toggleCrt} aria-pressed={save.crt}>CRT {save.crt ? 'ON' : 'OFF'}</button>
          <button className="btn sm" title="战斗动画：完整 / 精简 / 关闭" onClick={() => setFx(save.fx === 'full' ? 'lite' : save.fx === 'lite' ? 'off' : 'full')}>FX {save.fx === 'full' ? 'FULL' : save.fx === 'lite' ? 'LITE' : 'OFF'}</button>
          <button className="btn sm" onClick={() => setTheme(save.theme === 'night' ? 'paper' : 'night')}>{save.theme === 'night' ? 'NIGHT' : 'PAPER'}</button>
          <button className={`btn sm ${sync.phase === 'error' ? 'red' : sync.connected ? 'green' : ''}`} title={sync.error || (sync.connected ? '云同步已开启 · 点一下立即同步' : '开启云同步')}
            onClick={() => { if (sync.connected) api?.sync(); else nav('/save') }}>
            ☁ {!sync.connected ? 'SYNC OFF' : sync.phase === 'syncing' ? '…' : sync.phase === 'error' ? 'ERR' : sync.phase === 'offline' ? 'OFFLINE' : 'SYNCED'}</button>
        </div>
      </div>
    </header>
  )
}
