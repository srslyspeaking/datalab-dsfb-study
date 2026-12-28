// slim but uncompressed copy (no meshopt) for rigging + dump positions bbox
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { flatten, join, dequantize } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [src, out] = process.argv.slice(2)
const doc = await io.read(src)
for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose()
await doc.transform(dequantize(), flatten(), join())
const meshes = doc.getRoot().listMeshes(); console.log('meshes', meshes.length, 'prims', meshes.map(m => m.listPrimitives().length))
const nodes = doc.getRoot().listNodes().filter(n => n.getMesh()); console.log('mesh nodes', nodes.map(n => [n.getName(), n.getMatrix().map(v => +v.toFixed(3)).join(' ')]))
const p = meshes[0].listPrimitives()[0].getAttribute('POSITION'); const mn = p.getMin([]), mx = p.getMax([]); console.log('bbox', mn.map(v => v.toFixed(3)), mx.map(v => v.toFixed(3)), 'verts', p.getCount())
await io.write(out, doc)
