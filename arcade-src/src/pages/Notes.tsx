import { QuestionMedia } from '../components/QuestionMedia'
import { MathText } from '../components/MathText'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSync, timeAgo } from '../lib/cloud'
import { useStore } from '../lib/store'
import { QMAP as QUESTIONS_BY_ID, SQL } from '../lib/data'
import { CHAPTER_LABEL, ERROR_TAGS } from '../lib/config'
import { NoteBox } from '../components/NoteBox'

const L = 'ABCD'

/** Every note the user has written, with the question and the right answer, searchable and exportable. */
const QMAP:Record<string,Pick<import('../lib/types').Question,'id'|'chapter'|'q'|'oneLine'|'options'|'answer'|'refs'>> = {
  ...QUESTIONS_BY_ID,
  ...Object.fromEntries(SQL.challenges.map(c=>[c.id,{
    id:c.id, chapter:c.chapter, q:c.prompt, oneLine:c.solution, options:[], answer:-1,
    refs:[{lesson:c.chapter, page:c.page, file:'', title:c.title}]
  }]))
}

export default function Notes() {
  const [sync,api]=useSync()
  const { save } = useStore()
  const [find, setFind] = useState('')
  const [only, setOnly] = useState<'all' | 'grave' | 'beaten'>('all')
  const ids = useMemo(() => Object.entries(save.notes).sort((a, b) => b[1].at - a[1].at).map(([id]) => id).filter(id => QMAP[id]), [save.notes])
  const shown = ids.filter(id => {
    const q = QMAP[id], n = save.notes[id]?.text || ''
    if (only === 'grave' && !save.graveyard[id]) return false
    if (only === 'beaten' && save.graveyard[id]) return false
    const k = find.trim().toLowerCase()
    return !k || n.toLowerCase().includes(k) || q.q.toLowerCase().includes(k) || (CHAPTER_LABEL[q.chapter] || '').toLowerCase().includes(k)
  })
  const exportMd = () => {
    const lines = ['# PDBM 错题笔记', '', `导出于 ${new Date().toLocaleString()}`, '']
    for (const id of shown) {
      const q = QMAP[id], g = save.graveyard[id]
      lines.push(`## ${CHAPTER_LABEL[q.chapter] || q.chapter} · ${id}`, '', q.q, '')
      q.options.forEach((o, i) => lines.push(`- ${L[i]}. ${o.text}${i === q.answer ? '  ✅' : ''}`))
      lines.push('', `**错因**：${g ? ERROR_TAGS.find(t => t.id === g.tag)?.label : '—'}`, '', '**我的笔记**：', '', save.notes[id].text, '', `**一句话解析**：${q.oneLine}`, '', '---', '')
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pdbm-notes-${new Date().toISOString().slice(0, 10)}.md`; a.click(); URL.revokeObjectURL(a.href)
  }
  return (
    <section className="grid gap-5">
      <div className="frame cyan p-5 grid gap-3">
        <h1 className="px text-[20px] text-[var(--cyan)] m-0">NOTEBOOK · 错题笔记本</h1>
        <div className="flex flex-wrap gap-3 items-center text-[14px] text-[var(--muted)]">
          {sync.connected ? <><span>{sync.phase==='error'?'同步失败 · '+sync.error:sync.phase==='offline'?'离线 · 联网后重试':sync.phase==='syncing'?'正在同步笔记…':'上次同步 · '+timeAgo(sync.lastSync)}</span>
            <button className="btn sm" disabled={sync.phase==='syncing'} onClick={()=>void api?.sync()}>立即同步</button></> :
            <><span>笔记保存在本机，连接后可在其他设备查看。</span><Link to="/save">开启云同步</Link></>}
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <input value={find} onChange={e => setFind(e.target.value)} placeholder="搜索笔记 / 题目 / 章节" className="bg-[var(--panel2)] text-[var(--text)] p-2 text-[14px] min-w-[240px]" style={{ boxShadow: '0 0 0 2px var(--line)' }} />
          {(['all', 'grave', 'beaten'] as const).map(k => <button key={k} className={`btn sm ${only === k ? 'cyan' : ''}`} onClick={() => setOnly(k)}>{k === 'all' ? `全部 ${ids.length}` : k === 'grave' ? '还在复活队列' : '已经击败 / 没错过'}</button>)}
          <span className="flex-1" />
          <Link to="/practice?scope=noted" className="btn green no-underline">▶ 练写过笔记的题</Link>
          <button className="btn" disabled={!shown.length} onClick={exportMd}>⬇ 导出 Markdown</button>
        </div>
      </div>
      {!ids.length && <div className="frame p-5 text-[var(--muted)]">还没有笔记。去练习里答题，答完按 N（或点“📝 写笔记”）就能写。</div>}
      {shown.map(id => {
        const q = QMAP[id], g = save.graveyard[id]
        return (
          <article key={id} className="frame p-4 grid gap-2">
            <div className="flex flex-wrap gap-2 items-center">
              <span className="badge text-[var(--muted)]">{CHAPTER_LABEL[q.chapter]}</span>
              {g ? <span className="badge text-[var(--amber)]">{ERROR_TAGS.find(t => t.id === g.tag)?.label} · 错 {g.misses} 次</span> : <span className="badge text-[var(--green)]">不在复活队列</span>}
              <span className="vt text-[13px] text-[var(--muted)] ml-auto">{new Date(save.notes[id].at).toLocaleDateString()}</span>
            </div>
            <div className="text-[15px] font-bold"><MathText text={q.q}/></div>
      <QuestionMedia key={q.id} id={q.id}/>
            <div className="text-[14px] text-[var(--green)]">{q.answer<0?<details><summary>SQL 参考答案</summary><pre className="whitespace-pre-wrap">{q.oneLine}</pre></details>:<>正确答案：{L[q.answer]}. <MathText text={q.options[q.answer].text}/></>}</div>
            <NoteBox compact open q={q} />
          </article>)
      })}
    </section>
  )
}
