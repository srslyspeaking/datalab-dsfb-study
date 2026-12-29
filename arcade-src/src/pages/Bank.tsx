import { beginSet } from '../lib/score'
import { FightLayout } from '../components/FightLayout'
import { Arena } from '../components/Arena'
import { useBattle } from '../lib/battle'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { STAGES, CHAPTER_LABEL } from '../lib/config'
import { ORDERED, shuffle } from '../lib/data'
import { useStore } from '../lib/store'
import { QuestionCard } from '../components/QuestionCard'

type Position = { ids?:string[]; cursor?:string }
function read(key:string):Position {
  try {return JSON.parse(localStorage.getItem(key)||'{}')||{}} catch {return {}}
}
export default function Bank() {
  const [toolsOpen,setToolsOpen]=useState(false)
  const [params,change]=useSearchParams()
  const chapter=params.get('chapter'), stage=params.get('stage')
  const scope=chapter||stage||'all'
  const random=params.get('order')==='random'
  const key='pdbm-bank-v2-'+scope+(random?'-random':'-seq')
  const {save}=useStore()
  const [deck,setDeck]=useState(()=>{
    const pool=ORDERED.filter(q=>(!stage||q.stage===stage)&&(!chapter||q.chapter===chapter))
    const {ids,cursor}=localStorage.getItem(key)?read(key):read(key.replace('pdbm-bank-v2-','pdbm-sync-local-bank-'))
    const byId=new Map(pool.map(q=>[q.id,q]))
    const valid=Array.isArray(ids)&&ids.length===pool.length&&new Set(ids).size===pool.length&&ids.every(id=>byId.has(id))
    const list=random ? valid ? ids.map(id=>byId.get(id)!) : shuffle(pool) : pool
    return {list,index:Math.max(0,list.findIndex(q=>q.id===cursor))}
  })
  const {list,index}=deck, q=list[index]
  const [jump,setJump]=useState(String(index+1))
  const [answered,setAnswered]=useState(()=>{
    try {const d=JSON.parse(localStorage.getItem(key+'-card')||'{}');return d.id===q?.id && !!d.done} catch {return false}
  })
  // Match the question checkpoint, without replaying its attack or rewards.
  const [encounter]=useState(()=>{
    const fresh={foeMax:800,foeHp:800,tier:q?.difficulty||1}
    try {
      const pet=JSON.parse(sessionStorage.getItem(key+'-pet')||'{}')
      if(pet.foeHp>=0&&pet.foeHp<=800&&[1,2,3].includes(pet.foeTier)){
        return {...fresh,foeHp:pet.foeHp,foeTier:pet.foeTier,kos:pet.kos,combo:pet.combo}
      }
    }catch{ /* storage disabled */ }
    return fresh
  })
  const battle=useBattle(encounter)
  useEffect(()=>{
    const {foeHp,foeTier,kos,combo}=battle.s
    try {sessionStorage.setItem(key+'-pet',JSON.stringify({foeHp,foeTier,kos,combo}))}catch{ /* storage disabled */ }
  },[key,battle.s])
  const [round,setRound]=useState(0)
  useEffect(()=>{
    if(!q) return
    const cursor=q.id
    try {localStorage.setItem("pdbm-last-bank",JSON.stringify({search:params.toString(),id:q.id,i:index,n:list.length}));localStorage.setItem(key,JSON.stringify({cursor,ids:random?list.map(item=>item.id):undefined}))} catch { /* session only */ }
  },[answered,index,key,list,q,random])
  function move(i:number,items=list) {
    const next=Math.max(0,Math.min(items.length-1,i))
    let restored=false
    try {
      const current=localStorage.getItem(key+'-card')
      if(items!==list)for(const item of list)sessionStorage.removeItem(key+'-attempt-'+item.id)
      if(items===list && next!==index && current && q && JSON.parse(current).id===q.id) sessionStorage.setItem(key+'-attempt-'+q.id,current)
      const prior=items===list && next!==index && sessionStorage.getItem(key+'-attempt-'+items[next].id)
      if(prior){
        localStorage.setItem(key+'-card',prior)
        restored=!!JSON.parse(prior).done
      }else localStorage.removeItem(key+'-card')
    }catch{ /* session only */ }
    if(battle.s.foeHp<=0)battle.respawn(800,items[next].difficulty)
    else battle.setTier(items[next].difficulty)
    setAnswered(restored); setJump(String(next+1)); setDeck({list:items,index:next}); setRound(n=>n+1)
    setToolsOpen(false)
    window.scrollTo(0,0)
  }
  function select(unit:string,mixed:boolean) {
    const p=new URLSearchParams()
    if(unit!=='all')p.set(STAGES.some(s=>s.id===unit)?'stage':'chapter',unit)
    if(mixed)p.set('order','random')
    change(p)
  }
  const done=list.filter(item=>save.stats[item.id]).length
  const unseen=list.findIndex(item=>!save.stats[item.id])
  const title=CHAPTER_LABEL[scope]||STAGES.find(s=>s.id===scope)?.title||'全部题库'
  return <section className={`bank ${save.fx==="off"?"":"expanded"} ${toolsOpen?"toolsOpen":""}`}>
    <div className="bankRow"><Link to="/">‹ 课程大纲</Link><span>已做 {done} / {list.length} 题</span>
      <button className="bankToggle" aria-expanded={toolsOpen} onClick={()=>setToolsOpen(v=>!v)}>{toolsOpen?'收起':'选单元 · '+(random?'随机':'顺序')+' ﹀'}</button></div>
    <h1>{title}</h1>
    <div className="bankRow bankTools">
      <select aria-label="选择章节或单元" value={scope} onChange={e=>select(e.target.value,random)}>
        <option value="all">全部题库</option>
        {STAGES.map(s=><optgroup label={s.title} key={s.id}><option value={s.id}>{s.code} · 整章</option>
          {s.chapters.map(ch=><option key={ch} value={ch}>{CHAPTER_LABEL[ch]}</option>)}</optgroup>)}
      </select>
      <div className="orderTabs">{['顺序','随机'].map((v,i)=><button key={v} aria-pressed={random===!!i} onClick={()=>select(scope,!!i)}>{v}</button>)}</div>
    </div>
    {!q ? <p>该单元没有匹配的题目，请重新选择。</p> : <>
      <div className="bankRow bankJump">
        <form onSubmit={e=>{e.preventDefault();move(Number(jump)-1)}}>第 <input type="number" aria-label="题号" min="1" max={list.length} required value={jump} onChange={e=>setJump(e.target.value)}/> 题 <button>跳转</button></form>
        {unseen>=0 && <button onClick={()=>move(unseen)}>首道未做题</button>}
        {random && <button onClick={()=>{beginSet();move(0,shuffle(list))}}>重新洗牌</button>}
      </div>
      <FightLayout questionId={q.id} arena={<Arena s={battle.s} chapter={q.chapter} visualOnly note="自由刷题"/>}>
      <QuestionCard bookmark={key+'-card'} key={round} study q={q} index={index} total={list.length} onAnswered={o=>{
        setAnswered(true)
        if(o.correct)battle.hit(100,battle.s.combo+1)
        else battle.counter(battle.s.heroHp)
      }} onNext={()=>move(index+1)}/>
      <div className="bankRow bankFoot">
        <button className="btn" disabled={!index} onClick={()=>move(index-1)}>上一题</button>
        {answered&&<button className="btn" onClick={()=>move(index)}>重做本题</button>}
        {index+1<list.length ? <button className="btn cyan" onClick={()=>move(index+1)}>{answered?'下一题 →':'跳过此题 →'}</button>
        : unseen>=0 ? <button className="btn cyan" onClick={()=>move(unseen)}>继续未做题</button> : <Link className="btn cyan" to="/">完成 · 返回大纲</Link>}
      </div>
      </FightLayout>
    </>}
  </section>
}
