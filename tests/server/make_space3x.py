import sys, random
import numpy as np
from PIL import Image, ImageFilter
out = sys.argv[1]
random.seed(11); np.random.seed(11)
SW, SH = 1420, 3076          # 3x phone pixels plus a 10% margin for slow drift
K = SW / 780.0
yy, xx = np.mgrid[0:SH, 0:SW].astype(np.float32)
d = ((xx - SW * 0.5) * 0.83 - (yy - SH * 0.52) * 0.56) / (240.0 * K)
band = np.exp(-(d ** 2))
core = np.exp(-((d * 1.9) ** 2))
def noise(scale, blur):
    scale = int(scale * K); blur = blur * K
    small = (np.random.rand(SH // scale + 2, SW // scale + 2) * 255).astype(np.uint8)
    im = Image.fromarray(small).resize((SW, SH), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im).astype(np.float32) / 255
n1, n2, n3, n4 = noise(90, 30), noise(34, 12), noise(12, 4), noise(5, 1.5)
cloud = np.clip((n1 * 0.5 + n2 * 0.28 + n3 * 0.15 + n4 * 0.07 - 0.36) * 2.3, 0, 1)
lane = np.clip((noise(26, 7) * 0.6 + noise(9, 3) * 0.4 - 0.47) * 3.4, 0, 1) * np.exp(-((d * 1.5) ** 2))
tint = noise(120, 40)
neb = band * cloud
sky = np.zeros((SH, SW, 3), np.float32) + np.array([0.003, 0.005, 0.014])
sky += neb[..., None] * (np.array([0.13, 0.20, 0.42]) * (1 - tint[..., None]) + np.array([0.26, 0.16, 0.40]) * tint[..., None]) * 0.95
sky += (core * cloud)[..., None] * np.array([0.34, 0.27, 0.20]) * 0.55          # warm core
sky += (band * n4 * cloud)[..., None] * np.array([0.30, 0.28, 0.42]) * 0.30     # unresolved star dust
sky *= (1 - lane[..., None] * 0.78)                                             # dark dust lanes
stars = np.zeros((SH, SW, 3), np.float32)
cols = np.array([[1, 1, 1], [0.80, 0.89, 1], [0.72, 0.84, 1], [1, 0.94, 0.82], [1, 0.84, 0.66], [1, 0.74, 0.58]], np.float32)
def put(n, weight_map, bmin, bmax, power=3.2):
    flat = (weight_map / weight_map.sum()).ravel().astype(np.float64); flat /= flat.sum()
    idx = np.random.choice(flat.size, n, p=flat)
    ys, xs = np.unravel_index(idx, weight_map.shape)
    b = bmin + (bmax - bmin) * np.random.rand(n) ** power
    c = cols[np.random.randint(0, len(cols), n)]
    np.add.at(stars, (ys, xs), b[:, None] * c)
from scipy.ndimage import gaussian_filter
put(9000, np.ones((SH, SW), np.float32), 0.04, 1.0, power=6.0)
put(42000, (band ** 1.6 * (0.35 + cloud) + 0.002) * (1 - lane * 0.85), 0.02, 0.6, power=5.0)
def g(arr, r):
    return np.stack([gaussian_filter(arr[..., c], r) for c in range(3)], axis=2)
soft = g(stars, 0.75)
wide = g(stars, 2.2)
sky += soft * 5.2 + wide * 3.0
# bright stars: sharp core + soft glow, added as float stamps
R = 26
gy, gx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32)
r2 = gx * gx + gy * gy
for _ in range(70):
    y, x = random.randrange(R, SH - R), random.randrange(R, SW - R)
    c = cols[random.randrange(len(cols))]
    amp = random.uniform(0.25, 1.0) ** 2
    stamp = amp * (1.6 * np.exp(-r2 / (2 * 1.1 ** 2)) + 0.30 * np.exp(-r2 / (2 * 3.2 ** 2)) + 0.055 * np.exp(-r2 / (2 * 9.0 ** 2)))
    sky[y - R:y + R + 1, x - R:x + R + 1] += stamp[..., None] * (c * 0.75 + 0.25)
sky = 1 - np.exp(-sky * 1.25)
im = Image.fromarray((np.clip(sky, 0, 1) * 255).astype(np.uint8))
im.save(out + '/space3x.jpg', quality=90, optimize=True, subsampling=0)
im.crop((300, 1100, 1100, 1900)).save(out + '/pv-space-crop.jpg', quality=90)
im.resize((355, 769)).save(out + '/pv-space-full.jpg', quality=85)
print(im.size)
