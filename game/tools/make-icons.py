# Procedural app icons for the PWA / desktop shell: an ember flame inside a gold ring on a dark field.
import math, sys
from PIL import Image, ImageDraw, ImageFilter
def icon(n, maskable=False):
    s = 4  # supersample
    W = n * s; im = Image.new('RGBA', (W, W), (18, 10, 8, 255)); d = ImageDraw.Draw(im)
    for r in range(W // 2, 0, -2):  # radial glow
        k = r / (W / 2); c = (int(90 * (1 - k) + 18), int(30 * (1 - k) + 10), int(8 + 4 * (1 - k)), 255); d.ellipse([W/2 - r, W/2 - r, W/2 + r, W/2 + r], fill=c)
    pad = W * (0.2 if maskable else 0.1); R = W / 2 - pad
    d.ellipse([W/2 - R, W/2 - R, W/2 + R, W/2 + R], outline=(255, 200, 90, 255), width=int(W * 0.035))
    def flame(scale, col, dy=0):
        pts = []
        for i in range(0, 361, 4):
            t = math.radians(i); x = math.sin(t) * (0.5 - 0.5 * math.cos(t)) ** 0.8 * 0.5 + 0.04 * math.sin(2 * t) * (1 + math.cos(t)); y = -math.cos(t) * 0.62
            pts.append((W/2 + x * R * 1.6 * scale, W/2 + (y * R * 1.1 + R * 0.18) * scale + dy * R))
        d.polygon(pts, fill=col)
    flame(1.0, (255, 90, 20, 255)); flame(0.72, (255, 170, 50, 255), 0.12); flame(0.42, (255, 240, 170, 255), 0.25)
    im = im.filter(ImageFilter.SMOOTH).resize((n, n), Image.LANCZOS)
    return im
out = sys.argv[1]
for n in (192, 512): icon(n).save(f'{out}/icon-{n}.png')
icon(512, True).save(f'{out}/maskable-512.png')
icon(180).save(f'{out}/apple-touch-icon.png')
print('icons written')
