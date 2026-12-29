import { lastArcade } from '../lib/round'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useSync } from '../lib/cloud'
import { useEffect, useRef } from 'react'
import { Menu, Sun, Moon } from 'lucide-react'
import { useStore, multiplierOf } from '../lib/store'
import { RULES, STAGES } from '../lib/config'

export function HUD() {
  const { save, toggle, setTheme, setFx } = useStore()
  const mult = multiplierOf(save.combo)
  const [sync, api] = useSync()
  const nav = useNavigate()
  const loc=useLocation()
  const backFromOptions=['/settings','/save','/notes','/credits'].includes(loc.pathname)
  const arcadePath=backFromOptions?lastArcade():'/arcade'
  let bankPath='/bank'
  try{
    const b=JSON.parse(localStorage.getItem('dsfb-last-bank')||'null')
    if(b?.search)bankPath+='?'+b.search
  }catch{ /* no saved deck */ }
  const due = Object.values(save.graveyard).filter(g => g.due <= Date.now()).length
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e:Event) => {if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open=false}
    const esc = (e:KeyboardEvent) => {if (e.key==='Escape' && menu.current?.open) {menu.current.open=false;menu.current.querySelector('summary')?.focus()}}
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc)
    return () => {document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',esc)}
  },[])
  return <header className="topline">
    <div className="shell">
      <NavLink to="/" className="brand"><i aria-hidden="true" />DSFB<span>Arcade</span></NavLink>
      <nav className="quick">
        <NavLink to="/" end>首页</NavLink>
        <NavLink to={bankPath}>题库</NavLink><NavLink to="/practice">专项</NavLink>
        <NavLink to="/graveyard">错题{due ? ' · '+due : ''}</NavLink>
        <NavLink to="/notes">笔记</NavLink>
        <NavLink to={arcadePath}>街机</NavLink>
      </nav>
      <button className="themeSwitch" aria-label={save.theme==='night'?'切换浅色':'切换暗色'} title={save.theme==='night'?'切换浅色':'切换暗色'} onClick={()=>setTheme(save.theme==='night'?'paper':'night')}>{save.theme==='night'?<Sun size={18}/>:<Moon size={18}/>}</button>
      <details className="drawer"  ref={menu}>
        <summary aria-label="更多功能和设置"><Menu size={19}/></summary>
        <section>
          <nav onClick={()=>{if(menu.current)menu.current.open=false}}>
            <NavLink to="/" end>首页</NavLink><NavLink to={bankPath}>题库</NavLink><NavLink to="/practice">专项</NavLink><NavLink to="/graveyard">错题 {due||''}</NavLink>
            <NavLink to="/notes">笔记</NavLink><NavLink to={arcadePath}>街机</NavLink>
            <NavLink to="/settings">设置</NavLink><NavLink to="/save">存档</NavLink><NavLink to="/credits">署名</NavLink>
          </nav>
          <div className="metrics">积分 {save.score.toLocaleString()} · 连击 {save.combo} ×{mult} · 生命 {save.hp.value}/{RULES.dailyHp}<br/>金币 {save.gold||0} · 护盾 {save.shield||0} · 通关 {save.coins.length}/{STAGES.length}</div>
        <div className="flex gap-2">
          <button className="btn sm" onClick={() => toggle('sound')} aria-pressed={save.sound}>声音 {save.sound ? 'ON' : 'OFF'}</button>
          <button className="btn sm" onClick={() => toggle('crt')} aria-pressed={save.crt}>扫描线 {save.crt ? 'ON' : 'OFF'}</button>
          <button className="btn sm" title="战斗动画：完整 / 精简 / 关闭" onClick={() => setFx(save.fx === 'full' ? 'lite' : save.fx === 'lite' ? 'off' : 'full')}>动画 {save.fx === 'full' ? '完整' : save.fx === 'lite' ? '精简' : '关闭'}</button>
          <button className="btn sm" onClick={() => setTheme(save.theme === 'night' ? 'paper' : 'night')}>{save.theme === 'night' ? '深色' : '浅色'}</button>
          <button className={`btn sm ${sync.phase === 'error' ? 'red' : sync.connected ? 'green' : ''}`} title={sync.error || (sync.connected ? '云同步已开启 · 点一下立即同步' : '开启云同步')}
            onClick={() => { if (sync.connected) api?.sync(); else {if(menu.current)menu.current.open=false;nav('/save')} }}>
            ☁ {!sync.connected ? '同步关闭' : sync.phase === 'syncing' ? '…' : sync.phase === 'error' ? 'ERR' : sync.phase === 'offline' ? 'OFFLINE' : 'SYNCED'}</button>
        </div>
        </section>
      </details>
    </div>
  </header>
}
