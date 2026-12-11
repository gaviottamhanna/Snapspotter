"""Google Play graphics: feature graphic 1024x500 (python3 scripts/make_store_graphics.py)."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from make_icons import render

GREEN = (47, 127, 51)
F = '/usr/share/fonts/opentype/inter/'

def feature(out, W=1024, H=500):
    S = 3  # draw large, then shrink for smooth edges
    im = Image.new('RGB', (W*S, H*S), GREEN)
    d = ImageDraw.Draw(im)
    r = 165*S; cx = 230*S; cy = H*S//2
    d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=(255, 255, 255))
    pin = render(int(r*1.6), 0.82)
    im.paste(pin, (cx-pin.width//2, cy-pin.height//2), pin)
    big = ImageFont.truetype(F+'Inter-Bold.otf', 84*S)
    mid = ImageFont.truetype(F+'Inter-Regular.otf', 34*S)
    x = 445*S
    d.text((x, 150*S), 'SnapSpotter', font=big, fill='white')
    d.text((x, 270*S), 'Photo spots, photographers', font=mid, fill='white')
    d.text((x, 318*S), 'and studios in Lebanon', font=mid, fill=(214, 236, 214))
    im.resize((W, H), Image.LANCZOS).save(out)

if __name__ == '__main__':
    feature('store/google-play/feature-graphic-1024x500.png')
