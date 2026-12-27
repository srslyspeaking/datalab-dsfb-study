// Types for the site-wide cloud sync script (../cloud-sync.js), which every study page loads.
export interface SyncStatus {
  connected: boolean; phase: 'off' | 'idle' | 'syncing' | 'error' | 'offline'; error: string
  lastSync: number; login: string; gistId: string; device: string; remoteDevice: string
  provider?: '' | 'gist' | 'firebase'; googleReady?: boolean
}
export interface PDBMSyncApi {
  ready: Promise<boolean>
  status: () => SyncStatus
  connect: (token: string) => Promise<boolean>
  connectGoogle: () => Promise<boolean>
  disconnect: () => void
  sync: () => Promise<boolean>
  pull: () => Promise<boolean>
  push: () => Promise<boolean>
  subscribe: (f: (s: SyncStatus) => void) => () => void
}
declare global { interface Window { PDBMSync?: PDBMSyncApi } }

import { useEffect, useState } from 'react'
const OFF: SyncStatus = { connected: false, phase: 'off', error: '', lastSync: 0, login: '', gistId: '', device: '', remoteDevice: '' }
export function useSync(): [SyncStatus, PDBMSyncApi | undefined] {
  const api = window.PDBMSync
  const [s, setS] = useState<SyncStatus>(() => api?.status() ?? OFF)
  useEffect(() => api?.subscribe(setS), [api])
  return [s, api]
}
export const timeAgo = (t: number) => {
  if (!t) return '还没同步过'
  const m = Math.round((Date.now() - t) / 60000)
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : m < 1440 ? `${Math.round(m / 60)} 小时前` : new Date(t).toLocaleDateString()
}
