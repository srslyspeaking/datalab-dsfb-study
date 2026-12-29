import { NoteBox } from '../components/NoteBox'
import { Arena } from '../components/Arena'
import { FightLayout } from '../components/FightLayout'
import { useBattle } from '../lib/battle'
import { useEffect, useState } from 'react'
import { SQL } from '../lib/data'
import { useStore } from '../lib/store'
import { compare, getDb, run, type Result } from '../lib/sqlRunner'
import { sfx } from '../lib/sound'
import { CHAPTER_LABEL, STUDY_SITE } from '../lib/config'

const activeKey='pdbm-sql-active'
const draftKey=(id:string)=>'pdbm-sync-local-sql-code-'+id
function recall(key:string){
  try { return localStorage.getItem(key)||'' } catch { return '' }
}
function remember(key:string,value:string){
  try { localStorage.setItem(key,value) } catch { /* private mode */ }
}
const KEY = (r: unknown[]) => r.map(v => v === null ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v)).join('\u241F')
function Table({ r, mark, cls }: { r: Result; mark?: string[]; cls?: string }) {
  const left = new Map<string, number>(); (mark || []).forEach(k => left.set(k, (left.get(k) || 0) + 1))
  return <div className="overflow-auto max-h-72"><table className="rs"><thead><tr>{r.columns.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
    <tbody>{r.rows.map((row, i) => { const k = KEY(row), n = left.get(k) || 0; if (n) left.set(k, n - 1)
      return <tr key={i} className={n ? cls : ''}>{row.map((v, j) => <td key={j}>{v === null ? <i className="text-[var(--muted)]">NULL</i> : String(v)}</td>)}</tr> })}
      {!r.rows.length && <tr><td className="text-[var(--muted)]">（0 行）</td></tr>}</tbody></table></div>
}
const Term = ({ title, color, children }: { title: string; color?: string; children: React.ReactNode }) =>
  <div className="term"><div className="bar-t"><b style={{ background: 'var(--red)' }} /><b style={{ background: 'var(--amber)' }} /><b style={{ background: 'var(--green)' }} /><span style={{ color }}>{title}</span></div>{children}</div>

export default function SqlLab() {
  const { save, solveSql } = useStore()
  const [idx, setIdx] = useState(()=>Math.max(0,SQL.challenges.findIndex(c=>c.id===recall(activeKey))))
  const ch = SQL.challenges[idx]
  const [code, setCode] = useState(()=>recall(draftKey(ch.id)))
  const battle=useBattle({tier:ch.difficulty})
  function go(i:number){
    if(i===idx)return
    const c=SQL.challenges[i]
    remember(activeKey,c.id)
    if(battle.s.foeHp<=0)battle.respawn(800,c.difficulty)
    else battle.setTier(c.difficulty)
    setCode(recall(draftKey(c.id)))
    setIdx(i)
  }
  const [ready, setReady] = useState(false)
  const [err, setErr] = useState('')
  const [act, setAct] = useState<Result | null>(null)
  const [exp, setExp] = useState<Result | null>(null)
  const [verdict, setVerdict] = useState<null | ReturnType<typeof compare>>(null)
  const [hint, setHint] = useState(false)
  useEffect(() => { getDb().then(() => setReady(true)).catch(e => setErr('SQLite 加载失败：' + e.message)) }, [])
  useEffect(() => { setAct(null); setExp(null); setVerdict(null); setErr(''); setHint(false) }, [idx])

  const exec = async (check: boolean) => {
    setErr(''); setVerdict(null)
    try {
      const a = await run(code); setAct(a)
      if (check) {
        const e = await run(ch.solution); setExp(e)
        const v = compare(e, a, ch.ordered); setVerdict(v)
        if (v.ok) {
          sfx('coin')
          if (!save.sqlSolved[ch.id]) {
            solveSql(ch.id)
            battle.hit(100,battle.s.combo+1)
          } else battle.set({event:{id:battle.s.event.id+1,kind:'attack'}})
        } else {sfx('wrong'); battle.counter(battle.s.heroHp)}
      }
    } catch (e) { setErr(String((e as Error).message || e)); setAct(null); sfx('wrong'); if(check)battle.counter(battle.s.heroHp) }
  }
  return (
    <FightLayout questionId={ch.id} arena={<Arena s={battle.s} chapter={ch.chapter} visualOnly note="SQL 实战"/>}>
      <section className="sqlLab grid gap-4 content-start">
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn sm" disabled={idx===0} onClick={()=>go(idx-1)}>← 上一题</button>
          <span className="vt text-[19px]">{idx+1} / {SQL.challenges.length}</span>
          <button className="btn sm" disabled={idx===SQL.challenges.length-1} onClick={()=>go(idx+1)}>下一题 →</button>
        </div>
        <details className="frame p-3" key={'list-'+ch.id}>
          <summary className="px text-[10px] text-[var(--amber)] cursor-pointer">SQL TERMINAL · 已通过 {Object.keys(save.sqlSolved).length}/{SQL.challenges.length} · 选题</summary>
          <div className="grid gap-2 mt-3">
        {SQL.challenges.map((c, i) => <button key={c.id} onClick={() => go(i)} className={`opt text-[13px] ${i === idx ? 'sel' : ''}`}>
          <span className="key" style={{ color: save.sqlSolved[c.id] ? 'var(--green)' : undefined }}>{save.sqlSolved[c.id] ? '✓' : i + 1}</span><span>{c.title}<br /><span className="text-[var(--muted)] text-[12px]">{CHAPTER_LABEL[c.chapter]} p.{c.page}</span></span></button>)}
          </div>
        </details>
        <div className="frame amber p-4">
          <div className="flex gap-2 flex-wrap mb-2"><span className="badge text-[var(--amber)]">{ch.id}</span><span className="badge text-[var(--muted)]">{'★'.repeat(ch.difficulty)}</span><span className="badge text-[var(--muted)]">{ch.ordered ? '检查顺序' : '不检查顺序'}</span>
            <a className="vt text-[17px] ml-auto" href={`${STUDY_SITE}#learn-${ch.chapter}-${ch.page}`} target="pdbm-course-review" referrerPolicy="no-referrer">课件 {CHAPTER_LABEL[ch.chapter]} p.{ch.page} ↗</a></div>
          <p className="text-[16px] font-bold m-0">{ch.prompt}</p>
          <div className="flex gap-3 mt-3 flex-wrap"><button className="btn sm amber" onClick={() => setHint(true)}>HINT</button></div>
          {hint && <p className="m-0 mt-3 text-[14px]">💡 {ch.hint}<br />⚠️ {ch.trap}</p>}
        </div>
        <Term title="query.sql — SQLite in your browser"><textarea value={code} onChange={e => {setCode(e.target.value); remember(draftKey(ch.id),e.target.value)}} spellCheck={false} placeholder="SELECT …" onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); exec(true) } }} /></Term>
        <div className="flex gap-3 flex-wrap items-center">
          <button className="btn" disabled={!ready || !code.trim()} onClick={() => exec(false)}>▷ RUN</button>
          <button className="btn cyan" disabled={!ready || !code.trim()} onClick={() => exec(true)}>✓ SUBMIT（Ctrl/⌘ + Enter）</button>
          {!ready && !err && <span className="vt text-[18px] text-[var(--muted)] blink">LOADING SQLITE…</span>}
        </div>
        {err && <Term title="ERROR" color="var(--red)"><pre style={{ color: 'var(--red)' }}>{err}</pre></Term>}
        {verdict && <div className={`frame ${verdict.ok ? 'green' : 'red'} p-3 px text-[10px]`} style={{ color: verdict.ok ? 'var(--green)' : 'var(--red)' }}>
          {verdict.ok ? `CLEAR! 结果集完全一致${save.sqlSolved[ch.id] ? '' : ' · +150'}` : `MISMATCH · ${verdict.reason || `少了 ${verdict.missing.length} 行（红），多了 ${verdict.extra.length} 行（黄）`}`}</div>}
        <div className="grid gap-4 md:grid-cols-2">
          {exp && <Term title="EXPECTED" color="var(--green)"><Table r={exp} mark={verdict?.missing} cls="miss" /></Term>}
          {act && <Term title="ACTUAL" color="var(--cyan)"><Table r={act} mark={verdict?.extra} cls="extra" /></Term>}
        </div>
        <NoteBox key={ch.id} compact q={{id:ch.id,refs:[{lesson:ch.chapter,page:ch.page,title:ch.title,file:''}]}}/>
        {verdict?.ok && <details className="frame p-3"><summary className="px text-[9px] cursor-pointer">参考答案</summary><pre className="mono text-[13px] whitespace-pre-wrap m-0 mt-2">{ch.solution}</pre></details>}
        <details className="frame p-3"><summary className="px text-[9px] cursor-pointer text-[var(--muted)]">数据库结构（第 7 章 p.18–23 的酒类供应商例子；数据是示例数据）</summary>
          <pre className="mono text-[12px] whitespace-pre-wrap m-0 mt-2 text-[var(--muted)]">{SQL.schema.replace(/;\s*/g, ';\n\n')}</pre></details>
      </section>
    </FightLayout>
  )
}
