import * as THREE from 'three'

export function mendCap(body:THREE.Object3D) {
  const mesh=body.getObjectByName('frost') as THREE.SkinnedMesh
  if(!mesh?.isSkinnedMesh)return
  const src=mesh.geometry,idx=src.index
  if(!idx)return
  const p=src.getAttribute('position'),n=src.getAttribute('normal')
  const ids=new Map<number,number>(),faces:number[]=[]
  const keep=[]
  for(let i=0;i<idx.count;i+=3){
    const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]
    if(!tri.every(k=>p.getZ(k)>-.009&&p.getY(k)>.924))keep.push(...tri)
  }
  mesh.geometry=src.clone()
  mesh.geometry.setIndex(keep)
  mesh.userData.capPatch=true
  // Use the intact half of the same cap, including the piping and the side knot.
  for(let i=0;i<idx.count;i+=3){
    const tri=[idx.getX(i),idx.getX(i+2),idx.getX(i+1)]
    if(!tri.some(k=>(p.getY(k)>.915||p.getY(k)>.885&&p.getZ(k)<-.048&&p.getX(k)>.005)&&p.getZ(k)<-.009))continue
    for(const k of tri){
      if(!ids.has(k))ids.set(k,ids.size)
      faces.push(ids.get(k)!)
    }
  }
  const sourcePos=mesh.geometry.getAttribute('position')
  for(const k of ids.keys()){
    if(p.getY(k)>.925&&p.getZ(k)>-.009)sourcePos.setZ(k,-.009)
  }
  const geo=new THREE.BufferGeometry()
  for(const name of ['position','normal','uv','skinIndex','skinWeight']){
    const a=src.getAttribute(name),size=a.itemSize
    const values=new Float32Array(ids.size*size)
    for(const [k,i] of ids){
      for(let j=0;j<size;j++)values[i*size+j]=a.getComponent(k,j)
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
      const d=Math.max(0,-.009-z),outer=THREE.MathUtils.smoothstep(d,.002,.058)
      const seam=THREE.MathUtils.smoothstep(y,.896,.919)
      const lock=THREE.MathUtils.smoothstep(d,.020,.044)*(1-THREE.MathUtils.smoothstep(y,.895,.918))*THREE.MathUtils.smoothstep(y,.868,.889)
      if(name==='position'){
        values[i*3+2]=-.009+d+.007*outer-.011*(1-seam)+.016*lock
        values[i*3+1]=y+.009*outer-.010*(1-seam)
        values[i*3]=x-.003*outer-.012*(1-seam)+.012*lock
      }
      if(name==='normal')values[i*3+2]=-n.getZ(k)
    }
    geo.setAttribute(name,new THREE.BufferAttribute(values,size))
  }
  geo.setIndex(faces)
  const patch=new THREE.SkinnedMesh(geo,mesh.material)
  patch.bind(mesh.skeleton,mesh.bindMatrix)
  patch.name='Cap lining'
  patch.userData.capPatch=true
  patch.frustumCulled=false
  mesh.add(patch)
}
