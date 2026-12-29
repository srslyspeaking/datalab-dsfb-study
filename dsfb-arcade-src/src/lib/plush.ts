import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack, type Object3D } from 'three'

// Clips only contain joint transforms. Share tracks across encounters and let
// each actor's own mixer blend them with its current pose.
const cache=new Map<string,AnimationClip[]>()
const actions:Record<string,number>={
  idle:2.4,run:.54,jump:.68,hurt:.44,positive:.65,static:.8,
  'head-tilt':1.16,'look-around':1.24,wave:1.04,sniff:.86,
}
const tau=2*Math.PI
type Vec=[number,number,number]
type Pose=(phase:number)=>Vec
export function guestClips(id:string,model:Object3D){
  const found=cache.get(id)
  if(found)return found
  const parts:string[]=[]
  model.traverse(o=>{if(o.name)parts.push(o.name)})
  const bat=id==='bat',cat=id==='flan'
  const clips=Object.entries(actions).map(([name,length])=>{
    const still=name==='static',run=name==='run',bump=name==='hurt'
    const jump=name==='jump'||name==='positive',wave=name==='wave',idle=name==='idle'
    const tilt=name==='head-tilt',scan=name==='look-around'
    const cycles=idle?6:run||jump?2:still?0:3
    const frames=Math.max(16,cycles*10)
    const time=Array.from({length:frames+1},(_,i)=>length*i/frames)
    const tracks:KeyframeTrack[]=[]
    function vector(node:string,key:'position'|'scale',curve:Pose){
      tracks.push(new VectorKeyframeTrack(node+'.'+key,time,time.flatMap((_,i)=>curve(i/frames))))
    }
    function rotate(node:string,curve:Pose){
      const q=new Quaternion(),e=new Euler()
      tracks.push(new QuaternionKeyframeTrack(node+'.quaternion',time,time.flatMap((_,i)=>{
        const [x,y,z]=curve(i/frames)
        return q.setFromEuler(e.set(x,y,z)).toArray()
      })))
    }
    const arc=(p:number)=>Math.sin(Math.PI*p)**2
    const hop=(p:number)=>run?.085*Math.sin(tau*p)**2:jump?.125*arc(p):0
    const bob=(p:number)=>cat||still?0:(bat?.155:.095)+(bat?.045:.054)*Math.sin(tau*p*(idle?2:1))
    vector('motion','position',p=>[0,bob(p)+hop(p),0])
    rotate('motion',p=>[
      (run?.14:bump?-.24*arc(p):name==='sniff'?.18*Math.sin(tau*p)**2:0),
      scan?.42*Math.sin(tau*p):.055*Math.sin(tau*p),
      (tilt?.25*arc(p):wave?.18*Math.sin(tau*p*2):.047*Math.sin(tau*p))*(still?0:1),
    ])
    if(bat){
      for(const side of [-1,1])rotate(side<0?'wingL':'wingR',p=>{
        const flap=Math.sin(tau*p*cycles)
        return [.08*flap,side*(.43+.15*Math.cos(tau*p*cycles)),side*(.1+flap*(run?.65:.47))]
      })
      vector('eyes','scale',p=>[1,bump?.21:idle?1-.94*Math.exp(-((p-.8)**2)*1800):1,1])
    }else if(cat){
      for(const node of parts){
        if(node.startsWith('tail'))rotate(node,p=>[.1*Math.sin(tau*p*2),.4*Math.sin(tau*p),0])
        if(node.startsWith('buddy')){
          const left=node.startsWith('buddyL'),x=left?-.615:.615
          vector(node,'position',p=>[x,Math.max(0,Math.sin(tau*p*(run?2:idle?3:1)+(left?0:Math.PI)))**2*(wave?.21:run?.1:.064),.12])
        }
      }
    }else{
      for(const node of parts.filter(n=>/^tail\d/.test(n))){
        const shift=Number(node.slice(-1))*1.36
        rotate(node,p=>{
          const beat=tau*p*(idle?2:1)+shift
          return [(run?.36:.2)*Math.sin(beat),0,.19*Math.cos(beat)]
        })
      }
    }
    return new AnimationClip(name,length,tracks)
  })
  cache.set(id,clips)
  return clips
}
