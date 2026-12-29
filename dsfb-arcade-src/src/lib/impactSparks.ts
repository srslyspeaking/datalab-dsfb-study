import * as T from 'three'

// One fixed-capacity draw for the whole arena. The long streaks follow their
// velocity, shed heat, then bounce as embers. Nothing casts a shadow.
const capacity=192
const unit=new T.Vector3(0,1,0)
const clamp=T.MathUtils.clamp
export class ImpactSparks {
  readonly mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
  }),capacity)
  private readonly pool=Array.from({length:capacity},()=>({
    pos:new T.Vector3(),v:new T.Vector3(),tint:new T.Color(),age:0,life:0,radius:0,streak:false
  }))
  private readonly dummy=new T.Object3D()
  private readonly colour=new T.Color()
  private active=0
  private next=0
  constructor(scene:T.Scene){
    const m=this.mesh
    m.count=0;m.frustumCulled=false;m.renderOrder=16
    m.setColorAt(0,this.colour)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.instanceColor!.setUsage(T.DynamicDrawUsage)
    scene.add(m)
  }
  emit(at:T.Vector3,n:number,colors:number[],dir:number,speed:number,size:number,spread:number,streak=false){
    for(let i=0;i<n;i++){
      const p=this.pool[this.active<capacity?this.active++:this.next++%capacity]
      const a=(dir>0?0:Math.PI)+(Math.random()-.5)*spread
      p.age=0;p.streak=streak
      p.radius=size*(.55+Math.random()*.76)*(streak?.28:.78)
      p.life=streak?.72+Math.random()*.40:.44+Math.random()*.31
      p.pos.copy(at)
      p.tint.setHex(colors[i%colors.length])
      const theta=(Math.random()-.25)*2.12
      const power=speed*(.45+.89*Math.random())
      if(streak)p.v.set(Math.cos(theta)*power*(i%3===0?-dir:dir),Math.sin(theta)*power+.58,(Math.random()-.28)*speed*.54)
      else p.v.set(Math.cos(a)*power,(.6+Math.random()*1.4)*speed*.6,(Math.random()-.5)*speed*.8)
    }
  }
  update(dt:number){
    const m=this.mesh,d=this.dummy,c=this.colour
    if(!this.active)return
    for(let i=0;i<this.active;){
      const p=this.pool[i]
      p.age+=dt
      const k=p.age/p.life
      if(k>=1){
        this.pool[i]=this.pool[--this.active]
        this.pool[this.active]=p
        continue
      }
      const step=Math.min(p.age,dt)
      p.v.y-=(p.streak?5.8:7)*step
      p.v.multiplyScalar(Math.exp(-step*(p.streak?2.45:.95)))
      p.pos.addScaledVector(p.v,step)
      if(p.pos.y<.025){p.pos.y=.025;p.v.y=Math.abs(p.v.y)*.35;p.v.x*=.63}
      d.position.copy(p.pos)
      const r=p.radius*(1-.89*k*k)
      const len=p.streak?r+clamp(.055*p.v.length(),.004,.17)*(1-k):r
      d.scale.set(r,len,r)
      d.quaternion.setFromUnitVectors(unit,d.up.copy(p.v).normalize())
      d.updateMatrix()
      c.copy(p.tint).multiplyScalar((p.streak?1.9:1.04)*(1-k*k))
      m.setMatrixAt(i,d.matrix);m.setColorAt(i,c);i++
    }
    m.count=this.active
    m.instanceMatrix.needsUpdate=true
    m.instanceColor!.needsUpdate=true
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.dispose()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
