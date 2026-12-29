import { useLayoutEffect, useRef, useState } from 'react'
import { QMAP } from './data'
import type { BattleState } from './battle'
type Round={
  ids:string[],i:number,left:number,battle?:BattleState,secs?:number,scope?:string,
  pts?:number,streak?:number,maxStreak?:number,wrong?:string[],right?:number,
  found?:string[],stage?:'find'|'answer'|'judged',pick?:number|null,findLeft?:number,answerLeft?:number,
  picks?:(number|null)[],ans?:(number|null)[],time?:number[],mins?:number
}
const prefix='pdbm-round-v2-'
export function useRound(mode:string){
  const [saved]=useState<Round|undefined>(()=>{
    try {
      const r:Round=JSON.parse(localStorage.getItem(prefix+mode)||'null')
      if(r?.ids?.length && r.ids.every(id=>QMAP[id]) && r.left>0 && r.i>=0)return r
    }catch{ /* no valid checkpoint */ }
  })
  return saved
}
export function useCheckpoint(mode:string,playing:boolean,round:Round){
  const latest=useRef(round)
  latest.current=round
  useLayoutEffect(()=>{
    if(!playing){try{localStorage.removeItem(prefix+mode)}catch{};return}
    const flush=()=>{
      const r=latest.current
      const battle=r.battle?{...r.battle,event:{id:0,kind:'spawn'}}:undefined
      try{
        localStorage.setItem(prefix+mode,JSON.stringify({...r,battle}))
        localStorage.setItem('pdbm-last-arcade',mode)
      }catch{ /* storage unavailable */ }
    }
    flush()
    window.addEventListener('pagehide',flush)
    return ()=>{window.removeEventListener('pagehide',flush);flush()}
  },[mode,playing])
  useLayoutEffect(()=>{
    if(!playing)return
    const battle=round.battle?{...round.battle,event:{id:0,kind:'spawn'}}:undefined
    try {localStorage.setItem(prefix+mode,JSON.stringify({...round,battle}))}catch{}
  },[mode,playing,round.i,round.ans,round.stage,round.found,round.pick,round.pts,round.wrong,Math.floor(round.left/10)])
}
export function lastArcade(){
  try{
    const id=localStorage.getItem('pdbm-last-arcade')
    if(id && ['blitz','hunter','boss'].includes(id) && localStorage.getItem(prefix+id))return '/arcade/'+id
  }catch{}
  return '/arcade'
}
