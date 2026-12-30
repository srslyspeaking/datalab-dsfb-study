import { useSetScene, useScore, duckMusic, creatureKey, preference, volume } from '../lib/score'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, ShoppingBag } from 'lucide-react'
import { encounter, type Tier } from '../lib/foes3d'
import { THEMES, themeForChapter, FOOD_BY_ID, HERO_BY_ID, WEAPON_BY_ID, THEME_BY_ID } from '../lib/themes'
import type { Stage3D } from '../lib/stage3d'
import type { BattleState } from '../lib/battle'
import { useStore, SHOP, CHP_MAX, type ShopItem } from '../lib/store'
import { sfx } from '../lib/sound'
import { hitSfx } from '../lib/sound'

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
      <span className="px text-[12px]" style={{ color }}>{label}</span>
      <div className="bar w-full" style={{ height: 12 }}>
        <i style={{ ...side, width: pct(ghost), background: '#FFF4D6', transition: 'width .5s ease-in' }} />
        <i style={{ ...side, width: pct(v), background: `repeating-linear-gradient(90deg, ${color} 0 8px, color-mix(in srgb, ${color} 65%, #000) 8px 10px)` }} />
      </div>
    </div>
  )
}

type Pop = { id: number; text: string; cls: string; side: 'hero' | 'foe' }
// rewards per monster tier
const DMG = [0, 12, 18, 26]
const SEED=(()=>{
  const seed=Math.floor(Math.random()*1000)
  try {
    const saved=sessionStorage.getItem('dsfb-pet-seed')
    if(saved!==null&&Number.isInteger(Number(saved)))return Number(saved)
    sessionStorage.setItem('dsfb-pet-seed',String(seed))
  } catch { /* tab-only seed */ }
  return seed
})()
const ASSETS = `${import.meta.env.BASE_URL}assets/3d/`

/** Turn-based fight shown beside the question, as a small 3D diorama (Kenney packs, CC0). Each chapter has its own scene;
 *  the hero and weapon come from the settings page; beaten monsters drop food that goes into the pantry.
 *  Each hit follows the usual "game feel" recipe: wind-up → dash → hit-stop → hit-flash → debris → knockback → decaying camera shake → recovery. */
export function Arena({ s, warn, note, chapter, visualOnly=false }: { visualOnly?:boolean; s: BattleState; warn?: boolean; note?: string; chapter?: string }) {
  const { save, setChp, buy } = useStore()
  const fx = save.fx
  const [folded,setFolded]=useState(false)
  const [shopOpen,setShopOpen]=useState(false)
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), stage = useRef<Stage3D | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [bubble, setBubble] = useState<{ id: number; text: string } | null>(null)
  const [loot, setLoot] = useState<{ id: number; food: string } | null>(null)
  // Record answers immediately, but show damage on the frame the blow lands.
  const [shownHp,setShownHp]=useState(s.foeHp)
  useEffect(()=>{
    if(!stage.current||!['attack','crit','ko'].includes(s.event.kind)){
      setShownHp(s.foeHp)
      return
    }
    // A hidden canvas or a skipped animation must not strand the bar.
    const timer=setTimeout(()=>setShownHp(s.foeHp),1150)
    return ()=>clearTimeout(timer)
  },[s.event,s.foeHp])
  const [failed, setFailed] = useState(false)
  const [hidden, setHidden] = useState(false)
  const hero = HERO_BY_ID[save.hero] || HERO_BY_ID.neon, weapon = WEAPON_BY_ID[save.weapon] || WEAPON_BY_ID.sword
  const foeTier=s.foeTier??s.tier
  const group=useSetScene(chapter)
  const [look]=useState(()=>preference(creatureKey,'mix'))
  const foeInfo=encounter(foeTier,SEED+group.serial,s.kos,look,hero.m)
  const theme = save.scene === 'chapter' ? THEMES[group.index] : save.scene === 'shuffle' ? THEMES[(s.kos + SEED) % THEMES.length] : (THEME_BY_ID[save.scene] || themeForChapter(chapter))
  const live = useRef({ ev: s.event, foeHp:s.foeHp, foeTier, combo: s.combo, tier: s.tier as Tier, foeInfo, theme: theme.id, hero: hero.id, weapon: weapon.id, colors:save.weaponColors, armor:!!save.skyArmor, setChp, chp: save.chp ?? CHP_MAX, shield: save.shield || 0 })
  live.current = { ev: s.event, foeHp:s.foeHp, foeTier, combo: s.combo, tier: s.tier as Tier, foeInfo, theme: theme.id, hero: hero.id, weapon: weapon.id, colors:save.weaponColors, armor:!!save.skyArmor, setChp, chp: save.chp ?? CHP_MAX, shield: save.shield || 0 }
  const queuedCounter=useRef<boolean|null>(null)
  const blockedAt = useRef(0)   // a shield was used for the latest wrong answer
  useEffect(() => { const f = () => { blockedAt.current = Date.now() }; window.addEventListener('pdbm-shield', f); return () => window.removeEventListener('pdbm-shield', f) }, [])
  // picking an answer puts the hero in battle stance
  useEffect(() => { const f = () => {setShopOpen(false);stage.current?.setReady(true)}; window.addEventListener('pdbm-ready', f); return () => window.removeEventListener('pdbm-ready', f) }, [])
  const pendingLoot = useRef<string[]>([])
  // the scene changes together with the monster (not on every question), so fast modes don't flicker between places
  const [shown, setShown] = useState(theme.id)
  const [dist, setDist] = useState(0)   // metres run (1 unit = 2 m)
  const scene = THEME_BY_ID[shown] || theme
  useScore(theme.id,save.sound,volume())

  useEffect(() => {
    if (fx === 'off' || !canvas.current || !box.current) return
    let st: Stage3D | null = null, gone = false
    const ro = new ResizeObserver(([e]) => st?.resize(Math.max(1, e.contentRect.width), Math.max(1, e.contentRect.height)))
    let onScreen=true
    const vis = () => st?.setVisible(onScreen&&!document.hidden)
    const io = new IntersectionObserver(([e]) => {onScreen=e.isIntersecting;vis()})
    const el = canvas.current, holder = box.current
    import('../lib/stage3d').then(({ Stage3D }) => {
      if (gone) return
      const L = live.current
      setShown(L.theme)
      try { st = new Stage3D(el, { theme: L.theme, hero: L.hero, weapon: L.weapon }) } catch { setFailed(true); return }
      st.setWeaponColors(L.colors)
      void st.setArmor(L.armor)
      stage.current = st
      try { sessionStorage.removeItem('arena-reload') } catch { /* storage off */ }
      setup(st)
      if(queuedCounter.current!==null){void st.counter(queuedCounter.current);queuedCounter.current=null}
      ro.observe(holder); io.observe(holder); document.addEventListener('visibilitychange', vis)
    }, () => {   // an old cached page asks for a script file that a newer deploy replaced: reload once to get the new one
      try { if (!sessionStorage.getItem('arena-reload')) { sessionStorage.setItem('arena-reload', '1'); location.reload(); return } } catch { /* storage off */ }
      setFailed(true)
    })
    return () => { gone = true; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); st?.dispose(); stage.current = null }
  }, [fx])

  function setup(st: Stage3D) {
    st.lite = fx === 'lite' || matchMedia('(prefers-reduced-motion: reduce)').matches
    st.spawn(live.current.foeInfo, live.current.foeTier)
    st.ready.catch(() => setFailed(true))
    st.onFade = h => setHidden(h)
    st.setShield(live.current.shield)
    const pop = (text: string, side: 'hero' | 'foe', cls: string) => setPops(p => [...p.slice(-3), { id: Date.now() + Math.random(), text, cls, side }])
    const drop = (food: string) => { pendingLoot.current.push(food); void st.dropFood(food).catch(()=>{pendingLoot.current.shift();setLoot({id:Date.now(),food})}) }   // saved at once, shown when it lands
    st.cue = k => {
      const L = live.current, ev = L.ev
      if (k === 'whoosh' || k === 'impact' || k === 'crit' || k === 'heavy' || k === 'boom') hitSfx(k)
      else if (k === 'hit') {
        setShownHp(L.foeHp)
        const r=ev.reward
        if(!r)return
        pop(ev.text||'命中','foe',ev.kind==='crit'?'crit':'hit')
        if(r.food)drop(r.food)
        void st.coins(Math.max(2,Math.ceil(r.gold/5)))
        if(r.heart)st.heart()
        if(r.heal||r.heart)st.heal(r.heal>10)
        pop('+'+r.gold+' G'+(r.heart?'  ♥ +1':'')+(r.heal?'  +'+r.heal+' HP':''),'hero',r.heart?'heal':'gold')
      }
      else if(k==='ko'){
        if(ev.reward)pop('K.O.','foe','ko')
        if(ev.reward?.heal)void st.potion(L.tier===3)
      }
      else if(visualOnly && k==='hurt')pop('反击','hero','hurt')
      else if (k === 'hurt') {
        const dmg = DMG[L.tier], left = L.chp - dmg
        pop(`-${dmg} HP`, 'hero', 'hurt'); if (ev.text) setBubble({ id: Date.now(), text: ev.text })
        if (left <= 0) { L.setChp(0); st.knockdown() }                     // down, but never out
        else L.setChp(left)
      }
      else if (k === 'blocked') { pop('护盾抵挡！', 'hero', 'shield'); sfx('shield') }
      else if (k === 'retreat') pop('◀ 后退', 'hero', 'hurt')
      else if (k === 'coin') sfx('gold')
      else if (k === 'ready') sfx('ready')
      else if (k === 'run') hitSfx('whoosh')
      else if (k === 'step') setDist(Math.round(st.dist * 2))
      else if (k === 'revive') { L.setChp(50); pop('再战！+50 HP', 'hero', 'heal'); sfx('revive') }
      else if (k === 'loot') { const f = pendingLoot.current.shift(); if (f) { setLoot({ id: Date.now(), food: f }); hitSfx('whoosh') } }
    }
  }

  useEffect(() => { const st = stage.current; if (st) st.lite = fx === 'lite' || matchMedia('(prefers-reduced-motion: reduce)').matches }, [fx])
  useEffect(() => {
    const st = stage.current; if (!st) return
    if (live.current.theme !== st.themeId) { st.setTheme(live.current.theme); setShown(live.current.theme) }
    st.spawn(foeInfo, foeTier)
  }, [foeInfo.id, foeTier, s.kos, fx]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const st = stage.current; if (st && st.themeId && theme.id !== st.themeId) { st.setTheme(theme.id); setShown(theme.id) } }, [save.scene,theme.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{void stage.current?.setArmor(!!save.skyArmor)},[save.skyArmor])
  useEffect(()=>{stage.current?.setWeaponColors(save.weaponColors)},[save.weaponColors])
  useEffect(() => { stage.current?.setHero(hero.id, weapon.id) }, [hero.id, weapon.id])
  useEffect(() => { stage.current?.setWarn(!!warn && s.foeHp > 0) }, [warn, s.foeHp])
  useEffect(() => { stage.current?.setShield(save.shield || 0) }, [save.shield, stage.current])

  useEffect(() => {
    const ev = s.event, st = stage.current
    if (ev.id === 0 || fx === 'off') return
    const blocked=ev.kind==='counter' && Date.now()-blockedAt.current<2500
    if(ev.kind==='counter')blockedAt.current=0
    queuedCounter.current=!st&&ev.kind==='counter'?blocked:null
    if(!st)return
    setShopOpen(false)
    if(['attack','counter','crit','ko'].includes(ev.kind))duckMusic()
    if(ev.kind==='crit' || (ev.kind==='ko' && s.combo>0 && s.combo%2===0 && ev.text!=='K.O.')){
      const moves:Record<string,string>={alf:'过载齐射',bentham:'月弧十字',summer:'潮汐回响',merc:'裂地斩',queen:'暗星坠落',ruby:'绯红断刃',maid:'脉冲连射',neon:'霓光交错',shinobi:'影切',snowqueen:'冰晶风暴',mielsie:'雪莓星雨',sol:'流光花舞',ivory:'绯樱月华',visor:'白夜连射',phoenix:'焰羽',sorceress:'流火',bunny:'王牌星阵'}
      setBubble({id:Date.now(),text:moves[hero.id]||'破阵'})
    }
    if(ev.kind==='pose'){st.setReady(false);st.setReady(true);return}
    if (ev.kind === 'attack') st.strike(false, false)
    else if (ev.kind === 'crit') st.strike(true, false)
    else if (ev.kind === 'ko') st.strike(s.combo>0 && s.combo%2===0 && ev.text!=='K.O.', true)
    else if (ev.kind === 'counter') st.counter(blocked)
    else if (ev.kind === 'taunt' && ev.text) setBubble({ id: Date.now(), text: ev.text })
  }, [s.event, fx])

  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 1500); return () => clearTimeout(t) }, [bubble])
  useEffect(() => { if (!loot) return; const t = setTimeout(() => setLoot(null), 1800); return () => clearTimeout(t) }, [loot])
  useEffect(() => { if (!pops.length) return; const t = setTimeout(() => setPops(p => p.slice(1)), 1000); return () => clearTimeout(t) }, [pops])

  if (fx === 'off') return null
  const down = shownHp <= 0, boss = foeTier === 3
  const foeName = `${foeInfo.name} ${foeInfo.zh}`
  const food = loot ? FOOD_BY_ID[loot.food] : null
  const chp = save.chp ?? CHP_MAX, gold = save.gold || 0, shields = save.shield || 0
  const tryBuy = (it: ShopItem) => { if (!buy(it)) { sfx('wrong'); return } if (it !== 'shield') { stage.current?.heal(true); setPops(p => [...p.slice(-3), { id: Date.now(), text: it === 'elixir' ? '满血！' : '+40 HP', cls: 'heal', side: 'hero' }]) } }
  return (
    <section aria-label="battle" className={`arena frame ${folded?"arenaFolded":""} ${shopOpen?"showShop":""} ${boss ? 'violet' : ''} ${fx === 'lite' ? 'lite' : ''}`} style={{ height: 'clamp(250px, 34vh, 320px)' }}>
      <div className="battleMeters flex items-end gap-3 px-3 pt-2">
        <Bar label={`${hero.en} ${Math.round(chp)}/${CHP_MAX}`} v={chp} max={CHP_MAX} color="var(--green)" />
        <span className={`px text-[16px] ${down ? 'text-[var(--red)] blink' : 'text-[var(--amber)]'}`}>{down ? 'K.O.' : 'VS'}</span>
        <Bar label={`${foeInfo.name}${boss ? ' · BOSS' : ''}`} v={shownHp} max={s.foeMax} color={boss ? 'var(--red)' : 'var(--amber)'} right />
        <button className="arenaAction" aria-label="战斗商店" aria-expanded={shopOpen} onClick={()=>{setFolded(false);setShopOpen(!shopOpen)}}><ShoppingBag size={16}/></button>
        <button className="arenaAction" aria-label={folded?'展开战斗':'收起战斗'} aria-expanded={!folded} onClick={()=>{setShopOpen(false);setFolded(!folded)}}>{folded?<ChevronDown size={17}/>:<ChevronUp size={17}/>}</button>
      </div>
      <div className="battleCaption flex justify-between px-3 mt-1 vt text-[13px] text-[var(--muted)]">
        <span>{hero.zh} · {weapon.kind === 'own' ? '自带武器' : weapon.zh}{s.combo > 1 ? <b className="text-[var(--green)]"> COMBO x{s.combo}</b> : ''}</span>
        <span>{note ?? foeName}{s.kos ? ` · KO ×${s.kos}` : ''}</span>
      </div>
      <div className="stage stage3d" ref={box} style={{ background: `radial-gradient(120% 90% at 50% 20%, ${scene.bg[0]} 0%, ${scene.bg[1]} 72%)`, transition: 'background .4s' }}>
        {failed ? <div className="vt text-[14px] text-[var(--muted)] m-auto">3D 场景加载失败 · 题目不受影响</div> : <canvas ref={canvas} aria-hidden="true" className={hidden ? 'fading' : ''} />}
        <div className="scene-tag px">{scene.zh}{dist > 0 ? ` · ▶ ${dist}M` : ""}</div>
        {!failed && <button className="view-tip vt" onClick={() => stage.current?.resetView()} title="拖动旋转视角，滚轮或双指缩放，双击画面复位">复位</button>}
        {bubble && <div className="bubble" key={bubble.id}>{bubble.text}</div>}
        {food && <div className="loot" key={loot!.id}><img src={`${ASSETS}previews/food/${food.id}.png`} alt="" />获得 {food.zh}{food.tier === 3 ? ' ★稀有' : ''}</div>}
        <div className="fxlayer">
          {pops.map((p, i) => <div key={p.id} className={`dmgpop ${p.cls} ${p.side}`} style={{ marginTop: (i % 3) * 18 }}>{p.text}</div>)}
        </div>
      </div>
      <div className="shopbar flex items-center gap-2 px-2 py-1">
        <span className="px text-[13px] text-[var(--amber)]" title="金币：答对、连击、击败怪物都会掉">◉ {gold}G</span>
        <span className="px text-[13px] text-[var(--cyan)]" title="护盾层数：每层抵挡一次答错">{'🛡'.repeat(shields) || '🛡0'}</span>
        <span className="flex-1" />
        {(Object.keys(SHOP) as ShopItem[]).map(it => {
          const x = SHOP[it], off = gold < x.cost || (it === 'shield' && shields >= 3) || (it === 'potion' && chp >= CHP_MAX)
          return <button key={it} className={`btn sm shopbtn ${off ? '' : 'amber'}`} disabled={off} title={`${x.zh}：${x.desc}`} onClick={() => tryBuy(it)}>{x.icon} {x.cost}G</button>
        })}
      </div>
    </section>
  )
}
