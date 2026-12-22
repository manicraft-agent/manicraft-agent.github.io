"""Convert the supplementary-video clips into web files for the project page.

Reads the v9.1 dark clip package and its index.csv, writes H.264 MP4s (no audio, fast start) and a JPEG still for
each clip under assets/media/, and writes assets/js/clips.js with each clip's instruction, label and outcome.

Usage: python3 tools/prepare_media.py <clips folder> [--teaser=<file>] [--force]
  <clips folder> is the dark clip package of the supplementary video (the folder that holds index.csv).
  --teaser=<file> is the hero teaser rendered at 3840x1764. It replaces the package's 1_intro/showroom.mp4, and a
  3840-wide copy is written as well, for screens that would stretch the 1920-wide one.
A file is rebuilt when it is missing, when its source is newer, or with --force.
"""
import csv
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
if len(ARGS) != 1:
    sys.exit(__doc__)
CLIPS = Path(ARGS[0]).expanduser().resolve()
OUT = ROOT / "assets/media"
FORCE = "--force" in sys.argv
TEASER = next((Path(a.split("=", 1)[1]).expanduser().resolve() for a in sys.argv if a.startswith("--teaser=")), None)

# Output width and quality for each section (crf: lower is better quality, larger file).
SECTIONS = {
    "1_intro": dict(width=1920, crf=22),
    "2_dataset": dict(width=960, crf=26),
    "3_diverse": dict(width=720, crf=26),
    "4_benchmark": dict(width=640, crf=25),
    "5_attempts": dict(width=960, crf=26),
    "6_failures": dict(width=960, crf=26),
}


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    return float(out)


def fresh(src, dst):
    return dst.exists() and not FORCE and dst.stat().st_mtime >= src.stat().st_mtime


def encode(src, dst, width, crf):
    if fresh(src, dst):
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    run([
        "ffmpeg", "-y", "-v", "error", "-i", str(src), "-an",
        "-vf", f"scale='min({width},iw)':-2:flags=lanczos",
        "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(dst),
    ])


def still(src, dst, width, at):
    if fresh(src, dst):
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    args = ["ffmpeg", "-y", "-v", "error"]
    if src.suffix == ".mp4":
        args += ["-ss", f"{at:.2f}"]
    args += ["-i", str(src), "-frames:v", "1", "-vf", f"scale='min({width},iw)':-2:flags=lanczos", "-q:v", "3",
             str(dst)]
    run(args)


def sentence_case(label):
    """'TRIPOD (right hand)' -> 'Tripod (right hand)'; '(a3) w-o simulation' -> '(a3) w/o simulation'."""
    label = label.replace("w-o ", "w/o ")
    if not any(c.isupper() for c in label[1:]) or label.startswith("("):
        return label
    head, sep, tail = label.partition(" (")
    head = head.lower()
    for i, c in enumerate(head):
        if c.isalpha():
            head = head[:i] + c.upper() + head[i + 1:]
            break
    return head + sep + tail


def series(path, points=90):
    """The part's progress over the clip, downsampled, as [[seconds, progress], ...]."""
    rows = list(csv.DictReader(open(path)))
    step = max(1, len(rows) // points)
    picked = rows[::step] + ([rows[-1]] if (len(rows) - 1) % step else [])
    return [[round(float(r["seconds"]), 3), round(float(r["progress"]), 4)] for r in picked]


def main():
    rows = list(csv.DictReader(open(CLIPS / "index.csv")))
    notes = {r["file"]: r["what_changed"] for r in csv.DictReader(open(CLIPS / "5_attempts/attempt_notes.csv"))}
    clips = {}
    for r in rows:
        rel = Path(r["file"])
        section = rel.parts[0]
        spec = SECTIONS[section]
        src = TEASER if section == "1_intro" and TEASER else CLIPS / rel
        stem = OUT / rel.with_suffix("")
        entry = {
            "label": sentence_case(r["label"]),
            "instruction": r["instruction"],
            "progress": float(r["final_progress"]) if r["final_progress"] else None,
            "verdict": r["verdict"] or None,
            "speed": r["playback_speed"],
            "poster": str(stem.with_suffix(".jpg").relative_to(ROOT)),
        }
        if src.suffix == ".mp4":
            encode(src, stem.with_suffix(".mp4"), spec["width"], spec["crf"])
            if src == TEASER:
                encode(src, stem.with_name(stem.name + "_3840.mp4"), 3840, spec["crf"])
            # The still for each clip: late in the motion, where the part has moved.
            still(src, stem.with_suffix(".jpg"), spec["width"], duration(src) * 0.62)
            entry["src"] = str(stem.with_suffix(".mp4").relative_to(ROOT))
        else:
            still(src, stem.with_suffix(".jpg"), spec["width"], 0)
            entry["src"] = None
        if r["file"] in notes:
            entry["note"] = notes[r["file"]].replace(" %", "%")
        progress_csv = src.with_suffix(".progress.csv")
        if section == "5_attempts" and progress_csv.exists():
            entry["series"] = series(progress_csv)
        clips[str(rel.with_suffix(""))] = entry
        print("ok", rel)

    # The hero still is the first frame, so the page shows the scene before the video starts.
    still(TEASER or CLIPS / "1_intro/showroom.mp4", OUT / "1_intro/showroom_first.jpg", 1920, 0)

    # The narrated video is linked on YouTube from the hero, not hosted here.

    js = ROOT / "assets/js/clips.js"
    js.parent.mkdir(parents=True, exist_ok=True)
    js.write_text("// Written by tools/prepare_media.py from the supplementary clip index. Do not edit by hand.\n"
                  "window.CLIPS = " + json.dumps(clips, indent=1) + ";\n")
    print(f"{len(clips)} clips -> {js.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
