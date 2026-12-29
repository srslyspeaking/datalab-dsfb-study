// Tiny 8-bit sound effects synthesised with the Web Audio API (no audio files).
let ctx: AudioContext | null = null
export const musicContext=()=>ctx??(ctx=new AudioContext())
const volumeKey='pdbm-sync-local-dsfb-master'
function readVolume(){
  try{
    const v=Number(localStorage.getItem(volumeKey))
    if(v>=10&&v<=100)return Math.round(v/10)*10
  }catch{ /* private browsing */ }
  return 80
}
let muted=false,level=readVolume()
let master:GainNode|undefined
export const masterVolume=()=>level
// Music and every effect share this final node, including sounds already playing.
export function output(c:AudioContext){
  if(!master){
    master=c.createGain()
    master.gain.value=muted?0:level/100
    master.connect(c.destination)
  }
  return master
}
function applyVolume(){
  if(!master)return
  const t=master.context.currentTime
  master.gain.cancelScheduledValues(t)
  master.gain.setTargetAtTime(muted?0:level/100,t,.008)
}
// A background tab or a device interruption can suspend the entire mix.
export function resumeAudio(){
  if(muted||document.hidden||!ctx||ctx.state==='running'||ctx.state==='closed')return
  void ctx.resume().catch(()=>{})
}
export function setMuted(m:boolean){muted=m;applyVolume();if(!m)resumeAudio()}
export function setMasterVolume(value:number){
  level=Math.max(10,Math.min(100,value))
  try{localStorage.setItem(volumeKey,String(level))}catch{ /* session only */ }
  applyVolume()
}
type Tone = [freq: number, dur: number, type?: OscillatorType, gain?: number]
const SEQ: Record<string, Tone[]> = {
  key: [[880, 0.03, 'square', 0.04]],
  right: [[988, 0.06], [1319, 0.12]],
  combo: [[784, 0.05], [988, 0.05], [1319, 0.05], [1568, 0.14]],
  wrong: [[196, 0.12, 'sawtooth', 0.06], [147, 0.22, 'sawtooth', 0.06]],
  tick: [[1760, 0.025, 'square', 0.03]],
  coin: [[988, 0.07], [1319, 0.25]],
  heal: [[523, 0.05], [659, 0.05], [784, 0.12]],
  gold: [[1319, 0.04], [1760, 0.08]],
  shield: [[440, 0.04], [880, 0.05], [1175, 0.14]],
  revive: [[392, 0.08], [523, 0.08], [659, 0.08], [784, 0.2]],
  start: [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.18]],
  click: [[1175, 0.022, 'square', 0.03], [1568, 0.03, 'square', 0.025]],
  nav: [[659, 0.035, 'triangle', 0.06], [988, 0.06, 'triangle', 0.05]],
  toggle: [[523, 0.03, 'square', 0.035], [784, 0.045, 'square', 0.03]],
  ready: [[220, 0.04, 'sawtooth', 0.035], [440, 0.05, 'square', 0.03], [880, 0.08, 'triangle', 0.04]],
  over: [[523, 0.15], [392, 0.15], [262, 0.35]],
}
export function sfx(name: keyof typeof SEQ | string) {
  if (muted) return
  const seq = SEQ[name]; if (!seq) return
  try {
    ctx = ctx || new AudioContext()
    resumeAudio()
    let t = ctx.currentTime
    for (const [f, d, type = 'square', g = 0.05] of seq) {
      const o = ctx.createOscillator(), v = ctx.createGain()
      o.type = type; o.frequency.value = f
      v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(v).connect(output(ctx)); o.start(t); o.stop(t + d + 0.02)
      t += d * 0.9
    }
  } catch { /* audio not available */ }
}

// Short noise-based layers for hits: a whoosh just before contact, a crunchy impact, a heavy thud and an explosion.
// (Layering a pre-hit whoosh, a sharp impact and a short tail is what makes a hit read as heavy.)
function noise(c: AudioContext, t: number, d: number, g: number, type: BiquadFilterType, f: number, to?: number) {
  const n = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0)
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), v = c.createGain()
  s.buffer = b; fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d)
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d)
  s.connect(fl).connect(v).connect(output(c)); s.start(t); s.stop(t + d)
}
function sq(c: AudioContext, t: number, f: number, d: number, g: number, to?: number, type: OscillatorType = 'square') {
  const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d)
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(output(c)); o.start(t); o.stop(t + d + 0.02)
}
export function hitSfx(kind: 'whoosh' | 'impact' | 'crit' | 'heavy' | 'boom') {
  if (muted) return
  try {
    const c = (ctx = ctx || new AudioContext()), t = c.currentTime
    if (kind === 'whoosh') noise(c, t, 0.09, 0.12, 'bandpass', 900, 5000)
    if (kind === 'impact' || kind === 'crit') { noise(c, t, 0.06, 0.25, 'highpass', 2000); sq(c, t, 220, 0.12, 0.08, 70); noise(c, t + 0.02, 0.2, 0.08, 'lowpass', 800) }
    if (kind === 'crit') { sq(c, t, 1568, 0.08, 0.04); sq(c, t + 0.05, 2093, 0.16, 0.035) }
    if (kind === 'heavy') { sq(c, t, 110, 0.25, 0.14, 40, 'sawtooth'); noise(c, t, 0.3, 0.22, 'lowpass', 600, 120) }
    if (kind === 'boom') { noise(c, t, 0.6, 0.3, 'lowpass', 1500, 80); sq(c, t, 80, 0.5, 0.16, 30, 'triangle') }
  } catch { /* audio not available */ }
}

export function specialSound(kind:string,landing=false) {
  if(muted)return
  try {
    const c=(ctx=ctx||new AudioContext()),t=c.currentTime
    if(landing) {
      sq(c,t,135,.26,.18,34,'triangle');noise(c,t,.19,.19,'lowpass',820,95)
    } else if(kind==='bloom'){
      for(const [i,f] of [440,659,880,988,1318,1760,1318,1976].entries()){
        sq(c,t+i*.142,f,.62,.045,undefined,'sine')
        sq(c,t+i*.142,f*2.002,.24,.011,undefined,'sine')
      }
      noise(c,t+.18,.85,.042,'bandpass',380,2900)
    } else if(kind==='volley'){
      for(let i=0;i<4;i++){noise(c,t+i*.072,.115,.16,'bandpass',3800,240);sq(c,t+i*.072,260,.13,.06,58,'sawtooth')}
    } else if(kind==='tide'||kind==='frost'){
      for(const [i,f] of [587,880,1175,1760].entries())sq(c,t+.064*i,f*(kind==='tide'?.75:1),.43,.07,undefined,'sine')
      noise(c,t,.49,.11,'bandpass',480,4800)
    } else if(kind==='void'||kind==='flare'){
      sq(c,t,68,.55,.09,375,'sawtooth');sq(c,t+.17,235,.42,.09,42,'triangle');noise(c,t,.5,.16,'lowpass',130,2800)
    } else {
      noise(c,t,.32,.21,'bandpass',320,6500)
      sq(c,t+.18,kind==='cleave'?410:1020,.36,.065,132,'triangle')
    }
  } catch { /* browser audio unavailable */ }
}

// Short contact transients. The sole arrives first, followed by a lighter
// heel tap. Jelly creatures compress with a softer, lower, pitched bounce.
export function footfall(foe:boolean,force=1,side=1,hard=false){
  if(muted||document.hidden||(!ctx&&navigator.userActivation&&!navigator.userActivation.hasBeenActive))return
  try{
    const c=ctx??(ctx=new AudioContext())
    if(c.state!=='running')return
    const t=c.currentTime,p=1+side*.046,g=Math.min(1.7,force)
    if(foe){
      sq(c,t,171*p,.115,.104*g,57,'sine')
      sq(c,t+.019,98*p,.091,.054*g,227*p,'triangle')
      noise(c,t,.075,.09*g,'lowpass',810,225)
    }else{
      sq(c,t,139*p,.081,.099*g,48,'triangle')
      noise(c,t,.065,.115*g,'bandpass',hard?1710:1030,390)
      sq(c,t+.024,(hard?1410:936)*p,.032,.048*g,399,'triangle')
      noise(c,t+.023,.037,.087*g,'highpass',2600,1060)
    }
  }catch{ /* audio may be unavailable */ }
}
