"""Turns phone screenshots into 1080x1920 Google Play screenshots (green frame + caption).
Usage: python3 scripts/make_store_screenshots.py  (reads store/google-play/screenshots/raw/)"""
from PIL import Image, ImageDraw, ImageFont
import os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'store', 'google-play', 'screenshots')
F = '/usr/share/fonts/opentype/inter/'
GREEN = (47, 127, 51)
W, H = 1080, 1920
# (raw file, crop: bottom share of height, (top, bottom) shares, or None; caption lines)
SHOTS = [
    ('explore.jpg', 0.59, ['Discover photo spots', 'across Lebanon']),
    ('studio.jpg', None, ['Book photographers and', 'studios on WhatsApp']),
    ('photo-shop.jpg', 0.32, ['Buy and sell photos', 'and camera gear']),
    ('account.jpg', None, ['Photographers, studios,', 'places and more']),
    ('spot.jpg', (0.045, 0.73), ['Find the best spots', 'for your next shoot']),
    ('categories.jpg', (0.46, 0.905), ['Explore by category', 'and hidden gems']),
    ('map.jpg', (0.05, 0.955), ['Every spot on', 'a free map']),
    ('book.jpg', (0.045, 0.53), ['Compare photographers', 'and send a request']),
]

def rounded(img, r):
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, *img.size], r, fill=255)
    out = Image.new('RGBA', img.size)
    out.paste(img, (0, 0), m)
    return out

big = ImageFont.truetype(F + 'Inter-Bold.otf', 66)
for i, (name, cut, lines) in enumerate(SHOTS, 1):
    src = Image.open(os.path.join(ROOT, 'raw', name)).convert('RGB')
    if cut:
        top, bottom = cut if isinstance(cut, tuple) else (0, cut)
        src = src.crop((0, int(src.height * top), src.width, int(src.height * bottom)))
    canvas = Image.new('RGB', (W, H), GREEN)
    d = ImageDraw.Draw(canvas)
    y = 110
    for line in lines:
        tw = d.textlength(line, font=big)
        d.text(((W - tw) / 2, y), line, font=big, fill='white')
        y += 84
    top = y + 60
    maxw, maxh = 900, H - top - 70
    s = min(maxw / src.width, maxh / src.height)
    shot = rounded(src.resize((int(src.width * s), int(src.height * s)), Image.LANCZOS), 36)
    canvas.paste(shot, ((W - shot.width) // 2, top), shot)
    canvas.save(os.path.join(ROOT, f'{i}-{name.split(".")[0]}.png'))
    print('saved', i, name)
