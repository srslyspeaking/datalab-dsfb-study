import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Tiny sewn creatures. Static pieces are batched per joint, so the eyelids,
// ears, paws, tail and head can still move independently.
type XYZ=[number,number,number]
type Pet={scene:T.Group; animations:T.AnimationClip[]}
const library=new Map<string,Pet>()
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.FrontSide})
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.23})
export function plush(id:string):Pet{
  const cached=library.get(id)
  if(cached)return cached
  const scene=new T.Group()
  const bunny=id==='momo',otter=id==='nori',panda=id==='maple',cat=id==='pip'
  const main=bunny?0xf0af97:otter?0x935835:panda?0xd4541a:0x606580
  const light=bunny?0xffefda:otter?0xffd69a:panda?0xffedd2:0xfff4da
  const dark=bunny?0xc57969:otter?0x583228:panda?0x45252c:0x38354a
  const scarf=bunny?0xcd3656:otter?0x297297:panda?0x16877e:0xf38b25
  const soot=0x291e28,rose=0xff8879,brass=0xffb03e
  const bins=new Map<T.Group,T.BufferGeometry[][]>()
  function joint(parent:T.Group,name:string,x:number,y:number,z:number){
    const g=new T.Group();g.name=name;parent.add(g);g.position.set(x,y,z);bins.set(g,[[],[]]);return g
  }
  let seed=2984
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function piece(group:T.Group,geom:T.BufferGeometry,col:number,p:XYZ,rot:XYZ,shine:boolean){
    geom.rotateX(rot[0]);geom.rotateZ(rot[2]);geom.rotateY(rot[1]);geom.translate(...p)
    const v=geom.attributes.position,colors=[],c=new T.Color(col)
    for(let i=0;i<v.count;i++){
      const tone=shine?1:.94+.08*rnd()
      colors.push(c.r*tone,c.g*tone,c.b*tone)
    }
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    bins.get(group)![Number(shine)].push(geom)
  }
  const dot=(g:T.Group,c:number,p:XYZ,r:XYZ,z=0,gloss=false,y=0)=>{
    const big=Math.max(...r)>.182
    const geom=new T.SphereGeometry(1,big?36:20,big?24:14)
    geom.scale(...r)
    piece(g,geom,c,p,[0,y,z],gloss)
  }
  const line=(g:T.Group,c:number,path:XYZ[],r:number)=>{
    const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
    piece(g,new T.TubeGeometry(curve,14,r,6,false),c,[0,0,0],[0,0,0],false)
  }
  const trunk=joint(scene,'trunk',0,.12,0)
  const head=joint(trunk,'crown',0,.435,.008)
  const gaze=joint(head,'gaze',0,.135,0)
  const tail=joint(trunk,'tail',0,.132,-.158)
  const radius=bunny?.272:otter?.28:.30
  dot(trunk,panda?dark:main,[0,.218,0],[.235,.285,.207])
  dot(trunk,light,[0,.19,.075],[.185,.222,.148])
  dot(head,main,[0,.145,0],[radius,.242,.244])
  // A soft cheek silhouette and cream facial markings.
  for(const d of [-1,1]){
    const s=d===1?'R':'L'
    const ear=joint(head,'ear'+s,d*(bunny?.13:.202),bunny?.29:.266,0)
    const arm=joint(trunk,'arm'+s,d*.208,.341,.012)
    const foot=joint(scene,'paw'+s,d*.116,.113,.015)
    dot(arm,panda?dark:main,[d*.039,-.102,.015],[.071,.149,.081],d*.19)
    dot(arm,otter||panda?dark:light,[d*.036,-.207,.042],[.071,.081,.079])
    dot(foot,panda?dark:main,[0,-.013,-.012],[.099,.121,.113])
    dot(foot,bunny||cat?light:dark,[0,-.044,.039],[.101,.073,.131],0,false,d*.12)
    if(bunny){
      dot(ear,main,[d*.067,.112,0],[.077,.163,.069],-d*.39)
      dot(ear,0xd97577,[d*.067,.111,.038],[.05,.133,.036],-d*.39)
    }else if(otter){
      dot(ear,dark,[d*.039,.008,-.013],[.073,.076,.052])
      dot(ear,0xea9d73,[d*.045,.008,.018],[.05,.052,.025])
    }else{
      // Round off the ear tip by tapering a sphere from base to apex.
      for(const inset of [false,true]){
        const geo=new T.SphereGeometry(1,24,16),pos=geo.attributes.position
        for(let i=0;i<pos.count;i++){
          const t=pos.getY(i)
          pos.setXYZ(i,pos.getX(i)*(.95-.60*t),t,pos.getZ(i)*(.87-.46*t))
        }
        geo.scale(...(inset?[.078,.097,.043]:[.107,.127,.087]) as XYZ);geo.computeVertexNormals()
        piece(ear,geo,inset?(panda?dark:0xf3937c):(panda?light:main),[d*.012,.065,inset?.038:-.015],[0,0,-d*.42],false)
      }
    }
    dot(head,otter?light:main,[d*.122,.065,.016],[radius*.573,.133,.187])
    if(panda){
      dot(head,dark,[d*.137,.117,.154],[.075,.109,.063],d*.46)
      dot(head,light,[d*.196,.064,.125],[.055,.084,.049],-d*.63)
    }
    if(cat)for(let k=0;k<2;k++)dot(head,dark,[d*.212,.115+.04*k,.149],[.049,.012,.014],d*.23,false,d*.60)
    dot(gaze,0x331f26,[d*.113,.008,.216],[.033,.043,.023],-d*.07,true,d*.37)
    dot(gaze,0x120f1a,[d*.115,.014,.225],[.027,.034,.018],0,true,d*.39)
    dot(gaze,0xfffcdd,[d*.117-.006,.029,.242],[.009,.010,.006],0,true)
    dot(gaze,0xffdaae,[d*.119+.008,-.006,.239],[.004,.004,.004],0,true)
    dot(head,panda||cat?light:dark,[d*.128,.216,.2],[.037,.014,.014],-d*.29,false,d*.4)
    if(!panda)dot(head,rose,[d*.165,.08,.189],[.035,.014,.015],0,false,d*.58)
    if(cat||otter)for(let k=0;k<3;k++)line(head,dark,[[d*.086,.062+.014*k,.243],[d*.167,.052+.021*k,.228],[d*.247,.038+.034*k,.214]],.002)
    dot(head,light,[d*.043,.072,.197],[otter?.114:.09,otter?.084:.071,otter?.087:.081])
    line(head,soot,[[0,.079,.273],[d*.023,.054,.279],[d*.048,.054,.28],[d*.063,.068,.28]],.0033)
  }
  if(cat)for(let d=-1;d<=1;d++)dot(head,dark,[d*.047,.322,.149],[.014,.055,.022],d*.23)
  dot(head,bunny?0xb54f58:soot,[0,.103,.273],otter?[.061,.042,.034]:[.041,.029,.025],0,true)
  dot(head,0xf6d9cd,[-.012,.115,otter?.305:.295],[.011,.005,.004],0,true)
  dot(trunk,scarf,[0,.415,0],[.229,.062,.211])
  dot(trunk,scarf,[.118,.356,.175],[.049,.096,.028],.49)
  if(panda){
    for(let j=0;j<7;j++)dot(tail,j%2?dark:main,[.055*j,.009*j*j,-.036*j],[.103,.107,.099])
    // Little leaf pin on the scarf.
    dot(trunk,0xf4cb54,[.072,.409,.205],[.055,.026,.016],.58)
    dot(trunk,0x8dd765,[.008,.41,.209],[.04,.024,.016],-.63)
  }else if(bunny){
    dot(tail,light,[0,.044,-.066],[.093,.096,.093])
    for(const d of [-1,1]) dot(head,scarf,[.146+d*.052,.349,.075],[.064,.041,.039],d*.33)
    dot(head,0xffbd51,[.146,.344,.108],[.029,.032,.029])
  }else if(cat){
    line(tail,main,[[0,0,0],[.11,-.028,-.161],[.299,.022,-.21],[.355,.204,-.2]],.047)
    dot(tail,light,[.355,.221,-.201],[.047,.07,.047])
    for(const d of [-1,1]){
      dot(head,0x6e3526,[d*.072,.35,.12],[.081,.066,.049])
      dot(head,brass,[d*.072,.35,.139],[.074,.062,.048],0,true)
      dot(head,0x284456,[d*.072,.352,.152],[.059,.05,.046],0,true)
      dot(head,0x98efe0,[d*.072-.014,.371,.193],[.029,.007,.006],.41,true)
    }
  }else{
    dot(tail,dark,[.06,0,-.116],[.094,.069,.195],-.2,false,-.59)
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4
      dot(head,brass,[-.147+.04*Math.sin(a),.324+.04*Math.cos(a),.118],[.023,.051,.02],-a)
    }
    dot(head,0xf87a36,[-.147,.324,.14],[.024,.024,.022])
  }
  if(!panda)dot(trunk,brass,[.028,.393,.205],[.032,.032,.015],0,true)
  // A fine nap follows the surface normals. Each tuft is part of the same
  // draw call as the felt underneath it, with no transparent fur cards.
  for(const [g,bucket] of bins)for(const [kind,parts] of bucket.entries()){
    if(!parts.length)continue
    if(!kind&&g!==gaze){
      const p:number[]=[],n:number[]=[],rgb:number[]=[]
      for(const src of parts){
        const {position,normal,color}=src.attributes,idx=src.index
        if(!idx||position.count<750)continue
        const a=new T.Vector3(),b=a.clone(),c=a.clone(),u=a.clone(),v=a.clone(),k=a.clone()
        for(let i=0;i<idx.count;i+=3){
          const x=idx.getX(i),y=idx.getX(i+1),z=idx.getX(i+2)
          a.fromBufferAttribute(position,x);b.fromBufferAttribute(position,y).sub(a);c.fromBufferAttribute(position,z).sub(a)
          const count=Math.floor(u.crossVectors(b,c).length()*6000+rnd())
          for(let t=0;t<count;t++){
            let s=rnd(),h=rnd()
            if(s+h>1){s=1-s;h=1-h}
            u.copy(a).addScaledVector(b,s).addScaledVector(c,h)
            v.fromBufferAttribute(normal,x)
            k.set(rnd()-.5,rnd()-.5,rnd()-.5).cross(v).normalize().multiplyScalar(.0018+rnd()*.0014)
            const f=.004+rnd()*.007
            p.push(u.x-k.x,u.y-k.y,u.z-k.z,u.x+k.x,u.y+k.y,u.z+k.z,u.x+v.x*f,u.y+v.y*f-.002,u.z+v.z*f)
            for(const dim of [.92,.97,1.17]){
              n.push(v.x,v.y,v.z)
              rgb.push(color.getX(x)*dim,color.getY(x)*dim,color.getZ(x)*dim)
            }
          }
        }
      }
      if(p.length){
        const tuft=new T.BufferGeometry()
        for(const [name,list] of Object.entries({position:p,normal:n,color:rgb,uv:new Array(p.length/3*2).fill(0)}))
          tuft.setAttribute(name,new T.Float32BufferAttribute(list,name==='uv'?2:3))
        tuft.setIndex(Array.from({length:p.length/3},(_,i)=>i))
        parts.push(tuft)
      }
    }
    const geometry=mergeGeometries(parts)
    const mesh=new T.Mesh(geometry,kind?enamel:coat)
    mesh.name=g===trunk&&!kind?'body':g.name+'Part'+kind
    g.add(mesh)
    for(const geo of parts)geo.dispose()
  }
  const clips:T.AnimationClip[]=[]
  function clip(name:string,duration:number,pose:(u:number,t:number)=>Record<string,number>){
    const times=Array.from({length:41},(_,i)=>i*duration/40)
    const samples=times.map(t=>pose(t/duration,t))
    const tracks=Object.keys(samples[0]).map(k=>{
      const [node,prop,axis]=k.split('.')
      return new T.NumberKeyframeTrack(node+'.'+prop+'['+axis+']',times,samples.map(s=>s[k]))
    })
    clips.push(new T.AnimationClip(name,duration,tracks))
  }
  for(const [name,duration] of Object.entries({idle:3.3,run:.39,walk:.62,jump:.61,hurt:.68,'head-tilt':1.26,
    'look-around':1.45,wave:1.18,sniff:.97,positive:.71,static:1})){
    clip(name,duration,u=>{
      const a=u*Math.PI*2,s=Math.sin(a),b=Math.sin(a*.5),h=b*b
      const run=name==='run'||name==='walk'?1:0, hop=name==='jump'?b:0, hurt=name==='hurt'?b:0
      const wave=name==='wave'||name==='positive'?h:0, sniff=name==='sniff'?h:0
      const idle=name==='idle'?1:0, tilt=name==='head-tilt'?h:0
      const nod=idle*(bunny?.065:.029)*Math.sin(a*2)+run*.062*Math.sin(a*2)+sniff*.15*Math.sin(3*a)
      const blink=idle*Math.max(0,1-Math.abs(u-.65)*23)
      return {
        'trunk.position.y':.12+.012*idle*s+.045*run*s*s+.07*hop+.036*wave,
        'trunk.rotation.x':run*.18-.27*hurt+.08*sniff,
        'trunk.rotation.z':.038*idle*s+.09*run*s-.12*wave,
        'crown.rotation.x':nod-.34*hurt-.18*hop,
        'crown.rotation.y':(name==='look-around'?.55:.097*idle)*s,
        'crown.rotation.z':.43*tilt+(otter?.108:.046)*idle*s-.14*wave+.15*hurt,
        'gaze.scale.y':1-.95*blink-.86*hurt,
        'tail.rotation.y':((cat?.5:panda?.27:.36)+.2*run)*Math.sin(2*a),
        'tail.rotation.x':.20*s+.38*hop,
        'earL.rotation.z':.05*idle*s+.28*hop+.29*hurt+nod,
        'earR.rotation.z':.05*idle*s-.28*hop-.29*hurt+nod-.26*tilt,
        'armL.rotation.x':.77*run*s-.46*sniff-.14*idle,
        'armR.rotation.x':-.77*run*s-.46*sniff-.14*idle,
        'armL.rotation.z':-.10-.08*idle*s-.94*hurt-.73*hop-(otter?.75:.14)*wave,
        'armR.rotation.z':.10+.08*idle*s+.97*hurt+.89*hop+wave*(2.16+.38*Math.sin(3*a)),
        'pawL.rotation.x':-.72*s*run-.6*hop-.76*hurt,
        'pawR.rotation.x':.72*s*run-.31*hop-.96*hurt,
        'pawL.position.y':.113+run*(.12*Math.max(0,s)+.043*Math.abs(s))+.099*hop,
        'pawR.position.y':.113+run*(.12*Math.max(0,-s)+.043*Math.abs(s))+.057*hop
      }
    })
  }
  const pet={scene,animations:clips}
  library.set(id,pet)
  return pet
}
