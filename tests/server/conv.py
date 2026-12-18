import sys
from PIL import Image
im = Image.open(sys.argv[1]); print(im.size, im.mode)
im = im.convert('RGB'); im.thumbnail((1400, 1400)); im.save(sys.argv[2], quality=85)
