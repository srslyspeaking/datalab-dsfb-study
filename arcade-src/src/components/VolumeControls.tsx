import { useEffect, useState } from 'react'
import { Volume2, VolumeX, Plus, Minus } from 'lucide-react'
import { masterVolume, setMasterVolume, setMuted, musicContext, sfx } from '../lib/sound'
import { useStore } from '../lib/store'
import './volume.css'

export function VolumeControls(){
  const { save, toggleSound }=useStore()
  const [volume,show]=useState(masterVolume)
  const current=save.sound?volume:0
  const muteLabel=save.sound?'静音':'开启声音'
  function change(next:number){
    if(next===current)return
    if(next>0){
      try{
        const audio=musicContext()
        if(audio.state==='suspended')void audio.resume().catch(()=>{})
      }catch{ /* optional device audio */ }
      setMasterVolume(next)
      show(masterVolume())
    }
    if((next>0)!==save.sound){setMuted(!next);toggleSound()}
    if(next>0)sfx('key')
  }
  function toggle(){change(save.sound?0:volume)}
  useEffect(()=>{
    function onKey(e:KeyboardEvent){
      const node=e.target as HTMLElement
      if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||node?.isContentEditable||
        node?.closest('input,select,textarea,[role="textbox"],[role="separator"]'))return
      if(e.key==='+'||e.key==='=')change(Math.min(100,current+10))
      else if(e.key==='-')change(Math.max(0,current-10))
      else if(e.key.toLowerCase()==='m'&&!e.repeat)toggle()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  })
  return <div className="soundBar" role="group" aria-label="总音量">
    <button type="button" aria-label={muteLabel} aria-pressed={!save.sound} title={muteLabel+' (M)'} onClick={toggle}>
      {save.sound?<Volume2 size={16}/>:<VolumeX size={16}/>}
    </button>
    <button type="button" aria-label="减小音量" title="减小音量 (-)" disabled={!current} onClick={()=>change(current-10)}><Minus size={14}/></button>
    <output aria-live="polite" aria-label="当前音量">{current}%</output>
    <button type="button" aria-label="增大音量" title="增大音量 (+)" disabled={current===100} onClick={()=>change(current+10)}><Plus size={14}/></button>
  </div>
}
