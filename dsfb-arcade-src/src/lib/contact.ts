import * as T from 'three'

const V = T.Vector3
const up = new V(0,1,0), right = new V(1,0,0), front = new V(0,0,1)
const clamp = T.MathUtils.clamp
const smooth = (x:number)=>T.MathUtils.smoothstep(x,0,1)
const bodyRay = new T.Raycaster(new V(),right)
const contacts:T.Intersection[]=[]

// +Y is the shaft, +X the leading edge, +Z the face of the weapon.
// Keep the cutting plane vertical even when the off-side shoulder comes forward.
export function weaponFrame(dir:T.Vector3, roll:number) {
  const edge=new V().crossVectors(dir,front)
  if(edge.lengthSq()<1e-6)edge.copy(right)
  edge.normalize()
  const normal=new V().crossVectors(edge,dir).normalize()
  const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(edge,dir,normal))
  if(roll)q.multiply(new T.Quaternion().setFromAxisAngle(up,roll))
  return q
}

export function setFrame(pivot:T.Object3D,q:T.Quaternion){
  const parent=pivot.parent
  if(parent)q.premultiply(parent.getWorldQuaternion(new T.Quaternion()).invert())
  pivot.quaternion.copy(q)
  pivot.updateMatrixWorld(true)
}

// Sample an actual distal edge vertex once per equip. Use the same coordinates
// used by the renderer, including off-centre axe heads and rotated pan meshes.
export class Edge {
  readonly frame:T.Object3D
  readonly point:T.Vector3
  readonly roll:number
  constructor(frame:T.Object3D,point:T.Vector3,roll=0){
    this.frame=frame;this.point=point;this.roll=roll
  }
  static fit(frame:T.Object3D, id:string) {
    const roll=id==='eclipse'||id==='pan'?Math.PI/2:0
    const cross=id==='wildaxe'||id==='ember'||id==='axe'||id==='pickaxe'||id==='hammer'
    const rot=new T.Quaternion().setFromAxisAngle(up,roll)
    const v=new V(), best=new V()
    let score=-Infinity
    frame.updateWorldMatrix(true,true)
    const inv=frame.matrixWorld.clone().invert()
    frame.traverse(o=>{
      const mesh=o as T.Mesh
      if(!mesh.isMesh)return
      const mat=new T.Matrix4().multiplyMatrices(inv,mesh.matrixWorld)
      const attr=mesh.geometry.attributes.position
      for(let i=0;i<attr.count;i++){
        v.fromBufferAttribute(attr,i).applyMatrix4(mat).applyQuaternion(rot)
        if(v.y<=0)continue
        const quality=v.y+(cross?1.7:.38)*v.x-.12*Math.abs(v.z)
        if(quality>score){score=quality;best.copy(v)}
      }
    })
    return new Edge(frame,best.applyQuaternion(rot.invert()),roll)
  }
  // The mercenary's sword is integral to the mesh and weighted to HandR.
  static carved(body:T.Object3D,hand:T.Bone) {
    body.updateWorldMatrix(true,true)
    body.updateMatrixWorld(true)
    const frame=new T.Object3D()
    hand.add(frame)
    frame.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(front,new V(0,-1,0),right))
    frame.updateWorldMatrix(true,false)
    const p=new V(),v=new V(),inv=frame.matrixWorld.clone().invert()
    body.traverse(o=>{
      const m=o as T.SkinnedMesh
      if(!m.isSkinnedMesh)return
      const joint=m.skeleton.bones.indexOf(hand),attr=m.geometry.attributes
      if(joint<0)return
      for(let j=0;j<attr.position.count;j++){
        if(attr.skinIndex.getX(j)!==joint||attr.skinWeight.getX(j)<.99)continue
        m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld).applyMatrix4(inv)
        if(v.y>p.y)p.copy(v)
      }
    })
    return new Edge(frame,p)
  }
  orient(q:T.Quaternion,carved=false){
    if(carved)setFrame(this.frame.parent!,q.multiply(this.frame.quaternion.clone().invert()))
    else setFrame(this.frame,q)
  }
  world(){return this.frame.localToWorld(this.point.clone())}
}

// Trace the moving torso itself. A world-space AABB overestimates the reach
// of a rounded/rotated Cube Pet, particularly around ears and outstretched wings.
export class MeleeCut {
  private readonly foe:T.Object3D
  private posed?:Float32Array
  readonly body:T.Mesh
  readonly surface=new V()
  readonly bounds=new T.Box3()
  readonly origin:T.Vector3
  readonly height:number
  private readonly ref=new V()
  duration=.178
  progress=0
  private pitch=1.28
  private initialReach=0
  readonly edge:Edge
  readonly actor:T.Object3D
  readonly carved:boolean
  constructor(edge:Edge,actor:T.Object3D,foe:T.Object3D,carved:boolean) {
    this.edge=edge;this.actor=actor;this.carved=carved
    let largest=0, torso=foe.getObjectByName('body') as T.Mesh
    if(!torso?.isMesh)foe.traverse(o=>{
      const m=o as T.Mesh
      if(!m.isMesh)return
      const box=m.geometry.boundingBox??(m.geometry.computeBoundingBox(),m.geometry.boundingBox!)
      const size=box.getSize(new V()),volume=size.x*size.y*size.z
      if(volume>largest){largest=volume;torso=m}
    })
    this.origin=actor.position.clone()
    this.foe=foe
    this.body=torso
    this.measure()
    this.height=this.bounds.min.y+(this.bounds.max.y-this.bounds.min.y)*.71
    this.surface.copy(this.ref)
    this.trace(this.height,this.ref.z)
  }
  private measure(){
    const m=this.body
    if((m as T.SkinnedMesh).isSkinnedMesh){
      // A posed pet may be much narrower than its bind box. Read current
      // bone matrices before rendering; bound the work on dense guest rigs.
      this.foe.updateMatrixWorld(true)
      const n=m.geometry.attributes.position.count, stride=Math.max(1,Math.ceil(n/3072))
      const cloud=this.posed??=new Float32Array(3*Math.ceil(n/stride))
      const v=new V()
      this.bounds.makeEmpty()
      for(let i=0,j=0;i<n;i+=stride,j+=3){
        m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
        this.bounds.expandByPoint(v)
        v.toArray(cloud,j)
      }
    }else{
      m.updateWorldMatrix(true,false)
      if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
      this.bounds.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
    }
    this.bounds.getCenter(this.ref)
  }
  private trace(y:number,z:number){
    if(this.posed){
      let best=Infinity
      const p=this.posed, x=this.bounds.min.x
      for(let i=0;i<p.length;i+=3){
        const d=(p[i+1]-y)**2+(p[i+2]-z)**2+.29*(p[i]-x)**2
        if(d<best){best=d;this.surface.fromArray(p,i)}
      }
      return best<Infinity
    }
    bodyRay.ray.origin.set(this.bounds.min.x-1,y,z)
    contacts.length=0
    bodyRay.intersectObject(this.body,false,contacts)
    if(!contacts.length)return false
    this.surface.copy(contacts[0].point)
    return true
  }
  // Narrow silhouettes can miss a centre ray. Use a real surface vertex.
  private nearest(y:number,z:number){
    const pos=this.body.geometry.attributes.position, v=new V()
    let best=Infinity
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(this.body.matrixWorld)
      const d=(v.y-y)**2+(v.z-z)**2+.08*(v.x-this.bounds.min.x)**2
      if(d<best){best=d;this.surface.copy(v)}
    }
  }
  kickPoint(fraction:number){
    this.measure()
    const y=T.MathUtils.lerp(this.bounds.min.y,this.bounds.max.y,fraction)
    if(!this.trace(y,this.ref.z)&&!this.trace(this.ref.y,this.ref.z))this.nearest(y,this.ref.z)
    return this.surface.clone()
  }
  // The wrist stays attached. Turn the edge in its cutting plane and move the
  // feet into range; the last rendered frame lands exactly on a mesh triangle.
  place(stand:number){
    const t=this.progress,e=this.edge,a=this.actor
    const lunge=smooth(t)
    a.position.y=T.MathUtils.lerp(this.origin.y,stand,lunge)
    const grip=e.frame.getWorldPosition(new V())
    const offset=grip.clone().sub(a.position)
    const tip=e.point.clone().multiplyScalar(e.frame.getWorldScale(new V()).x)
      .applyAxisAngle(up,e.roll)
    const span=Math.hypot(tip.x,tip.y), bias=Math.atan2(tip.x,tip.y)
    this.measure()
    const size=this.bounds.getSize(new V())
    const goal=clamp(this.height,this.ref.y-.19*size.y,this.ref.y+.36*size.y)
    const y=clamp(goal,grip.y-span*.83,grip.y+span*.71)
    const z=this.ref.z+size.z*.045
    if(!this.trace(y,z)&&!this.trace(goal,this.ref.z)&&!this.trace(this.ref.y,this.ref.z))this.nearest(y,z)
    const slope=Math.asin(clamp((this.surface.y-grip.y)/span,-.96,.96))
    const finish=slope+bias
    const slice=smooth((t-.18)/.94)
    this.pitch=T.MathUtils.lerp(1.34,finish,Math.min(1,slice/smooth(.82/.94)))
    const dir=new V(Math.cos(this.pitch),Math.sin(this.pitch),0)
    e.orient(weaponFrame(dir,e.roll),this.carved)
    const reach=offset.x+Math.cos(slope)*span
    if(!this.initialReach)this.initialReach=reach
    const lead=T.MathUtils.lerp(this.initialReach,reach,smooth(t))
    a.position.x=T.MathUtils.lerp(this.origin.x,this.surface.x-lead,lunge)
    a.position.z=T.MathUtils.lerp(this.origin.z,this.surface.z-offset.z-tip.z,lunge)
    a.updateMatrixWorld(true)
    if(t>=1){
      a.position.add(this.surface.clone().sub(e.world()))
      a.updateMatrixWorld(true)
    }
    return this.pitch
  }
}
