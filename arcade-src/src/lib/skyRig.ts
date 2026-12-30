import * as T from 'three'

// Motion lives above the actor root: local weapon and foot solvers can keep
// their own reference frame. The rig is excluded from hit and aim bounds.
export class SkyRig {
  readonly lift=new T.Group()
  private drive:T.Group
  private fins:T.Mesh[]
  private jets:T.Mesh[]=[]
  private geo=new T.ConeGeometry(.022,1,7)
  private flame=new T.MeshBasicMaterial({color:0x79faff,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false})
  private shell=new T.MeshStandardMaterial({color:0x384459,metalness:.5,roughness:.4})
  private bar=new T.BoxGeometry(.145,.118,.24)
  private time=0
  private energy=0
  private target=0
  private bank=0
  private reaction=0
  private impulse=0
  attack=0
  spin=0
  shot=0
  // Remapped timing of the 2.9 s skill. Limit camera excursion for the quiz panel.
  wind(t:number,crit:boolean,ranged:boolean,lite:boolean){
    const smooth=T.MathUtils.smoothstep
    const dart=smooth(t,.14,.29),rise=smooth(t,.10,.46),dive=smooth(t,.55,1)
    this.spin=crit&&!lite?Math.PI*2*smooth(t,.17,.72):0
    this.shot=crit&&!lite?t*.43:0
    const peak=crit?.46:.23
    this.thrust(peak*rise-(peak+(ranged?-.10:.11))*dive-.075*Math.sin(Math.PI*smooth(t,0,.25)),dart)
    return -.10*Math.sin(Math.PI*smooth(t,0,.22))+.64*dart+.36*smooth(t,.3,1)
  }
  recover(t:number,crit:boolean,ranged:boolean,lite:boolean){
    this.shot=crit&&!lite?.43+.57*t:0
    const u=T.MathUtils.smoothstep(t,0,1)
    this.thrust((ranged?.10:-.11)*(1-u)+(crit?.28:.16)*Math.sin(Math.PI*t),1-u)
  }
  reset(){
    this.spin=this.shot=0
    this.thrust(0,0)
    this.lift.rotation.y=0;this.lift.position.x=this.lift.position.z=0
  }
  camera(c:T.PerspectiveCamera,look:T.Vector3){
    const t=this.shot,s=T.MathUtils.smoothstep
    const near=s(t,0,.29)-s(t,.34,.43)
    const exit=s(t,.64,.85)-s(t,.86,1)
    const arc=s(t,0,.38)-s(t,.62,1)
    c.position.x+=arc*.62-.28*near
    c.position.y+=.16-.37*near+.18*exit
    c.position.z+=.62-.43*near-.28*exit
    look.x-=.15
    look.y+=.23+this.attack*.4
  }
  constructor(model:T.Group){
    this.drive=model.clone(true)
    this.fins=['FinL','FinR'].map(n=>this.drive.getObjectByName(n) as T.Mesh)
    // Only flex the distal plates. Keep the root and the pack rigid and share the textures.
    for(const fin of this.fins){
      const geo=fin.geometry=fin.geometry.clone(), pos=geo.getAttribute('position')
      const flex=new T.BufferAttribute(new Float32Array(pos.count*3),3)
      for(let j=0;j<pos.count;j++){
        const x=pos.getX(j),y=pos.getY(j)
        const w=T.MathUtils.smoothstep(Math.hypot(x,y),.16,.94)
        flex.setXYZ(j,.043*w*Math.sign(x),.019*w,.056*w)
      }
      geo.morphTargetsRelative=true
      geo.morphAttributes.position=[flex]
      fin.updateMorphTargets()
    }
    const plate=new T.Mesh(this.bar,this.shell)
    plate.position.z=-.064
    this.drive.add(plate)
    for(const side of [-1,1]){
      const jet=new T.Mesh(this.geo,this.flame)
      jet.position.set(side*.117,-.21,.04)
      jet.rotation.z=Math.PI
      jet.rotation.x=-.58
      this.jets.push(jet)
      this.drive.add(jet)
    }
    this.lift.position.y=.35
  }
  mount(actor:T.Object3D,scene:T.Scene){
    scene.add(this.lift,this.drive)
    this.lift.add(actor)
    this.reset();this.impulse=0
  }
  burst(){this.impulse=1}
  thrust(height:number,power:number){
    this.attack=height
    this.target=power
  }
  advance(dt:number,lite:boolean,hit:boolean,moving:boolean){
    this.time+=dt
    const t=this.time
    this.impulse*=Math.exp(-dt*5)
    this.reaction+=(Number(hit)-this.reaction)*(1-Math.exp(-dt*(hit?13:6)))
    this.energy+=(Math.max(this.target,this.impulse,hit?.34:moving?.54:.05)-this.energy)*(1-Math.exp(-dt*10))
    const bob=(lite?.013:.058)*(Math.sin(t*2.33)+.14*Math.sin(t*4.66-.65))
    this.lift.position.y=.36+bob+this.attack*(lite?.37:1)
    this.lift.rotation.y=0;this.lift.position.x=this.lift.position.z=0
    this.lift.updateWorldMatrix(true,false)
  }
  follow(root:T.Object3D,body:T.Object3D,bones:Record<string,T.Bone>,_hit:boolean,lite:boolean){
    const t=this.time,e=this.energy,k=lite?.38:1
    const rigged=!!(bones.UpperArmR&&bones.UpperArmL)
    // Apply the stunt after solving both grips, about the actor, not the scene origin.
    const a=this.spin,x=root.position.x,z=root.position.z
    this.lift.rotation.y=a
    this.lift.position.x=x-x*Math.cos(a)-z*Math.sin(a)
    this.lift.position.z=z+x*Math.sin(a)-z*Math.cos(a)
    this.lift.updateWorldMatrix(true,false)
    const p=this.drive.position
    if(rigged){
      bones.UpperArmR.getWorldPosition(p)
      p.lerp(bones.UpperArmL.getWorldPosition(new T.Vector3()),.5)
      p.y-=.042
    }else{
      root.getWorldPosition(p);p.y+=.65
    }
    // Local +Z points away from the back plate. Fold blades towards
    // the slipstream without letting them cross the shoulder line.
    const yaw=a+root.rotation.y+(rigged?body.rotation.y-Math.PI/2:-Math.PI)
    const back=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw))
    p.addScaledVector(back,rigged?.165:.275)
    this.drive.scale.setScalar(rigged?1.03:1.04)
    this.bank=(.12-.33*this.reaction)*e
    this.drive.rotation.set(-.16-.13*e,yaw,.034*Math.sin(t*2.33)*k+this.bank,'YXZ')
    // A continuous beat with a quicker downstroke. Bracing dampens the stroke
    // without pausing its clock when the hero raises a weapon.
    const phase=t*4.66-.62+.095*Math.sin(t*1.52)
    const beat=Math.sin(phase)+.15*Math.sin(2*phase+.3)
    const sweep=Math.sin(phase-.85), amplitude=k*(1-.63*e)
    const fan=(rigged?.30:.49)+amplitude*.126*beat+k*(.37-.60*this.reaction)*e
    const fold=(rigged?.23:.55)+.18*e+.112*amplitude*sweep
    const flex=amplitude*Math.sin(phase-1.09)
    for(let i=0;i<2;i++){
      const side=i?1:-1
      const fin=this.fins[i]
      fin.rotation.set(-.064*amplitude*sweep,-side*fold,side*fan,'YZX')
      fin.morphTargetInfluences![0]=flex
      const jet=this.jets[i],len=.18+.25*e+.022*Math.sin(t*16+side)
      jet.scale.set(1+.36*e,len,1+.36*e)
      jet.position.y=-.075-len*.42
      jet.position.z=.06+len*.275
    }
    this.flame.opacity=.55+.34*e
  }
  dispose(){
    this.lift.removeFromParent()
    this.drive.removeFromParent()
    for(const fin of this.fins)fin.geometry.dispose()
    this.geo.dispose();this.flame.dispose();this.shell.dispose();this.bar.dispose()
  }
}
