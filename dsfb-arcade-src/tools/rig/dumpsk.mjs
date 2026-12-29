import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { dequantize } from '@gltf-transform/functions'
import fs from 'fs'
await MeshoptDecoder.ready
const [src, out] = process.argv.slice(2)
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(src)
await doc.transform(dequantize())
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0]
const w = (n, a) => fs.writeFileSync(out + n, Buffer.from(a.buffer, a.byteOffset, a.byteLength))
const node = doc.getRoot().listNodes().find(n => n.getMesh()), M = node.getWorldMatrix(), A = prim.getAttribute('POSITION').getArray().slice()
for (let i = 0; i < A.length; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2]; A[i] = M[0] * x + M[4] * y + M[8] * z + M[12]; A[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; A[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14] }
const skin0 = doc.getRoot().listSkins()[0], ibm = skin0.getInverseBindMatrices().getArray().slice(0, 16), p0 = skin0.listJoints()[0].getWorldTranslation()
const D = ibm.slice(); D[12] += p0[0]; D[13] += p0[1]; D[14] += p0[2]   // T(p0)*IBM0 (IBM's linear part unchanged)
for (let i = 0; i < A.length; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2]
  const bx = D[0] * x + D[4] * y + D[8] * z + D[12], by = D[1] * x + D[5] * y + D[9] * z + D[13], bz = D[2] * x + D[6] * y + D[10] * z + D[14]
  A[i] = 2 * bx; A[i + 1] = 2 * by - 1; A[i + 2] = 2 * bz }
console.log('D', D.map(v => +v.toFixed(4)).join(' '))
w('.pos', A); w('.uv', prim.getAttribute('TEXCOORD_0').getArray())
w('.j', new Uint16Array(prim.getAttribute('JOINTS_0').getArray())); w('.w', new Float32Array(prim.getAttribute('WEIGHTS_0').getArray()))
w('.idx', new Uint32Array(prim.getIndices().getArray()))
const tex = prim.getMaterial().getBaseColorTexture(); fs.writeFileSync(out + '.webp', tex.getImage())
const skin = doc.getRoot().listSkins()[0]; fs.writeFileSync(out + '.joints.json', JSON.stringify(skin.listJoints().map(j => [j.getName(), j.getWorldTranslation()])))
console.log(prim.getAttribute('POSITION').getCount())
