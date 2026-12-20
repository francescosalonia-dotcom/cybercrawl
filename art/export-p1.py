"""Export REQ-001–005 without repainting generated art (Pillow required).

Usage: python art/export-p1.py <generated-image-directory>
Source filenames and physical scales are recorded in art/p1-production.json.
Only resizing, transparent canvas placement and format conversion are applied.
"""
import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
record = json.loads((ROOT / 'art/p1-production.json').read_text())
source_dir = Path(sys.argv[1])
runtime_path = ROOT / 'art/subura.runtime.json'
cards_path = ROOT / 'art/cards.runtime.json'
units = json.loads(runtime_path.read_text())
cards = json.loads(cards_path.read_text())

for asset in record['assets']:
    image = Image.open(source_dir / asset['source']).convert('RGBA')
    target = ROOT / asset['file']
    if asset['kind'] == 'unit':
        # Ignore near-transparent edge specks when measuring the figure.
        bounds = image.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
        figure = image.crop(bounds)
        factor = min(asset['figure_height'] / figure.height, 912 / figure.width)
        figure = figure.resize((round(figure.width * factor), round(figure.height * factor)), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', (960, 1280))
        left, top = (960 - figure.width) // 2, 1254 - figure.height
        canvas.alpha_composite(figure, (left, top))
        # Ground anchor: midpoint of both soles in the lowest 24px of the figure.
        soles = figure.getchannel('A').crop((0, figure.height - 24, figure.width, figure.height)).point(lambda a: 255 if a > 32 else 0).getbbox()
        pivot_x = (left + (soles[0] + soles[2]) / 2) / 960
        units[asset['runtime']] = dict(src='/' + asset['file'].removeprefix('public/'), width=960, height=1280, pivot=[round(pivot_x, 5), round(1254 / 1280, 5)], facing='left')
        canvas.save(target, optimize=True)
    else:
        assert image.width == image.height, 'Card source must be square'
        assert image.getchannel('A').getextrema() == (255, 255), 'Card must be opaque'
        image.convert('RGB').resize((768, 768), Image.Resampling.LANCZOS).save(target, optimize=True)
        cards[asset['runtime']] = dict(src='/' + asset['file'].removeprefix('public/'), opening=True, origin='new')
    print(target.relative_to(ROOT))

runtime_path.write_text(json.dumps(units, indent=2) + '\n')
cards_path.write_text(json.dumps(cards, indent=2) + '\n')
