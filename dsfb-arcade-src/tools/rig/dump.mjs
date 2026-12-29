import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import fs from 'fs'
const [src, out] = process.argv.slice(2)
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(src)
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0]
const P = prim.getAttribute('POSITION').getArray(), U = prim.getAttribute('TEXCOORD_0').getArray()
const tex = prim.getMaterial().getBaseColorTexture()
fs.writeFileSync(out + '.pos', Buffer.from(P.buffer, P.byteOffset, P.byteLength)); fs.writeFileSync(out + '.uv', Buffer.from(U.buffer, U.byteOffset, U.byteLength))
fs.writeFileSync(out + '.' + (tex.getMimeType().split('/')[1]), tex.getImage())
const I = prim.getIndices(); if (I) { const a = I.getArray(); fs.writeFileSync(out + '.idx', Buffer.from(new Uint32Array(a).buffer)) }
console.log(P.length / 3, tex.getMimeType(), !!I)
