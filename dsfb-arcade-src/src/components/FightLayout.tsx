import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useStore } from '../lib/store'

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
      {save.fx!=='off'&&<aside className="battlePane lg:sticky lg:top-24">{arena}</aside>}
    </div>
  )
}
