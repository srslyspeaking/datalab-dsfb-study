import * as THREE from 'three'

// Keep the source materials untouched: glTF clones share materials across scenes.
export class WeaponFinish {
  private active:{mesh:THREE.Mesh, original:THREE.Material|THREE.Material[], coat:THREE.MeshStandardMaterial}[]=[]
  clear(){
    for(const {mesh,original,coat} of this.active){
      mesh.material=original
      coat.dispose()
    }
    this.active=[]
  }
  apply(root:THREE.Object3D|undefined, color?:string){
    if(!root || !color || !/^#[0-9a-f]{6}$/i.test(color)){this.clear();return}
    if(!this.active.length){
      root.traverse(o=>{
        if(!(o instanceof THREE.Mesh)||o.userData.glove)return
        const original=o.material
        const m=Array.isArray(original)?original[0]:original
        const coat=new THREE.MeshStandardMaterial({
          roughness:.49,metalness:.18,side:m.side,
          normalMap:m.normalMap??null,normalScale:m.normalScale?.clone()??new THREE.Vector2(1,1),
          transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest
        })
        this.active.push({mesh:o,original,coat})
        o.material=coat
      })
    }
    for(const {coat} of this.active)coat.color.set(color)
  }
}
