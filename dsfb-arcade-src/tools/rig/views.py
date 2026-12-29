import numpy as np, sys
from PIL import Image, ImageDraw
k = sys.argv[1]; S = 900
CY, CZ, CX, HS = (float(v) for v in sys.argv[2:6]) if len(sys.argv) > 5 else (0, 0, 0, 1.05)
SLAB = float(sys.argv[6]) if len(sys.argv) > 6 else 0.07
P = np.fromfile(f'{k}.pos', np.float32).reshape(-1, 3); U = np.fromfile(f'{k}.uv', np.float32).reshape(-1, 2)
I = np.fromfile(f'{k}.idx', np.uint32).reshape(-1, 3)
tex = np.array(Image.open(f'{k}.webp').convert('RGB')); th, tw = tex.shape[:2]
# triangle-centroid colours, painter's algorithm with a z-buffer of points (dense enough after sampling)
def render(ax_h, ax_v, depth, sign, name, extra=None, clip=None):
    tri = P[I]; uvc = U[I].mean(1)
    col = tex[np.clip((uvc[:, 1] % 1) * th, 0, th - 1).astype(int), np.clip((uvc[:, 0] % 1) * tw, 0, tw - 1).astype(int)]
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
    view = np.zeros(3); view[depth] = sign[1]
    shade = 0.55 + 0.45 * np.abs(nrm @ view)
    col = (col * shade[:, None]).astype(np.uint8)
    d = tri[:, :, depth].mean(1) * sign[1]
    keep = np.ones(len(tri), bool)
    if clip is not None: keep = d < clip
    if HS < 1:   # zoom: keep a slab around the target so the body in front doesn't hide it
        cd = (CX if depth == 0 else CZ); dd = tri[:, :, depth].mean(1)
        keep &= np.abs(dd - cd) < (0.2 if depth == 0 else SLAB)
    o = np.argsort(d)
    im = Image.new('RGB', (S, S), 'white'); dr = ImageDraw.Draw(im)
    for t in o:
        if not keep[t]: continue
        ch = CZ if ax_h == 2 else CX
        pts = [(((tri[t, k, ax_h] - ch) * sign[0] + HS) / (2 * HS) * S, (CY + HS - tri[t, k, ax_v]) / (2 * HS) * S) for k in range(3)]
        dr.polygon(pts, fill=tuple(int(c) for c in col[t]))
    ch = CZ if ax_h == 2 else CX; st = 0.1 if HS > 0.5 else 0.02
    for g in np.arange(-1.0, 1.01, st):
        x = int(((g - ch) * sign[0] + HS) / (2 * HS) * S); y = int((CY + HS - g) / (2 * HS) * S)
        dr.line([(x, 0), (x, S)], fill=(255, 0, 0) if abs(g) < 1e-6 else (150, 150, 255), width=1)
        dr.line([(0, y), (S, y)], fill=(255, 0, 0) if abs(g) < 1e-6 else (150, 150, 255), width=1)
        dr.text((x + 2, 2), f'{g:.2f}', fill=(0, 0, 200)); dr.text((2, y + 1), f'{g:.2f}', fill=(0, 0, 200))
    if extra:
        for nm, p in extra.items():
            x = int(((p[ax_h] - ch) * sign[0] + HS) / (2 * HS) * S); y = int((CY + HS - p[ax_v]) / (2 * HS) * S)
            dr.ellipse([x - 5, y - 5, x + 5, y + 5], outline=(255, 0, 255), width=2); dr.text((x + 6, y - 6), nm, fill=(200, 0, 200))
    dr.text((S - 200, S - 20), name, fill=(0, 0, 0)); return im
import json
marks = json.load(open(__import__('os').environ.get('MARKS','marks.json'))).get(k)
ex = {n: v for n, v in marks.items() if isinstance(v, list) and len(v) == 3 and not isinstance(v[0], list)} if marks else None
import os
if os.environ.get('ARM'):
    a = render(2, 1, 0, (1, 1), 'front', ex); b = render(0, 1, 2, (1, -1) if CZ < 0 else (-1, 1), 'side slab', ex)
    o = Image.new('RGB', (S * 2, S), 'white'); o.paste(a, (0, 0)); o.paste(b, (S, 0)); o.save(f'/tmp/{k}_arm.png'); raise SystemExit
if os.environ.get('FRONT'):
    render(2, 1, 0, (1, 1), 'front from +x', ex).save(f'/tmp/{k}_front.png'); raise SystemExit
views = [render(2, 1, 0, (1, 1), 'look along -x: h=z', ex), render(2, 1, 0, (-1, -1), 'look along +x: h=-z', ex), render(0, 1, 2, (1, -1), 'side: h=x (from -z)', ex), render(0, 1, 2, (-1, 1), 'side: h=-x (from +z)', ex)]
W = Image.new('RGB', (S * 2, S * 2), 'white')
for i, v in enumerate(views): W.paste(v, ((i % 2) * S, (i // 2) * S))
W.save(f'/tmp/{k}_views.png' if HS > 1 else f'/tmp/{k}_zoom.png')
