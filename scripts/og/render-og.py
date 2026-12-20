"""Render images/og-shifoyol-{uz,ru,en}.png (1200x630) from scripts/og/og-card.html.
Usage: python scripts/og/render-og.py   (needs: pip install playwright pillow; playwright install chromium)
The card uses the site's own logo, colours, fonts and the hero headline text from locales/<lang>/translation.json."""
import json, pathlib, io
from playwright.sync_api import sync_playwright
from PIL import Image
root = pathlib.Path(__file__).resolve().parents[2]
tpl = (root / 'scripts/og/og-card.html').read_text(encoding='utf8')
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ('uz', 'ru', 'en'):
        t = json.loads((root / f'locales/{lang}/translation.json').read_text(encoding='utf8'))
        html = (tpl.replace('{{LANG}}', lang).replace('{{T1}}', t['hero']['title1']).replace('{{T2}}', t['hero']['title2'])
                .replace('{{SUB}}', t['meta']['homeOgDescription'])
                .replace('{{LOGO}}', (root / 'images/2026-02-06_18.13.05-removebg-preview.png').as_uri())
                .replace('{{SHOT}}', (root / 'images/shifoyol-app-home.png').as_uri()))
        tmp = root / f'scripts/og/_tmp_{lang}.html'
        tmp.write_text(html, encoding='utf8')
        pg = b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
        pg.goto(tmp.as_uri(), wait_until='networkidle'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(400)
        gap = pg.evaluate("document.getElementById('url').getBoundingClientRect().top - document.getElementById('sub').getBoundingClientRect().bottom")
        assert gap > 12, f'{lang}: text overlaps footer chip ({gap}px)'
        png = pg.screenshot(clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
        pg.close(); tmp.unlink()
        im = Image.open(io.BytesIO(png)).convert('RGB')
        out = root / f'images/og-shifoyol-{lang}.png'
        im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(out, optimize=True)
        print(out, out.stat().st_size // 1024, 'KB')
    b.close()
