"""Draws the VYBE app icon, splash and Play Store graphics. Run: python scripts/make-icons.py"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random, os
FONT = 'node_modules/@expo-google-fonts/permanent-marker/400Regular/PermanentMarker_400Regular.ttf'
LIME, PURPLE, MAG, BG = (200, 255, 0), (168, 85, 247), (255, 45, 149), (10, 10, 16)
S = 1024
os.makedirs('assets/images', exist_ok=True); os.makedirs('docs/play-store', exist_ok=True)

def splatter(size, seed=7):
    rnd = random.Random(seed); w, h = size
    im = Image.new('RGBA', size, (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for col, cx, cy in ((PURPLE, .24, .74), (MAG, .80, .30), (PURPLE, .74, .80)):
        for _ in range(70):
            r = rnd.random() ** 3 * w * .035 + 3
            x, y = rnd.gauss(cx, .12) * w, rnd.gauss(cy, .12) * h
            d.ellipse((x - r, y - r, x + r, y + r), fill=col + (rnd.randint(90, 220),))
    return im

def glyph(size, scale, color=LIME, glow=True):
    """Marker 'V' with a crown, centred in a transparent square."""
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, int(size * scale))
    b = d.textbbox((0, 0), 'V', font=f); w, h = b[2] - b[0], b[3] - b[1]
    x, y = (size - w) / 2 - b[0], size * .5 - h * .40 - b[1]
    d.text((x, y), 'V', font=f, fill=color + (255,), stroke_width=int(size * scale * .02), stroke_fill=color + (255,))
    cw, top = w * .62, y + b[1] - h * .36; cx = size / 2; ch = h * .27
    pts = [(cx - cw * .42, top + ch), (cx - cw * .5, top + ch * .2), (cx - cw * .22, top + ch * .55), (cx, top),
           (cx + cw * .22, top + ch * .55), (cx + cw * .5, top + ch * .2), (cx + cw * .42, top + ch)]
    d.line(pts + [pts[0], pts[1]], fill=color + (255,), width=int(size * scale * .05), joint='curve')
    if not glow: return im
    halo = Image.new('RGBA', im.size, PURPLE + (0,)); halo.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(size * .03)))
    return Image.alpha_composite(halo, im)

back = Image.new('RGBA', (S, S), BG + (255,)); back.alpha_composite(splatter((S, S)))
back.convert('RGB').save('assets/images/icon-background.png')
glyph(S, .50).save('assets/images/icon-foreground.png')                       # inside Android's safe circle
glyph(S, .50, (255, 255, 255), False).save('assets/images/icon-monochrome.png')
full = back.copy(); full.alpha_composite(glyph(S, .68)); full = full.convert('RGB')
full.save('assets/images/icon.png'); full.resize((512, 512), Image.LANCZOS).save('docs/play-store/icon-512.png')
glyph(S, .62).save('assets/images/splash.png')
n = glyph(S, .80, (255, 255, 255), False).resize((96, 96), Image.LANCZOS); n.save('assets/images/notification-icon.png')

# Play Store feature graphic 1024x500
W, H = 1024, 500
fg = Image.new('RGBA', (W, H), BG + (255,)); sq = splatter((H, H), 11)
fg.alpha_composite(sq, (-90, 60))
hero = Image.open('assets/images/welcome-hero.jpg').convert('RGBA'); k = W * .46 / hero.width
hero = hero.resize((int(hero.width * k), int(hero.height * k)), Image.LANCZOS)
mask = Image.new('L', hero.size, 0); md = ImageDraw.Draw(mask)
for x in range(hero.width): md.line((x, 0, x, hero.height), fill=min(255, int(255 * max(0, x - 10) / 120)))
fg.paste(hero, (W - hero.width, -int(hero.height * .04)), mask)
d = ImageDraw.Draw(fg)
d.text((56, 120), 'VYBE', font=ImageFont.truetype(FONT, 150), fill=(255, 255, 255), stroke_width=2, stroke_fill=(255, 255, 255))
d.text((64, 300), 'Move different.', font=ImageFont.truetype(FONT, 54), fill=LIME)
fg.convert('RGB').save('docs/play-store/feature-graphic-1024x500.png')

# contact sheet to look at
sheet = Image.new('RGB', (1500, 620), (90, 90, 100))
circ = back.copy(); circ.alpha_composite(Image.open('assets/images/icon-foreground.png')); c = circ.crop((171, 171, 853, 853)).resize((300, 300))
m = Image.new('L', (300, 300), 0); ImageDraw.Draw(m).ellipse((0, 0, 299, 299), fill=255)
sheet.paste(full.resize((300, 300)), (10, 10)); sheet.paste(c.convert('RGB'), (10, 315), m)
sp = Image.new('RGBA', (S, S), BG + (255,)); sp.alpha_composite(Image.open('assets/images/splash.png')); sheet.paste(sp.convert('RGB').resize((240, 240)), (330, 10))
sheet.paste(full.resize((72, 72)), (330, 270)); sheet.paste(Image.new('RGB', (96, 96), (30, 30, 30)), (330, 360)); sheet.paste(n, (330, 360), n)
sheet.paste(fg.convert('RGB').resize((900, 439)), (590, 10))
sheet.save(os.environ.get('SHEET', 'sheet.png'))
