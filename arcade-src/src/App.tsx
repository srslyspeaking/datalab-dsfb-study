import { HashRouter, Route, Routes } from 'react-router-dom'
import { StoreProvider } from './lib/store'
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

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <HUD />
        <main className="max-w-6xl mx-auto px-4 py-8">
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
