import * as T from 'three'

// Group identical opaque props into short sections of the scrolling strip.
// Keep animated, transparent and camera-occluding pieces independent.
export function batchWorld(world:T.Group,moving:Set<T.Object3D>){
  const groups=new Map<string,T.Mesh[]>()
  const originals:T.Object3D[]=[]
  world.updateMatrixWorld(true)
  for(const item of world.children){
    if(!item.userData.tile||moving.has(item)||item.userData.blocker)continue
    const list:T.Mesh[]=[]
    let skip=false
    item.traverse(o=>{
      const m=o as T.Mesh
      if(!o.visible||o.type==='LineSegments'||o.type==='Points')skip=true
      if(!m.isMesh)return
      if(m.type!=='Mesh'||Array.isArray(m.material)||m.material.transparent||m.matrixWorld.determinant()<0)skip=true
      list.push(m)
    })
    if(skip||!list.length)continue
    originals.push(item)
    const cell=Math.floor((item.position.x+4)/8)
    for(const mesh of list){
      const key=[cell,mesh.geometry.id,(mesh.material as T.Material).id,+mesh.castShadow,+mesh.receiveShadow].join('/')
      const batch=groups.get(key)
      if(batch)batch.push(mesh)
      else groups.set(key,[mesh])
    }
  }
  for(const item of originals)item.removeFromParent()
  for(const list of groups.values()){
    const m=list[0]
    const combined=list.length>1?new T.InstancedMesh(m.geometry,m.material,list.length):new T.Mesh(m.geometry,m.material)
    combined.castShadow=m.castShadow
    combined.receiveShadow=m.receiveShadow
    combined.matrixAutoUpdate=false
    if(combined instanceof T.InstancedMesh){
      for(let i=0;i<list.length;i++)combined.setMatrixAt(i,list[i].matrixWorld)
      combined.computeBoundingSphere()
      combined.userData.instances=true
    }else combined.matrix.copy(m.matrixWorld)
    world.add(combined)
  }
}

// Avoid submitting the entire 44-unit corridor whenever a single flower is in view.
export function splitVerge(world:T.Group,mesh:T.InstancedMesh){
  const cells=new Map<number,number[]>(),mat=new T.Matrix4(),color=new T.Color()
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,mat)
    const cell=Math.floor((mat.elements[12]+6)/12)
    if(!cells.has(cell))cells.set(cell,[])
    cells.get(cell)!.push(i)
  }
  for(const ids of cells.values()){
    const part=new T.InstancedMesh(mesh.geometry,mesh.material,ids.length)
    part.userData={...mesh.userData}
    ids.forEach((id,i)=>{
      mesh.getMatrixAt(id,mat);part.setMatrixAt(i,mat)
      if(mesh.instanceColor){mesh.getColorAt(id,color);part.setColorAt(i,color)}
    })
    part.computeBoundingSphere()
    world.add(part)
  }
  world.remove(mesh)
  mesh.dispose()
}
