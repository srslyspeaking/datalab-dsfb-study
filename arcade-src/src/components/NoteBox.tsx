import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSync } from '../lib/cloud'
import { useStore } from '../lib/store'
import type { Question } from '../lib/types'

/** The user's own note on a question. Saves by itself (shortly after typing stops, and on leaving the box). */
export interface NoteBoxHandle { focus: () => void }
export const NoteBox = forwardRef<NoteBoxHandle, { q: Pick<Question,'id'|'refs'>; wrong?: boolean; compact?: boolean; open?: boolean }>(function NoteBox({ q, wrong, compact, open: openInit }, ref) {
  const { save, setNote } = useStore()
  const [sync,api]=useSync()
  const stored = save.notes[q.id]?.text ?? ''
  const [text, setText] = useState(stored)
  const [open, setOpen] = useState(!!(openInit || stored || wrong))
  const [saved, setSaved] = useState<'idle' | 'typing' | 'saved'>('idle')
  const area = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => ({ focus: () => { setOpen(true); setTimeout(() => area.current?.focus(), 0) } }))

  const pending=useRef<null|{id:string;value:string}>(null)
  const flush = () => {
    const draft=pending.current
    if(!draft)return
    pending.current=null
    setNote(draft.id,draft.value)
    setSaved('saved')
  }
  const edit=(value:string)=>{
    pending.current={id:q.id,value}
    setText(value); setSaved('typing')
  }
  useEffect(()=>{
    if(!pending.current) {
      setText(stored)
      if(stored) setOpen(true)
    }
  },[stored,q.id])
  useEffect(()=>{
    if(!pending.current)return
    const t=setTimeout(flush,350)
    return ()=>clearTimeout(t)
  },[text])
  useEffect(()=>{
    const finish=()=>{if(pending.current)flush()}
    window.addEventListener('pagehide',finish)
    return ()=>{window.removeEventListener('pagehide',finish);finish()}
  },[q.id])
  let confirmed=false
  if(sync.connected && sync.lastSync && saved!=='typing') {
    try {
      const base=JSON.parse(localStorage.getItem('pdbm-sync-base')||'{}')
      const cloud=JSON.parse(base['pdbm-arcade-v1']||'{}')
      confirmed=!!cloud.notes && (cloud.notes[q.id]?.text??'')===stored
    } catch { /* no confirmed snapshot */ }
  }
  const status=sync.phase==='offline'?'离线，联网后同步':sync.phase==='error'?'同步失败，重试':sync.phase==='syncing'?'同步中…':confirmed?'云端已同步':'等待同步'

  const ref0 = q.refs[0]
  const chips = [
    wrong ? '我选错是因为：' : '我当时的思路：',
    '正确判断依据：',
    '易混点：',
    '下次看到这个关键词就想到：',
    ref0 ? `回看课件 ${ref0.lesson.replace('ch', 'Ch')} p.${ref0.page}` : '',
  ].filter(Boolean)
  const insert = (c: string) => {
    const el = area.current, add = (text && !text.endsWith('\n') ? '\n' : '') + c
    edit(text + add)
    setTimeout(() => { el?.focus(); el?.setSelectionRange(el.value.length, el.value.length) }, 0)
  }

  if (!open) return <button className="btn sm" onClick={() => { setOpen(true); setTimeout(() => area.current?.focus(), 0) }}>📝 写笔记 N</button>
  return (
    <div className={compact ? 'grid gap-2' : 'frame cyan p-3 grid gap-2'}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="px text-[13px] text-[var(--cyan)]">📝 我的笔记{wrong ? ' · 用自己的话写下为什么错' : ''}</span>
        <span className="vt text-[13px] text-[var(--muted)] ml-auto">{saved==='typing'?'保存中…':!sync.connected?<Link to="/save">{stored?'已存本机 · ':''}开启云同步</Link>:<button type="button" disabled={sync.phase==='syncing'} onClick={()=>void api?.sync()} title={sync.error||'立即同步'}>{status}</button>}</span>
      </div>
      <div className="flex flex-wrap gap-2">{chips.map(c => <button key={c} type="button" className="btn sm" style={{ fontSize: 12, padding: '2px 8px' }} onClick={() => insert(c)}>+ {c}</button>)}</div>
      <textarea ref={area} value={text} onChange={e => edit(e.target.value)} onBlur={flush} rows={compact ? 2 : 3}
        placeholder={wrong ? '例：我把候选键当成了超键——候选键是“不能再删属性”的最小超键。' : '写下这题的关键点，复习时会再看到。'}
        className="w-full bg-[var(--panel2)] text-[var(--text)] p-2 text-[14px] leading-relaxed" style={{ boxShadow: '0 0 0 2px var(--line)', resize: 'vertical', fontFamily: 'inherit' }} />
    </div>
  )
})
