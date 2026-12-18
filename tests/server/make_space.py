import sys, random
import numpy as np
from PIL import Image, ImageFilter
day_p, night_p, out = sys.argv[1:4]
random.seed(7); np.random.seed(7)

# ---------- Earth at night: dim blue day map + golden city lights ----------
W, H = 2048, 1024
day = np.asarray(Image.open(day_p).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
night = np.asarray(Image.open(night_p).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
lum = day.mean(axis=2, keepdims=True)
base = np.concatenate([lum * 0.10 + day[..., 0:1] * 0.05, lum * 0.16 + day[..., 1:2] * 0.07, lum * 0.34 + day[..., 2:3] * 0.16], axis=2)
base = base * 0.85 + np.array([0.004, 0.010, 0.035])
nl = night.max(axis=2)
lights = np.clip((nl - 0.16) * 2.6, 0, 1) ** 0.85
glow = np.asarray(Image.fromarray((lights * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255
gold = np.array([1.0, 0.78, 0.36])
img = base + lights[..., None] * gold * 1.15 + glow[..., None] * np.array([1.0, 0.55, 0.15]) * 0.9
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(out + '/earth-night-gold.jpg', quality=88, optimize=True)

# ---------- day map, slightly richer ----------
d2 = np.clip(day * 1.12 + np.array([0.0, 0.01, 0.04]), 0, 1)
Image.fromarray((d2 * 255).astype(np.uint8)).save(out + '/earth-day2.jpg', quality=86, optimize=True)

# ---------- starfield with a Milky Way band ----------
SW, SH = 780, 1688
yy, xx = np.mgrid[0:SH, 0:SW].astype(np.float32)
# band running from top-left to bottom-right
d = ((xx - SW * 0.5) * 0.83 - (yy - SH * 0.52) * 0.56) / 240.0
band = np.exp(-(d ** 2))
def noise(scale, blur):
    small = (np.random.rand(SH // scale + 2, SW // scale + 2) * 255).astype(np.uint8)
    im = Image.fromarray(small).resize((SW, SH), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im).astype(np.float32) / 255
n1, n2, n3 = noise(90, 30), noise(34, 12), noise(12, 4)
cloud = np.clip((n1 * 0.55 + n2 * 0.3 + n3 * 0.15 - 0.36) * 2.2, 0, 1)
dust = np.clip((noise(40, 10) - 0.5) * 2.4, 0, 1)
neb = band * cloud * (1 - dust * 0.55)
sky = np.zeros((SH, SW, 3), np.float32)
sky += np.array([0.004, 0.006, 0.016])
sky += neb[..., None] * np.array([0.16, 0.22, 0.42]) * 0.9
sky += (band * n3 * cloud)[..., None] * np.array([0.30, 0.26, 0.40]) * 0.25
stars = np.zeros((SH, SW, 3), np.float32)
def put(n, weight_map, bmin, bmax, colors):
    flat = weight_map.ravel() / weight_map.sum()
    idx = np.random.choice(flat.size, n, p=flat)
    ys, xs = np.unravel_index(idx, weight_map.shape)
    b = bmin + (bmax - bmin) * np.random.rand(n) ** 3.2
    c = colors[np.random.randint(0, len(colors), n)]
    np.add.at(stars, (ys, xs), b[:, None] * c)
cols = np.array([[1, 1, 1], [0.82, 0.90, 1], [0.75, 0.86, 1], [1, 0.93, 0.80], [1, 0.84, 0.68]], np.float32)
put(5200, np.ones((SH, SW), np.float32), 0.10, 0.75, cols)          # field stars
put(16000, band ** 1.6 * (0.35 + cloud) + 0.002, 0.06, 0.55, cols)  # dense band
fine = stars.copy()
soft = np.asarray(Image.fromarray((np.clip(stars, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32) / 255
big = np.zeros_like(stars)
for _ in range(46):                                                   # a few bright stars with halo
    y, x = random.randrange(SH), random.randrange(SW)
    big[y, x] = cols[random.randrange(len(cols))] * random.uniform(6, 22)
halo = np.asarray(Image.fromarray((np.clip(big / 22, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.6))).astype(np.float32) / 255
sky += fine * 0.9 + soft * 1.6 + halo * 9.0
Image.fromarray((np.clip(sky, 0, 1) * 255).astype(np.uint8)).save(out + '/space.jpg', quality=90, optimize=True)
print('done')
