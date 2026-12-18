// Manicraft project page: galleries built from window.CLIPS (assets/js/clips.js), the results table, the progress
// chart and small behaviours. No dependencies.
(() => {
  "use strict";

  // Links that are not public yet stay greyed out. Fill these in when they exist.
  const LINKS = { pdf: "", arxiv: "", code: "", video: "" };

  const CLIPS = window.CLIPS || {};

  // No paragraph ends on a line of one or two words: the last words are tied together with non-breaking spaces
  // (three words if they are short enough, otherwise two). Used here and by loop.js for the step sentences.
  const noOrphans = (node) => {
    const texts = [];
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode);
    const words = texts.map((n) => n.nodeValue).join("").trim().split(/\s+/);
    if (words.length < 4) return;
    // Spaces to tie, counted from the end and across inline elements (links, emphasis): two for three short words.
    let need = words.slice(-3).join(" ").length <= 34 ? 2 : 1;
    let started = false;
    for (let i = texts.length - 1; i >= 0 && need > 0; i--) {
      const chars = [...texts[i].nodeValue];
      for (let j = chars.length - 1; j >= 0 && need > 0; j--) {
        if (/\s/.test(chars[j])) {
          if (started && chars[j] !== "\u00a0") { chars[j] = "\u00a0"; need--; }
        } else started = true;
      }
      texts[i].nodeValue = chars.join("");
    }
  };
  window.noOrphans = noOrphans;
  const ORPHAN_TARGETS = ".prose p, .intro, .note, .caption, .clip__text, .panel__lede, .tool__text p, .refs li, .sysfig__caption";
  const fixOrphans = () => document.querySelectorAll(ORPHAN_TARGETS).forEach(noOrphans);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const pct = (p) => `${Math.round(p * 100)}%`.replace("-", "−");
  const keys = (prefix) => Object.keys(CLIPS).filter((k) => k.startsWith(prefix)).sort();

  // ---------------------------------------------------------------------------------------------------------------
  // Links

  // The top bar carries a compact copy of the hero's buttons; it appears once the hero's own buttons have scrolled
  // out of view (and before the links are filled in below, so both copies get them).
  const heroActions = document.querySelector(".hero .actions");
  const navActions = document.querySelector("[data-nav-actions]");
  if (heroActions && navActions) {
    heroActions.querySelectorAll("a").forEach((a) => {
      const c = a.cloneNode(true);
      c.classList.add("button--nav");
      c.tabIndex = -1;
      navActions.append(c);
    });
    const setShown = (on) => {
      navActions.classList.toggle("is-shown", on);
      navActions.setAttribute("aria-hidden", on ? "false" : "true");
      navActions.querySelectorAll("a").forEach((a) => { a.tabIndex = on ? 0 : -1; });
    };
    new IntersectionObserver((es) => {
      const e = es[0];
      // Shown only once the hero's buttons are above the screen, not before the hero has been reached.
      setShown(!e.isIntersecting && e.boundingClientRect.top < 0);
    }, { rootMargin: "-56px 0px 0px 0px" }).observe(document.querySelector(".hero"));
  }

  document.querySelectorAll("[data-link]").forEach((a) => {
    const url = LINKS[a.dataset.link];
    if (url) {
      a.href = url;
      a.classList.remove("is-pending");
      a.removeAttribute("aria-disabled");
    } else {
      a.append(el("span", "visually-hidden", " (link coming soon)"));
    }
  });

  // ---------------------------------------------------------------------------------------------------------------
  // Videos load when they come into view and play only while visible (and while their tab is shown).

  const inActivePanel = (v) => {
    const p = v.closest(".panel");
    return !p || p.classList.contains("is-active");
  };
  // Posters also wait: each is fetched once its gallery is within about a screen and a half, so a first visit
  // downloads only the teaser and what is near it. A gallery's posters come together, including the clips of a
  // swipeable row that are still off to the side.
  const showPoster = (v) => { if (v.dataset.poster && !v.getAttribute("poster")) v.poster = v.dataset.poster; };
  const posterWatcher = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const group = e.target.closest(".grid, .sysfig, .prog") || e.target;
      group.querySelectorAll("video[data-poster]").forEach((v) => { showPoster(v); posterWatcher.unobserve(v); });
      showPoster(e.target);
      posterWatcher.unobserve(e.target);
    }
  }, { rootMargin: "1200px 0px" });
  const lazyPoster = (v) => posterWatcher.observe(v);
  document.querySelectorAll("video[data-poster]").forEach(lazyPoster);

  const load = (v) => {
    showPoster(v);
    if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src;
  };
  const visible = new Set();
  const play = (v) => {
    if (!inActivePanel(v)) return;
    load(v);
    if (v.dataset.sequence || reduceMotion) return;
    v.play().catch(() => {});
  };
  const watcher = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { visible.add(e.target); play(e.target); }
      else { visible.delete(e.target); if (!e.target.dataset.sequence) e.target.pause(); }
    }
  }, { threshold: 0.2 });

  const hero = document.querySelector("[data-hero]");
  if (hero) {
    if (reduceMotion) hero.controls = true;
    else watcher.observe(hero);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Hero, as on Articraft: over the first half screen of scrolling the title comes in from blur and the teaser behind
  // it blurs and darkens to near black; then both stay pinned until the hero scrolls away. Everything follows the
  // scroll position, so scrolling back up reverses it.

  const heroTrack = document.querySelector(".hero__track");
  const heroSticky = document.querySelector(".hero__sticky");
  const heroBlock = document.querySelector("[data-hero-block]");
  const heroCap = document.querySelector("[data-hero-cap]");
  if (heroTrack && heroSticky && heroBlock) {
    const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    let queued = false;
    const update = () => {
      queued = false;
      const p = smooth(-heroTrack.getBoundingClientRect().top / (innerHeight * 0.55));
      heroBlock.style.opacity = p.toFixed(3);
      heroBlock.style.filter = p > 0.995 ? "none" : `blur(${((1 - p) * 16).toFixed(1)}px)`;
      heroBlock.style.transform = reduceMotion ? "none" : `translateY(${((1 - p) * 48).toFixed(1)}px)`;
      heroBlock.style.pointerEvents = p > 0.6 ? "" : "none";
      heroBlock.style.visibility = p > 0.01 ? "visible" : "hidden";
      heroSticky.style.setProperty("--blur", (p * 10).toFixed(2));
      heroSticky.style.setProperty("--veil", (p * 0.82).toFixed(3));
      if (heroCap) heroCap.style.opacity = Math.max(0, 1 - p * 2.2).toFixed(3);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    update();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // One clip with its caption.

  function clip(key, o = {}) {
    const c = CLIPS[key];
    const fig = el("figure", "clip" + (o.big ? " clip--big" : "") + (o.ours ? " clip--ours" : "") + (o.sequence ? " clip--stacked" : ""));
    const media = el("div", "clip__media");
    media.style.aspectRatio = o.aspect || "16 / 9";
    if (c.src) {
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.loop = !o.sequence;
      v.preload = "none";
      v.dataset.poster = c.poster;
      v.dataset.src = c.src;
      if (o.sequence) v.dataset.sequence = "1";
      if (reduceMotion) v.controls = true;
      v.setAttribute("aria-label", o.alt || c.instruction || c.label);
      media.append(v);
      watcher.observe(v);
      lazyPoster(v);
    } else {
      const img = el("img");
      img.loading = "lazy"; // before src: setting src first starts the download at once
      img.alt = o.alt || c.label;
      img.src = c.poster;
      media.append(img);
      if (c.verdict) media.append(el("div", "clip__stamp", c.verdict[0].toUpperCase() + c.verdict.slice(1)));
    }
    fig.append(media);

    const cap = el("figcaption");
    const row = el("div", "clip__cap");
    const label = el("span", "clip__label" + (o.ours ? " is-ours" : "") + (o.instr ? " instr" : ""), o.label ?? c.label);
    row.append(label);
    if (o.outcome && c.verdict && c.progress != null) {
      const ok = c.verdict === "success";
      const out = el("span", `clip__outcome ${ok ? "is-success" : "is-failure"}`,
        `${pct(c.progress)}, ${ok ? "success" : "failure"}`);
      if (o.sequence && !reduceMotion) out.classList.add("is-waiting");
      row.append(out);
    }
    cap.append(row);
    if (o.text) cap.append(el("p", "clip__text", o.text));
    fig.append(cap);
    return fig;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Tabs: a segmented control over panels that share one grid cell, so the page never moves when switching.

  function tabbed(root, items, onShow) {
    const name = root.dataset.gallery;
    const bar = el("div", "tabs");
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", root.dataset.label || "Examples");
    const panels = el("div", "panels");
    const tabs = items.map((it, i) => {
      const t = el("button", "tab", it.tab);
      t.type = "button";
      t.id = `${name}-tab-${i}`;
      t.setAttribute("role", "tab");
      t.setAttribute("aria-controls", `${name}-panel-${i}`);
      const p = el("div", "panel");
      p.id = `${name}-panel-${i}`;
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", t.id);
      if (it.lede) {
        const lede = el("p", "panel__lede");
        lede.innerHTML = it.lede;
        p.append(lede);
      }
      p.append(it.body);
      panels.append(p);
      bar.append(t);
      t.addEventListener("click", () => select(i));
      t.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { e.preventDefault(); const j = (i + d + items.length) % items.length; select(j); tabs[j].focus(); }
      });
      return t;
    });
    let current = -1;
    function select(i) {
      if (i === current) return;
      [...panels.children].forEach((p, j) => {
        const on = j === i;
        p.classList.toggle("is-active", on);
        p.inert = !on;
        tabs[j].setAttribute("aria-selected", on ? "true" : "false");
        tabs[j].tabIndex = on ? 0 : -1;
        p.querySelectorAll("video").forEach((v) => {
          if (on) { if (visible.has(v)) play(v); } else v.pause();
        });
      });
      current = i;
      if (onShow) onShow(panels.children[i], i);
    }
    root.append(bar, panels);
    select(0);
    return { select, panels };
  }

  const grid = (n) => el("div", `grid grid--${n}`);
  // Task instructions are set as in the supplementary video: a small label, then the instruction in Times italic.
  const lede = (instruction, extra) =>
    `<span class="instr-label">Instruction</span> <span class="instr">${instruction}</span>${extra ? `<span class="panel__extra">${extra}</span>` : ""}`;

  // ---------------------------------------------------------------------------------------------------------------
  // Dataset: four episodes per interaction type.

  const datasetRoot = document.querySelector('[data-gallery="dataset"]');
  if (datasetRoot) {
    const groups = [
      ["Translate", "2_dataset/grid1_"],
      ["Rotate", "2_dataset/grid2_"],
      ["Knobs and handles", "2_dataset/grid3_"],
      ["Press", "2_dataset/grid4_"],
      ["Hinge", "2_dataset/grid5_"],
      ["Two hands", "2_dataset/grid6_"],
    ];
    datasetRoot.dataset.label = "Interaction type";
    tabbed(datasetRoot, groups.map(([tab, prefix]) => {
      const g = grid(4);
      keys(prefix).forEach((k) => g.append(clip(k, { aspect: "960 / 504", label: CLIPS[k].instruction, instr: true })));
      return { tab, body: g };
    }));
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Diverse episodes of one task: five runs with different templates.

  const diverseRoot = document.querySelector('[data-gallery="diverse"]');
  if (diverseRoot) {
    const tasks = [
      ["Bicycle crank", "3_diverse/task1_"],
      ["Spinning top", "3_diverse/task2_", "The four tripod runs approach the top from the right, the left, the front and the back."],
      ["Microscope", "3_diverse/task3_"],
      ["Tower fan", "3_diverse/task4_"],
    ];
    diverseRoot.dataset.label = "Task";
    tabbed(diverseRoot, tasks.map(([tab, prefix, note]) => {
      const ks = keys(prefix);
      const g = grid(5);
      ks.forEach((k) => {
        const hand = k.endsWith("_left") ? "left hand" : "right hand";
        g.append(clip(k, { aspect: "1 / 1", label: CLIPS[k].label, text: hand }));
      });
      return { tab, body: g, lede: lede(CLIPS[ks[0]].instruction, note) };
    }));
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Benchmark: each task with the ablations first and Manicraft last.

  const benchRoot = document.querySelector('[data-gallery="benchmark"]');
  if (benchRoot) {
    const tasks = [
      ["Paper shredder", "4_benchmark/task1_", "Template search finds no grasp, the ablations fail, and Manicraft pulls the bin out."],
      ["Floor lamp", "4_benchmark/task2_", "Without hand templates no plan is delivered, the other ablations barely move the leg, and Manicraft raises it fully."],
      ["Food processor", "4_benchmark/task3_", "Template search stops short, two templates turn the dial backwards, and without motion planning it overshoots. Keypoints and Manicraft succeed."],
      ["Lighter", "4_benchmark/task4_", "No method opens the small lid. This task is one of Manicraft's 17 failures."],
    ];
    benchRoot.dataset.label = "Task";
    const tabs = tabbed(benchRoot, tasks.map(([tab, prefix, note]) => {
      const ks = keys(prefix);
      const order = [...ks.slice(1), ks[0]];
      const g = grid(3);
      order.forEach((k) => {
        const ours = k.endsWith("_Manicraft");
        g.append(clip(k, { aspect: "640 / 504", outcome: true, ours, label: ours ? "Manicraft (ours)" : CLIPS[k].label }));
      });
      return { tab, body: g, lede: lede(CLIPS[ks[0]].instruction, note) };
    }));
    benchRoot.append(replayButton("Replay this task together", () => {
      const p = tabs.panels.querySelector(".panel.is-active");
      p.querySelectorAll("video").forEach((v) => { load(v); v.currentTime = 0; v.play().catch(() => {}); });
    }));
  }

  function replayButton(label, onClick, hint) {
    const foot = el("div", "gallery__foot");
    const b = el("button", "button button--small", label);
    b.type = "button";
    b.addEventListener("click", onClick);
    foot.append(b);
    if (hint) foot.append(el("p", "note", hint));
    return foot;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Intermediate attempts: clips play one after another; each shows its outcome when it ends.

  const attemptsRoot = document.querySelector('[data-gallery="attempts"]');
  if (attemptsRoot) {
    const tasks = [
      ["Sewing box", "5_attempts/3_sewing_box/"],
      ["Monitor", "5_attempts/1_monitor/"],
      ["Cooktop", "5_attempts/2_cooktop/"],
    ];
    attemptsRoot.dataset.label = "Task";
    let token = 0;
    const runSequence = (panel) => {
      const my = ++token;
      const vids = [...panel.querySelectorAll("video")];
      const outs = [...panel.querySelectorAll(".clip__outcome")];
      outs.forEach((o) => o.classList.add("is-waiting"));
      vids.forEach((v) => { load(v); v.pause(); v.currentTime = 0; });
      const step = (i) => {
        if (my !== token || i >= vids.length) return;
        const v = vids[i];
        v.onended = () => { outs[i] && outs[i].classList.remove("is-waiting"); step(i + 1); };
        v.play().catch(() => { outs[i] && outs[i].classList.remove("is-waiting"); });
      };
      step(0);
    };
    let started = false;
    const tabs = tabbed(attemptsRoot, tasks.map(([tab, prefix]) => {
      // The successful attempt ends the row, as in the supplementary video; the full episode is not repeated here.
      const ks = keys(prefix).filter((k) => !k.includes("FULL_EPISODE"));
      const g = grid(3);
      ks.forEach((k) => g.append(clip(k, { aspect: "4 / 3", outcome: true, sequence: true, text: CLIPS[k].note })));
      return { tab, body: g, lede: lede(CLIPS[ks[0]].instruction) };
    }), (panel) => { if (started && !reduceMotion) runSequence(panel); });
    if (!reduceMotion) {
      new IntersectionObserver((es, obs) => {
        if (es.some((e) => e.isIntersecting)) {
          started = true;
          runSequence(tabs.panels.querySelector(".panel.is-active"));
          obs.disconnect();
        }
      }, { threshold: 0.35 }).observe(tabs.panels);
      attemptsRoot.append(replayButton("Play the attempts again",
        () => runSequence(tabs.panels.querySelector(".panel.is-active"))));
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Failure cases: one per cause.

  const failRoot = document.querySelector('[data-gallery="failures"]');
  if (failRoot) {
    const text = {
      "6_failures/1_object_moves_glasses": "Swinging the temple, the hand tips the light glasses onto a lens and lifts them off the desk.",
      "6_failures/2_thin_part_motherboard": "The fingers close over the thin M.2 cover, the thumb lands on the clip beside it, and the cover never moves.",
      "6_failures/3_hand_blocked_drill_press": "The hand bottoms out on the table of the drill press, so the quill stops at 65% and sinks back.",
      "6_failures/4_slides_back_lens_hood": "The lens hood extended fully in the program test, but in the full episode it slides back to the start.",
    };
    const g = grid(2);
    keys("6_failures/").forEach((k) => g.append(clip(k, { aspect: "1280 / 1008", big: true, text: text[k] })));
    failRoot.append(g);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Results on Manicraft-Bench (main paper, Table 2): the ablations and Manicraft.

  const results = [
    ["Ablations"],
    ["(a1) Template search", 17, 29.4],
    ["(a2) Agent and template", 27, 37.5],
    ["(a3) w/o simulation", 27, 38.4],
    ["(a4) w/o template (keypoints)", 42, 44.1],
    ["(a5) w/o template (GraspQP)", 57, 61.7],
    ["(a6) Two templates", 72, 73.8],
    ["(a7) w/o motion planning", 71, 80.0],
    ["Manicraft", 83, 87.5, true],
  ];
  const tbody = document.querySelector("[data-results]");
  if (tbody) {
    for (const [name, sr, prog, ours] of results) {
      const tr = el("tr");
      if (sr == null) {
        tr.className = "group";
        const th = el("th", null, name);
        th.colSpan = 4;
        th.scope = "rowgroup";
        tr.append(th);
      } else {
        if (ours) tr.className = "is-ours";
        const th = el("th", null, name);
        th.scope = "row";
        const bar = el("td", "bar-cell");
        const b = el("div", "bar" + (ours ? " bar--ours" : ""));
        b.style.width = `${sr}%`;
        bar.append(b);
        tr.append(th, el("td", "num", String(sr)), bar, el("td", "num", prog.toFixed(1)));
      }
      tbody.append(tr);
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Progress chart for the "simulate" tool: two attempts on the sewing box, from the recorded progress.

  const chart = document.getElementById("progress-chart");
  const a = CLIPS["5_attempts/3_sewing_box/2_screening_QUADPOD"];
  const b = CLIPS["5_attempts/3_sewing_box/3_test_SUPPORTING_HAND"];
  if (chart && a && b && a.series && b.series) {
    const W = 600, H = 300, L = 52, R = 12, T = 20, B = 44;
    const tmax = Math.max(a.series.at(-1)[0], b.series.at(-1)[0]);
    const x = (t) => L + (t / tmax) * (W - L - R);
    const y = (p) => T + (1 - Math.max(0, Math.min(p, 1.05)) / 1.05) * (H - T - B);
    const path = (s) => s.map(([t, p], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(p).toFixed(1)}`).join("");
    const ticks = [0, 0.5, 0.9, 1].map((p) =>
      `<line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}" stroke="${p === 0.9 ? "#4a5468" : "#222836"}" ${p === 0.9 ? 'stroke-dasharray="5 5"' : ""}/>` +
      `<text x="${L - 10}" y="${y(p) + 5}" text-anchor="end">${p * 100}%</text>`).join("");
    const end = (s) => s.at(-1);
    chart.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
        ${ticks}
        <path d="${path(a.series)}" fill="none" stroke="#ff6b61" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="${path(b.series)}" fill="none" stroke="#45d17a" stroke-width="2.5" stroke-linejoin="round"/>
        <text class="lbl" x="${W - R}" y="${y(1) - 10}" text-anchor="end" style="fill:#45d17a">With a supporting hand: ${pct(end(b.series)[1])}</text>
        <text class="lbl" x="${W - R}" y="${y(end(a.series)[1]) + 24}" text-anchor="end" style="fill:#ff6b61">Quadpod alone, the box tips: ${pct(end(a.series)[1])}</text>
        <text x="${L}" y="${H - 12}">Lid progress over the test, sewing box</text>
      </svg>`;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Copy BibTeX.

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = document.getElementById(btn.dataset.copy).innerText;
      try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; }
      catch { btn.textContent = "Select the text to copy"; }
      setTimeout(() => { btn.textContent = "Copy BibTeX"; }, 2000);
    });
  });


  fixOrphans();
})();
