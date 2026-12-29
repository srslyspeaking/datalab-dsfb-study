import { useEffect, useRef, useState } from 'react'
import { THEMES, themeForChapter } from './themes'
import { musicContext, output } from './sound'

export const musicKey='pdbm-bgm-level'
// Start the new lineup in mixed rotation, including users with a retired pet pinned.
export const creatureKey='pdbm-creature-v2'
export function preference(key:string,fallback:string){
  try{return localStorage.getItem(key)??fallback}catch{return fallback}
}
export function remember(key:string,value:string){
  try{localStorage.setItem(key,value)}catch{ /* storage disabled */ }
}
export function volume(){
  const n=Number(preference(musicKey,'29'))
  return Number.isFinite(n)?Math.min(100,Math.max(0,n)):29
}

const setKey='pdbm-set-scene'
let generation=Number(preference('pdbm-set-id','0'))||0
export function beginSet(){
  generation++
  remember('pdbm-set-id',String(generation))
}
function sequence(){
  const hash=location.hash
  return generation+':'+(hash.startsWith('#/bank')?hash:hash.split('?')[0])
}
function resolveSet(chapter?:string){
  const key=sequence()
  let prev:{key?:string;index?:number;serial?:number}={}
  try{prev=JSON.parse(preference(setKey,'{}'))||{}}catch{ /* older version */ }
  if(key===prev.key&&prev.index!=null&&THEMES[prev.index])return {key,index:prev.index,serial:prev.serial??0}
  const index=prev.index!=null?(prev.index+1)%THEMES.length:THEMES.indexOf(themeForChapter(chapter))
  const state={key,index:Math.max(0,index),serial:(prev.serial??-1)+1}
  remember(setKey,JSON.stringify(state))
  return state
}
export function useSetScene(chapter?:string){
  const [state,set]=useState(()=>resolveSet(chapter))
  const key=sequence()
  useEffect(()=>{if(key!==state.key)set(resolveSet(chapter))},[chapter,key,state.key])
  return state
}

// One decoded track at a time. Leave the downbeat intact on next question.
let bus:GainNode|undefined
let context:AudioContext|undefined
let lastTrack:{scene:string;buffer:AudioBuffer}|undefined
export function duckMusic(){
  if(!bus||!context)return
  const t=context.currentTime,g=bus.gain
  g.cancelScheduledValues(t);g.setTargetAtTime(.32,t,.033);g.setTargetAtTime(1,t+.52,.23)
}
export function useScore(scene:string,on:boolean,level:number){
  const audible=on&&level>0
  const loud=useRef(level), adjust=useRef<(()=>void)|null>(null)
  useEffect(()=>{loud.current=level;adjust.current?.()},[level])
  useEffect(()=>{
    if(!audible)return
    let cancelled=false,src:AudioBufferSourceNode|undefined,gain:GainNode|undefined
    const ctrl=new AbortController()
    const unlock=()=>{
      try{const c=musicContext();if(c.state==='suspended')void c.resume().catch(()=>{})}catch{ /* no Web Audio */ }
    }
    const fade=()=>{
      if(!gain)return
      const t=gain.context.currentTime
      gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(document.hidden?0:loud.current*.006,t,.12)
    }
    adjust.current=fade
    const load=async()=>{
      try{
        const c=musicContext()
        let buffer=lastTrack?.scene===scene?lastTrack.buffer:undefined
        if(!buffer){
          const res=await fetch(import.meta.env.BASE_URL+'assets/bgm/'+scene+'.mp3',{signal:ctrl.signal})
          if(!res.ok||cancelled)return
          const data=await res.arrayBuffer()
          if(cancelled)return
          buffer=await c.decodeAudioData(data)
          if(cancelled)return
          lastTrack={scene,buffer}
        }
        context=c
        if(!bus){bus=c.createGain();bus.connect(output(c))}
        src=c.createBufferSource();src.buffer=buffer;src.loop=true
        gain=c.createGain();gain.gain.value=0
        src.connect(gain);gain.connect(bus)
        src.start();fade()
        if(navigator.userActivation?.isActive)unlock()
      }catch{ /* answering still works offline or with audio blocked */ }
    }
    document.addEventListener('pointerdown',unlock)
    document.addEventListener('keydown',unlock)
    document.addEventListener('visibilitychange',fade)
    void load()
    return ()=>{
      adjust.current=null;cancelled=true;ctrl.abort()
      document.removeEventListener('pointerdown',unlock)
      document.removeEventListener('keydown',unlock)
      document.removeEventListener('visibilitychange',fade)
      if(gain&&src){
        const t=gain.context.currentTime
        gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.038)
        src.onended=()=>{src?.disconnect();gain?.disconnect()}
        src.stop(t+.21)
      }
    }
  },[scene,audible])
}
