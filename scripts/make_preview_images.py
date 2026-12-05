# Draws simple illustrated stand-in photos for the web preview, where remote photos can't load.
# Usage (from the project root): python3 scripts/make_preview_images.py
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import random, math, os
OUT = 'public/preview'
W, H = 720, 880
THEMES = {
    'sea': ['raouche', 'tyre', 'yacht', 'yara', 'villa'],
    'heritage': ['baalbek', 'byblos', 'saida', 'rashaya', 'douma', 'deirqamar', 'beiteddine', 'anjar', 'hasroun', 'faqra'],
    'nature': ['cedar', 'vine', 'bkassine', 'ehden', 'qadisha', 'bcharre', 'jezzine', 'laqlouq', 'tannourine', 'kfardebian', 'hammana', 'akkar'],
    'city': ['rooftop', 'stairs', 'lea', 'saidasouk', 'aley'],
    'food': ['karim', 'hadi'],
    'studio': ['gs', 'lr', 'blo', 'gav', 'maya', 'nour', 'rami'],
}
SEEDS = ('baalbek1 baalbek2 blo1 blo2 byblos1 byblos2 byblos3 cedar1 cedar2 gav1 gav2 gav3 gav4 gav5 gs1 gs2 gs3 hadi1 hadi2 karim1 karim2 lea1 lea2 lea3 lr1 lr2 maya1 maya2 maya3 nour1 nour2 nour3 rami1 rami2 rami3 raouche1 raouche2 rashaya1 rashaya2 rooftop1 rooftop2 rooftop3 saida1 saida2 stairs1 stairs2 tyre1 tyre2 villa1 villa2 villa3 vine1 vine2 vine3 yacht1 yacht2 yara1 yara2 '
    + ' '.join(f'{v}{i}' for v in 'douma bkassine ehden qadisha bcharre deirqamar beiteddine jezzine anjar hasroun laqlouq faqra tannourine kfardebian saidasouk hammana aley akkar'.split() for i in (1, 2))).split()
AVATARS = {'gaviotta': '#2F7F33', 'hadi': '#B5523B', 'karim': '#3B6FD8', 'lea': '#C2477F', 'maya': '#8A6A1F', 'nour': '#5B4BA8', 'rami': '#1F6F78', 'yara': '#D98B1A'}

def theme(seed):
    base = seed.rstrip('0123456789')
    return next(t for t, keys in THEMES.items() if base in keys)

def grad(d, top, bottom, y0=0, y1=H):
    for y in range(y0, y1):
        t = (y - y0) / max(1, y1 - y0)
        d.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))

def draw(seed):
    r = random.Random(seed)
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    th = theme(seed)
    hour = r.choice(['dawn', 'day', 'gold'])
    skies = {'dawn': ((250, 196, 170), (255, 236, 214)), 'day': ((120, 182, 228), (214, 236, 248)), 'gold': ((242, 140, 80), (255, 214, 140))}
    if th in ('sea', 'heritage', 'nature', 'city'):
        hz = int(H * r.uniform(0.48, 0.6))
        grad(d, *skies[hour], 0, hz)
        sx, sy = r.randint(120, W - 120), r.randint(120, hz - 90)
        d.ellipse([sx - 46, sy - 46, sx + 46, sy + 46], fill=(255, 246, 220))
        if th == 'sea':
            grad(d, (60, 130, 170), (20, 70, 110), hz, H)
            for i in range(14):
                y = hz + 12 + i * 26; d.line([(r.randint(0, 200), y), (r.randint(420, W), y)], fill=(140, 196, 220), width=2)
            if seed.startswith('raouche'):
                d.polygon([(380, hz + 40), (430, hz - 210), (520, hz - 230), (560, hz + 40)], fill=(150, 120, 92))
                d.rectangle([450, hz - 40, 490, hz + 40], fill=(60, 130, 170))
            elif seed.startswith('yacht'):
                d.polygon([(170, hz + 60), (560, hz + 60), (510, hz + 120), (220, hz + 120)], fill=(245, 245, 245))
                d.rectangle([280, hz + 10, 450, hz + 60], fill=(230, 230, 230)); d.line([(360, hz + 10), (360, hz - 260)], fill=(90, 90, 90), width=5)
            elif seed.startswith('villa'):
                d.rectangle([0, hz - 10, W, hz + 130], fill=(250, 250, 246)); d.rectangle([60, hz + 20, W - 60, hz + 110], fill=(80, 190, 210))
                d.rectangle([40, hz - 170, 300, hz - 10], fill=(252, 252, 250)); d.rectangle([90, hz - 120, 150, hz - 10], fill=(120, 160, 190))
            else:
                grad(d, (236, 214, 170), (214, 186, 140), int(H * 0.8), H)
        elif th == 'heritage':
            grad(d, (214, 190, 150), (170, 140, 104), hz, H)
            cols = 6 if seed.startswith('baalbek') else 4
            for i in range(cols):
                x = 90 + i * (W - 180) // (cols - 1)
                d.rectangle([x - 22, hz - 330, x + 22, hz + 10], fill=(222, 196, 150)); d.rectangle([x - 30, hz - 350, x + 30, hz - 330], fill=(200, 172, 128))
            if seed.startswith(('rashaya', 'douma', 'hasroun', 'deirqamar')):
                for i in range(5):
                    x = 40 + i * 140; d.rectangle([x, hz - 120, x + 110, hz + 20], fill=(236, 222, 196)); d.polygon([(x - 8, hz - 120), (x + 55, hz - 170), (x + 118, hz - 120)], fill=(190, 70, 50))
        elif th == 'nature':
            for k, c in enumerate([(120, 150, 150), (84, 120, 100), (56, 96, 66)]):
                y = hz - 60 + k * 70; pts = [(0, H)] + [(x, y - int(60 * math.sin(x / 90 + k + r.random()))) for x in range(0, W + 40, 40)] + [(W, H)]
                d.polygon(pts, fill=c)
            if seed.startswith('vine'):
                for i in range(9):
                    d.line([(W // 2, hz + 40), (i * 100 - 40, H)], fill=(70, 110, 50), width=10)
            else:
                for i in range(5):
                    x = 80 + i * 140 + r.randint(-20, 20)
                    for j in range(4): d.polygon([(x - 90 + j * 12, H - 140 - j * 70), (x, H - 230 - j * 70), (x + 90 - j * 12, H - 140 - j * 70)], fill=(30, 74, 44))
        elif th == 'city':
            for i in range(9):
                x = i * 85 - 10; h = r.randint(140, 360); d.rectangle([x, hz - h, x + 78, H], fill=(70 + i * 6, 72 + i * 5, 90 + i * 4))
                for wy in range(hz - h + 20, H, 36):
                    for wx in (x + 14, x + 46): d.rectangle([wx, wy, wx + 16, wy + 18], fill=(255, 220, 150) if r.random() < 0.4 else (110, 112, 130))
            if seed.startswith('rooftop'):
                d.rectangle([0, int(H * 0.78), W, H], fill=(196, 170, 140))
                for i in range(12): x = i * 64 + 20; d.ellipse([x, 160 + int(30 * math.sin(i / 2)), x + 12, 172 + int(30 * math.sin(i / 2))], fill=(255, 236, 160))
            if seed.startswith('stairs'):
                for i, c in enumerate([(230, 90, 80), (240, 170, 60), (80, 160, 120), (70, 120, 200), (170, 90, 170)]):
                    d.rectangle([120 - i * 20, H - 60 - i * 70, W - 120 + i * 20, H - i * 70], fill=c)
    elif th == 'food':
        grad(d, (120, 84, 60), (80, 54, 40))
        d.ellipse([110, 230, 610, 730], fill=(246, 244, 238)); d.ellipse([170, 290, 550, 670], fill=(236, 232, 222))
        for i in range(7):
            a = i / 7 * 6.28; x, y = 360 + 110 * math.cos(a), 480 + 110 * math.sin(a)
            d.ellipse([x - 40, y - 40, x + 40, y + 40], fill=r.choice([(214, 80, 60), (110, 170, 70), (240, 190, 70), (190, 120, 70)]))
    else:  # studio / portrait
        bg = r.choice([(232, 226, 216), (214, 222, 214), (40, 40, 44), (226, 214, 222), (210, 226, 234)])
        grad(d, bg, tuple(max(0, c - 40) for c in bg))
        d.rectangle([0, int(H * 0.82), W, H], fill=tuple(max(0, c - 55) for c in bg))
        cx = W // 2 + r.randint(-60, 60); skin = r.choice([(224, 186, 160), (196, 150, 120), (150, 110, 84)])
        d.ellipse([cx - 210, 520, cx + 210, 1000], fill=r.choice([(46, 127, 51), (30, 30, 30), (180, 60, 70), (60, 90, 150), (230, 230, 230)]))
        d.ellipse([cx - 92, 300, cx + 92, 500], fill=skin)
        d.chord([cx - 102, 280, cx + 102, 470], 180, 360, fill=r.choice([(40, 30, 26), (110, 70, 40), (20, 20, 20)]))
        d.polygon([(40, 60), (170, 60), (140, 190), (70, 190)], fill=(250, 250, 250)); d.line([(105, 190), (105, 600)], fill=(60, 60, 60), width=6)
    im = im.filter(ImageFilter.GaussianBlur(1.2))
    im.save(f'{OUT}/ss-{seed}.jpg', quality=78)

def avatar(name, color):
    s = 300; im = Image.new('RGB', (s, s), color); d = ImageDraw.Draw(im)
    try: f = ImageFont.truetype('DejaVuSans-Bold.ttf', 130)
    except OSError: f = ImageFont.load_default()
    t = name[0].upper(); b = d.textbbox((0, 0), t, font=f)
    d.text(((s - (b[2] - b[0])) / 2 - b[0], (s - (b[3] - b[1])) / 2 - b[1]), t, fill='white', font=f)
    im.save(f'{OUT}/av-{name}.jpg', quality=85)

os.makedirs(OUT, exist_ok=True)
for s in SEEDS: draw(s)
for n, c in AVATARS.items(): avatar(n, c)
print(len(SEEDS), 'photos,', len(AVATARS), 'avatars')
