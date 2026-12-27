import { useEffect, useRef } from 'react'
import { HashRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { StoreProvider, useStore } from './lib/store'
import { sfx } from './lib/sound'
import { HUD } from './components/HUD'
import Lobby from './pages/Lobby'
import Practice from './pages/Practice'
import Graveyard from './pages/Graveyard'
import Arcade from './pages/Arcade'
import Blitz from './pages/Blitz'
import Hunter from './pages/Hunter'
import Boss from './pages/Boss'
import SqlLab from './pages/SqlLab'
import SavePage from './pages/SavePage'
import Settings from './pages/Settings'
import Notes from './pages/Notes'

/** Opening the site without a page goes back to the last page; every page visit is remembered (and synced). */
function Remember() {
  const loc = useLocation(), nav = useNavigate(), { save, setLastPath } = useStore(), first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; if (loc.pathname === '/' && save.lastPath && save.lastPath !== '/') { nav(save.lastPath, { replace: true }); return } }
    if (!['/save', '/settings'].includes(loc.pathname)) setLastPath(loc.pathname + loc.search)   // settings pages are not a place to resume
  }, [loc.pathname, loc.search]) // eslint-disable-line react-hooks/exhaustive-deps
  const r = save.run
  if (loc.pathname !== '/' || !r || r.i >= r.ids.length) return null
  return <Link to="/practice" className="frame green p-3 mb-5 flex items-center gap-3 no-underline text-[var(--text)]"><span className="px text-[10px] text-[var(--green)]">▶ CONTINUE</span><span>继续上次的练习：第 {Math.min(r.ids.length, r.i + 1)} / {r.ids.length} 题</span></Link>
}

// every other control makes a small sound too: page links, buttons, switches (answer options have their own)
function UiSounds() {
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('a, button, [role=tab], summary, select, input[type=checkbox], input[type=radio]')
      if (!el || el.closest('.opt') || (el as HTMLButtonElement).disabled) return
      if (el.matches('a, [role=tab]')) sfx('nav')
      else if (el.matches('summary, select, input') || /SOUND|CRT|FX|NIGHT|PAPER/.test(el.textContent || '')) sfx('toggle')
      else sfx('click')
    }
    document.addEventListener('click', f, true)
    return () => document.removeEventListener('click', f, true)
  }, [])
  return null
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <HUD />
        <main className="max-w-6xl mx-auto px-4 py-8">
          <Remember />
          <UiSounds />
          <Routes>
            <Route path="/" element={<Lobby />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/graveyard" element={<Graveyard />} />
            <Route path="/arcade" element={<Arcade />} />
            <Route path="/arcade/blitz" element={<Blitz />} />
            <Route path="/arcade/hunter" element={<Hunter />} />
            <Route path="/arcade/boss" element={<Boss />} />
            <Route path="/sql" element={<SqlLab />} />
            <Route path="/save" element={<SavePage />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="*" element={<Lobby />} />
          </Routes>
        </main>
        <footer className="max-w-6xl mx-auto px-4 pb-10 vt text-[17px] text-[var(--muted)]">PDBM ARCADE · 题目按课程课件整理，出处写在每题解析里 · 进度存在浏览器里，可在存档页开启云同步 · 3D 模型：<a className="underline" href="https://kenney.nl" target="_blank" rel="noreferrer">Kenney</a> 素材包（CC0）</footer>
      </HashRouter>
    </StoreProvider>
  )
}
