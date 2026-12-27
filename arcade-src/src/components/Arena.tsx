import { useEffect, useState } from 'react'
import { FOES, HERO, type SpriteDef } from '../lib/sprites'
import { SPRITE_FILES } from '../lib/config'
import type { BattleState } from '../lib/battle'
import { useStore } from '../lib/store'

function Sprite({ def, px, flip, file }: { def: SpriteDef; px: number; flip?: boolean; file?: string }) {
  const w = Math.max(...def.grid.map(r => r.length)), h = def.grid.length
  if (file) return <img src={`${import.meta.env.BASE_URL}${file}`} alt={def.title} style={{ height: h * px, imageRendering: 'pixelated', transform: flip ? 'scaleX(-1)' : undefined }} />
  return (
    <svg width={w * px} height={h * px} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" role="img" aria-label={def.title} style={{ transform: flip ? 'scaleX(-1)' : undefined, display: 'block' }}>
      {def.grid.flatMap((row, y) => [...row].map((c, x) => def.pal[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={def.pal[c]} /> : null))}
    </svg>
  )
}

const Bar = ({ label, v, max, color, right }: { label: string; v: number; max: number; color: string; right?: boolean }) => (
  <div className={`flex-1 grid gap-1 ${right ? 'justify-items-end' : ''}`}>
    <span className="px text-[8px]" style={{ color }}>{label}</span>
    <div className="bar w-full" style={{ height: 12 }}>
      <i style={{ width: `${max ? Math.max(0, v / max) * 100 : 0}%`, [right ? 'right' : 'left']: 0, left: right ? 'auto' : 0, background: `repeating-linear-gradient(90deg, ${color} 0 8px, color-mix(in srgb, ${color} 65%, #000) 8px 10px)`, transition: 'width .35s steps(6)' }} />
    </div>
  </div>
)

/** Turn-based pixel fight shown beside the question: every answer becomes an attack or a counter-attack. */
export function Arena({ s, warn, note }: { s: BattleState; warn?: boolean; note?: string }) {
  const { save } = useStore()
  const fx = save.fx
  const [act, setAct] = useState<BattleState['event'] | null>(null)
  useEffect(() => {
    if (s.event.id === 0) return
    setAct(s.event)
    const t = setTimeout(() => setAct(a => (a && a.id === s.event.id && a.kind !== 'ko') ? null : a), fx === 'lite' ? 450 : 900)
    return () => clearTimeout(t)
  }, [s.event, fx])
  if (fx === 'off') return null
  const k = act?.kind
  const foe = FOES[s.tier], file = (SPRITE_FILES as Record<string, string>)[`foe${s.tier}`]
  const px = s.tier === 1 ? 7 : 6
  const heroCls = `idle ${k === 'attack' || k === 'crit' || k === 'ko' ? 'lunge' : ''} ${k === 'counter' ? 'hurt' : ''}`
  const foeCls = `${k === 'ko' || (s.foeHp <= 0) ? 'koed' : 'idle'} ${k === 'attack' || k === 'crit' ? 'hit' : ''} ${k === 'counter' ? 'charge-hit' : ''} ${warn && k !== 'ko' ? 'warn' : ''} ${k === 'spawn' ? 'spawn' : ''}`
  return (
    <section aria-label="battle" className={`arena frame ${s.tier === 3 ? 'violet' : ''} ${fx === 'lite' ? 'lite' : ''} ${k === 'counter' && fx === 'full' ? 'shake' : ''}`} style={{ height: 'clamp(200px, 28vh, 260px)' }}>
      <div className="flex items-end gap-3 px-3 pt-2">
        <Bar label={HERO.name} v={s.heroHp} max={s.heroMax} color="var(--green)" />
        <span className={`px text-[11px] ${s.foeHp <= 0 ? 'text-[var(--red)] blink' : 'text-[var(--amber)]'}`}>{s.foeHp <= 0 ? 'K.O.' : 'VS'}</span>
        <Bar label={`${foe.name}${s.tier === 3 ? ' · BOSS' : ''}`} v={s.foeHp} max={s.foeMax} color={s.tier === 3 ? 'var(--red)' : 'var(--amber)'} right />
      </div>
      <div className="flex justify-between px-3 mt-1 vt text-[16px] text-[var(--muted)]">
        <span>{HERO.title}{s.combo > 1 ? <b className="text-[var(--green)]"> COMBO x{s.combo}</b> : ''}</span>
        <span>{note ?? foe.title}{s.kos ? ` · KO ×${s.kos}` : ''}</span>
      </div>
      <div className="stage">
        <div className="floor" />
        <div className={`fighter hero ${heroCls}`} key={`h${act?.id ?? 0}`}>
          {s.combo >= 3 && (k === 'attack' || k === 'crit') && fx === 'full' && <><div className="ghost g1"><Sprite def={HERO} px={7} file={SPRITE_FILES.hero} /></div><div className="ghost g2"><Sprite def={HERO} px={7} file={SPRITE_FILES.hero} /></div></>}
          <Sprite def={HERO} px={7} file={SPRITE_FILES.hero} />
          {k === 'counter' && act?.text && <div className="bubble">{act.text}</div>}
          {k === 'taunt' && act?.text && <div className="bubble">{act.text}</div>}
          {k === 'counter' && <div className="dmg red">-HP</div>}
        </div>
        {(k === 'attack' || k === 'crit' || k === 'ko') && <div className={`slash ${k === 'crit' || k === 'ko' ? 'big' : ''}`} key={`s${act?.id}`} />}
        {k === 'counter' && fx === 'full' && <div className="wave" key={`w${act?.id}`} />}
        <div className={`fighter foe ${foeCls}`} key={`f${act?.id ?? 0}-${s.tier}`}>
          <Sprite def={foe} px={px} flip={!!file} file={file} />
          {(k === 'attack' || k === 'crit' || k === 'ko') && act?.text && act.text !== 'K.O.' && <div className={`dmg ${k === 'crit' ? 'crit' : ''}`}>{act.text}</div>}
          {(k === 'ko' || s.foeHp <= 0) && <div className="stars">✦ ✧ ✦</div>}
        </div>
        {s.foeHp <= 0 && <div className="ko-banner px">K.O.</div>}
      </div>
    </section>
  )
}
