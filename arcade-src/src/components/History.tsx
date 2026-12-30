import { QuestionMedia } from '../components/QuestionMedia'
import { CopyQuestion } from './CopySupport'
import { MathText } from './MathText'
import {useState} from 'react'
import type {Question} from '../lib/types'
import {Review} from './Review'
import {NoteBox} from './NoteBox'

// The live cursor stays on its question. Reviewing a past attempt never fires its submit handler.
export function useHistory(deck:Question[], current:number, answers:(number|null)[], timed=false){
  const [cursor,go]=useState<number|null>(null)
  const viewing=cursor!==null && cursor<current && !!deck.length
  const to=(i:number|null)=>{go(i);window.scrollTo(0,0)}
  const previous=<button className="btn sm" disabled={!current} onClick={()=>to(current-1)}>上一题</button>
  if(!viewing)return {viewing,previous,review:null,reset:()=>go(null)}
  const q=deck[cursor%deck.length],choice=answers[cursor]
  const review=<article className="quiz frame p-5" data-history="">
    <nav className="flex flex-wrap gap-2 items-center mb-4">
      <button className="btn sm" disabled={cursor===0} onClick={()=>to(cursor-1)}>上一题</button>
      <span className="badge">回看第 {cursor+1} 题</span>
      <button className="btn sm" onClick={()=>to(cursor+1===current?null:cursor+1)}>下一题</button>
      <button className="btn sm cyan ml-auto" onClick={()=>to(null)}>返回当前题</button>
    </nav>
    {timed&&<p className="text-sm text-[var(--muted)]">回看期间已暂停计时</p>}
    <CopyQuestion key={q.id} q={q}/>
    <h2 className="text-[17px] leading-relaxed mb-4"><MathText text={q.q}/></h2>
      <QuestionMedia key={q.id} id={q.id}/>
    {q.zh&&<details className="mb-3"><summary>中文翻译</summary><MathText text={q.zh}/></details>}
    <div className="grid gap-3">{q.options.map((o,k)=><div key={k} className={'opt '+(k===q.answer?'right':choice===k?'wrong':'')}>
      <span className="key">{'ABCD'[k]}</span><span><MathText text={o.text}/>{choice===k&&<b> · 你的选择</b>}</span>
    </div>)}</div>
    {choice!==undefined?<Review q={q} choice={choice}/>:<p>本题正确答案为 {'ABCD'[q.answer]}。旧存档未记录所选项。</p>}
    <NoteBox q={q} key={q.id} wrong={choice!==undefined&&choice!==q.answer}/>
  </article>
  return {viewing,previous,review,reset:()=>go(null)}
}
