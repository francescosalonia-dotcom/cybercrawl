"""Validate REQ-024/025/027 and generate review sheets (Pillow required).

Usage: python art/validate-campaign-rewards.py <current-manifest.json>
Use a read-only manifest snapshot from main when the local checkout is older.
"""
import json
import sys
from collections import Counter
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
record = json.loads((ROOT / 'art/campaign-rewards-production.json').read_text())
manifest = json.loads(Path(sys.argv[1]).read_text())
specs = {a['key']: a for a in manifest['assets']}
runtime = json.loads((ROOT / 'art/campaign-rewards.runtime.json').read_text())
assert Counter(a['kind'] for a in record['assets']) == dict(card=12, item=15, background=2)
assert len(runtime) == 29
seen = {}
for path in (ROOT / 'art').glob('*.runtime.json'):
    for key in json.loads(path.read_text()):
        assert key not in seen, f'Duplicate runtime key {key}: {seen.get(key)}, {path}'
        seen[key] = str(path.relative_to(ROOT))
rows = []
for a in record['assets']:
    spec, entry = specs[a['key']], runtime[a['key']]
    assert spec.get('runtime', spec['key']) == a['key']
    assert a['file'] == 'public/assets/' + spec['file']
    assert entry['src'] == '/' + a['file'].removeprefix('public/')
    im = Image.open(ROOT / a['file'])
    assert list(im.size) == spec['size'] == [entry['width'], entry['height']]
    alpha = im.convert('RGBA').getchannel('A')
    if a['kind'] == 'item':
        assert im.format == 'PNG' and im.mode == 'RGBA'
        assert alpha.getextrema() == (0, 255)
        bounds = alpha.point(lambda x: 255 if x > 16 else 0).getbbox()
        assert bounds[0] >= 16 and bounds[1] >= 16 and bounds[2] <= 240 and bounds[3] <= 240
        assert alpha.crop((0, 0, 256, 1)).getbbox() is None
        assert alpha.crop((0, 255, 256, 256)).getbbox() is None
        assert alpha.crop((0, 0, 1, 256)).getbbox() is None
        assert alpha.crop((255, 0, 256, 256)).getbbox() is None
    else:
        assert alpha.getextrema() == (255, 255)
        assert im.format == ('PNG' if a['kind'] == 'card' else 'WEBP')
    rows.append(dict(key=a['key'], file=a['file'], size=list(im.size), mode=im.mode, alpha_extrema=list(alpha.getextrema()), bytes=(ROOT / a['file']).stat().st_size, result='pass'))
font_path = '/System/Library/Fonts/Supplemental/Arial.ttf'
font = ImageFont.truetype(font_path, 20)
small = ImageFont.truetype(font_path, 15)
cards = [a for a in record['assets'] if a['kind'] == 'card']
sheet = Image.new('RGB', (1600, 1740), '#141e2b')
d = ImageDraw.Draw(sheet)
for i, a in enumerate(cards):
    x, y = (i % 4) * 400, (i // 4) * 580
    d.text((x + 10, y + 8), a['id'], font=font, fill='#f3f2ec')
    im = Image.open(ROOT / a['file']).convert('RGB')
    sheet.paste(im.resize((384, 384), Image.Resampling.LANCZOS), (x + 8, y + 40))
    sheet.paste(im.resize((120, 120), Image.Resampling.LANCZOS), (x + 15, y + 442))
    gray = ImageOps.grayscale(im).convert('RGB').resize((120, 120), Image.Resampling.LANCZOS)
    sheet.paste(gray, (x + 140, y + 442))
    # Approximate the existing 218x190 cover image box, with no UI baked in.
    crop = ImageOps.fit(im, (120, 105), Image.Resampling.LANCZOS)
    sheet.paste(crop, (x + 270, y + 442))
    d.text((x + 272, y + 550), 'cover crop', font=small, fill='#c1cad1')
sheet.save(ROOT / 'art/campaign-rewards-cards-review.jpg', quality=94, subsampling=0)
items = [a for a in record['assets'] if a['kind'] == 'item']
sheet = Image.new('RGB', (1600, 990), '#141e2b')
d = ImageDraw.Draw(sheet)
for i, a in enumerate(items):
    x, y = (i % 5) * 320, (i // 5) * 330
    d.text((x + 10, y + 8), a['id'], font=font, fill='#f3f2ec')
    im = Image.open(ROOT / a['file']).convert('RGBA')
    gray = ImageOps.grayscale(im).convert('RGBA'); gray.putalpha(im.getchannel('A'))
    for j, color in enumerate(['#c1cad1', '#141e2b']):
        tile = Image.new('RGBA', (148, 160), color)
        tile.alpha_composite(im.resize((148, 148), Image.Resampling.LANCZOS), (0, 0))
        sheet.paste(tile.convert('RGB'), (x + 8 + j * 156, y + 42))
    d.text((x + 10, y + 220), '28px color / grayscale', font=small, fill='#c1cad1')
    for j, (src, color) in enumerate([(im, '#c1cad1'), (im, '#141e2b'), (gray, '#c1cad1'), (gray, '#141e2b')]):
        tile = Image.new('RGBA', (54, 54), color)
        tile.alpha_composite(src.resize((28, 28), Image.Resampling.LANCZOS), (13, 13))
        sheet.paste(tile.convert('RGB'), (x + 25 + j * 64, y + 250))
sheet.save(ROOT / 'art/campaign-rewards-items-review.jpg', quality=94, subsampling=0)
sheet = Image.new('RGB', (1280, 1510), '#141e2b')
d = ImageDraw.Draw(sheet)
for i, a in enumerate(a for a in record['assets'] if a['kind'] == 'background'):
    y = i * 755
    im = Image.open(ROOT / a['file']).convert('RGB').resize((1280, 720), Image.Resampling.LANCZOS)
    guide = ImageDraw.Draw(im); guide.line((0, 240, 1280, 240), fill='#d5eb19', width=1)
    sheet.paste(im, (0, y + 35))
    d.text((12, y + 6), a['id'] + ' | QA upper-third guide (review only)', font=font, fill='#f3f2ec')
sheet.save(ROOT / 'art/campaign-rewards-backgrounds-review.jpg', quality=94, subsampling=0)
validation = dict(date=record['date'], requests=['REQ-024', 'REQ-025', 'REQ-027'], manifest_blob=record.get('validated_manifest_blob', record['manifest_blob']), automated='29/29 pass: manifest keys, file paths, dimensions, encoding, opacity/alpha, icon safety margins and unique runtime keys.', visual='Review sheets cover 120px cards/grayscale/cover crop, 28px items on light/dark backgrounds and quiet upper title bands for empty node backgrounds.', limitations=['Gameplay verification pending with code agent.', 'App tests/typecheck unavailable here: workspace dependencies are absent; no src/tests/docs/tools changes.', 'Background exports are resampled from generated sources; native source sizes are recorded in production metadata.'], assets=rows)
(ROOT / 'art/campaign-rewards-validation.json').write_text(json.dumps(validation, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(dict(result='pass', assets=len(rows), runtime_keys=len(runtime), duplicate_keys=0)))
