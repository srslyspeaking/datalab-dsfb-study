import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

declare const __BUILD__: string
// GitHub Pages lets browsers keep the page for 10 minutes: if a newer build is out, load it right away (once per build)
fetch('version.txt', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(v => {
  v = v.trim(); if (!v || v === __BUILD__) return
  try { if (sessionStorage.getItem('build-reload') === v) return; sessionStorage.setItem('build-reload', v) } catch { return }
  const u = new URL(location.href); u.searchParams.set('b', v); location.replace(u.toString())
}).catch(() => undefined)

// Cloud sync (../cloud-sync.js) pulls the newest progress first, so the app starts with it; never waits more than ~3.5 s.
const boot = window.PDBMSync?.ready ?? Promise.resolve(false)
boot.catch(() => false).then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>))
