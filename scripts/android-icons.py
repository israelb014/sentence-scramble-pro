#!/usr/bin/env python3
"""Regenerate Android launcher icons + splash screens from build/icon.png and build/icon-fg.png.
Usage: python3 scripts/android-icons.py   (needs Pillow; output is committed, CI does not run this)"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / 'android/app/src/main/res'
BG = (0x0a, 0x12, 0x30, 255)
icon = Image.open(ROOT / 'build/icon.png').convert('RGBA')
fg = Image.open(ROOT / 'build/icon-fg.png').convert('RGBA')

DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for d, k in DENS.items():
    out = RES / f'mipmap-{d}'
    out.mkdir(parents=True, exist_ok=True)
    s = round(48 * k)
    icon.resize((s, s), Image.LANCZOS).save(out / 'ic_launcher.png')
    # round: icon on the dark colour, clipped to a circle
    big = Image.new('RGBA', (s * 4, s * 4), BG)
    big.alpha_composite(icon.resize((s * 4, s * 4), Image.LANCZOS))
    mask = Image.new('L', big.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    big.putalpha(mask)
    big.resize((s, s), Image.LANCZOS).save(out / 'ic_launcher_round.png')
    f = round(108 * k)
    fg.resize((f, f), Image.LANCZOS).save(out / 'ic_launcher_foreground.png')

# splash: dark background, icon centred at ~1/3 of the short side
for p in sorted(RES.glob('drawable*/splash.png')):
    w, h = Image.open(p).size
    im = Image.new('RGBA', (w, h), BG)
    s = min(w, h) // 3
    im.alpha_composite(icon.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2))
    im.convert('RGB').save(p)

(RES / 'values/ic_launcher_background.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A1230</color>\n</resources>\n')
print('icons + splash written to', RES)
