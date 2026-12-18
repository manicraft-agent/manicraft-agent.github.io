// The two tool rows under the method diagram.
// 1. Hand pose placement: all 38 hand templates in a strip people scroll (window.TEMPLATES, tools/extract_templates.py).
// 2. Motion programs: the sewing box's third-attempt program, coloured as in the diagram, plays against its clip; the
//    line of the phase that is running lights up, and a phase bar follows the clip. The phase boundaries are read from
//    the clip's recorded lid progress (window.CLIPS): contact ends where the lid starts to move, manipulation ends
//    where it reaches its goal, and the supporting hand lets go at 73% of the goal.
(() => {
  "use strict";

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Strip of hand templates that people scroll themselves (trackpad, scrollbar, or drag with a mouse).

  const roll = document.querySelector("[data-roll]");
  const track = document.querySelector("[data-roll-track]");
  if (roll && track && window.TEMPLATES) {
    window.TEMPLATES.forEach((t) => {
      const f = el("figure", "roll__item");
      const img = el("img");
      img.loading = "lazy"; // before src: setting src first starts the download at once
      img.decoding = "async";
      img.alt = `${t.name} template`;
      img.src = t.file;
      img.draggable = false;
      f.append(img, el("figcaption", null, t.name));
      track.append(f);
    });
    let drag = null;
    roll.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      drag = { x: e.clientX, left: roll.scrollLeft };
      roll.classList.add("is-dragging");
    });
    addEventListener("pointermove", (e) => { if (drag) roll.scrollLeft = drag.left - (e.clientX - drag.x); });
    addEventListener("pointerup", () => { drag = null; roll.classList.remove("is-dragging"); });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Motion program against its clip.

  const prog = document.querySelector("[data-prog]");
  const series = window.CLIPS?.["5_attempts/3_sewing_box/3_test_SUPPORTING_HAND"]?.series;
  if (!prog || !series) return;
  const code = prog.querySelector("[data-prog-code]");
  const clip = prog.querySelector("[data-prog-clip]");
  const phasesEl = prog.querySelector("[data-prog-phases]");

  // TODO: replace with the agent's program, verbatim, from the run log (the values are placeholders, except the
  // support's release at 73% of the goal, which is from the run notes).
  const LINES = [
    { text: "reach(t=0.8)", phase: "reach" },
    { text: "contact(t=0.5)", phase: "contact" },
    { text: "support(until=0.73)", phase: "support" },
    { text: "follow(to=1.0, t=2.4)", phase: "manipulate" },
    { text: "release(\"open\")", phase: "release" },
  ];

  const TOKEN = /(#.*$)|("[^"]*")|(\b\d+(?:\.\d+)?\b)|(\b[a-z_]+(?=\())|(\b[a-z_]+(?==))|([(),=])/g;
  const KIND = ["c-com", "c-str", "c-num", "c-fn", "c-arg", "c-p"];
  const lineEls = LINES.map(({ text }) => {
    const line = el("span", "prog__line");
    let last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(text))) {
      if (m.index > last) line.append(text.slice(last, m.index));
      line.append(el("span", KIND[m.slice(1).findIndex((g) => g !== undefined)], m[0]));
      last = m.index + m[0].length;
    }
    if (last < text.length) line.append(text.slice(last));
    code.append(line, "\n");
    return line;
  });

  // Phase boundaries, in clip seconds, from the recorded progress.
  const end = series.at(-1)[0];
  const firstAt = (p) => (series.find(([, v]) => v >= p) || series.at(-1))[0];
  const tMove = firstAt(0.02), tSupport = firstAt(0.73), tGoal = firstAt(0.98);
  const tContact = Math.max(0.25, tMove - 0.6);
  const PHASES = [
    { name: "reach", from: 0, to: tContact },
    { name: "contact", from: tContact, to: tMove },
    { name: "manipulate", from: tMove, to: tGoal },
    { name: "release", from: tGoal, to: end },
  ];
  const SUPPORT = { from: tContact, to: tSupport };

  // The phase bar: one segment per phase, the supporting hand's span above it, and a playhead.
  const bar = el("div", "prog__bar");
  PHASES.forEach((p) => {
    const seg = el("div", "prog__seg");
    seg.style.flexGrow = (p.to - p.from).toFixed(3);
    seg.dataset.phase = p.name;
    seg.append(el("span", "prog__seg-fill"), el("span", "prog__seg-name", p.name));
    bar.append(seg);
  });
  const support = el("div", "prog__support");
  support.style.left = `${(SUPPORT.from / end) * 100}%`;
  support.style.width = `${((SUPPORT.to - SUPPORT.from) / end) * 100}%`;
  support.append(el("span", "prog__support-name", "support"));
  const head = el("div", "prog__head");
  phasesEl.append(support, bar, head);

  const show = (t) => {
    const active = new Set(PHASES.filter((p) => t >= p.from && t < p.to).map((p) => p.name));
    if (t >= SUPPORT.from && t < SUPPORT.to) active.add("support");
    lineEls.forEach((l, i) => l.classList.toggle("is-on", active.has(LINES[i].phase)));
    bar.querySelectorAll(".prog__seg").forEach((s) => s.classList.toggle("is-on", active.has(s.dataset.phase)));
    support.classList.toggle("is-on", active.has("support"));
    head.style.left = `${Math.min(100, (t / end) * 100)}%`;
  };
  show(0);

  let raf = 0;
  const loop = () => { show(clip.currentTime); raf = clip.paused ? 0 : requestAnimationFrame(loop); };
  clip.addEventListener("play", () => { if (!raf) raf = requestAnimationFrame(loop); });
  clip.addEventListener("seeked", () => show(clip.currentTime));
  clip.addEventListener("timeupdate", () => { if (!raf) show(clip.currentTime); });
  clip.loop = true;
  // The clip's file is set only when the row comes into view (or right away for reduced motion, which shows controls).
  const loadClip = () => {
    if (clip.dataset.poster && !clip.getAttribute("poster")) clip.poster = clip.dataset.poster;
    if (!clip.getAttribute("src") && clip.dataset.src) clip.src = clip.dataset.src;
  };
  if (reduceMotion) { clip.controls = true; clip.preload = "metadata"; loadClip(); }
  else {
    new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { loadClip(); clip.preload = "auto"; clip.play().catch(() => {}); }
      else clip.pause();
    }, { threshold: 0.4 }).observe(prog);
  }
})();
