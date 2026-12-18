// Manicraft's system diagram, animated step by step on the sewing box.
// Each step names the nodes that light up, the arrows whose dashes flow, and what the nodes show (pose, program,
// clip). render() draws any step from scratch, so jumping and pausing work anywhere. The Simulate node keeps a small
// chart with the progress curve of every run so far, from the recorded progress (window.CLIPS).
(() => {
  "use strict";

  const root = document.getElementById("loop");
  if (!root) return;
  const CLIPS = window.CLIPS || {};
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";

  const runs = {
    try1: { series: CLIPS["5_attempts/3_sewing_box/1_screening_TRIPOD"]?.series || [], text: "lid barely lifts", ok: false },
    try2: { series: CLIPS["5_attempts/3_sewing_box/2_screening_QUADPOD"]?.series || [], text: "box tips over", ok: false },
    try3: { series: CLIPS["5_attempts/3_sewing_box/3_test_SUPPORTING_HAND"]?.series || [], text: "lid opens", ok: true },
  };
  const finalOf = (r) => (runs[r].series.at(-1) || [0, 0])[1];
  const pct = (p) => `${Math.round(Math.max(0, p) * 100)}%`;
  const poseLabel = { tripod: "Tripod, right hand", quad: "Quadpod, left hand", sup: "+ supporting hand" };
  // Motion programs, written with the program fields of the supp. (Tab. "Fields of a motion program"): approach
  // (reaching), engage (contact), mode, duration and dwell (manipulation), release and retreat (release). The screening
  // program uses the harness's values (supp. "Screening"): three seconds of grasp-following, a 0.5 s dwell, 30 mm retreat.
  // TODO: the agent's values are placeholders; replace them with its program, verbatim, from the run log.
  const programs = {
    screen: { lines: ["# harness screening", "mode=\"grasp_following\"", "duration=3.0", "dwell=0.5", "retreat=30"],
              label: "Screening motion" },
    agent: { lines: ["approach=40", "engage=0.5", "mode=\"grasp_following\"", "duration=2.4", "release=\"open\""],
             label: "Agent's program" },
  };

  const steps = [
    { name: "Task", on: ["agent"], wires: [], hist: 1, clip: "try1", dur: 3800,
      cap: "The harness starts the history with the instruction, three rendered views of the box, contact candidates computed from the lid's geometry, and the hand templates." },

    { name: "Attempt 1, place", on: ["place"], wires: ["call-place"], hist: 1, pose: "tripod", clip: "try1", dur: 3200,
      cap: "After writing an interaction plan, the agent calls hand pose placement: a tripod grasp on the lid's front edge with the right hand. A supporting hand is already on the box." },
    { name: "Attempt 1, program", on: ["program"], wires: ["call-place", "p2p"], hist: 1, pose: "tripod", code: "screen", typing: true, clip: "try1", dur: 3200,
      cap: "Within the same call, the harness screens the pose with a three-second joint-axis motion, which moves the hand rigidly with the lid." },
    { name: "Attempt 1, screen", on: ["sim"], wires: ["call-place", "p2p", "p2s"], hist: 1, pose: "tripod", code: "screen", clip: "try1", play: true,
      cap: "The harness simulates the screening motion. The agent has made one call: hand pose placement." },
    { name: "Attempt 1, report", on: ["agent"], wires: ["report"], hist: 2, pose: "tripod", code: "screen", clip: "try1", end: true, dur: 3600,
      cap: "The lid barely lifts. The report gives the progress after contact, during manipulation and after release, with the base motion and the contact forces." },

    { name: "Attempt 2, place", on: ["place"], wires: ["call-place"], hist: 2, pose: "quad", clip: "try2", dur: 3000,
      cap: "A new hand pose: a quadpod with the left hand alone." },
    { name: "Attempt 2, program", on: ["program"], wires: ["call-place", "p2p"], hist: 2, pose: "quad", code: "screen", typing: true, clip: "try2", dur: 3000,
      cap: "Within the call, the harness screens the new pose with the same joint-axis motion." },
    { name: "Attempt 2, screen", on: ["sim"], wires: ["call-place", "p2p", "p2s"], hist: 2, pose: "quad", code: "screen", clip: "try2", play: true,
      cap: "The harness simulates the screening motion." },
    { name: "Attempt 2, report", on: ["agent"], wires: ["report"], hist: 3, pose: "quad", code: "screen", clip: "try2", end: true, dur: 3800,
      cap: "The lid rises to 82%, but the box tips over with it. Base motion in the report suggests a firmer hold on the box's body." },

    { name: "Attempt 3, place", on: ["place"], wires: ["call-place"], hist: 3, pose: "sup", clip: "try3", dur: 3000,
      cap: "The agent adds a supporting hand on the box's side." },
    { name: "Attempt 3, program", on: ["program"], wires: ["call-program"], hist: 3, pose: "sup", code: "agent", typing: true, clip: "try3", dur: 3600,
      cap: "Now the agent calls motion programs itself and writes a program for the two hands." },
    { name: "Attempt 3, test", on: ["sim"], wires: ["call-sim"], hist: 3, pose: "sup", code: "agent", clip: "try3", play: true,
      cap: "It calls simulation feedback to test the program." },
    { name: "Attempt 3, report", on: ["agent"], wires: ["report"], hist: 4, pose: "sup", code: "agent", clip: "try3", end: true, dur: 3200,
      cap: "The lid opens fully. The program meets the success rule, so the agent stops." },

    { name: "Episode", on: ["episode"], wires: ["out"], hist: 4, pose: "sup", code: "agent", clip: "try3", end: true, episode: true, hold: 3200,
      cap: "The simulation of this program is kept as the task's episode." },
  ];
  const segFirst = [0, 1, 5, 9, 13];
  const segOf = (i) => segFirst.filter((f) => f <= i).length - 1;
  const playIndex = Object.fromEntries(steps.map((s, i) => [s.play ? s.clip : null, i]).filter(([k]) => k));

  const nodes = Object.fromEntries($$("[data-node]").map((n) => [n.dataset.node, n]));
  const wires = Object.fromEntries($$("[data-wire]").map((n) => [n.dataset.wire, n]));
  const tags = Object.fromEntries($$("[data-wire-tag]").map((n) => [n.dataset.wireTag, n]));
  const hist = $$("[data-h]");
  const poses = $$("[data-pose]");
  const codeLines = $$("[data-code]");
  const label = Object.fromEntries($$("[data-label]").map((n) => [n.dataset.label, n]));
  const bar = $("[data-bar]");
  const chart = $("[data-chart]");
  const clips = Object.fromEntries($$("video[data-clip]").map((v) => [v.dataset.clip, v]));
  const caption = $("[data-caption]");
  const playBtn = $("[data-play]");
  const scrub = $("[data-scrub]");
  const readout = $("[data-readout]");
  const segBtns = $$("[data-seg]");

  // ---------------------------------------------------------------------------------------------------------------
  // Helpers

  const setText = (node, html) => { node.innerHTML = html; };
  const outcome = (r) => {
    const o = runs[r];
    return `<tspan class="${o.ok ? "t-pass" : "t-fail"}">${pct(finalOf(r))}</tspan>  ${o.text}`;
  };
  const progressAt = (s, t) => {
    if (!s.length) return 0;
    if (t <= s[0][0]) return s[0][1];
    for (let i = 1; i < s.length; i++) {
      if (s[i][0] >= t) {
        const [t0, p0] = s[i - 1], [t1, p1] = s[i];
        return p0 + (p1 - p0) * ((t - t0) / (t1 - t0 || 1));
      }
    }
    return s.at(-1)[1];
  };
  const setBar = (p, state) => {
    bar.setAttribute("width", (262 * Math.min(1, Math.max(0, p))).toFixed(1));
    bar.classList.toggle("is-fail", state === "fail");
    bar.classList.toggle("is-pass", state === "pass");
  };
  // Code is typed character by character and coloured like an editor: function names, values, arguments.
  const TOKEN = /(#.*$)|("[^"]*")|(\b\d+(?:\.\d+)?\b)|(\b[a-z_]+(?=\())|(\b[a-z_]+(?==))|([(),=])/g;
  const KIND = ["c-com", "c-str", "c-num", "c-fn", "c-fn", "c-p"];
  const tokens = (line) => {
    const out = [];
    let last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(line))) {
      if (m.index > last) out.push([line.slice(last, m.index), ""]);
      out.push([m[0], KIND[m.slice(1).findIndex((g) => g !== undefined)]]);
      last = m.index + m[0].length;
    }
    if (last < line.length) out.push([line.slice(last), ""]);
    return out;
  };
  const setCode = (key, frac = 1) => {
    codeLines.forEach((l) => { l.textContent = ""; });
    if (!key) { label.program.textContent = ""; return; }
    const lines = programs[key].lines;
    let left = Math.round(lines.join("").length * frac);
    lines.forEach((line, i) => {
      const node = codeLines[i];
      if (!node) return;
      let room = Math.max(0, Math.min(line.length, left));
      left -= line.length;
      for (const [text, cls] of tokens(line)) {
        if (room <= 0) break;
        const span = document.createElementNS(NS, "tspan");
        if (cls) span.setAttribute("class", cls);
        span.textContent = text.slice(0, room);
        node.append(span);
        room -= text.length;
      }
    });
    label.program.textContent = programs[key].label;
  };

  // The chart inside the Simulate column: plot x 614-816, y 624-700; value labels to the right of the curves.
  const CX0 = 614, CX1 = 816, CY0 = 700, CY1 = 624;
  const cx = (u) => CX0 + u * (CX1 - CX0);
  const cy = (p) => CY0 - (Math.max(0, Math.min(p, 1.05)) / 1.05) * (CY0 - CY1);
  function buildChart() {
    const add = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      chart.append(n);
      return n;
    };
    add("line", { class: "chart__axis", x1: CX0, x2: CX1, y1: cy(0), y2: cy(0) });
    add("line", { class: "chart__axis", x1: CX0, x2: CX1, y1: cy(1), y2: cy(1) });
    add("line", { class: "chart__goal", x1: CX0, x2: CX1, y1: cy(0.9), y2: cy(0.9) });
    for (const r of Object.keys(runs)) {
      const color = runs[r].ok ? "#45d17a" : "#ff6b61";
      runs[r].curve = add("path", { class: "chart__curve", stroke: color, d: "" });
      runs[r].end = add("text", { class: "chart__end", fill: color, x: CX1 + 10, y: 0, opacity: 0 });
    }
  }
  function curve(r, upTo) {
    const s = runs[r].series;
    if (!s.length) return "";
    const tEnd = s.at(-1)[0];
    const pts = s.filter(([t]) => t <= upTo);
    if (upTo < tEnd) pts.push([upTo, progressAt(s, upTo)]);
    return pts.map(([t, p], i) => `${i ? "L" : "M"}${cx(t / tEnd).toFixed(1)} ${cy(p).toFixed(1)}`).join("");
  }
  function drawChart(done, live, t) {
    chart.classList.toggle("has-curves", done.length > 0 || !!live);
    const latest = live || done.at(-1);
    const shown = [];
    for (const r of Object.keys(runs)) {
      const o = runs[r];
      const isDone = done.includes(r), isLive = live === r;
      o.curve.setAttribute("d", isDone ? curve(r, Infinity) : isLive ? curve(r, t) : "");
      o.curve.classList.toggle("is-live", isLive);
      o.curve.classList.toggle("is-old", r !== latest);
      o.end.setAttribute("opacity", isDone ? (r === latest ? 1 : 0.55) : 0);
      if (isDone) { o.end.textContent = pct(finalOf(r)); o.end.setAttribute("y", (cy(finalOf(r)) + 6).toFixed(1)); shown.push(o); }
    }
    // Value labels that would overlap are pushed apart.
    shown.sort((a, b) => +a.end.getAttribute("y") - +b.end.getAttribute("y"));
    for (let i = 1; i < shown.length; i++) {
      const prev = +shown[i - 1].end.getAttribute("y"), cur = +shown[i].end.getAttribute("y");
      if (cur - prev < 20) shown[i].end.setAttribute("y", (prev + 20).toFixed(1));
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Media

  let loaded = false;
  const loadAll = () => {
    if (loaded) return;
    loaded = true;
    Object.values(clips).forEach((v) => { v.src = v.dataset.src; v.preload = "auto"; v.load(); });
  };
  const seek = (v, toEnd) => {
    const go = () => { v.currentTime = toEnd ? Math.max(0, v.duration - 0.05) : 0; };
    if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Drawing a step

  function render(i) {
    const s = steps[i];
    root.classList.add("has-focus");
    Object.entries(nodes).forEach(([k, n]) => n.classList.toggle("is-on", s.on.includes(k)));
    Object.entries(wires).forEach(([k, w]) => {
      const on = s.wires.includes(k);
      w.classList.toggle("is-on", on);
      const mk = { "call-place": "mk-place", "call-program": "mk-program", "call-sim": "mk-sim" }[k] || "mk-light";
      w.querySelector(".wire__base").setAttribute("marker-end", `url(#${on ? mk : "mk-dim"})`);
    });
    Object.entries(tags).forEach(([k, t]) => t.classList.toggle("is-on", s.wires.includes(k)));
    hist.forEach((h) => {
      const n = +h.dataset.h;
      h.classList.toggle("is-shown", n < s.hist);
      h.classList.toggle("is-new", n === s.hist - 1 && s.wires.includes("report"));
    });
    poses.forEach((p) => p.classList.toggle("is-shown", p.dataset.pose === s.pose));
    label.place.textContent = poseLabel[s.pose] || "";
    setCode(s.code, s.typing ? 0 : 1);

    // Each tool shows something only once its step has produced it: the simulation from the moment it runs (after
    // the motion program), the episode only at the end.
    const ran = !!(s.play || s.end);
    nodes.sim.classList.toggle("has-run", ran);
    for (const [k, v] of Object.entries(clips)) {
      v.pause();
      if (k === "episode") {
        v.classList.toggle("is-shown", !!s.episode);
        v.classList.remove("is-dim");
        seek(v, false);
        continue;
      }
      v.classList.toggle("is-shown", ran && k === s.clip);
      v.classList.toggle("is-dim", !s.on.includes("sim"));
      if (k === s.clip) seek(v, !!s.end);
    }
    if (s.end) {
      setBar(finalOf(s.clip), runs[s.clip].ok ? "pass" : "fail");
      setText(label.sim, outcome(s.clip));
    } else {
      setBar(0);
      label.sim.textContent = "";
    }
    label.episode.textContent = "";
    drawChart(Object.keys(runs).filter((r) => i > playIndex[r]), null, 0);
    caption.textContent = s.cap;
    if (window.noOrphans) window.noOrphans(caption);
    readout.textContent = s.name;
    segBtns.forEach((b) => {
      if (+b.dataset.seg === segOf(i)) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Playback

  let idx = 0, playing = !reduceMotion, visible = false, elapsed = 0, mediaDone = false, last = 0, raf = 0;
  const running = () => playing && visible;
  const activeVideo = () => {
    const s = steps[idx];
    return s.episode ? clips.episode : s.play ? clips[s.clip] : null;
  };

  function enter(i) {
    idx = i; elapsed = 0; mediaDone = false; last = 0;
    render(i);
    const v = activeVideo();
    if (v) { seek(v, false); if (running()) v.play().catch(() => {}); }
    setFill(0);
  }
  // The slider has five equal parts (task, three attempts, episode); each fills as its steps play.
  const segCount = segFirst.length;
  const stepsIn = (seg) => (segFirst[seg + 1] ?? steps.length) - segFirst[seg];
  function position(i, p) {
    const seg = segOf(i);
    return (seg + (i - segFirst[seg] + Math.min(1, Math.max(0, p))) / stepsIn(seg)) / segCount;
  }
  function setFill(p) {
    const f = position(idx, p);
    scrub.style.setProperty("--fill", f.toFixed(4));
    scrub.setAttribute("aria-valuenow", Math.round(f * 100));
    scrub.setAttribute("aria-valuetext", steps[idx].name);
  }

  function tick(now) {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min(400, now - last) : 0;   // capped, so a stalled tab does not skip steps
    last = now;
    const s = steps[idx];
    const v = activeVideo();
    let p = 1;
    if (v && !mediaDone) {
      const d = v.duration || 0;
      p = d ? v.currentTime / d : 0;
      if (!s.episode) {
        const prog = progressAt(runs[s.clip].series, v.currentTime);
        setBar(prog);
        label.sim.textContent = pct(prog);
        drawChart(Object.keys(runs).filter((r) => idx > playIndex[r]), s.clip, v.currentTime);
      }
      if (v.ended || (d && v.currentTime >= d - 0.04)) {
        mediaDone = true;
        if (!s.episode) {
          setBar(finalOf(s.clip), runs[s.clip].ok ? "pass" : "fail");
          setText(label.sim, outcome(s.clip));
          drawChart(Object.keys(runs).filter((r) => idx >= playIndex[r]), null, 0);
        } else {
          setText(label.episode, `Full episode, <tspan class="t-pass">100%</tspan>`);
        }
      } else if (v.paused) {
        v.play().catch(() => {});
      }
    } else if (s.dur) {
      elapsed += dt;
      p = elapsed / s.dur;
      if (s.typing) setCode(s.code, Math.min(1, p * 1.3));
    }
    if (mediaDone && s.hold) elapsed += dt;
    setFill(s.dur ? p : mediaDone ? 1 : p);
    const done = s.dur ? p >= 1 : mediaDone && (!s.hold || elapsed >= s.hold);
    if (done) enter((idx + 1) % steps.length);
    raf = requestAnimationFrame(tick);
  }

  function resume() {
    if (!running()) return;
    loadAll();
    const v = activeVideo();
    if (v && !mediaDone) v.play().catch(() => {});
    last = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function halt() {
    const v = activeVideo();
    if (v) v.pause();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function setPlaying(on) {
    playing = on;
    root.classList.toggle("is-paused", !on);
    playBtn.setAttribute("aria-label", on ? "Pause" : "Play");
    if (on) resume(); else halt();
  }

  playBtn.addEventListener("click", () => setPlaying(!playing));
  segBtns.forEach((b) => b.addEventListener("click", () => {
    loadAll(); halt(); enter(segFirst[+b.dataset.seg]); setPlaying(true);
  }));

  // Dragging the slider moves through the run: to the step under the pointer, and within it (clip time or elapsed).
  function seekTo(f) {
    f = Math.min(0.9999, Math.max(0, f));
    const seg = Math.min(segCount - 1, Math.floor(f * segCount));
    const within = f * segCount - seg;
    const k = Math.min(stepsIn(seg) - 1, Math.floor(within * stepsIn(seg)));
    const i = segFirst[seg] + k;
    const p = within * stepsIn(seg) - k;
    if (i !== idx) { idx = i; elapsed = 0; mediaDone = false; render(i); }
    const s = steps[i];
    const v = activeVideo();
    if (v) {
      loadAll();
      const apply = () => {
        v.currentTime = p * (v.duration || 0);
        mediaDone = false;
        if (!s.episode) {
          const prog = progressAt(runs[s.clip].series, v.currentTime);
          setBar(prog);
          label.sim.textContent = pct(prog);
          drawChart(Object.keys(runs).filter((r) => i > playIndex[r]), s.clip, v.currentTime);
        }
      };
      if (v.readyState >= 1) apply(); else v.addEventListener("loadedmetadata", apply, { once: true });
    } else if (s.dur) {
      elapsed = p * s.dur;
      if (s.typing) setCode(s.code, Math.min(1, p * 1.3));
    }
    setFill(p);
  }
  let dragging = false, wasPlaying = false;
  const fromPointer = (e) => { const r = scrub.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  scrub.addEventListener("pointerdown", (e) => {
    dragging = true; wasPlaying = playing;
    try { scrub.setPointerCapture(e.pointerId); } catch { /* a pointer that cannot be captured still scrubs */ }
    setPlaying(false);
    seekTo(fromPointer(e));
  });
  scrub.addEventListener("pointermove", (e) => { if (dragging) seekTo(fromPointer(e)); });
  const endDrag = () => { if (!dragging) return; dragging = false; if (wasPlaying) setPlaying(true); };
  scrub.addEventListener("pointerup", endDrag);
  scrub.addEventListener("pointercancel", endDrag);
  scrub.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    loadAll(); halt(); enter((idx + d + steps.length) % steps.length); if (playing) resume();
  });

  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) loadAll(); }, { rootMargin: "600px 0px" }).observe(root);
  new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    if (visible) resume(); else halt();
  }, { threshold: 0.3 }).observe(root);

  // Name tags fit their text; the flow between tools runs along the heading row, from the end of one title to the
  // next tool's marker. Both need the real text widths, so they wait for the fonts.
  function fitTags() {
    $$("[data-tag]").forEach((g) => {
      const r = g.querySelector("rect"), tx = g.querySelector("text");
      const pad = +tx.getAttribute("x") - +r.getAttribute("x");
      r.setAttribute("width", (tx.getComputedTextLength() + 2 * pad).toFixed(1));
    });
  }
  function layoutPipeline() {
    [["p2p", "place", "program"], ["p2s", "program", "sim"], ["out", "sim", "episode"]].forEach(([k, from, to]) => {
      const title = nodes[from].querySelector(".tool__title, .node__title");
      const mark = nodes[to].querySelector(".mark");
      const x0 = +title.getAttribute("x") + title.getComputedTextLength() + 16;
      const x1 = +mark.getAttribute("x") - 14;
      const y = +mark.getAttribute("y") + +mark.getAttribute("height") / 2;
      wires[k].querySelectorAll("path").forEach((p) => p.setAttribute("d", `M${x0.toFixed(1)} ${y} H${x1.toFixed(1)}`));
    });
  }
  const relayout = () => { fitTags(); layoutPipeline(); };
  relayout();
  // The web fonts load without blocking the page, so measure again whenever one arrives (and once all are in).
  if (document.fonts) {
    document.fonts.addEventListener("loadingdone", relayout);
    document.fonts.ready.then(relayout);
  }

  buildChart();
  if (reduceMotion) {
    // Start on the finished state: every report, every curve, the episode.
    idx = steps.length - 1;
    render(idx);
    drawChart(Object.keys(runs), null, 0);
    setText(label.episode, `Full episode, <tspan class="t-pass">100%</tspan>`);
    setPlaying(false);
  } else {
    setPlaying(true);
    enter(0);
  }
})();
