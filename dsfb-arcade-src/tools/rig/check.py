# weight check: front view + one side slab per hand; HandL red, HandR blue, LowerArm* faint
import numpy as np, sys, json
from PIL import Image, ImageDraw
k = sys.argv[1]; S = 700
P = np.fromfile(f'{k}.pos', np.float32).reshape(-1, 3); U = np.fromfile(f'{k}.uv', np.float32).reshape(-1, 2)
I = np.fromfile(f'{k}.idx', np.uint32).reshape(-1, 3); J = np.fromfile(f'{k}.j', np.uint16).reshape(-1, 4); W = np.fromfile(f'{k}.w', np.float32).reshape(-1, 4)
names = [j[0] for j in json.load(open(f'{k}.joints.json'))]
wt = lambda b: ((J == names.index(b)) * W).sum(1)
tint = [(wt('HandL'), (255, 0, 40)), (wt('HandR'), (0, 90, 255)), (wt('LowerArmL'), (255, 170, 0)), (wt('LowerArmR'), (0, 200, 120))]
tex = np.array(Image.open(f'{k}.webp').convert('RGB')); th, tw = tex.shape[:2]
M = json.load(open('marks.json'))[k]
def render(ah, av, dep, sh, cy, ch, hs, slab=None, cd=0, name=''):
    tri = P[I]; uvc = U[I].mean(1)
    col = tex[np.clip((uvc[:, 1] % 1) * th, 0, th - 1).astype(int), np.clip((uvc[:, 0] % 1) * tw, 0, tw - 1).astype(int)].astype(float)
    for w, c in tint: a = (w[I].mean(1) * 0.75)[:, None]; col = col * (1 - a) + np.array(c) * a
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
    v = np.zeros(3); v[dep] = 1; col *= (0.55 + 0.45 * np.abs(nrm @ v))[:, None]
    d = tri[:, :, dep].mean(1) * sh[1]; o = np.argsort(d)
    keep = np.ones(len(tri), bool) if slab is None else np.abs(tri[:, :, dep].mean(1) - cd) < slab
    im = Image.new('RGB', (S, S), 'white'); dr = ImageDraw.Draw(im)
    mp = lambda h, vv: (((h - ch) * sh[0] + hs) / (2 * hs) * S, (cy + hs - vv) / (2 * hs) * S)
    for t in o:
        if keep[t]: dr.polygon([mp(tri[t, q, ah], tri[t, q, av]) for q in range(3)], fill=tuple(int(c) for c in col[t]))
    st = 0.1 if hs > 0.4 else 0.02
    for g in np.arange(-1, 1.01, st):
        x, _ = mp(g, 0); _, y = mp(0, g)
        if 0 <= x < S: dr.line([(x, 0), (x, S)], fill=(170, 170, 255)); dr.text((x + 2, 2), f'{g:.2f}', fill=(0, 0, 200))
        if 0 <= y < S: dr.line([(0, y), (S, y)], fill=(170, 170, 255)); dr.text((2, y + 1), f'{g:.2f}', fill=(0, 0, 200))
    for n in ['elbowL', 'wristL', 'handEndL', 'elbowR', 'wristR', 'handEndR', 'armL', 'armR']:
        p = M[n]; x, y = mp(p[ah], p[av]); dr.ellipse([x - 4, y - 4, x + 4, y + 4], outline=(0, 140, 0), width=2); dr.text((x + 5, y - 5), n, fill=(0, 110, 0))
    dr.text((8, S - 18), name, fill=(0, 0, 0)); return im
wl, wr = M['wristL'], M['wristR']
ims = [render(2, 1, 0, (1, 1), 0.0, 0.0, 1.02, name='front'),
       render(0, 1, 2, (1, -1), wl[1], wl[0], 0.2, 0.09, wl[2], 'L side slab (h=x)'),
       render(0, 1, 2, (-1, 1), wr[1], wr[0], 0.2, 0.09, wr[2], 'R side slab (h=x, flipped)')]
out = Image.new('RGB', (S * 3, S), 'white')
for i, im in enumerate(ims): out.paste(im, (i * S, 0))
out.save(f'/tmp/{k}_check.png')
