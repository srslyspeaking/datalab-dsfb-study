import { SkyRig } from './skyRig'
import { mendCap } from './mendCap'
import { WeaponFinish } from './weaponFinish'
import { guestClips } from './plush'
import { batchWorld, splitVerge } from './batchWorld'
import { SolDance } from './solDance'
import { Jelly } from './jelly'
import { Edge, MeleeCut, weaponFrame } from './contact'
import { ImpactSparks } from './impactSparks'
import { Elemental } from './elemental.js'
import { specialSound, footfall } from './sound'
import { DualGrip, fitSidearm } from './dualGrip'
import { fitGrip, fitCuff, fitPhoenixSleeve } from './hands'
import { scenery, moveLayers } from './scenery'
// A small Three.js diorama for the battle arena. Every chapter gets its own scene built from Kenney packs (CC0):
// floor tiles, a back row (walls, trees or terrain tiles) and props. Hero and weapon are chosen in the settings page.
// Every hit follows the game-feel recipe: wind-up → dash → hit flash + knockback → debris → decaying camera shake.
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { FoeInfo, Tier } from './foes3d'
import { buildWeapon, makeArrow, type BuiltWeapon } from './weapons3d'
import { THEME_BY_ID, HERO_BY_ID, WEAPON_BY_ID, HEROES, canHold, type Theme, type Prop, type Scatter, type Air } from './themes'
export type { FoeInfo, Tier }

const BASE = `${import.meta.env.BASE_URL}assets/3d/`
const TIER_H: Record<Tier, number> = { 1: 0.7, 2: 0.9, 3: 1.25 }
const HERO_H = 1.05
// The stage is a long strip: each correct answer the hero runs RUN_STEP to the right (the world scrolls left),
// side-scroller style; near the end of the strip a fresh one is built.
const RUN_LEN = 44, RUN_STEP = 3.2, SEG = 10.5
const READY_POSE = [-1.0, 0.9, 0.2, 0.5]   // arm-left x, arm-left z, torso y, weapon tilt
const LANE = (z: number) => z > -1.25 && z < 1.9     // the running lane: nothing may stand here
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache = new Map<string, Promise<GLTF>>()
const url = (m: string) => { const [pack, file] = m.includes(':') ? m.split(':') : ['', m]; return pack ? `${pack}/${file}.glb` : file }
const MODEL_V = '?v=rig15'   // bump when model files change, so browsers don't keep an old copy
function load(m:string) {
  const f=url(m)
  const saved=cache.get(f)
  if(saved)return saved
  const version=f==='anime/ivory.glb'?'?v=peep16':f.startsWith('anime/')?MODEL_V:''
  const pending=loader.loadAsync(BASE+f+version).catch(error=>{cache.delete(f);throw error})
  cache.set(f,pending)
  return pending
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ease = { out: (t: number) => 1 - (1 - t) ** 3, in: (t: number) => t * t * t, inOut: (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2 }
const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x) }
const shadowy = (o: THREE.Object3D) => { o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } }); return o }
const boxOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o)

/* ---------- procedural animation for the auto-rigged heroines ----------
   Bones (rest = identity rotation, figure faces +x, +z is her camera-side arm "R"):
   rotating an arm about z by +a swings it forward and up; a leg the same way; the spine by -a leans forward. */
export type FightStyle = 'sword' | 'gun' | 'magic' | 'bow'
type E3 = [number, number, number]
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** W: the weapon / casting hand. native: she fights with what the figure already holds (the maid's own gun). */
function rigPose(pose: string, t: number, style: FightStyle, W: 'L' | 'R', native: boolean, recoil:number): Record<string, E3> {
  const s = Math.sin, e = Math.exp, O = W === 'R' ? 'L' : 'R'
  const UA = `UpperArm${W}`, LA = `LowerArm${W}`, HA = `Hand${W}`, UO = `UpperArm${O}`, LO = `LowerArm${O}`
  const stance = (k = 1): Record<string, E3> => ({ UpperLegL: [0, 0, 0.42 * k], LowerLegL: [0, 0, -0.6 * k], UpperLegR: [0, 0, -0.32 * k], LowerLegR: [0, 0, -0.3 * k], Spine: [0, 0, -0.08 * k] })
  const nativeGun = style === 'gun' && native
  const tw = (k: number) => (W === 'R' ? k : -k)   // turning the chest brings the weapon shoulder forward
  switch (pose) {
    case 'idle': case 'static':
      return { Chest: [0, 0, 0.03 * s(t * 2)], Spine: [0, 0.05 * s(t * 1.1), 0], Head: [0, 0.1 * s(t * 0.8), 0.04 * s(t * 1.6)],
        UpperArmR: [0, 0, 0.06 + 0.05 * s(t * 2)], UpperArmL: [0, 0, 0.05 * s(t * 2 + 1)], LowerArmR: [0, 0, 0.1], LowerArmL: [0, 0, 0.1] }
    case 'holding-left': {   // battle stance, the moment an answer is picked
      const bob = 0.024 * s(t * 3)
      if (style === 'sword') return { ...stance(.72), Chest:[tw(.06),tw(-.26),-.045+bob],Spine:[0,tw(-.1),-.048], Head:[0,tw(.18),.025],
        [UA]:[0,0,.38], [LA]:[0,0,.46], [UO]:[tw(-.18),0,.19+bob], [LO]:[0,0,.42] }
      if (nativeGun) return { ...stance(1.1), [UA]: [0, 0, -0.55 + bob], [UO]: [-0.3, 0, 0.8], [LO]: [0, 0, 0.9], Chest: [0, -0.3, -0.06], Head: [0, 0.1, -0.05] }
      if (style === 'gun') return { ...stance(1.1), [UA]: [0, 0, 1.5 + bob], [LA]: [0, 0, 0.05], [HA]: [0, 0, -1.55 - bob], [UO]: [0, 0, 1.15], [LO]: [0, 0, 0.5], Chest: [0, tw(0.14), -0.04], Head: [0, 0.15, 0] }
      if (style === 'bow') return { ...stance(1.2), [UA]: [0, 0, 1.5 + bob * 0.5], [LA]: [0, 0, 0], [HA]: [0, 0, -1.5 - bob * 0.5], [UO]: [0, 0, 1.35], [LO]: [0, 0, 1.6], Chest: [0, tw(0.22), 0], Head: [0, 0.3, 0] }
      return { ...stance(1.0), [UA]: [0, 0, 1.7 + bob], [LA]: [0, 0, 0.2], [UO]: [-0.4, 0, 0.7], [LO]: [0, 0, 0.8], Chest: [0, 0.2, -0.08], Head: [0, 0, 0.05] }
    }
    case 'crouch': {           // wind-up
      if (style === 'sword') return { ...stance(.88), [UA]: [0, 0, 1.34], [LA]: [0, 0, 0.6], [HA]: [0, 0, 0.3], Chest: [0, 0.4, 0.2], Spine: [0, 0, 0.1], [UO]: [0, 0, -0.3] }
      if (nativeGun) return { ...stance(0.9), [UA]: [0, 0, -0.5], Chest: [0, -0.25, 0.04] }
      if (style === 'gun') return { ...stance(1.0), [UA]: [0, 0, 1.52], [LA]: [0, 0, 0], [HA]: [0, 0, -1.52], [UO]: [0, 0, 1.2], [LO]: [0, 0, 0.45], Chest: [0, tw(0.16), 0.02], Head: [0, 0.2, 0.05] }
      if (style === 'bow') return { ...stance(1.3), [UA]: [0, 0, 1.52], [LA]: [0, 0, 0], [HA]: [0, 0, -1.52], [UO]: [0, 0, 1.4], [LO]: [0, 0, 2.3], Chest: [0, tw(0.26), 0.04], Head: [0, 0.35, 0] }
      return { ...stance(0.9), [UA]: [0, 0, 2.3], [LA]: [0, 0, 0.5], Chest: [0, 0.25, 0.14], [UO]: [0, 0, -0.35] }
    }
    case 'attack-melee-left': case 'attack-melee-right': case 'jump': {   // the strike
      const k = ease.out(Math.min(1, Math.max(0, t - 0.12) / 0.2))   // the blade waits up high during the dash, then cuts
      if (style === 'sword') return { UpperLegL: [0, 0, lerp(0.45, 0.8, k)], LowerLegL: [0, 0, -0.35], UpperLegR: [0, 0, lerp(-0.3, -0.55, k)], LowerLegR: [0, 0, -0.1],
        [UA]: [0, 0, lerp(1.34, 0.45, k)], [LA]: [0, 0, lerp(0.6, 0, k)], [HA]: [0, 0, lerp(0.3, -0.2, k)],
        Chest: [0, lerp(0.4, -0.5, k), lerp(0.2, -0.32, k)], Spine: [0, 0, lerp(0.1, -0.18, k)], [UO]: [0, 0, lerp(-0.3, -0.6, k)], Head: [0, 0, -0.1] }
      const kick = 0.31*recoil
      if (nativeGun) return { ...stance(0.9), [UA]: [0, 0, -0.45 + kick], [LA]: [0, 0, kick * 0.6], Chest: [0, -0.25, 0.04 + kick * 0.25], Head: [0, 0, kick * 0.2] }
      if (style === 'gun') return { ...stance(1.0), [UA]: [0, 0, 1.52 + kick], [LA]: [0, 0, kick * 0.5], [HA]: [0, 0, -1.52 - kick * 0.4], [UO]: [0, 0, 1.2 + kick * 0.6], [LO]: [0, 0, 0.45], Chest: [0, tw(0.16), 0.02 + kick * 0.3], Head: [0, 0.2, kick * 0.2] }
      if (style === 'bow') { const rel = ease.out(Math.min(1, t / 0.12))   // let go: the drawing hand flies back
        return { ...stance(1.3), [UA]: [0, 0, 1.52 + 0.12 * e(-t * 8)], [LA]: [0, 0, 0], [HA]: [0, 0, -1.52], [UO]: [0, 0, lerp(1.4, 1.0, rel)], [LO]: [0, 0, lerp(2.3, 0.7, rel)], Chest: [0, tw(0.24), 0.04], Head: [0, 0.35, 0] } }
      return { ...stance(1.1), [UA]: [0, 0, lerp(2.3, 1.25, k)], [LA]: [0, 0, lerp(0.5, 0, k)], Chest: [0, lerp(0.25, -0.2, k), lerp(0.14, -0.25, k)], [UO]: [0, 0, -0.5], Spine: [0, 0, -0.12] }
    }
    case 'hurt': case 'emote-no': { const k = e(-t * 5)
      return { Chest: [0, 0, 0.45 * k], Spine: [0, 0, 0.18 * k], Head: [0.15 * k, 0, 0.35 * k], UpperArmR: [0, 0, -0.55 * k], UpperArmL: [0, 0, -0.55 * k], LowerArmR: [0, 0, 0.5 * k], LowerArmL: [0, 0, 0.5 * k], UpperLegL: [0, 0, -0.2 * k], UpperLegR: [0, 0, 0.25 * k] } }
    case 'sprint': case 'run': case 'walk': {
      const phase=t*12, stride=s(phase), pump=tw(s(phase-.24)), bounce=s(2*phase-.6)
      return {
        UpperLegL:[0,0,.14+.82*stride], UpperLegR:[0,0,.14-.82*stride],
        LowerLegL:[0,0,-.22-1.17*Math.max(0,-s(phase-.74))], LowerLegR:[0,0,-.22-1.17*Math.max(0,s(phase-.74))],
        [UA]:[tw(-.12),0,-.18+.59*pump], [LA]:[0,0,.85+.24*pump], [HA]:[0,0,.11*tw(s(phase-.65))],
        [UO]:[tw(.12),0,-.18-.59*pump], [LO]:[0,0,.85-.24*pump], ['Hand'+O]:[0,0,-.11*tw(s(phase-.65))],
        Spine:[.043*s(phase),-.085*stride,-.16+.025*bounce],
        Chest:[-.064*s(phase-.26),.26*s(phase-.19),-.052+.032*bounce],
        Head:[.023*stride,-.13*s(phase-.32),.14-.035*bounce] } }
    case 'emote-yes': case 'positive': { const k = Math.min(1, t / 0.6)
      return { [UA]: [0, 0, 3.0 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2)], [LA]: [0, 0, 0.2], Chest: [0, 0, 0.12 * s(k * Math.PI)], Head: [0, 0, 0.15], UpperLegL: [0, 0, 0.4 * s(k * Math.PI)], LowerLegL: [0, 0, -0.7 * s(k * Math.PI)] } }
  }
  return {}
}

function enemyActions(source:GLTF,id:string){
  const clips:THREE.AnimationClip[]=[]
  const fish=id==='angler'
  const aliases=fish?{idle:'Swimming_Normal',run:'Swimming_Fast',hurt:'Swimming_Impulse',bite:'Attack',static:'Swimming_Normal'}:
    {idle:'Flying',run:'Flying',hurt:'HitRecieve',bite:'Bite_Front',static:'Flying'}
  for(const [name,alias] of Object.entries(aliases)){
    const clip=source.animations.find(c=>c.name.split('|').pop()===alias)?.clone()
    if(clip){clip.name=name;clips.push(clip)}
  }
  return clips
}

const KICK_TIMES=[.254,.518,.805]

class Actor {
  root = new THREE.Group(); mixer: THREE.AnimationMixer; clips: Record<string, THREE.AnimationClip> = {}; current?: THREE.AnimationAction
  mats: THREE.MeshStandardMaterial[] = []; home = new THREE.Vector3(); baseScale = 1; body: THREE.Object3D; dead = false
  /** a figurine without a skeleton (the anime heroines): moves as a whole, procedurally */
  statue = false; pose = 'idle'; poseT = 0
  bones: Record<string, THREE.Bone> = {}; rest: Record<string, THREE.Quaternion> = {}; cur: Record<string, E3> = {}
  style: FightStyle = 'sword'; cast: 'L' | 'R' = 'R'; native = true
  /** arms already holding something in the sculpt (a helmet, an orb, a salute): they stay as they are */
  busy: string[] = []
  /** a standing correction applied under every pose (lowers the nurse's saluting arm) */
  base: Record<string, THREE.Quaternion> = {}
  /** the base turns of a bone's ancestors: pose turns are mapped through them so they stay about the body's own axes */
  baseAnc: Record<string, THREE.Quaternion> = {}
  /** two-handed weapons: how the weapon sits in the hand (see weapons3d) and where the foe is */
  hold: 'one' | 'long' | 'bow' = 'one'
  wpn?: { holder: THREE.Object3D; built: BuiltWeapon }
  aim?: THREE.Vector3
  carried?:E3
  smgBind?:THREE.Vector3
  private smgLift=0
  private gunLift = 0
  private sag = 0
  winged=false
  private wingTime=0
  private wings?:number[]
  private flame?:THREE.MeshStandardMaterial
  private clearance=0
  setupGuest(info:FoeInfo,ground:number){
    this.winged=!!info.winged
    if(info.id==='scrap'||info.id==='seraph')this.body.children[0].name='motion'
    if(info.animated||info.id==='seraph'||info.id==='scrap')this.body.position.y=-ground
    this.clearance=this.body.position.y
    if(info.id==='seraph'||info.id==='scrap')this.body.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return
      if(info.id==='seraph'){
        const m:THREE.MeshStandardMaterial=node.material
        this.flame=m
        // Only the amber fire in the censer shines through the carved stone.
        m.emissiveMap=m.map
        m.emissive.setHex(0xffc258)
        m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            totalEmissiveRadiance*=smoothstep(.15,.43,diffuseColor.r-diffuseColor.b);
          `)
        }
      }else{
        const geo:THREE.BufferGeometry=node.geometry
        if(!geo.morphAttributes.position){
          const p=geo.getAttribute('position'),flex=new THREE.BufferAttribute(new Float32Array(p.count*3),3)
          for(let i=0;i<p.count;i++){
            const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
            const f=THREE.MathUtils.smoothstep(Math.abs(x),.105,.39)*THREE.MathUtils.smoothstep(y,.21,.38)*(1-THREE.MathUtils.smoothstep(z,-.1,.04))
            flex.setXYZ(i,-Math.sign(x)*.013*f,.055*f,.103*f)
          }
          geo.morphTargetsRelative=true;geo.morphAttributes.position=[flex]
        }
        node.updateMorphTargets()
        this.wings=node.morphTargetInfluences
      }
    })
  }
  airborne=false
  private balance=0
  private stepWidth=new THREE.Vector3()
  hitTime=-1
  private drift=0
  private drop=0
  get limp(){return Math.max(this.drop,THREE.MathUtils.smoothstep(this.sag,0,1))}
  readonly wear = { value: 0 }
  // Sample the unskinned surface so soft dust marks stay attached while running.
  enableWear() {
    this.body.traverse(o=>{
      const mesh=o as THREE.Mesh
      if(!mesh.isMesh) return
      const m=mesh.material as THREE.MeshStandardMaterial
      mesh.geometry.computeBoundingBox()
      const box=mesh.geometry.boundingBox!
      const scale=1/Math.max(.001,box.max.y-box.min.y)
      m.customProgramCacheKey=()=> 'hero-dust-v1'
      m.onBeforeCompile=shader=>{
        shader.uniforms.uWear=this.wear
        shader.uniforms.uOrigin={value:box.min}
        shader.uniforms.uSize={value:scale}
        shader.vertexShader='varying vec3 vRest; uniform vec3 uOrigin; uniform float uSize;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=(position-uOrigin)*uSize;')
        shader.fragmentShader='varying vec3 vRest; uniform float uWear;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          if(uWear>0.5){
            vec3 p=vRest;
            float dust=sin(p.x*46.+p.y*31.)+sin(p.z*54.-p.y*49.)+.48*sin(dot(p,vec3(127.,183.,-142.)));
            float mask=smoothstep(.32,1.52,dust+.36*(1.-p.y));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.226,.218),.23*mask);
          }`)
      }
    })
  }
  get rigged() { return !!this.bones.Hips }
  constructor(g: Pick<GLTF,'scene'|'animations'>, skinned: boolean, statue = false) {
    this.statue = statue
    const obj = skinned ? skClone(g.scene) : g.scene.clone(true)
    obj.traverse(o => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true; m.receiveShadow = true
        const src=m.material as THREE.MeshStandardMaterial
        // Unlit visitors need a material with a real emissive channel for hit flashes.
        const mat=src instanceof THREE.MeshBasicMaterial?
          new THREE.MeshStandardMaterial({color:src.color,map:src.map,side:src.side,roughness:.88}):src.clone()
        mat.emissive = new THREE.Color(0); m.material = mat; this.mats.push(mat)
      }
    })
    this.body = obj; this.root.add(obj)
    if (statue) obj.traverse(o => { const b = o as THREE.Bone; if (b.isBone) { this.bones[b.name] = b; this.rest[b.name] = b.quaternion.clone() } })
    this.mixer = new THREE.AnimationMixer(obj)
    for (const c of g.animations) this.clips[c.name] = c
  }
  play(name: string, opt: { loop?: boolean; fade?: number; speed?: number } = {}) {
    if (this.statue) { this.pose = name; this.poseT = 0; return ({ 'emote-yes': 0.65, positive: 0.6, 'attack-melee-left': 0.35, 'attack-melee-right': 0.4, hurt: 0.4, 'emote-no': 0.5, jump: 0.5 } as Record<string, number>)[name] ?? 0.4 }
    const clip = this.clips[name]; if (!clip) return 0
    const a = this.mixer.clipAction(clip)
    a.reset(); a.setLoop(opt.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = opt.speed || 1
    if (this.current && this.current !== a) a.crossFadeFrom(this.current, opt.fade ?? 0.12, false)
    a.play(); this.current = a
    return clip.duration / (opt.speed || 1)
  }
  update(dt: number) {
    this.mixer.update(dt)
    if(this.winged){
      const t=this.wingTime+=dt
      this.body.position.y=this.clearance+(.21+.052*Math.sin(3.1*t)+.014*Math.sin(6.2*t-.44))/this.baseScale
      if(this.wings)this.wings[0]=Math.sin(t*7.4)
      if(this.flame)this.flame.emissiveIntensity=1.36+.17*Math.sin(11*t)+.13*Math.sin(19*t)
    }
    if (!this.statue) return
    this.poseT+=dt
    // A real hit, not a block, loosens the grip. Keep it through the landing
    // and injured idle. Preparing the next answer deliberately re-grips.
    const recover=/holding|crouch|attack|melee|jump/.test(this.pose)
    const shaken=this.wear.value&&!recover
    this.drift+=dt
    const resting=this.airborne&&!recover&&!this.tuck&&!this.trail
    this.drop=THREE.MathUtils.clamp(this.drop+dt*(resting?3.3:-8.5),0,1)
    this.sag=THREE.MathUtils.clamp(this.sag+dt*(shaken?3.5:-6.6),0,1)
    const t = this.pose==='sprint' ? (this.stride+.25)*Math.PI/6 : this.poseT, b = this.body, P = Math.PI
    let y = 0, lean = 0, spin = 0, sx = 1, sy = 1, sway = 0
    switch (this.pose) {
      case 'idle': case 'static': y = 0.012 * (1 + Math.sin(t * 2.4)); sway = 0.02 * Math.sin(t * 1.3); sy = 1 + 0.008 * Math.sin(t * 2.4); break
      case 'sprint': case 'run': case 'walk': y = .034*Math.sin(t*12)**2; sway=.026*Math.sin(t*12-.3); lean = -.12; break
      case 'holding-left': y = -0.012 + 0.006 * Math.sin(t * 5); lean = -0.07; sway = 0.03 * Math.sin(t * 2); break
      case 'crouch': y = -0.03; lean = 0.1; sy = 0.95; sx = 1.03; break
      case 'attack-melee-left': { const k = Math.min(1, t / 0.32); spin = ease.out(k) * P * 2; lean = -0.22 * (1 - k); y = Math.sin(k * P) * 0.06; break }
      case 'attack-melee-right': case 'jump': { const k = Math.min(1, t / 0.4); y = Math.sin(k * P) * 0.16; lean = -0.25 * Math.sin(k * P); break }
      case 'hurt': case 'emote-no': { const k = Math.exp(-t * 7); lean = 0.28 * k; sway = 0.05 * Math.sin(t * 40) * k; break }
      case 'emote-yes': case 'positive': { const k = Math.min(1, t / 0.6); y = Math.sin(k * P) * 0.18; spin = ease.inOut(k) * P * 2; sy = 1 + 0.05 * Math.sin(k * P); break }
    }
    // Move the pelvis along the line between the feet. Pause slightly on each
    // support leg and let the shoulders follow a fraction of a beat later.
    const standing=!this.kicks&&this.hitTime<0&&!this.airborne&&!this.tuck&&!this.trail&&!this.contact&&!this.drive&&!this.sol?.progress
      && /^(idle|static|holding-left)$/.test(this.pose)
    const weight=standing?(this.pose==='holding-left'?.34:1):0
    this.balance+=(weight-this.balance)*(1-Math.exp(-dt*(weight?6:15)))
    const cycle=this.drift*1.72+.24*Math.sin(this.drift*.81)
    const shift=Math.tanh(1.46*Math.sin(cycle)) * this.balance
    if (this.rigged) {   // the skeleton carries the motion; the whole body only bobs and hops
      lean *= 0.25; if (this.pose === 'attack-melee-left' || this.wpn || this.blade) spin = 0
      const tgt = rigPose(this.pose, t, this.style, this.cast, this.native,this.recoil), fast = /attack|hurt|emote-no/.test(this.pose)
      if(this.special && /crouch|attack/.test(this.pose)){
        const k=this.pose==='crouch'?Math.min(1,t/.27):1-ease.out(Math.min(1,t/.36))
        const arm='UpperArm'+(this.cast==='R'?'L':'R')
        if(this.special==='volley'){
          tgt.Spine=[0,.18*k,-.24*k];tgt.Chest=[.08*k,-.35*k,.12*k];tgt.LowerLegR=[0,0,-1.05*k]
        }else if(this.special==='cleave'||this.special==='cross'){
          tgt.Chest=[.12*k,-.52*k,.14*k];tgt.UpperLegL=[0,0,.78*k];tgt.LowerLegL=[0,0,-.96*k]
          tgt[arm]=[.28*k,0,-.48*k]
        }else{
          tgt.Chest=[0,.27*k,.18*k];tgt[arm]=[this.cast==='R'?.42:-.42,0,2.38*k]
          tgt.Head=[0,0,.12*k];tgt.UpperLegR=[0,0,.55*k];tgt.LowerLegR=[0,0,-.93*k]
        }
      }
      if(this.cut){
        const k=THREE.MathUtils.smoothstep(this.cut.progress,0,.92)
        const low=THREE.MathUtils.smoothstep(1.05-this.cut.height,0,.52)
        const sink=k*(.38+.62*low)
        tgt.UpperLegL=[-.06,0,.55+.58*sink];tgt.LowerLegL=[0,0,-.55-.84*sink]
        tgt.UpperLegR=[.07,0,-.28+.3*sink];tgt.LowerLegR=[0,0,-.18-.9*sink]
        tgt.Chest=[0,(this.cast==='R'?1:-1)*(.18-.54*k),.08-.35*sink]
        tgt.Spine=[0,0,.07-.24*sink];tgt.Head=[0,0,.16*sink]
      }
      if(this.recoil>.001){
        const spine=tgt.Spine??(tgt.Spine=[0,0,0])
        spine[2]+=.126*this.recoil
        const chest=tgt.Chest??(tgt.Chest=[0,0,0])
        chest[1]+=(this.cast==='R'?1:-1)*.101*this.recoil
        y-=.016*this.recoil
      }
      if (this.wear.value && /idle|static|holding|run|sprint|walk/.test(this.pose)) {
        const slump = this.pose==='idle' ? 1 : .55
        if(tgt.Spine) tgt.Spine[2] -= slump*(.105+.028*Math.sin(t*4))
        if(tgt.Head) { tgt.Head[0] += .11*slump; tgt.Head[2] -= .16*slump }
        if(this.pose==='idle') y -= .012
      }
      // Counterbalance the backward impulse with the lead knee. The rear leg
      // extends first on descent and takes the weight while the other foot settles.
      if(this.tuck>0 || this.contact>0 || this.trail>0){
        const a=this.tuck, b=this.trail, c=this.contact
        tgt.UpperLegL=[-.12*a,.05*a,1.18*a+.92*c]
        tgt.LowerLegL=[0,0,-1.47*a-1.49*c]
        tgt.UpperLegR=[.12*b,-.07*b,.44*b+.73*c]
        tgt.LowerLegR=[0,0,-1.07*b-1.51*c]
        tgt.FootL=[0,0,.26*a+.42*c]
        tgt.FootR=[0,0,-.25*b+.55*c]
        tgt.Spine=[.08*b,0,.085*b-.37*c]
        tgt.Chest=[-.055*a,-.14*b,-.12*a-.16*c]
        tgt.Head=[0,.09*b,-.18*a+.15*c]
      }
      if(this.dancer){
        const ready=/holding|crouch|attack/.test(this.pose)
        const depth=ready?(this.hold==='one'?.57:1):0
        this.crouchDepth+=(depth-this.crouchDepth)*(1-Math.exp(-dt*12))
        // Two separate fabric panels trail the hips, never the opposite shin.
        const fan=.025+.18*this.crouchDepth+.31*this.contact+.14*this.trail
        const lag=this.runningPose?-.42+.074*Math.sin(12*t-.6):-.04-.16*this.crouchDepth+.038*Math.sin(t*2.7)
        tgt.SkirtL=[fan,0,lag]
        tgt.SkirtR=[-fan,0,lag-.046*Math.sin(2.7*t)]
      }
      if(this.dual){
        const low=/holding|crouch|attack/.test(this.pose)
        if(low&&this.dancer){
          tgt.Spine=[0,0,-.035];tgt.Chest=[0,.14,-.045];tgt.Head=[0,-.1,.12]
          tgt.UpperLegL=[-.08,0,.64];tgt.LowerLegL=[0,0,-.98]
          tgt.UpperLegR=[.1,0,.08];tgt.LowerLegR=[0,0,-.76]
        }
        // Keep the left shoulder forward without letting a special wind-up
        // rotate the stock into the chest or override the fall pose.
        if(!this.trail&&!this.contact&&!this.tuck){
          if(this.hold==='bow'){
            tgt.Chest=[0,this.fitted?.115:.36,-.045]
            tgt.Head=[0,this.fitted?-.1:-.25,.09]
          }else{
            // The torso turns with the stock. Let recoil reach the spine
            // without swinging the support shoulder across the barrel.
            const spine=tgt.Spine??(tgt.Spine=[0,0,0])
            spine[1]=0
            tgt.Chest=[0,(this.fitted?.52:this.dancer?.304:.12)*(1-this.limp),-.046+.045*this.recoil]
            tgt.Head=[.026,.155,-.09+.13*this.limp]
          }
        }
        // Start IK in bind space every frame. Never blend aiming angles twice.
        for(const side of ['L','R'])for(const limb of ['UpperArm','LowerArm','Hand'])tgt[limb+side]=[0,0,0]
      }
      if(this.limp&&(!this.airborne||this.wear.value)&&!this.tuck&&!this.trail&&!this.contact){
        const w=this.limp
        const chest=tgt.Chest??(tgt.Chest=[0,0,0]),head=tgt.Head??(tgt.Head=[0,0,0])
        chest[0]+=(this.cast==='R'?-.108:.108)*w
        chest[2]-=.092*w
        head[0]+=.074*w
        head[2]-=.17*w
      }
      if(this.drive>0&&!this.airborne){
        // Keep attack and recoil on the upper body while the legs follow
        // distance travelled, including the final foot plant on contact.
        const u=(this.stride+.25)*Math.PI/6,run=rigPose('sprint',u,this.style,this.cast,this.native,0)
        for(const limb of ['UpperLegL','LowerLegL','UpperLegR','LowerLegR']){
          const from=tgt[limb]??[0,0,0]
          tgt[limb]=run[limb].map((x,i)=>lerp(from[i],x,this.drive)) as E3
        }
        const spine=tgt.Spine??(tgt.Spine=[0,0,0])
        spine[0]+=.046*this.drive*Math.sin(u*12)
        spine[2]-=.12*this.drive
        if(!this.dual)spine[1]+=.10*this.drive*Math.sin(u*12-.4)
      }
      if (this.blade) {
        for(const limb of ['UpperArm','LowerArm','Hand'])tgt[limb+this.cast]=[0,0,0]
      }
      for (const side of this.busy) for (const n of ['Shoulder', 'UpperArm', 'LowerArm', 'Hand']) delete tgt[n + side]
      if(this.carried&&this.busy.length){
        const limb=this.busy[0]
        tgt['UpperArm'+limb]=this.carried.map(theta=>theta*this.limp) as E3
        tgt['LowerArm'+limb]=[0,0,-.14*this.limp]
      }
      if(this.dealer){
        // The entire fan is rigged to the raised wrist. Keep its silhouette during a cast.
        const deal=this.native&&this.pose.startsWith('attack')?Math.sin(Math.PI*Math.min(1,t/.42)):0
        const ready=this.pose==='holding-left'||this.pose==='crouch'
        tgt.UpperArmR=[-.06-.18*this.limp,.07,.19+.19*deal+(ready?.12:0)-.46*this.limp]
        tgt.LowerArmR=[.018,.06,-.12-.43*deal-.035*Math.sin(t*3)-.47*this.limp]
        tgt.HandR=[.04, .08*Math.sin(t*3),-.05-.12*deal]
      }
      if(this.draped && this.style==='magic' && this.native){
        const lift=this.pose==='crouch'?1.31:this.pose==='holding-left'?.75:this.pose.startsWith('attack')?1.08:0
        if(lift) {
          tgt['UpperArm'+this.cast]=[this.cast==='R'?-.12:.12,0,lift]
          tgt['LowerArm'+this.cast]=[0,0,.24]
        }
      }
      if(this.carvedSword) {
        const wind=this.pose==='crouch',attack=this.pose.startsWith('attack')
        const sweep=attack?1-ease.inOut(Math.min(1,t/.36)):wind?ease.inOut(Math.min(1,t/.26)):0
        tgt.UpperArmR=[-.10,0,.12+.46*sweep]
        tgt.LowerArmR=[0,0,.12+.34*sweep]
        tgt.HandR=[0,0,.10+.29*sweep]
        tgt.UpperArmL=[.13,0,-.18];tgt.LowerArmL=[0,0,.42]
      }
      if(standing){
        const hip=tgt.Hips??(tgt.Hips=[0,0,0])
        const back=tgt.Spine??(tgt.Spine=[0,0,0])
        const neck=tgt.Neck??(tgt.Neck=[0,0,0])
        hip[0]-=.036*shift
        back[0]+=.058*Math.sin(cycle-.21)*this.balance
        neck[0]-=.02*Math.sin(cycle-.35)*this.balance
      }
      if(this.airborne){
        const beat=Math.sin(this.drift*2.33-.58)
        // Keep the floating pose underneath the impulse, including the last frame.
        const rush=this.drive, knee=this.tuck, lag=this.trail
        tgt.UpperLegL=[-.074-.093*knee,.025,.24+.09*beat+.25*rush+.71*knee-.17*lag]
        tgt.LowerLegL=[0,0,-.43-.12*beat-.24*rush-.72*knee-.18*lag]
        tgt.UpperLegR=[.082+.07*lag,-.042,-.075-.04*beat-.22*rush+.53*lag]
        tgt.LowerLegR=[0,0,-.23+.085*beat-.18*rush-.68*lag]
        tgt.FootL=[0,0,-.16-.07*beat+.22*knee]
        tgt.FootR=[0,0,-.24+.04*beat-.15*lag]
        if(!this.cut)lean-=.14*rush
      }
      if(this.bones.Sash){
        const trailing=this.kicks?Math.sin(this.kicks.phase*Math.PI):0
        tgt.Sash=[-.045-.034*Math.sin(2.15*this.drift),-.12*trailing,
          -.046-.058*Math.sin(this.drift*2.7)-.46*this.drive-.18*trailing-.11*this.tuck]
      }
      if(this.hitTime>=0){
        // The belt takes the impulse first. The leading foot whips forwards,
        // both knees gather, and one leg opens early to catch the ground.
        const u=this.hitTime, s=THREE.MathUtils.smoothstep
        const lag=s(u,0,.15)*(1-s(u,.18,.53))
        const lead=s(u,.055,.35)*(1-s(u,.45,.82))
        const fold=s(u,.25,.58)*(1-s(u,.62,.97))
        const turn=s(u,0,.26)*(1-s(u,.34,.95))
        const gather=s(u,.47,.69)*(1-s(u,.69,1))
        const fade=1-s(u,.72,.99)
        const mix=(name:string,goal:E3)=>{
          const current=tgt[name]??[0,0,0]
          tgt[name]=current.map((x,i)=>lerp(x,goal[i],fade)) as E3
        }
        mix('UpperLegL',[-.14*turn,.08*turn,.19+.94*lead+1.23*fold])
        mix('LowerLegL',[0,0,-.17-.31*lag-.84*fold-.45*gather])
        mix('UpperLegR',[.16*turn,-.15*turn,.06+.57*lead+1.03*fold])
        mix('LowerLegR',[0,0,-.28-.9*lag-.49*fold+.22*gather])
        mix('FootL',[0,0,.26*lead-.16*fold])
        mix('FootR',[0,0,-.41*lag+.18*fold])
        mix('Spine',[.09*turn,-.16*turn,.18*lag-.34*fold])
        mix('Chest',[-.05*turn,.26*turn,.12*lag-.29*fold])
        mix('Head',[.08*turn,-.09*turn,.13*lag-.32*lead+.06*gather])
      }
      if(this.kicks){
        const {phase:t}=this.kicks
        const pulse=(p:number)=>THREE.MathUtils.smoothstep(t,p-.18,p-.064)*(1-THREE.MathUtils.smoothstep(t,p+.025,p+.19))
        const left=pulse(KICK_TIMES[0])+pulse(KICK_TIMES[2]),right=pulse(KICK_TIMES[1])
        const tilt=left-right,air=Math.sin(t*Math.PI)
        tgt.Spine=[-.042*tilt,.20*tilt,.21*air]
        tgt.Chest=[.06*tilt,-.36*tilt,.072*air]
        tgt.Head=[0,.14*tilt,-.24*air]
        tgt.UpperLegL=[-.074,.1*air,1.35*left+.31*air-.13*right]
        tgt.LowerLegL=[0,0,-.96*air-.67*left]
        tgt.UpperLegR=[.082,-.10*air,1.36*right+.24*air-.22*left]
        tgt.LowerLegR=[0,0,-1.02*air-.62*right]
        tgt.FootL=[0,0,-.21*air+.41*left]
        tgt.FootR=[0,0,-.21*air+.41*right]
        lean=.04*air;sy=sx=1
      }
      const k = 1-Math.exp(-dt*(this.kicks?33:this.contact?35:fast?30:this.runningPose?19:10)), q = new THREE.Quaternion(), eu = new THREE.Euler()
      for (const n of new Set([...Object.keys(tgt), ...Object.keys(this.cur), ...Object.keys(this.base)])) {
        const bone = this.bones[n]; if (!bone) continue
        const c = this.cur[n] || [0, 0, 0], g = tgt[n] || [0, 0, 0]
        for (let i = 0; i < 3; i++) c[i] = lerp(c[i], g[i], k)
        this.cur[n] = c; q.setFromEuler(eu.set(c[0], c[1], c[2]))
        const anc = this.baseAnc[n]; if (anc) q.premultiply(anc.clone().invert()).multiply(anc)
        bone.quaternion.copy(this.rest[n]).multiply(q); if (this.base[n]) bone.quaternion.multiply(this.base[n])
      }
    }
    if(this.pose==='sprint'&&this.rigged)y=-.068+.029*Math.cos((this.stride+.044)*4*P)
    if(this.dual){
      // A non-uniform parent scale distorts the entire IK chain when crouching.
      sx=sy=1
      const k=1-Math.exp(-dt*23)
      this.carryY+=(y-this.carryY)*k
      this.carryLean+=(lean-this.carryLean)*k
      y=this.carryY
      lean=this.carryLean
    }
    b.position.set(-.022*this.recoil, y, 0); b.rotation.set(sway, spin+(this.dual?.turn??0), lean); b.scale.set(sx, sy, sx)
    if(this.dancer && !this.contact && !this.trail && !this.tuck && /idle|static|holding|crouch|attack-melee-left/.test(this.pose)){
      const depth=this.crouchDepth
      b.position.y=-.005-.074*depth-.01*this.recoil
      b.scale.setScalar(1)
    }
    const pace=this.pose==='sprint'?1:this.drive
    const support=this.fitted||this.dancer||this.boots||standing
    const landing=this.floorBlend>0 && this.contact>0 && !this.trail && this.tuck<.04
    if(!this.kicks&&!this.airborne&&this.rigged && (landing || ((pace>0||support) && !this.trail && !this.contact && !this.tuck &&
      (pace>0||/idle|static|holding|crouch|attack|emote-no/.test(this.pose)))) && !this.sol?.progress){
      // Inhale through the spine instead of lifting both shoes off the floor.
      if(landing)b.position.y=-.014-.155*this.contact
      else if(support&&!this.dancer)b.position.y=-.014-.04*this.stance-.007*this.recoil
      b.position.y=lerp(b.position.y,-.072+.019*Math.cos((this.stride+.044)*4*P),pace)
      b.scale.setScalar(1)
      if(standing){
        b.position.addScaledVector(this.stepWidth,shift)
        b.position.y-=.006*this.balance*(1-Math.abs(shift))
        if(this.dancer)b.position.y-=.012*this.balance
      }
      this.plantFeet(dt,pace)
    }
    this.sol?.update(dt,b,this.pose,this.native,this.cast,!!this.dual)
    if(this.dual){
      this.dual.update(this.root,this.bones,this.aim,dt,/holding|crouch|attack|melee|jump/.test(this.pose),
        this.runningPose,this.recoil,this.tuck,this.trail,this.limp,(s,target,pole)=>this.reach(s,target,pole,1))
    }else if (this.rigged && this.wpn && this.style === 'gun') this.sidearm(dt,t)
    this.recoil*=Math.exp(-dt*12)
    if(this.rigged && (this.blade||this.carvedSword)) this.guard(dt,t)
    if(!this.airborne&&this.rigged && this.floorBlend>0 && this.bones.FootL && this.bones.FootR){
      const foot=Math.min(this.bonePos('FootL').y,this.bonePos('FootR').y)-(this.ankleHeight??.054)*this.baseScale
      this.root.position.y+=(this.root.position.y-foot)*this.floorBlend
    }
    if(this.rigged&&!this.dual&&!(this.sol&&this.native))this.keepHandsInFront(t)
    if(!this.dual&&this.aim&&!this.limp&&(this.style==='gun'||this.style==='magic')){
      const frame=this.wpn?.holder??this.blade
      if(frame)this.alignEmitter(frame,this.aim,this.style==='gun'?this.gunLift:this.raised)
    }
    if(this.smgBind)this.sculptedGun(dt,t)
    for (const [k,grip] of Object.entries(this.grips)) {
      const active=!!(this.wpn||this.blade)
      grip.close(active && k===this.cast ? .94 : 0)
    }
  }

  // A wind-up tween can move the wrist between the last draw and launch.
  sightAtRelease(mark:THREE.Vector3){
    const frame=this.wpn?.holder??this.blade
    if(!this.dual&&frame&&(this.style==='gun'||this.style==='magic'))this.alignEmitter(frame,mark,1)
  }
  // The barrel or spell emitter can be offset from the palm. Rotate about
  // the *final* grip, with no translation of the hand after collision checks.
  private alignEmitter(frame:THREE.Object3D,mark:THREE.Vector3,lift:number){
    const blend=THREE.MathUtils.smoothstep(lift,.08,.91)
    if(!blend||!frame.parent||!frame.children[0])return
    const rig=frame.parent
    const target=mark.clone()
    if(this.style==='gun'&&this.recoil>0){
      const origin=frame.getWorldPosition(new THREE.Vector3())
      const side=new THREE.Vector3().crossVectors(target.clone().sub(origin),new THREE.Vector3(0,1,0)).normalize()
      target.sub(origin).applyAxisAngle(side,.21*this.recoil).add(origin)
    }
    // Solve in parent space: wind-up and impact squash can scale the axes differently.
    const ray=rig.worldToLocal(target).sub(frame.position)
    const axis=new THREE.Vector3(0,1,0).applyQuaternion(frame.children[0].quaternion).applyQuaternion(frame.quaternion)
    const offset=this.emitter?rig.worldToLocal(this.emitter.getWorldPosition(new THREE.Vector3())).sub(frame.position):new THREE.Vector3()
    offset.addScaledVector(axis,-axis.dot(offset))
    const from=offset.clone().addScaledVector(axis,Math.sqrt(Math.max(.000001,ray.lengthSq()-offset.lengthSq())))
    const correction=new THREE.Quaternion().setFromUnitVectors(from.normalize(),ray.normalize())
    frame.quaternion.slerp(correction.multiply(frame.quaternion),blend)
  }
  emitter?:THREE.Object3D
  // Use the animated shoulder plane, even when the spine turns or the actor runs backwards.
  private keepHandsInFront(t:number){
    const B=this.bones
    if(!B.Chest||!B.UpperArmL||!B.UpperArmR)return
    const scale=this.baseScale
    const up=new THREE.Vector3(0,1,0).applyQuaternion(this.root.quaternion)
    const forward=new THREE.Vector3(1,0,0).applyQuaternion(this.root.quaternion)
    const lateral=this.bonePos('UpperArmR').sub(this.bonePos('UpperArmL')).normalize()
    const chestF=new THREE.Vector3().crossVectors(up,lateral).normalize()
    if(chestF.dot(forward)<0)chestF.negate()
    const front=forward.clone().lerp(chestF,.62).normalize()
    const mid=this.bonePos('UpperArmL').lerp(this.bonePos('UpperArmR'),.5)
    const neck=this.bonePos(B.Neck?'Neck':'Head')
    const holder=this.wpn?.holder??(this.carvedSword?this.edge?.frame:this.blade)
    for(const side of ['L','R']){
      if((this.dealer||this.smgBind) && side==='R')continue
      if(this.carried&&this.busy.includes(side))continue
      const hand=B['Hand'+side],elbow=B['LowerArm'+side]
      if(!elbow||!hand)continue
      const dir=side==='R'?1:-1
      const shoulder=this.bonePos('UpperArm'+side),wrist=this.bonePos('Hand'+side)
      const length=shoulder.distanceTo(this.bonePos('LowerArm'+side))+wrist.distanceTo(this.bonePos('LowerArm'+side))
      const outside=lateral.clone().multiplyScalar(dir)
      const target=wrist.clone()
      const primary=side===this.cast, supporting=!primary&&this.hold!=='one'
      const gripping=primary&&holder
      const pose=/holding|crouch|attack|jump/.test(this.pose)
      const free=!gripping&&!supporting&&!this.busy.includes(side)
      if(free){
        const pump=this.runningPose?dir*Math.sin(t*12-.54):0
        const reach=primary&&pose
        const extend=reach?.66:pose?.48:this.runningPose?.49+.20*pump:.26+.33*this.tuck+.16*this.contact
        const drop=reach?.18:pose?.54:this.runningPose?.56-.17*pump:.90-.56*this.tuck-.23*this.contact
        target.copy(shoulder).addScaledVector(front,length*extend)
          .addScaledVector(up,-length*drop).addScaledVector(outside,length*(pose?.13:.16+.22*this.trail))
      }
      const floor=(axis:THREE.Vector3,origin:THREE.Vector3,margin:number)=>{
        const miss=margin*scale-target.clone().sub(origin).dot(axis)
        if(miss>0)target.addScaledVector(axis,miss)
      }
      const high=target.clone().sub(mid).dot(up)>-.115*scale
      floor(front,mid,high?.123:.061)
      floor(chestF,mid,high?.106:.039)
      floor(forward,mid,.037)
      if(high)floor(front,neck,.118)
      const release=this.limp
      const arc=.27*this.tuck+.16*this.trail+.22*Math.sin(release*Math.PI)
      const drift=.045*Math.sin(this.poseT*3.6+dir)+(this.runningPose?.1*dir*Math.sin(t*12-.54):0)
      if(release&&(free||gripping)){
        // Let the elbow follow the shoulder. The wrist trails the impact,
        // then the grip comes to rest beside the thigh, clear of the hip.
        const loose=shoulder.clone().addScaledVector(front,length*(.236+drift+.26*arc))
          .addScaledVector(outside,length*((gripping?.29:.20)+.55*arc))
          .addScaledVector(up,-length*((gripping?.875:.918)-.40*arc))
        target.lerp(loose,release)
      }
      if(target.distanceToSquared(wrist)<1e-8)continue
      const rotation=gripping?holder.getWorldQuaternion(new THREE.Quaternion()):null
      if(rotation&&release){
        const long=this.edge?.point.length()??this.wpn?.built.tip.position.length()??.34
        const safeDrop=Math.asin(Math.min(.96,.30/Math.max(.1,long)))
        const angle=-safeDrop+.56*arc+drift
        const away=front.clone().addScaledVector(outside,.37+arc).normalize()
        const shaft=away.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
        const dropped=weaponFrame(shaft,this.edge?.roll??this.staffRoll)
        if(!this.carvedSword)dropped.multiply(holder!.children[0].quaternion.clone().invert())
        rotation.slerp(dropped,release)
      }
      const pole=outside.clone().multiplyScalar(.69).addScaledVector(up,-.82).addScaledVector(front,-.32)
      this.reach(side,target,pole,1)
      if(gripping&&rotation&&this.carvedSword){this.edge!.orient(rotation,true);continue}
      if(gripping&&rotation)holder.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation))
    }
  }

  // This sculpt has a stockless SMG and forearm baked into HandR. Its
  // authoring origin is behind the elbow. Rotate around the actual cuff seam
  // and preserve the original rigid grip and magazine as one piece.
  private sculptedGun(dt:number,t:number){
    const B=this.bones,hand=B.HandR,arm=B.UpperArmR
    const lift=this.native&&/holding|crouch|attack/.test(this.pose)
    this.smgLift+=((lift?1:0)-this.smgLift)*(1-Math.exp(-dt*12))
    const r=this.smgLift,k=this.limp,a=this.tuck
    const pivot=new THREE.Vector3(.07,-.067,-.052)
    const rotation=(yaw:number,pitch:number)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-yaw,pitch,'YXZ'))
    const yaw=.32-.23*r+.20*k
    const pump=this.runningPose?.10*Math.sin(t*12-.54):0
    arm.quaternion.copy(rotation(yaw,-.45+.40*r-.48*k+.26*a+pump)).multiply(rotation(.89,-.14).invert())
    const aim=this.aim?this.root.worldToLocal(this.aim.clone()).sub(this.root.worldToLocal(arm.getWorldPosition(new THREE.Vector3()))):new THREE.Vector3(1,0,0)
    const angle=THREE.MathUtils.clamp(Math.atan2(aim.y,Math.hypot(aim.x,aim.z)),-1.12,.52)
    const target=rotation(.03*(1-r)+Math.atan2(aim.z,aim.x)*r+.21*k,
      -.48*(1-r)+angle*r+.17*this.recoil-.73*k+.28*a+pump)
    const world=this.root.getWorldQuaternion(new THREE.Quaternion()).multiply(target)
    hand.quaternion.copy(hand.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world))
      .multiply(rotation(.85,.31).invert())
    hand.position.copy(this.smgBind!).add(pivot).sub(pivot.applyQuaternion(hand.quaternion))
  }
  private feet:Record<string,{rest:THREE.Vector3;angle:THREE.Quaternion;toe:number;sole:number}>={}
  private stance=0
  private boots=false
  drive=0
  // Capture ankle-to-floor distance before scene scale, not a sum of bone
  // translations (several of these rigs have a scaled parent).
  bindSoles(id:string){
    const ball:Record<string,[number,number]>={
      ivory:[.0424,.0517],visor:[.083,.043],alf:[.041,.041],bentham:[.039,.039],
      mielsie:[.031,.050],ruby:[.107,.073],merc:[.070,.038],phoenix:[.056,.068]
    }
    this.boots=id in ball
    for(const side of ['L','R']){
      const foot=this.bones['Foot'+side]
      if(!foot)continue
      const rest=this.root.worldToLocal(this.bonePos('Foot'+side))
      const angle=foot.getWorldQuaternion(new THREE.Quaternion())
      // Offset from the ankle to the ball of the foot on the original soles.
      const toe=ball[id]?.[side==='L'?0:1]??.055
      const sole=this.fitted?.09781:id==='visor'?(side==='R'?.096:.103):id==='merc'?rest.y-(side==='R'?.005:.001):rest.y
      this.feet[side]={rest,angle,toe,sole}
    }
    if(this.feet.R && this.feet.L){
      this.stepWidth.copy(this.feet.R.rest).sub(this.feet.L.rest).setY(0)
      this.stepWidth.clampLength(.082,.19).multiplyScalar(.235)
    }
    const soles=Object.values(this.feet)
    if(soles.length===2)this.ankleHeight=Math.min(...soles.map(f=>f.sole))
  }
  private plantFeet(dt:number,run:number){
    const ready=/holding|crouch|attack/.test(this.pose)
    this.stance+=((ready?1:0)-this.stance)*(1-Math.exp(-dt*13))
    const depth=Math.max(this.dancer?this.crouchDepth:this.stance,this.contact)
    // The camera shows a three-quarter stance. The ground travels along
    // world X, so align the stride with that axis instead of sliding sideways.
    const yaw=this.root.rotation.y
    const track=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),
      run*(Math.round(yaw/Math.PI)*Math.PI-yaw))
    for(const side of ['L','R']){
      const foot=this.bones['Foot'+side],data=this.feet[side]
      if(!foot||!data)continue
      const {rest,angle,toe,sole}=data
      const dir=side==='L'?-1:1,phase=(this.stride+(side==='L'?0:.5))%1
      const u=Math.max(0,(phase-.41)/.59),lift=Math.sin(u*Math.PI)
      const x=1.1*(u ? -.205+.41*u*u*(3-2*u)-.062*Math.sin(2*Math.PI*u) : .205-phase)
      const stanceX=rest.x-dir*depth*(this.dancer?.111:.073)
      const z=lerp(rest.z+dir*depth*.028,dir*Math.min(.10,Math.max(.05,Math.abs(rest.z))),run)
      // Roll over the ball at toe-off. Keep its lowest point on the ground
      // through support and point the toe down as the foot meets the floor.
      const push=THREE.MathUtils.smoothstep(phase,.29,.41)*(1-THREE.MathUtils.smoothstep(u,0,.4))
      const pitch=(this.fitted?-.013:-.008)-run*(push*.29+.43*lift)
      const y=sole*Math.cos(pitch)-toe*Math.sin(pitch)+run*lift*.138
      const pivot=toe*(1-Math.cos(pitch))-sole*Math.sin(pitch)
      const offset=new THREE.Vector3(lerp(stanceX,x,run)+pivot,y,z).applyQuaternion(track)
      const q=this.root.getWorldQuaternion(new THREE.Quaternion()).multiply(track)
      this.reach(side,this.root.localToWorld(offset),new THREE.Vector3(1,.04,dir*.14).applyQuaternion(q),1,undefined,true)
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),pitch)).multiply(angle)
      this.turnWorld(foot,q.multiply(foot.getWorldQuaternion(new THREE.Quaternion()).invert()))
    }
  }
  kicks?:{phase:number;beat:number}
  extendKick(side:string,point:THREE.Vector3,amount:number){
    const hip=this.bonePos('UpperLeg'+side),ankle=this.bonePos('Foot'+side)
    const knee=this.bonePos('LowerLeg'+side),length=hip.distanceTo(knee)+knee.distanceTo(ankle)
    const delta=point.clone().sub(hip)
    const span=.979*length+(this.feet[side]?.toe??.05)*this.baseScale
    const reach=Math.sqrt(Math.max(.04,span*span-delta.y**2-delta.z**2))
    const offset=new THREE.Vector3(THREE.MathUtils.clamp(delta.x-reach,-.39,.38)*amount,0,0)
    this.root.position.add(offset)
    ankle.add(offset)
    const axis=delta.sub(offset).normalize()
    const target=point.clone().addScaledVector(axis,-(this.feet[side]?.toe??.05)*this.baseScale)
    const pole=new THREE.Vector3(.5,1,side==='L'?-.26:.26)
    this.reach(side,ankle.lerp(target,amount),pole,1,undefined,true)
  }
  private get runningPose() { return /sprint|run|walk/.test(this.pose) }
  stride=0
  recoil=0
  fire(power:number){this.recoil=Math.min(1.25,this.recoil*.55+power)}
  contact=0
  tuck=0
  trail=0
  floorBlend=0
  ankleHeight?:number
  private carryY=0
  private carryLean=0
  fitted=false
  sol?:SolDance
  dealer=false
  dancer=false
  dual?: DualGrip
  private crouchDepth=0
  draped=false
  carvedSword=false
  special=''
  pan = false
  blade?: THREE.Object3D
  jelly?:Jelly
  edge?:Edge
  cut?:MeleeCut
  followPitch=0
  followTime=1
  staffRoll=0
  grips: Record<string, NonNullable<ReturnType<typeof fitGrip>>> = {}
  private raised = 0
  private guard(dt:number,t:number) {
    const W=this.cast, other=W==='R'?'L':'R', hand=this.bones['Hand'+W]
    const holder=this.carvedSword?this.edge?.frame:this.blade
    if (!holder || !hand) return
    const attack=this.pose.startsWith('attack'),wind=this.pose==='crouch',ready=this.pose==='holding-left'
    const steady = ready || wind || attack
    this.raised += ((steady?1:0)-this.raised)*(1-Math.exp(-dt*12))
    const r=this.raised, lift=wind?ease.inOut(Math.min(1,t/.23)):0
    const cut=this.cut
    const swing=cut?THREE.MathUtils.smoothstep(cut.progress,.13,1):attack?ease.inOut(Math.min(1,t/.24)):0
    const reach=attack?Math.sin(Math.PI*Math.min(1,t/.43)):0
    this.root.updateMatrixWorld(true)
    const s=this.bonePos('UpperArm'+W), elbow=this.bonePos('LowerArm'+W)
    const len=s.distanceTo(elbow)+elbow.distanceTo(this.bonePos('Hand'+W))
    const up=new THREE.Vector3(0,1,0), f=new THREE.Vector3(1,0,0)
    if(cut)f.set(1,0,0)
    else if(this.runningPose) f.applyQuaternion(this.root.quaternion)
    else if(this.aim){f.copy(this.aim).sub(s);f.y=0;f.normalize()}
    const lateral=new THREE.Vector3().crossVectors(f,up)
    if(lateral.dot(s.clone().sub(this.bonePos('UpperArm'+other)))<0)lateral.negate()
    const raise=attack?1-swing:lift
    const pump=this.runningPose ? (W==='R'?1:-1)*Math.sin(t*12-.67) : 0
    const target=s.clone().addScaledVector(f,len*(.43+.24*r+.19*reach-.055*raise+.16*pump))
      .addScaledVector(up,len*(-.70+.32*r+.14*pump+.59*raise+.035*Math.sin(t*3)-.08*swing))
      .addScaledVector(lateral,len*(.28+.1*raise+(this.runningPose?.10:0)))
    if(this.kicks){
      target.addScaledVector(lateral,.17*len).addScaledVector(up,.34*len)
    }
    const pole=lateral.clone().multiplyScalar(.72).addScaledVector(up,-1).addScaledVector(f,-.32)

    if(cut){
      const p=THREE.MathUtils.smoothstep(cut.progress,.09,1)
      const reachHeight=THREE.MathUtils.clamp((cut.height+.12-s.y)/len,-.78,.24)
      const punch=s.clone().addScaledVector(f,len*Math.sqrt(.90-reachHeight*reachHeight))
        .addScaledVector(up,len*reachHeight).addScaledVector(lateral,len*.12)
      target.lerp(punch,p)
    }
    // Keep the wrist close to its natural forearm direction; orient the blade around the grip.
    this.followTime+=dt
    let tip=this.style==='magic'?1.24-.24*r:.29+.34*r+.78*raise-.98*swing+.13*pump+(this.pan?.12:0)+.025*Math.sin(t*3)
    if(this.kicks)tip=1.12+.32*Math.sin(this.kicks.phase*Math.PI)
    if(attack&&!cut&&this.followTime<.28){
      const q=this.followTime/.28
      tip=lerp(this.followPitch,tip,ease.inOut(q))-.18*Math.sin(Math.PI*q)
    }
    const direction=f.clone().multiplyScalar(Math.cos(tip)).addScaledVector(up,Math.sin(tip)).normalize()
    if(!cut&&this.aim&&this.style==='magic'){
      const point=this.aim.clone().sub(target).normalize()
      direction.lerp(point,THREE.MathUtils.smoothstep(r,.06,.93)).normalize()
    }
    this.reach(W,target,pole,1)
    // Keep the entire shaft clear, including the pommel. Move the arm with the grip.
    const sc=hand.getWorldScale(new THREE.Vector3()).x
    const joints=['Head','Chest','Spine','Hips','LowerLeg'+W].map(n=>this.bonePos(n))
    for(let i=0;i<2;i++) {
      const grip=holder.getWorldPosition(new THREE.Vector3())
      let push=0
      for(const [j,c] of joints.entries()) {
        const d=c.clone().sub(grip)
        const along=THREE.MathUtils.clamp(d.dot(direction),-.11*sc,.46*sc)
        const radius=([.139,.126,.112,.148,.10][j]+(this.pan && along>.06*sc?.065:.018))*sc
        push=Math.max(push,radius-d.addScaledVector(direction,-along).length())
      }
      if(push<=0) break
      target.addScaledVector(lateral,push).addScaledVector(f,push*.55)
      this.reach(W,target,pole,1)
    }
    const hq=hand.getWorldQuaternion(new THREE.Quaternion())
    const desired=weaponFrame(direction,this.edge?.roll??this.staffRoll)
    if(this.carvedSword){this.edge!.orient(desired,true);return}
    holder.quaternion.copy(hq.invert().multiply(desired).multiply(holder.children[0].quaternion.clone().invert()))
  }
  /** palm offsets, bone space */
  palmOf: Record<string, THREE.Vector3> = {}
  private sidearm(dt: number, t: number) {
    const { holder } = this.wpn!, W = this.cast, O = W === 'R' ? 'L' : 'R', B = this.bones
    if (!B['UpperArm' + W] || !B['UpperArm' + O]) return
    const aiming = /holding|crouch|attack|melee|jump/.test(this.pose)
    this.gunLift+=((aiming?1:0)-this.gunLift)*(1-Math.exp(-dt*10))
    const wr=this.gunLift
    this.root.updateMatrixWorld(true)
    const V = () => new THREE.Vector3(), wp = (n: string) => B[n].getWorldPosition(V())
    const up = new THREE.Vector3(0, 1, 0)
    const sW = wp('UpperArm' + W), sO = wp('UpperArm' + O), sc = B['Hand' + W].getWorldScale(V()).x
    const fwd = this.aim ? this.aim.clone().sub(sW) : new THREE.Vector3(1, 0, 0)
    const pitch = THREE.MathUtils.clamp(Math.atan2(fwd.y,Math.hypot(fwd.x,fwd.z)),-1.18,.68)
    fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(1, 0, 0); fwd.normalize()
    const side = sW.clone().sub(sO); side.addScaledVector(up, -side.dot(up)); side.addScaledVector(fwd, -side.dot(fwd))
    if (side.lengthSq() < 1e-8) side.crossVectors(fwd, up); side.normalize()
    const shw = Math.max(0.02, sW.distanceTo(sO))
    const inner = holder.children[0].quaternion
    const frame = (dir: THREE.Vector3) => {
      const y = dir.clone().normalize(), x = up.clone().addScaledVector(y, -up.dot(y)).normalize().negate(), z = new THREE.Vector3().crossVectors(x, y)
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    }
    const kick=this.recoil,pump=this.runningPose ? Math.sin(t*12-.67)*(W==='R'?1:-1) : 0
    const angle=pitch*wr+.21*kick-.48*(1-wr)+.13*pump
    const dir = fwd.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle))
    const armW = wp('LowerArm' + W).distanceTo(sW) + wp('Hand' + W).distanceTo(wp('LowerArm' + W)) 
    const grip = sW.clone().addScaledVector(fwd, armW * (.56+.28*wr-.14*kick+.12*pump)).addScaledVector(side, (.31-.22*wr)*shw).addScaledVector(up, (-.55*(1-wr)+.11*pump)*armW-.02*sc)
    const q=frame(dir).multiply(inner.clone().invert())
    // Re-aim from the real muzzle after the raised wrist has reached its limit.
    this.reach(W,grip,side.clone().addScaledVector(up,-.8),1,q)
    holder.quaternion.copy(B['Hand'+W].getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q))
  }
  /** a real wrist bends roughly ±40° and twists little on its own: limit a hand turn relative to the forearm */
  private wristLimit(cur: THREE.Quaternion, want: THREE.Quaternion, w: number, max = 0.7) {
    const d = cur.clone().invert().multiply(want); if (d.w < 0) { d.x = -d.x; d.y = -d.y; d.z = -d.z; d.w = -d.w }
    const ang = 2 * Math.acos(Math.min(1, d.w)), lim = Math.min(ang, max) * w
    return ang < 1e-5 ? cur.clone() : cur.clone().multiply(new THREE.Quaternion().slerp(d, lim / ang))
  }
  /** turn a bone by a world-space rotation */
  private turnWorld(b: THREE.Object3D, q: THREE.Quaternion) {
    const pw = b.parent!.getWorldQuaternion(new THREE.Quaternion()), bw = b.getWorldQuaternion(new THREE.Quaternion())
    b.quaternion.copy(pw.invert().multiply(q.clone().multiply(bw))); b.updateMatrixWorld(true)
  }
  /** two-bone IK for one arm: wrist to `target`, elbow toward `pole`, blended with the pose by `w`.
      The hand keeps following the forearm; if a turn is asked for, the wrist bends toward it only within its range. */
  private reach(side: string, target: THREE.Vector3, pole: THREE.Vector3, w: number, hand?: THREE.Quaternion, leg=false) {
    if (w < 0.001) return
    const U = this.bones[(leg?'UpperLeg':'UpperArm') + side], L = this.bones[(leg?'LowerLeg':'LowerArm') + side], H = this.bones[(leg?'Foot':'Hand') + side]
    if (!U || !L || !H) return
    const S = U.getWorldPosition(new THREE.Vector3()), E = L.getWorldPosition(new THREE.Vector3()), Wr = H.getWorldPosition(new THREE.Vector3())
    // A one-handed swing must respect the sculpt's shoulder line, including during recoil.
    // Two-handed props already constrain both wrists together in DualGrip.
    if(this.fitted&&!this.dual&&!leg&&side==='R'){
      const outside=S.clone().sub(this.bonePos('UpperArmL')).normalize()
      const up=new THREE.Vector3(0,1,0).transformDirection(this.bones.Chest.matrixWorld)
      const front=up.clone().cross(outside).normalize()
      const delta=.016*this.baseScale-target.clone().sub(S).dot(outside)
      if(delta>0)target=target.clone().addScaledVector(outside,delta)
      pole=outside.multiplyScalar(1.55).addScaledVector(up,-.46).addScaledVector(front,-.19)
    }
    const a = S.distanceTo(E), b = E.distanceTo(Wr), d = target.clone().sub(S)
    const dl = Math.min(Math.max(d.length(), Math.abs(a - b) + 1e-4), (a + b) * 0.999), dn = d.normalize()
    const x = (a * a - b * b + dl * dl) / (2 * dl), h = Math.sqrt(Math.max(0, a * a - x * x))
    const pp = pole.clone().addScaledVector(dn, -pole.dot(dn)); if (pp.lengthSq() < 1e-8) pp.copy(E).sub(S).addScaledVector(dn, -E.clone().sub(S).dot(dn)); pp.normalize()
    const Et = S.clone().addScaledVector(dn, x).addScaledVector(pp, h), Tt = S.clone().addScaledVector(dn, dl)
    const aim = (bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) => {
      const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize())
      this.turnWorld(bone, new THREE.Quaternion().slerp(q, w))
    }
    aim(U, E.clone().sub(S), Et.clone().sub(S))
    const E2 = L.getWorldPosition(new THREE.Vector3()), W2 = H.getWorldPosition(new THREE.Vector3())
    aim(L, W2.sub(E2), Tt.sub(E2))
    if (hand) {   // relative to the forearm, so the hand is not left twisted from the pose
      const lq = L.getWorldQuaternion(new THREE.Quaternion()), restRel = (this.rest[H.name] || new THREE.Quaternion()).clone()
      const natural = lq.clone().multiply(restRel)
      const cur = H.getWorldQuaternion(new THREE.Quaternion()), tgt = this.wristLimit(natural, hand, w)
      this.turnWorld(H, tgt.multiply(cur.clone().invert()))
    }
  }
  /** world position of a bone (the casting hand, the muzzle) */
  bonePos(name: string, out = new THREE.Vector3()) { const b = this.bones[name]; if (b) b.getWorldPosition(out); else out.copy(this.root.position).setY(0.8); return out }
  glow(color: number, k: number) { for (const m of this.mats) { m.emissive.setHex(color); m.emissiveIntensity = k * (this.statue ? 0.45 : 1) } }
  dispose() {
    this.sol?.dispose();this.dual?.dispose()
    if(this.wpn&&!this.dual)this.wpn.holder.traverse(o=>{
      const mesh=o as THREE.Mesh
      if(!mesh.isMesh)return
      mesh.geometry.dispose()
      for(const m of [mesh.material].flat())m.dispose()
    })
    this.mixer.stopAllAction(); this.body.traverse(o=>{const mesh=o as THREE.SkinnedMesh;if(mesh.userData.capPatch&&!mesh.userData.uniqueGrip)mesh.geometry.dispose();if(mesh.userData.uniqueGrip){mesh.geometry.dispose();mesh.skeleton.dispose()}}); for (const m of this.mats) m.dispose() }
}

const wearKey = 'dsfb-arcade:bruised:v1'
export class Stage3D {
  private wounded = false
  private markWounded(active:boolean) {
    this.wounded=active
    if(this.hero) this.hero.wear.value=Number(active)
    try { if(active) localStorage.setItem(wearKey,'1'); else localStorage.removeItem(wearKey) } catch { /* private browsing */ }
  }
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera
  private elements=new Elemental(this.scene)
  hero?: Actor; foe?: Actor; foeInfo?: FoeInfo; ready: Promise<void>
  themeId = ''; heroId = ''; weaponId = ''
  private world = new THREE.Group(); private bobbers: { o: THREE.Object3D; y: number; amp: number; ph: number }[] = []
  private water?: THREE.Mesh; private air?: { pts: THREE.Points; vel: Float32Array; kind: Air['kind'] }
  private swayers: { o: THREE.Object3D; ph: number }[] = []
  private fogTarget = new THREE.Color(0x14121c); private themeFog = new THREE.Color(0x14121c); private moodBoss = new THREE.Color(0x3a0a12)
  private shieldMesh?: THREE.Mesh; private shieldN = 0; private shieldPulse = 0
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight
  private clock = new THREE.Clock(); private raf = 0; private shakeT = 0; private shakeDur = 0; private shakeAmp = 0; private shakeDir = 1
  private camBase = new THREE.Vector3(0.2, 2.6, 6.2); private fovBase = 32; private punchT = 0
  /** cinematic close-up during a fight move (0 = normal view, 1 = close on both fighters) */
  private zoom = 0; private zoomTo = 0
  private sparks=new ImpactSparks(this.scene)
  private rings:{m:THREE.Mesh<THREE.TorusGeometry,THREE.MeshBasicMaterial>,age:number}[]=[]
  private glowProgram=this.glowMat(0xffffff,0)
  private lootProgram=new THREE.MeshBasicMaterial({depthWrite:false,colorWrite:false})
  private ringGeometry=new THREE.TorusGeometry(.23,.009,6,56)
  private accent: THREE.PointLight; private accentBase = 10; private flicker = false; private bossLight: THREE.PointLight; private warn = false; private visible = true
  private run = 0; private spawnToken = 0; private themeToken = 0; private heroToken = 0; private lastTier: Tier = 1
  lite = false
  private scroll = 0; private running = false; private pending = 0; private heroInFlight = false
  /** total distance run this session (shown as metres in the arena) */
  dist = 0
  private armL?: THREE.Object3D; private torso?: THREE.Object3D; private weapon?: THREE.Object3D
  private readyK = 0; private readyTarget = 0
  cue: (k: 'whoosh' | 'impact' | 'crit' | 'heavy' | 'boom' | 'hit' | 'ko' | 'hurt' | 'loot' | 'blocked' | 'coin' | 'revive' | 'ready' | 'run' | 'step' | 'retreat') => void = () => {}
  onFade: (hidden: boolean) => void = () => {}
  /** the player's own view: drag to orbit, wheel / pinch to zoom, double-click to reset */
  orbit = { yaw: 0, pitch: 0, dist: 1 }
  private orbitTo = { yaw: 0, pitch: 0, dist: 1 }
  private orbitOff?: () => void
  resetView() { this.orbitTo = { yaw: 0, pitch: 0, dist: 1 } }
  private bindOrbit(el: HTMLCanvasElement) {
    const pts = new Map<number, { x: number; y: number }>(); let pinch = 0
    const clamp = () => { const o = this.orbitTo; o.yaw = Math.max(-2.6, Math.min(2.6, o.yaw)); o.pitch = Math.max(-0.35, Math.min(0.9, o.pitch)); o.dist = Math.max(0.35, Math.min(1.8, o.dist)) }
    const span = () => { const [a, b] = [...pts.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
    const down = (e: PointerEvent) => { el.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) pinch = span() }
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId); if (!p) return
      if (pts.size === 1) { this.orbitTo.yaw -= (e.clientX - p.x) * 0.008; this.orbitTo.pitch += (e.clientY - p.y) * 0.006 }
      p.x = e.clientX; p.y = e.clientY
      if (pts.size === 2) { const d = span(); if (pinch && d) this.orbitTo.dist *= pinch / d; pinch = d }
      clamp()
    }
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0 }
    const wheel = (e: WheelEvent) => { e.preventDefault(); this.orbitTo.dist *= Math.exp(e.deltaY * 0.0012); clamp() }
    const dbl = () => this.resetView()
    el.style.touchAction = 'none'; el.style.cursor = 'grab'
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('dblclick', dbl)
    this.orbitOff = () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); el.removeEventListener('dblclick', dbl) }
  }

  constructor(canvas: HTMLCanvasElement, opts: { theme: string; hero: string; weapon: string }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.bindOrbit(canvas)
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.camera = new THREE.PerspectiveCamera(this.fovBase, 2, 0.1, 60)
    this.scene.fog = new THREE.Fog(0x14121c, 9, 18)
    this.hemi = new THREE.HemisphereLight(0xcfd8ff, 0x2a2233, 1.25); this.scene.add(this.hemi)
    const fill=new THREE.DirectionalLight(0xfff3e8,.92)
    fill.position.set(-2,1.8,4);this.scene.add(fill)
    const rim=new THREE.DirectionalLight(0xdce9ff,.65)
    rim.position.set(1,2,-3);this.scene.add(rim)
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.sun.position.set(2.5, 6, 4); this.sun.castShadow = true
    this.sun.shadow.mapSize.set(768, 768); Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 4, bottom: -4 }); this.sun.shadow.bias = -0.0015; this.scene.add(this.sun)
    this.accent = new THREE.PointLight(0xffa24a, 10, 7, 1.6); this.scene.add(this.accent)
    this.bossLight = new THREE.PointLight(0xff2a3a, 0, 5, 1.5); this.bossLight.position.set(1.8, 1.4, 0.8); this.scene.add(this.bossLight)
    this.scene.add(this.world)
    this.ready = Promise.all([this.setTheme(opts.theme, true), this.setHero(opts.hero, opts.weapon)]).then(() => undefined)
    void this.ready.then(()=>{if(this.visible)this.warm()}).catch(()=>undefined)
    this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop)
    ;(window as unknown as { __stage?: Stage3D }).__stage = this
  }

  /* ---------- scene building ---------- */
  private async place(p: Prop, into: THREE.Group, opt: { center?: boolean; dark?: boolean; far?: boolean } = {}) {
    const list = Array.isArray(p.m) ? p.m : [p.m]
    const gs = await Promise.all(list.map(load))
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); let y = 0
    for (const m of gs) { const o = m.scene.clone(true); o.position.y = y; inner.add(o); const b = boxOf(o); y = b.max.y }
    if (opt.center) { const b = boxOf(inner); inner.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2) }
    const b = boxOf(g), hh = b.max.y - Math.min(0, b.min.y)
    // scattered items: size by their largest side, so wide flat pieces (slabs, logs) don't blow up
    const size = opt.center ? Math.max(hh, (b.max.x - b.min.x) * 0.8, (b.max.z - b.min.z) * 0.8) : hh
    const s = p.s ?? (p.h ? p.h / Math.max(0.01, size) : 1)
    g.scale.setScalar(s); g.rotation.y = p.ry || 0; g.position.set(p.x, p.y || 0, p.z)
    if (opt.far) g.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = false } })
    else shadowy(g)
    if (opt.dark) g.traverse(c => { // foreground: dark, out-of-focus silhouettes that frame the shot
      const m = c as THREE.Mesh
      if (m.isMesh) { const mats = (Array.isArray(m.material) ? m.material : [m.material]).map(x => { const k = (x as THREE.MeshStandardMaterial).clone(); k.color?.multiplyScalar(0.22); if (k.map) k.map = null; return k }); m.material = Array.isArray(m.material) ? mats : mats[0]; m.userData.ownMaterial=true;m.castShadow = false }
    })
    g.userData.blocker=size*s>.46;g.userData.tile=!opt.dark
    into.add(g)
    if (p.bob) this.bobbers.push({ o: g, y: p.y || 0, amp: p.bob, ph: Math.random() * 6 })
    if (list.some(m => /banner|flag/.test(m))) this.swayers.push({ o: g, ph: Math.random() * 6 })
  }
  /** Random, uneven scatter for one depth layer. Keeps the centre lane and the fighters' feet clear, and keeps items apart. */
  private scatter(L: Scatter | undefined, w: THREE.Group, jobs: Promise<unknown>[], used: [number, number, number][], kind: 'mid' | 'fore' | 'far', indoor: boolean) {
    if (!L) return
    const span = kind === 'far' ? 4 : (RUN_LEN + 6) / 12   // the layer densities were written for a 12-unit-wide stage
    const n = Math.round((this.lite ? Math.ceil(L.n / 2) : L.n) * span)
    for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) {
      let x: number, z: number
      if (kind === 'far') { x = -11 + Math.random() * (RUN_LEN + 22); z = -5.5 - Math.random() * 5 }
      else if (kind === 'fore') { x = -4.2 + Math.random() * (RUN_LEN + 8); if (Math.abs(x) < 2.6) continue; z = 2.1 + Math.random() * 0.6 }
      else { x = -6 + Math.random() * (RUN_LEN + 12); z = (indoor ? -2.15 : -2.3) + Math.random() * 4.3 }
      if (kind === 'mid' && LANE(z)) continue       // the running lane, hero and monster
      const h = Math.min(kind === 'fore' ? 0.32 : 99, L.h[0] + Math.random() * (L.h[1] - L.h[0])), r = kind === 'far' ? 1.1 : 0.22 + h * 0.22
      if (!used.every(([a, b, rr]) => (a - x) ** 2 + (b - z) ** 2 > (r + rr) ** 2)) continue
      used.push([x, z, r]); i++
      const m = L.m[Math.floor(Math.random() * L.m.length)]
      jobs.push(this.place({ m, x, z, h, ry: Math.random() * Math.PI * 2, y: kind === 'far' ? -0.1 : -Math.random() * 0.03 }, w, { center: true, dark: kind === 'fore', far: kind === 'far' }).catch(() => undefined))
    }
  }
  private async buildWorld(t: Theme) {
    const w = new THREE.Group(), jobs: Promise<unknown>[] = []
    // floor: one tile per cell, scaled to 1×1, tops at y = 0
    const cells: [number, number, string][] = []
    for (let z = -2; z <= 4; z++) {
      const row = t.floor.rows && z in t.floor.rows ? t.floor.rows[z] : t.floor.m
      if (!row) continue
      for (let x = -11; x <= RUN_LEN + 11; x++) { const m = row[Math.floor(hash(x, z) * row.length)]; if (m) cells.push([x, z, m]) }
    }
    const uniq = [...new Set(cells.map(c => c[2]))]
    const gl = Object.fromEntries(await Promise.all(uniq.map(async m => [m, await load(m)] as const)))
    for (const [x, z, m] of cells) {
      const o = gl[m].scene.clone(true), b = boxOf(o), s = 1 / Math.max(0.01, b.max.x - b.min.x)
      o.scale.setScalar(s); o.position.set(x, -b.max.y * s, z)
      o.traverse(c => { const mm = c as THREE.Mesh; if (mm.isMesh) mm.receiveShadow = true }); o.userData.tile=true;w.add(o)
    }
    // back row
    for (const bk of t.back || []) {
      const z0 = bk.z ?? -2.5
      if (bk.mode === 'scatter') {
        for (let x = -11.5, i = 0; x <= RUN_LEN + 11.5; x += bk.step || 0.9, i++) {
          const m = bk.m[Math.floor(hash(i, 3) * bk.m.length)]
          jobs.push(this.place({ m, x: x + (hash(i, 7) - 0.5) * 0.4, z: z0 + (hash(i, 9) - 0.5) * 0.6, h: (bk.h || 1.8) * (0.8 + hash(i, 11) * 0.4), ry: hash(i, 13) * 6 }, w))
        }
      } else {
        const samples = await Promise.all(bk.m.map(load))
        let x = -11.5, i = 0
        while (x < RUN_LEN + 11.6) {
          const k = Math.floor(hash(i, 5) * bk.m.length), o = samples[k].scene.clone(true), b = boxOf(o)
          const wdt = Math.max(0.01, b.max.x - b.min.x), s = bk.s ?? (bk.mode === 'tile' ? 1 / wdt : (bk.h || 1.4) / Math.max(0.01, b.max.y - b.min.y))
          o.scale.setScalar(s); o.rotation.y = bk.ry || 0; o.position.set(x + wdt * s / 2, bk.mode === 'tile' ? -0.2 * s : 0, z0); o.userData.tile=true;w.add(shadowy(o))
          if (bk.mode === 'tile') { const o2 = o.clone(true); o2.position.z = z0 - 1; o2.rotation.y = Math.PI; w.add(o2) }
          x += wdt * s; i++
        }
      }
    }
    if (t.water) {
      const geo = new THREE.PlaneGeometry(RUN_LEN + 150, 150, 128, 72); geo.rotateX(-Math.PI / 2)
      const wm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: t.water, roughness: 0.25, metalness: 0.1, flatShading: true }))
      wm.position.set(RUN_LEN / 2, -0.22, -6); wm.receiveShadow = true; wm.userData.water = true; w.add(wm)
    }
    const used: [number, number, number][] = []
    for (let k = 0; k * SEG < RUN_LEN + SEG; k++) for (const p0 of t.props) {
      const flip = k % 2 === 1, x = k * SEG + (flip ? -p0.x : p0.x) + (k ? (hash(k, p0.x) - 0.5) * 0.8 : 0)
      let z = p0.z
      if (LANE(z) && Math.abs(p0.x) < 9) z = z < 0.6 ? -1.45 - hash(k, p0.z) * 0.4 : 2.0   // nothing in the running lane
      const p = { ...p0, x, z, ry: (p0.ry || 0) * (flip ? -1 : 1) }
      if (k && p0.x === 0) continue
      jobs.push(this.place(p, w)); used.push([x, z, 0.5])
    }
    const indoor = !!t.back?.some(b => b.mode === 'wall')
    if (t.id !== 'snow') this.scatter(t.mid, w, jobs, used, 'mid', indoor)
    if (t.id !== 'snow') this.scatter(t.fore, w, jobs, used, 'fore', indoor)
    if (!indoor && t.id !== 'snow') this.scatter(t.far, w, jobs, used, 'far', indoor)
    // Carry the terrain past the furthest visible point, including reverse orbits.
    if (!t.ground && !t.water) {
      const mat=new THREE.MeshStandardMaterial({color:t.id==='snow'?0xc5ddf3:t.fog,roughness:1})
      const base=new THREE.Mesh(new THREE.PlaneGeometry(RUN_LEN+150,150),mat)
      base.rotation.x=-Math.PI/2;base.position.set(RUN_LEN/2,-.08,0);base.userData.trailMaterial=mat;w.add(base)
    }
    if (t.ground) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(RUN_LEN + 150, 150), new THREE.MeshStandardMaterial({ color: t.ground, roughness: 1 }))
      g.rotation.x = -Math.PI / 2; g.position.set(RUN_LEN / 2, -0.01, -1); g.receiveShadow = true;g.userData.ownMaterial=true; w.add(g)
    }
    scenery(t.id, w, BASE, this.lite)
    // Two bands of instanced scenery surround the playable strip. Keep the centre clear.
    const snowy=t.id==='snow',nature=!!t.ground||snowy
    const count=this.lite?152:316, m=new THREE.Matrix4()
    const bank=new THREE.InstancedMesh(nature?new THREE.ConeGeometry(1,1,7):new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),count)
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, x=-21+(RUN_LEN+42)*hash(i,8)
      const z=side*(8+9*hash(i,12)),h=1.6+4.4*hash(i,1)
      m.makeScale(nature?1.8:3.3,h,nature?1.8:2.8).setPosition(x,h*.5-.3,z)
      bank.setMatrixAt(i,m)
      const color=nature?new THREE.Color(snowy?0x91bdcb:0x366e58):new THREE.Color(t.fog)
      bank.setColorAt(i,color.lerp(new THREE.Color(t.hemi[0]),hash(i,41)*.32))
    }
    bank.userData.flowers=true;w.add(bank)
    const hills=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7),new THREE.MeshLambertMaterial(),80)
    for(let i=0;i<80;i++){
      const a=i*2.39996,r=10+hash(i,8)*5,h=2.8+hash(i,92)*5
      hills.setMatrixAt(i,m.makeScale(2.6,h,2.4).setPosition(Math.cos(a)*r,h*.5-.8,Math.sin(a)*r))
      hills.setColorAt(i,new THREE.Color(t.fog).lerp(new THREE.Color(nature?0x638976:0x858aa2),hash(i,33)*.65))
    }
    hills.userData.flowers=true;hills.userData.horizon=true;w.add(hills)
    await Promise.all(jobs)
    batchWorld(w,new Set([...this.bobbers,...this.swayers].map(x=>x.o)))
    for(const item of [...w.children]){
      if(item.userData.flowers&&!item.userData.horizon&&(item as THREE.InstancedMesh).count>240)
        splitVerge(w,item as THREE.InstancedMesh)
    }
    return w
  }
  private applyLook(t: Theme) {
    const fog = this.scene.fog as THREE.Fog; this.themeFog.setHex(t.fog).lerp(new THREE.Color(t.id==='pines'?0xffddbc:0xc2e3ff),.52)
    fog.color.copy(this.themeFog);this.scene.background=fog.color
    this.fogTarget.copy(this.themeFog); this.moodBoss.setHex(t.mood?.boss ?? 0x3a0a12)
    fog.far = t.far ? 22 : 18; fog.near=7
    const white=new THREE.Color(0xfffaf4)
    this.hemi.color.setHex(t.hemi[0]).lerp(white,.42)
    this.hemi.groundColor.setHex(t.hemi[1]).lerp(white,.25)
    this.hemi.intensity=Math.max(1.65,t.hemi[2]*1.12)
    this.sun.color.setHex(t.sun[0]); this.sun.intensity = Math.max(1.65,t.sun[1]*1.08)
    this.accent.color.setHex(t.accent.color); this.accentBase = t.accent.power; this.accent.intensity = t.accent.power
    this.accent.position.set(...t.accent.pos); this.flicker = !!t.accent.flicker
    this.water = undefined
    this.world.traverse(o => { if (o.userData.water) this.water = o as THREE.Mesh })
    if (this.air) { this.scene.remove(this.air.pts); this.air.pts.geometry.dispose(); (this.air.pts.material as THREE.Material).dispose(); this.air = undefined }
    const air = t.air || (t.snow ? { kind: 'snow', color: 0xffffff, n: 260 } as Air : undefined)
    if (air) {
      const n = this.lite ? Math.ceil(air.n / 3) : air.n, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 14; pos[i * 3 + 1] = Math.random() * 4.5; pos[i * 3 + 2] = -3 + Math.random() * 6.5
        const k = air.kind
        vel[i * 3] = (Math.random() - 0.5) * (k === 'embers' ? 0.25 : 0.12)
        vel[i * 3 + 1] = k === 'snow' ? -(0.35 + Math.random() * 0.3) : k === 'embers' ? 0.3 + Math.random() * 0.45 : k === 'pollen' ? 0.02 + Math.random() * 0.05 : (Math.random() - 0.5) * 0.06
        vel[i * 3 + 2] = (Math.random() - 0.5) * 0.08
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      const glow = air.kind === 'embers' || air.kind === 'sparkle'
      const size = air.kind === 'snow' ? 0.06 : air.kind === 'embers' ? 0.055 : air.kind === 'pollen' ? 0.045 : 0.035
      const mat = new THREE.PointsMaterial({ color: air.color, size, transparent: true, opacity: air.kind === 'dust' ? 0.45 : 0.85, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending })
      this.air = { pts: new THREE.Points(geo, mat), vel, kind: air.kind }; this.scene.add(this.air.pts)
    }
  }
  /** Swap the scenery. Loads first, then fades out, swaps, and fades back in. */
  async setTheme(id: string, first = false) {
    const t = THEME_BY_ID[id] || THEME_BY_ID.dungeon
    if (t.id === this.themeId) return
    const token = ++this.themeToken; this.themeId = t.id
    const oldBob = this.bobbers; this.bobbers = []; const oldSway = this.swayers; this.swayers = []
    const w = await this.buildWorld(t)
    if (token !== this.themeToken) { this.disposeTree(w); this.swayers = oldSway; return }
    if (!first && !this.lite) { this.onFade(true); await sleep(230) }
    this.scene.remove(this.world); this.disposeTree(this.world); void oldBob
    this.world = w; this.scene.add(w); this.applyLook(t); this.scroll = 0; w.position.x = 0
    if (!first) this.onFade(false)
  }
  private disposeTree(o:THREE.Object3D){
    const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>()
    o.traverse(c=>{
      const m=c as THREE.Mesh
      if(c.userData.trailMaterial)materials.add(c.userData.trailMaterial)
      if((m as THREE.InstancedMesh).isInstancedMesh)(m as THREE.InstancedMesh).dispose()
      if(c.userData.flies||c.userData.flowers||c.userData.water||c.userData.ownMaterial)
        for(const mat of [m.material].flat())materials.add(mat)
      if(m.isMesh)geometry.add(m.geometry)
    })
    for(const g of geometry)g.dispose()
    for(const m of materials)m.dispose()
  }

  private sky?:SkyRig
  private skyToken=0
  async setArmor(enabled:boolean){
    const token=++this.skyToken
    if(!enabled){
      if(this.sky){
        if(this.hero){this.hero.airborne=false;this.scene.add(this.hero.root)}
        this.sky.dispose();this.sky=undefined
      }
      return
    }
    if(this.sky)return
    try{
      const model=await load('relics:skywing')
      if(token!==this.skyToken)return
      this.sky=new SkyRig(model.scene)
      if(this.hero)this.mountFlight(this.hero)
    }catch(error){console.warn('Flight accessory unavailable',error)}
  }
  private mountFlight(a:Actor){
    if(!this.sky)return
    a.airborne=true
    this.sky.mount(a.root,this.scene)
    this.sky.follow(a.root,a.body,a.bones,false,this.lite)
  }
  private colors:Record<string,string>={}
  private finish=new WeaponFinish()
  private finishId=''
  setWeaponColors(colors?:Record<string,string>){
    this.colors=colors??{}
    this.finish.apply(this.weapon,this.colors[this.finishId])
  }
  async setHero(heroId: string, weaponId: string) {
    const h = HERO_BY_ID[heroId] || HEROES[0], selected = WEAPON_BY_ID[weaponId] || WEAPON_BY_ID.sword
    const wp0 = selected.kind !== 'own' ? selected : h.id === 'visor' ? WEAPON_BY_ID.stm556 : h.id === 'ivory' ? WEAPON_BY_ID.eclipse : selected

    // block figures can only swing the melee models; the heroines can use anything
    let wp = !h.statue && wp0.kind !== 'melee' ? WEAPON_BY_ID.sword : wp0
    // "自带" for a sword heroine means her usual short sword
    if (!canHold(h, wp)) wp = WEAPON_BY_ID.own   // both hands needed, but one is busy
    const wm = h.id==='merc' && wp.kind==='own' ? wp : wp.kind === 'own' && (h.style || 'sword') === 'sword' ? WEAPON_BY_ID.sword : wp
    const token = ++this.heroToken
    if(h.id===this.heroId&&wp.id===this.weaponId)return
    const [g, wg] = await Promise.all([load(h.m), wm.m ? load(wm.m) : Promise.resolve(null)])
    // Load in parallel, then release the old rig only after its current move.
    while(this.hero && (this.inCombat||this.running) && token===this.heroToken)await sleep(42)
    if (token !== this.heroToken) return
    this.finish.clear()
    this.heroId = h.id; this.weaponId = wp.id
    const a = new Actor(g, true, !!h.statue)
    if(!this.hero) { try { this.wounded=localStorage.getItem(wearKey)==='1' } catch { /* memory only */ } }
    a.enableWear()
    a.wear.value=Number(this.wounded)
    a.draped=['summer','queen','merc','ruby','ravenyth'].includes(h.id)
    a.dealer=h.id==='bunny'
    a.carried=({sorceress:[.17,-.11,-.68],snowqueen:[-.16,.10,-.27],neon:[.13,-.04,-.23]} as Record<string,E3>)[h.id]
    a.fitted=h.id==='ivory'
    a.dancer=h.id==='phoenix'
    // Preserve the actual offset from the ankle pivot to the sole on fitted heels and boots.
    if(a.rigged)a.bindSoles(h.id)
    a.carvedSword=h.id==='merc' && wp.kind==='own'
    a.staffRoll=wm.id==='eclipse'?Math.PI/2:0
    if(h.id==='alf' && wp.kind==='own') wp=WEAPON_BY_ID.blaster
    this.finishId=wp.kind==='own'?wm.id:wp.id
    let built: BuiltWeapon | undefined
    if (h.statue) {
      a.busy = h.busy || []; this.heroFx = h.fx || 0
      for (const [n, e3] of Object.entries(h.base || {})) a.base[n] = new THREE.Quaternion().setFromEuler(new THREE.Euler(...e3))
      if (Object.keys(a.base).length) for (const [n, b] of Object.entries(a.bones)) {
        const chain: THREE.Quaternion[] = []; let p = b.parent
        while (p && (p as THREE.Bone).isBone) { if (a.base[p.name]) chain.unshift(a.base[p.name]); p = p.parent }
        if (chain.length) a.baseAnc[n] = chain.reduce((m, x) => m.multiply(x), new THREE.Quaternion())
      }
      const free = (['R', 'L'] as const).filter(x => !a.busy.includes(x))
      for (const sd of ['L','R']) {
        if (a.busy.includes(sd) || (h.id==='sol' && wp.kind==='own')) continue
        if(wp.two||(wp.kind==='gun'&&sd===free[0])) {fitCuff(a.body,h.id,sd,a.bones['Hand'+sd]);continue}
        const fit=fitGrip(a.body,h.id,sd,a.bones['Hand'+sd])
        if (fit) {a.grips[sd]=fit;a.palmOf[sd]=fit.centre}
      }
      if (wp.kind === 'own' || !free.length) { a.style = h.style || 'sword'; a.cast = h.cast || 'R'; a.native = true }
      else {
        a.native = false; a.cast = free[0]
        a.style = wp.kind === 'gun' ? 'gun' : wp.kind === 'bow' ? 'bow' : wp.kind === 'magic' ? 'magic' : 'sword'
        if (wp.id === 'glock19' && wg) {
          // Authored in palm space. Keep the muzzle attached through recoil and flight.
          const obj=wg.scene.clone(true), tip=new THREE.Object3D()
          shadowy(obj)
          tip.position.set(-.036,.14,0)
          obj.add(tip)
          built={obj,tip,hold:'one'}
        } else if ((wp.id === 'stm556'||wp.id==='aether'||wp.id==='rosebolt'||wp.id==='matchax') && wg) {
          const rose=wp.id==='rosebolt', matcha=wp.id==='matchax', bull=wp.id==='aether'
          const obj=new THREE.Group(), rifle=wg.scene.clone(true)
          const normal=({ivory:.78,visor:.77,sol:.74,alf:.75,phoenix:.71,bentham:.68,mielsie:.87,ruby:.87} as Record<string,number>)[h.id]??.81
          const size=bull?(({sylvaris:.51,bentham:.58,visor:.65} as Record<string,number>)[h.id]??normal):
            rose&&h.id==='sylvaris'?.70:normal
          // The imported rifle shares the dual grip frame. Use its actual handguard and muzzle.
          shadowy(rifle)
          // Repaint warm lacquer only. Preserve the neutral metal and black rubber.
          if(matcha)rifle.traverse(o=>{
            if(!(o instanceof THREE.Mesh))return
            const m:THREE.MeshStandardMaterial=o.material=o.material.clone()
            m.onBeforeCompile=shader=>{
              shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
                #include <map_fragment>
                vec3 coat=diffuseColor.rgb;
                float paint=smoothstep(.018,.085,coat.r-coat.b)*smoothstep(.005,.035,coat.r-coat.g);
                vec3 white=vec3(1.0);
                diffuseColor.rgb=mix(coat,white*clamp(coat.r/.52,.25,1.0),paint);
              `)
            }
          })
          if(bull)rifle.traverse(o=>{
            if(!(o instanceof THREE.Mesh)||!['Front','Back'].includes(o.material.name))return
            const m:THREE.MeshStandardMaterial=o.material=o.material.clone()
            m.onBeforeCompile=shader=>{
              shader.vertexShader='varying vec3 vPanel;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPanel=position;')
              shader.fragmentShader='varying vec3 vPanel;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
                #include <map_fragment>
                vec3 ink=diffuseColor.rgb;
                float shade=dot(ink,vec3(.2126,.7152,.0722));
                float paint=smoothstep(.010,.022,shade)*(1.-smoothstep(.24,.50,shade));
                float panel=step(-.270,vPanel.y)*step(vPanel.x,.0395)*step(-.028,vPanel.x);
                float rail=step(.024,vPanel.x)*step(.093,vPanel.y);
                float insert=step(.125,vPanel.y)*step(vPanel.x,.012)*step(-.006,vPanel.x);
                vec3 sky=vec3(.242281,.617207,.830770)*clamp(pow(max(.0001,shade)/.031,.64),.46,1.35);
                diffuseColor.rgb=mix(ink,sky,panel*paint*(1.-max(rail,insert)));
              `)
            }
          })
          obj.add(rifle)
          if(rose){
            // Bridge the compact receiver to the existing shoulder pad.
            const stock=new THREE.Mesh(new THREE.BoxGeometry(.061,.121,.040),new THREE.MeshStandardMaterial({color:0xffc0cb,metalness:.24,roughness:.54}))
            stock.position.set(.019,-.122,0)
            obj.add(stock)
          }
          const tip=new THREE.Object3D()
          tip.position.set(bull?0:matcha?-.003:-.012,bull?.323:matcha?.528:.446,0)
          obj.add(tip)
          obj.scale.setScalar(size)
          built={obj,tip,hold:'long',butt:(bull?-.307:matcha?-.112:-.182)*size,fore:(bull?.142:matcha?.286:rose?.313:.185)*size}
        } else if (wp.proc) {
          built = buildWeapon(wp.proc,a.dancer||h.id==='bentham'||(wp.proc==='rifle'&&h.id==='mielsie'),wp.id==='starlace'?wg?.scene:undefined)
          if (built.hold==='long') {
            const size=h.id==='bentham'||a.dancer?.62:.78
            built.obj.scale.setScalar(size)
            if(built.butt) built.butt*=size
            if(built.fore) built.fore*=size
          }
        }
      }
    }
    if(a.dancer)fitPhoenixSleeve(a.body)
    if(h.id==='mielsie')mendCap(a.body)
    const bb = boxOf(a.root); a.baseScale = (h.h || HERO_H) / Math.max(0.01, bb.max.y - bb.min.y); a.root.scale.setScalar(a.baseScale)
    a.root.position.set(-1.05, 0, 0.45); a.root.rotation.y = (h.yaw ?? Math.PI / 2) - 0.45; a.home.copy(a.root.position)
    if (h.statue) {
      const had = !!this.hero; this.armL = undefined; this.weapon = undefined; this.torso = undefined
      const hand = a.bones['Hand' + a.cast]; this.weaponTip = undefined; this.nockedArrow = undefined
      if (built && hand) {   // gun / bow / staff in her free hand, pointing forward
        const holder=new THREE.Group()
        if(built.hold==='one'){
          const inner=new THREE.Group();inner.add(built.obj)
          inner.rotation.z = -Math.PI / 2 + (a.style === 'magic' ? 0.9 : 0.05)
          holder.add(inner)
          if(a.style==='gun')fitSidearm(inner,built.obj,a.cast,wp.id==='blaster')
          else holder.position.copy(a.palmOf[a.cast] || new THREE.Vector3(0.012, -0.04, 0))
          hand.add(holder)
        }else{
          holder.add(built.obj);a.root.add(holder)
          a.dual=new DualGrip(holder,built,a.bones,h.id,wp.id)
        }
        this.weapon = holder; this.weaponTip = built.tip; this.nockedArrow = built.arrow
        a.hold = built.hold; a.wpn = { holder, built }; if (a.style === 'magic') a.blade=holder
      } else if (hand && wg) {   // a real weapon in her hand, blade forward
        const w = wg.scene.clone(true); shadowy(w)
        a.pan = wm.id === 'pan'
        if(wm.tilt) w.rotation.set(...wm.tilt)
        const wb = boxOf(w), len = Math.max(wb.max.y - wb.min.y, 0.01), holder = new THREE.Group(), inner = new THREE.Group()
        inner.add(w); w.position.set(-(wb.min.x + wb.max.x) / 2, -wb.min.y - len * (wm.grip ?? 0.12), -(wb.min.z + wb.max.z) / 2)
        // The handle centre is 0.0895 above the pan base before its X rotation.
        if(a.pan) w.position.z = .0895
        if(wm.id==='wildaxe'||wm.id==='moonfang'){
          w.position.x=w.position.z=0
        }else if(wm.m.startsWith('relics:')){
          // The source origin lies on the handle, even on asymmetric staff heads.
          w.position.set(0,0,0)
          const accent=wm.id==='ember'?0xff4400:wm.id==='tempest'?0x22beff:0xb34eff
          this.heroFx=accent
          w.traverse(o=>{
            if(!(o as THREE.Mesh).isMesh)return
            const m=o as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>
            m.material=m.material.clone()
            m.material.emissive.setHex(accent)
            m.material.emissiveIntensity=.20
            m.material.metalness=.46;m.material.roughness=.32
            a.mats.push(m.material)
          })
          const tip=new THREE.Object3D()
          tip.position.set(wm.id==='eclipse'?-.15:0,wb.max.y-.07,0)
          inner.add(tip);this.weaponTip=tip
        }
        inner.scale.setScalar((a.pan ? .245 : .36 * wm.len) / len); inner.rotation.z = -Math.PI / 2 + 0.25
        holder.add(inner); holder.position.copy(a.palmOf[a.cast] || new THREE.Vector3(0.012, -0.045, 0)); hand.add(holder); this.weapon = holder; a.blade = holder
      }
      if(h.id==='maid'){
        a.smgBind=a.bones.HandR.position.clone()
        if(a.native){
          this.weaponTip=new THREE.Object3D()
          this.weaponTip.position.set(.163,.082,.080)
          a.bones.HandR.add(this.weaponTip)
        }
      }
      if(h.id==='sol'){
        a.sol=new SolDance(a.bones,a.root)
        if(a.native)this.weaponTip=a.bones.Bip001_R_Finger12
      }
      if(a.carvedSword){
        a.cast='R'
        a.edge=Edge.carved(a.body,a.bones.HandR)
      }else if(a.style==='sword'&&a.blade){
        a.blade.children[0].quaternion.identity()
        a.edge=Edge.fit(a.blade,wm.id)
      }
      if (!built && a.native && h.tip) {   // her own staff's crystal / the cards: spells leave from there
        const tp = new THREE.Object3D(); tp.position.set(h.tip[0] / 2, h.tip[1] / 2 + 0.5, h.tip[2] / 2)
        a.body.add(tp); const hb = a.bones['Hand' + a.cast]; if (hb) { a.root.updateMatrixWorld(true); hb.attach(tp) }
        this.weaponTip = tp
      }
      if (this.hero) { this.hero.root.removeFromParent(); this.hero.dispose() }
      this.finish.apply(this.weapon,this.colors[this.finishId])
    a.emitter=this.weaponTip
    this.scene.add(a.root); this.hero = a;this.mountFlight(a);if(had)this.warm(); a.play(this.readyTarget?'holding-left':had && !a.dual ? 'emote-yes' : 'idle'); if (had) setTimeout(() => this.hero === a && a.pose==='emote-yes' && a.play('idle'), 650)
      return
    }
    // weapon in the right hand: normalise length along +y, put the grip at the hand
    const wo = wg!.scene.clone(true); shadowy(wo)
    const holder = new THREE.Group(), tilt = new THREE.Group(); tilt.add(wo); holder.add(tilt)
    if (wp.tilt) tilt.rotation.set(...wp.tilt)
    const wb = boxOf(tilt), len = Math.max(0.01, wb.max.y - wb.min.y), ws = wp.len / len
    tilt.scale.setScalar(ws); tilt.position.y = -(wb.min.y + len * wp.grip) * ws
    if(wp.id==='pan') tilt.position.z=.0895*ws
    let hand: THREE.Object3D | undefined; a.root.traverse(o => { if (o.name === 'arm-left') hand = o })   // the arm on the camera side, so the weapon stays in view
    if (hand) { holder.position.set(0, -0.25, 0.05); holder.rotation.set(0.5, 0, 0.4); hand.add(holder) }   // held up in the fist, blade raised
    a.edge=Edge.fit(holder,wp.id)
    this.armL = hand; this.weapon = holder; this.torso = undefined; a.root.traverse(o => { if (o.name === 'torso') this.torso = o })
    const had = !!this.hero
    if (this.hero) { this.hero.root.removeFromParent(); this.hero.dispose() }
    this.finish.apply(this.weapon,this.colors[this.finishId])
    this.scene.add(a.root); this.hero = a;this.mountFlight(a);if(had)this.warm(); a.play('idle')
    if (had) { a.play('emote-yes', { loop: false }); setTimeout(() => this.hero === a && a.play('idle', { fade: 0.2 }), 650) }
  }

  private spawning?:Promise<void>
  spawn(info: FoeInfo, tier: Tier) {
    return this.spawning=this.spawnActor(info,tier)
  }
  private async spawnActor(info: FoeInfo, tier: Tier) {
    this.petClock = 0
    const token = ++this.spawnToken
    const source=await load(info.file)
    const g=info.custom?{scene:source.scene,animations:info.animated?enemyActions(source,info.id):guestClips(info.id,source.scene)}:source
    await this.ready
    while(this.inCombat && this.foe && !this.foe.dead && token===this.spawnToken)await sleep(35)
    if (token !== this.spawnToken) return
    this.lastTier=tier
    if (this.foe) { this.foe.root.removeFromParent(); this.foe.dispose() }
    const a = new Actor(g, info.file.includes('character-') || !!info.statue || !!info.animated, !!info.statue)
    const bb = boxOf(a.root), hgt = Math.max(0.01, bb.max.y - bb.min.y)
    a.baseScale = (info.statue ? info.scale : TIER_H[tier] * (info.custom ? info.scale*(tier===1?1.27:tier===2?1.16:1.05) : info.scale > 1.4 ? 1.1 : 1)) / hgt
    a.root.scale.setScalar(a.baseScale)
    a.root.position.set(info.id==='bat'?.81:info.id==='flan'?.92:1.1, 0, 0.45); a.root.rotation.y = (info.yaw ?? Math.PI / 2) + Math.PI + 0.45; a.home.copy(a.root.position)
    a.setupGuest(info,bb.min.y)
    a.update(0)
    if(!info.statue)a.jelly=new Jelly(a.root,a.body,!!info.custom)
    this.scene.add(a.root); this.foe = a; this.foeInfo = info
    this.bossLight.intensity = tier === 3 ? 6 : 0
    this.fogTarget.copy(this.themeFog); if (tier === 3) this.fogTarget.lerp(this.moodBoss, .26)
    a.play('idle')
    if (this.lite) return
    a.root.position.x += 1.65
    if(a.winged)a.root.position.y=.48
    if(a.clips.run)a.play('run')
    const entryAction=this.actionId
    const entering=()=>token===this.spawnToken&&this.foe===a&&entryAction===this.actionId
    await this.tween(330,t=>{
      if(!entering())return
      a.root.position.x=a.home.x+1.65*(1-ease.out(t))
      if(a.winged)a.root.position.y=.48*(1-ease.inOut(t))
    })
    if(a.winged&&entering()){
      a.play('idle',{fade:.12})
      return
    }
    if(!entering())return
    this.tread(true,1.08)
    this.burst(a.root.position.clone().add(new THREE.Vector3(0, 0.05, 0)), 8, [0x9a93b0, 0x6e6a80], -1, 0.6, 0.55, Math.PI)
    await this.tween(200, t => { if(!entering())return;const k = Math.sin(t * Math.PI) * 0.25; a.root.scale.set(a.baseScale * (1 + k), a.baseScale * (1 - k), a.baseScale * (1 + k)) })
    if(!entering())return
    a.root.scale.setScalar(a.baseScale);a.jelly?.kick(-4.4,1.8);a.play('idle',{fade:.12})
  }

  setWarn(w: boolean) { this.warn = w }
  setVisible(v: boolean) { this.visible = v; if(!v){this.flightStep?.(true);this.sweep?.(true)} if (v && !this.raf) { this.clock.getDelta(); this.raf = requestAnimationFrame(this.loop) } }

  /* ---------- effects ---------- */
  private tween(ms: number, f: (t: number) => void) {
    return new Promise<void>(res => { const t0 = performance.now()
      const step = () => {
        const t = Math.min(1, (performance.now() - t0) / ms); f(t); if (t < 1) requestAnimationFrame(step); else res() }
      step() })
  }
  private shake(amp: number, ms: number, dir = 1) { if (this.lite) return; this.shakeAmp = amp; this.shakeDur = ms; this.shakeT = ms; this.shakeDir = dir }
  private punch() { if (!this.lite) this.punchT = 1 }
  private flash(a: Actor, color: number, ms: number) { a.glow(color, a===this.hero ? .48 : .45); setTimeout(() => a.glow(0, 0), ms) }
  private burst(at: THREE.Vector3, n: number, colors: number[], dir: number, speed = 2.4, size = 0.09, spread = Math.PI / 2) {
    this.sparks.emit(at,this.lite?Math.ceil(n/3):n,colors,dir,speed,size,spread)
  }
  private impact(at:THREE.Vector3,color:number,big:boolean,dir:number){
    const palette=[0xfff5cc,0xffa126,color,0xffffff,0xff6d24]
    this.sparks.emit(at,this.lite?7:big?48:32,palette,dir,big?4.7:3.6,.049,1,!this.lite)
  }
  private ring(at:THREE.Vector3,color:number){
    if(this.lite)return
    const m=new THREE.Mesh(this.ringGeometry,this.glowMat(color,.76))
    m.position.copy(at);m.lookAt(this.camera.position);m.rotateX(.42)
    this.scene.add(m);this.rings.push({m,age:0})
  }
  private head(a: Actor) { const b = boxOf(a.root); return new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * 0.55, (b.min.z + b.max.z) / 2) }

  /** Loot: the food pops out of the monster, bounces, then flies into the hero. */
  async dropFood(id: string) {
    await this.ready; const H = this.hero; if (!H) return
    const g = await load(`food:${id}`)
    const o = shadowy(g.scene.clone(true)), b = boxOf(o), s = 0.42 / Math.max(0.01, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)
    const item = new THREE.Group(); item.add(o); o.scale.setScalar(s); o.position.y = -b.min.y * s
    const from = (this.foe?.home ?? new THREE.Vector3(1.1, 0, 0.45)).clone(); item.position.copy(from).setY(0.6); this.scene.add(item)
    const glow = new THREE.PointLight(0xffe08a, 4, 2, 1.5); glow.position.y = 0.3; item.add(glow)
    const land = from.clone().add(new THREE.Vector3(-0.55, 0, 0.35))
    await this.tween(this.lite ? 200 : 520, t => {
      item.position.lerpVectors(from, land, t); item.position.y = 0.6 + Math.sin(t * Math.PI) * 1.0 - 0.6 * t
      item.rotation.y = t * Math.PI * 3; const k = 0.4 + 0.6 * ease.out(Math.min(1, t * 2)); item.scale.setScalar(k)
    })
    this.burst(land.clone().setY(0.15), 8, [0xffe08a, 0xffffff, 0xffb347], 1, 1.4, 0.06, Math.PI * 2)
    await this.tween(this.lite ? 80 : 160, t => { item.position.y = 0.18 * Math.sin(t * Math.PI) })
    this.cue('loot')
    const to = this.head(H)
    await this.tween(this.lite ? 160 : 360, t => {
      const e = ease.in(t); item.position.lerpVectors(land, to, e); item.position.y += Math.sin(t * Math.PI) * 0.5
      item.scale.setScalar(1 - 0.85 * e); item.rotation.y += 0.25
    })
    this.scene.remove(item); glow.dispose()
    if (!this.lite) { this.flash(H, 0xffe08a, 120); this.ring(to, 0xffe08a) }
    if(this.inCombat||this.running||this.hero!==H)return
    H.play('emote-yes', { loop: false }); setTimeout(() => this.hero === H && (!H.rigged || H.pose==='emote-yes') && H.play('idle', { fade: 0.2 }), 650)
  }

  /* ---------- rewards: healing, gold, potion, shield ---------- */
  private crossTo(from: THREE.Vector3, item: THREE.Object3D, ms: number, arc = 1, done?: () => void) {
    const H = this.hero; if (!H) return
    const to = this.head(H); item.position.copy(from); this.scene.add(item)
    this.tween(this.lite ? ms * 0.5 : ms, t => {
      const e = ease.inOut(t); item.position.lerpVectors(from, to, e); item.position.y += Math.sin(t * Math.PI) * arc
      item.rotation.y = Math.PI*4*t; item.scale.setScalar(Math.max(0.05, 1 - 0.7 * e))
    }).then(() => { this.scene.remove(item); done?.() })
  }
  /** A real daily heart travels with the loot. The store already owns it. */
  heart(){
    if(!this.foe||!this.hero)return
    const path=new THREE.Shape()
    path.moveTo(0,-.12)
    path.bezierCurveTo(-.31,.07,-.10,.19,0,.074)
    path.bezierCurveTo(.10,.19,.31,.07,0,-.12)
    const geo=new THREE.ExtrudeGeometry(path,{depth:.028,bevelThickness:.012,bevelSize:.011,bevelSegments:2})
    const mat=new THREE.MeshBasicMaterial({color:0xff3262})
    const item=new THREE.Group(),heart=new THREE.Mesh(geo,mat)
    heart.rotation.y=.06
    item.add(heart)
    const p=this.foe.home.clone().setY(.53);p.z+=.45
    this.crossTo(p,item,760,.94,()=>{geo.dispose();mat.dispose();this.cue('coin')})
  }
  /** Green sparkles rising around the hero. */
  heal(big = false) {
    const H = this.hero; if (!H) return
    const p = H.home.clone(); p.y = 0.1
    for (let i = 0; i < (big ? 3 : 1); i++) setTimeout(() => this.burst(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.2 + i * 0.25, 0)), big ? 14 : 8, [0x3dff8a, 0xb8ffd0, 0xffffff], 1, 1.1, 0.06, Math.PI * 2), i * 120)
    if (!this.lite) this.ring(this.head(H), 0x3dff8a)
    H.glow(0x3dff8a, 0.6); setTimeout(() => H.glow(0, 0), 160)
  }
  /** Coins arc from the monster into the hero. */
  async coins(n: number) {
    await this.ready; if (!this.hero) return
    const g = await load('dungeon:coin'), from = (this.foe?.home ?? new THREE.Vector3(1.1, 0, 0.45)).clone().setY(0.6)
    n = Math.min(this.lite ? 3 : 10, n)
    for (let i = 0; i < n; i++) setTimeout(() => {
      const c = g.scene.clone(true), b = boxOf(c), s = 0.16 / Math.max(0.01, b.max.y - b.min.y); c.scale.setScalar(s)
      const item = new THREE.Group(); item.add(c)
      const f = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.3, (Math.random() - 0.5) * 0.4))
      this.crossTo(f, item, 520 + Math.random() * 200, 0.7 + Math.random() * 0.6, i === n - 1 ? () => { this.cue('coin') } : undefined)
    }, i * 55)
  }
  /** A potion flies from the monster to the hero, then heals. */
  async potion(big: boolean) {
    await this.ready; if (!this.hero) return
    const g = await load('dungeon:potion'), p = g.scene.clone(true), b = boxOf(p), s = (big ? 0.38 : 0.28) / Math.max(0.01, b.max.y - b.min.y)
    p.scale.setScalar(s); const item = new THREE.Group(); item.add(p)
    const light = new THREE.PointLight(0x3dff8a, 3, 1.5); item.add(light)
    this.crossTo((this.foe?.home ?? new THREE.Vector3(1.1, 0, 0.45)).clone().setY(0.7), item, 650, 1.2, () => { light.dispose(); this.heal(true) })
  }
  setShield(n: number) {
    if (!this.shieldMesh) {
      this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
      this.scene.add(this.shieldMesh)
    }
    if (n > this.shieldN) this.shieldPulse = 1
    this.shieldN = n
  }
  /** Hero drops to the floor, then gets back up — a wrong streak never ends the run. */
  knockdown(){ this.revivePending=true }
  /** Battle stance: as soon as an answer is picked the hero raises the weapon, with a glint. */
  setReady(on: boolean) {
    const H = this.hero; if (!H) return
    if (on && this.readyTarget === 0 && !this.running && !this.inCombat) {
      H.play('holding-left', { fade: 0.15 })
      if (this.weapon && !this.lite) { const p = new THREE.Vector3(); this.weapon.getWorldPosition(p); p.y += 0.2; this.burst(p, 8, [0xffffff, 0xfff3a0], 1, 0.9, 0.04, Math.PI * 2); this.ring(p, 0xffffff) }
      else if (H.rigged && !this.lite) setTimeout(() => { if (this.hero !== H) return; const p = H.bonePos(H.style === 'gun' ? 'HandR' : 'Hand' + H.cast); this.burst(p, 10, [this.heroFx || 0xff7ad9, 0xffffff], 1, 0.8, 0.045, Math.PI * 2); this.ring(p, this.heroFx || 0xff7ad9); this.starPop(p, this.heroFx || 0xff7ad9, 0.6) }, 160)
      this.cue('ready')
    }
    if (!on && this.readyTarget && !this.inCombat) H.play('idle', { fade: 0.25 })
    this.readyTarget = on ? 1 : 0
  }
  /** Side-scroller run: the hero runs forward `steps` stretches; the monster keeps its distance; scenery slides by. */
  /** steps > 0: run forward (scene scrolls right). steps < 0: retreat (the hero turns and runs back left). */
  async advance(steps = 1) {
    await this.ready; if (this.heroInFlight||this.inCombat) return; this.pending += steps
    if (this.running) return                      // already running: the extra steps are queued and run on
    const H = this.hero; if (!H) { this.pending = 0; return }
    this.running = true
    while (Math.abs(this.pending) > 0.01 && !this.heroInFlight) {
      const back = this.pending < 0
      let n = Math.sign(this.pending) * Math.min(Math.abs(this.pending), 2); this.pending -= n
      if (back && this.scroll + RUN_STEP * n < -6) n = Math.min(0, (-6 - this.scroll) / RUN_STEP)   // the strip starts here
      if (Math.abs(n) < 0.01) continue
      this.readyTarget = 0
      const F = this.foe && !this.foe.dead ? this.foe : undefined, from = this.scroll, dist = RUN_STEP * n, an = Math.abs(n)
      const ms = (this.lite ? 380 : back ? 640 : 720) * Math.max(0.6, an)
      const yaw0 = H.root.rotation.y
      if (back) { this.cue('retreat'); await this.tween(140, t => { H.root.rotation.y = yaw0 + Math.PI * ease.inOut(t) }) }   // turn around
      if(this.inCombat||this.hero!==H){H.root.rotation.y=yaw0;break}
      H.stride=0
      H.play(H.airborne?'idle':'sprint', { fade: 0.1 }); F?.play(F.clips['run'] ? 'run' : 'walk', { fade: 0.1 })
      if(!this.sky)this.cue('run')
      let leapt = false, step=-1, paw=0
      const d0 = this.dist
      await this.tween(ms, t => {
        if(this.inCombat||this.hero!==H)return
        const e = t-.52*Math.sin(2*Math.PI*t)/(2*Math.PI); this.scroll = from + dist * e; this.world.position.x = -this.scroll; this.dist = Math.max(0, d0 + dist * e)
        const hop = Math.abs(Math.sin(t * Math.PI * 2 * Math.max(1, an)))
        const phase = Math.max(0, Math.min(1, (t - .22) / .56))
        const arc = this.lite ? 0 : 4 * phase * (1 - phase)
        H.stride=Math.abs(dist*e)/(1.1*H.baseScale)
        H.root.rotation.y=yaw0+(back?Math.PI:0)+.45*Math.min(1,t*9,(1-t)*9)
        H.root.position.y=H.rigged?0:hop*.055
        if(Math.floor(H.stride*2)!==step){
          step=Math.floor(H.stride*2)
          this.plantStep(H,step,back)
        }
        if (F && F === this.foe && !F.dead) {
          if (F.winged && !leapt && phase > 0 && !this.lite && F.clips.jump) {
            leapt = true
            F.play('jump', {loop:false, fade:.07, speed: F.clips.jump.duration / (ms * .00056)})
          }
          if (leapt && phase >= 1 && F.current?.getClip().name === 'jump') {
            F.play('run', {fade:.08})
            this.tread(true,1.08)
          }
          const pawPhase=Math.abs(dist*e)/.47, beat=Math.floor(pawPhase)
          if(!F.winged&&beat!==paw)this.tread(true,.73,beat%2?-1:1)
          paw=beat
          const spring=Math.abs(Math.sin(Math.PI*pawPhase))*Math.min(1,(1-t)*7)
          F.root.position.y = F.winged ? arc*.17 + spring*.038 : 0
        }
      })
      if(this.inCombat||this.hero!==H){H.root.rotation.y=yaw0;break}
      this.burst(new THREE.Vector3(H.root.position.x + (back ? 0.2 : -0.2), 0.06, H.root.position.z), 5, [0xcfc6b0, 0x9a93b0], -1, 0.8, 0.1, Math.PI / 2)   // dust as it stops
      H.root.position.y = 0; if (F) F.root.position.y = 0
      if (back) await this.tween(160, t => { H.root.rotation.y = yaw0 + Math.PI * (1 - ease.inOut(t)) })   // face the foe again
      H.root.rotation.y = yaw0
      this.cue('step')
      if (this.scroll > RUN_LEN - 12) { const id = this.themeId; this.themeId = ''; await this.setTheme(id) }   // end of the strip: a fresh stretch
    }
    this.pending = 0
    if(this.inCombat){this.running=false;return}
    this.hero?.play('idle', { fade: 0.2 }); if (this.foe && !this.foe.dead) this.foe.play('idle', { fade: 0.2 })
    this.running = false
  }

  /* ---------- choreography ---------- */
  private rush?:{actor:Actor;x:number;distance:number;step:number}
  private lastTread=[-Infinity,-Infinity]
  private tread(foe=false,force=1,side=1) {
    if(foe?this.foe?.winged:this.sky)return
    if(!this.visible||document.hidden)return
    const n=Number(foe),now=performance.now()
    if(now-this.lastTread[n]<(force>1.1?55:82))return
    this.lastTread[n]=now
    footfall(foe,force,side,!['forest','grove','camp','pines','mill','snow'].includes(this.themeId))
  }
  private plantStep(H:Actor,step:number,back=false){
    if(H.airborne)return
    this.tread(false,back?.87:1,step%2?1:-1)
    if(!this.lite&&H.rigged){
      const foot=H.bonePos('Foot'+(step%2?'R':'L'))
      this.burst(foot.setY(.035),3,[0xe6dabe,0xb5ab96],back?1:-1,.52,.044,1)
    }
  }
  private actionId=0
  private inCombat=false
  private revivePending=false
  private flightStep?: (cancel?:boolean)=>void
  private bossRoom=0
  private flightX=0
  private flightY=0
  private async launch(actor:Actor,dir:1|-1,heavy:boolean,ko:boolean,alive:()=>boolean) {
    const root=actor.root, home=actor.home
    const hero=dir<0, reduced=this.lite, powered=heavy||(hero&&this.revivePending)
    const drift=hero&&actor.airborne
    const peak=reduced?.24:drift?(powered?1.12:.84):powered?1.64:hero?1.18:ko?1.33:1.04
    const dx=reduced?.42:powered?2.02:hero?1.34:ko?1.52:1.22
    const airTime=drift?(reduced?.84:powered?1.82:1.66):reduced?.33:powered?.99:hero?.85:.75
    const settle=drift?0:reduced?.20:hero?.42:.35
    const travel=hero?Math.min(dx,Math.max(0,this.scroll+6)):0
    const landingSpeed=6.8*peak/airTime
    const fiery=dir>0?[0xff782f,0xffdb77,0xfff6cf]:[0xff6542,0xffaf47,0xffefbf]
    const p=this.head(actor)
    if (!this.lite) {
      this.burst(p,heavy?14:8,fiery,dir,2.7,.052,.56)
    }
    const jet=new THREE.Group()
    if(!this.lite&&!drift){
      for(let i=0;i<7;i++){
        const mat=this.glowMat(i%2?0xff9632:0xff4a0b,.75)
        const plume=new THREE.Mesh(new THREE.ConeGeometry(.035+(i%3)*.016,.37+.09*(i%4),5),mat)
        plume.rotation.z=dir*Math.PI/2+(i-3)*.13
        plume.position.set(-dir*(.12+i*.027),(i-3)*.064,.05*(i%2))
        jet.add(plume)
      }
      this.scene.add(jet)
    }
    let next=.06,landed=false,follow=0
    if(hero){this.heroInFlight=true;this.pending=0}
    // Defeated foes burst in the air. No body is left on the stage.
    const duration=1000*(ko?airTime*.64:airTime+settle)
    const hitScale=hero?1:root.scale.x/actor.baseScale
    const order=root.rotation.order
    root.rotation.order='ZXY'
    let elapsed=0,previous=performance.now()
    const smooth=THREE.MathUtils.smoothstep
    const frame=(t:number)=>{
      const sec=t*duration/1000,u=Math.min(1,sec/airTime),ground=Math.max(0,sec-airTime)
      if(hero)actor.hitTime=reduced?-1:u
      if(drift){
        // Horizontal momentum ebbs before the vertical crest. The rig coasts
        // through its neutral height, then damps the last few cm of heave.
        const phase=t*Math.PI, fade=1-smooth(t,.31,1)
        const recoil=1.92*Math.sin(phase)*Math.cos(phase*.5)**4
        const rise=Math.sin(phase*1.43)*fade
        const roll=smooth(t,0,.19)*(1-smooth(t,.2,.83))
        const lag=smooth(t,.10,.46)*(1-smooth(t,.48,1))
        const weight=reduced?.3:1
        const track=travel*smooth(t,.02,.95), delta=track-follow
        this.scroll-=delta
        this.dist=Math.max(0,this.dist-delta)
        this.world.position.x=-this.scroll
        follow=track
        this.flightX=-.81*dx*recoil
        this.flightY=peak*rise
        root.position.set(home.x+this.flightX,home.y+this.flightY,home.z+.14*weight*lag)
        root.rotation.z=weight*((powered?.56:.44)*roll-.155*lag)
        const pivot=actor.baseScale*.51
        root.position.x+=pivot*Math.sin(root.rotation.z)
        root.position.y+=pivot*(1-Math.cos(root.rotation.z))
        actor.tuck=weight*.84*smooth(t,.025,.28)*(1-smooth(t,.30,.90))
        actor.trail=weight*.88*lag
        actor.floorBlend=actor.contact=0
        return
      }
      // Warp ballistic time, not the pose clock. Near the apex gravity appears
      // lighter while the body keeps drifting and the trailing leg catches up.
      const x=2*u-1, clock=x*(.82+.18*x*x)
      const height=peak*(1-clock*clock)
      const progress=1-(1-u)**1.93
      const returnK=smooth(ground,.07,settle)
      let offset=dx*progress*(1-returnK)
      if(hero){
        // Move the ground with the supporting foot during recovery. At the end
        // of a strip, absorb any remaining distance while still airborne.
        const track=travel*smooth(sec,airTime*.72,airTime+settle)
        const shift=track-follow
        this.scroll-=shift
        this.dist=Math.max(0,this.dist-shift)
        this.world.position.x=-this.scroll
        follow=track
        offset=-dx*progress+track+(dx-travel)*smooth(u,.51,1)
      }
      root.position.x=home.x+offset
      const hop=THREE.MathUtils.clamp((ground-.07)/(settle-.07),0,1)
      root.position.y=home.y+height+(reduced||hero?0:(heavy?.28:.18)*4*hop*(1-hop))
      if(hero){
        const weight=reduced?.42:1
        const rise=smooth(u,0,.34),drop=smooth(u,.59,1)
        actor.tuck=weight*rise*(1-.88*drop)*(1-smooth(ground,0,.09))
        actor.trail=weight*smooth(u,.10,.53)*(1-smooth(u,.54,.97))
        // Extend before contact, absorb the weight, then spring back onto guard.
        const preload=.24*smooth(u,.85,1)
        const bend=.58*smooth(ground,0,.085)
        actor.contact=weight*(preload+bend)*(1-smooth(ground,.085,settle))
        actor.floorBlend=smooth(u,.80,1)*(1-smooth(ground,settle*.60,settle))
        root.rotation.z=reduced?0:(powered?.64:.52)*smooth(u,0,.29)*(1-smooth(u,.34,.87))
          -.10*actor.contact
        // Rotate about the pelvis instead of swinging the entire body about the heels.
        root.position.x+=actor.baseScale*.51*Math.sin(root.rotation.z)
        root.position.y+=actor.baseScale*.51*(1-Math.cos(root.rotation.z))
        root.position.z=home.z+.095*weight*Math.sin(u*Math.PI)**2
      }else{
        const pulse=(actor.jelly?.56:1)*landingSpeed*ground*Math.exp(-10*ground)*Math.sin(22*ground)
        const stretch=.16*Math.sin(Math.PI*u)+.055*Math.sin(3*Math.PI*u)
        const sy=THREE.MathUtils.clamp(1+stretch-.96*pulse,.63,1.28)
        const width=1/Math.sqrt(sy)
        const squash=THREE.MathUtils.lerp(hitScale,1,ease.out(Math.min(1,sec/.09)))
        root.scale.set(width*squash,sy/Math.sqrt(squash),width/Math.sqrt(squash)).multiplyScalar(actor.baseScale)
        root.rotation.z=reduced?0:-(heavy?.82:.55)*Math.sin(Math.PI*u)*(1-.32*u)+.13*pulse
      }
      this.flightX=offset
      this.flightY=peak*smooth(height,0,peak)
      jet.position.copy(root.position).add(new THREE.Vector3(-dir*.1,hero?.61:.32,.22))
      jet.scale.setScalar(1.05*(1-smooth(u,.03,.35)))
      if(!reduced && u>=next && u<.56){
        next=u+.095
        const point=root.position.clone();point.x-=dir*.14;point.y+=hero?.64:.31
        this.burst(point,3,fiery,-dir,.84,.042,.52)
      }
      if(!hero&&!reduced&&!ko&&t===1&&landed)this.tread(true,.71,-1)
      if(u===1&&!landed){
        landed=true
        this.tread(!hero,heavy?1.64:1.35)
        actor.jelly?.kick(heavy?-8:-6.6,heavy?4.8:3.3)
        if(!hero)specialSound('',true)
        this.shake(hero?.035:heavy?.105:.065,hero?115:170,-dir)
        if(!this.lite){
          const dust=root.position.clone().setY(.06)
          this.burst(dust,hero?7:heavy?24:12,[0xe4c491,0xffedcc,0x93806a],dir,1.8,.061,Math.PI*2)
          const wave=new THREE.Mesh(new THREE.RingGeometry(.24,.28,32),this.glowMat(0xffe6bb,.86))
          wave.rotation.x=-Math.PI/2;wave.position.copy(dust);this.scene.add(wave)
          void this.tween(315,k=>{wave.scale.setScalar(1+ease.out(k)*(hero?1:heavy?3:2));wave.material.opacity=(hero?.45:.85)*(1-k)})
            .then(()=>{wave.removeFromParent();wave.geometry.dispose();wave.material.dispose()})
        }
        this.burst(root.position.clone().setY(.05),6,[0xffd697,0xd89865,0xfff1d8],dir,.87,.047,Math.PI*2)
      }
    }
    // Clamp long frames so the launch cannot skip from contact to the apex.
    await new Promise<void>(resolve=>{
      this.flightStep?.(true)
      const step=(cancel=false)=>{
        const now=performance.now()
        elapsed+=Math.min(52,now-previous)
        previous=now
        const t=Math.min(1,elapsed/duration)
        if(!cancel && alive())frame(t)
        if(cancel||!alive()||t>=1){
          this.flightStep=undefined
          resolve()
        }
      }
      this.flightStep=step
      step(!this.visible)
    })
    jet.removeFromParent()
    for(const o of jet.children){const m=o as THREE.Mesh;m.geometry.dispose();(m.material as THREE.Material).dispose()}
    actor.hitTime=-1
    if(alive())root.rotation.order=order
    if(alive()){
      root.scale.setScalar(actor.baseScale)
      if(dir<0)this.heroInFlight=false
      actor.floorBlend=actor.contact=actor.tuck=actor.trail=0
      if(!ko){root.position.copy(home);root.rotation.z=0}
      if(!ko)this.flightY=this.flightX=0
    }
  }
  // Evaluate the final sweep after both rigs have updated, before drawing.
  // Never skip the contact pose, even when a slow frame spans the whole cut.
  private sweep?: (cancel?:boolean)=>void
  private skill(){
    return ({alf:'volley',maid:'volley',bentham:'cross',neon:'cross',shinobi:'cross',
      ruby:'cleave',merc:'cleave',summer:'tide',queen:'void',bunny:'void',snowqueen:'frost',sylvaris:'frost',vaelshira:'cleave',ravenyth:'flare',mielsie:'frost',
      sol:'bloom',ivory:'void',visor:'volley',phoenix:'flare',sorceress:'flare'} as Record<string,string>)[this.heroId] || 'cleave'
  }
  private element(){
    if(this.heroId==='sol')return 'flare'
    return ['ember','tempest','eclipse'].includes(this.weaponId)?this.weaponId:this.skill()
  }
  private warm(){
    if(this.lite)return
    // Retain a reference to both unlit variants between hits. If the last
    // short-lived ring owns the shader, disposing it causes a re-link at impact.
    const retain=new THREE.Group()
    retain.add(new THREE.Mesh(this.ringGeometry,this.glowProgram),new THREE.Mesh(this.ringGeometry,this.lootProgram))
    for(const obj of retain.children)obj.frustumCulled=false
    this.scene.add(retain)
    try{this.elements.prepare(this.element(),this.camera,this.renderer)}
    finally{retain.removeFromParent()}
    void load('dungeon:coin').catch(()=>undefined)
  }
  // Three alternating contacts, then leave the finish to the equipped edge.
  private async flurry(H:Actor,F:Actor,alive:()=>boolean,tint:number){
    if(!H.edge)return
    this.sweep?.(true)
    const target=new MeleeCut(H.edge,H.root,F.root,H.carvedSword)
    const start=H.root.position.clone(),s=THREE.MathUtils.smoothstep
    const action=H.kicks={phase:0,beat:0}
    H.drive=0
    H.play('holding-left')
    let last=performance.now(),point=target.kickPoint(.44),anchor=point.clone()
    const heights=[.44,.63,.77]
    let lastPoint:THREE.Vector3|undefined
    const range=Math.min(.84,H.baseScale*.54)
    await new Promise<void>(resolve=>{
      this.sweep=(cancel=false)=>{
        const valid=!cancel&&alive()&&this.hero===H&&this.foe===F
        const now=performance.now(),step=Math.min(.054,(now-last)/1000)/.79
        last=now
        if(valid){
          const beat=action.beat,contact=KICK_TIMES[beat]??1
          // Hold a contact frame even when an expensive draw spans the beat.
          const t=action.phase=Math.min(contact,action.phase+step)
          const hit=beat<3&&t>=contact
          const arc=Math.sin(Math.PI*t)
          const advance=s(t,0,.255),exit=s(t,.84,1)
          const aim=this.head(F)
          const peak=THREE.MathUtils.clamp(aim.y*.43,.14,.42)
          const lift=this.sky?.lift.position.y??0
          const floor=H.airborne?Math.max(-.12,-.43*lift):0
          const x=anchor.x-range+.025*t
          H.root.position.set(lerp(start.x,x,advance)-.08*exit,
            lerp(start.y,floor,advance)+arc*(peak*(H.airborne?.57:1))-.035*Math.sin(Math.PI*s(t,0,.13)),
            lerp(start.z,anchor.z-.035,advance))
          if(lastPoint&&beat>0){
            const after=t-KICK_TIMES[beat-1]
            if(after<.109)H.extendKick(beat===2?'R':'L',lastPoint,1-s(after,0,.109))
          }
          if(beat<3){
            if(hit)point=target.kickPoint(heights[beat])
            const side=beat===1?'R':'L'
            const extend=s(t,contact-.141,contact)
            if(extend>0)H.extendKick(side,point,extend)
            if(hit){
              F.jelly?.kick(3.2+beat*.55,-2.85)
              this.impact(point,tint,false,1)
              this.cue('impact')
              this.shake(.021+.006*beat,68,1)
              lastPoint=point.clone()
              action.beat++
              if(action.beat<3)point=target.kickPoint(heights[action.beat])
            }
          }
          if(t<1)return
        }
        if(H.kicks===action)H.kicks=undefined
        this.sweep=undefined
        if(cancel&&alive()){H.root.position.copy(H.home);H.play('idle')}
        resolve()
      }
      if(!this.visible)this.sweep(true)
    })
  }
  private swing(H:Actor,F:Actor,alive:()=>boolean,crit:boolean,tint:number,heavy:boolean) {
    this.sweep?.(true)
    if(!H.edge)return Promise.resolve<THREE.Vector3|undefined>(undefined)
    const cut=H.cut=new MeleeCut(H.edge,H.root,F.root,H.carvedSword)
    cut.duration=this.lite?.13:crit?.205:.178
    return new Promise<THREE.Vector3|undefined>(resolve=>{
      this.sweep=(cancel=false)=>{
        const valid=!cancel&&alive()&&this.hero===H&&this.foe===F
        if(valid){
          const feet=H.rigged?Math.min(H.bonePos('FootL').y,H.bonePos('FootR').y):0
          const floor=H.rigged?H.root.position.y+(H.ankleHeight??.053)*H.baseScale-feet:0
          H.followPitch=cut.place(H.airborne||H.drive>0?0:floor)
          // Bent knees leave room for a deeper dive with short weapons.
          // Keep clearance under the soles, independent of the rig origin.
          if(H.airborne)H.root.position.y=Math.max(H.rigged?floor+.076:-.052,H.root.position.y)
          if(cut.progress<1)return
          this.impact(cut.surface,tint,heavy,1)
          H.followTime=0
        }
        if(cancel&&alive()){
          H.root.position.copy(H.home)
          H.play('idle')
        }
        H.cut=undefined
        this.sweep=undefined
        resolve(valid?cut.surface.clone():undefined)
      }
      if(!this.visible)this.sweep(true)
    })
  }
  async strike(crit: boolean, ko: boolean) {
    const token=++this.actionId
    this.inCombat=true
    try { await this.strikeAnim(crit,ko) } finally {
      if(token===this.actionId){
        this.inCombat=false;this.zoomTo=0;this.sky?.reset()
        if(this.rush){this.rush.actor.drive=0;this.rush=undefined}
        if(ko)void this.advance(1)
        else if(this.scroll>RUN_LEN-12){const id=this.themeId;this.themeId='';void this.setTheme(id)}
      }
    }
  }
  private async strikeAnim(crit: boolean, ko: boolean) {
    const action=this.actionId
    await this.ready
    while(!this.foe && this.spawning){
      const pending=this.spawning
      await pending
      if(pending===this.spawning)break
    }
    const H=this.hero, F=this.foe
    if(!H||!F||action!==this.actionId)return
    const id = ++this.run, alive = () => id === this.run, heavy = crit || ko
    this.sweep?.(true)
    H.root.rotation.order=F.root.rotation.order='XYZ';H.root.rotation.z=0; F.root.rotation.z=0; H.root.position.copy(H.home); F.root.position.copy(F.home);F.root.scale.setScalar(F.baseScale); F.root.rotation.z = 0
    const ranged = H.rigged && H.style !== 'sword'
    this.sky?.reset()
    const kind=this.skill()
    this.heroInFlight=false;H.floorBlend=H.contact=H.tuck=H.trail=0;this.revivePending=false
    H.special=crit?kind:''
    this.flightX=this.flightY=0
    const element=this.element()
    const tint = element!==kind?this.heroFx:crit ? (this.heroFx||0xffd60a) : H.style === 'magic' ? (this.heroFx || 0xff7ad9) : 0xbfe9ff
    this.readyTarget = 0; if (H.rigged) this.zoomTo = 1
    H.drive=H.stride=0
    this.rush={actor:H,x:this.scroll+H.home.x,distance:0,step:-1}
    let spent=0
    const travel=(x:number)=>{
      this.scroll+=x-spent;this.dist+=x-spent;spent=x
      this.world.position.x=-this.scroll
    }
    H.play(H.rigged?'crouch':'sprint', { loop: !H.rigged, fade: 0.05 })
    F.play(F.clips.run?'run':'walk',{fade:.09})
    const aerial=!this.sky&&ranged&&crit&&!this.lite&&['tide','frost','void','flare'].includes(kind)
    if(crit){
      if(!this.lite)this.elements.charge(element,this.tipPos(H))
      specialSound(kind)
      this.ring(H.home.clone().setY(.82),tint)
      this.burst(H.home.clone().setY(.52),14,[tint,0xffffff],1,1.3,.04,Math.PI*2)
    }
    const kicks=crit&&!ranged&&!this.lite&&H.rigged&&!!H.edge&&!!H.bones.FootL&&!!H.bones.FootR
    const dance=!kicks&&!this.sky&&crit&&H.sol
    if(H.sol)H.sol.progress=0
    const windup=kicks?182:this.sky?(this.lite?222:crit?640:282):dance?(this.lite?680:1020):crit?258:ranged?236:213
    const ramp=THREE.MathUtils.smoothstep
    let paw=0
    await this.tween(windup,t=>{
      if(!alive())return
      const w=this.sky?this.sky.wind(t,crit&&!kicks,ranged,this.lite):dance?ramp(t,0,.26):t*t*(2-t)
      H.drive=ramp(t,0,dance?.12:.38)*(dance||aerial?1-ramp(t,.12,.43):1)
      H.root.position.x=H.home.x+(this.sky?(ranged?.34:.53):ranged?.22:.32)*w
      travel((ranged?.63:.42)*Math.max(0,w))
      const step=Math.floor(spent/.42)
      if(step!==paw){this.tread(true,.70,-1);paw=step}
      if(aerial)H.root.position.y=.36*ease.inOut(t)
      if(dance){
        dance.progress=.67*t
        H.root.position.y=.37*THREE.MathUtils.smoothstep(t,.12,.68)*(ranged?1:1-THREE.MathUtils.smoothstep(t,.74,1))
      }
    }); if (!alive()) return
    if(kicks){
      await this.flurry(H,F,alive,tint)
      if(!alive())return
    }
    this.cue('whoosh')
    H.play(crit&&kind==='cleave'?'attack-melee-right':'attack-melee-left', { loop: false, fade: 0.04, speed: 1.3 })
    let at = this.head(F)
    if(ranged)H.sightAtRelease(at)
    if (!ranged) {
      const point=await this.swing(H,F,alive,crit,tint,heavy)
      if(!alive()||!point)return
      at=point
      if(H.rigged)this.slashArc(at,tint,1,.68)
    } else if (H.style === 'bow') {
      const arrow=this.nockedArrow
      if(arrow)arrow.visible=false
      const from=this.tipPos(H)
      H.fire(.6)
      const impact=this.fireArrow(from,at,tint)
      if(heavy)for(const y of [-.14,.14])void this.fireArrow(from,at.clone().add(new THREE.Vector3(0,y,0)),tint)
      if(arrow)setTimeout(()=>{arrow.visible=true},310)
      await impact
    } else if (H.style==='gun' && this.weaponId==='matchax'){
      const from=this.tipPos(H)
      H.fire(1.10)
      this.scatterShot(from,at,heavy)
    } else if (H.style === 'gun') {
      // The first tracer is the hit. Follow-up rounds track the airborne target.
      const round=()=>{
        if(!alive()||this.hero!==H||this.foe!==F)return
        const target=this.head(F)
        target.y+=(Math.random()-.5)*.12
        H.fire(H.hold==='one'?1:.86)
        this.muzzle(this.tipPos(H),target,crit?0xffd60a:0xfff1b0)
      }
      round()
      for(let i=1;i<(heavy?4:3);i++)setTimeout(round,64*i)
    } else {
      const from = this.tipPos(H)
      await this.bolt(from, at, tint, heavy ? 160 : 124); if (!alive()) return
    }
    if(!alive())return
    if(crit&&!this.lite){
      if(kind==='volley'){
        if(this.weaponId==='matchax')this.ring(at,tint)
        else {H.fire(1.18);for(let i=-1;i<=1;i++)this.muzzle(this.tipPos(H),at.clone().add(new THREE.Vector3(0,i*.24,0)),tint)}
      }else if(kind==='cross'||kind==='cleave'){
        this.slashArc(at,tint,-1,ranged?1.7:.97)
        if(kind==='cross')this.slashArc(at,0xffffff,1,ranged?1.45:.86)
        else this.burst(at.clone().setY(.07),22,[tint,0xffdc83],1,2.8,.073,1.3)
      }else{
        const count=kind==='frost'?7:kind==='void'?5:9
        for(let i=0;i<count;i++){
          const a=i*Math.PI*2/count
          const v=new THREE.Vector3(Math.cos(a)*.59,Math.sin(a)*.59,.04)
          if(kind==='tide')this.ring(at.clone().addScaledVector(v,.62),tint)
          else if(kind==='flare')this.burst(at.clone().add(v),4,[tint,0xffeb78],1,1.9,.05,1)
          else this.starPop(at.clone().add(v),tint,kind==='void'?1.2:.68)
        }
        if(kind==='void')this.slashArc(at,0x7d35ff,1,2)
      }
    }
    // Compress along the shot direction at impact, then stretch into the launch.
    F.jelly?.kick(heavy?6:4,heavy?-5.7:-4)
    const squash=this.lite?.94:crit?.70:.80
    F.root.scale.set(squash,1/Math.sqrt(squash),1/Math.sqrt(squash)).multiplyScalar(F.baseScale)
    if(!this.lite){
      const offset=at.clone().sub(F.root.position)
      this.elements.hit(element,at,crit,ranged,()=>this.tipPos(H),()=>F.root.position.clone().add(offset))
    }
    this.markWounded(false); this.cue(crit ? 'crit' : ko ? 'heavy' : 'impact'); this.cue('hit')
    this.flash(F, 0xffc073, heavy ? 76 : 45)
    if(ranged)this.impact(at,tint,heavy,1)
    this.ring(at,tint);this.punch()
    if (H.rigged&&ranged) this.starPop(at,tint,heavy?1.06:.7)
    if (!alive()) return
    F.play('hurt', { loop: false, fade: 0.03, speed: 1.4 })
    this.shake(ko ? 0.16 : crit ? 0.1 : 0.05, ko ? 340 : crit ? 240 : 130, 1)
    this.sky?.burst()
    if(!aerial&&!dance&&H.root.position.y<.045)this.tread(false,1.19)
    const flight=this.launch(F,1,crit,ko,alive)
    const back = H.root.position.x - H.home.x, side=H.root.position.z-H.home.z
    H.special=''
    const lift=H.root.position.y,approach=spent
    if(!H.rigged&&!H.airborne)H.play('sprint',{fade:.10})
    // Carry the attack through the target. Move the floor farther than
    // the screen-space recovery so the planted foot never runs backwards.
    await this.tween(this.lite?392:dance?510:ranged?586:528,t=>{
      if(!alive())return
      this.sky?.recover(t,crit,ranged,this.lite)
      if(dance)dance.progress=.67+.33*t
      const k=t+t*t-t*t*t
      travel(approach+(RUN_STEP-approach)*k)
      H.drive=(1-ramp(t,.61,1))*(dance?0:aerial?ramp(t,.29,.69):1)
      H.root.position.set(H.home.x+back*(1-k),lift*(1-k),H.home.z+side*(1-k))
    })
    if (!alive()) return
    if(H.sol)H.sol.progress=0
    this.rush=undefined;H.drive=0
    H.play('idle',{fade:.16})
    this.tread(false,.81,-1)
    this.cue('step')
    await flight; if (!alive()) return
    if (ko) {
      const k = this.head(F)
      this.cue('boom'); this.cue('ko')
      this.burst(k, 26, [0xff3b6b, 0xffd60a, 0xffffff, 0xff8a00], 1, 3.2, 0.11, Math.PI * 2)
      this.burst(k.clone().setY(0.1), 10, [0x6b6680, 0x9a93b0], -1, 1.4, 0.14, Math.PI)
      if (H.rigged) { this.starPop(k, 0xffd60a, 2); this.slashArc(k, 0xff6fb5, 1, 1.8) }
      this.shake(0.12, 300, -1)
      F.play('static', { fade: 0.1 })
      const pan=this.flightX, rise=this.flightY
      await this.tween(220,t=>{
        if(!alive())return
        F.root.scale.setScalar(F.baseScale*(1-ease.out(t)))
        const pull=1-ease.inOut(t)
        this.flightX=pan*pull;this.flightY=rise*pull
      })
      if(!alive())return
      F.dead=true;F.root.removeFromParent()
      H.play('emote-yes', { loop: false }); await sleep(500)
      return
    }
    H.play('idle', { fade: 0.2 }); await sleep(150); if (alive()) F.play('idle', { fade: 0.2 })
  }

  /* ---------- flashy hit effects for the heroines ---------- */
  heroFx = 0; private weaponTip?: THREE.Object3D; private nockedArrow?: THREE.Object3D
  private glowMat(color: number, opacity = 1) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }) }
  /** a crescent sword trail sweeping across the target */
  private slashArc(at: THREE.Vector3, color: number, dir = 1, size = 1) {
    if (this.lite) return
    const g = new THREE.Group(), outer = new THREE.Mesh(new THREE.RingGeometry(0.39 * size, 0.48 * size, 40, 1, -1.1, 2.3), this.glowMat(color, 0.95))
    const core = new THREE.Mesh(new THREE.RingGeometry(0.44 * size, 0.465 * size, 40, 1, -1.1, 2.3), this.glowMat(0xffffff, 1))
    g.add(outer, core); g.position.copy(at).add(new THREE.Vector3(0, 0, 0.25)); g.rotation.z = dir > 0 ? 0.9 : -0.9; if (dir < 0) g.scale.x = -1
    this.scene.add(g)
    this.tween(260, t => { const k = ease.out(t); g.rotation.z = (dir > 0 ? 0.9 : -0.9) - dir * 1.4 * k; g.scale.setScalar(0.7 + 0.6 * k); if (dir < 0) g.scale.x *= -1
      ;(outer.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - t); (core.material as THREE.MeshBasicMaterial).opacity = 1 - t })
      .then(() => { this.scene.remove(g); outer.geometry.dispose();core.geometry.dispose();outer.material.dispose();core.material.dispose() })
  }
  /** a magic bolt from the casting hand, with a sparkling trail */
  private async bolt(from: THREE.Vector3, to: THREE.Vector3, color: number, ms: number) {
    const orb = new THREE.Group(), halo = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), this.glowMat(color, 0.7)), core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), this.glowMat(0xffffff, 1))
    orb.add(halo, core); orb.position.copy(from); this.scene.add(orb)
    this.ring(from, color)
    let last = 0
    await this.tween(ms, t => {
      orb.position.lerpVectors(from, to, ease.in(t) * 0.6 + t * 0.4); orb.position.y += Math.sin(t * Math.PI) * 0.18
      halo.scale.setScalar(1 + 0.25 * Math.sin(t * 30))
      if (!this.lite && t - last > 0.12) { last = t; this.burst(orb.position.clone(), 3, [color, 0xffffff], -1, 0.4, 0.04, Math.PI * 2) }
    })
    this.scene.remove(orb); halo.geometry.dispose(); core.geometry.dispose()
  }
  /** muzzle flash + tracer for the gunner */
  private scatterShot(from:THREE.Vector3,to:THREE.Vector3,heavy:boolean){
    // A single, short fan of pellets. The centre travels down the sight line.
    const axis=to.clone().sub(from),distance=axis.length()
    if(distance<.001)return
    axis.normalize()
    const right=axis.clone().cross(new THREE.Vector3(0,1,0)).normalize()
    const up=right.clone().cross(axis)
    const count=this.lite?5:heavy?13:9
    const radius=THREE.MathUtils.clamp(distance*.21,.18,heavy?.47:.36)
    const geo=new THREE.CylinderGeometry(.0045,.009,1,5)
    const pellets=new THREE.InstancedMesh(geo,this.glowMat(heavy?0xffd065:0xffefbb,1),count)
    const flash=new THREE.Mesh(new THREE.OctahedronGeometry(.095),this.glowMat(0xfff6df,1))
    flash.position.copy(from)
    const temp=new THREE.Object3D(),Y=new THREE.Vector3(0,1,0)
    for(let i=0;i<count;i++){
      const angle=i*2.399963,span=radius*Math.sqrt(i/(count-1))
      const d=to.clone().addScaledVector(right,span*Math.cos(angle)).addScaledVector(up,span*Math.sin(angle)).sub(from)
      temp.position.copy(from).addScaledVector(d,.5)
      temp.scale.y=d.length()
      temp.quaternion.setFromUnitVectors(Y,d.normalize())
      temp.updateMatrix()
      pellets.setMatrixAt(i,temp.matrix)
    }
    pellets.instanceMatrix.needsUpdate=true
    this.scene.add(pellets,flash)
    if(!this.lite)this.burst(to,9,[0xffd981,0xffffff],1,2.1,.035,Math.PI)
    void this.tween(this.lite?102:155,t=>{
      flash.scale.setScalar(Math.max(0,1.35-2.5*t))
      pellets.material.opacity=1-t*t
    }).then(()=>{
      this.scene.remove(pellets,flash)
      pellets.dispose();geo.dispose();pellets.material.dispose()
      flash.geometry.dispose();flash.material.dispose()
    })
  }
  private muzzle(from: THREE.Vector3, to: THREE.Vector3, color: number) {
    const flashM = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), this.glowMat(0xffffff, 1)); flashM.position.copy(from); flashM.scale.set(1.6, 0.8, 0.8)
    const d = to.clone().sub(from), len = d.length(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 5), this.glowMat(color, 0.9))
    tr.position.copy(from).addScaledVector(d, 0.5); tr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    this.scene.add(flashM, tr)
    const muzzle=this.weaponTip
    if (!this.lite) this.burst(to.clone(), 5, [color, 0xffffff], 1, 1.8, 0.035, Math.PI)
    this.tween(84, t => {
      if(muzzle&&muzzle===this.weaponTip){
        muzzle.getWorldPosition(flashM.position)
        d.copy(to).sub(flashM.position)
        tr.position.copy(flashM.position).addScaledVector(d,.5)
        tr.scale.y=d.length()/Math.max(.001,len)
        tr.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())
      }
      flashM.scale.setScalar(1.4*(1-t)+.2)
      tr.material.opacity=.9*(1-t)
    }).then(()=>{
      this.scene.remove(flashM,tr)
      flashM.geometry.dispose();tr.geometry.dispose();flashM.material.dispose();tr.material.dispose()
    })
  }
  /** where shots and spells leave from: the weapon's muzzle / gem, or else the hand */
  private tipPos(H: Actor) {
    if (this.weaponTip && H === this.hero) return this.weaponTip.getWorldPosition(new THREE.Vector3())
    const p = H.bonePos(H.style === 'gun' ? 'HandR' : 'Hand' + H.cast); p.x += 0.07; p.y += H.style === 'gun' ? 0.06 : 0; return p
  }
  /** an arrow (or bolt) streaking to the target */
  private fireArrow(from: THREE.Vector3, to: THREE.Vector3, color: number) {
    const ar = makeArrow(0.3), d = to.clone().sub(from), len = d.length()
    ar.scale.setScalar(1.4); ar.position.copy(from); ar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0, 0.5, 5), this.glowMat(color, 0.8))
    this.scene.add(ar, trail)
    return this.tween(Math.max(60, len * 39), t => {
      ar.position.copy(from).addScaledVector(d, t)
      trail.position.copy(ar.position).addScaledVector(d, -0.25 / len); trail.quaternion.copy(ar.quaternion)
    }).then(() => {
      this.scene.remove(trail); trail.geometry.dispose()
      if (!this.lite) this.burst(to.clone(), 6, [color, 0xffffff], 1, 1.6, 0.035, Math.PI)
      setTimeout(() => this.scene.remove(ar), 120)
    })
  }
  /** a burst of star-shaped sparkles, anime style */
  private starPop(at: THREE.Vector3, color: number, k = 1) {
    if (this.lite) return
    const n = Math.round(6 * k)
    for (let i = 0; i < n; i++) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.06 * k, 0), this.glowMat(i % 2 ? 0xffffff : color, 1))
      const a = (i / n) * Math.PI * 2, v = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.3).multiplyScalar(0.55 * k)
      st.position.copy(at); this.scene.add(st)
      this.tween(380, t => { const e2 = ease.out(t); st.position.copy(at).addScaledVector(v, e2); st.rotation.z = t * 6; st.scale.setScalar(1 - t * 0.9); (st.material as THREE.MeshBasicMaterial).opacity = 1 - t })
        .then(() => { this.scene.remove(st);st.geometry.dispose();st.material.dispose() })
    }
  }

  async counter(blocked = false) {
    if (this.hero?.rigged) this.zoomTo = 0.7
    const token=++this.actionId
    this.inCombat=true
    try { await this.counterAnim(blocked) } finally {
      if(token===this.actionId){this.inCombat=false;this.zoomTo=0;if(blocked)this.advance(-.6);else this.readyTarget=0}
    }   // a wrong answer: pushed back, the scene scrolls left
  }
  private async counterAnim(blocked = false) {
    const action=this.actionId
    await this.ready
    while(!this.foe && this.spawning){
      const pending=this.spawning
      await pending
      if(pending===this.spawning)break
    }
    const H=this.hero, F=this.foe
    if(!H||!F||action!==this.actionId)return
    const id = ++this.run, alive = () => id === this.run
    if(H.sol)H.sol.progress=0
    this.rush=undefined;H.drive=0;this.sky?.reset()
    this.sweep?.(true)
    H.followTime=1
    H.special='';this.heroInFlight=false;H.floorBlend=H.contact=H.tuck=H.trail=0;this.revivePending=false;this.flightX=this.flightY=0
    H.root.rotation.order=F.root.rotation.order='XYZ';H.root.rotation.z=0; F.root.rotation.z=0; H.root.position.copy(H.home); F.root.position.copy(F.home);F.root.scale.setScalar(F.baseScale)
    const reach = F.home.x - H.home.x - 0.95
    this.readyTarget = 0
    F.jelly?.kick(-4.3,2.4)
    F.play(F.clips.bite?'bite':F.winged&&F.clips.jump?'jump':F.clips['attack-melee-right']?'attack-melee-right':'run', { loop: false, fade: 0.05, speed: 1.6 })
    let g = 0; const glow = setInterval(() => F.glow(0xff2a3a, 0.35 + 0.35 * Math.sin((g += 0.6))), 30)
    const lift=F.winged?.35:0
    await this.tween(this.lite ? 80 : 105, t => { F.root.position.x = F.home.x + 0.2 * ease.out(t); F.root.position.y = lift*Math.sin(t*Math.PI/2) }); clearInterval(glow); F.glow(0, 0)
    if (!alive()) return
    this.cue('whoosh')
    const meet=F.winged?(this.sky?.lift.position.y??0):0
    await this.tween(85, t => {
      F.root.position.x = F.home.x + .2 - (reach + .2) * ease.in(t)
      F.root.position.y = lift + (meet-lift)*t*t
    })
    if (!alive()) return
    if(!H.airborne)this.tread(true,1.23)
    const at = this.head(H)
    if (blocked) { // the shield takes it: bright blue burst, monster bounces off
      this.cue('impact'); this.cue('blocked')
      this.shieldPulse = 1; this.ring(at, 0x7fdcff); this.burst(at, 14, [0x7fdcff, 0xffffff], 1, 2.2)
      this.shake(0.04, 140, 1)
      await this.tween(380, t => { F.root.position.y = meet*(1-t*t)+(this.lite||!F.winged ? 0 : .38 * 4 * t * (1-t)); F.root.position.x = F.home.x - reach * (1 - ease.out(t)) + Math.sin(t * Math.PI) * 0.25 })
      if (alive()) {this.tread(true);F.play('idle', { fade: 0.2 })}
      return
    }
    if(!this.lite)this.elements.hit('counter',at,false,false)
    this.impact(at,0xff6035,false,-1)
    this.markWounded(true); this.cue('heavy'); this.cue('hurt')
    this.flash(H, 0xffedcb, 85); this.ring(at, 0xffdc98)
    this.burst(at, 10, [0xcabea7, 0xffffff], -1)
    if(!H.airborne)this.burst(new THREE.Vector3(H.root.position.x, 0.08, H.root.position.z), 9, [0x8d88a0, 0x5f5a70], -1, 1.2, 0.12, Math.PI / 1.5)
    H.play('emote-no', { loop: false, fade: 0.03, speed: 1.3 })
    this.shake(H.airborne?.049:.11,H.airborne?145:260,-1)
    this.sky?.burst()
    const flight=this.launch(H,-1,false,false,alive)
    await this.tween(320, t => { F.root.position.y = meet*(1-t*t)+(this.lite||!F.winged ? 0 : .25 * 4*t*(1-t)); F.root.position.x = F.home.x - reach * (1 - ease.inOut(t)) })
    if (!alive()) return
    this.tread(true,.96,-1)
    await flight; if(!alive()) return
    if(this.revivePending){this.cue('revive');this.heal(true);this.revivePending=false}
    if(!alive())return
    H.root.rotation.z = 0; H.play('idle', { fade: 0.2 }); F.play('idle', { fade: 0.2 })
  }

  /* ---------- frame loop ---------- */
  private petClock = 0
  private shadowSkip=true
  private petTurn = 0
  // Keep simulation and controls at display rate. Only adapt the drawing
  // buffer after sustained pressure, never on a single loading stall.
  private viewportW=0
  private viewportH=0
  private quality=1
  private sampleTime=0
  private samples=0
  private stable=0
  private tuneFrame(dt:number){
    if(!this.viewportW||dt<=0||dt>.18||!this.hero||!this.foe)return
    this.sampleTime+=dt
    this.samples++
    if(this.sampleTime<1.25)return
    const ms=1000*this.sampleTime/this.samples
    this.sampleTime=0;this.samples=0
    this.stable=ms<18.5?this.stable+1:0
    const next=ms>24?Math.max(.6,this.quality-.2):
      this.stable>=6?Math.min(1,this.quality+.2):this.quality
    if(Math.abs(next-this.quality)<.01||this.inCombat)return
    this.quality=next;this.stable=0
    this.resize(this.viewportW,this.viewportH)
  }
  private loop() {
    this.raf = 0
    if (!this.visible) return
    const elapsed=this.clock.getDelta()
    this.tuneFrame(elapsed)
    const dt = Math.min(0.05, elapsed), live = dt
    // At low refresh rates shadows can dominate the frame. Keep the same
    // geometry and lighting, but update the shadow map every other frame.
    this.renderer.shadowMap.autoUpdate=false
    this.renderer.shadowMap.needsUpdate=(this.inCombat && dt<.024)||this.shadowSkip
    this.shadowSkip=!this.renderer.shadowMap.needsUpdate
    this.flightStep?.()
    this.sky?.advance(live,this.lite,this.heroInFlight,this.running)
    // Sample the same pose for the visual target and the IK pass.
    this.foe?.update(live)
    this.foe?.jelly?.update(live,this.lite,!this.foe.winged&&!this.running&&!this.inCombat)
    if(this.hero)this.hero.aim=this.foe?this.head(this.foe):undefined
    const cutting=this.hero?.cut
    if(cutting)cutting.progress=Math.min(1,cutting.progress+live/cutting.duration)
    // Include the sword lunge and camera travel in the same stride clock.
    const r=this.rush
    if(r&&r.actor===this.hero){
      const H=r.actor,x=this.scroll+H.root.position.x
      r.distance+=Math.max(0,x-r.x);r.x=x
      H.stride=r.distance/(H.rigged?1.1*H.baseScale:1.2)
      const beat=Math.floor(2*H.stride)
      if(H.drive>.24&&beat!==r.step&&H.root.position.y<.045){
        r.step=beat
        this.plantStep(H,beat)
      }
    }
    this.hero?.update(live) // after the target
    if (this.world) moveLayers(this.world, performance.now() / 1000)
    const pet = this.foe
    if (pet && !pet.dead && !this.running && !this.inCombat && !this.lite && !this.heroInFlight && !this.warn) {
      const action = pet.current
      if (action?.getClip().name === 'idle') {
        this.petClock += live
        if (this.petClock > 3.8) {
          this.petClock = 0
          const tricks = pet.winged?['head-tilt','jump','look-around','wave','sniff']:['head-tilt','look-around','wave','sniff']
          const trick = tricks[this.petTurn++ % tricks.length]
          if (pet.clips[trick]) pet.play(trick, {loop:false, fade:.11})
        }
      } else if (action && !action.isRunning() && ['head-tilt','jump','look-around','wave','sniff'].includes(action.getClip().name)) {
        if(action.getClip().name==='jump')this.tread(true,.71)
        pet.play('idle', {fade:.15})
      }
    }
    this.readyK += (this.readyTarget - this.readyK) * Math.min(1, dt * 12)
    if (this.armL && !this.hero?.cut && this.readyK > 0.001) {   // weapon arm raised up in front, body turned a little toward the foe
      const W = (window as unknown as { __readyPose?: number[] }).__readyPose || READY_POSE, k = this.readyK
      this.armL.rotation.x = THREE.MathUtils.lerp(this.armL.rotation.x, W[0], k); this.armL.rotation.z = THREE.MathUtils.lerp(this.armL.rotation.z, W[1], k)
      if (this.torso) this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, W[2], k)
      if (this.hero) this.hero.body.position.y = -0.03 * k
      if (this.weapon) this.weapon.rotation.x = THREE.MathUtils.lerp(0.5, W[3] ?? 0.5, k)   // blade tips up in the stance
    }
    if(!this.sky&&!this.heroInFlight&&!cutting&&this.hero?.edge&&this.hero.rigged&&!this.hero.drive&&this.hero.followTime<.32){
      const h=this.hero
      const feet=Math.min(h.bonePos('FootL').y,h.bonePos('FootR').y)-(h.ankleHeight??.053)*h.baseScale
      h.root.position.y-=feet*(1-THREE.MathUtils.smoothstep(h.followTime,.05,.32))
    }
    if(this.armL&&this.hero?.edge&&!this.hero.cut){
      this.hero.followTime+=dt
      const q=THREE.MathUtils.smoothstep(this.hero.followTime,0,.4)
      const pitch=lerp(this.hero.followPitch,.61+.43*this.readyK,q)
      this.hero.edge.orient(weaponFrame(new THREE.Vector3(Math.cos(pitch),Math.sin(pitch),0),this.hero.edge.roll))
    }
    this.sweep?.()
    if(this.hero)this.sky?.follow(this.hero.root,this.hero.body,this.hero.bones,this.heroInFlight,this.lite)
    const t = performance.now() / 1000
    this.accent.intensity = this.flicker ? this.accentBase * (0.92 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04) : this.accentBase
    for (const b of this.bobbers) { b.o.position.y = b.y + Math.sin(t * 1.6 + b.ph) * b.amp; b.o.rotation.z = Math.sin(t * 1.1 + b.ph) * b.amp * 0.6 }
    if (this.water) { const p = this.water.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 1.3 + t * 1.6) * 0.04 + Math.cos(p.getZ(i) * 1.7 + t * 1.2) * 0.04)
      p.needsUpdate = true; this.water.geometry.computeVertexNormals() }
    if (this.air) {
      const p = this.air.pts.geometry.attributes.position as THREE.BufferAttribute, v = this.air.vel, k = this.air.kind
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i) + (v[i * 3] + Math.sin(t * 0.7 + i) * 0.05) * dt, y = p.getY(i) + v[i * 3 + 1] * dt, z = p.getZ(i) + v[i * 3 + 2] * dt
        if (y < 0) y += 4.5; if (y > 4.5) { y -= 4.5; if (k === 'embers') { x = (Math.random() - 0.5) * 14 } }
        if (x > 7) x -= 14; if (x < -7) x += 14; if (z > 3.5) z -= 6.5; if (z < -3) z += 6.5
        p.setXYZ(i, x, y, z)
      }
      p.needsUpdate = true
      const m = this.air.pts.material as THREE.PointsMaterial
      if (k === 'embers') m.opacity = 0.7 + Math.sin(t * 11) * 0.15; else if (k === 'sparkle') m.opacity = 0.55 + Math.sin(t * 3) * 0.3
    }
    for (const w of this.swayers) w.o.rotation.z = Math.sin(t * 1.8 + w.ph) * 0.05
    const fog = this.scene.fog as THREE.Fog; fog.color.lerp(this.fogTarget, Math.min(1, dt * 2))
    if (this.shieldMesh && this.hero) {
      const b = this.hero.root.position; this.shieldMesh.position.set(b.x, .55+(this.sky?.lift.position.y??0), b.z)
      this.shieldPulse = Math.max(0, this.shieldPulse - dt * 2.5)
      const mat = this.shieldMesh.material as THREE.MeshBasicMaterial
      mat.opacity = this.shieldN ? 0.1 + 0.06 * this.shieldN + Math.sin(t * 3) * 0.03 + this.shieldPulse * 0.5 : this.shieldPulse * 0.6
      this.shieldMesh.scale.setScalar(1 + this.shieldPulse * 0.25); this.shieldMesh.visible = mat.opacity > 0.01
    }
    if (this.foe && this.warn) { const k = 0.5 + 0.5 * Math.sin(t * 14); this.foe.glow(0xff2a3a, 0.25 + 0.35 * k); this.bossLight.intensity = 4 + 5 * k }
    else if (this.bossLight.intensity > 6.5) this.bossLight.intensity = this.lastTier === 3 ? 6 : 0
    this.sparks.update(live)
    for(let i=this.rings.length-1;i>=0;i--){
      const p=this.rings[i],k=Math.min(1,(p.age+=live)/.38)
      p.m.scale.setScalar(1+ease.out(k)*2.85)
      p.m.material.opacity=.76*(1-k)**2
      if(k===1){p.m.removeFromParent();p.m.material.dispose();this.rings.splice(i,1)}
    }
    const c = this.camera
    this.zoom += (this.zoomTo - this.zoom) * Math.min(1, dt * (this.zoomTo > this.zoom ? 9 : 4))
    const z = this.lite ? 0 : this.zoom, fx = this.hero && this.foe ? (this.hero.root.position.x + this.foe.root.position.x) / 2 : 0.05
    c.position.copy(this.camBase).lerp(new THREE.Vector3(fx + 0.1, 1.5, 4.1), z * 0.5)
    const look = new THREE.Vector3(lerp(0.05, fx, z * 0.6), lerp(0.6, 0.72, z), 0.2)
    if (['mill','pines','snow'].includes(this.themeId)) {
      c.position.y = 1.48 + .2 * (this.camBase.z / 4.3 - 1)
      c.position.z += .5
      look.y = .8
    }
    if(this.lastTier===3 && !this.lite){
      // Give a jumping boss room above its ears before the counter connects.
      const wind=this.inCombat&&!this.flightStep&&!this.flightY?Math.min(.35,Math.max(0,pet?.root.position.y??0)):0
      this.bossRoom+=(wind-this.bossRoom)*(1-Math.exp(-dt*17))
      c.position.z+=this.bossRoom*1.35+.32*z
      look.y+=this.bossRoom*.4
    }
    if(this.flightX||this.flightY){
      // Leave headroom for the largest pets even at full extension. Fade out
      // the attack zoom as the target moves away, including on narrow screens.
      const boss=this.lastTier===3
      const pan=this.flightX*(.49-.22*z)
      const span=Math.abs(this.flightX)
      c.position.x+=pan
      c.position.z+=span*(boss?.79:.54)+this.flightY*(boss?1.09:.67)
      c.position.z+=Math.max(0,this.camBase.z-4.1)*z*.5*Math.min(1,span+this.flightY)
      look.x+=pan
      look.y+=this.flightY*(this.heroInFlight?.65:boss?.61:.55)
    }
    if(this.hero?.sol?.progress){
      const rise=Math.sin(Math.PI*this.hero.sol.progress)
      c.position.z+=.48*rise
      look.y+=.16*rise
    }
    { // the player's orbit around the look point
      const o = this.orbit, g = this.orbitTo, kk = Math.min(1, dt * 10)
      o.yaw += (g.yaw - o.yaw) * kk; o.pitch += (g.pitch - o.pitch) * kk; o.dist += (g.dist - o.dist) * kk
      if (o.dist < 1 && this.hero) {   // zooming in closes on the hero, not on the empty middle of the stage
        const hp = this.hero.root.position, f = Math.min(1, (1 - o.dist) / 0.6)
        look.lerp(new THREE.Vector3(hp.x, 0.75+(this.heroInFlight?this.flightY:0), hp.z), f)
      }
      if (Math.abs(o.yaw) + Math.abs(o.pitch) + Math.abs(o.dist - 1) > 1e-4) {
        const v = c.position.clone().sub(look), r = v.length() * o.dist
        const el0 = Math.asin(Math.max(-1, Math.min(1, v.y / v.length()))), az0 = Math.atan2(v.x, v.z)
        const el1 = Math.max(0.02, Math.min(1.35, el0 + o.pitch)), az1 = az0 + o.yaw
        c.position.set(look.x + r * Math.cos(el1) * Math.sin(az1), look.y + r * Math.sin(el1), look.z + r * Math.cos(el1) * Math.cos(az1))
      }
    }
    if (this.shakeT > 0) { this.shakeT -= dt * 1000; const d = Math.max(0, this.shakeT / this.shakeDur) ** 2, j = this.shakeAmp * d
      c.position.x += (Math.random() * 2 - 1) * j + this.shakeDir * j * 0.6; c.position.y += (Math.random() * 2 - 1) * j * 0.6 }
    if (this.punchT > 0) this.punchT = Math.max(0, this.punchT - dt * 5)
    c.fov = this.fovBase - 2.2 * Math.sin(this.punchT * Math.PI); c.updateProjectionMatrix()
    if(this.orbit.dist<.78&&this.hero){
      const blend=Math.min(1,(.78-this.orbit.dist)*3)
      look.y=lerp(look.y,this.hero.root.position.y+1.06,blend)
    }
    this.sky?.camera(c,look)
    c.lookAt(look)
    // Remove foreground props only while they are between the camera and either actor.
    const sight=look.clone().sub(c.position),length=sight.length()
    sight.normalize()
    for(const o of this.world.children) {
      if(o.userData.bankSide){o.visible=o.userData.bankSide*c.position.z<2;continue}
      if(o.userData.horizon){o.position.x=-this.world.position.x;continue}
      if(o.userData.parallax){o.visible=Math.abs(this.orbit.yaw)<1.32;continue}
      if(!o.userData.blocker)continue
      const rel=o.position.clone().add(this.world.position).sub(c.position)
      rel.y+=.75
      const along=rel.dot(sight)
      o.visible=!(along>-.35 && along<length-.48 && rel.addScaledVector(sight,-along).lengthSq()<3.35)
    }
    const foe=this.foe
    if(foe){
      const rel=foe.root.position.clone().sub(c.position);rel.y+=.6
      const depth=rel.dot(sight)
      foe.root.visible=!(this.orbit.dist<.77 && depth<length-.55 && rel.addScaledVector(sight,-depth).lengthSq()<1.8)
    }
    this.elements.update(dt,c,this.renderer)
    this.renderer.render(this.scene,c)
    this.raf = requestAnimationFrame(this.loop)
  }
  resize(w: number, h: number) {
    if(w<=0||h<=0)return
    this.viewportW=w;this.viewportH=h
    const dpr=window.devicePixelRatio||1
    const target=this.lite?Math.min(2,dpr):Math.min(3,Math.max(1.5,dpr))
    const budget=this.lite?280_000:900_000
    const ratio=Math.max(1,Math.min(target,Math.sqrt(budget/(w*h)))*this.quality)
    const canvas=this.renderer.domElement
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
      this.renderer.setDrawingBufferSize(w,h,ratio)
    this.camera.aspect = w / h
    const k = Math.max(1, 1.56 / Math.max(0.6, w / h)); this.camBase.set(0.15 * k, 1.9 + 0.45 * k, 4.3 * k); this.camera.updateProjectionMatrix()
  }
  dispose() { this.heroToken++;this.skyToken++;this.sky?.dispose();this.finish.clear();cancelAnimationFrame(this.raf); this.run++;this.spawnToken++;this.visible = false; this.flightStep?.(true);this.sweep?.(true);this.sparks.dispose();this.glowProgram.dispose();this.lootProgram.dispose();this.ringGeometry.dispose();for(const p of this.rings)p.m.material.dispose();this.elements.dispose();this.hero?.dispose();this.foe?.dispose();this.sun.shadow.dispose(); this.orbitOff?.(); if (this.world) this.disposeTree(this.world); this.renderer.dispose() }
}