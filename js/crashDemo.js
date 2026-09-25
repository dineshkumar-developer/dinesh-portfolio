/* ==========================================================================
   crashDemo.js — the mini crash round in the hero.

   Uses the same maths as Paper Plane Crash:
     curve        m(t) = exp(A·t + B·t²)      A = 0.075, B = 0.0008
     crash point  80%: 1.25 + Exp(mean 1.9)   20%: 3 + Exp(mean 7), clamped to [1.25, 80]
   Time runs SPEED× faster than the real game so a round fits in a few seconds.

   States: idle → flying → (cashed) → crashed → countdown → flying …
   All timing is driven by the rAF delta, so the round pauses when the card
   scrolls out of view or the tab is hidden.
   ========================================================================== */

const A = 0.075;
const B = 0.0008;
const SPEED = 2.2;
const MIN_CRASH = 1.25;
const MAX_CRASH = 80;
const COUNTDOWN = 3;
const AUTO_ROUNDS = 8; // stop auto-looping after this many rounds without any interaction

const valueAt = (t) => Math.exp(A * t + B * t * t);
const expSample = (mean) => -Math.log(1 - Math.random()) * mean;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmt = (m) => m.toFixed(2) + "×";

function rollCrashPoint() {
  const m = Math.random() < 0.8 ? MIN_CRASH + expSample(1.9) : 3 + expSample(7);
  return clamp(m, MIN_CRASH, MAX_CRASH);
}

export function createCrashDemo(root, { onTick } = {}) {
  if (!root) return null;

  const canvas = root.querySelector("[data-crash-canvas]");
  const ctx = canvas?.getContext("2d");
  if (!ctx) return null;

  const el = {
    mult: root.querySelector("[data-crash-mult]"),
    status: root.querySelector("[data-crash-status]"),
    btn: root.querySelector("[data-crash-btn]"),
    round: root.querySelector("[data-crash-round]"),
    best: root.querySelector("[data-crash-best]"),
    wins: root.querySelector("[data-crash-wins]"),
    history: root.querySelector("[data-crash-history]"),
    live: root.querySelector("[data-crash-live]")
  };

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  // colours come from CSS custom properties on the card, so the game is re-skinned from CSS
  const css = getComputedStyle(root);
  const color = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const C = {
    line: color("--c-line", "#1c1822"),
    fill: color("--c-fill", "#ffc83d"),
    crash: color("--c-crash", "#c8431f"),
    cash: color("--c-cash", "#16865a"),
    label: color("--c-label", "#6b6372"),
    grid: color("--c-grid", "rgba(28,24,34,0.08)"),
    axis: color("--c-axis", "rgba(28,24,34,0.28)"),
    plane: color("--c-plane", "#ffc83d"),
    planeInk: color("--c-plane-ink", "#1c1822")
  };
  const MONO = '500 11px "JetBrains Mono", ui-monospace, monospace';

  const s = {
    state: "idle",
    tau: 0,             // curve time
    crashPoint: 2,
    cashedAt: 0,
    round: 0,
    best: 0,
    wins: 0,
    idleRounds: 0,
    countdown: 0,
    crashAnim: 0,       // seconds since crash
    view: { x: 8, y: 2.2 },
    plane: null,        // falling plane after a crash
    bits: []
  };

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let onScreen = true;

  /* ---------------- round flow ---------------- */
  function startRound() {
    s.state = "flying";
    s.tau = 0;
    s.crashPoint = rollCrashPoint();
    s.cashedAt = 0;
    s.crashAnim = 0;
    s.plane = null;
    s.bits.length = 0;
    s.view.x = 8;
    s.view.y = 2.2;
    s.round += 1;
    el.round.textContent = String(s.round);
    setStatus("Cash out before it crashes!");
    syncButton();
    loop();
  }

  function cashOut() {
    if (s.state !== "flying") return;
    const m = valueAt(s.tau);
    s.cashedAt = m;
    s.state = "cashed";
    s.wins += 1;
    s.best = Math.max(s.best, m);
    el.wins.textContent = String(s.wins);
    el.best.textContent = fmt(s.best);
    setStatus(`Cashed out at ${fmt(m)} ✓`);
    announce(`Cashed out at ${fmt(m)}.`);
    syncButton();
  }

  function crash() {
    const wasCashed = s.state === "cashed";
    s.state = "crashed";
    s.crashAnim = 0;
    s.countdown = COUNTDOWN;
    addHistory(s.crashPoint);

    if (wasCashed) {
      setStatus(`Crashed at ${fmt(s.crashPoint)} — you got out at ${fmt(s.cashedAt)}`);
      s.idleRounds = 0;
    } else {
      setStatus(`Crashed at ${fmt(s.crashPoint)}`);
      s.idleRounds += 1;
    }

    const tip = toScreen(s.tau, s.crashPoint);
    s.plane = { x: tip.x, y: tip.y, vx: 60, vy: -120, rot: planeAngle(), spin: 5, alpha: 1 };
    if (!reducedMotion) spawnBits(tip.x, tip.y);
    syncButton();
  }

  function addHistory(m) {
    const li = document.createElement("li");
    li.textContent = fmt(m);
    if (m >= 5) li.className = "is-high";
    else if (m < 1.6) li.className = "is-low";
    el.history.prepend(li);
    while (el.history.children.length > 12) el.history.lastElementChild.remove();
  }

  function setStatus(text) {
    el.status.textContent = text;
    root.dataset.state = s.state;
  }

  function announce(text) {
    if (el.live) el.live.textContent = text;
  }

  function autoLoops() {
    return !reducedMotion && s.idleRounds < AUTO_ROUNDS;
  }

  function syncButton() {
    const b = el.btn;
    root.dataset.state = s.state;
    if (s.state === "flying") {
      b.disabled = false;
      b.textContent = `Cash out · ${fmt(valueAt(s.tau))}`;
    } else if (s.state === "cashed") {
      b.disabled = true;
      b.textContent = `Cashed · ${fmt(s.cashedAt)}`;
    } else if (s.state === "crashed" && autoLoops()) {
      b.disabled = false;
      b.textContent = `Next round in ${Math.max(1, Math.ceil(s.countdown))}…`;
    } else {
      b.disabled = false;
      b.textContent = s.round ? "Play again" : "Start round";
    }
  }

  el.btn.addEventListener("click", () => {
    s.idleRounds = 0;
    if (s.state === "flying") cashOut();
    else if (s.state === "crashed" || s.state === "idle") startRound();
  });

  function emit() {
    onTick?.({
      state: s.state,
      t: s.tau / SPEED,
      mult: s.state === "crashed" ? s.crashPoint : valueAt(s.tau),
      crashPoint: s.state === "crashed" ? s.crashPoint : null,
      cashedAt: s.cashedAt
    });
  }

  /* ---------------- geometry ---------------- */
  const pad = { l: 18, r: 58, t: 24, b: 30 };

  function toScreen(tau, m) {
    const pw = width - pad.l - pad.r;
    const ph = height - pad.t - pad.b;
    return {
      x: pad.l + (tau / s.view.x) * pw,
      y: pad.t + ph - ((m - 1) / (s.view.y - 1)) * ph
    };
  }

  function planeAngle() {
    const a = toScreen(Math.max(0, s.tau - 0.25), valueAt(Math.max(0, s.tau - 0.25)));
    const b = toScreen(s.tau, valueAt(s.tau));
    return Math.atan2(b.y - a.y, b.x - a.x || 0.001);
  }

  function niceStep(range, maxLines, steps) {
    for (const step of steps) if (range / step <= maxLines) return step;
    return steps[steps.length - 1];
  }

  /* ---------------- effects ---------------- */
  function spawnBits(x, y) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 160;
      s.bits.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 12,
        size: 3 + Math.random() * 4,
        life: 1,
        color: Math.random() < 0.5 ? C.crash : C.fill
      });
    }
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    if (s.state === "flying" || s.state === "cashed") {
      s.tau += dt * SPEED;
      const m = valueAt(s.tau);

      // camera: keep the tip around 80% across and 83% up
      s.view.x = Math.max(8, s.tau * 1.25);
      s.view.y = Math.max(2.2, 1 + (m - 1) * 1.2);

      if (m >= s.crashPoint) {
        s.tau = timeFor(s.crashPoint); // land exactly on the crash point
        crash();
      } else {
        el.mult.textContent = fmt(m);
        if (s.state === "flying") el.btn.textContent = `Cash out · ${fmt(m)}`;
      }
    } else if (s.state === "crashed") {
      s.crashAnim += dt;
      el.mult.textContent = fmt(s.crashPoint);
      if (s.plane) {
        const p = s.plane;
        p.vy += 520 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        p.alpha = Math.max(0, 1 - s.crashAnim / 1.1);
      }
      for (const b of s.bits) {
        b.vy += 420 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.spin * dt;
        b.life -= dt * 0.9;
      }
      if (autoLoops()) {
        const before = Math.ceil(s.countdown);
        s.countdown -= dt;
        if (Math.ceil(s.countdown) !== before) syncButton();
        if (s.countdown <= 0) startRound();
      }
    }
  }

  function timeFor(m) {
    return (-A + Math.sqrt(A * A + 4 * B * Math.log(m))) / (2 * B);
  }

  /* ---------------- draw ---------------- */
  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawGrid();

    if (s.state === "idle") {
      drawPreview();
      return;
    }

    const crashed = s.state === "crashed";
    const lineColor = crashed ? C.crash : C.line;
    const areaColor = crashed ? C.crash : C.fill;
    const endTau = s.tau;
    const n = 90;

    // area under the curve
    const base = toScreen(0, 1);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    for (let i = 0; i <= n; i++) {
      const t = (endTau * i) / n;
      const p = toScreen(t, valueAt(t));
      ctx.lineTo(p.x, p.y);
    }
    const tip = toScreen(endTau, valueAt(endTau));
    ctx.lineTo(tip.x, base.y);
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, tip.y, 0, base.y);
    fill.addColorStop(0, hexA(areaColor, 0.55));
    fill.addColorStop(1, hexA(areaColor, 0.05));
    ctx.fillStyle = fill;
    ctx.fill();

    // curve
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = (endTau * i) / n;
      const p = toScreen(t, valueAt(t));
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // cash-out marker
    if (s.cashedAt) {
      const ct = timeFor(s.cashedAt);
      const cp = toScreen(ct, s.cashedAt);
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = hexA(C.cash, 0.7);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.l, cp.y);
      ctx.lineTo(width - pad.r, cp.y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = C.cash;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = MONO;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(`cashed ${fmt(s.cashedAt)}`, width - pad.r - 4, cp.y - 5);
    }

    // plane
    if (!crashed) {
      drawPlane(tip.x, tip.y, planeAngle(), 1);
    } else {
      if (s.plane && s.plane.alpha > 0) drawPlane(s.plane.x, s.plane.y, s.plane.rot, s.plane.alpha);
      for (const b of s.bits) {
        if (b.life <= 0) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.6);
        ctx.restore();
      }
      // crash flag at the crash point
      ctx.fillStyle = C.crash;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGrid() {
    const pw = width - pad.l - pad.r;
    const ph = height - pad.t - pad.b;
    ctx.font = MONO;
    ctx.lineWidth = 1;

    // horizontal (multiplier) lines, labelled on the right
    const yStep = niceStep(s.view.y - 1, 5, [0.25, 0.5, 1, 2, 5, 10, 20, 50]);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let m = 1; m <= s.view.y + 1e-6; m += yStep) {
      const y = pad.t + ph - ((m - 1) / (s.view.y - 1)) * ph;
      ctx.strokeStyle = m === 1 ? C.axis : C.grid;
      ctx.beginPath();
      ctx.moveTo(pad.l, Math.round(y) + 0.5);
      ctx.lineTo(pad.l + pw, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.fillStyle = C.label;
      ctx.fillText(m % 1 === 0 ? `${m}×` : `${m.toFixed(2).replace(/0$/, "")}×`, pad.l + pw + 8, y);
    }

    // vertical (real seconds) lines, labelled along the bottom
    const realSpan = s.view.x / SPEED;
    const xStep = niceStep(realSpan, 6, [1, 2, 5, 10, 20]);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let sec = xStep; sec <= realSpan + 1e-6; sec += xStep) {
      const x = pad.l + ((sec * SPEED) / s.view.x) * pw;
      ctx.strokeStyle = C.grid;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, pad.t);
      ctx.lineTo(Math.round(x) + 0.5, pad.t + ph);
      ctx.stroke();
      ctx.fillStyle = C.label;
      ctx.fillText(`${sec}s`, x, pad.t + ph + 9);
    }
  }

  function drawPreview() {
    const n = 60;
    const end = timeFor(s.view.y * 0.92);
    ctx.save();
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = hexA(C.line, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = (end * i) / n;
      const p = toScreen(t, valueAt(t));
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
    const o = toScreen(0, 1);
    drawPlane(o.x + 14, o.y - 10, -0.12, 1);
  }

  function drawPlane(x, y, angle, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1.25, 1.25);
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = C.planeInk;
    // body: nose at (12,0)
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fillStyle = C.plane;
    ctx.fill();
    ctx.stroke();
    // fold
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 4);
    ctx.stroke();
    ctx.restore();
  }

  function hexA(hex, a) {
    if (!hex.startsWith("#")) {
      const rgb = hex.match(/[\d.]+/g) || [0, 0, 0];
      return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
    }
    const h = hex.replace("#", "");
    const v = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  }

  /* ---------------- loop + sizing ---------------- */
  function needsFrames() {
    if (s.state === "flying" || s.state === "cashed") return true;
    if (s.state === "crashed") return autoLoops() || s.crashAnim < 1.6;
    return false;
  }

  function loop() {
    if (frame || !onScreen || document.hidden) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    update(dt);
    draw();
    emit();
    if (needsFrames() && onScreen && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize", resize);
  resize();

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && needsFrames()) loop();
      else if (!onScreen) stop();
    }).observe(root);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else if (needsFrames()) loop();
  });

  syncButton();
  setStatus(reducedMotion ? "Press start to fly" : "Taking off…");
  if (!reducedMotion) window.setTimeout(() => { if (s.state === "idle") startRound(); }, 1400);

  return { startRound, cashOut };
}
