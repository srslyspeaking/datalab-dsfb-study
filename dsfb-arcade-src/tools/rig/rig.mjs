// Auto-rig a standing figurine: a humanoid skeleton placed at hand-picked landmarks, skin weights from distance to each bone.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, prune } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import fs from 'fs'
await MeshoptEncoder.ready
const [name, src, out] = process.argv.slice(2)
const M = JSON.parse(fs.readFileSync(process.env.MARKS || 'marks.json', 'utf8'))[name]
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(src), root = doc.getRoot(), buf = root.listBuffers()[0]
const meshNode = root.listNodes().find(n => n.getMesh()), prim = meshNode.getMesh().listPrimitives()[0]
// bake the node transform (scale .5, y+.5) into the vertices: feet at y=0, height 1
const mat = meshNode.getMatrix(), P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL')
const tf = (p) => [p[0] * mat[0] + mat[12], p[1] * mat[5] + mat[13], p[2] * mat[10] + mat[14]]
const pos = P.getArray(), nrm = N && N.getArray(), rot = (M.rot || 0) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot)
const ry = (x, z) => [x * cr + z * sr, -x * sr + z * cr]     // turn the figure so she faces +x
for (let i = 0; i < pos.length; i += 3) { const [x, z] = ry(pos[i], pos[i + 2]); const q = tf([x, pos[i + 1], z]); pos.set(q, i)
  if (nrm) { const [nx, nz] = ry(nrm[i], nrm[i + 2]); nrm[i] = nx; nrm[i + 2] = nz } }
if (nrm) N.setArray(nrm)
let y0 = 1e9, y1 = -1e9; for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]) }
const K = 1 / (y1 - y0); for (let i = 0; i < pos.length; i += 3) { pos[i] *= K; pos[i + 1] = (pos[i + 1] - y0) * K; pos[i + 2] *= K }
const tf0 = tf; const tfn = p => { const q = tf0(p); return [q[0] * K, (q[1] - y0) * K, q[2] * K] }
P.setArray(pos); meshNode.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
const L = {}; for (const k in M) if (!['rot', 'rad', 'base', 'seam', 'armMaxY', 'crossLegs', 'noArm'].includes(k)) L[k] = tfn(M[k])
const NOARM = (M.noArm || []).map(([a, b]) => { const p = tfn(a), q = tfn(b); return [[Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.min(p[2], q[2])], [Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.max(p[2], q[2])]] })
if (process.env.BAKED_OUT) fs.writeFileSync(process.env.BAKED_OUT, Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength))
// skeleton: [name, head landmark, tail landmark, parent, falloff]
const B = [
  ['Hips', 'hips', 'spine', null, 0.11], ['Spine', 'spine', 'chest', 'Hips', 0.1], ['Chest', 'chest', 'neck', 'Spine', 0.1],
  ['Neck', 'neck', 'head', 'Chest', 0.05], ['Head', 'head', 'headTop', 'Neck', 0.13],
  ['ShoulderL', 'shoulderL', 'armL', 'Chest', 0.04], ['UpperArmL', 'armL', 'elbowL', 'ShoulderL', 0.045], ['LowerArmL', 'elbowL', 'wristL', 'UpperArmL', 0.04], ['HandL', 'wristL', 'handEndL', 'LowerArmL', 0.04],
  ['ShoulderR', 'shoulderR', 'armR', 'Chest', 0.04], ['UpperArmR', 'armR', 'elbowR', 'ShoulderR', 0.045], ['LowerArmR', 'elbowR', 'wristR', 'UpperArmR', 0.04], ['HandR', 'wristR', 'handEndR', 'LowerArmR', 0.04],
  ['UpperLegL', 'legL', 'kneeL', 'Hips', 0.07], ['LowerLegL', 'kneeL', 'ankleL', 'UpperLegL', 0.06], ['FootL', 'ankleL', 'toeL', 'LowerLegL', 0.05],
  ['UpperLegR', 'legR', 'kneeR', 'Hips', 0.07], ['LowerLegR', 'kneeR', 'ankleR', 'UpperLegR', 0.06], ['FootR', 'ankleR', 'toeR', 'LowerLegR', 0.05],
]
const nodes = {}, scene = root.listScenes()[0]
for (const [nm, h, , par] of B) {
  const n = doc.createNode(nm); nodes[nm] = n
  const hp = L[h], pp = par ? L[B.find(b => b[0] === par)[1]] : [0, 0, 0]
  n.setTranslation([hp[0] - pp[0], hp[1] - pp[1], hp[2] - pp[2]])
  if (par) nodes[par].addChild(n); else scene.addChild(n)
}
const ibm = new Float32Array(B.length * 16)
B.forEach(([, h], j) => { const p = L[h]; ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], j * 16) })
const skin = doc.createSkin('figure').setSkeleton(nodes.Hips).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf))
B.forEach(([nm]) => skin.addJoint(nodes[nm])); meshNode.setSkin(skin)
// weights
let segT = 0
const segD = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]
  const t0 = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1); segT = t0
  const t = Math.max(0, Math.min(1, t0))
  return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) }
const cz = L.hips[2], n = P.getCount(), J = new Uint16Array(n * 4), W = new Float32Array(n * 4)
const isL = nm => nm.endsWith('L'), isR = nm => nm.endsWith('R') && !nm.startsWith('Chest')
// bone "radius": a vertex belongs to the bone whose surface it is nearest to; blends only near the joints
const RAD = { Hips: 0.085, Spine: 0.08, Chest: 0.085, Neck: 0.03, Head: 0.075, ShoulderL: 0.03, ShoulderR: 0.03, UpperArmL: 0.028, UpperArmR: 0.028, LowerArmL: 0.024, LowerArmR: 0.024,
  HandL: 0.022, HandR: 0.022, UpperLegL: 0.05, UpperLegR: 0.05, LowerLegL: 0.035, LowerLegR: 0.035, FootL: 0.03, FootR: 0.03, ...(M.rad || {}) }
for (let i = 0; i < n; i++) {
  const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  const de = B.map(([nm, h, t]) => {
    let d = segD(p, L[h], L[t]) - RAD[nm]
    if (M.noArm && /Arm|Hand/.test(nm) && NOARM.some(([a, b]) => p[0] >= a[0] && p[0] <= b[0] && p[1] >= a[1] && p[1] <= b[1] && p[2] >= a[2] && p[2] <= b[2])) d += 1   // cloth next to the hand, not on it
    if (/Leg|Foot/.test(nm)) { const raw = d + RAD[nm]; if (raw > 0.115) d += (raw - 0.115) * 6 }   // hair and capes hanging by the thighs stay with the body
    if (/LowerArm/.test(nm) && segT > 1.08) d += (segT - 1.08) * 0.6   // past the wrist: hand or body, not forearm (tassels, skirts by the hand)
    const legb = /Leg|Foot/.test(nm) && M.crossLegs   // crossed legs: the left shin is on the right below the knee
    if (!legb && isL(nm) && p[2] > cz + 0.02) d += 0.15
    if (!legb && isR(nm) && p[2] < cz - 0.02) d += 0.15
    if (/Arm|Hand|Shoulder/.test(nm)) { const bx = L[h][0]; if (p[0] < bx - 0.035) d += (bx - 0.035 - p[0]) * 3 }
    if (/Hand/.test(nm) && p[1] < L[t][1] - 0.02) d += 0.2
    if (M.armMaxY && /Arm|Hand/.test(nm) && p[1] > M.armMaxY) d += 0.3   // a hand touching the hat: the hat stays on the head
    if (/Hand/.test(nm)) { const raw = d + RAD[nm]; if (raw > 0.05) d += (raw - 0.05) * 4 }   // tails, ribbons, sleeves beyond the hand stay put
    if (/LowerArm/.test(nm)) { const raw = d + RAD[nm]; if (raw > 0.06) d += (raw - 0.06) * 2 }
    return d
  })
  const mn = Math.min(...de)
  const sc = de.map((d, j) => [j, Math.exp(-(d - mn) / 0.012)]).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const s = sc.reduce((a, b) => a + b[1], 0)
  sc.forEach(([j, w], k) => { J[i * 4 + k] = j; W[i * 4 + k] = w / s })
}
// cut triangles that a standing correction ("base", e.g. the nurse lowering her salute) would stretch into sheets
if (M.base) {
  const rotX = (p, c, a) => { const y = p[1] - c[1], z = p[2] - c[2], ca = Math.cos(a), sa = Math.sin(a); return [p[0], c[1] + y * ca - z * sa, c[2] + y * sa + z * ca] }
  const jU = B.findIndex(b => b[0] === 'UpperArmR'), jL = B.findIndex(b => b[0] === 'LowerArmR'), jH = B.findIndex(b => b[0] === 'HandR')
  const aU = (M.base.UpperArmR || [0])[0], aL = (M.base.LowerArmR || [0])[0]
  const elbow1 = rotX(L.elbowR, L.armR, aU)
  const def = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], up = rotX(p, L.armR, aU)
    const lo = rotX(up, elbow1, aL)   // the forearm turns about the (already moved) elbow
    let q = [0, 0, 0]
    for (let k = 0; k < 4; k++) { const j = J[i * 4 + k], w = W[i * 4 + k], v = j === jU ? up : (j === jL || j === jH) ? lo : p; q[0] += v[0] * w; q[1] += v[1] * w; q[2] += v[2] * w }
    def.set(q, i * 3)
  }
  const I = prim.getIndices(), idx = I ? I.getArray() : null, nt = idx ? idx.length / 3 : n / 3, vi = (t, k) => idx ? idx[t * 3 + k] : t * 3 + k
  const d = (A, i, j) => Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2])
  let cut = 0
  for (let t = 0; t < nt; t++) {
    const a = vi(t, 0), b = vi(t, 1), c = vi(t, 2)
    const r0 = Math.max(d(pos, a, b), d(pos, b, c), d(pos, c, a)), r1 = Math.max(d(def, a, b), d(def, b, c), d(def, c, a))
    if (r1 > 0.015 && r1 > r0 * 2.2) { cut++; if (idx) { idx[t * 3 + 1] = a; idx[t * 3 + 2] = a } else for (let k = 1; k < 3; k++) for (let c2 = 0; c2 < 3; c2++) pos[(t * 3 + k) * 3 + c2] = pos[t * 9 + c2] }
  }
  if (idx) I.setArray(idx); else P.setArray(pos)
  console.log('stretch cut', cut, 'triangles')
}
// cut triangles that a raised arm would stretch into sheets (cloth lying against the arm: a sash, a skirt, hair)
{
  const I = prim.getIndices(), idx = I ? I.getArray() : null, nt = idx ? idx.length / 3 : n / 3, vi = (t, k) => idx ? idx[t * 3 + k] : t * 3 + k
  const d3 = (A, i, j) => Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2])
  let cut = 0
  for (const S of ['L', 'R']) for (const ang of [1.5, 2.6]) {
    const chain = new Set(['UpperArm' + S, 'LowerArm' + S, 'Hand' + S].map(nm => B.findIndex(b => b[0] === nm))), c = L['arm' + S]
    const ca = Math.cos(ang), sa = Math.sin(ang), def = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3] - c[0], y = pos[i * 3 + 1] - c[1], r = [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, pos[i * 3 + 2]]
      let q = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k], v = chain.has(J[i * 4 + k]) ? r : [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; q[0] += v[0] * w; q[1] += v[1] * w; q[2] += v[2] * w }
      def.set(q, i * 3)
    }
    for (let t = 0; t < nt; t++) {
      const a = vi(t, 0), b = vi(t, 1), cc = vi(t, 2)
      const r0 = Math.max(d3(pos, a, b), d3(pos, b, cc), d3(pos, cc, a)), r1 = Math.max(d3(def, a, b), d3(def, b, cc), d3(def, cc, a))
      const aw = v => { let w = 0; for (let k = 0; k < 4; k++) if (chain.has(J[v * 4 + k])) w += W[v * 4 + k]; return w }
      const ws = [aw(a), aw(b), aw(cc)], jump = Math.max(...ws) - Math.min(...ws)
      const nearShoulder = Math.hypot(pos[a * 3] - c[0], pos[a * 3 + 1] - c[1], pos[a * 3 + 2] - c[2]) < 0.09
      if (!nearShoulder && jump > 0.8 && r1 > 0.02 && r1 > r0 * 2.5) { cut++; if (idx) { idx[t * 3 + 1] = a; idx[t * 3 + 2] = a } }
    }
  }
  if (idx) I.setArray(idx)
  console.log('arm-raise stretch cut', cut, 'triangles')
}
prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(J).setBuffer(buf))
prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(W).setBuffer(buf))
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(out, doc)
console.log(name, 'rigged', n, 'verts', B.length, 'bones', (fs.statSync(out).size / 1e6).toFixed(2) + 'MB')
