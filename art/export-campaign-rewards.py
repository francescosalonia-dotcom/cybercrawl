"""Export REQ-024/025/027 from original image_gen PNGs (Pillow required).

Usage: python art/export-campaign-rewards.py <generated-image-directory>
Only proportional resampling, alpha-preserving placement and encoding are used.
Pass --partial to export only records whose selected source is available.
"""
import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
record_path = ROOT / 'art/campaign-rewards-production.json'
record = json.loads(record_path.read_text())
source_dir = Path(sys.argv[1])
partial = '--partial' in sys.argv
runtime_path = ROOT / 'art/campaign-rewards.runtime.json'
runtime = json.loads(runtime_path.read_text()) if partial and runtime_path.exists() else {}
for asset in record['assets']:
    if not asset.get('source'):
        assert partial, asset['id']
        continue
    image = Image.open(source_dir / asset['source']).convert('RGBA')
    asset['source_size'] = list(image.size)
    target = ROOT / asset['file']
    target.parent.mkdir(parents=True, exist_ok=True)
    if asset['kind'] == 'item':
        assert image.getchannel('A').getextrema() == (0, 255), asset['id']
        bounds = image.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
        obj = image.crop(bounds)
        scale = min(216 / obj.width, 216 / obj.height)
        obj = obj.resize((round(obj.width * scale), round(obj.height * scale)), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', (256, 256))
        canvas.alpha_composite(obj, ((256 - obj.width) // 2, (256 - obj.height) // 2))
        canvas.save(target, optimize=True)
        asset.update(source_bounds=list(bounds), export_size=[256, 256])
        asset['export'] = 'Bounds from alpha >16; preserve source alpha, proportional Lanczos fit within 216x216, center on transparent 256x256 canvas. No background masking or painting.'
    else:
        assert image.getchannel('A').getextrema() == (255, 255), asset['id']
        size = (768, 768) if asset['kind'] == 'card' else (1920, 1080)
        if asset['kind'] == 'card':
            assert image.width == image.height, asset['id']
        image = image.convert('RGB').resize(size, Image.Resampling.LANCZOS)
        if asset['kind'] == 'card':
            image.save(target, optimize=True)
            asset['export'] = 'Opaque RGB PNG 768x768; Lanczos resampling only, no semantic postprocessing.'
        else:
            image.save(target, 'WEBP', quality=95, method=6)
            asset['export'] = 'Opaque WebP quality95, Lanczos resampling to1920x1080; native source size recorded separately.'
        asset['export_size'] = list(size)
    runtime[asset['key']] = dict(src='/' + asset['file'].removeprefix('public/'), width=asset['export_size'][0], height=asset['export_size'][1])
    print(asset['id'], asset['source_size'], '->', asset['export_size'])
record_path.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n')
runtime_path.write_text(json.dumps(runtime, indent=2) + '\n')
