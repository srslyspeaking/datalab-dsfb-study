import { useEffect, useRef, useState } from 'react'
import { pickFoe, type Tier } from '../lib/foes3d'
import type { Stage3D } from '../lib/stage3d'
import type { BattleState } from '../lib/battle'
import { useStore } from '../lib/store'
import { hitSfx } from '../lib/sound'

const HERO_NAME = 'CURSOR KNIGHT', HERO_TITLE = '光标骑士 · 地牢探索者'

/** Health bar with a "ghost" segment that stays for a moment and then drains, as in fighting games. */
function Bar({ label, v, max, color, right }: { label: string; v: number; max: number; color: string; right?: boolean }) {
  const [ghost, setGhost] = useState(v)
  useEffect(() => {
    if (v >= ghost) { setGhost(v); return }
    const t = setTimeout(() => setGhost(v), 450)
    return () => clearTimeout(t)
  }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  const pct = (x: number) => `${max ? Math.max(0, x / max) * 100 : 0}%`
  const side = right ? { right: 0, left: 'auto' } : { left: 0 }
  return (
    <div className={`flex-1 grid gap-1 ${right ? 'justify-items-end' : ''}`}>
      <span className="px text-[8px]" style={{ color }}>{label}</span>
      <div className="bar w-full" style={{ height: 12 }}>
        <i style={{ ...side, width: pct(ghost), background: '#FFF4D6', transition: 'width .5s ease-in' }} />
        <i style={{ ...side, width: pct(v), background: `repeating-linear-gradient(90deg, ${color} 0 8px, color-mix(in srgb, ${color} 65%, #000) 8px 10px)` }} />
      </div>
    </div>
  )
}

type Pop = { id: number; text: string; cls: string; side: 'hero' | 'foe' }
const SEED = Math.floor(Math.random() * 1000)

/** Turn-based fight shown beside the question, as a small 3D dungeon diorama (Kenney Mini Dungeon + Cube Pets, CC0).
 *  Each hit follows the usual "game feel" recipe: wind-up → dash → hit-stop on contact → hit-flash → debris → knockback → decaying camera shake → recovery. */
export function Arena({ s, warn, note }: { s: BattleState; warn?: boolean; note?: string }) {
  const { save } = useStore()
  const fx = save.fx
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), stage = useRef<Stage3D | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [bubble, setBubble] = useState<{ id: number; text: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const foeInfo = pickFoe(s.tier as Tier, s.kos * 7 + s.tier + SEED)
  const evRef = useRef(s.event); evRef.current = s.event
  const foeRef = useRef({ foeInfo, tier: s.tier as Tier }); foeRef.current = { foeInfo, tier: s.tier as Tier }

  useEffect(() => {
    if (fx === 'off' || !canvas.current || !box.current) return
    let st: Stage3D | null = null, gone = false
    const ro = new ResizeObserver(([e]) => st?.resize(Math.max(1, e.contentRect.width), Math.max(1, e.contentRect.height)))
    const io = new IntersectionObserver(([e]) => st?.setVisible(e.isIntersecting && !document.hidden))
    const vis = () => st?.setVisible(!document.hidden)
    const el = canvas.current, holder = box.current
    import('../lib/stage3d').then(({ Stage3D }) => {
      if (gone) return
      try { st = new Stage3D(el) } catch { setFailed(true); return }
      stage.current = st
      setup(st)
      ro.observe(holder); io.observe(holder); document.addEventListener('visibilitychange', vis)
    }, () => setFailed(true))
    return () => { gone = true; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); st?.dispose(); stage.current = null }
  }, [fx]) // eslint-disable-line react-hooks/exhaustive-deps

  function setup(st: Stage3D) {
    st.lite = fx === 'lite' || matchMedia('(prefers-reduced-motion: reduce)').matches
    st.spawn(foeRef.current.foeInfo, foeRef.current.tier)
    st.ready.catch(() => setFailed(true))
    const pop = (text: string, side: 'hero' | 'foe', cls: string) => setPops(p => [...p.slice(-3), { id: Date.now() + Math.random(), text, cls, side }])
    st.cue = k => {
      const ev = evRef.current
      if (k === 'whoosh' || k === 'impact' || k === 'crit' || k === 'heavy' || k === 'boom') hitSfx(k)
      else if (k === 'hit' && ev.text && ev.text !== 'K.O.') pop(ev.text, 'foe', ev.kind === 'crit' ? 'crit' : 'hit')
      else if (k === 'ko') pop('K.O.', 'foe', 'ko')
      else if (k === 'hurt') { pop('-HP', 'hero', 'hurt'); if (ev.text) setBubble({ id: Date.now(), text: ev.text }) }
    }
  }

  useEffect(() => { const st = stage.current; if (st) st.lite = fx === 'lite' || matchMedia('(prefers-reduced-motion: reduce)').matches }, [fx])
  useEffect(() => { stage.current?.spawn(foeInfo, s.tier as Tier) }, [foeInfo.id, s.tier, s.kos, fx]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.setWarn(!!warn && s.foeHp > 0) }, [warn, s.foeHp])

  useEffect(() => {
    const ev = s.event, st = stage.current
    if (ev.id === 0 || fx === 'off' || !st) return
    if (ev.kind === 'attack') st.strike(false, false)
    else if (ev.kind === 'crit') st.strike(true, false)
    else if (ev.kind === 'ko') st.strike(true, true)
    else if (ev.kind === 'counter') st.counter()
    else if (ev.kind === 'taunt' && ev.text) setBubble({ id: Date.now(), text: ev.text })
  }, [s.event, fx])

  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 1500); return () => clearTimeout(t) }, [bubble])
  useEffect(() => { if (!pops.length) return; const t = setTimeout(() => setPops(p => p.slice(1)), 1000); return () => clearTimeout(t) }, [pops])

  if (fx === 'off') return null
  const down = s.foeHp <= 0, boss = s.tier === 3
  const foeName = `${foeInfo.name} ${foeInfo.zh}`
  return (
    <section aria-label="battle" className={`arena frame ${boss ? 'violet' : ''} ${fx === 'lite' ? 'lite' : ''}`} style={{ height: 'clamp(220px, 30vh, 290px)' }}>
      <div className="flex items-end gap-3 px-3 pt-2">
        <Bar label={HERO_NAME} v={s.heroHp} max={s.heroMax} color="var(--green)" />
        <span className={`px text-[11px] ${down ? 'text-[var(--red)] blink' : 'text-[var(--amber)]'}`}>{down ? 'K.O.' : 'VS'}</span>
        <Bar label={`${foeInfo.name}${boss ? ' · BOSS' : ''}`} v={s.foeHp} max={s.foeMax} color={boss ? 'var(--red)' : 'var(--amber)'} right />
      </div>
      <div className="flex justify-between px-3 mt-1 vt text-[16px] text-[var(--muted)]">
        <span>{HERO_TITLE}{s.combo > 1 ? <b className="text-[var(--green)]"> COMBO x{s.combo}</b> : ''}</span>
        <span>{note ?? foeName}{s.kos ? ` · KO ×${s.kos}` : ''}</span>
      </div>
      <div className="stage stage3d" ref={box}>
        {failed ? <div className="vt text-[18px] text-[var(--muted)] m-auto">3D 场景加载失败 · 题目不受影响</div> : <canvas ref={canvas} aria-hidden="true" />}
        {bubble && <div className="bubble" key={bubble.id}>{bubble.text}</div>}
        <div className="fxlayer">
          {pops.map(p => <div key={p.id} className={`dmgpop ${p.cls} ${p.side}`}>{p.text}</div>)}
        </div>
      </div>
    </section>
  )
}
