"""Generates the journal's material textures (leather, linen, walnut, paper, marbling).

Run: python3 scripts/textures.py   (needs numpy, scipy, pillow)
The output is committed, so this is only needed to change the materials.
"""
import numpy as np
from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
from scipy.spatial import cKDTree

OUT = Path(__file__).resolve().parent.parent / "src/assets/textures"
rng = np.random.default_rng(7)

def tile_noise(h, w, sy, sx=None):
    return norm(gaussian_filter(rng.standard_normal((h, w)), (sy, sx or sy), mode="wrap"))

def norm(a):
    a = a - a.mean()
    return a / (np.abs(a).max() + 1e-9)

def light(height, strength):
    """Shade a wrapped height map with a lamp from the upper left; 128 is neutral."""
    dx = np.roll(height, -1, 1) - np.roll(height, 1, 1)
    dy = np.roll(height, -1, 0) - np.roll(height, 1, 0)
    return (dx * 0.7 + dy) * -strength

def grey(a, name, q=82):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "L").convert("RGB").save(OUT / name, quality=q, method=6)

def worley(n, count, jitter=1.0):
    pts = rng.random((count, 2)) * n
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    wob = 5 * tile_noise(n, n, 6); wob2 = 5 * tile_noise(n, n, 6)
    q = np.stack([(yy + wob * jitter) % n, (xx + wob2 * jitter) % n], -1).reshape(-1, 2)
    d, _ = cKDTree(pts, boxsize=n).query(q, k=2)
    return (d[:, 1] - d[:, 0]).reshape(n, n)

def leather(name, count, depth, crease):
    n = 640
    cell = np.clip(worley(n, count) / 5.5, 0, 1) ** 0.6       # pebbles separated by creases
    big = np.clip(worley(n, count // 14) / 7, 0, 1) ** 0.5     # longer wrinkles
    h = gaussian_filter(cell, 0.8, mode="wrap") + crease * gaussian_filter(big, 1.2, mode="wrap")
    h += 0.10 * tile_noise(n, n, 1)
    img = 132 + light(h, depth) + (cell - cell.mean()) * 26 + (big - big.mean()) * 22 * crease
    img += 13 * tile_noise(n, n, 45) + 5 * rng.standard_normal((n, n))
    grey(img, name)

def linen():
    n, p = 480, 6
    yy, xx = np.mgrid[0:n, 0:n]
    tx = 1 + 0.35 * np.repeat(norm(rng.standard_normal(n // p)), p)[None, :]
    ty = 1 + 0.35 * np.repeat(norm(rng.standard_normal(n // p)), p)[:, None]
    warp = np.abs(np.sin(np.pi * (xx + 1.2 * tile_noise(n, n, 14, 3)) / p)) * tx
    weft = np.abs(np.sin(np.pi * (yy + 1.2 * tile_noise(n, n, 3, 14)) / p)) * ty
    over = ((xx // p + yy // p) % 2).astype(float)
    h = over * warp + (1 - over) * weft
    img = 112 + 42 * h + 10 * tile_noise(n, n, 1, 7) + 10 * tile_noise(n, n, 7, 1) + 6 * tile_noise(n, n, 40)
    grey(img, "linen.webp")

def paper():
    n = 512
    fibres = 0.6 * tile_noise(n, n, 0.7, 4) + 0.6 * tile_noise(n, n, 4, 0.7)
    h = tile_noise(n, n, 1.1) + 0.8 * fibres
    base = light(h, 9)
    grey(238 + base + 5 * tile_noise(n, n, 30) + 1.6 * rng.standard_normal((n, n)), "paper-natural.webp", 80)
    h2 = 1.3 * tile_noise(n, n, 2.4) + tile_noise(n, n, 1.2)
    grey(230 + light(h2, 34) + 8 * tile_noise(n, n, 22) + 2 * rng.standard_normal((n, n)), "paper-rough.webp", 80)
    yy, xx = np.mgrid[0:n, 0:n]
    lines = np.sin(2 * np.pi * yy / 4) * 4 + np.exp(-((xx % 128) - 64) ** 2 / 5) * -9
    grey(238 + lines + 0.6 * base + 4 * tile_noise(n, n, 26), "paper-laid.webp", 84)

def foxing():
    """Transparent brown staining, darker toward the edges, for aged pages."""
    h, w = 720, 520
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.minimum.reduce([yy, xx, h - 1 - yy, w - 1 - xx]).astype(float)
    edge += 26 * norm(gaussian_filter(rng.standard_normal((h, w)), 16))
    a = 0.42 * np.exp(-np.clip(edge, 0, None) / 24)
    a += 0.13 * np.clip(norm(gaussian_filter(rng.standard_normal((h, w)), 50)), 0, 1)
    for _ in range(90):
        y, x, r = rng.random() * h, rng.random() * w, rng.gamma(1.6, 1.5) + 0.7
        if min(x, w - x) > 130 and rng.random() < 0.8: continue
        a += rng.uniform(0.08, 0.3) * np.exp(-(((yy - y) ** 2 + (xx - x) ** 2) / (2 * r * r)))
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., :3] = (112, 70, 32); rgba[..., 3] = np.clip(a, 0, 0.6) * 255
    Image.fromarray(rgba, "RGBA").save(OUT / "foxing.webp", quality=70, method=6)

def walnut():
    h, w = 1350, 2160
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), np.float32)
    dark, mid, warm = (np.array(c, np.float32) for c in ((30, 17, 11), (72, 43, 28), (112, 70, 44)))
    edges = [0, 318, 700, 1040, h]
    def low(sy, sx):
        s = rng.standard_normal((h // 6 + 1, w // 6 + 1))
        return norm(zoom(gaussian_filter(s, (sy / 6, sx / 6)), 6, order=1)[:h, :w])
    for i in range(4):
        a, b = edges[i], edges[i + 1]
        bow = low(110, 420) * 95 + low(40, 260) * 26
        c = (a + b) / 2 + rng.uniform(-70, 70)
        cx = rng.uniform(0.2, 0.8) * w
        # Growth rings cut at a shallow angle give cathedral arches.
        r = np.sqrt(((yy - c + bow) * 1.0) ** 2 + ((xx - cx) * 0.085) ** 2 + 60)
        ring = 0.5 + 0.5 * np.sin(r / 7.5 + 2.2 * low(60, 300) + 1.5 * low(16, 140))
        ring = ring ** 1.7
        t = 0.30 + 0.34 * ring + 0.22 * low(70, 500) + rng.uniform(-0.07, 0.07)
        fine = norm(gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), (0.7, 26)))
        t = np.clip(t + 0.20 * fine, 0, 1)[..., None]
        col = np.where(t < 0.5, dark + (mid - dark) * t * 2, mid + (warm - mid) * (t - 0.5) * 2)
        pores = gaussian_filter((rng.random((h, w)) > 0.9965).astype(np.float32), (0.55, 7))
        col = col * (1 - np.clip(pores * 9, 0, 0.55))[..., None]
        m = (yy >= a) & (yy < b)
        img[m] = col[m]
        if i: # seam between boards
            d = yy - a
            img *= (1 - 0.72 * np.exp(-(d / 1.6) ** 2) - 0.18 * np.exp(-np.abs(d) / 9))[..., None]
    img += rng.standard_normal((h, w, 1)) * 2
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(OUT / "walnut.webp", quality=76, method=6)

def marble():
    """Hand-marbled endpaper: fine combed bands of pigment. Tiles in both directions."""
    n = 560
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    w = lambda k: tile_noise(n, n, k)
    pal = np.array([(92, 40, 36), (201, 178, 138), (52, 62, 66), (92, 40, 36), (166, 124, 74), (212, 192, 156), (66, 36, 28)], float)
    f = yy * (len(pal) * 9) / n + 4.6 * w(30) + 2.4 * w(13) + 1.3 * np.sin(2 * np.pi * xx * 11 / n + 2 * w(26))
    k = f % len(pal); i = k.astype(int); fr = k - i
    edge = np.clip((fr - 0.84) / 0.16, 0, 1)[..., None]
    img = pal[i] * (1 - edge) + pal[(i + 1) % len(pal)] * edge
    img = img * (0.95 + 0.06 * w(1.2)[..., None]) + 3 * rng.standard_normal((n, n, 1))
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(OUT / "marble.webp", quality=74, method=6)

OUT.mkdir(parents=True, exist_ok=True)
leather("leather-pebbled.webp", 3400, 62, 0.55)
leather("leather-smooth.webp", 9000, 26, 0.9)
leather("leather-fine.webp", 12000, 44, 0.15)
linen(); paper(); foxing(); marble(); walnut()
for f in sorted(OUT.iterdir()): print(f.name, f.stat().st_size // 1024, "KB")
