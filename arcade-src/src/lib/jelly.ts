import * as T from 'three'

// Keep the pixel faces opaque and legible. Approximate a fruit-gel shell
// with rounded shading normals, a milky rim and two softbox highlights.
function glaze(mesh:T.Mesh) {
  const mat=mesh.material as T.MeshStandardMaterial
  if(!mat.isMeshStandardMaterial||/eye|pupil/i.test(mesh.name))return
  const body=mesh.name==='body'
  mat.roughness=body?.31:.46
  mat.metalness=0
  if(!body)return
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const b=g.boundingBox!,centre=b.getCenter(new T.Vector3())
  const half=b.getSize(new T.Vector3()).multiplyScalar(.5).max(new T.Vector3(.001,.001,.001))
  mat.customProgramCacheKey=()=> 'pdbm-gel-1'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gelCentre={value:centre}
    shader.uniforms.gelHalf={value:half}
    shader.vertexShader='uniform vec3 gelCentre,gelHalf; varying vec3 gelDirection;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       gelDirection=normalMatrix*((position-gelCentre)/gelHalf);`)
    shader.fragmentShader='varying vec3 gelDirection;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec3 gelN=normalize(mix(normalize(gelDirection),normal,.24));
      vec3 gelEye=normalize(vViewPosition);
      float rim=pow(1.-clamp(dot(gelN,gelEye),0.,1.),2.);
      float through=1.-smoothstep(-.67,.35,gelN.y);
      vec2 shine=gelN.xy-vec2(-.34,.53);
      float glossy=1.-smoothstep(.76,1.,length(shine*vec2(4.5,8.5)));
      float gleam=1.-smoothstep(.65,1.,length((shine-vec2(.29,.067))*vec2(20.,18.)));
      float sheen=pow(max(0.,dot(gelN,normalize(vec3(.52,.61,.58)))),18.);
      vec3 jelly=outgoingLight*(.86+.14*gelN.y)+diffuseColor.rgb*(.12+.48*through);
      jelly+=mix(diffuseColor.rgb,vec3(1.,.96,.97),.62)*rim*.61;
      outgoingLight=mix(jelly,vec3(1.7,1.66,1.58),min(1.,(.76*glossy+.82*gleam+.22*sheen)*smoothstep(.12,.52,gelN.z)));
      #include <opaque_fragment>`)
  }
}

// A damped stretch and shear around the feet. Eyes and ears inherit the
// deformation, as does the actual collision mesh. The determinant stays 1.
export class Jelly {
  private wrap=new T.Group()
  private time=0
  private stretch=0
  private speed=0
  private shear=0
  private drift=0
  constructor(root:T.Group,body:T.Object3D,keepMaterial=false){
    if(!keepMaterial)body.traverse(o=>{if((o as T.Mesh).isMesh)glaze(o as T.Mesh)})
    this.wrap.add(body)
    this.wrap.matrixAutoUpdate=false
    root.add(this.wrap)
  }
  kick(force:number,lean:number){
    this.speed=T.MathUtils.clamp(this.speed+force,-9,9)
    this.drift=T.MathUtils.clamp(this.drift+lean,-7,7)
  }
  update(dt:number,lite:boolean) {
    this.time+=dt
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
    for(let i=0;i<steps;i++){
      this.speed-=h*(425*this.stretch+8.8*this.speed)
      this.stretch+=h*this.speed
      this.drift-=h*(275*this.shear+7.6*this.drift)
      this.shear+=h*this.drift
    }
    const sway=Math.sin(this.time*4.6)
    const stretch=1+(lite?.22:1)*(.032*sway+this.stretch)
    const width=1/Math.sqrt(stretch)
    const lean=(lite?.15:1)*(this.shear+.022*Math.sin(this.time*3.1))
    this.wrap.matrix.makeScale(width,stretch,width)
    // Shear along the lane in world space even for a pet turned to the side.
    const yaw=this.wrap.parent?.rotation.y??0
    this.wrap.matrix.elements[4]=Math.cos(yaw)*lean
    this.wrap.matrix.elements[6]=Math.sin(yaw)*lean
    this.wrap.matrixWorldNeedsUpdate=true
  }
}
