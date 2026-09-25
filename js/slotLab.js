/* ==========================================================================
   slotLab.js — the playable slot UI in "World 2 · Game UI lab".

   Game UI patterns shown here (the same ones I use with PixiJS at work):
     • an explicit state machine   IDLE → SPINNING → EVALUATE → WIN → IDLE
                                   (+ ANTICIPATION and FREE_SPINS)
     • tweened counters            balance / win roll up instead of jumping
     • reel stop anticipation      the last reel slows when a feature is close
     • tiered win celebrations     win / big win / mega win, tap to skip
     • free-spin feature           banner, counter, summary
     • responsive layout           container queries: landscape ⇄ portrait
   Every step is written to the event log panel next to the game.
   ========================================================================== */
import {
  REELS, ROWS, LINES, SYMBOLS, FREE_SPINS, SCATTER_NEEDED, BET_STEPS, START_BALANCE,
  spinGrid, evaluate, wantsAnticipation, drawSymbol
} from "./slotMath.js?v=20260925n";

const LINE_COLORS = ["#bb3d1c", "#2d55c8", "#127a50", "#8a4fd6", "#c07a00"];
const FILLER = 14; // symbols that scroll past per reel before it stops

export function createSlotLab(root) {
  if (!root) return null;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const q = (sel) => root.querySelector(sel);
  const el = {
    machine: q("[data-slot]"),
    reels: [...root.querySelectorAll("[data-reel]")],
    lines: q("[data-lines]"),
    balance: q("[data-balance]"),
    bet: q("[data-bet]"),
    win: q("[data-win]"),
    spin: q("[data-spin]"),
    betDown: q("[data-bet-down]"),
    betUp: q("[data-bet-up]"),
    turbo: q("[data-turbo]"),
    refill: q("[data-refill]"),
    msg: q("[data-msg]"),
    banner: q("[data-banner]"),
    bannerTitle: q("[data-banner-title]"),
    bannerAmount: q("[data-banner-amount]"),
    bannerHint: q("[data-banner-hint]"),
    free: q("[data-free]"),
    freeLeft: q("[data-free-left]"),
    states: [...root.querySelectorAll("[data-state-node]")],
    log: q("[data-log]"),
    live: q("[data-slot-live]"),
    orient: [...root.querySelectorAll("button[data-orient]")],
    device: q("[data-device-frame-lab]")
  };

  const s = {
    state: "IDLE",
    balance: START_BALANCE,
    betIndex: 1,
    shownBalance: START_BALANCE,
    shownWin: 0,
    grid: spinGrid(),
    turbo: false,
    freeLeft: 0,
    freeTotal: 0,
    spins: 0
  };

  const bet = () => BET_STEPS[s.betIndex];
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const wait = (ms) => new Promise((r) => window.setTimeout(r, reducedMotion ? 0 : ms));
  const speed = () => (s.turbo ? 0.45 : 1);

  /* ---------------- rendering helpers ---------------- */
  const cellHTML = (sym) =>
    `<div class="slot-cell" data-sym="${sym}"><svg aria-hidden="true"><use href="#s-${sym}" /></svg></div>`;

  function paintReel(reelIndex, symbols) {
    const strip = el.reels[reelIndex].querySelector(".slot-strip");
    strip.style.height = `${(symbols.length / ROWS) * 100}%`;
    strip.style.transform = "translateY(0)";
    strip.innerHTML = symbols.map(cellHTML).join("");
  }

  function paintGrid() {
    s.grid.forEach((col, i) => paintReel(i, col));
    el.reels.forEach((r, i) => r.setAttribute("aria-label", `Reel ${i + 1}: ${s.grid[i].map((x) => SYMBOLS[x].label).join(", ")}`));
  }

  function setState(next, note) {
    s.state = next;
    el.machine.dataset.state = next;
    el.states.forEach((n) => n.classList.toggle("is-on", n.dataset.stateNode === next));
    if (note) log(note);
    syncControls();
  }

  function log(text, kind = "") {
    const li = document.createElement("li");
    if (kind) li.className = `is-${kind}`;
    const t = new Date();
    li.innerHTML = `<span>${String(t.getMinutes()).padStart(2, "0")}:${String(t.getSeconds()).padStart(2, "0")}</span><span>${text}</span>`;
    el.log.prepend(li);
    while (el.log.children.length > 7) el.log.lastElementChild.remove();
  }

  function syncControls() {
    const busy = s.state !== "IDLE";
    const inFree = s.freeLeft > 0;
    const broke = s.balance < BET_STEPS[0] && !inFree;
    el.spin.disabled = busy || broke || (s.balance < bet() && !inFree);
    el.betDown.disabled = busy || inFree || s.betIndex === 0;
    el.betUp.disabled = busy || inFree || s.betIndex === BET_STEPS.length - 1 || BET_STEPS[s.betIndex + 1] > s.balance;
    el.refill.hidden = !broke || busy;
    el.bet.textContent = fmt(bet());
    el.spin.querySelector("span").textContent = busy ? (s.state === "WIN" ? "Win!" : "Spinning") : "Spin";
    el.free.hidden = !inFree && s.state !== "FREE_SPINS";
    el.freeLeft.textContent = String(s.freeLeft);
  }

  /* tweened counter: rolls the displayed value to the target */
  function tween(key, target, node, ms) {
    const from = s[key];
    if (reducedMotion || ms <= 0 || from === target) {
      s[key] = target;
      node.textContent = fmt(target);
      return Promise.resolve();
    }
    const start = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const k = Math.min(1, (now - start) / ms);
        const eased = 1 - Math.pow(1 - k, 3);
        s[key] = from + (target - from) * eased;
        node.textContent = fmt(s[key]);
        if (k < 1) requestAnimationFrame(step);
        else { s[key] = target; resolve(); }
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------------- reels ---------------- */
  function spinReel(i, finalSymbols, duration) {
    const reel = el.reels[i];
    const strip = reel.querySelector(".slot-strip");
    const current = s.grid[i];
    if (reducedMotion) {
      paintReel(i, finalSymbols);
      return Promise.resolve();
    }
    const filler = Array.from({ length: FILLER + i * 3 }, () => drawSymbol());
    const all = [...finalSymbols, ...filler, ...current]; // top → bottom
    strip.innerHTML = all.map(cellHTML).join("");
    strip.style.height = `${(all.length / ROWS) * 100}%`;
    const fromY = `-${((all.length - ROWS) / all.length) * 100}%`;
    reel.classList.add("is-spinning");
    const anim = strip.animate(
      [
        { transform: `translateY(${fromY})` },
        { transform: "translateY(1.6%)", offset: 0.92 },
        { transform: "translateY(0)" }
      ],
      { duration, easing: "cubic-bezier(.3,.1,.25,1)", fill: "forwards" }
    );
    return anim.finished.then(() => {
      reel.classList.remove("is-spinning");
      reel.classList.add("is-landed");
      window.setTimeout(() => reel.classList.remove("is-landed"), 300);
      anim.cancel();
      paintReel(i, finalSymbols);
    });
  }

  /* ---------------- win presentation ---------------- */
  function clearWins() {
    el.lines.innerHTML = "";
    root.querySelectorAll(".slot-cell.is-win").forEach((c) => c.classList.remove("is-win"));
    el.machine.classList.remove("has-win");
  }

  function showLines(wins) {
    const box = el.lines.getBoundingClientRect();
    el.lines.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const paths = wins.map((w) => {
      const pts = w.rows.map((row, reel) => {
        const cell = el.reels[reel].querySelectorAll(".slot-cell")[row];
        cell?.classList.add("is-win");
        const r = cell.getBoundingClientRect();
        return `${(r.left + r.width / 2 - box.left).toFixed(1)},${(r.top + r.height / 2 - box.top).toFixed(1)}`;
      });
      return `<polyline points="${pts.join(" ")}" stroke="${LINE_COLORS[w.line]}" />`;
    });
    el.lines.innerHTML = paths.join("");
    el.machine.classList.add("has-win");
  }

  function scatterCells() {
    s.grid.forEach((col, reel) => col.forEach((sym, row) => {
      if (sym === "star") el.reels[reel].querySelectorAll(".slot-cell")[row]?.classList.add("is-win");
    }));
  }

  let skipBanner = null;
  function banner(title, amount, hint, tier, ms) {
    el.banner.hidden = false;
    el.banner.dataset.tier = tier;
    el.bannerTitle.textContent = title;
    el.bannerAmount.textContent = amount;
    el.bannerHint.textContent = hint;
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.banner.hidden = true;
        skipBanner = null;
        resolve();
      };
      skipBanner = finish;
      window.setTimeout(finish, reducedMotion ? 900 : ms);
    });
  }
  el.banner.addEventListener("click", () => skipBanner?.());

  /* ---------------- one round ---------------- */
  async function spin() {
    if (s.state !== "IDLE") return;
    const inFree = s.freeLeft > 0;
    if (!inFree && s.balance < bet()) return;

    clearWins();
    s.spins += 1;
    if (inFree) {
      s.freeLeft -= 1;
      setState("FREE_SPINS", `free spin ${FREE_SPINS - s.freeLeft}/${FREE_SPINS} · bet ${fmt(bet())}`);
    } else {
      s.balance -= bet();
      tween("shownBalance", s.balance, el.balance, 250);
      s.shownWin = 0;
      el.win.textContent = "0";
    }
    el.msg.textContent = inFree ? "Free spin!" : "Good luck!";
    setState("SPINNING", `<b>spin()</b> bet=${fmt(bet())}${inFree ? " (free)" : ""}`);

    const next = spinGrid();
    const anticipate = wantsAnticipation(next);
    const base = 620 * speed();
    const jobs = [0, 1, 2].map((i) => {
      let d = base + i * 260 * speed();
      if (i === 2 && anticipate) d += 1300 * speed();
      return spinReel(i, next[i], d);
    });
    if (anticipate) {
      jobs[1].then(() => {
        el.reels[2].classList.add("is-anticipating");
        setState("ANTICIPATION", "2 scatters landed → <b>slow reel 3</b>");
        el.msg.textContent = "One more star…";
      });
    }
    await Promise.all(jobs);
    el.reels[2].classList.remove("is-anticipating");
    s.grid = next;
    el.reels.forEach((r, i) => r.setAttribute("aria-label", `Reel ${i + 1}: ${s.grid[i].map((x) => SYMBOLS[x].label).join(", ")}`));

    const result = evaluate(s.grid, bet());
    setState("EVALUATE", `evaluate() → ${result.wins.length} line${result.wins.length === 1 ? "" : "s"}, ${result.scatters} scatter${result.scatters === 1 ? "" : "s"}`);
    await wait(120);

    if (result.total > 0) {
      showLines(result.wins);
      const x = result.total / bet();
      const tier = x >= 15 ? "mega" : x >= 5 ? "big" : "win";
      setState("WIN", `win <b>${fmt(result.total)}</b> (${x.toFixed(1)}×) · tier: ${tier}`, "win");
      const names = [...new Set(result.wins.map((w) => SYMBOLS[w.symbol].label))];
      el.msg.textContent = `${result.wins.length} line${result.wins.length === 1 ? "" : "s"}: ${names.join(" + ")}`;
      announce(`You won ${fmt(result.total)}.`);
      if (inFree) s.freeTotal += result.total;
      s.balance += result.total;
      const rollMs = tier === "win" ? 700 : 1600;
      const rolls = [tween("shownWin", s.shownWin + result.total, el.win, rollMs * speed()), tween("shownBalance", s.balance, el.balance, rollMs * speed())];
      if (tier !== "win") {
        await banner(tier === "mega" ? "MEGA WIN" : "BIG WIN", fmt(result.total), "tap to skip", tier, 2600 * speed());
      }
      await Promise.all(rolls);
      await wait(tier === "win" ? 500 * speed() : 200);
    } else {
      el.msg.textContent = result.scatters === 2 ? "So close — 2 stars!" : "No win this time";
    }

    // scatter feature (base game only, no retrigger)
    if (!inFree && result.scatters >= SCATTER_NEEDED) {
      scatterCells();
      s.freeLeft = FREE_SPINS;
      s.freeTotal = 0;
      setState("FREE_SPINS", `${result.scatters} scatters → <b>${FREE_SPINS} free spins</b>`, "feature");
      announce(`${FREE_SPINS} free spins awarded.`);
      await banner("FREE SPINS", `×${FREE_SPINS}`, "starting…", "feature", 2000);
    }

    if (s.freeLeft > 0) {
      setState("IDLE");
      await wait(450 * speed());
      return spin(); // free spins play themselves
    }
    if (inFree) {
      setState("WIN", `free spins total <b>${fmt(s.freeTotal)}</b>`, "feature");
      await banner("FEATURE WIN", fmt(s.freeTotal), "5 free spins", "feature", 2200);
    }
    fitBet();
    setState("IDLE", s.state === "IDLE" ? undefined : "back to <b>IDLE</b>");
  }

  /* never leave the player stuck: if the bet is more than the balance, step it down */
  function fitBet() {
    if (s.freeLeft > 0 || s.balance >= bet()) return;
    let i = s.betIndex;
    while (i > 0 && BET_STEPS[i] > s.balance) i -= 1;
    if (i !== s.betIndex && BET_STEPS[i] <= s.balance) {
      s.betIndex = i;
      log(`bet lowered to <b>${fmt(bet())}</b> to fit the balance`);
      el.msg.textContent = `Bet lowered to ${fmt(bet())}`;
    }
  }

  function announce(text) {
    if (el.live) el.live.textContent = text;
  }

  /* ---------------- controls ---------------- */
  el.spin.addEventListener("click", spin);
  el.betDown.addEventListener("click", () => { s.betIndex = Math.max(0, s.betIndex - 1); log(`bet → ${fmt(bet())}`); syncControls(); });
  el.betUp.addEventListener("click", () => { s.betIndex = Math.min(BET_STEPS.length - 1, s.betIndex + 1); log(`bet → ${fmt(bet())}`); syncControls(); });
  el.turbo.addEventListener("click", () => {
    s.turbo = !s.turbo;
    el.turbo.setAttribute("aria-pressed", String(s.turbo));
    log(`turbo ${s.turbo ? "on" : "off"}`);
  });
  el.refill.addEventListener("click", () => {
    s.balance = START_BALANCE;
    tween("shownBalance", s.balance, el.balance, 600);
    log("balance refilled (virtual credits)");
    syncControls();
  });
  // space bar spins while the machine has focus (never hijacks page scrolling)
  el.machine.addEventListener("keydown", (e) => {
    if (e.key !== " " || e.target.closest("button")) return;
    e.preventDefault();
    if (skipBanner) skipBanner();
    else spin();
  });

  // landscape ⇄ portrait preview
  el.orient.forEach((b) => b.addEventListener("click", () => {
    el.device.dataset.orient = b.dataset.orient;
    el.orient.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    clearWins();
    log(`layout → <b>${b.dataset.orient}</b> (container query)`);
  }));

  // redraw lines if the layout changes while a win is shown
  // (only width changes move the cells; height changes from the message line do not)
  if ("ResizeObserver" in window) {
    let lastWidth = 0;
    new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w !== lastWidth && lastWidth && el.machine.classList.contains("has-win")) clearWins();
      lastWidth = w;
    }).observe(el.machine);
  }

  paintGrid();
  el.balance.textContent = fmt(s.balance);
  el.win.textContent = "0";
  setState("IDLE", "ready · 1,000 virtual credits");
  return { spin };
}
