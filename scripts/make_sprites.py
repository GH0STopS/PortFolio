"""Turn the green-screen sheets in docs/avatar-source/ into transparent sprite strips in public/avatar/.

Usage: python scripts/make_sprites.py
Each strip is one row of 256x256 frames (bottom-centre aligned, one scale per strip).
"""
from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path('docs/avatar-source')
OUT = Path('public/avatar')
FRAME = 256

# name: (columns, rows). Frames are read left to right, top to bottom.
SHEETS = {
    'idle': (3, 2),
    'glance': (3, 2),
    'typing': (3, 3),
    'waiting': (4, 1),
    'sleeping': (4, 1),
    'sleeping-hood': (4, 1),
    'loading': (4, 1),
    'click': (3, 2),
    'intro': (4, 2),
}
SOURCE = {'sleeping-hood': 'sleep-hood', 'sleeping': 'sleep', 'waiting': 'hood-typing'}


def key_out(img: Image.Image) -> np.ndarray:
    rgb = np.asarray(img.convert('RGB')).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dominance = g - np.maximum(r, b)
    alpha = np.clip(1.0 - (dominance - 25.0) / 90.0, 0.0, 1.0)
    g = np.minimum(g, np.maximum(r, b) + 4)  # despill the green fringe
    rgba = np.dstack([r, g, b, alpha * 255.0])
    # The generator's sparkle watermark sits in the bottom-right corner.
    h, w = alpha.shape
    cy, cx = (h - 55, w - 54) if h == w else (h - 55, w - 54)
    yy, xx = np.ogrid[:h, :w]
    rgba[((yy - cy) ** 2 + (xx - cx) ** 2) < 32 ** 2, 3] = 0
    return rgba


def main() -> None:
    for name, (cols, rows) in SHEETS.items():
        sheet = Image.open(SRC / f"{SOURCE.get(name, name)}.jpg")
        rgba = key_out(sheet)
        h, w = rgba.shape[:2]
        cw, ch = w // cols, h // rows
        cells = [rgba[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] for r in range(rows) for c in range(cols)]
        # One bounding box for the whole strip keeps frames aligned to each other.
        boxes = []
        for cell in cells:
            ys, xs = np.where(cell[..., 3] > 40)
            boxes.append((ys.min(), ys.max(), xs.min(), xs.max()))
        # Keep each frame's own position inside its cell: crop one shared window.
        y0 = min(b[0] for b in boxes); y1 = max(b[1] for b in boxes)
        x0 = min(b[2] for b in boxes); x1 = max(b[3] for b in boxes)
        bw, bh = x1 - x0 + 1, y1 - y0 + 1
        scale = min((FRAME - 8) / bw, (FRAME - 8) / bh)
        nw, nh = max(1, round(bw * scale)), max(1, round(bh * scale))
        strip = Image.new('RGBA', (FRAME * len(cells), FRAME), (0, 0, 0, 0))
        for i, cell in enumerate(cells):
            crop = Image.fromarray(cell[y0:y1 + 1, x0:x1 + 1].astype(np.uint8), 'RGBA').resize((nw, nh), Image.LANCZOS)
            strip.paste(crop, (i * FRAME + (FRAME - nw) // 2, FRAME - 4 - nh), crop)
        strip.save(OUT / f'{name}.webp', quality=88, method=6)
        print(f'{name}.webp  {len(cells)} frames')


if __name__ == '__main__':
    main()
