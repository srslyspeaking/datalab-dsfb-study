# Put arm landmarks inside the actual limb: for each of elbow / wrist / handEnd take the mesh slice around the
# landmark's (y, z) and pick the x-cluster that continues the chain from the shoulder; centre the point in it.
import numpy as np, json, sys
k = sys.argv[1]; sides = sys.argv[2] if len(sys.argv) > 2 else 'LR'
M = json.load(open('marks.json')); m = M[k]; FIX = set()
for kv in sys.argv[3:]:            # overrides: name=z,y
    n, v = kv.split('='); f = list(map(float, v.split(',')))
    m[n] = [f[2] if len(f) > 2 else m.get(n, [0, 0, 0])[0], f[1], f[0]]
    if len(f) > 2: FIX.add(n)
P = np.fromfile(f'{k}.pos', np.float32).reshape(-1, 3)
def at(p, prev_x, rz=0.025, ry=0.012):
    sel = P[(np.abs(P[:, 1] - p[1]) < ry) & (np.abs(P[:, 2] - p[2]) < rz)]
    if len(sel) < 5: return p, 'few'
    xs = np.sort(sel[:, 0]); cuts = np.where(np.diff(xs) > 0.02)[0]
    groups = np.split(xs, cuts + 1)
    g = min(groups, key=lambda g: abs((g[0] + g[-1]) / 2 - prev_x) + (0.05 if len(g) < 4 else 0))
    cx = (g[0] + g[-1]) / 2
    zs = sel[(sel[:, 0] >= g[0]) & (sel[:, 0] <= g[-1])][:, 2]
    return [float(cx), p[1], float((zs.min() + zs.max()) / 2 * 0.5 + p[2] * 0.5)], f'{len(g)} pts, x {g[0]:.3f}..{g[-1]:.3f}'
for S in sides:
    prev = m['arm' + S][0]
    for n in ['elbow', 'wrist', 'handEnd']:
        key = n + S
        if key in FIX: prev = m[key][0]; continue
        new, info = at(m[key], prev)
        if abs(new[0] - prev) > 0.15: new, info = m[key], 'kept (jump)'
        print(key, [round(v, 3) for v in m[key]], '->', [round(v, 3) for v in new], info)
        m[key] = new; prev = new[0]
M[k] = m; json.dump(M, open('marks.json', 'w'), indent=1)
