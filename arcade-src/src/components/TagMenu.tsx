import { ERROR_GROUPS, ERROR_TAGS } from '../lib/config'
import type { ErrorTag } from '../lib/types'

export function TagMenu({ value, onPick, compact }: { value?: ErrorTag; onPick: (t: ErrorTag) => void; compact?: boolean }) {
  return (
    <div className={compact ? '' : 'frame red p-3'}>
      {!compact && <div className="px text-[13px] text-[var(--red)] mb-2">选择错因 <span className="keyboard">· 前四项可用 5–8 选择</span></div>}
      <div className="grid gap-1.5">
        {ERROR_GROUPS.map(g => (
          <div key={g.id} className="flex flex-wrap items-center gap-2">
            <span className="vt text-[13px] text-[var(--muted)] w-[34px] shrink-0">{g.label}</span>
            {ERROR_TAGS.filter(t => t.group === g.id).map(t => {
              const i = ERROR_TAGS.findIndex(x => x.id === t.id)
              return <button key={t.id} className={`btn sm ${value === t.id ? 'red' : ''}`} onClick={() => onPick(t.id)}>{!compact && i < 4 ? <span className="keyboard">{i+5} </span> : null}{t.label}</button>
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
