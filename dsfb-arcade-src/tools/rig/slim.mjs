import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { weld, simplify, prune, dedup, textureCompress, normals, center, meshopt } from '@gltf-transform/functions'
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
const [src, out, tris = '40000'] = process.argv.slice(2)
await MeshoptSimplifier.ready; await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(src)
let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += p.getIndices() ? p.getIndices().getCount() / 3 : 0
const ratio = Math.min(1, +tris / n)
for (const mat of doc.getRoot().listMaterials()) {        // toon-ish look: keep only the painted colour
  mat.getNormalTexture()?.dispose(); mat.setNormalTexture(null)
  mat.setMetallicRoughnessTexture(null); mat.setMetallicFactor(0); mat.setRoughnessFactor(0.85)
}
await doc.transform(weld())
const cnt = () => { let c = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) c += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; return c }
console.log('welded', cnt(), 'verts', doc.getRoot().listAccessors().map(a=>a.getCount()).join(','))
await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01, lockBorder: false }))
const m2 = cnt()
await doc.transform(normals({ overwrite: true }), center({ pivot: 'below' }), dedup(), prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(out, doc)
console.log(out, Math.round(n), '->', Math.round(m2), 'tris')
