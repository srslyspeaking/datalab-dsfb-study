# transparent front preview (3/4 turn) of a heroine from the dumped raw mesh
import numpy as np, sys
from PIL import Image, ImageDraw
k, out = sys.argv[1], sys.argv[2]; S = 1024
P = np.fromfile(f'{k}.pos', np.float32).reshape(-1, 3); U = np.fromfile(f'{k}.uv', np.float32).reshape(-1, 2); I = np.fromfile(f'{k}.idx', np.uint32).reshape(-1, 3)
a = -0.5; R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); Q = P @ R.T   # turn 3/4 toward the camera
tex = np.array(Image.open(f'{k}.webp').convert('RGB')); th, tw = tex.shape[:2]
tri = Q[I]; uvc = U[I].mean(1)
col = tex[np.clip((uvc[:, 1] % 1) * th, 0, th - 1).astype(int), np.clip((uvc[:, 0] % 1) * tw, 0, tw - 1).astype(int)].astype(float)
nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
L = np.array([0.6, 0.5, 0.4]); L /= np.linalg.norm(L); col *= (0.62 + 0.38 * np.abs(nrm @ L))[:, None]
o = np.argsort(tri[:, :, 0].mean(1))
im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
for t in o: dr.polygon([((tri[t, q, 2] + 1.05) / 2.1 * S, (1.05 - tri[t, q, 1]) / 2.1 * S) for q in range(3)], fill=tuple(int(c) for c in col[t]) + (255,))
bb = im.getbbox(); im = im.crop(bb); w, h = im.size; sq = max(w, h) + 20
c = Image.new('RGBA', (sq, sq), (0, 0, 0, 0)); c.paste(im, ((sq - w) // 2, (sq - h) // 2)); c.resize((256, 256), Image.LANCZOS).save(out)
