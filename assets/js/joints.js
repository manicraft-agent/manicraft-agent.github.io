// The overview illustration: one cabinet with the three joint types of Manicraft-20K, each part moving along its joint
// (revolute lid, prismatic drawer, continuous dial). The scene is defined in 3D and projected isometrically, so every
// pose is exact. Moving parts are orange, earlier poses trail behind them translucent (as in the paper's teaser), and
// blue fingertip contacts ride on each part: a pinch on the lid, a hook on the drawer handle, a tripod on the dial.
(() => {
  "use strict";

  const svg = document.querySelector(".joints__svg");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Isometric projection: x runs to the lower right, y to the lower left, z up. Units are scene units.
  const S = 58, CX = Math.cos(Math.PI / 6) * S, SY = Math.sin(Math.PI / 6) * S, OX = 260, OY = 350;
  const P = ([x, y, z]) => [OX + (x - y) * CX, OY + (x + y) * SY - z * S];
  const pts = (list) => list.map((q) => P(q).map((v) => v.toFixed(1)).join(",")).join(" ");

  const el = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.append(n);
    return n;
  };
  const poly = (cls, parent) => el("polygon", { class: cls }, parent);
  const line = (a, b, cls) => { const [x1, y1] = P(a), [x2, y2] = P(b); return el("line", { class: cls, x1, y1, x2, y2 }); };
  const label = (q, text, anchor = "middle", dy = 0) => {
    const [x, y] = P(q);
    el("text", { class: "joints__label", x, y: y + dy, "text-anchor": anchor }).textContent = text;
  };

  // Cabinet body: x 0-4, y 0-3, z 0-3. Visible faces: top (the cavity, seen when the lid opens), y = 3, x = 4.
  const W = 4, D = 3, H = 3;
  // Joints.
  const hinge = { y: 0.2, z: 3.0 };                      // lid hinge along x
  const LID = { x0: 0.15, x1: 3.85, y1: 2.85, t: 0.18 }; // lid slab
  const DR = { x0: 0.6, x1: 3.4, z0: 0.6, z1: 1.6 };     // drawer front
  const DIAL = { y: 1.5, z: 1.8, r: 0.6 };               // dial on the x = 4 face

  // Axes, drawn first so the parts pass in front of them.
  line([-0.8, hinge.y, hinge.z + 0.09], [W + 0.8, hinge.y, hinge.z + 0.09], "joints__axis");
  label([-0.8, hinge.y, hinge.z + 0.09], "revolute", "end", 5);
  line([2, D, 1.1], [2, D + 2.2, 1.1], "joints__axis");
  line([W, DIAL.y, DIAL.z], [W + 1.4, DIAL.y, DIAL.z], "joints__axis");

  // Body.
  el("polygon", { class: "joints__cavity", points: pts([[0, 0, H], [W, 0, H], [W, D, H], [0, D, H]]) });
  el("polygon", { class: "joints__face joints__face--left", points: pts([[0, D, 0], [W, D, 0], [W, D, H], [0, D, H]]) });
  el("polygon", { class: "joints__face joints__face--right", points: pts([[W, 0, 0], [W, D, 0], [W, D, H], [W, 0, H]]) });
  el("polygon", { class: "joints__slot", points: pts([[DR.x0, D, DR.z0], [DR.x1, D, DR.z0], [DR.x1, D, DR.z1], [DR.x0, D, DR.z1]]) });

  // Dial base on the right face.
  const ring = (x, r) => Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    return [x, DIAL.y + r * Math.cos(a), DIAL.z + r * Math.sin(a)];
  });
  el("polygon", { class: "joints__dial", points: pts(ring(W + 0.02, DIAL.r)) });
  el("polygon", { class: "joints__knob", points: pts(ring(W + 0.14, DIAL.r * 0.78)) });

  // Moving parts: ghosts (earlier poses) first, then the current pose on top.
  const LAGS = [0.56, 0.42, 0.28, 0.14];
  const GHOST_OPACITY = [0.07, 0.12, 0.19, 0.3];
  const ghosts = LAGS.map((_, i) => ({
    drawer: el("polygon", { class: "joints__ghost", opacity: GHOST_OPACITY[i] }),
    dial: el("line", { class: "joints__ghost-line", opacity: GHOST_OPACITY[i] }),
    lid: el("polygon", { class: "joints__ghost", opacity: GHOST_OPACITY[i] }),
  }));

  const drawer = { top: poly("joints__part joints__part--top"), side: poly("joints__part joints__part--side"),
                   front: poly("joints__part joints__part--front") };
  const handle = el("line", { class: "joints__handle" });
  const indicator = el("line", { class: "joints__indicator" });
  const lid = { side: poly("joints__part joints__part--side"), front: poly("joints__part joints__part--front"),
                top: poly("joints__part joints__part--top") };
  const contacts = Array.from({ length: 7 }, () => el("circle", { class: "joints__contact", r: 5.5 }));

  label([2, D + 2.2, 1.1], "prismatic", "middle", 26);
  label([W + 1.4, DIAL.y, DIAL.z], "continuous", "middle", 30);

  // Poses over time: the lid opens to 100 degrees and closes, the drawer slides out 1.6 units and back, the dial
  // keeps turning.
  const T = 7;
  const lidAngle = (t) => (100 * Math.PI / 180) * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / T));
  const drawerOut = (t) => 1.6 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (t / T + 0.36)));
  const dialAngle = (t) => (2 * Math.PI * t) / 9;

  const rotLid = ([x, y, z], th) => {
    const dy = y - hinge.y, dz = z - hinge.z;
    return [x, hinge.y + dy * Math.cos(th) - dz * Math.sin(th), hinge.z + dy * Math.sin(th) + dz * Math.cos(th)];
  };
  const lidTop = (th) => [[LID.x0, hinge.y, H + LID.t], [LID.x1, hinge.y, H + LID.t], [LID.x1, LID.y1, H + LID.t],
                          [LID.x0, LID.y1, H + LID.t]].map((q) => rotLid(q, th));
  const dialPoint = (phi, r, x = W + 0.16) => [x, DIAL.y + r * Math.cos(phi), DIAL.z + r * Math.sin(phi)];

  function draw(t) {
    const th = lidAngle(t), d = drawerOut(t), phi = dialAngle(t);

    LAGS.forEach((lag, i) => {
      const g = ghosts[i], tt = t - lag;
      const dg = drawerOut(tt);
      g.drawer.setAttribute("points", pts([[DR.x0, D + dg, DR.z0], [DR.x1, D + dg, DR.z0], [DR.x1, D + dg, DR.z1], [DR.x0, D + dg, DR.z1]]));
      const [a1, b1] = [P(dialPoint(dialAngle(tt), 0)), P(dialPoint(dialAngle(tt), DIAL.r * 0.7))];
      g.dial.setAttribute("x1", a1[0]); g.dial.setAttribute("y1", a1[1]);
      g.dial.setAttribute("x2", b1[0]); g.dial.setAttribute("y2", b1[1]);
      g.lid.setAttribute("points", pts(lidTop(lidAngle(tt))));
    });

    // Drawer: the part that sticks out of the cabinet.
    const y0 = D, y1 = D + d;
    drawer.top.setAttribute("points", pts([[DR.x0, y0, DR.z1], [DR.x1, y0, DR.z1], [DR.x1, y1, DR.z1], [DR.x0, y1, DR.z1]]));
    drawer.side.setAttribute("points", pts([[DR.x1, y0, DR.z0], [DR.x1, y1, DR.z0], [DR.x1, y1, DR.z1], [DR.x1, y0, DR.z1]]));
    drawer.front.setAttribute("points", pts([[DR.x0, y1, DR.z0], [DR.x1, y1, DR.z0], [DR.x1, y1, DR.z1], [DR.x0, y1, DR.z1]]));
    const [h1, h2] = [P([1.55, y1 + 0.02, 1.1]), P([2.45, y1 + 0.02, 1.1])];
    handle.setAttribute("x1", h1[0]); handle.setAttribute("y1", h1[1]);
    handle.setAttribute("x2", h2[0]); handle.setAttribute("y2", h2[1]);

    // Dial indicator.
    const [c0, c1] = [P(dialPoint(phi, 0)), P(dialPoint(phi, DIAL.r * 0.7))];
    indicator.setAttribute("x1", c0[0]); indicator.setAttribute("y1", c0[1]);
    indicator.setAttribute("x2", c1[0]); indicator.setAttribute("y2", c1[1]);

    // Lid slab: right side, front edge, top.
    const top = lidTop(th);
    const bottom = [[LID.x0, hinge.y, H], [LID.x1, hinge.y, H], [LID.x1, LID.y1, H], [LID.x0, LID.y1, H]].map((q) => rotLid(q, th));
    lid.top.setAttribute("points", pts(top));
    lid.front.setAttribute("points", pts([bottom[3], bottom[2], top[2], top[3]]));
    lid.side.setAttribute("points", pts([bottom[1], bottom[2], top[2], top[1]]));

    // Fingertip contacts: pinch on the lid's front edge, hook on the drawer handle, tripod on the dial rim.
    const q = [
      rotLid([2, LID.y1 + 0.06, H + LID.t + 0.22], th), rotLid([2, LID.y1 + 0.06, H - 0.22], th),
      [2, y1 + 0.16, 1.1 + 0.24], [2, y1 + 0.16, 1.1 - 0.24],
      dialPoint(phi + 0.5, DIAL.r * 0.95, W + 0.24), dialPoint(phi + 0.5 + 2.09, DIAL.r * 0.95, W + 0.24),
      dialPoint(phi + 0.5 + 4.19, DIAL.r * 0.95, W + 0.24),
    ];
    q.forEach((p, i) => { const [x, y] = P(p); contacts[i].setAttribute("cx", x.toFixed(1)); contacts[i].setAttribute("cy", y.toFixed(1)); });
  }

  // Run only while on screen, on a clock that pauses off screen; with reduced motion, one still pose (lid half open,
  // trail visible).
  let raf = 0, visible = false, clock = 2.2, last = 0;
  const tick = (now) => {
    if (last) clock += Math.min(0.1, (now - last) / 1000);
    last = now;
    draw(clock);
    if (visible) raf = requestAnimationFrame(tick); else { raf = 0; last = 0; }
  };
  draw(clock);
  if (!reduceMotion) {
    new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible && !raf) raf = requestAnimationFrame(tick);
    }, { threshold: 0.1 }).observe(svg);
  }
})();
