"""Re-export REQ-028/029 from the original image_gen PNGs (Pillow required).

Usage: python art/export-lustrum-one.py <generated-image-directory>
Only bounds measurement, proportional resampling, canvas placement and encoding.
No painting, semantic changes, reflection or background masking is performed here.
"""
import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
record_path = ROOT / 'art/lustrum-one-production.json'
record = json.loads(record_path.read_text())
source_dir = Path(sys.argv[1])
runtime = {}
for asset in record['assets']:
    image = Image.open(source_dir / asset['source']).convert('RGBA')
    asset['source_size'] = list(image.size)
    target = ROOT / asset['file']
    target.parent.mkdir(parents=True, exist_ok=True)
    if asset['kind'] == 'unit':
        assert image.getchannel('A').getextrema() == (0, 255), asset['id']
        bounds = image.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
        figure = image.crop(bounds)
        scale = min(asset['figure_height'] / figure.height, 912 / figure.width)
        figure = figure.resize((round(figure.width * scale), round(figure.height * scale)), Image.Resampling.LANCZOS)
        left, top = (960 - figure.width) // 2, 1254 - figure.height
        canvas = Image.new('RGBA', (960, 1280))
        canvas.alpha_composite(figure, (left, top))
        # A 64px sole band catches both boots despite small perspective offsets.
        soles = figure.getchannel('A').crop((0, figure.height - 64, figure.width, figure.height)).point(lambda a: 255 if a > 32 else 0).getbbox()
        pivot = [round((left + (soles[0] + soles[2]) / 2) / 960, 5), round(1254 / 1280, 5)]
        canvas.save(target, optimize=True)
        runtime[asset['runtime']] = dict(src='/' + asset['file'].removeprefix('public/'), width=960, height=1280, pivot=pivot, facing='left')
        asset.update(source_bounds=list(bounds), exported_figure_size=list(figure.size), export_size=[960, 1280], pivot=pivot)
        asset['export'] = 'Bounds from alpha >16; preserve source alpha, proportional Lanczos fit to figure_height and max width 912; bottom at y1254 on transparent 960x1280 canvas. Pivot = midpoint of both boots in lowest 64px band. No shadow or background masking.'
    else:
        assert image.getchannel('A').getextrema() == (255, 255), asset['id']
        image.convert('RGB').resize((3840, 1600), Image.Resampling.LANCZOS).save(target, 'WEBP', quality=95, method=6)
        runtime[asset['runtime']] = dict(src='/' + asset['file'].removeprefix('public/'), width=3840, height=1600)
        asset['export_size'] = [3840, 1600]
        asset['export'] = f'Opaque WebP quality 95, Lanczos resampling from generated {image.width}x{image.height}. Export resolution is not native generation resolution.'
    print(asset['id'], asset.get('exported_figure_size', asset['export_size']))
record_path.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n')
(ROOT / 'art/lustrum-one.runtime.json').write_text(json.dumps(runtime, indent=2) + '\n')
