// rigged figurine -> plain mesh in the raw frame rig.mjs expects (node matrix: scale .5, y + .5)
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize, prune } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
await MeshoptDecoder.ready
const [src, out] = process.argv.slice(2)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(src)
for (const e of doc.getRoot().listExtensionsUsed()) if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(e.extensionName)) e.dispose()
await doc.transform(dequantize())
const node = doc.getRoot().listNodes().find(n => n.getMesh()), prim = node.getMesh().listPrimitives()[0]
prim.setAttribute('JOINTS_0', null); prim.setAttribute('WEIGHTS_0', null)
node.setSkin(null); node.setMatrix([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0, 0.5, 0, 1])
for (const n of doc.getRoot().listNodes()) if (n !== node && !n.getMesh()) n.dispose()
for (const s of doc.getRoot().listSkins()) s.dispose()
const sc = doc.getRoot().listScenes()[0]; if (!sc.listChildren().includes(node)) sc.addChild(node)
await doc.transform(prune())
await io.write(out, doc); console.log('ok', prim.getAttribute('POSITION').getCount())
