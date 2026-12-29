import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { BuiltWeapon } from './weapons3d'

type Side='R'|'L'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sides:Side[]=['R','L']

// All distances in fractions of character height. In the weapon frame +X is down,
// +Y points along the barrel and +Z is the shooter's right. The wrist is the origin
// of each glove, so a failed reach is visible (and measurable) rather than concealed.
function glove(kind:'grip'|'support'|'string', wrist:T.Vector3) {
  const group=new T.Group()
  const pieces:T.BufferGeometry[][]=[[],[],[]]
  const pad=(m:number,x:number,y:number,z:number,a:number,b:number,c:number)=>{
    pieces[m].push(new T.SphereGeometry(1,12,8).scale(a,b,c).translate(x,y,z))
  }
  const finger=(pts:number[][],r=.0052)=>{
    const line=new T.CatmullRomCurve3(pts.map(p=>V().fromArray(p)))
    pieces[1].push(new T.TubeGeometry(line,12,r,7,false))
    for(const p of [pts[0],pts[pts.length-1]])pad(1,p[0],p[1],p[2],r,r,r)
  }
  const {x,y,z}=wrist
  pad(0,x,y,z,.021,.020,.020)
  pad(2,x,y-.007,z,.0213,.0045,.0204)
  if(kind==='support'){
    // Cup the fore-end. Fingers wrap up its far wall and thumb runs down the near wall.
    pad(0,(x+.026)/2,(y-.009)/2,(z-.010)/2,.016,.018,.019)
    pad(0,.026,-.009,-.010,.012,.030,.021)
    pad(0,.021,-.001,-.017,.016,.024,.010)
    for(let i=0;i<4;i++){
      const d=.0165-i*.011
      finger([[.026,d,-.009],[.024,d,.009],[.017,d,.018],[.006,d,.019],[.001+i*.002,d,.018]],.0051-i*.00018)
    }
    finger([[.022,-.021,-.016],[.012,-.014,-.021],[.005,.002,-.02],[.004,.016,-.018]],.0062)
  }else if(kind==='grip'){
    pad(0,.005,-.014,.016,.026,.019,.012)
    pad(0,.005,-.016,.005,.023,.011,.016)
    for(let i=0;i<4;i++){
      const a=i*.0107-.015
      const trigger=i===0?.004:0
      finger([[a,-.006,.018],[a,.009+trigger,.016],[a,.016+trigger,.006],[a,.015+trigger,-.009],[a,.005+trigger,-.014]],.00515-i*.00016)
    }
    finger([[-.006,-.018,.018],[-.016,-.018,.001],[-.015,-.012,-.015],[-.008,.001,-.017]],.0061)
  }else{
    pad(0,.004,-.016,-.016,.023,.024,.012)
    for(const a of [-.013,.003,.014,.024]){
      finger([[a,-.015,-.013],[a,.003,-.012],[a,.006,-.002],[a,.001,.005],[a,-.005,.005]],.00455)
    }
    finger([[-.011,-.023,-.015],[-.018,-.015,-.011],[-.011,-.006,.004]],.006)
  }
  // Bake each material into one draw call. No extra skinned meshes or per-frame tessellation.
  for(const [i,list] of pieces.entries()){
    const geometry=mergeGeometries(list)
    geometry.translate(-x,-y,-z)
    const mat=new T.MeshStandardMaterial({color:[0x302438,0x76505a,0xffbd63][i],roughness:.65,metalness:i===2?.52:.04})
    group.add(new T.Mesh(geometry,mat))
    for(const piece of list)piece.dispose()
  }
  return group
}

export class DualGrip {
  private lift=0
  private motion=0
  private release=0
  private yaw=-.45
  private pitch=0
  private bow:boolean
  private fore:number
  private grip:number
  private gloves:Record<Side,T.Group>
  // Both arm chains solve against these exact local wrist sockets on every frame.
  readonly sockets={R:V(.051,-.032,.021),L:V(.039,-.030,-.024)}
  private holder:T.Group
  private built:BuiltWeapon
  private fitted:boolean
  private dancer:boolean
  private clearance:number
  private sleeves:boolean
  constructor(holder:T.Group, built:BuiltWeapon, hands:Record<string,T.Bone>,id:string,weapon:string){
    this.fitted=id==='ivory'
    this.dancer=id==='phoenix'
    this.clearance=({ivory:.022,visor:.033,phoenix:.068,shinobi:.035,summer:.024,bentham:.018,alf:.016} as Record<string,number>)[id]??0
    this.sleeves=id==='mielsie'
    this.holder=holder
    this.built=built
    this.bow=built.hold==='bow'
    const imported=weapon==='stm556'
    this.fore=(built.fore??0)+(this.dancer&&!imported?.011:0)
    this.grip=this.bow||built.tip.position.y>.3?0:-.02*built.obj.scale.y
    if(this.dancer&&!imported)this.sockets.L.z=-.048
    if(this.sleeves){this.sockets.L.x=.050;if(!this.bow)this.sockets.R.x=.065}
    if(this.bow)this.sockets.L.set(.009,-.036,-.025)
    this.gloves={R:glove('grip',V(this.sleeves&&!this.bow?.032:.018,-.032,.021)),L:glove(this.bow?'string':'support',this.sockets.L)}
    if(imported){
      this.clearance=({shinobi:.086,phoenix:.096,alf:.024,mielsie:.026,ruby:.026} as Record<string,number>)[id]??.055
      // Palm pads meet the underside of the vented handguard and the sloped grip.
      this.sockets.L.x-=.008
      this.sockets.R.x+=.014
      this.grip=-.006
    }
    for(const s of sides)hands['Hand'+s].add(this.gloves[s])
    if(!this.bow && !imported){
      // A solid underside and a full-length pistol grip even on shorter characters.
      const rail=new T.Mesh(new T.BoxGeometry(.020,.076,.028),new T.MeshStandardMaterial({color:0x906039,roughness:.58}))
      rail.position.set(.008,this.fore,0)
      const handle=new T.Mesh(new T.BoxGeometry(.052,.021,.019),new T.MeshStandardMaterial({color:0x292537}))
      handle.position.set(.031,this.grip,0)
      holder.add(rail,handle)
    }
  }

  update(root:T.Object3D,bones:Record<string,T.Bone>,aim:T.Vector3|undefined,dt:number,
    aiming:boolean,running:boolean,kick:number,tuck:number,reach:(s:Side,target:T.Vector3,pole:T.Vector3)=>void) {
    const {holder,built,bow,sockets}=this
    const joint=(n:string)=>root.worldToLocal(bones[n].getWorldPosition(V()))
    const upper={L:joint('UpperArmL'),R:joint('UpperArmR')}
    const center=upper.L.clone().lerp(upper.R,.5)
    const span=(s:Side)=>{
      const elbow=joint('LowerArm'+s)
      return upper[s].distanceTo(elbow)+elbow.distanceTo(joint('Hand'+s))
    }
    const length={R:span('R'),L:span('L')}
    const arm=Math.min(length.R,length.L)
    this.motion+=dt
    this.lift+=((aiming?1:0)-this.lift)*(1-Math.exp(-dt*(aiming?19:10)))
    const raise=this.lift,pump=running?Math.sin(this.motion*12):0
    const d=aim&&!running?root.worldToLocal(aim.clone()).sub(center):V(1,0,0)
    const smooth=1-Math.exp(-dt*17)
    this.yaw+=(T.MathUtils.clamp(Math.atan2(d.z,d.x),-.67,.22)*(1-.18*tuck)-this.yaw)*smooth
    this.pitch+=(T.MathUtils.clamp(Math.atan2(d.y,Math.hypot(d.x,d.z)),-.24,.17)-this.pitch)*smooth
    const yaw=this.fitted?(bow?-.06:T.MathUtils.clamp(this.yaw-.11,-.8,-.55)):this.yaw-.09*(1-raise)-.09*tuck-(bow?0:2.9*this.clearance)
    const f=V(Math.cos(yaw),0,Math.sin(yaw)),up=V(0,1,0),side=V().crossVectors(f,up)
    const elev=(bow?.16:-.38+.06*pump)*(1-raise)+this.pitch*raise*(bow?.23:1)+(bow?.065:.146)*kick+.13*tuck
    const barrel=f.clone().multiplyScalar(Math.cos(elev)).addScaledVector(up,Math.sin(elev))
    const down=V().crossVectors(barrel,side)
    holder.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(down,barrel,side))
    const pos=holder.position.copy(center)
    const bob=.004*Math.sin(this.motion*3.1)+.012*pump
    if(bow){
      holder.rotateY(this.fitted?-.55:.19)
      const fired=built.arrow?.visible===false
      this.release+=((fired?1:0)-this.release)*(1-Math.exp(-dt*32))
      const rest=built.stringRest??.086
      const pull=rest+Math.max(.014,arm-.227)*raise
      const nock=V(0,-pull,-.039).lerp(V(0,-rest,-.039),this.release)
      sockets.L.set(.009,nock.y-.036,nock.z-.025)
      built.draw?.(nock)
      pos.addScaledVector(f,arm*(1.015+.125*raise)).addScaledVector(up,-.040+.036*raise+bob+(this.dancer?.030:0)).addScaledVector(side,this.dancer?.100:.048)
    }else{
      sockets.R.y=this.grip-.032
      sockets.L.y=this.fore-.030
      pos.addScaledVector(f,arm*.69+.014*raise-.014*kick+.40*this.clearance)
        .addScaledVector(up,-.083+.066*raise+.009*kick+bob).addScaledVector(side,.089+.84*this.clearance)
    }
    // Project the common weapon origin into the intersection of both reach spheres.
    // Moving the whole frame preserves barrel, trigger, palm and fingertip contact.
    const delta={R:sockets.R.clone().applyQuaternion(holder.quaternion),L:sockets.L.clone().applyQuaternion(holder.quaternion)}
    // The asymmetric sculpt rests with its right shoulder behind the chest.
    // Place the wrist outside the rib cage first, then fit both reach spheres.
    if(this.fitted){
      const offset=bow?V(.192,.04+.015*raise,.070)
        :V(.154-.008*kick,-.058+.022*raise+bob,this.fore<.12?.095:.13)
      pos.copy(center).add(offset).sub(delta.R)
    }
    for(let i=0;i<8;i++){
      let changed=false
      for(const s of sides){
        const diff=pos.clone().add(delta[s]).sub(upper[s]),r=length[s]*(this.fitted?.95:bow&&s==='R'?.985:.965)
        if(diff.lengthSq()>r*r){pos.addScaledVector(diff,r/diff.length()-1);changed=true}
      }
      if(!changed)break
    }
    holder.updateWorldMatrix(true,true)
    for(const s of sides){
      const target=root.localToWorld(pos.clone().add(delta[s]))
      const pole=side.clone().multiplyScalar(s==='R'?(bow?1.38:this.sleeves?.24:.82):-.68).addScaledVector(up,bow&&s==='L'?-.47:-1)
        .addScaledVector(f,-.34).transformDirection(root.matrixWorld)
      if(this.fitted)pole.set(-.36,-.43,s==='L'?-1:1).transformDirection(root.matrixWorld)
      reach(s,target,pole)
      const hand=bones['Hand'+s],g=this.gloves[s]
      // Orient from the weapon, translate from the actual wrist. Compensate for
      // inherited pose squash without moving either hand off the solved joint.
      hand.updateWorldMatrix(true,false)
      g.matrixAutoUpdate=false
      g.matrix.copy(hand.matrixWorld).invert().multiply(holder.matrixWorld).setPosition(0,0,0)
      g.matrixWorldNeedsUpdate=true
    }
  }
  dispose(){
    for(const root of [this.holder,...Object.values(this.gloves)])root.traverse(o=>{
      const mesh=o as T.Mesh
      if(!mesh.isMesh)return
      mesh.geometry.dispose()
      for(const m of [mesh.material].flat())m.dispose()
    })
  }
}
