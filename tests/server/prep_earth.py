import sys
from PIL import Image
src_day, src_night, src_sky, out_dir = sys.argv[1:5]
Image.MAX_IMAGE_PIXELS = None
d = Image.open(src_day).convert('RGB'); print('day', d.size)
d.resize((2048, 1024), Image.LANCZOS).save(out_dir + '/earth-day.jpg', quality=84, optimize=True)
n = Image.open(src_night).convert('RGB'); print('night', n.size)
n.resize((2048, 1024), Image.LANCZOS).save(out_dir + '/earth-night.jpg', quality=82, optimize=True)
s = Image.open(src_sky).convert('RGB'); print('sky', s.size)
w, h = s.size
sc = 1400 / max(w, h)
s.resize((int(w * sc), int(h * sc)), Image.LANCZOS).save(out_dir + '/sky.jpg', quality=82, optimize=True)
# small previews for a visual check
d.resize((800, 400)).save(out_dir + '/preview-day.jpg', quality=70)
s.resize((700, int(700 * h / w))).save(out_dir + '/preview-sky.jpg', quality=70)
