import { useEffect, useRef, useState, type RefObject } from 'react'
import { Shuffle, Swords, Undo2, UserRound, X } from 'lucide-react'
import { HEROES, WEAPONS, canHold, type Hero, type Weapon } from '../lib/themes'
import { useStore } from '../lib/store'
import type { Stage3D } from '../lib/stage3d'
import './QuickLook.css'

type Look = { hero: Hero; weapon: Weapon }
type Mode = 'hero' | 'weapon' | 'both' | 'undo'
type Props = Look & { stage: RefObject<Stage3D | null> }

function compatible(h:Hero,w:Weapon) {
  return canHold(h,w) && (h.statue || w.kind==='melee')
}
function pick<T>(pool:T[]) {
  return pool[Math.floor(Math.random()*pool.length)]
}
function equipped(h:Hero,w:Weapon) {
  if(w.kind!=='own')return w.id
  if(h.id==='visor')return 'stm556'
  if(h.id==='ivory')return 'eclipse'
  if(h.id==='alf')return 'blaster'
  if(h.id!=='merc' && (!h.statue||h.style==='sword'))return 'sword'
  return w.id
}
function roll({hero,weapon}:Look,mode:Exclude<Mode,'undo'>):Look {
  const next=mode==='weapon'?hero:pick(HEROES.filter(h=>h.id!==hero.id && (mode==='both'||compatible(h,weapon))))
  if(mode==='hero')return {hero:next,weapon}
  const current=equipped(hero,weapon)
  const choices=WEAPONS.filter(w=>w.kind!=='own'&&w.id!==current&&compatible(next,w))
  return {hero:next,weapon:pick(choices)}
}

export function QuickLook({hero,weapon,stage}:Props) {
  const {setLook}=useStore()
  const wrap=useRef<HTMLDivElement>(null)
  const toggle=useRef<HTMLButtonElement>(null)
  const [open,setOpen]=useState(false)
  const [previous,setPrevious]=useState<Look|null>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(!open)return
    function outside(e:PointerEvent) {
      if(!wrap.current?.contains(e.target as Node))setOpen(false)
    }
    function escape(e:KeyboardEvent) {
      if(e.key==='Escape'){setOpen(false);toggle.current?.focus()}
    }
    function close(){setOpen(false)}
    document.addEventListener('pointerdown',outside,true)
    document.addEventListener('keydown',escape)
    window.addEventListener('pdbm-ready',close)
    return ()=>{
      document.removeEventListener('pointerdown',outside,true)
      document.removeEventListener('keydown',escape)
      window.removeEventListener('pdbm-ready',close)
    }
  },[open])
  async function change(mode:Mode){
    if(busy)return
    const st=stage.current
    if(!st){setError('战斗画面加载中，请稍后再试');return}
    const current={hero,weapon}
    const next=mode==='undo'?previous:roll(current,mode)
    if(!next)return
    setBusy(true);setError('')
    try{
      await st.ready
      if(st!==stage.current)return
      await st.setHero(next.hero.id,next.weapon.id)
      if(st!==stage.current)return
      setPrevious(current)
      setLook({hero:next.hero.id,weapon:next.weapon.id})
    }catch{setError('换装失败，请重试')}
    finally{setBusy(false)}
  }
  return <div ref={wrap} className="quickLook" data-open={open} role="group" aria-label="战斗换装">
    <div className="quickLookBar">
      {open && <>
        <button type="button" aria-label="随机换人物" onClick={()=>change('hero')} disabled={busy}><UserRound/>人物</button>
        <button type="button" aria-label="随机换武器" onClick={()=>change('weapon')} disabled={busy}><Swords/>武器</button>
        <button type="button" aria-label="随机换人物和武器" onClick={()=>change('both')} disabled={busy}><Shuffle/>一起换</button>
        <button type="button" title="换回上一套" aria-label="换回上一套" onClick={()=>change('undo')} disabled={busy||!previous}><Undo2/></button>
      </>}
      <button key="toggle" ref={toggle} type="button" aria-label={open?'收起随机换装':'随机换装'} aria-expanded={open}
        onClick={()=>{setOpen(!open);setError('')}}>
        {open?<X/>:<><Shuffle/>换装</>}
      </button>
    </div>
    {open && <span className="quickLookName" data-status={busy||error?"pending":"ok"} role="status">{busy?'换装中…':error||hero.zh+' · '+weapon.zh}</span>}
  </div>
}
