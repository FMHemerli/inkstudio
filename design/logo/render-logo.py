"""Renders the SVG logos in this folder into every app, site and avatar picture.

    python design/logo/render-logo.py      (needs Pillow and Microsoft Edge)

logo.svg        the logo
logo-small.svg  the same logo with thick lines and no dots, for 32 px and smaller
avatar-*.svg    square pictures for social networks, safe for a circle crop
banner.html     profile banners, one page for every shape
"""
import io
import struct
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ICONS = ROOT / 'src-tauri' / 'icons'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
WHITE = (255, 255, 255, 255)
MASTER = 2048
BANNERS = {'x': (1500, 500), 'patreon': (1600, 400), 'discord': (960, 540)}  # saved at 2x


def render(name, work):
    """SVG -> transparent PNG through Edge."""
    page = work / f'{name}.html'
    png = work / f'{name}.png'
    svg = (HERE / f'{name}.svg').read_text(encoding='utf-8')
    page.write_text(
        '<!doctype html><style>body{margin:0}svg{display:block;width:1024px;height:1024px}</style>' + svg,
        encoding='utf-8')
    subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                    f'--user-data-dir={work / "profile"}', '--default-background-color=00000000',
                    '--window-size=1024,1024', '--force-device-scale-factor=2',
                    f'--screenshot={png}', page.as_uri()], check=True, capture_output=True, timeout=60)
    image = Image.open(png).convert('RGBA')
    assert image.size == (MASTER, MASTER), image.size
    return image


def render_banners(work):
    for name, (width, height) in BANNERS.items():
        png = HERE / f'banner-{name}.png'
        subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
                        f'--user-data-dir={work / "profile"}', f'--window-size={width},{height}',
                        '--force-device-scale-factor=2', f'--screenshot={png}',
                        (HERE / 'banner.html').as_uri()], check=True, capture_output=True, timeout=60)
        image = Image.open(png).convert('RGB')
        assert image.size == (width * 2, height * 2), image.size
        image.save(png, optimize=True)


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        work = Path(tmp)
        full, small, light, dark = (render(n, work) for n in ('logo', 'logo-small', 'avatar-light', 'avatar-dark'))
        render_banners(work)

    def icon(size, scale=1.0, background=(255, 255, 255, 0)):
        inner = round(size * scale)
        art = (small if inner <= 32 else full).resize((inner, inner), Image.LANCZOS)
        canvas = Image.new('RGBA', (size, size), background)
        canvas.alpha_composite(art, ((size - inner) // 2,) * 2)
        return canvas

    def save_ico(path):
        # 32 px goes first: Tauri uses the first entry in development builds
        blobs = []
        for size in (32, 16, 24, 48, 64, 256):
            data = io.BytesIO()
            icon(size).save(data, 'PNG')
            blobs.append((size, data.getvalue()))
        head, offset = struct.pack('<HHH', 0, 1, len(blobs)), 6 + 16 * len(blobs)
        for size, blob in blobs:
            head += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(blob), offset)
            offset += len(blob)
        path.write_bytes(head + b''.join(blob for _, blob in blobs))

    # desktop and store icons keep the sizes they already have
    for path in ICONS.glob('*.png'):
        icon(Image.open(path).width).save(path, optimize=True)
    save_ico(ICONS / 'icon.ico')
    sizes = [icon(s) for s in (16, 32, 64, 128, 256, 512)]
    icon(1024).save(ICONS / 'icon.icns', append_images=sizes)

    # iOS does not allow transparency, Android crops the foreground to a circle
    for path in (ICONS / 'ios').glob('*.png'):
        icon(Image.open(path).width, 0.84, WHITE).convert('RGB').save(path, optimize=True)
    for path in (ICONS / 'android').glob('*/*.png'):
        scale = 0.56 if 'foreground' in path.name else 0.7 if 'round' in path.name else 1.0
        size = Image.open(path).width
        image = icon(size, scale)
        if 'round' in path.name:
            mask = Image.new('L', (MASTER, MASTER), 0)
            ImageDraw.Draw(mask).ellipse((0, 0, MASTER - 1, MASTER - 1), fill=255)
            disc = Image.new('RGBA', (size, size), WHITE)
            disc.putalpha(mask.resize((size, size), Image.LANCZOS))
            disc.alpha_composite(image)
            image = disc
        image.save(path, optimize=True)

    for folder, size in ((ROOT / 'public', 256), (ROOT / 'site' / 'assets', 1024)):
        icon(size).save(folder / 'app-icon.png', optimize=True)
        small.resize((96, 96), Image.LANCZOS).save(folder / 'app-icon-small.png', optimize=True)
        save_ico(folder / 'favicon.ico')

    for name, image in (('light', light), ('dark', dark)):
        image.convert('RGB').resize((1024, 1024), Image.LANCZOS).save(HERE / f'avatar-{name}.png', optimize=True)
    print('Rendered')


if __name__ == '__main__':
    main()
