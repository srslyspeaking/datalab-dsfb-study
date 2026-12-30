import { QuestionMedia } from '../components/QuestionMedia'
import { CopyQuestion } from './CopySupport'
import { MathText } from './MathText'
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import type { ErrorTag, Question } from '../lib/types'
import { useStore } from '../lib/store'
import { CHAPTER_LABEL, ERROR_TAGS, KIND_LABEL } from '../lib/config'
import { sfx } from '../lib/sound'
import { Review } from './Review'
import { TagMenu } from './TagMenu'
import { Float } from './Float'
import { NoteBox, type NoteBoxHandle } from './NoteBox'

const L = 'ABCD'
/** the study site that holds the slide pages and question figures (one folder up from the arcade) */
const SITE = import.meta.env.DEV ? 'https://srslyspeaking.github.io/datalab-dsfb-study/' : '../'
let zhOpen = false   // 中文翻译：默认折叠，本次打开期间记住
export interface Outcome { correct: boolean; choice: number | null; hinted: boolean; mult: number; gained: number }

export function QuestionCard({ q, index, total, onNext, onAnswered, onTag, revive, study, bookmark, completed, onSettleReady }: {
  q: Question; index: number; total: number; onNext: () => void; onAnswered?: (o: Outcome) => void; onTag?: (label: string) => void; revive?: boolean; study?: boolean; bookmark?:string; completed?:boolean
  /** the last question is answered (and tagged if wrong): the page's own 结算 button may light up */
  onSettleReady?: (ready: boolean) => void
}) {
  const { save, record, bury, revive: reviveFn, toggleFav } = useStore()
  const [saved]=useState(()=>{
    try {
      const d=bookmark && JSON.parse(localStorage.getItem(bookmark)||'null')
      if(d?.id===q.id && (study || revive || !!d.done===(completed!==undefined))) return d
    } catch { /* no saved card */ }
    return {}
  })
  const [sel, setSel] = useState<number | null>(saved.sel ?? (completed===undefined?null:completed?q.answer:null))
  const [done, setDone] = useState<boolean>(saved.done??completed!==undefined)
  const [hint, setHint] = useState<boolean>(saved.hint??false)
  const [tag, setTag] = useState<ErrorTag | undefined>(saved.tag)
  const [zh, setZhState] = useState<boolean>(saved.zh??zhOpen)
  const setZh = useCallback((v: boolean) => { zhOpen = v; setZhState(v) }, [])
  const [fx, setFx] = useState({ id: 0, text: '', color: '' })
  const shake = useAnimationControls()
  const note = useRef<NoteBoxHandle>(null)
  const gone = hint ? q.options.findIndex((_, i) => i !== q.answer) : -1

  useEffect(()=>{
    if(bookmark) try {localStorage.setItem(bookmark,JSON.stringify({id:q.id,sel,done,hint,tag,zh,at:Date.now()}))} catch { /* session only */ }
  },[bookmark,q.id,sel,done,hint,tag,zh])
  useEffect(() => { if(bookmark)return; setSel(null); setDone(false); setHint(false); setTag(undefined) }, [q.id])

  const submit = useCallback(() => {
    if (done || sel === null) return
    const correct = sel === q.answer
    setDone(true)
    let res = { gained: 0, mult: 1 }
    if (study) record(q.id,correct,{points:false,combo:false,hp:false})
    else if (revive) { reviveFn(q.id, correct); record(q.id, correct, { points: false, combo: false }) }
    else {
      res = record(q.id, correct, { hinted: hint })
      if (correct) setFx(f => ({ id: f.id + 1, text: save.hp.value<=0?'♥ +1':`+${res.gained}${res.mult > 1 ? ` x${res.mult}` : ''}`, color: 'var(--green)' }))
    }
    if (!correct && !study) { setFx(f => ({ id: f.id + 1, text: revive ? 'STILL DEAD' : '-1 HP', color: 'var(--red)' })); if (save.fx === 'full') shake.start({ x: [0, -8, 8, -6, 6, 0], transition: { duration: .35 } }) }
    onAnswered?.({ correct, choice: sel, hinted: hint, ...res })
  }, [done, sel, q, hint, record, study, revive, reviveFn, shake, onAnswered, save.fx, save.hp.value])

  const pickTag = useCallback((t: ErrorTag) => { setTag(t); bury(q.id, t); onTag?.(ERROR_TAGS.find(x => x.id === t)!.label + '！') }, [bury, q.id, onTag])
  const canNext = done && (study || sel === q.answer || !!tag)
  const last = index + 1 >= total
  useEffect(() => { onSettleReady?.(last && canNext) }, [last, canNext, onSettleReady])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el=e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented || el?.isContentEditable || el?.closest('[role="separator"]') || el?.matches('textarea,input,select,summary') || (e.key==='Enter' && el?.closest('button:not(.opt),a'))) return
      if(e.repeat&&e.key==='Enter'){e.preventDefault();return}
      const k = e.key.toLowerCase()
      if (!done && ['1', '2', '3', '4'].includes(k)) { const i = +k - 1; if (i < q.options.length && i !== gone) { setSel(i); sfx('key'); window.dispatchEvent(new CustomEvent('pdbm-ready')) } }
      else if (done && sel !== q.answer && ['5', '6', '7', '8'].includes(k)) pickTag(ERROR_TAGS[+k - 5].id)
      else if (k === 'enter') { e.preventDefault(); if (!done) submit(); else if (canNext && !last) onNext() }
      else if (k === 'h' && !done) { setHint(true); sfx('key') }
      else if (k === 't' && q.zh) { setZh(!zh); sfx('toggle') }
      else if (k === 'f') toggleFav(q.id)
      else if (k === 'n' && done) { e.preventDefault(); note.current?.focus() }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [done, sel, q, gone, submit, canNext, onNext, pickTag, toggleFav, zh, setZh])

  const fav = save.favorites.includes(q.id)
  return (
    <motion.article animate={shake} className={`quiz frame ${q.difficulty === 3 ? 'violet' : ''} p-5 relative`}>
      <Float {...fx} />
      <div className="progressTrack"><i style={{width: ((index+1)/total)*100+'%'}}/></div>
      <div className="qmeta flex flex-wrap gap-2 items-center mb-3">
        <span className="badge text-[var(--cyan)]">{index + 1}/{total}</span>
        <span className="badge text-[var(--muted)]">{CHAPTER_LABEL[q.chapter]}</span>
        {q.zh && <button className="quickTranslate" aria-label="中文翻译" aria-expanded={zh} onClick={()=>setZh(!zh)}>{zh?'收起中文':'中文翻译'}</button>}
        <details className="qinfo"><summary>题目详情</summary><div>{KIND_LABEL[q.kind]} · 
        <span className={`badge ${q.difficulty === 3 ? 'text-[var(--violet)]' : 'text-[var(--muted)]'}`}>{'★'.repeat(q.difficulty)}{q.difficulty === 3 ? ' BOSS' : ''}</span>
        <span className="badge text-[var(--muted)]">{q.origin === 'past_exam' ? '往年真题' : '生成题'}</span></div></details>
        <button className={`btn sm ml-auto ${fav ? 'amber' : ''}`} onClick={() => toggleFav(q.id)} title="F">{fav ? '★ 已收藏' : '☆ 收藏'}</button>
      </div>
      {save.hp.value <= 0 && !revive && !study && <div className="frame red p-2 mb-3 text-[14px]"><span className="px text-[13px] text-[var(--red)]">♥ 0 / 5</span> 当前没有爱心。答对一题即可恢复 1 颗，下一题起继续计分。</div>}
      <CopyQuestion key={q.id} q={q}/>
      <h2 className={`text-[17px] leading-relaxed font-bold m-0 ${q.zh ? 'mb-2' : 'mb-4'}`}><MathText text={q.q}/></h2>
      <QuestionMedia key={q.id} id={q.id}/>
      {q.zh && <div className="translation mb-4">
        <button className="btn sm" aria-expanded={zh} onClick={() => setZh(!zh)}>{zh ? '收起中文' : '中文翻译'} <span className="text-[var(--muted)]">T</span></button>
        {zh && <p className="mt-2 mb-0 pl-3 border-l-2 border-[var(--cyan)] text-[15px] leading-relaxed text-[var(--muted)]"><MathText text={q.zh}/></p>}
      </div>}
      <div className="grid gap-3">
        {q.options.map((o, i) => {
          const cls = done ? (i === q.answer ? 'right' : i === sel ? 'wrong' : '') : (i === sel ? 'sel' : '')
          return <button key={i} className={`opt ${cls} ${i === gone ? 'gone' : ''}`} disabled={done || i === gone} onClick={() => { setSel(i); sfx('key'); window.dispatchEvent(new CustomEvent('pdbm-ready')) }}>
            <span className="key">{L[i]}</span><span><MathText text={o.text}/>{zh && o.zh && <small className="block mt-1 text-[13px] text-[var(--muted)] font-normal"><MathText text={o.zh}/></small>}</span></button>
        })}
      </div>
      {!done && save.notes[q.id] && <div className="vt text-[14px] text-[var(--cyan)] mt-3">📝 你给这题写过笔记，答完后显示</div>}
      {hint && !done && <div className="frame amber p-3 mt-4 text-[14px]"><span className="px text-[13px] text-[var(--amber)]">HINT · 已划掉一个错误选项，{study ? '可继续作答' : '本题得分减半'}</span><br />{q.refs[0] ? `回看课件：${q.refs[0].file} p.${q.refs[0].page}${q.refs[0].title ? `「${q.refs[0].title}」` : ''}，先想清楚这一页讲的定义，再看剩下三个选项。` : '先找出题干的关键条件，再比较剩下三个选项。'}</div>}
      <div className="qactions flex flex-wrap gap-3 mt-5 items-center">
        {!done ? <>
          <button key="submit" className="btn cyan" disabled={sel === null} onClick={submit}>确认答案</button>
          <button className="btn amber" disabled={hint} onClick={() => setHint(true)}>提示</button>
          
        </> : <>
          {!last && !study && <button key="continue" className="btn green" disabled={!canNext} onClick={onNext}>下一题 →</button>}
          {!canNext && <span className="vt text-[14px] text-[var(--red)]">请在下方选择错因，再继续练习</span>}
          {last && canNext && !study && <span className="vt text-[14px] text-[var(--green)]">已答完，点右上角「结束练习」查看结果</span>}
          <span className="keyHint vt text-[14px] text-[var(--muted)]">N 写笔记</span>
        </>}
      </div>
      {done && sel !== q.answer && <div className="mt-4"><TagMenu value={tag} onPick={pickTag} /></div>}
      {done && <div className="mt-3"><NoteBox ref={note} q={q} wrong={sel !== q.answer} /></div>}
      {done && q.slide && <details className="mt-3" open={!!q.verified || !!q.img}>
        <summary className="cursor-pointer px text-[14px] text-[var(--cyan)]">📄 {q.id.startsWith('scenario-')?'相关知识':'课件原页'} p.{q.source_page}</summary>
        <a href={SITE + q.slide} target="pdbm-course-review" referrerPolicy="no-referrer"><img src={SITE + q.slide} alt={`课件第 ${q.source_page} 页`} loading="lazy" className="block max-w-full mt-2 rounded-xl border border-[var(--line)]" /></a>
      </details>}
      {done && <Review q={q} choice={sel} />}
    </motion.article>
  )
}
