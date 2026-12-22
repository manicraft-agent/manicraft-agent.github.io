// Statistics of Manicraft-20K (main paper, Fig. 4). Four headline numbers (objects, tasks, hands, motion); each opens
// its charts below, one group at a time, so the page shows the numbers and only the charts a reader asks for. The
// counts were read from the figure's vector source; each panel sums to the totals in the paper. No dependencies.
(() => {
  "use strict";
  const root = document.querySelector("[data-stats]");
  if (!root) return;

  const TOTAL = 23316;
  // (a) Episodes per supercategory.
  const SUPER = [
    ["Household appliances", 4203], ["Kinematic chains", 3350], ["Electronics & optics", 3155],
    ["Furniture & storage", 2275], ["Robotic arms", 1921], ["Tools & workshop", 1721], ["Mounts & positioning", 1504],
    ["Linear stages", 1194], ["Joint modules", 1126], ["Vehicles & mobility", 1015], ["Doors & gates", 760],
    ["Outdoor & recreation", 407], ["Coin-op & vending", 321], ["Buildings", 238], ["Military & defense", 118],
    ["Unassigned", 8],
  ];
  // (b) Instruction verbs.
  const VERBS = [
    ["turn", 10044], ["slide", 2922], ["move", 2704], ["press", 1961], ["open", 1765], ["pull", 1420],
    ["raise", 1019], ["push", 704], ["6 more", 777],
  ];
  // (c) Manipulating-hand templates: name, episodes, grasp or push, image.
  const TEMPLATES = [
    ["Prismatic 2-finger", 6601, "grasp", "08_prismatic_2_finger"], ["Tripod", 5729, "grasp", "14_tripod"],
    ["Tip pinch", 2160, "grasp", "24_tip_pinch"], ["Push, 1 finger", 2156, "push", "34_finger_press"],
    ["Prismatic 4-finger", 1658, "grasp", "06_prismatic_4_finger"],
    ["Prismatic 3-finger", 1658, "grasp", "07_prismatic_3_finger"],
    ["Push, 2 fingers", 838, "push", "35_two_finger_press"], ["Inferior pincer", 677, "grasp", "33_inferior_pincer"],
    ["Push, 4 fingers", 618, "push", "36_four_finger_press"], ["Quadpod", 327, "grasp", "27_quadpod"],
    ["Lateral", 307, "grasp", "16_lateral"], ["Precision sphere", 233, "grasp", "13_precision_sphere"],
    ["Precision disk", 96, "grasp", "12_precision_disk"], ["Brace, 4 fingers", 64, "push", "37_finger_brace"],
    ["8 more", 194, "other", null],
  ];
  // (d) Manipulation by joint type: grasp, push, two hands (a supporting hand holds the object).
  const JOINTS = [["Revolute", [12686, 1076, 565]], ["Prismatic", [3873, 2543, 87]], ["Continuous", [2394, 10, 82]]];
  const KINDS = [["grasp", "a grasp"], ["push", "a push"], ["two", "two hands"]];
  // (e) Rotation per task in 10° bins from 0 to 180°, continuous joints stacked; 78 full turns lie off the axis.
  const ROT_REV = [67, 607, 1153, 1256, 1393, 998, 2005, 1391, 4194, 625, 394, 141, 63, 10, 6, 5, 4, 15];
  const ROT_CON = [0, 0, 0, 0, 0, 0, 0, 0, 2408, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  // (f) Prismatic translation in bins of a sixth of a decade, from 1 mm.
  const TRAVEL = [0, 2, 178, 1094, 367, 198, 193, 121, 154, 333, 342, 465, 1625, 419, 527, 294, 113, 38, 29, 7, 4];
  // (g) Mass against largest dimension: column, row and shade (0 to 1) of each cell; columns step 0.1409 decades of
  // size from 10^-1.5 m, rows 0.2615 decades of mass from 10^-2.2 kg.
  const HEAT = { x0: -1.5, dx: 0.1409, nx: 22, y0: -2.2, dy: 0.2615, ny: 26, cells: [[0,1,0],[1,2,0],[1,4,0],[1,5,0],[2,1,0],[2,2,0],[2,3,0],[2,4,0.02],[2,5,0.01],[2,6,0.01],[2,7,0],[2,8,0],[3,1,0],[3,3,0],[3,4,0.02],[3,5,0.04],[3,6,0.05],[3,7,0.02],[3,8,0.02],[4,0,0],[4,1,0],[4,2,0],[4,3,0.04],[4,4,0.05],[4,5,0.12],[4,6,0.17],[4,7,0.14],[4,8,0.09],[4,9,0.02],[4,10,0],[5,1,0],[5,2,0.01],[5,3,0.02],[5,4,0.07],[5,5,0.16],[5,6,0.36],[5,7,0.26],[5,8,0.28],[5,9,0.13],[5,10,0.07],[5,11,0.02],[5,12,0],[6,2,0],[6,3,0.01],[6,4,0.02],[6,5,0.11],[6,6,0.24],[6,7,0.4],[6,8,0.65],[6,9,0.42],[6,10,0.18],[6,11,0.12],[6,12,0.07],[6,13,0.01],[7,4,0.02],[7,5,0.01],[7,6,0.14],[7,7,0.28],[7,8,0.9],[7,9,0.93],[7,10,0.72],[7,11,0.61],[7,12,0.21],[7,13,0.23],[7,14,0.04],[8,5,0],[8,6,0.06],[8,7,0.15],[8,8,0.59],[8,9,0.76],[8,10,0.88],[8,11,1],[8,12,0.82],[8,13,0.56],[8,14,0.17],[8,15,0.03],[8,16,0.01],[9,7,0.1],[9,8,0.18],[9,9,0.69],[9,10,0.74],[9,11,0.92],[9,12,0.92],[9,13,0.61],[9,14,0.39],[9,15,0.14],[9,16,0.03],[10,7,0],[10,8,0.08],[10,9,0.32],[10,10,0.7],[10,11,0.93],[10,12,0.99],[10,13,0.93],[10,14,0.73],[10,15,0.91],[10,16,0.18],[10,17,0.04],[10,18,0.01],[11,9,0.06],[11,10,0.33],[11,11,0.78],[11,12,0.78],[11,13,1],[11,14,0.76],[11,15,0.78],[11,16,0.43],[11,17,0.12],[11,18,0.03],[11,19,0.02],[12,9,0.02],[12,10,0.07],[12,11,0.44],[12,12,0.45],[12,13,0.58],[12,14,0.56],[12,15,0.71],[12,16,0.72],[12,17,0.21],[12,18,0.07],[12,19,0.02],[12,20,0],[12,21,0],[13,11,0.03],[13,12,0.04],[13,13,0.07],[13,14,0.13],[13,15,0.13],[13,16,0.16],[13,17,0.11],[13,18,0.07],[13,19,0.03],[13,20,0.01],[13,21,0],[13,22,0],[14,12,0],[14,13,0.01],[14,14,0],[14,15,0.04],[14,16,0.02],[14,17,0.02],[14,18,0.02],[14,19,0.02],[14,20,0.02],[14,21,0],[14,22,0],[14,23,0],[15,13,0.01],[15,14,0.01],[15,15,0],[15,16,0],[15,17,0.01],[15,18,0.02],[15,19,0.01],[15,20,0.01],[15,21,0.01],[15,22,0],[15,23,0],[16,12,0],[16,13,0],[16,17,0],[16,18,0],[16,19,0.02],[16,20,0.01],[16,21,0.01],[16,22,0],[17,18,0.01],[17,19,0.01],[17,20,0.01],[17,23,0.02],[17,25,0],[18,18,0],[18,19,0],[18,20,0],[18,21,0.01],[18,22,0],[19,21,0],[19,22,0]] };

  // ---------------------------------------------------------------------------------------------------------------
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const fmt = (n) => n.toLocaleString("en-US");
  const share = (n, of = TOTAL) => {
    const p = (100 * n) / of;
    return `${p >= 10 ? Math.round(p) : p.toFixed(1)}%`;
  };
  // Two significant digits, for the ends of a bin.
  const sig = (v) => fmt(Number(v.toPrecision(2)));
  const mm = (v) => `${sig(v)} mm`;
  const length = (m) => (m < 1 ? `${sig(m * 100)} cm` : `${sig(m)} m`);
  const mass = (kg) => (kg < 1 ? `${sig(kg * 1000)} g` : kg < 1000 ? `${sig(kg)} kg` : `${sig(kg / 1000)} t`);
  // Two ends of a range share one unit when they can.
  const range = (a, b, f) => {
    const fa = f(a), fb = f(b);
    const ua = fa.split(" ")[1], ub = fb.split(" ")[1];
    return ua === ub ? `${fa.split(" ")[0]}–${fb}` : `${fa}–${fb}`;
  };

  // A chart: a title, a line under it that summarizes the chart or, while a bar is under the pointer (or tapped),
  // gives that bar's numbers, then the chart itself. `item(node, num, lab)` makes a node such a bar.
  function chart(cls, title, summary) {
    const c = el("div", `st ${cls}`);
    const read = el("p", "st__read");
    c.append(el("h4", "st__title", title), read);
    c._set = (num, lab) => {
      read.replaceChildren();
      if (num) read.append(el("b", "", num), document.createTextNode(` ${lab}`));
      else read.textContent = lab;
    };
    c._reset = () => c._set(null, summary);
    c._reset();
    return c;
  }
  const item = (node, num, lab) => {
    node.dataset.num = num;
    node.dataset.lab = lab;
    node.setAttribute("role", "listitem");
    node.setAttribute("aria-label", `${num} ${lab}`);
    return node;
  };
  const legend = (pairs) => {
    const g = el("div", "st__legend");
    pairs.forEach(([k, label]) => {
      const s = el("span", "st__key");
      s.dataset.key = k;
      s.append(el("i", `sw sw--${k}`), document.createTextNode(label));
      g.append(s);
    });
    return g;
  };

  // Horizontal bars with the name on the left and the count on the right.
  function hbars(rows, labFor) {
    const list = el("div", "hb");
    list.setAttribute("role", "list");
    const max = Math.max(...rows.map((r) => r[1]));
    rows.forEach(([name, n], i) => {
      const row = item(el("div", "hb__row"), fmt(n), labFor(name, n));
      row.style.setProperty("--v", (n / max).toFixed(4));
      row.style.setProperty("--i", i);
      const track = el("span", "hb__track");
      track.append(el("span", "hb__fill"));
      row.append(el("span", "hb__name", name), track, el("span", "hb__val", fmt(n)));
      list.append(row);
    });
    return list;
  }

  // An axis label: centred on its tick, or aligned inward at either end of the axis.
  const tick = (at, t) => {
    const s = el("span", at <= 0.5 ? "is-start" : at >= 99.5 ? "is-end" : "", t);
    s.style.left = `${at}%`;
    return s;
  };

  // A histogram: stacked columns over a shared axis, a dashed median and short notes over the peaks.
  function histogram({ a, b = [], lab, ticks, median, notes = [] }) {
    const wrap = el("div", "hg");
    const plot = el("div", "hg__plot");
    plot.setAttribute("role", "list");
    plot.style.setProperty("--n", a.length);
    const max = Math.max(...a.map((v, i) => v + (b[i] || 0)));
    a.forEach((va, i) => {
      const vb = b[i] || 0;
      const col = item(el("div", "hg__col"), fmt(va + vb), lab(i, va, vb));
      col.style.setProperty("--i", i);
      const bar = el("span", "hg__bar");
      const sa = el("span", "hg__seg hg__seg--a"), sb = el("span", "hg__seg hg__seg--b");
      sa.style.height = `${(100 * va) / max}%`;
      sb.style.height = `${(100 * vb) / max}%`;
      bar.append(sa, sb);
      col.append(bar);
      plot.append(col);
    });
    if (median) {
      const m = el("span", "hg__med");
      m.style.left = `${median.at}%`;
      m.append(el("span", "", median.label));
      plot.append(m);
    }
    notes.forEach((nt) => {
      const s = el("span", "hg__note", nt.text);
      s.style.left = `${nt.left}%`;
      s.style.bottom = `${nt.bottom}%`;
      if (nt.align === "right") s.classList.add("hg__note--right");
      plot.append(s);
    });
    const axis = el("div", "hg__axis");
    ticks.forEach(([at, t]) => axis.append(tick(at, t)));
    wrap.append(plot, axis);
    return wrap;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // The charts.

  // (a) Supercategories.
  const cSuper = chart("st--super", "Episodes per supercategory", "15 supercategories, 240 categories.");
  cSuper.append(hbars(SUPER, (name, n) => `episodes, ${name}: ${share(n)}`));

  // (g) Mass against size.
  const cHeat = chart("st--heat", "Mass and largest side", "Medians 8 kg and 0.76 m, from 8 g to 36 t and 3.5 cm to 20 m.");
  const hm = el("div", "hm");
  const hplot = el("div", "hm__plot");
  hplot.setAttribute("role", "list");
  const W = HEAT.nx * HEAT.dx, H = HEAT.ny * HEAT.dy;
  const px = (lg) => (100 * (lg - HEAT.x0)) / W, py = (lg) => (100 * (lg - HEAT.y0)) / H;
  HEAT.cells.forEach(([i, j, t]) => {
    const s0 = 10 ** (HEAT.x0 + i * HEAT.dx), s1 = 10 ** (HEAT.x0 + (i + 1) * HEAT.dx);
    const m0 = 10 ** (HEAT.y0 + j * HEAT.dy), m1 = 10 ** (HEAT.y0 + (j + 1) * HEAT.dy);
    const c = item(el("span", "hm__cell"), range(m0, m1, mass), `and ${range(s0, s1, length)} along the largest side`);
    c.style.left = `${(100 * i) / HEAT.nx}%`;
    c.style.bottom = `${(100 * j) / HEAT.ny}%`;
    c.style.setProperty("--a", (0.1 + 0.85 * t ** 0.7).toFixed(3));
    c.style.setProperty("--i", i + j);
    hplot.append(c);
  });
  const vx = el("span", "hm__med hm__med--x"), vy = el("span", "hm__med hm__med--y");
  vx.style.left = `${px(Math.log10(0.76))}%`;
  vy.style.bottom = `${py(Math.log10(8))}%`;
  hplot.append(vx, vy);
  const yaxis = el("div", "hm__y");
  [[-2, "10 g"], [0, "1 kg"], [2, "100 kg"], [4, "10 t"]].forEach(([lg, t]) => {
    const s = el("span", "", t);
    s.style.bottom = `${py(lg)}%`;
    yaxis.append(s);
  });
  const xaxis = el("div", "hg__axis hm__x");
  [[-1, "10 cm"], [0, "1 m"], [1, "10 m"]].forEach(([lg, t]) => xaxis.append(tick(px(lg), t)));
  hm.append(yaxis, hplot, el("span"), xaxis);
  cHeat.append(hm);

  // (b) Verbs.
  const cVerbs = chart("st--verbs", "Instruction verbs", "14 verbs; “turn” leads with 43%.");
  cVerbs.append(hbars(VERBS, (name, n) => `episodes, ${name === "6 more" ? "6 more verbs" : `“${name}”`}: ${share(n)}`));

  // (d) Joint types.
  const cJoints = chart("st--joints", "Manipulation by joint type", "A supporting hand holds the object in 734 episodes (3.1%).");
  const jt = el("div", "jt");
  JOINTS.forEach(([name, parts], r) => {
    const total = parts.reduce((s, v) => s + v, 0);
    const row = el("div", "jt__row");
    const label = el("span", "jt__name", name);
    label.append(el("span", "jt__n", fmt(total)));
    const bar = el("span", "jt__bar");
    bar.setAttribute("role", "list");
    bar.style.setProperty("--i", r);
    parts.forEach((v, k) => {
      const [key, how] = KINDS[k];
      const seg = item(el("span", `jt__seg jt__seg--${key}`), fmt(v), `${name.toLowerCase()} episodes with ${how}: ${share(v, total)}`);
      seg.dataset.k = key;
      seg.style.flexGrow = v;
      if (v / total >= 0.12) seg.textContent = share(v, total);
      bar.append(seg);
    });
    row.append(label, bar);
    jt.append(row);
  });
  cJoints.append(jt, legend([["grasp", "grasp"], ["push", "push"], ["two", "two hands"]]));

  // (c) Hand templates, with the hand under each bar.
  const cTpl = chart("st--tpl", "Manipulating-hand templates", "22 hand templates are used; 15.9% of the episodes push instead of grasping.");
  const tc = el("div", "tc");
  tc.setAttribute("role", "list");
  const tmax = TEMPLATES[0][1];
  TEMPLATES.forEach(([name, n, kind, file], i) => {
    const kindLab = kind === "other" ? "" : ` (${kind})`;
    const col = item(el("div", "tc__col"), fmt(n), `episodes, ${name === "8 more" ? "8 more templates" : name + kindLab}: ${share(n)}`);
    col.dataset.k = kind;
    col.style.setProperty("--v", (n / tmax).toFixed(4));
    col.style.setProperty("--i", i);
    const track = el("span", "tc__track");
    track.append(el("span", "tc__fill"));
    let pic;
    if (file) {
      pic = el("img", "tc__img");
      pic.src = `assets/img/templates/${file}.webp`;
      pic.alt = "";
      pic.loading = "lazy";
      pic.decoding = "async";
    } else pic = el("span", "tc__img tc__more", "+8");
    col.append(track, pic, el("span", "tc__name", name), el("span", "tc__val", fmt(n)));
    tc.append(col);
  });
  cTpl.append(tc, legend([["grasp", "grasp"], ["push", "push"]]));

  // (e) Rotation of revolute and continuous joints.
  const cRot = chart("st--rot", "Rotation of rotary joints", "Median 69° for revolute joints; most continuous joints turn a quarter turn.");
  cRot.append(histogram({
    a: ROT_REV, b: ROT_CON,
    lab: (i, va, vb) => `episodes turning ${i * 10}–${i * 10 + 10}°${vb ? ` (${fmt(va)} revolute, ${fmt(vb)} continuous)` : ""}`,
    ticks: [[0, "0°"], [50, "90°"], [100, "180°"]],
    median: { at: (100 * 69) / 180, label: "69°" },
    notes: [{ text: "quarter turns", left: 50.6, bottom: 86 }, { text: "+78 full turns", left: 100, bottom: 8, align: "right" }],
  }), legend([["rev", "revolute"], ["con", "continuous"]]));

  // (f) Translation of prismatic joints, on a log scale.
  const decades = TRAVEL.length / 6;
  const at = (v) => (100 * Math.log10(v)) / decades;
  const cTravel = chart("st--travel", "Translation of prismatic joints", "Median 85 mm, from 1.9 mm to 2.8 m.");
  cTravel.append(histogram({
    a: TRAVEL,
    lab: (i) => `episodes translating ${range(10 ** (i / 6), 10 ** ((i + 1) / 6), mm)}`,
    ticks: [[0, "1 mm"], [at(10), "1 cm"], [at(100), "10 cm"], [at(1000), "1 m"]],
    median: { at: at(85), label: "85 mm" },
    notes: [{ text: "button presses", left: at(10 ** 0.5), bottom: 71 }],
  }));

  // ---------------------------------------------------------------------------------------------------------------
  // Four headline numbers; each opens its charts below, one group at a time, and closes them again.
  const GROUPS = [
    { key: "objects", label: "Objects", big: "240", sub: "object categories", charts: [cSuper, cHeat] },
    { key: "tasks", label: "Tasks", big: "13,727", sub: "distinct instructions", charts: [cVerbs, cJoints] },
    { key: "hands", label: "Hands", big: "22", sub: "hand templates used", charts: [cTpl] },
    // Two numbers, each over its own label, so it is clear which is which.
    { key: "motion", label: "Median motion", pair: [["69°", "rotation"], ["85 mm", "translation"]], charts: [cRot, cTravel] },
  ];
  const chev = '<svg class="stx__chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const tabs = el("div", "stx__tabs");
  const drawer = el("div", "stx__drawer");
  const inner = el("div", "stx__inner");
  drawer.append(inner);
  drawer.inert = true;
  const buttons = [], panels = [];
  GROUPS.forEach((g, i) => {
    const b = el("button", "stx__tab");
    b.type = "button";
    b.id = `stx-tab-${g.key}`;
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", `stx-${g.key}`);
    b.append(el("span", "stx__label", g.label));
    if (g.pair) {
      const pair = el("span", "stx__pair");
      g.pair.forEach(([big, sub]) => {
        const one = el("span", "stx__one");
        one.append(el("span", "stx__big", big), el("span", "stx__sub", sub));
        pair.append(one);
      });
      b.append(pair);
    } else b.append(el("span", "stx__big", g.big), el("span", "stx__sub", g.sub));
    b.insertAdjacentHTML("beforeend", chev);
    b.addEventListener("click", () => toggle(i));
    const p = el("div", `stx__panel${g.charts.length === 1 ? " stx__panel--one" : ""}`);
    p.id = `stx-${g.key}`;
    p.setAttribute("role", "region");
    p.setAttribute("aria-labelledby", b.id);
    p.hidden = true;
    p.append(...g.charts);
    buttons.push(b);
    panels.push(p);
    tabs.append(b);
    inner.append(p);
  });
  root.append(tabs, drawer);

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let open = -1;
  function toggle(i) {
    if (open === i) {
      open = -1;
      drawer.classList.remove("is-open");
      drawer.inert = true;
      buttons[i].setAttribute("aria-expanded", "false");
      return;
    }
    open = i;
    buttons.forEach((b, k) => b.setAttribute("aria-expanded", String(k === i)));
    panels.forEach((p, k) => { p.hidden = k !== i; });
    drawer.classList.add("is-open");
    drawer.inert = false;
    // The bars grow in each time their group opens.
    const charts = [...panels[i].querySelectorAll(".st")];
    charts.forEach((c) => c.classList.remove("is-in"));
    requestAnimationFrame(() => requestAnimationFrame(() => charts.forEach((c) => c.classList.add("is-in"))));
    // Bring the opened charts into view if they open below the bottom of the screen.
    setTimeout(() => {
      const r = panels[i].getBoundingClientRect();
      if (r.bottom > innerHeight) panels[i].scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
    }, reduceMotion ? 0 : 420);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // The line under a chart's title follows the pointer; on touch screens a tap shows a bar and a tap elsewhere puts
  // the summary back.
  const charts = GROUPS.flatMap((g) => g.charts);
  let hot = null, timer = 0;
  const cool = (c) => {
    c.classList.remove("has-hot");
    c.querySelectorAll(".is-hot").forEach((n) => n.classList.remove("is-hot"));
    delete c.dataset.key;
    c._reset();
  };
  const heat = (c, node) => {
    clearTimeout(timer);
    if (hot && hot !== node) hot.classList.remove("is-hot");
    hot = node;
    node.classList.add("is-hot");
    c.classList.add("has-hot");
    c._set(node.dataset.num, node.dataset.lab);
  };
  charts.forEach((c) => {
    c.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch") return;
      const node = e.target.closest("[data-num]");
      const key = e.target.closest("[data-key]");
      clearTimeout(timer);
      // The legend lights up the bars of its kind.
      if (key) { cool(c); c.dataset.key = key.dataset.key; return; }
      delete c.dataset.key;
      if (node) heat(c, node);
      else timer = setTimeout(() => cool(c), 80);
    });
    c.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") { clearTimeout(timer); cool(c); } });
    c.addEventListener("click", (e) => {
      const node = e.target.closest("[data-num]");
      if (node) heat(c, node);
    });
  });
  document.addEventListener("pointerdown", (e) => {
    charts.forEach((c) => { if (!c.contains(e.target) && c.classList.contains("has-hot")) cool(c); });
  });
})();
