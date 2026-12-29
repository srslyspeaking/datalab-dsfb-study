// OBJ (+ chosen textures) -> GLB. usage: obj2glb.mjs in.obj out.glb Object_7=blade.png[:emissive.png] Object_9=hilt.png ...
import { Document, NodeIO } from '@gltf-transform/core'
import fs from 'fs'
const [src, out, ...maps] = process.argv.slice(2)
const want = Object.fromEntries(maps.map(m => { const [o, t] = m.split('='); return [o, t.split(':')] }))
const V = [], T = [], N = [], objs = {}; let cur = null
for (const line of fs.readFileSync(src, 'utf8').split('\n')) {
  const p = line.trim().split(/\s+/)
  if (p[0] === 'v') V.push(p.slice(1, 4).map(Number)); else if (p[0] === 'vt') T.push(p.slice(1, 3).map(Number)); else if (p[0] === 'vn') N.push(p.slice(1, 4).map(Number))
  else if (p[0] === 'o') { cur = objs[p[1]] = [] } else if (p[0] === 'f' && cur) {
    const vs = p.slice(1).map(s => s.split('/').map(x => x ? +x : 0))
    for (let i = 1; i + 1 < vs.length; i++) cur.push(vs[0], vs[i], vs[i + 1])
  }
}
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), mesh = doc.createMesh('weapon')
const tex = f => doc.createTexture(f).setImage(fs.readFileSync(f)).setMimeType('image/png')
for (const [name, files] of Object.entries(want)) {
  const f = objs[name]; if (!f) { console.log('missing', name); continue }
  const pos = new Float32Array(f.length * 3), uv = new Float32Array(f.length * 2), nrm = new Float32Array(f.length * 3)
  f.forEach(([vi, ti, ni], i) => { pos.set(V[vi - 1], i * 3); if (ti) uv.set([T[ti - 1][0], 1 - T[ti - 1][1]], i * 2); if (ni) nrm.set(N[ni - 1], i * 3) })
  const mat = doc.createMaterial(name).setBaseColorTexture(tex(files[0])).setMetallicFactor(0.4).setRoughnessFactor(0.5)
  if (files[1]) mat.setEmissiveTexture(tex(files[1])).setEmissiveFactor([1, 1, 1])
  const prim = doc.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buf))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uv).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(nrm).setBuffer(buf))
  mesh.addPrimitive(prim)
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]) }
  console.log(name, f.length / 3, 'tris bbox', mn.map(v => v.toFixed(3)), mx.map(v => v.toFixed(3)))
}
scene.addChild(doc.createNode('weapon').setMesh(mesh))
await new NodeIO().write(out, doc)
