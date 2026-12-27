import { useEffect, useRef, useState } from 'react'
import { FOES, HERO, type SpriteDef } from '../lib/sprites'
import { SPRITE_FILES } from '../lib/config'
import type { BattleState } from '../lib/battle'
import { useStore } from '../lib/store'
import { hitSfx } from '../lib/sound'

function Sprite({ def, px, flip, file }: { def: SpriteDef; px: number; flip?: boolean; file?: string }) {
  const w = Math.max(...def.grid.map(r => r.length)), h = def.grid.length
  if (file) return <img src={`${import.meta.env.BASE_URL}${file}`} alt={def.title} style={{ height: h * px, imageRendering: 'pixelated', transform: flip ? 'scaleX(-1)' : undefined }} />
  return (
    <svg width={w * px} height={h * px} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" role="img" aria-label={def.title} style={{ transform: flip ? 'scaleX(-1)' : undefined, display: 'block' }}>
      {def.grid.flatMap((row, y) => [...row].map((c, x) => def.pal[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={def.pal[c]} /> : null))}
    </svg>
  )
}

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
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Turn-based pixel fight shown beside the question: every answer becomes an attack or a counter-attack.
 *  Each hit follows the usual "game feel" recipe: wind-up → dash → hit-stop on contact (both fighters frozen)
 *  → white hit-flash → particles at the contact point → knockback with flicker → screen shake that decays → recovery. */
export function Arena({ s, warn, note }: { s: BattleState; warn?: boolean; note?: string }) {
  const { save } = useStore()
  const fx = save.fx
  const stage = useRef<HTMLDivElement>(null), hero = useRef<HTMLDivElement>(null), foe = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null)
  const run = useRef(0)
  const [pops, setPops] = useState<Pop[]>([])
  const [bubble, setBubble] = useState<{ id: number; text: string } | null>(null)

  useEffect(() => {
    const ev = s.event
    if (ev.id === 0 || fx === 'off') return
    const id = ++run.current, lite = fx === 'lite'
    const H = hero.current, F = foe.current, S = stage.current, Lr = layer.current
    if (!H || !F || !S || !Lr) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { if (ev.text) pop(ev.text, ev.kind === 'counter' ? 'hero' : 'foe', 'plain'); return }
    for (const el of [H, F, S]) el.getAnimations().forEach(a => a.cancel())
    const alive = () => run.current === id
    const gap = Math.max(20, F.getBoundingClientRect().left - H.getBoundingClientRect().right)

    function pop(text: string, side: 'hero' | 'foe', cls: string) { setPops(p => [...p.slice(-3), { id: Date.now() + Math.random(), text, cls, side }]) }
    function shake(px: number, ms: number, dir = 1) {
      if (lite) return
      const n = 8, k: Keyframe[] = []
      for (let i = 0; i <= n; i++) { const d = (1 - i / n) ** 2; k.push({ transform: `translate(${(i % 2 ? -1 : 1) * dir * px * d}px, ${(i % 3 - 1) * px * 0.4 * d}px) rotate(${(i % 2 ? -1 : 1) * (px > 4 ? 1 : 0) * d}deg)` }) }
      S!.animate(k, { duration: ms, easing: 'linear' })
    }
    function flash(el: HTMLElement, color: 'white' | 'red', ms: number) {
      const f = color === 'white' ? 'brightness(0) invert(1)' : 'brightness(.7) sepia(1) saturate(9) hue-rotate(-35deg)'
      el.animate([{ filter: f }, { filter: f, offset: 0.99 }, { filter: 'none' }], { duration: ms })
    }
    function flicker(el: HTMLElement, times: number) {
      if (lite) return
      const k: Keyframe[] = []; for (let i = 0; i < times * 2; i++) k.push({ opacity: i % 2 ? 1 : 0.25 })
      k.push({ opacity: 1 }); el.animate(k, { duration: times * 90, easing: 'steps(1)' } as KeyframeAnimationOptions)
    }
    function burst(x: number, y: number, n: number, colors: string[], dir: number, spread = 90, speed = 60, life = 320) {
      if (lite) n = Math.ceil(n / 3)
      for (let i = 0; i < n; i++) {
        const p = document.createElement('i'), size = 3 + Math.floor(Math.random() * 4)
        p.className = 'pxl'; Object.assign(p.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, background: colors[i % colors.length] })
        Lr!.appendChild(p)
        const a = ((dir > 0 ? 0 : 180) + (Math.random() - 0.5) * spread) * Math.PI / 180, v = speed * (0.5 + Math.random())
        p.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v - 10}px) scale(0)` }],
          { duration: life * (0.7 + Math.random() * 0.6), easing: 'cubic-bezier(.1,.8,.3,1)' }).finished.then(() => p.remove(), () => p.remove())
      }
    }
    function ring(x: number, y: number, color: string) {
      if (lite) return
      const r = document.createElement('i'); r.className = 'pxring'; Object.assign(r.style, { left: `${x}px`, top: `${y}px`, borderColor: color }); Lr!.appendChild(r)
      r.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished.then(() => r.remove(), () => r.remove())
    }
    function ghosts(dx: number) {
      if (lite) return
      for (const [k, o] of [[0.35, 0.45], [0.65, 0.25]] as const) {
        const g = H!.cloneNode(true) as HTMLElement; g.classList.add('ghost-img'); g.style.transform = `translateX(${dx * k}px)`; g.style.opacity = String(o)
        H!.parentElement!.appendChild(g)
        g.animate([{ opacity: o }, { opacity: 0 }], { duration: 170 }).finished.then(() => g.remove(), () => g.remove())
      }
    }
    const rel = (el: HTMLElement, fx_: number, fy: number) => { const r = el.getBoundingClientRect(), b = Lr!.getBoundingClientRect(); return [r.left - b.left + r.width * fx_, r.top - b.top + r.height * fy] as const }

    const strike = async (crit: boolean, ko: boolean) => {
      const heavy = crit || ko, dash = gap * 0.9
      // 1. anticipation (wind-up)
      H.animate([{ transform: 'none' }, { transform: 'translateX(-10px) scale(1.08,.92)' }], { duration: lite ? 60 : heavy ? 170 : 120, easing: 'ease-out', fill: 'forwards' })
      await sleep(lite ? 60 : heavy ? 170 : 120); if (!alive()) return
      hitSfx('whoosh')
      // 2. dash with after-images
      H.animate([{ transform: 'translateX(-10px) scale(1.08,.92)' }, { transform: `translateX(${dash}px) scale(1.12,.94)` }], { duration: 80, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' })
      await sleep(80); if (!alive()) return
      ghosts(dash)
      // 3. contact: hit-stop (both frozen), white flash, particles, number
      hitSfx(crit ? 'crit' : ko ? 'heavy' : 'impact')
      flash(F, 'white', heavy ? 66 : 34)
      if (heavy) F.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 110 })
      const [cx, cy] = rel(F, 0.25, 0.45)
      burst(cx, cy, heavy ? 16 : 10, crit ? ['#FFD60A', '#FFFFFF', '#FF8A00'] : ['#FFFFFF', '#00F0FF', '#B8FBFF'], 1, 90, heavy ? 90 : 60)
      ring(cx, cy, crit ? '#FFD60A' : '#FFFFFF')
      if (ev.text && ev.text !== 'K.O.') pop(ev.text, 'foe', crit ? 'crit' : 'hit')
      await sleep(lite ? 30 : heavy ? 110 : 75); if (!alive()) return
      // 4. knockback + flicker + shake
      F.animate([{ transform: 'none' }, { transform: `translateX(${heavy ? 34 : 18}px) rotate(${heavy ? 6 : 3}deg)`, offset: 0.25 }, { transform: 'none' }], { duration: heavy ? 420 : 320, easing: 'cubic-bezier(.2,.8,.3,1)' })
      flicker(F, heavy ? 4 : 2)
      shake(ko ? 8 : crit ? 5 : 2, ko ? 320 : crit ? 230 : 110, 1)
      // 5. recovery with a little follow-through
      H.animate([{ transform: `translateX(${dash}px) scale(1.12,.94)` }, { transform: `translateX(${dash + 6}px)`, offset: 0.2 }, { transform: 'translateX(-4px)', offset: 0.8 }, { transform: 'none' }], { duration: 300, easing: 'ease-out', fill: 'forwards' })
      if (ko) {
        await sleep(260); if (!alive()) return
        const [kx, ky] = rel(F, 0.5, 0.5)
        hitSfx('boom'); burst(kx, ky, 22, ['#FF3B6B', '#FFD60A', '#FFFFFF', '#FF8A00'], 1, 360, 110, 520)
        burst(kx, ky + 10, 8, ['#6B7280', '#9CA3AF'], -1, 160, 40, 700)
        shake(6, 300, -1); pop('K.O.', 'foe', 'ko')
      }
    }

    const counter = async (text?: string) => {
      const dash = -gap * 0.9
      // 1. long, readable boss wind-up with a red glow
      F.animate([{ transform: 'none', filter: 'none' }, { transform: 'translate(10px,-8px) scale(1.06,.94)', filter: 'drop-shadow(0 0 8px #FF3B6B) brightness(1.3)', offset: 0.7 },
        { transform: 'translate(12px,-6px) scale(1.08,.92)', filter: 'drop-shadow(0 0 10px #FF3B6B) brightness(1.4)' }], { duration: lite ? 120 : 280, easing: 'ease-in', fill: 'forwards' })
      await sleep(lite ? 120 : 280); if (!alive()) return
      hitSfx('whoosh')
      F.animate([{ transform: 'translate(12px,-6px) scale(1.08,.92)' }, { transform: `translateX(${dash}px) scale(1.1,.95)` }], { duration: 100, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'forwards' })
      await sleep(100); if (!alive()) return
      // 2. contact: hit-stop, hero flashes red, shockwave + dust
      hitSfx('heavy'); flash(H, 'red', 90)
      const [cx, cy] = rel(H, 0.8, 0.45), [gx, gy] = rel(H, 0.5, 0.98)
      ring(cx, cy, '#FF3B6B'); burst(cx, cy, 10, ['#FF3B6B', '#FFFFFF'], -1, 100, 70)
      burst(gx, gy, 8, ['#94A3B8', '#64748B'], -1, 60, 45, 500)
      pop('-HP', 'hero', 'hurt')
      if (text) setBubble({ id: Date.now(), text })
      await sleep(lite ? 40 : 95); if (!alive()) return
      // 3. hero knocked back with flicker; heavy shake pushed to the left
      H.animate([{ transform: 'none' }, { transform: 'translateX(-24px) rotate(-5deg)', offset: 0.25 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' })
      flicker(H, 3); shake(6, 260, -1)
      F.animate([{ transform: `translateX(${dash}px)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out', fill: 'forwards' })
    }

    if (ev.kind === 'attack') strike(false, false)
    else if (ev.kind === 'crit') strike(true, false)
    else if (ev.kind === 'ko') strike(true, true)
    else if (ev.kind === 'counter') counter(ev.text)
    else if (ev.kind === 'taunt' && ev.text) setBubble({ id: Date.now(), text: ev.text })
    else if (ev.kind === 'spawn') F.animate([{ transform: 'scale(1.25,.5)', opacity: 0 }, { transform: 'scale(.9,1.12)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 360, easing: 'ease-out' })
  }, [s.event, fx])

  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 1500); return () => clearTimeout(t) }, [bubble])
  useEffect(() => { if (!pops.length) return; const t = setTimeout(() => setPops(p => p.slice(1)), 1000); return () => clearTimeout(t) }, [pops])

  if (fx === 'off') return null
  const foeDef = FOES[s.tier], file = (SPRITE_FILES as Record<string, string>)[`foe${s.tier}`]
  const px = s.tier === 1 ? 7 : 6
  const down = s.foeHp <= 0
  return (
    <section aria-label="battle" className={`arena frame ${s.tier === 3 ? 'violet' : ''} ${fx === 'lite' ? 'lite' : ''}`} style={{ height: 'clamp(200px, 28vh, 260px)' }}>
      <div className="flex items-end gap-3 px-3 pt-2">
        <Bar label={HERO.name} v={s.heroHp} max={s.heroMax} color="var(--green)" />
        <span className={`px text-[11px] ${down ? 'text-[var(--red)] blink' : 'text-[var(--amber)]'}`}>{down ? 'K.O.' : 'VS'}</span>
        <Bar label={`${foeDef.name}${s.tier === 3 ? ' · BOSS' : ''}`} v={s.foeHp} max={s.foeMax} color={s.tier === 3 ? 'var(--red)' : 'var(--amber)'} right />
      </div>
      <div className="flex justify-between px-3 mt-1 vt text-[16px] text-[var(--muted)]">
        <span>{HERO.title}{s.combo > 1 ? <b className="text-[var(--green)]"> COMBO x{s.combo}</b> : ''}</span>
        <span>{note ?? foeDef.title}{s.kos ? ` · KO ×${s.kos}` : ''}</span>
      </div>
      <div className="stage" ref={stage}>
        <div className="floor" />
        <div className="fighter-slot">
          <div className="fighter hero" ref={hero}><div className="idle"><Sprite def={HERO} px={7} file={SPRITE_FILES.hero} /></div></div>
          {bubble && <div className="bubble" key={bubble.id}>{bubble.text}</div>}
        </div>
        <div className="fighter-slot">
          <div className={`fighter foe ${down ? 'koed' : ''} ${warn && !down ? 'warn' : ''}`} ref={foe} key={`foe-${s.tier}-${s.kos}`}>
            <div className={down ? '' : 'idle'}><Sprite def={foeDef} px={px} flip={!!file} file={file} /></div>
          </div>
        </div>
        <div className="fxlayer" ref={layer}>
          {pops.map(p => <div key={p.id} className={`dmgpop ${p.cls} ${p.side}`}>{p.text}</div>)}
        </div>
      </div>
    </section>
  )
}
