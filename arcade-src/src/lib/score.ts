import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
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

// Keep one player mounted with the header, even outside a fight.
const listeners=new Set<()=>void>()
const subscribe=(fn:()=>void)=>{ listeners.add(fn);return ()=>{listeners.delete(fn)} }
function changed(){listeners.forEach(fn=>fn())}
let level=volume(), sceneId='arcade'
export function useMusicLevel(){
  return useSyncExternalStore(subscribe,()=>level)
}
export function setMusicLevel(value:number){
  if(level>0 && !value)remember('pdbm-last-volume',String(level))
  level=Math.min(100,Math.max(0,value))
  remember(musicKey,String(level))
  changed()
}
export function toggleMusic(){
  setMusicLevel(level?0:Number(preference('pdbm-last-volume','29'))||29)
}
export function useBattleMusic(id:string){
  useEffect(()=>{
    if(sceneId!==id){sceneId=id;changed()}
  },[id])
}
export function useSiteMusic(selected:string,on:boolean){
  const scene=useSyncExternalStore(subscribe,()=>sceneId)
  const fixed=THEMES.find(t=>t.id===selected)
  const music=useMusicLevel()
  useScore(fixed?.id??scene,on,music)
  useEffect(()=>{
    const sync=()=>{level=volume();changed()}
    window.addEventListener('pdbm-sync-remote',sync)
    return ()=>window.removeEventListener('pdbm-sync-remote',sync)
  },[])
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
// Eight bars of plucked strings, wood bells and a quiet fifth under the grove.
async function groveLoop(){
  const sr=24000, beat=.75, period=32*beat
  const c=new OfflineAudioContext(2,period*sr,sr)
  function tone(key:number,when:number,level:number,tail:number,pan:number,soft=false){
    const freq=440*2**((key-69)/12)
    const p=c.createStereoPanner()
    p.pan.value=pan;p.connect(c.destination)
    for(const [ratio,amp] of (soft?[[1,1],[2,.14]]:[[1,1],[2.003,.25],[3.01,.07]])){
      const osc=c.createOscillator(),gain=c.createGain(),t=when*beat
      osc.frequency.value=freq*ratio
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(level*amp,t+(soft?.31:.013))
      gain.gain.exponentialRampToValueAtTime(.00002,t+tail/Math.sqrt(ratio))
      osc.connect(gain);gain.connect(p);osc.start(t);osc.stop(t+tail)
    }
  }
  const bass=[50,45,47,43,50,45,43,45]
  const tune=[74,78,81,83,81,76,73,69,71,74,78,81,79,74,71,69,74,78,81,86,85,81,76,73,71,74,79,83,81,76,73,69]
  for(let i=0;i<8;i++){
    tone(bass[i],i*4,.098,2.95,-.13,true)
    tone(bass[i]+7,i*4+.08,.055,2.8,.22,true)
    for(let n=0;n<4;n++){
      const at=i*4+n, note=tune[at]
      tone(note,at,n%2?.052:.09,Math.min(1.86,(32-at)*beat-.03),.33*Math.sin(at))
      if(n===1||n===2)tone(note+12,at+.5,.023,.82,-.42)
    }
  }
  return c.startRendering()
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
      try{const c=musicContext();if(c.state!=='running'&&c.state!=='closed')void c.resume().catch(()=>{})}catch{ /* no Web Audio */ }
    }
    const fade=()=>{
      if(!gain)return
      const t=gain.context.currentTime
      gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(loud.current*.006,t,.12)
    }
    adjust.current=fade
    const load=async()=>{
      try{
        const c=musicContext()
        let buffer=lastTrack?.scene===scene?lastTrack.buffer:undefined
        if(!buffer){
          if(scene==='grove')buffer=await groveLoop()
          else{
            const res=await fetch(import.meta.env.BASE_URL+'assets/bgm/'+scene+'.mp3',{signal:ctrl.signal})
            if(!res.ok||cancelled)return
            const data=await res.arrayBuffer()
            if(cancelled)return
            buffer=await c.decodeAudioData(data)
          }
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
    const resume=()=>{if(!document.hidden)unlock()}
    document.addEventListener('visibilitychange',resume)
    document.addEventListener('pointerup',unlock)
    window.addEventListener('pageshow',resume)
    void load()
    return ()=>{
      adjust.current=null;cancelled=true;ctrl.abort()
      document.removeEventListener('pointerdown',unlock)
      document.removeEventListener('keydown',unlock)
      document.removeEventListener('visibilitychange',resume)
      document.removeEventListener('pointerup',unlock)
      window.removeEventListener('pageshow',resume)
      if(gain&&src){
        const t=gain.context.currentTime
        gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.038)
        src.onended=()=>{src?.disconnect();gain?.disconnect()}
        src.stop(t+.21)
      }
    }
  },[scene,audible])
}
