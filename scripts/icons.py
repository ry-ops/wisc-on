"""Draws public/icons: a fermata, the sign for "hold this note". Needs Pillow."""
from PIL import Image, ImageDraw

S = 1024
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
GREEN, CREAM, GOLD = (23, 70, 60), (247, 243, 232), (224, 165, 38)
d.rounded_rectangle((0, 0, S - 1, S - 1), radius=210, fill=GREEN)
# A bowl that is thick at the top and thin at the ends, as engraved.
base = 690
d.pieslice((132, base - 390, S - 132, base + 390), 180, 360, fill=CREAM)
d.pieslice((180, base - 262, S - 180, base + 262), 180, 360, fill=GREEN)
d.rectangle((0, base, S, base + 6), fill=GREEN)
d.ellipse((S / 2 - 104, base - 170, S / 2 + 104, base + 38), fill=GOLD)
for n in (16, 32, 48, 128):
    img.resize((n, n), Image.LANCZOS).save(f'public/icons/icon-{n}.png')
