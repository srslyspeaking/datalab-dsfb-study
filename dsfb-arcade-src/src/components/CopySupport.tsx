import { useEffect, useState } from 'react'
import { Copy, Check } from 'lucide-react'
import type { Question } from '../lib/types'
import './copy.css'

function selection(){
  const s=window.getSelection()
  if(!s || s.isCollapsed || !s.rangeCount)return ''
  const root=document.querySelector('main')
  if(!root?.contains(s.anchorNode)||!root.contains(s.focusNode))return ''
  return s.toString()
}

export function CopySupport(){
  useEffect(()=>{
    // Leave editors, IMEs and unselected text to the browser.
    function shortcut(e:KeyboardEvent){
      if(e.isComposing||e.altKey||e.shiftKey||!(e.ctrlKey||e.metaKey)||
        (e.code!=='KeyC'&&e.key.toLowerCase()!=='c'))return
      const el=e.target as HTMLElement
      if(el?.isContentEditable||el?.closest('input,textarea,select,[role=textbox]'))return
      const text=selection()
      // Keep native copy as a fallback when Clipboard API access is denied.
      if(text && navigator.clipboard?.writeText)void navigator.clipboard.writeText(text).catch(()=>{})
    }
    function guard(e:MouseEvent){
      if(!e.detail||!(e.target as Element)?.closest?.('main .opt,main .tok'))return
      if(selection()){e.preventDefault();e.stopPropagation()}
    }
    window.addEventListener('keydown',shortcut,true)
    window.addEventListener('click',guard,true)
    return ()=>{
      window.removeEventListener('keydown',shortcut,true)
      window.removeEventListener('click',guard,true)
    }
  },[])
  return null
}

export function CopyQuestion({q,stemOnly=false}:{q:Question;stemOnly?:boolean}){
  const [status,set]=useState<'ready'|'ok'|'manual'>('ready')
  useEffect(()=>{
    if(status!=='ok')return
    const id=setTimeout(()=>set('ready'),1800)
    return ()=>clearTimeout(id)
  },[status])
  const text=[q.q,...(stemOnly?[]:q.options.map((o,i)=>String.fromCharCode(65+i)+'. '+o.text))].join('\n')
  async function copy(){
    try{
      await navigator.clipboard.writeText(text)
      set('ok')
    }catch{set('manual')}
  }
  return <div className="questionCopy">
    <button type="button" onClick={copy} aria-live="polite" title={stemOnly?'复制题干':'复制题干和选项，不含答案'}>
      {status==='ok'?<Check size={14}/>:<Copy size={14}/>}
      {status==='ok'?'已复制':stemOnly?'复制题干':'复制题目'}
    </button>
    {status==='manual'&&<div className="manualCopy">
      <label>浏览器未允许直接复制，请右键或长按复制
        <textarea readOnly value={text} ref={el=>{el?.focus();el?.select()}} onFocus={e=>e.target.select()}/>
      </label>
      <button type="button" onClick={()=>set('ready')}>收起</button>
    </div>}
  </div>
}
