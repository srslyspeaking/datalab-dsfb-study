import { MathText } from './MathText'
import type { Question } from '../lib/types'
import { CHAPTER_LABEL, STUDY_SITE } from '../lib/config'
import { FIGURES } from '../lib/figures'
import { Figure } from './Figure'

const L = 'ABCD'
const rich = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => p.startsWith('**') ? <b key={i} className="text-[var(--amber)]"><MathText text={p.slice(2,-2)}/></b> : <MathText key={i} text={p}/>)

export function Review({ q, choice }: { q: Question; choice: number | null }) {
  const ok = choice === q.answer
  const fig = FIGURES[q.id]
  return (
    <div className="mt-5 grid gap-4">
      <section className={`frame ${ok ? 'green' : 'red'} p-4`}>
        <h3 className="px text-[14px] mb-2" style={{ color: ok ? 'var(--green)' : 'var(--red)' }}>① 判定结果 · {ok ? 'CLEAR!' : choice === null ? 'TIME UP' : 'MISS'}</h3>
        <p>你的答案：<b>{choice === null ? '未作答' : L[choice]}</b>　正确答案：<b className="text-[var(--green)]">{L[q.answer]}</b></p>
        <p className="text-[var(--muted)]"><MathText text={q.oneLine}/></p>
      </section>
      <section className="frame cyan p-4">
        <h3 className="px text-[14px] mb-2 text-[var(--cyan)]">② 分步推导</h3>
        <ol className="grid gap-2 list-none p-0 m-0">
          {q.steps.map((s, i) => <li key={i} className="flex gap-3 min-w-0"><span className="px text-[13px] text-[var(--cyan)] mt-1" style={{whiteSpace:'nowrap',flexShrink:0}}>{String(i + 1).padStart(2, '0')}</span><span>{s.label && <b className="text-[var(--amber)]">{s.label}：</b>}{rich(s.text)}</span></li>)}
        </ol>
        {fig && <Figure fig={fig} />}
        <div className="mt-3 grid gap-1">
          {q.options.map((o, i) => o.note && <div key={i} className="text-[14px]"><span className={`px text-[13px] mr-2 ${i === q.answer ? 'text-[var(--green)]' : 'text-[var(--muted)]'}`}>{L[i]}</span><MathText text={o.note}/></div>)}
        </div>
      </section>
      <section className="frame amber p-4">
        <h3 className="px text-[14px] mb-2 text-[var(--amber)]">③ 考场陷阱预警</h3>
        <ul className="m-0 pl-5 grid gap-1">
          {choice !== null && !ok && q.options[choice].note && <li>你选的 {L[choice]}：<MathText text={q.options[choice].note.replace(/^✗\s*/, '')}/></li>}
          {q.traps.map((t, i) => <li key={i}>{rich(t)}</li>)}
          {!q.traps.length && (ok || choice === null) && <li className="text-[var(--muted)]">这一题课件里没有标出专门的陷阱，注意上面每个错误选项错在哪。</li>}
        </ul>
      </section>
      <section className="frame p-4">
        <h3 className="px text-[14px] mb-2 text-[var(--muted)]">④ 出处</h3>
        <ul className="m-0 pl-5 grid gap-1 text-[14px]">
          {!q.refs.length&&<li>补充练习，暂无可核实的课件页码。</li>}
          {q.refs.map((r, i) => <li key={i}>{CHAPTER_LABEL[r.lesson] || r.lesson} · <span className="text-[var(--muted)]">{r.file}</span> · p.{r.page}{r.title ? ` 「${r.title}」` : ''} · <a href={STUDY_SITE+'slides.html?lesson='+encodeURIComponent(r.lesson)+'&page='+r.page} target="dsfb-course-review" referrerPolicy="no-referrer">打开课件第 {r.page} 页 ↗</a></li>)}
        </ul>
      </section>
    </div>
  )
}
