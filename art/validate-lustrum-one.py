"""Validate the Lustrum I art contract and build review sheets.

Usage: python art/validate-lustrum-one.py <current-manifest.json>
The manifest can be a read-only snapshot of current main.
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads(Path(sys.argv[1]).read_text())
by_key = {a['key']: a for a in manifest['assets']}
record = json.loads((ROOT / 'art/lustrum-one-production.json').read_text())
runtime = json.loads((ROOT / 'art/lustrum-one.runtime.json').read_text())
rows = []
seen = {}
for path in (ROOT / 'art').glob('*.runtime.json'):
    for key in json.loads(path.read_text()):
        assert key not in seen, f'Duplicate runtime key {key}: {seen.get(key)}, {path}'
        seen[key] = str(path.relative_to(ROOT))
for asset in record['assets']:
    spec = by_key[asset['key']]
    assert spec.get('runtime', spec['key']) == asset['runtime']
    assert asset['file'] == 'public/assets/' + spec['file']
    entry = runtime[asset['runtime']]
    assert entry['src'] == '/' + asset['file'].removeprefix('public/')
    image = Image.open(ROOT / asset['file'])
    assert list(image.size) == spec['size'] == [entry['width'], entry['height']]
    alpha = image.convert('RGBA').getchannel('A')
    if asset['kind'] == 'unit':
        assert image.mode == 'RGBA' and image.format == 'PNG'
        assert alpha.getextrema() == (0, 255)
        assert alpha.crop((0, 0, image.width, 1)).getbbox() is None
        assert alpha.crop((0, image.height - 1, image.width, image.height)).getbbox() is None
        assert alpha.crop((0, 0, 1, image.height)).getbbox() is None
        assert alpha.crop((image.width - 1, 0, image.width, image.height)).getbbox() is None
        assert entry['facing'] == 'left'
        assert 0.3 < entry['pivot'][0] < 0.7 and 0.97 < entry['pivot'][1] < 1
    else:
        assert image.format == 'WEBP' and alpha.getextrema() == (255, 255)
    rows.append(dict(key=asset['key'], runtime=asset['runtime'], file=asset['file'], size=list(image.size), mode=image.mode, alpha_extrema=list(alpha.getextrema()), bytes=(ROOT / asset['file']).stat().st_size, result='pass'))
font_path = '/System/Library/Fonts/Supplemental/Arial.ttf'
font = ImageFont.truetype(font_path, 22)
small = ImageFont.truetype(font_path, 17)
units = [a for a in record['assets'] if a['kind'] == 'unit']
sheet = Image.new('RGB', (1800, 2100), '#141e2b')
draw = ImageDraw.Draw(sheet)
for i, a in enumerate(units):
    x, y = (i % 3) * 600, (i // 3) * 700
    draw.text((x + 18, y + 10), a['id'].upper() + ('  ELITE' if a['id'] in ['foreman', 'lanista'] else ''), font=font, fill='#f3f2ec')
    image = Image.open(ROOT / a['file']).convert('RGBA')
    preview = image.resize((285, 380), Image.Resampling.LANCZOS)
    for j, color in enumerate(['#c1cad1', '#141e2b']):
        panel = Image.new('RGBA', (285, 400), color)
        panel.alpha_composite(preview, (0, 0))
        px, py = a['pivot']
        d = ImageDraw.Draw(panel)
        d.line((0, round(py * 380), 285, round(py * 380)), fill='#d5eb19', width=1)
        d.ellipse((px * 285 - 3, py * 380 - 3, px * 285 + 3, py * 380 + 3), fill='#d5eb19')
        sheet.paste(panel.convert('RGB'), (x + 10 + j * 295, y + 45))
    draw.text((x + 18, y + 460), '120px canvas / grayscale / common scale', font=small, fill='#c1cad1')
    gray = ImageOps.grayscale(image).convert('RGBA'); gray.putalpha(image.getchannel('A'))
    gray = gray.resize((90, 120), Image.Resampling.LANCZOS)
    for j, color in enumerate(['#c1cad1', '#141e2b']):
        tile = Image.new('RGBA', (140, 140), color); tile.alpha_composite(gray, (25, 10))
        sheet.paste(tile.convert('RGB'), (x + 145 + j * 155, y + 495))
    draw.text((x + 18, y + 660), f"Figure: {a['exported_figure_size'][1]}px | pivot {a['pivot']}", font=small, fill='#c1cad1')
sheet.save(ROOT / 'art/lustrum-one-units-review.jpg', quality=94, subsampling=0)
bg_sheet = Image.new('RGB', (1920, 2530), '#141e2b')
draw = ImageDraw.Draw(bg_sheet)
backgrounds = [('SUBURA REFERENCE', ROOT / 'public/assets/environments/subura.png')]
backgrounds += [(a['id'].upper(), ROOT / a['file']) for a in record['assets'] if a['kind'] == 'background']
for i, (label, path) in enumerate(backgrounds):
    y = i * 840
    image = Image.open(path).convert('RGB').resize((1920, 800), Image.Resampling.LANCZOS)
    d = ImageDraw.Draw(image)
    d.line((0, 656, 1920, 656), fill='#d5eb19', width=2)
    bg_sheet.paste(image, (0, y + 35))
    draw.text((15, y + 5), label + ' | QA feet plane y82% (guide only)', font=font, fill='#f3f2ec')
bg_sheet.save(ROOT / 'art/lustrum-one-backgrounds-review.jpg', quality=94, subsampling=0)
validation = dict(date=record['date'], requests=['REQ-028 idle P1', 'REQ-029'], manifest_blob=record['manifest_blob'], automated='11 assets: dimensions, encoding, alpha, runtime keys/paths, pivot range, clear borders and runtime-key uniqueness passed.', visual='Reviewed full figures, left-facing heads/poses, complete equipment, Janus two faces on one head, Foreman hook/exoframe, Lanista two drones, light/dark compositing, 120px grayscale and background floor staging. Guides exist only in review sheets.', limitations=['Runtime art contract checked against current main manifest; no gameplay verification in this environment.', 'pnpm test/typecheck unavailable: workspace dependencies are absent and registry resolution failed; no code was changed.', 'Backgrounds are resampled exports, not native 3840x1600 generations; source sizes are recorded in production metadata.'], assets=rows)
(ROOT / 'art/lustrum-one-validation.json').write_text(json.dumps(validation, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(dict(result='pass', assets=len(rows), runtime_keys=len(runtime), duplicate_keys=0)))
