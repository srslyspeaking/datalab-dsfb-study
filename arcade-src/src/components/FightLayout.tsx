import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useStore } from '../lib/store'

const splitKey='pdbm-question-share'
function readSplit(){
  try{
    const n=Number(localStorage.getItem(splitKey))
    if(n>=.22 && n<=.80)return n
  }catch{ /* local preference unavailable */ }
  return null
}

/** The divider belongs to the sticky panel, so it remains reachable in long explanations. */
function Divider(){
  const grip=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const bar=grip.current!,grid=bar.closest<HTMLElement>('.fight')!
    let share=readSplit(), width=0, left=0, min=0, max=0, frame=0
    let drag:{id:number;x:number;initial:number}|null=null
    const limit=(v:number)=>Math.max(min,Math.min(max,v))
    const percent=(v:number)=>Math.round(v*100/width)
    const draw=(v:number)=>{
      if(!width)return
      left=limit(v)
      grid.style.setProperty('--question-size',left+'px')
      const q=percent(left)
      bar.setAttribute('aria-valuenow',String(q))
      bar.setAttribute('aria-valuetext','题目 '+q+'%，战斗 '+(100-q)+'%')
      bar.dataset.label=q+'% · '+(100-q)+'%'
    }
    const resize=()=>{
      const gap=bar.offsetWidth
      if(!gap){width=0;return}
      const w=grid.clientWidth-gap
      if(width===w||w<1)return
      width=w
      min=Math.max(396,width*.22);max=Math.min(width-348,width*.80)
      bar.setAttribute('aria-valuemin',String(percent(min)))
      bar.setAttribute('aria-valuemax',String(percent(max)))
      draw(share===null?Math.min(788,Math.max(526,grid.clientWidth*.47)):share*width)
    }
    const save=(n:number|null)=>{
      share=n
      try{
        if(n===null)localStorage.removeItem(splitKey)
        else localStorage.setItem(splitKey,String(n))
      }catch{ /* the current session still works */ }
    }
    const reset=()=>{save(null);width=0;resize()}
    const down=(e:PointerEvent)=>{
      if(drag||!e.isPrimary||e.button!==0||!width)return
      bar.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,initial:left}
      bar.dataset.dragging='true'
    }
    const move=(e:PointerEvent)=>{
      if(drag?.id!==e.pointerId)return
      const x=drag.initial+e.clientX-drag.x
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>draw(x))
    }
    const end=(e:PointerEvent)=>{
      if(drag?.id!==e.pointerId)return
      cancelAnimationFrame(frame)
      const delta=e.clientX-drag.x
      if(e.type==='pointerup'&&Math.abs(delta)>1&&width){
        draw(drag.initial+delta)
        save(left/width)
      }else draw(drag.initial)
      drag=null
      delete bar.dataset.dragging
    }
    const key=(e:KeyboardEvent)=>{
      if(!width||drag)return
      const step=width*(e.shiftKey?.05:.02)
      const next:Record<string,number>={ArrowLeft:left-step,ArrowRight:left+step,Home:min,End:max}
      if(e.key==='Enter'||e.key==='0')reset()
      else if(Object.hasOwn(next,e.key)){draw(next[e.key]);save(left/width)}
      else return
      e.preventDefault();e.stopPropagation()
    }
    const observer=new ResizeObserver(resize)
    observer.observe(grid);observer.observe(bar);resize()
    bar.addEventListener('pointerdown',down)
    bar.addEventListener('pointermove',move)
    for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const)bar.addEventListener(ev,end)
    bar.addEventListener('dblclick',reset)
    bar.addEventListener('keydown',key)
    return ()=>{
      cancelAnimationFrame(frame)
      observer.disconnect()
      grid.style.removeProperty('--question-size')
      bar.removeEventListener('pointerdown',down)
      bar.removeEventListener('pointermove',move)
      for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const)bar.removeEventListener(ev,end)
      bar.removeEventListener('dblclick',reset)
      bar.removeEventListener('keydown',key)
    }
  },[])
  return <div ref={grip} className="splitHandle" role="separator" aria-orientation="vertical"
    aria-label="调整题目和战斗画面宽度" tabIndex={0}
    title="左右拖动调整比例 · 双击恢复默认 · 也可用左右方向键调节"><i aria-hidden="true"/></div>
}

/** One persistent arena. Narrow screens pin it above the questions. */
export function FightLayout({ children, arena, questionId }: { children: ReactNode; arena: ReactNode; questionId?: string }) {
  const { save } = useStore()
  const wrap=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    // Leave the scroll position alone on selection, submission and review.
    if(!wrap.current || !matchMedia('(width < 64rem)').matches) return
    const top=wrap.current.getBoundingClientRect().top
    if(top<0) window.scrollBy(0,top)
  },[questionId])
  return (
    <div ref={wrap} className={save.fx==='off'?'studyOnly':'fight grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] items-start'}>
      <div className="questionPane min-w-0">{children}</div>
      {save.fx!=='off'&&<aside className="battlePane lg:sticky lg:top-24"><Divider/>{arena}</aside>}
    </div>
  )
}
