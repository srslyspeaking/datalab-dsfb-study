import { useRef, useState } from 'react'
import { useStore } from '../lib/store'
import type { Save } from '../lib/types'

export default function SavePage() {
  const { save, importSave, reset } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pdbm-arcade-save-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href)
  }
  const onFile = async (f?: File) => {
    if (!f) return
    try { const s = JSON.parse(await f.text()) as Save; if (s.v !== 1 || typeof s.score !== 'number') throw new Error('不是这个站的存档'); importSave(s); setMsg('存档已读取 ✓') }
    catch (e) { setMsg('读取失败：' + (e as Error).message) }
  }
  return (
    <section className="frame p-6 grid gap-4">
      <h1 className="px text-[14px] text-[var(--cyan)] m-0">MEMORY CARD · 存档</h1>
      <p className="m-0 text-[var(--muted)]">进度只存在这个浏览器里（localStorage），不上传到任何服务器。换电脑或换浏览器前，先导出存档，再在新地方导入。</p>
      <div className="vt text-[19px]">积分 {save.score} · 做过 {Object.keys(save.stats).length} 题 · 复活队列 {Object.keys(save.graveyard).length} 题 · 收藏 {save.favorites.length} · SQL 通关 {Object.keys(save.sqlSolved).length} · 笔记 {Object.keys(save.notes).length}</div>
      <div className="flex gap-3 flex-wrap">
        <button className="btn cyan" onClick={exportJson}>⬇ 导出存档 JSON</button>
        <button className="btn" onClick={() => file.current?.click()}>⬆ 导入存档</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => onFile(e.target.files?.[0])} />
        <button className="btn red" onClick={() => { if (confirm('清空所有进度？这一步撤销不了，建议先导出。')) { reset(); setMsg('已清空') } }}>清空进度</button>
      </div>
      {msg && <div className="px text-[10px] text-[var(--amber)]">{msg}</div>}
    </section>
  )
}
