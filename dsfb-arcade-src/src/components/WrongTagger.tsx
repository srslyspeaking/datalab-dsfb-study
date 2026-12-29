import { MathText } from './MathText'
import { useState } from 'react'
import { QMAP } from '../lib/data'
import { useStore } from '../lib/store'
import type { ErrorTag } from '../lib/types'
import { TagMenu } from './TagMenu'
import { NoteBox } from './NoteBox'

// Shown at the end of a timed round: every missed question must get an error tag before leaving.
export function WrongTagger({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { bury } = useStore()
  const [tags, setTags] = useState<Record<string, ErrorTag>>({})
  const all = ids.every(id => tags[id])
  if (!ids.length) return <button className="btn cyan" onClick={onDone}>继续 ▶</button>
  return (
    <div className="frame red p-4 text-left grid gap-3">
      <div className="px text-[13px] text-[var(--red)]">▼ 给每道错题 / 超时题标一个错因，它们会进入复活队列；想记的话顺手写一句笔记</div>
      {ids.map(id => <div key={id} className="grid gap-2 pb-3" style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="text-[14px]"><MathText text={QMAP[id].q}/></div>
        <div className="text-[13px] text-[var(--green)]">正确答案：{'ABCD'[QMAP[id].answer]}. <MathText text={QMAP[id].options[QMAP[id].answer].text}/></div>
        <TagMenu compact value={tags[id]} onPick={t => { setTags(s => ({ ...s, [id]: t })); bury(id, t) }} />
        <NoteBox compact q={QMAP[id]} />
      </div>)}
      <button className="btn cyan justify-self-start" disabled={!all} onClick={onDone}>{all ? '继续 ▶' : `还差 ${ids.filter(id => !tags[id]).length} 题没标`}</button>
    </div>
  )
}
