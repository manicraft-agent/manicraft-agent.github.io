"""Stamp the CSS and JS links in index.html with a short hash of each file's contents.

GitHub Pages lets browsers cache files for 10 minutes. With the hash in the URL, a returning visitor gets a changed
file at once and an unchanged one from cache. Run it before each push:  python3 tools/stamp_assets.py
"""
import hashlib
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
page = root / "index.html"
html = page.read_text()


def stamp(m):
    path = m.group(2)
    digest = hashlib.sha1((root / path).read_bytes()).hexdigest()[:8]
    return f'{m.group(1)}="{path}?v={digest}"'


new, n = re.subn(r'(href|src)="(assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=[\w-]+)?"', stamp, html)
page.write_text(new)
print(f"stamped {n} links")
