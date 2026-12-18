"""Cut the 38 posed hand templates out of the supplementary figure (supp_templates.pdf).

The PDF embeds each posed hand as its own image (about 300 x 470 px, stored upside down) plus one open-hand map used
for every template. This script reads those images directly from the PDF (no rendering), turns them upright, removes
every bright neutral pixel (the background, the gaps between the fingers and the hole in the wrist ring) with a soft
edge, takes the white fringe out of the edge colours, and writes WebP files in the figure's order with their names.

Usage: python3 tools/extract_templates.py <path to supp_templates.pdf>
"""
import json
import re
import sys
import zlib
from pathlib import Path

import numpy as np
from PIL import Image

NAMES = ["Large diameter", "Small diameter", "Medium wrap", "Adducted thumb", "Light tool", "Prismatic 4 finger",
         "Prismatic 3 finger", "Prismatic 2 finger", "Palmar pinch", "Power disk", "Power sphere", "Precision disk",
         "Precision sphere", "Tripod", "Fixed hook", "Lateral", "Index finger extension", "Extension type", "Distal",
         "Writing tripod", "Tripod variation", "Parallel extension", "Adduction grip", "Tip pinch", "Lateral tripod",
         "Sphere 4 finger", "Quadpod", "Sphere 3 finger", "Stick", "Palmar", "Ring", "Ventral", "Inferior pincer",
         "Finger press", "Two-finger press", "Four-finger press", "Finger brace", "Palm press"]

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/img/templates"
HEIGHT = 320   # output height in px (shown at about 128 px, so sharp on high-density screens)


def unfilter(raw, w, h, bpp):
    """Undo the PNG row filters of a FlateDecode stream with /Predictor >= 10."""
    stride = w * bpp
    rows = np.frombuffer(raw[: h * (stride + 1)], dtype=np.uint8).reshape(h, stride + 1)
    out = np.zeros((h, stride), dtype=np.uint8)
    prev = np.zeros(stride, dtype=np.int32)
    for y in range(h):
        ft, line = rows[y, 0], rows[y, 1:].astype(np.int32)
        if ft == 0:
            cur = line
        elif ft == 2:
            cur = (line + prev) & 255
        else:
            cur = np.zeros(stride, dtype=np.int32)
            for i in range(stride):
                a = cur[i - bpp] if i >= bpp else 0
                b, c = prev[i], (prev[i - bpp] if i >= bpp else 0)
                if ft == 1:
                    p = a
                elif ft == 3:
                    p = (a + b) >> 1
                else:
                    pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                    p = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                cur[i] = (line[i] + p) & 255
        out[y], prev = cur, cur
    return out.reshape(h, w, bpp)


def embedded_images(pdf):
    data = Path(pdf).read_bytes()
    for m in re.finditer(rb"(\d+)\s+0\s+obj(.*?)endobj", data, re.S):
        body = m.group(2)
        head = body.split(b"stream")[0]
        if not re.search(rb"/Subtype\s*/Image", head):
            continue
        w = int(re.search(rb"/Width\s+(\d+)", head).group(1))
        h = int(re.search(rb"/Height\s+(\d+)", head).group(1))
        raw = zlib.decompress(re.search(rb"stream\r?\n(.*?)\r?\nendstream", body, re.S).group(1))
        pred = re.search(rb"/Predictor\s+(\d+)", head)
        arr = unfilter(raw, w, h, 3) if pred and int(pred.group(1)) >= 10 else \
            np.frombuffer(raw, dtype=np.uint8)[: w * h * 3].reshape(h, w, 3)
        yield int(m.group(1)), arr


def cut_out(rgb):
    """RGBA with every bright neutral pixel removed, soft edges, and no white fringe."""
    c = rgb.astype(np.float32)
    lo, hi = c.min(axis=2), c.max(axis=2)
    # How far a pixel is from white, measured on its darkest channel; neutral pixels only (blue plastic stays).
    alpha = np.clip((255.0 - lo) / 70.0, 0.0, 1.0)
    alpha = np.where(hi - lo > 40, 1.0, alpha)
    # Un-mix the white background from the edge colours: C = a * F + (1 - a) * 255.
    a3 = np.maximum(alpha, 1e-3)[..., None]
    fg = np.clip((c - (1.0 - a3) * 255.0) / a3, 0, 255)
    out = np.dstack([fg, alpha * 255.0]).astype(np.uint8)
    img = Image.fromarray(out, "RGBA").transpose(Image.FLIP_TOP_BOTTOM)
    box = img.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    img = img.crop(box)
    pad = Image.new("RGBA", (img.width + 16, img.height + 16), (0, 0, 0, 0))
    pad.paste(img, (8, 8))
    w = round(pad.width * HEIGHT / pad.height)
    return pad.resize((w, HEIGHT), Image.LANCZOS)


def main():
    images = list(embedded_images(sys.argv[1]))
    # The open-hand map is the one near-grey image; the rest are the posed hands, in the figure's order.
    def blueness(arr):
        a = arr.astype(int)
        return float(((a[..., 2] - a[..., 0]) > 45).mean())
    poses = [(n, a) for n, a in images if blueness(a) > 0.05]
    assert len(poses) == len(NAMES), (len(poses), len(NAMES))
    OUT.mkdir(parents=True, exist_ok=True)
    items = []
    for i, ((_, arr), name) in enumerate(zip(poses, NAMES)):
        slug = f"{i + 1:02d}_" + name.lower().replace(" ", "_").replace("-", "_")
        cut_out(arr).save(OUT / f"{slug}.webp", quality=92, method=6)
        items.append({"file": f"assets/img/templates/{slug}.webp", "name": name, "push": i >= 33})
    (ROOT / "assets/js/templates.js").write_text(
        "// Written by tools/extract_templates.py: the 38 hand templates in the order of the supplementary figure.\n"
        "window.TEMPLATES = " + json.dumps(items, indent=1) + ";\n")
    print("wrote", len(items))


if __name__ == "__main__":
    main()
