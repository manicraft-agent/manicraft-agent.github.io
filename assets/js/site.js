// Manicraft project page: galleries built from window.CLIPS (assets/js/clips.js), the results table, the progress
// chart and small behaviours. No dependencies.
(() => {
  "use strict";

  // Links that are not public yet stay greyed out. Fill these in when they exist.
  const LINKS = { arxiv: "", code: "", video: "" };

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
  const ORPHAN_TARGETS = ".about, .about__key, .prose p, .intro, .note, .caption, .clip__text, .panel__lede, .tool__text p, .refs li, .sysfig__caption";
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

  // A button may say "(coming soon)" on it; that goes once its link is filled in.
  document.querySelectorAll("[data-link]").forEach((a) => {
    const url = LINKS[a.dataset.link];
    const soon = a.querySelector(".button__soon");
    if (url) {
      a.href = url;
      a.classList.remove("is-pending");
      a.removeAttribute("aria-disabled");
      if (soon) soon.remove();
    } else if (!soon) {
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

  // The hero's teaser plays while on screen, or stays on its first frame if the visitor prefers reduced motion.
  const hero = document.querySelector("[data-hero]");
  if (hero && !reduceMotion) watcher.observe(hero);

  // ---------------------------------------------------------------------------------------------------------------
  // Hero: the page opens on the teaser alone. Scrolling first blurs and darkens the teaser (--p, read by the
  // stylesheet), then brings the title block in over it one line after another: the title, the authors, the
  // affiliations, the buttons. The block holds still for a moment, then the hero scrolls away as usual. All of it
  // follows the scroll position, eased so that the steps of a mouse wheel glide rather than jump; scrolling back up
  // brings the teaser back.
  //
  // The scroll stays the browser's own. Only when the page comes to rest part-way (the teaser half-blurred, or the
  // title half scrolled away) does it drift gently on, once scrolling has stopped, and it gives way at once to any
  // new input.

  const heroRoot = document.querySelector(".hero");
  const heroTrack = document.querySelector(".hero__track");
  const heroBlock = document.querySelector("[data-hero-block]");
  const heroCue = document.querySelector("[data-hero-cue]");
  if (heroRoot && heroTrack && heroBlock) {
    const heroStage = heroTrack.querySelector(".hero__sticky");
    // The transition takes 60% of a screen's height of scrolling; the hero then holds the title for the rest of the
    // distance it stays pinned (30% of a screen), so a fast flick more often stops on the title.
    const span = () => Math.max(1, Math.min(heroTrack.offsetHeight - heroStage.offsetHeight, heroStage.offsetHeight * 0.6));
    const clamp = (x) => Math.min(1, Math.max(0, x));
    const inOut = (x) => x * x * (3 - 2 * x);
    const out = (x) => 1 - (1 - x) ** 3;
    const seg = (x, a, b) => clamp((x - a) / (b - a));
    // Each line of the title block and the part of the transition in which it comes in: it fades in as it rises.
    // (No blur on the text: a CSS blur on moving text can leave a stray coloured line at the layer's edge.)
    const lines = [
      [".hero__title", 0.28, 0.72],
      [".authors", 0.38, 0.8],
      [".affiliations", 0.46, 0.86],
      [".hero__note", 0.46, 0.86],
      [".actions", 0.54, 0.94],
    ].map(([sel, a, b]) => [heroBlock.querySelector(sel), a, b]).filter(([n]) => n);
    heroBlock.style.opacity = "1";
    const paint = (x) => {
      heroRoot.style.setProperty("--p", inOut(seg(x, 0, 0.6)).toFixed(3));
      for (const [n, a, b] of lines) {
        const k = out(seg(x, a, b));
        n.style.opacity = k.toFixed(3);
        n.style.transform = reduceMotion || k > 0.999 ? "" : `translateY(${((1 - k) * 22).toFixed(1)}px)`;
      }
      heroBlock.style.pointerEvents = x > 0.7 ? "auto" : "none";
      if (heroCue) heroCue.style.opacity = (1 - seg(x, 0, 0.18)).toFixed(3);
    };
    // target: where the scroll position says the transition is; shown: where it is drawn, easing toward target
    // (a time constant of about 90 ms).
    let target = 0, shown = 0, last = 0, raf = 0;
    const read = () => { target = clamp(-heroTrack.getBoundingClientRect().top / span()); };
    const tick = (t) => {
      const dt = last ? Math.min(64, t - last) : 16;
      last = t;
      shown = reduceMotion ? target : shown + (target - shown) * (1 - Math.exp(-dt / 90));
      if (Math.abs(target - shown) < 0.0015) shown = target;
      paint(shown);
      if (shown !== target) raf = requestAnimationFrame(tick);
      else { raf = 0; last = 0; }
    };
    const kick = () => { read(); if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    // Tabbing to the title's links before it has come in scrolls it into place.
    heroBlock.addEventListener("focusin", () => {
      if (target < 1) scrollTo({ top: Math.ceil(span()), behavior: reduceMotion ? "auto" : "smooth" });
    });
    // --- The drift. Three places count as a rest: the teaser (0), the title (from the end of the transition until
    // the hero starts to leave) and the first section just below the top bar. Elsewhere in the hero, once scrolling
    // has been still for a quarter of a second, the page drifts to one of them: on in the direction it was going,
    // except that a scroll which started before the title and ran past it, in either direction, drifts back to the
    // title. Any wheel, touch, key or click stops the drift where it is.
    if (!reduceMotion) {
      const nav = document.querySelector(".nav");
      const root = document.documentElement;
      const places = () => {
        const top = Math.round(heroTrack.getBoundingClientRect().top + scrollY);
        return {
          title: top + Math.round(span()),
          leave: top + heroTrack.offsetHeight - heroStage.offsetHeight,
          below: Math.round(heroRoot.getBoundingClientRect().bottom + scrollY - (nav ? nav.offsetHeight : 0)),
        };
      };
      let drift = 0, idle = 0, rest = scrollY, lastY = scrollY, dir = 0, held = false;
      const stop = () => {
        if (!drift) return;
        cancelAnimationFrame(drift); drift = 0; root.style.scrollBehavior = ""; rest = scrollY;
      };
      const driftTo = (to) => {
        const from = scrollY, d = to - from;
        rest = to;
        if (Math.abs(d) < 1) return;
        const dur = Math.min(1000, 550 + Math.abs(d) * 0.5), t0 = performance.now();
        root.style.scrollBehavior = "auto";
        const frame = (t) => {
          const k = Math.min(1, (t - t0) / dur);
          scrollTo(0, from + d * (1 - Math.cos(Math.PI * k)) / 2);
          if (k < 1) drift = requestAnimationFrame(frame);
          else { drift = 0; root.style.scrollBehavior = ""; }
        };
        drift = requestAnimationFrame(frame);
      };
      for (const type of ["wheel", "touchstart", "keydown", "mousedown"]) addEventListener(type, stop, { passive: true });
      addEventListener("pointerdown", () => { held = true; }, true);
      addEventListener("pointerup", () => { held = false; }, true);
      addEventListener("pointercancel", () => { held = false; }, true);
      addEventListener("scroll", () => {
        const y = scrollY;
        if (drift) { lastY = y; return; }
        if (y !== lastY) dir = Math.sign(y - lastY);
        lastY = y;
        clearTimeout(idle);
        idle = setTimeout(() => {
          if (drift || held) return;
          const { title, leave, below } = places(), y = scrollY, from = rest;
          rest = y;
          if (y > 2 && y < title - 2) {
            // Between the teaser and the title.
            driftTo(dir > 0 || from > leave + 2 ? title : 0);
          } else if (y > leave + 2 && y < below - 2) {
            // The title half scrolled away.
            driftTo(dir < 0 || from < title - 2 ? leave : below);
          }
        }, 250);
      }, { passive: true });
    }

    // On load (or a reload part-way down) the block is drawn where the page is, without easing.
    read(); shown = target; paint(shown);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // The supplementary video: each chapter jumps to the first results of its section and plays; the chapter being
  // watched is marked. The video's index (0.4 MB) is fetched as soon as the visitor points at or touches the player or
  // the chapters, so the first jump does not wait for it.

  const supp = document.querySelector("[data-supp]");
  const chapters = [...document.querySelectorAll(".chapters [data-t]")];
  if (supp && chapters.length) {
    chapters.forEach((b) => b.addEventListener("click", () => {
      const t = Number(b.dataset.t);
      const go = () => { supp.currentTime = t; supp.play().catch(() => {}); };
      if (supp.readyState >= 1) go();
      else {
        supp.addEventListener("loadedmetadata", go, { once: true });
        // Already being fetched (the visitor pointed at the player first): wait for it rather than start again.
        if (supp.networkState !== HTMLMediaElement.NETWORK_LOADING) { supp.preload = "metadata"; supp.load(); }
      }
    }));
    const mark = () => {
      let on = -1;
      chapters.forEach((b, i) => { if (supp.currentTime >= Number(b.dataset.from || b.dataset.t) - 0.25) on = i; });
      chapters.forEach((b, i) => b.classList.toggle("is-on", i === on));
    };
    const warm = () => { if (supp.preload === "none") supp.preload = "metadata"; };
    const fig = supp.closest(".supp");
    ["pointerenter", "touchstart", "focusin"].forEach((t) => fig.addEventListener(t, warm, { once: true, passive: true }));
    supp.addEventListener("timeupdate", mark);
    supp.addEventListener("seeked", mark);
  }

  // The video plays without sound unless asked: a button on the player turns the narration on (and starts the video
  // if it has not started) and off again. It follows the player's own mute control too. The first time the video
  // plays muted, the button glows once so it is noticed.
  const sound = document.querySelector("[data-sound]");
  if (supp && sound) {
    supp.muted = true;
    const label = sound.querySelector(".sound__label");
    const sync = () => {
      const on = !supp.muted && supp.volume > 0;
      sound.classList.toggle("is-on", on);
      label.textContent = on ? "Mute narration" : "Turn on narration";
      sound.title = on ? "Mute narration" : "";
    };
    sound.addEventListener("click", () => {
      const turnOn = supp.muted || supp.volume === 0;
      supp.muted = !turnOn;
      if (turnOn) {
        if (supp.volume === 0) supp.volume = 1;
        if (supp.paused) supp.play().catch(() => {});
      }
      sync();
    });
    supp.addEventListener("volumechange", sync);
    let nudged = false;
    supp.addEventListener("play", () => {
      if (nudged || !supp.muted || reduceMotion) return;
      nudged = true;
      sound.classList.add("is-nudge");
      sound.addEventListener("animationend", () => sound.classList.remove("is-nudge"), { once: true });
    });
    sync();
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
    if (o.text) cap.append(el("p", "clip__text" + (o.textInstr ? " instr" : ""), o.text));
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
  // Manicraft-20K highlights, as on UpMimic: one large card at a time, the neighbours peeking in at the sides. Cards
  // advance on their own while the section is on screen (the active dot fills as the card's time runs out); arrows,
  // dots, swipes and the arrow keys move between them, and the pause button stops the advance. Only the current card's
  // clips play.

  const hlRoot = document.querySelector("[data-highlights]");
  if (hlRoot) {
    const D = "2_dataset/";
    const cards = [
      { head: '<span class="stat">23,316</span> <span class="nowrap">simulation-ready</span> episodes.', sub: "7,914 objects from 240 categories.", mosaic: true,
        keys: ["grid1_Translate/1_cash_register", "grid2_Rotate/1_desk_lamp", "grid4_Press/3_arcade_stick_all_the_way_down", "grid5_Hinge/3_mailbox",
               "grid6_Two_hands/2_gaming_monitor", "grid3_Rotate/1_air_fryer", "grid1_Translate/2_display_freezer", "grid5_Hinge/2_safe",
               "grid2_Rotate/2_bicycle_crankset", "grid4_Press/2_washing_machine_all_the_way_in", "grid3_Rotate/4_wall_safe", "grid6_Two_hands/4_camera_lens"].map((k) => D + k) },
      { head: "Parts that slide.", sub: "Drawers, lids, handles and faders.", prefix: D + "grid1_" },
      { head: "Parts that turn.", sub: "Lamp arms, cranks, faucets and yokes.", prefix: D + "grid2_" },
      { head: "Knobs and handles.", sub: "Dials, handwheels and window handles.", prefix: D + "grid3_" },
      { head: "Buttons.", sub: "Pressed all the way in.", prefix: D + "grid4_" },
      { head: "Doors and lids.", sub: "Swung open on their hinges.", prefix: D + "grid5_" },
      { head: "Two hands.", sub: "One hand holds the object while the other moves the part.", prefix: D + "grid6_" },
    ];
    const DWELL = 9000; // ms per card

    const viewport = el("div", "hl__viewport");
    const track = el("div", "hl__track");
    viewport.append(track);
    const nodes = cards.map((c, i) => {
      const card = el("article", "hl__card");
      card.setAttribute("aria-roledescription", "slide");
      card.setAttribute("aria-label", `${i + 1} of ${cards.length}`);
      card.append(el("p", "hl__num", String(i + 1).padStart(2, "0")));
      const h = el("h3", "hl__head");
      h.innerHTML = `${c.head}<span class="hl__sub">${c.sub}</span>`;
      card.append(h);
      const stage = el("div", "hl__stage" + (c.mosaic ? " hl__stage--mosaic" : ""));
      (c.keys || keys(c.prefix)).forEach((k) => {
        const clipData = CLIPS[k];
        if (!clipData) return;
        const cell = el("figure", "hl__clip");
        const v = document.createElement("video");
        v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute("playsinline", "");
        v.preload = "none";
        v.dataset.src = clipData.src;
        v.dataset.poster = clipData.poster;
        v.setAttribute("aria-label", clipData.instruction || clipData.label);
        cell.append(v);
        if (!c.mosaic && clipData.instruction) cell.append(el("figcaption", "hl__cap instr", clipData.instruction));
        stage.append(cell);
      });
      card.append(stage);
      track.append(card);
      return card;
    });

    const controls = el("div", "hl__controls");
    const btn = (cls, label, svg) => {
      const b = el("button", "hl__btn " + cls);
      b.type = "button";
      b.setAttribute("aria-label", label);
      b.innerHTML = svg;
      return b;
    };
    const prev = btn("hl__prev", "Previous highlight", '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    const next = btn("hl__next", "Next highlight", '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    const pause = btn("hl__pause", "Pause", '<svg class="hl__icon-pause" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/></svg><svg class="hl__icon-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2 13 8l-8 4.8Z"/></svg>');
    const dots = el("div", "hl__dots");
    const dotNodes = cards.map((c, i) => {
      const d = el("button", "hl__dot");
      d.type = "button";
      d.setAttribute("aria-label", `Highlight ${i + 1}`);
      d.append(el("i"));
      d.addEventListener("click", () => go(i));
      dots.append(d);
      return d;
    });
    controls.append(prev, dots, next, pause);
    hlRoot.append(viewport, controls);
    hlRoot.style.setProperty("--hl-dwell", `${DWELL}ms`);

    let cur = 0, paused = reduceMotion, onScreen = false;
    const videosOf = (i) => nodes[i] ? [...nodes[i].querySelectorAll("video")] : [];
    // Cards are as wide as the page's text column and line up with it; the neighbours show in the margins.
    const layout = () => {
      const w = hlRoot.clientWidth;
      hlRoot.style.setProperty("--hl-w", `${w}px`);
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const left = hlRoot.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
      track.style.transform = `translate3d(${(left - cur * (w + gap)).toFixed(1)}px, 0, 0)`;
    };
    const sync = () => {
      nodes.forEach((n, i) => {
        const on = i === cur;
        n.classList.toggle("is-current", on);
        n.setAttribute("aria-hidden", on ? "false" : "true");
        // The current card and its neighbours get their posters; only the current card's clips load and play.
        if (Math.abs(i - cur) <= 1) videosOf(i).forEach(showPoster);
        videosOf(i).forEach((v) => {
          if (on && onScreen) { load(v); if (!reduceMotion) v.play().catch(() => {}); }
          else v.pause();
        });
      });
      dotNodes.forEach((d, i) => {
        d.classList.toggle("is-on", i === cur);
        d.setAttribute("aria-current", i === cur ? "true" : "false");
      });
      hlRoot.classList.toggle("is-running", !paused && onScreen);
    };
    function go(i) {
      cur = (i + cards.length) % cards.length;
      layout();
      sync();
      // Restart the active dot's fill: the end of its animation advances the carousel.
      const fill = dotNodes[cur].querySelector("i");
      fill.style.animation = "none"; void fill.offsetWidth; fill.style.animation = "";
    }
    dotNodes.forEach((d) => d.querySelector("i").addEventListener("animationend", () => { if (!paused && onScreen) go(cur + 1); }));
    prev.addEventListener("click", () => go(cur - 1));
    next.addEventListener("click", () => go(cur + 1));
    pause.addEventListener("click", () => {
      paused = !paused;
      pause.setAttribute("aria-label", paused ? "Play" : "Pause");
      hlRoot.classList.toggle("is-paused", paused);
      hlRoot.classList.toggle("is-running", !paused && onScreen);
    });
    if (paused) { hlRoot.classList.add("is-paused"); pause.setAttribute("aria-label", "Play"); }
    // A neighbour peeking in at the side is a way to it.
    let swiped = false;
    nodes.forEach((n, i) => n.addEventListener("click", () => {
      if (swiped) { swiped = false; return; } // the click that ends a swipe
      if (i !== cur) go(i);
    }));
    // Swipes and arrow keys.
    let x0 = null;
    viewport.addEventListener("pointerdown", (e) => { x0 = e.clientX; swiped = false; });
    viewport.addEventListener("pointerup", (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 48) { swiped = true; go(cur + (dx < 0 ? 1 : -1)); }
    });
    hlRoot.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); }
    });
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; sync(); }, { threshold: 0.35 }).observe(viewport);
    addEventListener("resize", layout);
    if (document.fonts) document.fonts.ready.then(layout);
    go(0);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Diverse episodes of one task: five runs with different templates.

  const diverseRoot = document.querySelector('[data-gallery="diverse"]');
  if (diverseRoot) {
    const tasks = [
      ["Bicycle crank", "3_diverse/task1_"],
      ["Spinning top", "3_diverse/task2_"],
      ["Microscope", "3_diverse/task3_"],
      ["Tower fan", "3_diverse/task4_"],
    ];
    diverseRoot.dataset.label = "Task";
    tabbed(diverseRoot, tasks.map(([tab, prefix]) => {
      const ks = keys(prefix);
      const g = grid(5);
      ks.forEach((k) => {
        const hand = k.endsWith("_left") ? "left hand" : "right hand";
        g.append(clip(k, { aspect: "1 / 1", label: CLIPS[k].label, text: hand }));
      });
      return { tab, body: g, lede: lede(CLIPS[ks[0]].instruction) };
    }));
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Benchmark: each task with the ablations first and Manicraft last.

  const benchRoot = document.querySelector('[data-gallery="benchmark"]');
  if (benchRoot) {
    const tasks = [
      ["Paper shredder", "4_benchmark/task1_"],
      ["Floor lamp", "4_benchmark/task2_"],
      ["Food processor", "4_benchmark/task3_"],
      ["Lighter", "4_benchmark/task4_"],
    ];
    benchRoot.dataset.label = "Task";
    const tabs = tabbed(benchRoot, tasks.map(([tab, prefix]) => {
      const ks = keys(prefix);
      const order = [...ks.slice(1), ks[0]];
      const g = grid(3);
      order.forEach((k) => {
        const ours = k.endsWith("_Manicraft");
        g.append(clip(k, { aspect: "640 / 504", outcome: true, ours, label: ours ? "Manicraft (ours)" : CLIPS[k].label }));
      });
      return { tab, body: g, lede: lede(CLIPS[ks[0]].instruction) };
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
      ks.forEach((k) => g.append(clip(k, { aspect: "4 / 3", outcome: true, sequence: true })));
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
    const g = grid(2);
    keys("6_failures/").forEach((k) => g.append(clip(k, { aspect: "1280 / 1008", big: true, text: CLIPS[k].instruction, textInstr: true })));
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
