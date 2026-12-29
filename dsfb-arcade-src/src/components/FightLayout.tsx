import type { ReactNode } from 'react'
import { useStore } from '../lib/store'

/** Question on the left, battle arena on the right (wide screens); arena under the question on narrow screens. */
export function FightLayout({ children, arena }: { children: ReactNode; arena: ReactNode }) {
  const { save } = useStore()
  if (save.fx === 'off') return <>{children}</>
  return (
    <div className="fight grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
      <div className="min-w-0">{children}</div>
      <aside className="lg:sticky lg:top-24">{arena}</aside>
    </div>
  )
}
