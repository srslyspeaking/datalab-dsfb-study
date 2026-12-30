import { encounter, GUESTS } from '../lib/foes3d'
import { preference, remember, creatureKey, musicKey, useScore, volume } from '../lib/score'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { HERO_BY_ID, HEROES, WEAPONS, THEMES, FOODS, THEME_BY_ID, canHold } from '../lib/themes'
import { STAGES } from '../lib/config'
import type { Stage3D } from '../lib/stage3d'

const ASSETS = `${import.meta.env.BASE_URL}assets/3d/`

/** A small live 3D preview of the chosen hero, weapon and scene. */
function Preview({ hero, weapon, theme, look }: { look:string; hero: string; weapon: string; theme: string }) {
  const {weaponColors:colors,skyArmor}=useStore().save
  const armored=useRef(false);armored.current=!!skyArmor
  const latest=useRef(colors);latest.current=colors
  const pet=encounter(3,0,0,look,'')
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), st = useRef<Stage3D | null>(null)
  const want = useRef({ hero, weapon, theme, pet }); want.current = { hero, weapon, theme, pet }
  useEffect(() => {
    let s: Stage3D | null = null, gone = false
    let onScreen=true
    const vis=()=>s?.setVisible(onScreen&&!document.hidden)
    const io=new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;vis()})
    const ro = new ResizeObserver(([e]) => s?.resize(Math.max(1, e.contentRect.width), Math.max(1, e.contentRect.height)))
    import('../lib/stage3d').then(({ Stage3D }) => {
      if (gone || !cv.current || !box.current) return
      try { s = new Stage3D(cv.current, want.current) } catch { return }
      s.setWeaponColors(latest.current)
      void s.setArmor(armored.current)
      st.current = s; ro.observe(box.current);io.observe(box.current);document.addEventListener('visibilitychange',vis);void s.spawn(want.current.pet,3)
    })
    return () => { gone = true; ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',vis);s?.dispose(); st.current = null }
  }, [])
  useEffect(()=>{void st.current?.setArmor(!!skyArmor)},[skyArmor])
  useEffect(()=>{st.current?.setWeaponColors(colors)},[colors])
  useEffect(() => { st.current?.setHero(hero, weapon) }, [hero, weapon])
  useEffect(() => { st.current?.setTheme(theme) }, [theme])
  useEffect(()=>{void st.current?.spawn(pet,3)},[pet])
  const t = THEME_BY_ID[theme]
  return (
    <div ref={box} className="arena frame relative" style={{ height: 220, background: `radial-gradient(120% 90% at 50% 20%, ${t.bg[0]} 0%, ${t.bg[1]} 72%)` }}>
      <canvas ref={cv} aria-label="角色预览" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <button className="vt" onClick={() => st.current?.resetView()} style={{ position: 'absolute', right: 8, bottom: 6, fontSize: 12, color: '#fff', opacity: 0.75, background: 'rgba(0,0,0,.35)', border: 0, padding: '2px 7px', cursor: 'pointer' }}>⟲ 拖动旋转 · 滚轮缩放 · 点我复位</button>
      <div className="px absolute left-2 bottom-2 text-[12px] text-white opacity-80">{t.en} · {t.zh}</div>
    </div>
  )
}

const swatches=[['纯白','#ffffff'],['墨黑','#15171b'],['樱粉','#ffc0cb'],['抹茶','#a6bb78'],['天蓝','#76c9ff'],['紫罗兰','#a98aff'],['朱红','#ec5146'],['琥珀','#ffbf48']]
function WeaponPalette(){
  const {save,setLook}=useStore()
  const items=WEAPONS.filter(w=>w.kind!=='own')
  const [picked,pick]=useState('')
  const w=items.find(v=>v.id===(picked||save.weapon))??items.find(v=>v.id==='matchax')!
  const color=save.weaponColors?.[w.id]
  const [draft,edit]=useState('')
  useEffect(()=>{edit(color?.toUpperCase()??'')},[w.id,color])
  const equip=canHold(HERO_BY_ID[save.hero],w)&&(HERO_BY_ID[save.hero]?.statue||w.kind==='melee')
  const change=(value:string)=>{
    const weaponColors={...save.weaponColors}
    if(value)weaponColors[w.id]=value.toLowerCase()
    else delete weaponColors[w.id]
    setLook({weaponColors,...(equip?{weapon:w.id}:{})})
  }
  const commit=()=>{
    const hex=draft.trim().replace(/^#/,'')
    if(/^[a-f0-9]{6}$/i.test(hex))change('#'+hex)
    else edit(color?.toUpperCase()??'')
  }
  return <section aria-label="武器纯色涂装" style={{borderTop:'1px solid var(--line)',paddingTop:12,marginTop:6,display:'grid',gap:10}}>
    <div className="flex flex-wrap gap-2 items-center">
      <strong style={{fontSize:14}}>纯色涂装</strong>
      <select aria-label="选择上色武器" className="btn sm" style={{maxWidth:'100%',colorScheme:save.theme==='night'?'dark':'light'}}
        value={w.id} onChange={e=>pick(e.target.value)}>
        {items.map(item=><option key={item.id} value={item.id}>{item.zh}</option>)}
      </select>
      <button className="btn sm" disabled={!color} onClick={()=>change('')}>恢复原色</button>
    </div>
    <div className="flex flex-wrap gap-2 items-center">
      {swatches.map(([name,hex])=><button type="button" aria-label={name} title={name} key={hex} aria-pressed={color===hex}
        style={{width:29,height:29,borderRadius:'50%',border:'1px solid #8886',background:hex,cursor:'pointer',outline:color===hex?'2px solid currentColor':'none',outlineOffset:2}}
        onClick={()=>change(hex)}/>)}
      <label style={{display:'inline-flex',alignItems:'center',gap:5,fontSize:13}}>自选
        <input aria-label="自选颜色" type="color" value={color||'#ffffff'} onChange={e=>change(e.target.value)} style={{width:35,height:30,border:0,padding:0,background:'none',cursor:'pointer'}}/>
      </label>
      <input aria-label="十六进制色值" value={draft} placeholder="原色" spellCheck={false} maxLength={7}
        onChange={e=>edit(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
        style={{width:94,padding:'6px 8px',border:'1px solid #8887',borderRadius:7,background:'transparent',color:'inherit',fontFamily:'monospace'}}/>
    </div>
    <small style={{color:'var(--muted)'}}>{!equip?'当前角色无法装备，可先保存配色。':w.id!==save.weapon?'选色后将装备这件武器。':'每件武器单独保存配色。'}{w.id==='matchax'?' 默认白漆保留黑色部件，选纯白可覆盖整把枪。':''}</small>
  </section>
}

export default function Settings() {
  const { save, setLook } = useStore()
  const [look,choose]=useState(()=>preference(creatureKey,'mix'))
  const [music,setMusic]=useState(volume)
  const [listen,preview]=useState(false)
  const got = FOODS.filter(f => save.pantry[f.id]).length
  const total = Object.values(save.pantry).reduce((a, b) => a + b, 0)
  const chapterName = (ch: string) => STAGES.find(s => s.chapters.some(c => c.startsWith(ch)))?.title ?? ''
  const previewTheme = save.scene === 'chapter' || save.scene === 'shuffle' ? 'dungeon' : save.scene
  useScore(previewTheme,listen&&save.sound,music)

  return (
    <div className="grid gap-5">
      <section className="frame p-5 grid gap-4">
        <h1 className="px text-[20px] text-[var(--cyan)] m-0">SETTINGS · 设置</h1>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
          <div className="grid gap-5">
            <div className="grid gap-2">
              <h2 className="px text-[14px] text-[var(--amber)] m-0">主角</h2>
              <div className="flex gap-3 flex-wrap">
                {HEROES.map(h => (
                  <button key={h.id} className={`btn ${save.hero === h.id ? 'cyan' : ''} grid justify-items-center gap-1`} style={{ padding: '8px 14px', borderRadius: 20 }} onClick={() => setLook({ hero: h.id })} aria-pressed={save.hero === h.id}>
                    <img src={ASSETS + 'previews/' + h.preview} alt="" width={h.statue ? 88 : 64} height={h.statue ? 88 : 64} className={h.statue ? 'rounded-2xl bg-[color-mix(in_srgb,var(--violet)_25%,transparent)]' : ''} />
                    <span>{h.zh} <small className="opacity-70">{h.en}</small></span>
                  </button>))}
              </div>
            </div>
            <div className="grid gap-2">
              <h2 className="px text-[14px] text-[var(--amber)] m-0">背部装备</h2>
              <button type="button" className={'btn flex items-center gap-3 '+(save.skyArmor?'cyan':'')} aria-pressed={!!save.skyArmor}
                style={{justifyContent:'flex-start',textAlign:'left'}} onClick={()=>setLook({skyArmor:!save.skyArmor})}>
                <img src={ASSETS+'previews/weapons/skywing.png'} width={52} height={52} alt=""/>
                <span>飞行战甲<small className="block opacity-80">全角色通用 · 保留当前武器</small></span>
                <span className="ml-auto">{save.skyArmor?'已装备 · 卸下':'装备'}</span>
              </button>
            </div>
            <div className="grid gap-2">
              <h2 className="px text-[14px] text-[var(--amber)] m-0">武器</h2>
              <p className="m-0 text-[13px] text-[var(--muted)]">{HERO_BY_ID[save.hero]?.statue
                ? '近战会冲上去砍，枪会开火，弓会射箭，法杖和魔杖会放法术。“自带”= 她原本的打法。步枪、霰弹枪、长弓和弩要双手操作；手里本来拿着东西（头盔、宝珠、自己的枪）的主角腾不出手，就用不了双手武器。'
                : '方块小人只能用近战武器；枪、弓和法杖给二次元主角用。'}</p>
              <div className="flex gap-2 flex-wrap">
                {WEAPONS.filter(w => HERO_BY_ID[save.hero]?.statue || w.kind === 'melee').map(w => (
                  <button key={w.id} className={`btn sm ${save.weapon === w.id && canHold(HERO_BY_ID[save.hero], w) ? 'cyan' : ''} flex items-center gap-2`} disabled={!canHold(HERO_BY_ID[save.hero], w)} title={canHold(HERO_BY_ID[save.hero], w) ? undefined : '要双手，她有一只手拿着东西'} style={canHold(HERO_BY_ID[save.hero], w) ? undefined : { opacity: 0.4 }} onClick={() => setLook({ weapon: w.id })} aria-pressed={save.weapon === w.id}>
                    {w.m && !w.icon ? <img src={`${ASSETS}previews/weapons/${w.id==='matchax'?'white-x':w.id}.png`} alt="" width={28} height={28} /> : <span className="text-[20px] leading-none w-[28px] text-center">{w.icon}</span>}{w.zh}
                    <small className="opacity-60">{w.two ? '双手 · ' : ''}{w.kind === 'gun' ? '射击' : w.kind === 'bow' ? '弓箭' : w.kind === 'magic' ? '法术' : w.kind === 'own' ? '' : '近战'}</small>
                  </button>))}
              </div>
              <WeaponPalette key={save.weapon}/>
            </div>
            <div className="grid gap-2">
              <h2 className="px text-[14px] text-[var(--amber)] m-0">对战伙伴</h2>
              <p className="m-0 text-[13px] text-[var(--muted)]">混合轮换时，新伙伴和像素怪交替出场，击败后换下一只。</p>
              <div className="flex flex-wrap gap-2">
                {[['mix','混合轮换'],['guest','新伙伴轮换'],['pixel','像素轮换'],...GUESTS.map(f=>[f.id,f.zh])].map(([key,title])=>
                <button key={key} className={'btn sm '+(look===key?'cyan':'')} aria-pressed={look===key}
                onClick={()=>{choose(key);remember(creatureKey,key)}}>{title}</button>)}
              </div>
            </div>
            <div className="grid gap-2">
              <h2 className="px text-[14px] text-[var(--amber)] m-0">场景音乐</h2>
              <div className="flex gap-3 items-center flex-wrap">
                <button className="btn sm" aria-pressed={music>0} onClick={()=>{
                  const next=music?0:Number(preference('dsfb-last-volume','29'))||29
                  if(music)remember('dsfb-last-volume',String(music))
                  remember(musicKey,String(next));setMusic(next)
                }}>{music?'关闭配乐':'开启配乐'}</button>
                <input aria-label="背景音乐音量" type="range" min="0" max="100" step="1" value={music} style={{accentColor:'var(--action)'}}
                  onChange={e=>{remember(musicKey,e.target.value);setMusic(Number(e.target.value))}}/>
                <span>{music}%</span>
                <button className="btn sm" disabled={!music||!save.sound} onClick={()=>preview(!listen)}>{listen?'停止试听':'试听配乐'}</button>
              </div>
              {!save.sound&&<small>总声音已关闭，可在顶部音量栏开启。</small>}
            </div>
            <div className="grid gap-2">
              <h2 className="px text-[14px] text-[var(--amber)] m-0">战斗场景</h2>
              <div className="flex gap-2 flex-wrap">
                <button className={`btn sm ${save.scene === 'chapter' ? 'cyan' : ''}`} onClick={() => setLook({ scene: 'chapter' })}>每组换景（推荐）</button>
                <button className={`btn sm ${save.scene === 'shuffle' ? 'cyan' : ''}`} onClick={() => setLook({ scene: 'shuffle' })}>每打倒一只怪换一个</button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {THEMES.map(t => (
                  <button key={t.id} className={`btn sm text-left ${save.scene === t.id ? 'cyan' : ''}`} onClick={() => setLook({ scene: t.id })} style={{ justifyContent: 'flex-start' }}>
                    <span style={{ width: 18, height: 18, flex: 'none', background: `linear-gradient(${t.bg[0]}, ${t.bg[1]})`, boxShadow: '0 0 0 2px #000' }} />
                    <span>{t.zh} <small className="opacity-70">· {t.chapters.map(c => c.replace('ch', 'Ch')).join('/')} {chapterName(t.chapters[0])}</small></span>
                  </button>))}
              </div>
              <p className="m-0 text-[var(--muted)] text-[13px]">每组换景会在新题组开始时切换场景和配乐。选中具体场景可固定使用。</p>
            </div>
          </div>
          <div className="grid gap-2 lg:sticky lg:top-24">
            <Preview look={look} hero={save.hero} weapon={save.weapon} theme={previewTheme} />
            <p className="m-0 vt text-[14px] text-[var(--muted)]">选择对战伙伴可预览动作。拖动旋转，滚轮缩放。</p>
          </div>
        </div>
      </section>

      <section className="frame amber p-5 grid gap-3">
        <h2 className="px text-[17px] text-[var(--amber)] m-0">PANTRY · 战利品食物柜</h2>
        <p className="m-0 text-[var(--muted)] text-[14px]">打倒怪物会掉食物（越难的怪掉越好吃的），连击每满 5 次掉一个小零食。已收集 <b className="text-[var(--text)]">{got}/{FOODS.length}</b> 种，共 {total} 份。</p>
        {([1, 2, 3] as const).map(tier => (
          <div key={tier} className="grid gap-2">
            <h3 className="px text-[13px] m-0" style={{ color: tier === 3 ? 'var(--red)' : tier === 2 ? 'var(--amber)' : 'var(--green)' }}>{tier === 1 ? '小零食 · 小怪掉落' : tier === 2 ? '正餐 · 中怪掉落' : '★ 稀有大餐 · BOSS 掉落'}</h3>
            <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))' }}>
              {FOODS.filter(f => f.tier === tier).map(f => {
                const n = save.pantry[f.id] || 0
                return (
                  <div key={f.id} className="grid justify-items-center gap-1 p-2" style={{ background: 'var(--panel2)', boxShadow: '0 0 0 2px var(--line)' }} title={n ? `${f.zh} ×${n}` : '还没打到'}>
                    <img src={`${ASSETS}previews/food/${f.id}.png`} alt="" width={48} height={48} style={n ? undefined : { filter: 'brightness(0)', opacity: 0.35 }} />
                    <span className="text-[12px]">{n ? f.zh : '？？？'}</span>
                    <span className="vt text-[12px] text-[var(--muted)]">{n ? `×${n}` : ''}</span>
                  </div>)
              })}
            </div>
          </div>))}
      </section>
    </div>
  )
}
