import { useRef, useState } from 'react'
import { useStore } from '../lib/store'
import type { Save } from '../lib/types'
import { useSync, timeAgo } from '../lib/cloud'

export default function SavePage() {
  const { save, importSave, reset } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [sync, api] = useSync()
  const [token, setToken] = useState('')
  const [cmsg, setCmsg] = useState('')
  const run = async (f: () => Promise<unknown>, ok: string) => { setCmsg(''); try { await f(); setCmsg(ok) } catch (e) { setCmsg('失败：' + (e as Error).message) } }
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
    <div className="grid gap-5">
    <section className={`frame ${sync.connected ? 'green' : 'cyan'} p-6 grid gap-4`}>
      <h1 className="px text-[14px] text-[var(--cyan)] m-0">☁ CLOUD SYNC · 云同步</h1>
      <p className="m-0 text-[var(--muted)]">把这个网站上<b className="text-[var(--text)]">所有页面</b>的进度（ARCADE 的做题记录、笔记、错题队列、设置、食物柜，PDBM 复习站和 Data+Lab 的进度）存到云端（用 Google 账号登录，或者你自己 GitHub 账号里的私密 Gist）。换电脑、换浏览器、用手机，连上同一个 GitHub 就能接着做。两台设备都做了题也没关系，会合并，不会互相覆盖。</p>
      {!api && <div className="frame red p-3 text-[14px]">同步脚本没加载出来（可能被浏览器插件拦了），刷新一下试试。</div>}
      {api && sync.connected ? <>
        <div className="vt text-[19px] grid gap-1">
          <div>状态：<b className={sync.phase === 'error' ? 'text-[var(--red)]' : 'text-[var(--green)]'}>{sync.phase === 'syncing' ? '同步中…' : sync.phase === 'error' ? '出错了' : sync.phase === 'offline' ? '离线，联网后自动同步' : '已同步'}</b> · 上次 {timeAgo(sync.lastSync)}</div>
          <div className="text-[var(--muted)]">{sync.provider === 'firebase' ? 'Google 账号' : 'GitHub'}：{sync.login || '—'} · 这台设备：{sync.device}{sync.remoteDevice && sync.remoteDevice !== sync.device ? ` · 云端最近一次来自：${sync.remoteDevice}` : ''}</div>
          {sync.provider === 'gist' && sync.gistId && <div className="text-[var(--muted)]">存放位置：<a className="text-[var(--cyan)]" href={`https://gist.github.com/${sync.login}/${sync.gistId}`} target="_blank" rel="noreferrer">你的私密 Gist ↗</a></div>}
          {sync.error && <div className="text-[var(--red)]">{sync.error}{/401|令牌|失效/.test(sync.error) ? ' —— 断开后重新登录一次。' : ''}</div>}
        </div>
        <p className="m-0 text-[14px] text-[var(--muted)]">之后不用管它：打开页面会先拉取云端，做题时每隔几秒自动上传，切走标签页时也会上传。</p>
        {sync.provider === 'gist' && sync.googleReady && <p className="m-0 text-[14px] text-[var(--amber)]">现在可以改用 Google 登录了：点“断开”，再点“用 Google 账号登录”，进度会自动接上。</p>}
        <div className="flex gap-3 flex-wrap">
          <button className="btn green" onClick={() => run(() => api.sync(), '已同步 ✓')}>⟳ 立即同步</button>
          <button className="btn" onClick={() => { if (confirm('用云端的进度覆盖这台设备？这台设备上没同步过的改动会丢失。')) run(() => api.pull(), '已用云端覆盖本机 ✓') }}>⬇ 用云端覆盖本机</button>
          <button className="btn" onClick={() => { if (confirm('用这台设备的进度覆盖云端？其他设备上还没同步的改动会丢失。')) run(() => api.push(), '已用本机覆盖云端 ✓') }}>⬆ 用本机覆盖云端</button>
          <button className="btn red" onClick={() => { if (confirm('在这台设备上断开云同步？云端的数据不会删除，本机进度也还在。')) { api.disconnect(); setCmsg('已断开（云端数据还在）') } }}>{sync.provider === 'firebase' ? '退出登录' : '断开'}</button>
        </div>
      </> : api && <>
        {sync.googleReady && <div className="grid gap-2">
          <button className="btn cyan justify-self-start" style={{ fontSize: 15, padding: '10px 16px' }} disabled={sync.phase === 'syncing'} onClick={() => run(() => api.connectGoogle(), '已登录，进度已同步 ✓')}>{sync.phase === 'syncing' ? '登录中…' : 'G 用 Google 账号登录，自动同步'}</button>
          <p className="m-0 text-[13px] text-[var(--muted)]">每台设备只需要点一次，之后浏览器会记住登录。所有设备用同一个 Google 账号，进度就是同一份。</p>
        </div>}
        <details open={!sync.googleReady}>
          <summary className="cursor-pointer text-[14px] text-[var(--muted)]">{sync.googleReady ? '其他方式：用 GitHub 令牌（Gist）' : '用 GitHub 令牌同步（Gist）'}</summary>
          <div className="grid gap-3 mt-3">
        <ol className="m-0 pl-5 grid gap-2 text-[15px]">
          <li>打开 <a className="text-[var(--cyan)]" href="https://github.com/settings/tokens/new?scopes=gist&description=PDBM%20study%20sync" target="_blank" rel="noreferrer">GitHub 新建令牌页面 ↗</a>（已经帮你勾好了唯一需要的 <code>gist</code> 权限）。</li>
          <li>Expiration 选一个你能接受的期限（比如 1 year），拉到最下面点绿色的 <b>Generate token</b>。</li>
          <li>复制生成的那串 <code>ghp_…</code>，粘贴到下面，点“连接”。在别的设备上用同一个令牌（或再生成一个）连接，就会接上同一份进度。</li>
        </ol>
        <div className="flex gap-3 flex-wrap items-center">
          <input type="password" autoComplete="off" spellCheck={false} value={token} onChange={e => setToken(e.target.value)} placeholder="粘贴 GitHub 令牌 ghp_…"
            className="bg-[var(--panel2)] text-[var(--text)] p-2 mono text-[14px] min-w-[280px] flex-1" style={{ boxShadow: '0 0 0 2px var(--line)' }} />
          <button className="btn cyan" disabled={!token.trim() || sync.phase === 'syncing'} onClick={() => run(async () => { await api.connect(token); setToken('') }, '已连接，进度已同步 ✓')}>{sync.phase === 'syncing' ? '连接中…' : '连接'}</button>
        </div>
        <p className="m-0 text-[13px] text-[var(--muted)]">令牌只保存在这台设备的浏览器里，不会上传到任何地方，也不会被同步。这个令牌只能读写 Gist，碰不到你的代码仓库。私密 Gist 不会出现在你的公开主页或搜索里，但知道网址的人能打开，所以别把 Gist 网址发给别人。</p>
          </div>
        </details>
        {sync.error && <div className="text-[var(--red)] text-[14px]">{sync.error}</div>}
      </>}
      {cmsg && <div className="px text-[10px] text-[var(--amber)]">{cmsg}</div>}
    </section>
    <section className="frame p-6 grid gap-4">
      <h1 className="px text-[14px] text-[var(--cyan)] m-0">MEMORY CARD · 存档</h1>
      <p className="m-0 text-[var(--muted)]">进度保存在这个浏览器里（localStorage）。开了上面的云同步就不用手动导出；没开的话，换电脑或换浏览器前先导出存档，再在新地方导入。</p>
      <div className="vt text-[19px]">积分 {save.score} · 做过 {Object.keys(save.stats).length} 题 · 复活队列 {Object.keys(save.graveyard).length} 题 · 收藏 {save.favorites.length} · SQL 通关 {Object.keys(save.sqlSolved).length} · 笔记 {Object.keys(save.notes).length}</div>
      <div className="flex gap-3 flex-wrap">
        <button className="btn cyan" onClick={exportJson}>⬇ 导出存档 JSON</button>
        <button className="btn" onClick={() => file.current?.click()}>⬆ 导入存档</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => onFile(e.target.files?.[0])} />
        <button className="btn red" onClick={() => { if (confirm('清空所有进度？这一步撤销不了，建议先导出。')) { reset(); setMsg('已清空') } }}>清空进度</button>
      </div>
      {msg && <div className="px text-[10px] text-[var(--amber)]">{msg}</div>}
    </section>
    </div>
  )
}
