import * as THREE from 'three'

// Orthographic renders from the supplied scenes. Reuse one texture across the whole strip.
const images = new Map<string, THREE.Texture>()
export function scenery(id: string, world: THREE.Group, base: string, lite: boolean) {
  dressVerge(id,world,lite)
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

// Deterministic scenery on both banks. Three batches regardless of strip length.
function dressVerge(id:string,world:THREE.Group,lite:boolean){
  const wild=['forest','grove','camp','mill','pines','snow','towers'].includes(id)
  const snow=id==='snow', pine=id==='pines', dock=id==='harbor'
  const palette:Record<string,number[]>={
    arcade:[0x535184,0x68eafa,0xff85c4],space:[0x607a99,0xaefbff,0xe9eff5],
    shop:[0x59999b,0xffcf78,0xff847c],dungeon:[0x79708b,0xffb255,0xc0aac8],
    street:[0xaa7665,0xffe9ad,0x629ba0],harbor:[0x91634c,0xfee8aa,0x477f96]
  }
  const [stone,light,trim]=palette[id]??[0x956644,0xffda73,0x88af50]
  const green=snow?0x548580:pine?0x967743:id==='camp'?0x99923e:0x538653
  const leaf=snow?0xeaffff:pine?0xef9453:id==='camp'?0xeac35e:0xa2c84e
  let seed=id.charCodeAt(0)*937+id.length
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const batches:[THREE.Matrix4,THREE.Color][][]=Array.from({length:9},()=>[])
  function add(k:number,x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0){
    // The nearest wall trim is at 4.4 - .65. Cull it with its wall on camera pans.
    batches[k+(Math.abs(z)<3.5?0:z<0?3:6)].push([new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z),new THREE.Color(c).multiplyScalar(.82+.28*rnd())])
  }
  for(const sign of [-1,1]){
    for(let i=0;i<78;i++){
      const x=-16+i*.96+rnd()*.4,z=sign*(4.4+rnd()*3.2),h=1.5+rnd()*2.9
      if(wild){
        add(0,x,h*.26,z,.18,h*.6,.2,stone)
        for(let j=0;j<3;j++){
          const r=h*(.26-.054*j)
          add(pine||snow?2:1,x+.1*j,h*(.44+j*.19),z,r,h*(pine||snow?.47:.21),r,j===2?leaf:green,rnd())
        }
        if(snow)add(2,x,h*.905,z,.14*h,.36*h,.14*h,leaf)
      }else if(dock){
        add(0,x,.47,z,.23,.94,.23,stone)
        add(0,x,.94,z,.26,.12,.26,light)
        add(0,x,.57,sign*5.7,1.08,.12,.14,trim)
        if(i%4===0){add(0,x,h*.45,z,.08,h,.08,stone);add(2,x,h*.7,z,.48,.42*h,.1,0xfff0cf)}
      }else{
        add(0,x,h*.5,z,1.5,h,1.2,stone)
        add(0,x,h,z,1.64,.15,1.31,trim)
        for(let j=0;j<3;j++)add(0,x,.6+j*.29,z-sign*.615,.78,.13,.06,j===1?trim:light)
        add(0,x-.53,h*.49,z-sign*.65,.1,h,.14,trim)
      }
    }
    for(let i=0;i<(lite?104:185);i++){
      const x=-12+i*(lite?.61:.345),z=sign*(1.55+rnd()*1.7),r=.085+rnd()*.21
      add(1,x,r*.4,z,r*1.35,r,r,wild?(i%3?green:leaf):stone,rnd()*3)
      if(i%3===0){
        add(0,x,r*1.04,z,.028,r*1.8,.028,wild?green:trim)
        add(1,x,r*2,z,.085,.081,.083,wild?[0xfff4bd,0xff9a6f,0xf5bded][i%5%3]:light)
      }
      add(1,x,.006,sign*(.76+rnd()*.86),.045+r*.25,.014,.038,snow?0xdefaff:wild?0xd4bf86:trim,rnd()*3)
    }
  }
  batches.forEach((items,index)=>{
    const i=index%3
    if(!items.length)return
    const geo=i===0?new THREE.BoxGeometry():i===1?new THREE.DodecahedronGeometry(1):new THREE.ConeGeometry(1,1,7)
    const mesh=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial(),items.length)
    items.forEach(([m,c],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,c)})
    mesh.userData.bankSide=index<3?0:index<6?-1:1
    mesh.userData.flowers=true;world.add(mesh)
  })
}
