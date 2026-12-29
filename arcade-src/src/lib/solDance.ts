import * as T from 'three'

const step=T.MathUtils.smoothstep
const turn=Math.PI*2
const sin=Math.sin
type Bones=Record<string,T.Bone>

// Angular motion of the body drives the delay down each cloth and hair chain.
// All rest pivots and skin weights come from the supplied FBX.
export class SolDance {
  private clock=0
  private lift=0
  private motion=0
  private swirl=0
  private petals:T.InstancedMesh
  private corona:T.Mesh<T.TorusGeometry,T.MeshBasicMaterial>
  private point=new T.Object3D()
  progress=0
  constructor(privateBones:Bones,root:T.Group){
    this.bones=privateBones
    const light=new T.MeshBasicMaterial({color:0xffe6a3,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide})
    this.corona=new T.Mesh(new T.TorusGeometry(1,.008,5,72),light)
    const petal=new T.SphereGeometry(1,10,6)
    this.petals=new T.InstancedMesh(petal,light,32)
    this.petals.frustumCulled=false
    this.petals.visible=this.corona.visible=false
    for(let i=0;i<32;i++)this.petals.setColorAt(i,new T.Color([0xffdb73,0xff88a0,0xfffdf3,0xffaf50][i%4]))
    root.add(this.petals,this.corona)
  }
  private bones:Bones
  update(dt:number,body:T.Object3D,pose:string,free:boolean,grip:string,dual:boolean){
    const t=this.clock+=dt, p=this.progress, b=this.bones
    const run=pose==='sprint'
    const k=1-Math.exp(-dt*12)
    this.lift+=((/holding|crouch|attack/.test(pose)?1:0)-this.lift)*k
    this.motion+=((run?1:0)-this.motion)*k
    const u=this.lift, m=this.motion
    const float=sin(t*2.15),wave=sin(t*9.2)
    const gather=step(p,0,.13)*(1-step(p,.14,.36))
    const turnPhase=step(p,.09,.63)
    const spin=sin(Math.PI*turnPhase)
    const open=step(p,.14,.47)*(1-step(p,.72,1))
    const reach=step(p,.42,.68)*(1-step(p,.69,.97))
    this.swirl+=(spin-this.swirl)*(1-Math.exp(-dt*7))
    const flow=this.swirl
    if(p){
      body.rotation.y=turn*turnPhase-.28*gather+.12*reach
      body.rotation.z=.1*gather-.09*open
      body.rotation.x=.1*spin
      body.scale.setScalar(1)
      body.position.y=-.033*gather
      if(free){
        b.Spine.rotation.set(-.05*open,-.24*gather,.07*reach)
        b.Chest.rotation.set(.16*spin,.27*reach,.12*gather-.14*open)
        b.Head.rotation.set(-.12*reach,.37*spin-.15*reach,-.14*gather+.1*open)
        b.UpperLegL.rotation.set(.12*open,-.17*open,.63*open)
        b.LowerLegL.rotation.set(0,0,-1.03*open)
        b.UpperLegR.rotation.set(-.045*open,.15*open,-.16*open)
        b.LowerLegR.rotation.set(0,0,-.16*open)
        b.FootL.rotation.z=-.49*open;b.FootR.rotation.z=-.38*open
      }
    }
    for(const side of ['L','R']){
      const d=side==='R'?1:-1
      const cast=d===1,lag=sin(t*2.1+d*.7)
      if(!dual&&(free||grip!==side)){
        const high=cast?reach:spin
        const rise=cast?open:open*.73
        const bend=1.27-.37*u-.05*lag+.18*m*wave*d
        const swing=cast?.28+.67*u:.18+.38*u
        // Fan the arms in opposite arcs, then lead the release with the right palm.
        const drop=bend*(1-open)-rise*(cast?.43:.29)-.74*high+.16*gather
        const front=swing*(1-open)+.36*gather+.14*rise+(cast?1.14*reach:.16*spin)
        const upper=b['UpperArm'+side],fore=b['LowerArm'+side]
        upper.rotation.set(d*drop,d*front,.05*lag,'YXZ')
        fore.rotation.set(d*(-.18-.27*gather-.24*spin),d*(.23+.24*u+.3*gather),d*(.21*rise-.16*lag))
        b['Hand'+side].rotation.set(d*(-.13+.16*float-.32*high),-.15*d,.12*d+.23*rise)
      }
      const arm=b['UpperArm'+side], fore=b['LowerArm'+side]
      b['Bone_Deltoid_'+side]?.quaternion.identity().slerp(arm.quaternion,.47)
      b['Bip001_B_'+side+'_ForeArm_Twist']?.rotation.set(0,.035*d*wave*m,.08*fore.quaternion.z)
      const close=!free&&grip===side
      for(let f=0;f<5;f++){
        const finger='Bip001_'+side+'_Finger'+f
        const curl=close?.85:.12+.035*f+.10*open*sin(t*5+f*.42)
        for(const s of ['','1','2'])b[finger+s]?.rotation.set(d*curl*(f===0?-.3:.77),d*(f-2)*.034,0)
      }
      for(let i=0;i<6;i++){
        const tail=sin(t*(m*3+2.6)-i*.61+d*.7)
        const a=.016*tail+.017*m*wave+.024*open
        b['Bone_CL_B'+side+'_0'+i]?.rotation.set(d*(a+.06*flow),-.16*flow,-.027-.047*m-.056*flow)
        b['Bone_Skirt_B'+side+'_0'+i]?.rotation.set(d*(a+.06*flow),-.125*flow,-.017-.057*m-.07*flow)
        b['Bone_Skirt_'+side+'_0'+i]?.rotation.set(-d*(a+.095*flow+.019*m),-.13*flow,-.027*flow)
      }
    }
    for(let i=0;i<5;i++){
      const leg=Math.max(b.UpperLegR.quaternion.z,b.UpperLegL.quaternion.z,0)
      b['Bone_Skirt_F_0'+i]?.rotation.set(.024*sin(t*2.3-i),-.12*flow,(i===0?1.7*leg+.07:.014-.026*m)+.074*flow)
    }
    for(let i=0;i<3;i++)b['Bone_Hair_B_0'+i]?.rotation.set(.06*sin(t*2.6-i*.65)+.18*flow,-.3*flow,-.05-.073*m-.12*flow)
    b.Bone_Cloth?.rotation.set(.026*float,.07*flow,.04*u)
    this.corona.visible=this.petals.visible=p>0
    if(!p)return
    const r=step(p,0,.36)*(1-step(p,.77,1))
    this.corona.position.set(0,.035+.16*spin,0)
    this.corona.rotation.set(Math.PI/2,.12*spin,0)
    this.corona.scale.setScalar(.55*r)
    this.corona.material.opacity=.88*r
    for(let i=0;i<32;i++){
      const q=this.point,angle=turn*(i/16-p*1.04),a=i<16
      const height=a?.055+.035*sin(8*angle):.44+.36*sin(angle+4*p)
      const radius=(a?.46:.49+.12*sin(2*angle))*r
      q.position.set(radius*Math.cos(angle),height,radius*sin(angle))
      q.scale.set(.009*r,.005*r,(a?.086:.046)*r)
      q.rotation.set(a?.28:angle,Math.PI/2-angle,angle*.5)
      q.updateMatrix();this.petals.setMatrixAt(i,q.matrix)
    }
    this.petals.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.corona.geometry.dispose();this.corona.material.dispose()
    this.petals.geometry.dispose();this.petals.dispose()
  }
}
