"""Builds every app icon and splash image from the master logo files.

    python3 scripts/make-brand-assets.py

Inputs (apps/mobile/assets/brand/):
  nexuss-mark-master.png    the woven bronze mark with the emerald core, transparent
  nexuss-lockup-master.png  the mark above the NEXUSS wordmark, transparent
Colours and fonts follow the Nexuss brand manual. Never edit the outputs by hand.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = Path(__file__).resolve().parents[1] / 'apps' / 'mobile'
A = ROOT / 'assets'
FONTS = ROOT / 'node_modules' / '@expo-google-fonts'

EMERALD = (14, 121, 60)
EMERALD_DARKMODE = (33, 150, 83)    # #219653, the brand manual's dark-mode emerald
BRONZE = (176, 141, 87)
PARCHMENT = (249, 248, 246)
SAND = (229, 222, 207)
NIGHT = (18, 22, 20)                # #121614, dark-mode background

mark = Image.open(A / 'brand' / 'nexuss-mark-master.png').convert('RGBA')
mark = mark.crop(mark.getbbox())
lockup = Image.open(A / 'brand' / 'nexuss-lockup-master.png').convert('RGBA')
lockup = lockup.crop(lockup.getbbox())


def fit(img, width):
    h = round(img.height * width / img.width)
    return img.resize((width, h), Image.LANCZOS)


def place(canvas, img, cx=None, cy=None):
    cx = canvas.width // 2 if cx is None else cx
    cy = canvas.height // 2 if cy is None else cy
    canvas.alpha_composite(img, (cx - img.width // 2, cy - img.height // 2))
    return canvas


def recolor_green(img, rgb):
    """Swaps the emerald parts (core dot, wordmark) for another green, keeping the bronze."""
    r, g, b, a = img.split()
    greenish = ImageChops.subtract(g, r).point(lambda v: 255 if v > 25 else 0).filter(ImageFilter.GaussianBlur(0.6))
    fill = Image.new('RGBA', img.size, rgb + (255,))
    out = img.copy()
    out.paste(fill, (0, 0), greenish)
    out.putalpha(a)
    return out


def silhouette(img, rgb=(255, 255, 255)):
    out = Image.new('RGBA', img.size, rgb + (0,))
    out.putalpha(img.split()[3])
    return out


def radial(size, inner, outer, power=1.6):
    """Soft radial wash, lighter in the middle, for icon backgrounds."""
    w = size
    grad = Image.new('L', (w, w))
    px = grad.load()
    c = (w - 1) / 2
    for y in range(w):
        for x in range(w):
            d = min(1.0, (((x - c) ** 2 + (y - c) ** 2) ** 0.5) / (c * 1.42))
            px[x, y] = int(255 * d ** power)
    a = Image.new('RGBA', (w, w), inner + (255,))
    b = Image.new('RGBA', (w, w), outer + (255,))
    return Image.composite(b, a, grad)


def rings(canvas, rgb, alpha, radii, width):
    """Faint concentric rings, the brand's 'ripples of lineage' motif."""
    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    c = canvas.width / 2
    for r in radii:
        d.ellipse((c - r, c - r, c + r, c + r), outline=rgb + (alpha,), width=width)
    canvas.alpha_composite(layer)
    return canvas


def save(img, name, rgb=False):
    path = A / name
    (img.convert('RGB') if rgb else img).save(path, optimize=False)
    print(f'{name:34s} {img.width}x{img.height}')


S = 1024
# iOS and the default icon: parchment with a warm wash; the mark fills about two thirds.
light = radial(S, (255, 255, 253), (240, 234, 222))
rings(light, BRONZE, 18, [430, 470], 3)
save(place(light, fit(mark, 660)), 'icon.png', rgb=True)

# iOS dark appearance: night green-black with a faint emerald glow, brighter emerald core.
dark = radial(S, (24, 40, 31), NIGHT, 1.2)
rings(dark, BRONZE, 26, [430, 470], 3)
save(place(dark, fit(recolor_green(mark, EMERALD_DARKMODE), 660)), 'ios-icon-dark.png', rgb=True)

# iOS tinted appearance: a greyscale mark on black; iOS applies the user's tint.
grey = fit(mark, 660)
lum = grey.convert('L').point(lambda v: min(255, int(v * 1.9 + 40)))
core = ImageChops.subtract(grey.split()[1], grey.split()[0]).point(lambda v: 255 if v > 25 else 0)
lum = ImageChops.lighter(lum, core)
tint = Image.new('RGBA', grey.size, (0, 0, 0, 0))
tint.paste(Image.merge('RGBA', (lum, lum, lum, grey.split()[3])), (0, 0))
save(place(Image.new('RGBA', (S, S), (0, 0, 0, 255)), tint), 'ios-icon-tinted.png', rgb=True)

# Android adaptive icon. The launcher masks to a circle, squircle or square and keeps the
# middle 66% safe, so the mark sits inside that zone on its own layer.
save(place(Image.new('RGBA', (S, S), (0, 0, 0, 0)), fit(mark, 560)), 'android-icon-foreground.png')
bg = radial(S, (255, 255, 253), (238, 231, 217))
rings(bg, BRONZE, 22, [300, 360, 420, 480], 3)
save(bg, 'android-icon-background.png', rgb=True)
save(place(Image.new('RGBA', (S, S), (0, 0, 0, 0)), silhouette(fit(mark, 560))), 'android-icon-monochrome.png')

# Android notification icon: white silhouette on transparent, as Android requires.
save(place(Image.new('RGBA', (96, 96), (0, 0, 0, 0)), silhouette(fit(mark, 84))), 'notification-icon.png')

# Web favicon: the mark on a rounded parchment tile, so it reads on light and dark tabs.
fav = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
ImageDraw.Draw(fav).rounded_rectangle((0, 0, 255, 255), radius=56, fill=PARCHMENT + (255,))
save(place(fav, fit(mark, 210)), 'favicon.png')

# In-app logo (start screen, headers): transparent, sharp at 3x.
save(place(Image.new('RGBA', (512, 512), (0, 0, 0, 0)), fit(mark, 500)), 'logo-mark.png')

# Native splash: the mark above the NEXUSS wordmark on parchment. The splash plugin draws this
# square at imageWidth points; the in-app launch animation (components/BrandSplash.tsx) starts from
# the same image at the same size, then reveals the tagline and what Nexuss does.
canvas = Image.new('RGBA', (S, S), (0, 0, 0, 0))
save(place(canvas, fit(lockup, 720)), 'splash-icon.png')
