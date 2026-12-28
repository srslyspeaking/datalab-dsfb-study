import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import type { Question } from '../lib/types'

/** The user's own note on a question. Saves by itself (shortly after typing stops, and on leaving the box). */
export interface NoteBoxHandle { focus: () => void }
export const NoteBox = forwardRef<NoteBoxHandle, { q: Question; wrong?: boolean; compact?: boolean; open?: boolean }>(function NoteBox({ q, wrong, compact, open: openInit }, ref) {
  const { save, setNote } = useStore()
  const stored = save.notes[q.id]?.text ?? ''
  const [text, setText] = useState(stored)
  const [open, setOpen] = useState(!!(openInit || stored || wrong))
  const [saved, setSaved] = useState<'idle' | 'typing' | 'saved'>('idle')
  const area = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => ({ focus: () => { setOpen(true); setTimeout(() => area.current?.focus(), 0) } }))

  useEffect(() => { setText(save.notes[q.id]?.text ?? ''); setOpen(!!(openInit || save.notes[q.id] || wrong)); setSaved('idle') }, [q.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (text === stored) return
    setSaved('typing')
    const t = setTimeout(() => { setNote(q.id, text); setSaved('saved') }, 500)
    return () => clearTimeout(t)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  const flush = () => { if (text !== stored) { setNote(q.id, text); setSaved('saved') } }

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
    setText(t => t + add)
    setTimeout(() => { el?.focus(); el?.setSelectionRange(el.value.length, el.value.length) }, 0)
  }

  if (!open) return <button className="btn sm" onClick={() => { setOpen(true); setTimeout(() => area.current?.focus(), 0) }}>📝 写笔记 N</button>
  return (
    <div className={compact ? 'grid gap-2' : 'frame cyan p-3 grid gap-2'}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="px text-[13px] text-[var(--cyan)]">📝 我的笔记{wrong ? ' · 用自己的话写下为什么错' : ''}</span>
        <span className="vt text-[13px] text-[var(--muted)] ml-auto">{saved === 'typing' ? '…' : saved === 'saved' || stored ? '✓ 已保存在本机' : '会自动保存'}</span>
      </div>
      <div className="flex flex-wrap gap-2">{chips.map(c => <button key={c} type="button" className="btn sm" style={{ fontSize: 12, padding: '2px 8px' }} onClick={() => insert(c)}>+ {c}</button>)}</div>
      <textarea ref={area} value={text} onChange={e => setText(e.target.value)} onBlur={flush} rows={compact ? 2 : 3}
        placeholder={wrong ? '例：我把候选键当成了超键——候选键是“不能再删属性”的最小超键。' : '写下这题的关键点，复习时会再看到。'}
        className="w-full bg-[var(--panel2)] text-[var(--text)] p-2 text-[14px] leading-relaxed" style={{ boxShadow: '0 0 0 2px var(--line)', resize: 'vertical', fontFamily: 'inherit' }} />
    </div>
  )
})
