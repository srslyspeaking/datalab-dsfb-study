import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { BuiltWeapon } from './weapons3d'

type Side='R'|'L'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sides:Side[]=['R','L']

// All distances in fractions of character height. In the weapon frame +X is down,
// +Y points along the barrel and +Z is the shooter's right. The wrist is the origin
// of each glove, so a failed reach is visible (and measurable) rather than concealed.
function glove(kind:'grip'|'support'|'string'|'relaxed', wrist:T.Vector3) {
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
  if(kind==='relaxed'){
    pad(0,0,.015,0,.019,.022,.012)
    for(let i=0;i<4;i++){
      const a=i*.0105-.016,end=.061-.002*Math.abs(i-1)-.004*Math.max(0,i-2)
      finger([[a,.026,0],[a,.041,.002],[a,.050,.009],[a,end,.015]],.0051-i*.00017)
    }
    finger([[-.011,.010,0],[-.021,.020,.008],[-.021,.035,.016]],.006)
  }else if(kind==='support'){
    // Cup the fore-end. Fingers wrap up its far wall and thumb runs down the near wall.
    const base=V(x,y,z),palm=V(.026,-.009,-.010),axis=palm.clone().sub(base)
    const bridge=new T.CylinderGeometry(.017,.018,axis.length(),12)
    bridge.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize()))
    const mid=base.lerp(palm,.5)
    pieces[0].push(bridge.translate(mid.x,mid.y,mid.z))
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

// The pivot is the wrist, not the top of the receiver. Both the palm and
// the gun are children of the same frame throughout recoil and the drop.
export function fitSidearm(frame:T.Group,gun:T.Group,side:Side,blaster:boolean){
  const wrist=V(.018,-.032,.021)
  const hand=glove('grip',wrist)
  const sign=side==='L'?-1:1
  hand.scale.z=sign
  gun.position.set(-wrist.x-(blaster?.030:.021),-wrist.y+(blaster?0:.005),-wrist.z*sign)
  hand.traverse(o=>{o.userData.glove=true})
  frame.add(hand)
}

export class DualGrip {
  private shotgun=false
  private lift=0
  turn=0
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
  private relaxed:T.Group
  private pad=V()
  private reachForward:number
  private shoulder:T.Vector3
  private depth:number
  private angle:number
  private height:number
  private outset:number
  constructor(holder:T.Group, built:BuiltWeapon, hands:Record<string,T.Bone>,id:string,weapon:string){
    this.fitted=id==='ivory'
    this.dancer=id==='phoenix'
    // In bind space the deltoid thickness and collar angle differ considerably.
    // Forward travel of the left clavicle lets the elbow pass outside the ribs.
    this.shoulder=hands.UpperArmL.position.clone()
    this.reachForward=({ivory:.039,visor:.046,phoenix:.057,mielsie:.038,shinobi:.035,sylvaris:.041} as Record<string,number>)[id]??.029
    this.depth=({visor:.043,ivory:.022,sol:.030,phoenix:.046,mielsie:.034,summer:.027,shinobi:.030,bentham:.021,ruby:.022} as Record<string,number>)[id]??.027
    this.outset=({ivory:.023,visor:.019,sol:.022,shinobi:.023,phoenix:.026,summer:.021,mielsie:.024} as Record<string,number>)[id]??.012
    this.angle=id==='visor'?.405:this.dancer?.21:.29
    this.height=({shinobi:.012,ruby:.004,summer:.006,phoenix:.029,bentham:.004} as Record<string,number>)[id]??.012
    this.holder=holder
    this.built=built
    this.bow=built.hold==='bow'
    const rose=weapon==='rosebolt', matcha=weapon==='matchax', bull=weapon==='aether', imported=bull||matcha||rose||weapon==='stm556'
    this.shotgun=matcha
    if(matcha){
      // Corrections in bind space for the thicker, shorter shotgun stock.
      const fit:Record<string,[number,number,number]>={
        ruby:[.031,.003,-.010],summer:[.033,.013,-.009],bentham:[.026,.004,-.010],
        alf:[.032,.003,.004],shinobi:[.035,.022,.013],sol:[.040,.015,.010],
        ivory:[.030,.015,-.005],visor:[.050,.013,.008],phoenix:[.076,.023,.023],
        mielsie:[.046,.018,.010],
      }
      const seat=fit[id]
      if(seat)[this.depth,this.outset,this.height]=seat
    }
    this.fore=built.fore??0
    this.grip=imported?-.006:this.bow||built.tip.position.y>.3?0:-.02*built.obj.scale.y
    if(this.bow){
      this.sockets.L.set(.009,-.036,-.025)
    }else{
      this.pad.set((bull?.027:matcha?.066:imported?.019:.009)*built.obj.scale.y,built.butt!,0)
      // A rubber shoulder pad spans the stock face, including slim stocks
      // whose rear polygon is narrower than the shoulder seam.
      const rubber=new T.Mesh(new T.BoxGeometry(.061,.014,.032),new T.MeshStandardMaterial({color:0x332c38,roughness:.88}))
      rubber.position.copy(this.pad)
      if(!bull)holder.add(rubber)
      this.sockets.R.set(imported?.065:.051,this.grip-.032,.021)
      this.sockets.L.set(rose?.077:imported?.031:.039,this.fore-.050,this.dancer?-.049:-.033)
      if(bull){
        const scale=built.obj.scale.y
        this.sockets.R.set(.085*scale+.018,-.015*scale-.032,.021)
        this.sockets.L.x=.039*scale+.024
      }
      if(matcha){
        // The fore-end underside is 0.053 below the bore, the top of
        // the cupped palm is 0.025 above the wrist. Scale only the gun.
        const k=built.obj.scale.y
        this.sockets.L.x=.053*k+.024
        this.sockets.R.set(.081*k+.018,-.012*k-.032,.021)
      }
    }
    const palmR=V(.018,-.032,.021),palmL=this.bow?this.sockets.L:V(.039,-.050,this.sockets.L.z)
    this.gloves={R:glove('grip',palmR),L:glove(this.bow?'string':'support',palmL)}
    this.relaxed=glove('relaxed',V())
    this.relaxed.visible=false
    hands.HandL.add(this.relaxed)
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
    aiming:boolean,running:boolean,kick:number,tuck:number,trail:number,limp:number,reach:(s:Side,target:T.Vector3,pole:T.Vector3)=>void) {
    const {holder,built,bow,sockets}=this
    const joint=(n:string)=>root.worldToLocal(bones[n].getWorldPosition(V()))
    if(!bow)bones.UpperArmL.position.copy(this.shoulder)
    const upper={L:joint('UpperArmL'),R:joint('UpperArmR')}
    const right=upper.R.clone().sub(upper.L).setY(0).normalize()
    const front=V(0,1,0).cross(right)
    if(!bow){
      const advance=(1-limp)*this.reachForward
      upper.L.addScaledVector(front,advance).addScaledVector(right,-.25*advance)
      const collar=bones.UpperArmL.parent!
      bones.UpperArmL.position.copy(collar.worldToLocal(root.localToWorld(upper.L.clone())))
    }
    const center=upper.L.clone().lerp(upper.R,.5)
    const span=(s:Side)=>{
      const elbow=joint('LowerArm'+s)
      return upper[s].distanceTo(elbow)+elbow.distanceTo(joint('Hand'+s))
    }
    const length={R:span('R'),L:span('L')}
    const arm=Math.min(length.R,length.L)
    this.motion+=dt
    this.lift+=((aiming?1:0)-this.lift)*(1-Math.exp(-dt*(aiming?13:9)))
    const raise=this.lift,pump=running?Math.sin(this.motion*12):0
    const mark=aim?root.worldToLocal(aim.clone()):undefined
    const d=mark?mark.clone().sub(center):V(1,0,0)
    const smooth=1-Math.exp(-dt*17)
    this.yaw+=(T.MathUtils.clamp(Math.atan2(d.z,d.x),-.67,.22)*(1-.18*tuck)-this.yaw)*smooth
    this.pitch+=(T.MathUtils.clamp(Math.atan2(d.y,Math.hypot(d.x,d.z)),-1.15,.59)-this.pitch)*smooth
    const up=V(0,1,0)
    const yaw0=Math.atan2(front.z,front.x)
    const bob=.004*Math.sin(this.motion*3.1)+.012*pump
    const pos=holder.position.copy(center)
    const orient=(yaw:number,pitch:number,roll=0)=>{
      const f=V(Math.cos(yaw),0,Math.sin(yaw))
      const side=f.clone().cross(up)
      const barrel=f.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch))
      const down=barrel.clone().cross(side)
      return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(down,barrel,side))
        .multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),roll))
    }
    const offset=(s:Side)=>sockets[s].clone().applyQuaternion(holder.quaternion)
    if(bow){
      const yaw=this.yaw-.09*(1-raise)-.09*tuck
      const f=V(Math.cos(yaw),0,Math.sin(yaw)),side=f.clone().cross(up)
      holder.quaternion.copy(orient(yaw,.16*(1-raise)+this.pitch*raise*.23+.065*kick+.13*tuck,this.fitted?-.55:.19))
      const fired=built.arrow?.visible===false
      this.release+=((fired?1:0)-this.release)*(1-Math.exp(-dt*32))
      const rest=built.stringRest??.086
      const pull=rest+Math.max(.014,arm-.227)*raise
      const nock=V(0,-pull,-.039).lerp(V(0,-rest,-.039),this.release)
      sockets.L.set(.009,nock.y-.036,nock.z-.025)
      built.draw?.(nock)
      pos.addScaledVector(f,arm*(1.015+.125*raise)).addScaledVector(up,-.040+.036*raise+bob+(this.dancer?.030:0)).addScaledVector(side,this.dancer?.100:.048)
      if(this.fitted)pos.copy(center).add(V(.192,.04+.015*raise,.070)).sub(offset('R'))
      // Aim along the nocked shaft. The string and shelf sit off the bow centreline.
      // Re-project both grips after each correction, including during a steep dive.
      const shaft=V(0,.07,-.018).sub(nock).normalize()
      const lock=T.MathUtils.smoothstep(raise,.08,.91)*(1-this.release)
      const base=holder.quaternion.clone()
      for(let i=0;i<5;i++){
        if(mark&&lock>0){
          const dir=shaft.clone().applyQuaternion(base)
          const line=mark.clone().sub(pos).sub(nock.clone().applyQuaternion(holder.quaternion)).normalize()
          const target=new T.Quaternion().setFromUnitVectors(dir,line).multiply(base)
          holder.quaternion.copy(base).slerp(target,lock)
        }
        for(const s of sides){
          const diff=pos.clone().add(offset(s)).sub(upper[s]),r=length[s]*(this.fitted?.95:s==='R'?.985:.965)
          if(diff.lengthSq()>r*r)pos.addScaledVector(diff,r/diff.length()-1)
        }
      }
    }else{
      // The rear face pivots on the moving deltoid. Recoil compresses the
      // shoulder pocket by a few millimetres, never translates the gun away.
      const seat=upper.R.clone().addScaledVector(front,this.depth-(this.shotgun?.007:.004)*kick)
        .addScaledVector(right,this.outset).addScaledVector(up,this.height)
      // Pivot the stance to meet the shot line. Solve from the actual butt
      // and the height of the bore instead of aiming from the torso centre.
      const ray=mark?mark.clone().sub(seat):V(2,0,0)
      const az=Math.atan2(ray.z,Math.max(.15,ray.x))
      const bore=this.pad.x-built.tip.position.x*built.obj.scale.y
      const pitchToTarget=Math.atan2(ray.y,Math.hypot(ray.x,ray.z))-Math.asin(T.MathUtils.clamp(bore/Math.max(.1,ray.length()),-.3,.3))
      const roll=-.27*(1-raise)
      const pitch=((-.55+.06*pump)+.012*Math.sin(3*this.motion))*(1-raise)+
        T.MathUtils.clamp(pitchToTarget,-1.15,.64)*raise+(this.shotgun?.135:.116)*kick
      const desiredYaw=az-Math.sin(roll)*bore/Math.max(.15,Math.hypot(ray.x,ray.z))
      const cross=this.angle
      const turn=T.MathUtils.clamp(this.turn+yaw0-desiredYaw-cross,-.37,.64)
      this.turn+=((running?0:turn*(1-limp))-this.turn)*(1-Math.exp(-dt*24))
      // Lock the stock to the shoulder. Slide the support palm along the rail
      // when the far socket is out of reach, without steering the barrel off target.
      const yaw=T.MathUtils.clamp(desiredYaw,yaw0-.98,yaw0+.65)
      holder.quaternion.copy(orient(yaw,pitch,roll))
      pos.copy(seat).sub(this.pad.clone().applyQuaternion(holder.quaternion))
      const palm=upper.L.clone().sub(pos).applyQuaternion(holder.quaternion.clone().invert())
      const lateral=(palm.x-sockets.L.x)**2+(palm.z-sockets.L.z)**2
      const slide=Math.sqrt(Math.max(0,(length.L*.975)**2-lateral))
      sockets.L.y=T.MathUtils.clamp(palm.y+slide,Math.min(.014,this.fore-.050),this.fore-.050)
    }
    const wrist={R:pos.clone().add(offset('R')),L:pos.clone().add(offset('L'))}
    if(limp>0){
      // Release the left hand first. The right wrist carries the entire prop
      // through an outward arc, so even mid-transition the trigger stays held.
      const swing=Math.sin(limp*Math.PI)
      const arc=.27*tuck+.14*trail+.25*swing
      const drift=.04*Math.sin(this.motion*4)+.09*pump
      const loose=(s:Side)=>{
        const dir=s==='R'?1:-1
        const reach=length[s]
        return upper[s].clone().addScaledVector(front,reach*(.235+dir*drift+.25*arc))
          .addScaledVector(right,dir*reach*((s==='R'?.31:.21)+.52*arc))
          .addScaledVector(up,-reach*((s==='R'?.865:.926)-.43*arc))
      }
      wrist.R.lerp(loose('R'),limp).addScaledVector(right,.06*swing).addScaledVector(front,.048*swing)
      wrist.L.lerp(loose('L'),T.MathUtils.smoothstep(limp,0,.91)).addScaledVector(front,.062*swing)
        .addScaledVector(right,-.042*swing)
      for(const s of sides){
        wrist[s].sub(upper[s]).clampLength(0,.977*length[s]).add(upper[s])
      }
      const dropped=orient(yaw0+.21+arc,bow?-.38:-1.22+arc+drift,bow?-.5:-.26)
      holder.quaternion.slerp(dropped,limp)
      pos.copy(wrist.R).sub(offset('R'))
    }
    holder.updateWorldMatrix(true,true)
    for(const s of sides){
      const target=root.localToWorld(wrist[s])
      const pole=right.clone().multiplyScalar(s==='R'?(bow?1.38:1.04):-.74).addScaledVector(up,bow&&s==='L'?-.47:-1)
        .addScaledVector(front,-.40).transformDirection(root.matrixWorld)
      if(!bow&&s==='L')pole.copy(right).multiplyScalar(this.dancer?-1.35:-1.6).addScaledVector(up,(this.dancer?-1.2:-.42)-.9*limp)
        .addScaledVector(front,(this.dancer?.47:.14)-.58*limp).transformDirection(root.matrixWorld)
      if(this.fitted&&bow)pole.set(-.36,-.43,s==='L'?-1:1).transformDirection(root.matrixWorld)
      reach(s,target,pole)
      const hand=bones['Hand'+s],g=this.gloves[s]
      hand.updateWorldMatrix(true,false)
      const open=s==='L'&&limp>.17
      g.visible=!open
      const gloveFrame=open?this.relaxed:g
      if(s==='L')this.relaxed.visible=open
      gloveFrame.matrixAutoUpdate=false
      const m=gloveFrame.matrix.copy(hand.matrixWorld).invert()
      if(open){
        const q=holder.quaternion.clone().slerp(orient(yaw0,-1.34+.1*tuck,-.18),T.MathUtils.smoothstep(limp,.17,.85))
        m.multiply(root.matrixWorld).multiply(new T.Matrix4().makeRotationFromQuaternion(q))
      }else m.multiply(holder.matrixWorld)
      m.setPosition(0,0,0)
      gloveFrame.matrixWorldNeedsUpdate=true
    }
  }
  dispose(){
    for(const root of [this.holder,this.relaxed,...Object.values(this.gloves)])root.traverse(o=>{
      const mesh=o as T.Mesh
      if(!mesh.isMesh)return
      mesh.geometry.dispose()
      for(const m of [mesh.material].flat())m.dispose()
    })
  }
}
