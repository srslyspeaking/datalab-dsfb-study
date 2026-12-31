import * as THREE from 'three'

/**
 * Hand-held weapons built from simple shapes (no model files): guns, bows, a staff.
 * Weapon frame: the grip is at the origin, +y points along the barrel / arrow / staff,
 * +x points "down" (the hand holder turns +y forward and +x down).
 * Sizes are in the heroine's own units (she is 1 tall).
 */
export type ProcKind = 'pistol' | 'rifle' | 'blaster' | 'bow' | 'crossbow' | 'staff' | 'wand'

const std = (color: number, metal = 0.3, rough = 0.5, emissive = 0, ei = 0) =>
  new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive, emissiveIntensity: ei })
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; return o
}
const cyl = (r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 10) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.position.set(x, y, z); o.castShadow = true; return o
}

export interface BuiltWeapon {
  obj: THREE.Group; tip: THREE.Object3D; arrow?: THREE.Object3D
  /** how it is held: one hand, a shouldered long gun (stock at the shoulder, other hand on the fore-end), or a bow */
  hold: 'one' | 'long' | 'bow'
  /** weapon-frame y of the butt (long guns) and of the support hand's grip on the fore-end */
  butt?: number; fore?: number; stringRest?: number
  /** bow only: pull the string to this weapon-frame point (null = at rest); the nocked arrow follows */
  draw?: (nock: THREE.Vector3 | null) => void
}

export function buildWeapon(kind: ProcKind, compact=false, bowModel?:THREE.Group): BuiltWeapon {
  const g = new THREE.Group(), tip = new THREE.Object3D()
  const dark = std(0x2b2540, 0.6, 0.35), metal = std(0xc9cfe0, 0.9, 0.25), wood = std(0x8a5a35, 0.1, 0.7)
  // A full stock ends at the rear face of the rubber pad. The same point
  // is the rotation pivot for aiming, low ready and recoil.
  const stock=(start:number)=>{
    const end=compact?-.195:-.183
    g.add(box(.026,start-end,.025,wood,-.006,(start+end)/2),
      box(.041,.060,.026,wood,.008,end+.039),
      box(.069,.014,.032,dark,.009,end+.007))
    return end
  }
  let stringRest:number|undefined
  let arrow: THREE.Object3D | undefined, draw: BuiltWeapon['draw'], hold: BuiltWeapon['hold'] = 'one', butt: number | undefined, fore: number | undefined
  switch (kind) {
    case 'pistol': {
      g.add(box(0.026, 0.15, 0.024, dark, -0.012, 0.05), box(0.03, 0.03, 0.02, metal, -0.012, 0.13))
      g.add(box(0.05, 0.026, 0.02, dark, 0.02, -0.005)); g.add(box(0.012, 0.03, 0.016, std(0xff6fb5, 0.4, 0.4, 0xff6fb5, 0.6), -0.03, 0.04))
      tip.position.set(-0.012, 0.15, 0); break
    }
    case 'rifle': {
      g.add(box(0.03, 0.30, 0.026, dark, -0.01, 0.12), cyl(0.008, 0.14, metal, -0.016, 0.33))
      g.add(box(0.05, 0.024, 0.02, dark, 0.03, 0.0), box(0.018, 0.08, 0.018, metal, -0.035, 0.12))   // grip, scope
      tip.position.set(-0.016, 0.4, 0); hold = 'long'; butt = stock(-.027); fore = compact?.14:.158; break
    }
    case 'blaster': {
      const glow = std(0x7fd8ff, 0.2, 0.3, 0x7fd8ff, 1.4)
      g.add(box(0.04, 0.2, 0.034, std(0xf4f1ff, 0.5, 0.3), -0.01, 0.07), box(0.05, 0.026, 0.024, dark, 0.025, 0.0))
      for (let i = 0; i < 3; i++) g.add(cyl(0.022, 0.012, glow, -0.01, 0.06 + i * 0.04))
      g.add(cyl(0.012, 0.05, glow, -0.01, 0.19)); tip.position.set(-0.01, 0.22, 0); break
    }
    case 'bow': {
      const r = compact ? .172 : .20, arc = compact ? 1.82 : 1.93, bowM = std(0xd6a0ff, 0.3, 0.45, 0x9a5cff, 0.25)
      const limb = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 28, arc), bowM)
      limb.position.set(0, -r, 0); limb.rotation.z = Math.PI / 2 - arc / 2   // the arc's middle sits in the hand and bulges forward
      // tips of the arc, in the weapon frame
      const a0 = limb.rotation.z, a1 = a0 + arc, p0 = new THREE.Vector3(Math.cos(a0) * r, Math.sin(a0) * r - r, 0), p1 = new THREE.Vector3(Math.cos(a1) * r, Math.sin(a1) * r - r, 0)
      const strM = std(0xffffff, 0, 0.9), seg = () => new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 4), strM)
      const s0 = seg(), s1 = seg(), up = new THREE.Vector3(0, 1, 0)
      const span = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()) }
      if(bowModel){
        const k=compact?.51:.59
        const limbs=bowModel.clone(true)
        limbs.rotation.z=-Math.PI/2
        limbs.scale.setScalar(k)
        limbs.position.set(-.572*k,-.039*k,0)
        limbs.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=true})
        g.add(limbs)
        // The source string is removed between the two decorative nocks.
        p0.set(.321*k,-.186*k,0)
        p1.set(-.321*k,-.186*k,0)
        strM.color.set(0xffda83)
        strM.emissive.set(0xf8bb4a)
        strM.emissiveIntensity=.36
      }
      const rest = p0.clone().add(p1).multiplyScalar(0.5)
      stringRest=-rest.y
      if(!bowModel)g.add(limb,box(0.063, 0.021, 0.02, wood, .033, 0))
      g.add(s0,s1)
      // a nocked arrow on the string, pointing past the grip; hidden while it flies
      const ar = makeArrow(); g.add(ar); arrow = ar
      const head = 0.26 + 0.035
      draw = (nock: THREE.Vector3 | null) => {
        const n = nock || rest; span(s0, p0, n); span(s1, n, p1)
        const len = Math.hypot(n.x, 0.07 - n.y, -.018-n.z)   // tail on the string, head just past the bow hand
        ar.position.copy(n); ar.scale.set(1, len / head, 1); ar.quaternion.setFromUnitVectors(up, new THREE.Vector3(-n.x, 0.07 - n.y, -.018-n.z).normalize())
      }
      draw(null); hold = 'bow'
      tip.position.set(0, .07, -.018); break
    }
    case 'crossbow': {
      g.add(box(0.03, 0.26, 0.03, wood, 0, 0.06), box(0.05, 0.026, 0.02, dark, 0.03, -0.02))
      const r = 0.13, arc = 2.0, limb = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 22, arc), std(0x3d3555, 0.7, 0.4))
      limb.rotation.set(0, Math.PI / 2, Math.PI / 2 - arc / 2); limb.position.set(0, 0.2 - r, 0)
      g.add(limb)
      const ar = makeArrow(0.18); ar.position.set(-0.02, 0.06, 0); g.add(ar); arrow = ar
      tip.position.set(-0.02, 0.22, 0); hold = 'long'; butt = stock(-.068); fore = 0.101; break
    }
    case 'staff': {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), std(0xff9ed2, 0.2, 0.2, 0xff6fb5, 1.6))
      gem.position.set(0, 0.47, 0)
      g.add(cyl(0.011, 0.62, wood, 0, 0.16), new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 16), std(0xffd36e, 0.9, 0.3)).translateY(0.44), gem)
      tip.position.set(0, 0.47, 0); break
    }
    case 'wand': {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), std(0xffe27a, 0.3, 0.2, 0xffd36e, 1.8))
      star.position.set(0, 0.17, 0); star.scale.set(1, 1, 0.4)
      g.add(cyl(0.007, 0.2, std(0xf4f1ff, 0.3, 0.4), 0, 0.06), star); tip.position.set(0, 0.17, 0); break
    }
  }
  g.add(tip)
  return { obj: g, tip, arrow, hold, butt, fore, draw, stringRest }
}

/** an arrow pointing along +y, tail at the origin */
export function makeArrow(len = 0.26) {
  const a = new THREE.Group()
  const shaft = cyl(0.004, len, std(0xf4e2c4, 0, 0.8), 0, len / 2, 0, 5)
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 6), std(0xc9cfe0, 0.9, 0.25, 0x7fd8ff, 0.4)); head.position.y = len + 0.015
  const fl = std(0xff9ed2, 0, 0.6)
  a.add(shaft, head, box(0.002, 0.04, 0.02, fl, 0, 0.025), box(0.02, 0.04, 0.002, fl, 0, 0.025))
  return a
}
