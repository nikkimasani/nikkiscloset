# Lifts the gold out of the full vault, so the pile can sink over the empty one.
#   python room.py vaultfull 760 36 4 patch   (colour)     python room.py vaultfull 760 8 4 mask   (outline)
import sys
from PIL import Image
colour, mask, out = sys.argv[1:4]
g = Image.open(colour).convert('RGB')
r, gr, b = g.split()
curve = lambda c, k, p: c.point(lambda v: min(255, int(255 * k * (v / 255) ** p)))
g = Image.merge('RGB', (curve(r, 1.12, 1.1), curve(gr, 1.24, 1.1), curve(b, .8, 1.5))).convert('RGBA')
g.putalpha(Image.open(mask).convert('RGBA').getchannel('A')); g.save(out, quality=90)
