import { CopySupport } from './components/CopySupport'
import { useEffect, lazy, Suspense } from 'react'
import { HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, useStore } from './lib/store'
import { sfx, resumeAudio } from './lib/sound'
import { HUD } from './components/HUD'
import Lobby from './pages/Lobby'
// Start fetching only the requested route while the saved session syncs.
const path = location.hash.slice(1).split('?')[0]
function page<T extends React.ComponentType>(url:string,load:()=>Promise<{default:T}>) {
  if(path===url)void load().catch(()=>{})
  return lazy(load)
}
const Bank = page('/bank', () => import('./pages/Bank'))
const Practice = page('/practice', () => import('./pages/Practice'))
const Graveyard = page('/graveyard', () => import('./pages/Graveyard'))
const Arcade = page('/arcade', () => import('./pages/Arcade'))
const Blitz = page('/arcade/blitz', () => import('./pages/Blitz'))
const Hunter = page('/arcade/hunter', () => import('./pages/Hunter'))
const Boss = page('/arcade/boss', () => import('./pages/Boss'))
const SavePage = page('/save', () => import('./pages/SavePage'))
const Settings = page('/settings', () => import('./pages/Settings'))
const Notes = page('/notes', () => import('./pages/Notes'))
const Credits = page('/credits', () => import('./pages/Credits'))

function Remember() {
  const loc = useLocation(), { save, setLastPath } = useStore()
  useEffect(() => {
    if (/^\/(bank|practice|graveyard|arcade\/(boss|hunter|blitz))$/.test(loc.pathname)) setLastPath(loc.pathname + loc.search)   // settings pages are not a place to resume
  }, [loc.pathname, loc.search]) // eslint-disable-line react-hooks/exhaustive-deps
  const r = save.run
  if(['/settings','/save','/notes','/credits'].includes(loc.pathname)){
    const back=save.lastPath
    if(back && /^\/(bank|practice|graveyard|arcade\/(boss|hunter|blitz))(\?|$)/.test(back))
      return <Link className="btn sm mb-4" to={back}>← 返回当前题目</Link>
  }
  if (loc.pathname !== '/' || !r || r.i >= r.ids.length) return null
  return <Link to="/practice?resume=1" className="frame green p-3 mb-5 flex items-center gap-3 no-underline text-[var(--text)]"><span className="px text-[14px] text-[var(--green)]">继续专项</span><span>第 {Math.min(r.ids.length, r.i + 1)} / {r.ids.length} 题</span></Link>
}

// every other control makes a small sound too: page links, buttons, switches (answer options have their own)
function UiSounds() {
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('a, button, [role=tab], summary, select, input[type=checkbox], input[type=radio]')
      if (!el || el.closest('.opt,.soundBar') || (el as HTMLButtonElement).disabled) return
      if (el.matches('a, [role=tab]')) sfx('nav')
      else if (el.matches('summary, select, input') || /SOUND|FX|NIGHT|PAPER/.test(el.textContent || '')) sfx('toggle')
      else sfx('click')
    }
    document.addEventListener('click', f, true)
    const events=['pointerup','keydown','visibilitychange','resume']
    for(const event of events)document.addEventListener(event,resumeAudio,true)
    window.addEventListener('pageshow',resumeAudio)
    return () => {
      document.removeEventListener('click',f,true)
      for(const event of events)document.removeEventListener(event,resumeAudio,true)
      window.removeEventListener('pageshow',resumeAudio)
    }
  }, [])
  return null
}

function StudyRoute({ bank=false }: {bank?:boolean}) {
  const { search } = useLocation()
  return bank ? <Bank key={search}/> : <Practice key={search}/>
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <HUD />
        <main className="max-w-6xl mx-auto px-4 py-8">
          <Remember />
          <UiSounds />
          <CopySupport />
          <Suspense fallback={<div className="p-4 text-[var(--muted)]" role="status">正在加载…</div>}>
          <Routes>
            <Route path="/" element={<Lobby />} />
            <Route path="/bank" element={<StudyRoute bank />} />
            <Route path="/practice" element={<StudyRoute />} />
            <Route path="/graveyard" element={<Graveyard />} />
            <Route path="/arcade" element={<Arcade />} />
            <Route path="/arcade/blitz" element={<Blitz />} />
            <Route path="/arcade/hunter" element={<Hunter />} />
            <Route path="/arcade/boss" element={<Boss />} />
            <Route path="/save" element={<SavePage />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/credits" element={<Credits />} />
            <Route path="*" element={<Lobby />} />
          </Routes>
          </Suspense>
        </main>
        <footer className="max-w-6xl mx-auto px-4 pb-10 vt text-[14px] text-[var(--muted)]">DSFB Arcade　 ·　 <a href="#/save">进度与同步</a>　 ·　 <a href="#/credits">素材署名</a></footer>
      </HashRouter>
    </StoreProvider>
  )
}
