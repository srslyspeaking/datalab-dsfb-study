import { ERROR_TAGS } from '../lib/config'
import type { ErrorTag } from '../lib/types'

export function TagMenu({ value, onPick, compact }: { value?: ErrorTag; onPick: (t: ErrorTag) => void; compact?: boolean }) {
  return (
    <div className={compact ? '' : 'frame red p-3'}>
      {!compact && <div className="px text-[13px] text-[var(--red)] mb-2">▼ 先标一个错因，才能继续（进入复活队列）</div>}
      <div className="flex flex-wrap gap-2">
        {ERROR_TAGS.map((t, i) => (
          <button key={t.id} className={`btn sm ${value === t.id ? 'red' : ''}`} onClick={() => onPick(t.id)}>{compact ? '' : `${i + 5} `}{t.label}</button>
        ))}
      </div>
    </div>
  )
}
