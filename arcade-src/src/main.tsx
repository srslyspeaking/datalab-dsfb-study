import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Cloud sync (../cloud-sync.js) pulls the newest progress first, so the app starts with it; never waits more than ~3.5 s.
const boot = window.PDBMSync?.ready ?? Promise.resolve(false)
boot.catch(() => false).then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>))
