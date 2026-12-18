# Manicraft project page

A static page: `index.html`, `assets/css/site.css`, `assets/js/site.js`. No build step; GitHub Pages serves the folder
as is (`.nojekyll` keeps Pages from running Jekyll).

## Preview

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

## Media

`tools/prepare_media.py` converts the v9.1 dark clips of the supplementary video into `assets/media/` (H.264, no audio,
fast start, one JPEG still per clip) and writes `assets/js/clips.js`, which the galleries are built from. Run it again
after the clips change, with the clip package's folder (the one holding `index.csv`) as its argument:
`python3 tools/prepare_media.py <clips folder>` (`--force` re-encodes everything).

## Overview figure

`assets/img/framework_dark.webp` is exported from the TikZ figure in the paper repository
(`fig/framework/framework.tex`, built with `fig/framework/build.sh`):

```bash
magick -density 400 framework_dark.pdf -background black -flatten -resize 2800x -quality 90 framework_dark.webp
```

## Links not yet public

The paper, code and dataset buttons are greyed out until their URLs are set in `LINKS` at the top of
`assets/js/site.js`. The BibTeX in `index.html` needs the arXiv identifier.

## The agent loop (method section)

`assets/js/loop.js` steps through the sewing-box run: read the task, three attempts (place a hand, program, simulate,
report) and the episode. The clips in `assets/media/loop/` are the supplementary attempt clips (full frame, uncropped);
the stills in `assets/img/loop/` are frames of the same dark clips, cropped with a margin around the box. Each step is one entry in `steps`; its sentence is
`cap`. The motion programs (`programs`) use placeholder values except the screening motion's 3 s and the support's
release at 73%; replace the agent's program with its program, verbatim, from the run log.

## Publishing on GitHub Pages

- GitHub Pages lets browsers cache files for 10 minutes. Before each push, run `python3 tools/stamp_assets.py`:
  it ends each CSS and JS link in `index.html` with a hash of the file, so returning visitors get changed files at once.
- Videos and posters load only when they come near the screen; a first visit downloads about 1 MB (the teaser and
  the page itself). Keep new clips H.264 with `+faststart`, as `tools/prepare_media.py` writes them.
- Fonts (Inter, JetBrains Mono) are served from `assets/fonts`, so the page makes no request to another site.
  Visitors download only the basic Latin files (about 70 KB); the extended files load only if the text needs them.
