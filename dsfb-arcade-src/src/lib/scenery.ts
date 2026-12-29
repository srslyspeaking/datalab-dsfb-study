import * as THREE from 'three'

// Orthographic renders from the supplied scenes. Reuse one texture across the whole strip.
const images = new Map<string, THREE.Texture>()
export function scenery(id: string, world: THREE.Group, base: string, lite: boolean) {
  const winter = id === 'snow'
  if (!winter && id !== 'mill' && id !== 'pines') return
  const layer = (file: string, z: number, width: number, height: number, bottom: number, stride: number, offset: number, rate: number, tint = 0xffffff) => {
    let map = images.get(file)
    if (!map) {
      map = new THREE.TextureLoader().load(base + 'trails/' + file + '.webp')
      map.colorSpace = THREE.SRGBColorSpace
      images.set(file, map)
    }
    const group = new THREE.Group()
    group.userData.parallax = 1 - rate
    const mat = new THREE.MeshBasicMaterial({ map, color: tint, alphaTest: .39, side: THREE.DoubleSide })
    const plane = new THREE.PlaneGeometry(width, height)
    for (let k = -2; k <= Math.ceil(44 * rate / stride) + 2; k++) {
      const o = new THREE.Mesh(plane, mat)
      o.position.set(offset + stride * k, bottom + height / 2, z - (k & 1) * .17)
      if (k & 1) o.scale.x = -1
      group.add(o)
    }
    group.userData.trailMaterial = mat
    world.add(group)
  }
  if (winter) {
    layer('snow', -6.4, 13, 5.2, -2.96, 10.1, 0, .35, 0xdcf0ff)
    return
  }
  layer('cliffs', -8.2, 20, 5.4, -1.6, 17, -1, .23, id === 'mill' ? 0xb5eccc : 0xffc19b)
  layer('pine', -5.7, 5.65, 3.8, -.51, 5.4, .5, .47, id === 'mill' ? 0xc3e6e5 : 0xffbd9a)
  layer('bakery', -3.4, 2.28, 2.46, -.04, 17, id === 'mill' ? -.45 : 3.7, .8)
  const bed = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshLambertMaterial(), 360 * 3)
  const m = new THREE.Matrix4()
  for (let k=0;k<360;k++) {
    const x = -8 + .17*k, z = (k%4 ? -1.05 : 1.61) + .36*Math.sin(50*k)
    const h = .07 + .041*Math.cos(k*11)
    const pixel = (part:number, dx:number, y:number, w:number, height:number, tint:number) => {
      bed.setMatrixAt(k*3+part, m.makeScale(w,height,w).setPosition(x+dx,y,z))
      bed.setColorAt(k*3+part,new THREE.Color(tint))
    }
    pixel(0,0,h*.5,.027,h,0x346543)
    pixel(1,.035,h*.45,.05,.033,0x78a535)
    pixel(2,0,h,.057,.044,[0xffd24c,0xff806a,0xfff9df,0xb7afff,0xffaa32][k%5])
  }
  bed.userData.flowers = true
  world.add(bed)
  if (lite) return
  // Tiny emissive windows and pixels of light among the near trees.
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(.035,.035,.035), new THREE.MeshBasicMaterial({ color: 0xffed91 }), 90)
  const matrix = new THREE.Matrix4()
  for (let i=0; i<90; i++) sparks.setMatrixAt(i, matrix.makeTranslation(-8 + i*.71, .28 + .67*(1+Math.sin(i*81)), -1.65 - (i%6)*.24))
  sparks.userData.flies = true
  world.add(sparks)
}
export function moveLayers(world: THREE.Group, time: number) {
  for (const o of world.children) {
    if (o.userData.parallax) o.position.x = -world.position.x * o.userData.parallax
    if (o.userData.flies) o.position.set(Math.sin(time*.7)*.14,Math.sin(time*1.6)*.11,0)
  }
}
