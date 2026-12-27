// A small Three.js diorama for the battle arena: Kenney "Mini Dungeon" scenery + hero, Kenney "Cube Pets" as foes (CC0).
// Every hit follows the same game-feel recipe as before: wind-up → dash → hit-stop → hit flash → debris → knockback → decaying camera shake.
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js'

const BASE = `${import.meta.env.BASE_URL}assets/3d/`
import type { FoeInfo, Tier } from './foes3d'
export type { FoeInfo, Tier }
const TIER_H: Record<Tier, number> = { 1: 0.7, 2: 0.9, 3: 1.25 }
const loader = new GLTFLoader()
const cache = new Map<string, Promise<GLTF>>()
const load = (f: string) => { if (!cache.has(f)) cache.set(f, loader.loadAsync(BASE + f)); return cache.get(f)! }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ease = { out: (t: number) => 1 - (1 - t) ** 3, in: (t: number) => t * t * t, inOut: (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2 }

class Actor {
  root = new THREE.Group(); mixer: THREE.AnimationMixer; clips: Record<string, THREE.AnimationClip> = {}; current?: THREE.AnimationAction
  mats: THREE.MeshStandardMaterial[] = []; home = new THREE.Vector3(); baseScale = 1
  constructor(g: GLTF, skinned: boolean) {
    const obj = skinned ? skClone(g.scene) : g.scene.clone(true)
    obj.traverse(o => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true; m.receiveShadow = true
        const mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.emissive = new THREE.Color(0); m.material = mat; this.mats.push(mat)
      }
    })
    this.root.add(obj)
    this.mixer = new THREE.AnimationMixer(obj)
    for (const c of g.animations) this.clips[c.name] = c
  }
  play(name: string, opt: { loop?: boolean; fade?: number; speed?: number } = {}) {
    const clip = this.clips[name]; if (!clip) return 0
    const a = this.mixer.clipAction(clip)
    a.reset(); a.setLoop(opt.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = opt.speed || 1
    if (this.current && this.current !== a) a.crossFadeFrom(this.current, opt.fade ?? 0.12, false)
    a.play(); this.current = a
    return clip.duration / (opt.speed || 1)
  }
  glow(color: number, k: number) { for (const m of this.mats) { m.emissive.setHex(color); m.emissiveIntensity = k } }
}

export class Stage3D {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera
  hero?: Actor; foe?: Actor; foeInfo?: FoeInfo; ready: Promise<void>
  private clock = new THREE.Clock(); private raf = 0; private frozen = 0; private shakeT = 0; private shakeDur = 0; private shakeAmp = 0; private shakeDir = 1
  private camBase = new THREE.Vector3(0.2, 2.6, 6.2); private fovBase = 32; private punchT = 0
  private particles: { m: THREE.Mesh; v: THREE.Vector3; life: number; age: number; spin: THREE.Vector3; ring?: boolean }[] = []
  private torch: THREE.PointLight; private bossLight: THREE.PointLight; private warn = false; private visible = true
  private run = 0; private spawnToken = 0
  lite = false
  cue: (k: 'whoosh' | 'impact' | 'crit' | 'heavy' | 'boom' | 'hit' | 'ko' | 'hurt') => void = () => {}

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.camera = new THREE.PerspectiveCamera(this.fovBase, 2, 0.1, 50)
    this.scene.fog = new THREE.Fog(0x14121c, 9, 16)
    this.scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x2a2233, 1.25))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2.5, 6, 4); sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -3 }); sun.shadow.bias = -0.0015; this.scene.add(sun)
    this.torch = new THREE.PointLight(0xffa24a, 14, 7, 1.6); this.torch.position.set(-2.2, 2.0, -0.6); this.scene.add(this.torch)
    this.bossLight = new THREE.PointLight(0xff2a3a, 0, 5, 1.5); this.bossLight.position.set(1.8, 1.4, 0.8); this.scene.add(this.bossLight)
    this.ready = this.build()
    this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop)
  }

  private async build() {
    const D = (n: string) => load(`dungeon/${n}.glb`)
    const [floor, floorD, wall, column, banner, barrel, chest, rocks, stones, pot, human, sword] = await Promise.all(
      ['floor', 'floor-detail', 'wall', 'column', 'banner', 'barrel', 'chest', 'rocks', 'stones', 'pot', 'character-human', 'weapon-sword'].map(D))
    const put = (g: GLTF, x: number, y: number, z: number, ry = 0, s = 1) => {
      const o = g.scene.clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s)
      o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { m.receiveShadow = true; m.castShadow = true } }); this.scene.add(o); return o
    }
    for (let x = -7; x <= 7; x++) for (let z = -2; z <= 3; z++) put((x * 7 + z * 3) % 5 === 0 ? floorD : floor, x, 0, z)
    for (let x = -7; x <= 7; x++) put(wall, x, 0, -2.5)
    put(column, -3.2, 0, -1.6); put(column, 3.2, 0, -1.6)
    put(banner, -0.9, 0, -2.38); put(banner, 0.9, 0, -2.38)
    put(barrel, -3.3, 0, 0.2, 0.4, 0.9); put(barrel, -2.9, 0, -0.7, 1.1, 0.8); put(chest, 3.1, 0, -0.5, -0.6, 0.9)
    put(rocks, 2.6, 0, 1.3, 0.8, 0.8); put(stones, -2.4, 0, 1.4, 0.3); put(pot, 3.4, 0, 0.6, 0, 0.8)
    const h = new Actor(human, true)
    { const bb = new THREE.Box3().setFromObject(h.root); h.baseScale = 1.05 / Math.max(0.01, bb.max.y - bb.min.y); h.root.scale.setScalar(h.baseScale) }
    h.root.position.set(-1.05, 0, 0.45); h.root.rotation.y = Math.PI / 2 - 0.45; h.home.copy(h.root.position)
    const s = sword.scene.clone(true); s.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) m.castShadow = true })
    let hand: THREE.Object3D | undefined; h.root.traverse(o => { if (o.name === 'arm-right') hand = o })
    if (hand) { s.scale.setScalar(0.75); s.position.set(-0.05, -0.32, 0.12); s.rotation.set(Math.PI / 2, 0, 0); hand.add(s) }
    this.scene.add(h.root); this.hero = h; h.play('idle')
  }

  async spawn(info: FoeInfo, tier: Tier) {
    const token = ++this.spawnToken
    const g = await load(info.file); await this.ready
    if (token !== this.spawnToken) return
    if (this.foe) { this.scene.remove(this.foe.root); this.foe.mixer.stopAllAction() }
    const a = new Actor(g, info.file.includes('character-'))
    const bb = new THREE.Box3().setFromObject(a.root), hgt = Math.max(0.01, bb.max.y - bb.min.y)
    a.baseScale = (TIER_H[tier] * (info.scale > 1.4 ? 1.1 : 1)) / hgt
    a.root.scale.setScalar(a.baseScale)
    a.root.position.set(1.1, 0, 0.45); a.root.rotation.y = -Math.PI / 2 + 0.45; a.home.copy(a.root.position)
    this.scene.add(a.root); this.foe = a; this.foeInfo = info
    this.bossLight.intensity = tier === 3 ? 6 : 0
    a.play('idle')
    if (this.lite) { a.root.scale.setScalar(a.baseScale); return }
    // drop in with squash & stretch
    a.root.position.y = 2.2
    await this.tween(260, t => { a.root.position.y = 2.2 * (1 - ease.in(t)); a.root.scale.set(a.baseScale * .85, a.baseScale * 1.2, a.baseScale * .85) })
    this.burst(a.root.position.clone().add(new THREE.Vector3(0, 0.05, 0)), 8, [0x9a93b0, 0x6e6a80], -1, 0.6, 0.55, Math.PI)
    await this.tween(200, t => { const k = Math.sin(t * Math.PI) * 0.25; a.root.scale.set(a.baseScale * (1 + k), a.baseScale * (1 - k), a.baseScale * (1 + k)) })
    a.root.scale.setScalar(a.baseScale); a.play('positive', { loop: false }); setTimeout(() => this.foe === a && a.play('idle'), 300)
  }

  setWarn(w: boolean) { this.warn = w }
  setVisible(v: boolean) { this.visible = v; if (v && !this.raf) { this.clock.getDelta(); this.raf = requestAnimationFrame(this.loop) } }

  /* ---------- effects ---------- */
  private tween(ms: number, f: (t: number) => void) {
    return new Promise<void>(res => { const t0 = performance.now(); let paused = 0
      const step = () => { if (this.frozen > 0) { paused += 16; requestAnimationFrame(step); return }
        const t = Math.min(1, (performance.now() - t0 - paused) / ms); f(t); if (t < 1) requestAnimationFrame(step); else res() }
      step() })
  }
  private async hitstop(ms: number) { if (this.lite) ms = Math.min(ms, 40); this.frozen++; await sleep(ms); this.frozen-- }
  private shake(amp: number, ms: number, dir = 1) { if (this.lite) return; this.shakeAmp = amp; this.shakeDur = ms; this.shakeT = ms; this.shakeDir = dir }
  private punch() { if (!this.lite) this.punchT = 1 }
  private flash(a: Actor, color: number, ms: number) { a.glow(color, 1.6); setTimeout(() => a.glow(0, 0), ms) }
  private burst(at: THREE.Vector3, n: number, colors: number[], dir: number, speed = 2.4, size = 0.09, spread = Math.PI / 2) {
    if (this.lite) n = Math.ceil(n / 3)
    for (let i = 0; i < n; i++) {
      const s = size * (0.6 + Math.random() * 0.8)
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], emissive: colors[i % colors.length], emissiveIntensity: 0.35 }))
      m.position.copy(at); m.castShadow = true; this.scene.add(m)
      const a = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * spread, up = 0.6 + Math.random() * 1.4
      this.particles.push({ m, v: new THREE.Vector3(Math.cos(a) * speed * (0.5 + Math.random()), up * speed * 0.6, (Math.random() - 0.5) * speed * 0.8), life: 0.45 + Math.random() * 0.35, age: 0, spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0) })
    }
  }
  private ring(at: THREE.Vector3, color: number) {
    if (this.lite) return
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 24), new THREE.MeshBasicMaterial({ color, transparent: true }))
    m.position.copy(at); m.rotation.y = Math.PI / 2; this.scene.add(m); this.particles.push({ m, v: new THREE.Vector3(), life: 0.38, age: 0, spin: new THREE.Vector3(), ring: true })
  }
  private head(a: Actor) { const b = new THREE.Box3().setFromObject(a.root); return new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * 0.55, (b.min.z + b.max.z) / 2) }
  /** Screen position (0–1) of an actor's head, for the HTML damage numbers. */
  screenOf(which: 'hero' | 'foe') { const a = which === 'hero' ? this.hero : this.foe; if (!a) return null; const p = this.head(a).add(new THREE.Vector3(0, 0.55, 0)).project(this.camera); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 } }

  /* ---------- choreography ---------- */
  async strike(crit: boolean, ko: boolean) {
    await this.ready; const H = this.hero!, F = this.foe; if (!F) return
    const id = ++this.run, alive = () => id === this.run, heavy = crit || ko
    H.root.position.copy(H.home); F.root.position.copy(F.home)
    const reach = F.home.x - H.home.x - 0.9
    // wind-up
    H.play('crouch', { loop: false, fade: 0.05 })
    await this.tween(heavy ? 170 : 120, t => { H.root.position.x = H.home.x - 0.18 * ease.out(t) }); if (!alive()) return
    this.cue('whoosh')
    // dash + swing
    H.play('attack-melee-right', { loop: false, fade: 0.04, speed: 1.3 })
    await this.tween(110, t => { H.root.position.x = H.home.x - 0.18 + (reach + 0.18) * ease.out(t) }); if (!alive()) return
    // contact: hit-stop, flash, debris, ring
    const at = this.head(F)
    this.cue(crit ? 'crit' : ko ? 'heavy' : 'impact'); this.cue('hit')
    this.flash(F, 0xffffff, heavy ? 90 : 55)
    this.burst(at, heavy ? 18 : 11, crit ? [0xffd60a, 0xffffff, 0xff8a00] : [0xffffff, 0xbfe9ff, 0x9fd8ff], 1)
    this.ring(at, crit ? 0xffd60a : 0xffffff); this.punch()
    await this.hitstop(heavy ? 110 : 75); if (!alive()) return
    // knockback + shake + hurt clip
    F.play(ko ? 'hurt' : 'hurt', { loop: false, fade: 0.03, speed: 1.4 })
    this.shake(ko ? 0.16 : crit ? 0.1 : 0.045, ko ? 340 : crit ? 240 : 120, 1)
    const kb = heavy ? 0.55 : 0.3
    this.tween(heavy ? 420 : 320, t => { F.root.position.x = F.home.x + kb * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) * (1 - ease.out(Math.max(0, t - 0.3) / 0.7)) })
    // recovery
    await this.tween(300, t => { H.root.position.x = H.home.x + reach * (1 - ease.inOut(t)) })
    if (!alive()) return
    if (ko) {
      const k = this.head(F)
      this.cue('boom'); this.cue('ko')
      this.burst(k, 26, [0xff3b6b, 0xffd60a, 0xffffff, 0xff8a00], 1, 3.2, 0.11, Math.PI * 2)
      this.burst(k.clone().setY(0.1), 10, [0x6b6680, 0x9a93b0], -1, 1.4, 0.14, Math.PI)
      this.shake(0.12, 300, -1)
      F.play('static', { fade: 0.1 })
      await this.tween(520, t => { F.root.rotation.z = -ease.out(t) * Math.PI / 2; F.root.position.y = -0.05 * t })
      H.play('emote-yes', { loop: false }); await sleep(700); if (alive()) H.play('idle')
      return
    }
    H.play('idle', { fade: 0.2 }); await sleep(250); if (alive()) F.play('idle', { fade: 0.2 })
  }

  async counter() {
    await this.ready; const H = this.hero!, F = this.foe; if (!F) return
    const id = ++this.run, alive = () => id === this.run
    H.root.position.copy(H.home); F.root.position.copy(F.home)
    const reach = F.home.x - H.home.x - 0.95
    // long wind-up with a red glow
    F.play(F.clips['jump'] ? 'jump' : 'attack-melee-right', { loop: false, fade: 0.05, speed: 1.6 })
    let g = 0; const glow = setInterval(() => F.glow(0xff2a3a, 0.35 + 0.35 * Math.sin((g += 0.6))), 30)
    await this.tween(this.lite ? 140 : 300, t => { F.root.position.x = F.home.x + 0.2 * ease.out(t); F.root.position.y = 0.35 * Math.sin(t * Math.PI / 2) }); clearInterval(glow); F.glow(0, 0)
    if (!alive()) return
    this.cue('whoosh')
    await this.tween(120, t => { F.root.position.x = F.home.x + 0.2 - (reach + 0.2) * ease.in(t); F.root.position.y = 0.35 * (1 - t) }); if (!alive()) return
    // impact
    const at = this.head(H)
    this.cue('heavy'); this.cue('hurt')
    this.flash(H, 0xff2a3a, 100); this.ring(at, 0xff3b6b)
    this.burst(at, 10, [0xff3b6b, 0xffffff], -1)
    this.burst(new THREE.Vector3(H.root.position.x, 0.08, H.root.position.z), 9, [0x8d88a0, 0x5f5a70], -1, 1.2, 0.12, Math.PI / 1.5)
    await this.hitstop(95); if (!alive()) return
    H.play('emote-no', { loop: false, fade: 0.03, speed: 1.3 })
    this.shake(0.11, 260, -1)
    this.tween(380, t => { H.root.position.x = H.home.x - 0.45 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) * (1 - ease.out(Math.max(0, t - 0.3) / 0.7)); H.root.rotation.z = 0.18 * Math.sin(t * Math.PI) })
    await this.tween(320, t => { F.root.position.x = F.home.x - reach * (1 - ease.inOut(t)) })
    if (!alive()) return
    H.root.rotation.z = 0; H.play('idle', { fade: 0.2 }); F.play('idle', { fade: 0.2 })
  }

  /* ---------- frame loop ---------- */
  private loop() {
    this.raf = 0
    if (!this.visible) return
    const dt = Math.min(0.05, this.clock.getDelta()), live = this.frozen > 0 ? 0 : dt
    this.hero?.mixer.update(live); this.foe?.mixer.update(live)
    const t = performance.now() / 1000
    this.torch.intensity = 13 + Math.sin(t * 9) * 1.2 + Math.sin(t * 23) * 0.8
    if (this.foe && this.warn) { const k = 0.5 + 0.5 * Math.sin(t * 14); this.foe.glow(0xff2a3a, 0.25 + 0.35 * k); this.bossLight.intensity = 4 + 5 * k }
    else if (this.foe && this.foeInfo && this.bossLight.intensity > 6.5) this.bossLight.intensity = 6
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.age += live
      if (p.ring) { const k = p.age / p.life; p.m.scale.setScalar(1 + k * 5); (p.m.material as THREE.MeshBasicMaterial).opacity = 1 - k }
      else { p.v.y -= 7 * live; p.m.position.addScaledVector(p.v, live); if (p.m.position.y < 0.04) { p.m.position.y = 0.04; p.v.y *= -0.35; p.v.x *= 0.6 }
        p.m.rotation.x += p.spin.x * live; p.m.rotation.y += p.spin.y * live; p.m.scale.setScalar(Math.max(0.01, 1 - (p.age / p.life) ** 2)) }
      if (p.age >= p.life) { this.scene.remove(p.m); p.m.geometry.dispose(); (p.m.material as THREE.Material).dispose(); this.particles.splice(i, 1) }
    }
    const c = this.camera
    c.position.copy(this.camBase)
    if (this.shakeT > 0) { this.shakeT -= dt * 1000; const d = Math.max(0, this.shakeT / this.shakeDur) ** 2, j = this.shakeAmp * d
      c.position.x += (Math.random() * 2 - 1) * j + this.shakeDir * j * 0.6; c.position.y += (Math.random() * 2 - 1) * j * 0.6 }
    if (this.punchT > 0) { this.punchT = Math.max(0, this.punchT - dt * 5) }
    c.fov = this.fovBase - 2.2 * Math.sin(this.punchT * Math.PI); c.updateProjectionMatrix()
    c.lookAt(0.05, 0.6, 0.2)
    this.renderer.render(this.scene, c)
    this.raf = requestAnimationFrame(this.loop)
  }
  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h
    // keep both fighters in view on narrow columns: pull the camera back as the frame gets taller
    const k = Math.max(1, 1.75 / Math.max(0.6, w / h)); this.camBase.set(0.15 * k, 1.9 + 0.45 * k, 4.3 * k); this.camera.updateProjectionMatrix()
  }
  dispose() { cancelAnimationFrame(this.raf); this.visible = false; this.renderer.dispose() }
}
