import sys
import numpy as np
from PIL import Image, ImageFilter
night_p, out = sys.argv[1:3]
W, H = 2048, 1024
night = np.asarray(Image.open(night_p).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
r, g, b = night[..., 0], night[..., 1], night[..., 2]
mask = np.clip((r - b * 0.92) * 5.0, 0, 1)
glow = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2))).astype(np.float32) / 255
base = night * np.array([0.85, 1.05, 1.45]) * 1.15
img = base * (1 - mask[..., None] * 0.5) + mask[..., None] * np.array([1.0, 0.80, 0.40]) * 1.25 + glow[..., None] * np.array([1.0, 0.58, 0.18]) * 0.85
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(out + '/earth-night-gold.jpg', quality=88, optimize=True)
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((1000, 500)).save(out + '/pv-night.jpg', quality=80)
