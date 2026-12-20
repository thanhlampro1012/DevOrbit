"""DevOrbit · tạo bản WebP nhiều cỡ cho ảnh trong media/ (công cụ phát triển, cần Pillow).

Chạy: python scripts/media_variants.py [--check]
- Tạo WebP 480, 960 và cỡ gốc. Bìa có thêm ảnh nhỏ 160 và cỡ 640, 1200 cho thẻ lớn và màn hình mật độ cao.
- Ảnh gốc JPG giữ nguyên: trình duyệt không đọc WebP vẫn dùng JPG.
- Ghi media/variants.json: danh sách ảnh có bản WebP + các bề rộng => trang chỉ dùng srcset cho ảnh đã liệt kê.
- --check: không ghi gì, báo lỗi nếu manifest lệch với tệp trên đĩa (dùng trong test/CI).
Giữ chất lượng cao cho ảnh chụp giao diện, nén mạnh hơn với bìa minh họa.
"""
import json, os, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / 'media'
BASE = 'https://raw.githubusercontent.com/thanhlampro1012/DevOrbit/main/media/'
STEPS = (480, 960)
QUALITY = 86
COVER_QUALITY = 73


def widths(full, rel):
    # Ảnh bìa còn dùng trong danh sách nhỏ và thẻ xem trước.
    steps = (160, 480, 640, 960, 1200) if rel.startswith('covers/') else STEPS
    return [w for w in steps if w < full * 0.9] + [full]


def variant_name(rel, w, full):
    stem = rel[:-4]
    return f'{stem}.webp' if w == full else f'{stem}-{w}.webp'


def sources():
    return sorted(p.relative_to(MEDIA).as_posix() for d in ('covers', 'screens', 'videos') for p in (MEDIA / d).rglob('*.jpg'))


def build():
    from PIL import Image
    images, heights = {}, {}
    for rel in sources():
        src = MEDIA / rel
        im = Image.open(src).convert('RGB')
        full = im.width
        ws = widths(full, rel)
        for w in ws:
            out = MEDIA / variant_name(rel, w, full)
            if out.exists() and out.stat().st_mtime >= src.stat().st_mtime:
                continue
            v = im if w == full else im.resize((w, round(im.height * w / full)), Image.LANCZOS)
            quality = COVER_QUALITY if rel.startswith('covers/') else QUALITY
            v.save(out, 'WEBP', quality=quality, method=6)
        images[rel] = ws
        heights[rel] = im.height
    manifest = {'base': BASE, 'quality': QUALITY, 'coverQuality': COVER_QUALITY, 'images': images, 'heights': heights}
    (MEDIA / 'variants.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return manifest


def check():
    m = json.loads((MEDIA / 'variants.json').read_text(encoding='utf-8'))
    errors = []
    listed = set(m['images'])
    for rel in sources():
        if rel not in listed:
            errors.append(f'thiếu trong manifest: {rel}')
    for rel, ws in m['images'].items():
        if not ws or ws != widths(ws[-1], rel):
            errors.append(f'sai bộ kích thước: {rel}')
        height = m.get('heights', {}).get(rel)
        if type(height) is not int or height <= 0:
            errors.append(f'thiếu chiều cao: {rel}')
        if not (MEDIA / rel).exists():
            errors.append(f'ảnh gốc không còn: {rel}')
        for w in ws:
            if not (MEDIA / variant_name(rel, w, ws[-1])).exists():
                errors.append(f'thiếu {variant_name(rel, w, ws[-1])}')
    return errors


if __name__ == '__main__':
    if '--check' in sys.argv:
        errs = check()
        print('\n'.join(errs) or 'variants OK')
        sys.exit(1 if errs else 0)
    m = build()
    total = sum(os.path.getsize(MEDIA / variant_name(r, w, ws[-1])) for r, ws in m['images'].items() for w in ws)
    print(f"{len(m['images'])} ảnh, {sum(len(v) for v in m['images'].values())} bản WebP, {total // 1024} KB")
