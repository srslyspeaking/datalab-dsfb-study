import * as T from 'three'

// Artist-tuned directions from each wrist into its free palm, in rest space.
// Never use the centre of a fused prop as the grip.
const grips: Record<string, Partial<Record<string, number[]>>> = {
  sylvaris:{L:[.004,-.027,-.004],R:[.004,-.027,.004]},vaelshira:{L:[.006,-.022,0],R:[.006,-.022,0]},
  ravenyth:{L:[.011,.023,.009],R:[.007,-.026,.004]},
  alf:{L:[0,-.021,-.029],R:[0,-.021,.029]}, bentham:{L:[.002,-.023,-.026],R:[.002,-.023,.026]},
  summer:{L:[.008,-.026,-.006],R:[.009,-.026,.002]}, ruby:{L:[.01,-.023,-.007],R:[.01,-.023,.007]},
  merc:{L:[.014,-.031,-.007]}, queen:{L:[.015,-.019,-.02]},
  neon: {R:[.007,-.036,.006]}, shinobi:{R:[-.002,-.038,.003],L:[.011,-.033,-.006]},
  mielsie:{L:[-.012,-.016,-.025],R:[-.01,-.015,.026]}, maid:{L:[.003,-.026,-.028]},
  sol:{R:[.015,-.004,.036],L:[.015,-.004,-.036]},
  ivory:{R:[.003,-.026,.003],L:[.003,-.026,-.003]},
  visor:{R:[.003,-.026,.003],L:[.003,-.026,-.003]},
  phoenix:{R:[.009,-.022,.031],L:[.006,-.036,-.006]},
  snowqueen:{L:[.009,-.024,-.022]}, bunny:{L:[-.005,-.017,-.031]},
  sorceress:{R:[.018,-.024,.021]},
}
// Some sculpts have fused fingers. Stow only hand-weighted fingertips under a fitted
// closed glove. Never edit the cached geometry or any neighbouring skirt panel.
export function fitCuff(body:T.Object3D,id:string,side:string,hand:T.Bone) {
  const offset=grips[id]?.[side]
  if (!offset || !hand) return
  const axis=new T.Vector3().fromArray(offset).normalize()
  body.traverse(o=>{
    const mesh=o as T.SkinnedMesh
    if(!mesh.isSkinnedMesh)return
    const skeleton=mesh.skeleton,j=skeleton.bones.indexOf(hand)
    if(j<0)return
    if(!mesh.userData.uniqueGrip){mesh.geometry=mesh.geometry.clone();mesh.userData.uniqueGrip=true}
    const {position,skinWeight,skinIndex}=mesh.geometry.attributes
    const basis=skeleton.boneInverses[j].clone().multiply(mesh.bindMatrix)
    const inv=basis.clone().invert(),p=new T.Vector3()
    // Sol has independently skinned fingers. Stow those with the palm under the fitted glove.
    if(id==='sol'){
      const fingers=skeleton.bones.map(b=>b.name.startsWith('Bip001_'+side+'_Finger'))
      for(let i=0;i<position.count;i++)for(let c=0;c<4;c++)
        if(fingers[skinIndex.getComponent(i,c)])skinIndex.setComponent(i,c,j)
      skinIndex.needsUpdate=true
    }
    for(let i=0;i<position.count;i++){
      let weight=0
      for(let c=0;c<4;c++)if(skinIndex.getComponent(i,c)===j)weight+=skinWeight.getComponent(i,c)
      if(weight<.22)continue
      p.fromBufferAttribute(position,i).applyMatrix4(basis)
      const d=p.length(),along=(id==='phoenix'&&side==='L')||id==='sylvaris'||id==='vaelshira'?d:p.dot(axis)
      if(d<.009 || d>.112 || along<-.012)continue
      const k=T.MathUtils.smoothstep(weight,.22,.59)*T.MathUtils.smoothstep(along,-.012,.012)
      p.multiplyScalar(1-k*(1-.009/d)).applyMatrix4(inv)
      position.setXYZ(i,p.x,p.y,p.z)
    }
    position.needsUpdate=true
  })
}

export function fitGrip(body:T.Object3D,id:string,side:string,hand:T.Bone) {
  const offset = grips[id]?.[side]
  if (!offset || !hand) return
  const centre = new T.Vector3().fromArray(offset)
  const axis = centre.clone().normalize()
  const across = new T.Vector3().crossVectors(axis,new T.Vector3(1,0,0)).normalize().multiplyScalar(side==='R'?1:-1)
  const curl = new T.Vector3().crossVectors(axis,across).normalize()
  const palm = new T.Bone(), fingers = new T.Bone(), thumb = new T.Bone()
  palm.name='Palm'+side; fingers.name='Fingers'+side; thumb.name='Thumb'+side
  palm.position.copy(centre).multiplyScalar(.38)
  fingers.position.copy(centre).multiplyScalar(.82)
  thumb.position.copy(centre).multiplyScalar(.35).addScaledVector(across,.009)
  const list:T.SkinnedMesh[]=[]
  body.traverse(o=>{if ((o as T.SkinnedMesh).isSkinnedMesh) list.push(o as T.SkinnedMesh)})
  hand.add(palm);palm.add(fingers,thumb)
  let count=0
  for (const mesh of list) {
    const old=mesh.skeleton,j=old.bones.indexOf(hand),fore=old.bones.indexOf(hand.parent as T.Bone)
    if(j<0||fore<0)continue
    if(!mesh.userData.uniqueGrip){mesh.geometry=mesh.geometry.clone();mesh.userData.uniqueGrip=true}
    const {position,skinWeight,skinIndex}=mesh.geometry.attributes
    const basis=old.boneInverses[j].clone().multiply(mesh.bindMatrix)
    const inv=[palm.position,palm.position.clone().add(fingers.position),palm.position.clone().add(thumb.position)].map(p=>new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z).multiply(old.boneInverses[j]))
    const k=old.bones.length
    mesh.bind(new T.Skeleton([...old.bones,palm,fingers,thumb],[...old.boneInverses,...inv]),mesh.bindMatrix.clone())
    old.dispose()
    const pos=new T.Vector3()
    for(let i=0;i<position.count;i++){
      let weight=0
      for(let c=0;c<4;c++)if(skinIndex.getComponent(i,c)===j)weight+=skinWeight.getComponent(i,c)
      if(!weight)continue
      pos.fromBufferAttribute(position,i).applyMatrix4(basis)
      const length=pos.dot(axis), radial=pos.clone().addScaledVector(axis,-length).length()
      // Constrain the new bones to the hand capsule. Leave mixed seams on the wrist.
      const influence=T.MathUtils.smoothstep(length,.003,.022)*(1-T.MathUtils.smoothstep(radial,.026,.043))*(1-T.MathUtils.smoothstep(length,.082,.107))*T.MathUtils.smoothstep(weight,.32,.78)
      const mix=new Map<number,number>()
      const add=(b:number,w:number)=>{if(w>0)mix.set(b,(mix.get(b)||0)+w)}
      for(let c=0;c<4;c++){
        const bone=skinIndex.getComponent(i,c)
        if(bone!==j)add(bone,skinWeight.getComponent(i,c))
      }
      const cuff=1-T.MathUtils.smoothstep(length,-.022,.002)
      add(fore,weight*cuff);add(j,weight*(1-influence)*(1-cuff))
      if(influence>0){
        const edge=T.MathUtils.smoothstep(pos.dot(across),.011,.023)*(1-T.MathUtils.smoothstep(length,.044,.058))
        const dist=T.MathUtils.smoothstep(length,centre.length()*.94,centre.length()*1.55)
        add(k,weight*influence*(1-edge)*(1-dist));add(k+1,weight*influence*(1-edge)*dist);add(k+2,weight*influence*edge);count++
      }
      const pairs=[...mix].sort((a,b)=>b[1]-a[1]).slice(0,4)
      const total=pairs.reduce((s,p)=>s+p[1],0)
      for(let c=0;c<4;c++){
        skinIndex.setComponent(i,c,pairs[c]?.[0]??0)
        skinWeight.setComponent(i,c,(pairs[c]?.[1]??0)/total)
      }
    }
    skinIndex.needsUpdate=skinWeight.needsUpdate=true
  }
  return {centre,count,close(k:number){
    fingers.quaternion.setFromAxisAngle(curl,k*.47)
    thumb.quaternion.setFromAxisAngle(curl,-k*.26)
    palm.quaternion.setFromAxisAngle(across,k*.06)
  }}
}

// The red trailing point on Phoenix's cuff is welded to the left arm. Fold
// that flare against the forearm in bind space. Leave the torso and fingers alone.
export function fitPhoenixSleeve(body:T.Object3D){
  body.traverse(o=>{
    const mesh=o as T.SkinnedMesh
    if(!mesh.isSkinnedMesh)return
    if(!mesh.userData.uniqueGrip){mesh.geometry=mesh.geometry.clone();mesh.userData.uniqueGrip=true}
    const {position:p,skinIndex}=mesh.geometry.attributes
    const names=mesh.skeleton.bones.map(b=>b.name),smooth=T.MathUtils.smoothstep
    for(let i=0;i<p.count;i++){
      const bone=names[skinIndex.getX(i)]
      if(bone!=='LowerArmL'&&bone!=='UpperArmL')continue
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const dist=.79*(y-.32)-.61*(z+.30)
      const amount=smooth(dist,.005,.054)*smooth(-z,.211,.339)*smooth(y,.21,.286)
      if(!amount)continue
      const a=amount*.90
      p.setXYZ(i,x*(1-.65*a),y-a*(y-.292),z-a*(z+.30))
    }
    p.needsUpdate=true
    mesh.geometry.computeVertexNormals()
  })
}
