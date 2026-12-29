import { useEffect, useRef } from 'react'
import type { Question } from '../lib/types'
import { NoteBox, type NoteBoxHandle } from './NoteBox'
import { Review } from './Review'

export function ArcadeReview({q,choice,next,last=false}:{
  q:Question;choice:number|null;next:()=>void;last?:boolean
}){
  const note=useRef<NoteBoxHandle>(null)
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      const el=e.target as HTMLElement
      if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||el?.isContentEditable||
        el?.closest('input,textarea,select,summary,[role="separator"]'))return
      if(e.key==='Enter'){
        if(e.repeat){e.preventDefault();return}
        if(el?.closest('button,a'))return
        e.preventDefault();next()
      }else if(e.key.toLowerCase()==='n'){
        e.preventDefault();note.current?.focus()
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[next])
  return <div className="mt-4">
    <div className="flex items-center gap-3 flex-wrap mb-3">
      <button type="button" className="btn cyan" onClick={next}>{last?'查看结果':'下一题 →'}</button>
      <span className="text-[13px] text-[var(--muted)]" role="status">计时已暂停 · Enter 继续</span>
    </div>
    <NoteBox ref={note} q={q} wrong={choice!==q.answer}/>
    <Review q={q} choice={choice}/>
  </div>
}
