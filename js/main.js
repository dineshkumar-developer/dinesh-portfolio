import { createCrashDemo } from "./crashDemo.js?v=20260925n";
import { createSlotLab } from "./slotLab.js?v=20260925n";

const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const embedded = window.self !== window.top; // this page running inside its own live preview
const SITE_URL = "https://dineshkumar-developer.github.io/dinesh-portfolio/";

if (embedded) document.documentElement.classList.add("is-embedded");

initHud();
initScrollKeeper();
initMenu();
initShare();
initSplitHeadings();
initReveals();
initSeam();
initFilter();
initTabs();
initShots();
initTilt();
createSlotLab(document.querySelector("[data-lab]"));
initDevice();
initFlow();
initCopy();
initLevelKeys();
initYear();

/* ---------- toast ---------- */
let toastTimer = 0;
function toast(message) {
  const el = document.querySelector("[data-toast]");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("is-visible"), 2200);
}

/* ---------- HUD: scroll state, XP bar, current level, active link ---------- */
function initHud() {
  const hud = document.querySelector("[data-hud]");
  if (!hud) return;
  const lvl = hud.querySelector("[data-hud-lvl]");
  const name = hud.querySelector("[data-hud-name]");
  const links = new Map([...hud.querySelectorAll(".hud__nav a")].map((a) => [a.getAttribute("href").slice(1), a]));

  let frame = 0;
  const update = () => {
    frame = 0;
    hud.classList.toggle("is-scrolled", window.scrollY > 12);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    hud.style.setProperty("--progress", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
  };
  update();
  window.addEventListener("scroll", () => { frame ||= requestAnimationFrame(update); }, { passive: true });
  window.addEventListener("resize", () => { frame ||= requestAnimationFrame(update); });

  if (!("IntersectionObserver" in window)) return;
  const setLevel = (section) => {
    lvl.textContent = `LVL ${section.dataset.level}`;
    name.textContent = section.dataset.levelName;
    links.forEach((a) => a.classList.remove("is-active"));
    // the nav has one link per world; map sub-sections onto it
    const id = section.id === "quest" ? "profile" : section.id;
    links.get(id)?.classList.add("is-active");
  };
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && setLevel(e.target)),
    { rootMargin: "-40% 0px -55% 0px" }
  );
  document.querySelectorAll("[data-level]").forEach((s) => io.observe(s));
}

/* ---------- keep the reader in the same place when the phone rotates ----------
   The page is much taller in portrait than in landscape, so the same scrollY lands in a
   different section after a rotation. Remember which section is under the header (and how
   far into it) and scroll back to that spot whenever the viewport WIDTH changes. Height-only
   changes (mobile address bar showing/hiding) are ignored. */
function initScrollKeeper() {
  const sections = [...document.querySelectorAll("main > section")];
  if (!sections.length) return;
  const headerOffset = () => (document.querySelector("[data-hud]")?.offsetHeight || 64) + 8;
  let anchor = null;
  let width = window.innerWidth;
  let restoring = 0;

  const remember = () => {
    if (restoring) return;
    const y = headerOffset();
    const el = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }) || sections[0];
    const r = el.getBoundingClientRect();
    anchor = { el, ratio: r.height ? (y - r.top) / r.height : 0, atTop: window.scrollY < 4 };
  };
  const restore = () => {
    if (!anchor) return;
    if (anchor.atTop) { window.scrollTo({ top: 0, behavior: "instant" }); return; }
    const r = anchor.el.getBoundingClientRect();
    const top = window.scrollY + r.top + anchor.ratio * r.height - headerOffset();
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  };

  let frame = 0;
  window.addEventListener("scroll", () => { frame ||= requestAnimationFrame(() => { frame = 0; remember(); }); }, { passive: true });
  window.addEventListener("resize", () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    // restore now, then again once late layout (images, fonts, phones reporting size late) settles
    window.clearTimeout(restoring);
    requestAnimationFrame(restore);
    restoring = window.setTimeout(() => { restore(); restoring = 0; remember(); }, 350);
  });
  remember();
}

/* ---------- pause menu (level select) ---------- */
function initMenu() {
  const menu = document.querySelector("[data-menu]");
  const openers = document.querySelectorAll("[data-menu-open]");
  if (!menu) return;
  let lastFocus = null;

  const open = () => {
    lastFocus = document.activeElement;
    menu.hidden = false;
    document.body.style.overflow = "hidden";
    openers.forEach((b) => b.setAttribute("aria-expanded", "true"));
    menu.querySelector(".pause__list a")?.focus();
  };
  const close = (restoreFocus = true) => {
    if (menu.hidden) return;
    menu.hidden = true;
    document.body.style.overflow = "";
    openers.forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (restoreFocus) lastFocus?.focus?.();
  };

  openers.forEach((b) => b.addEventListener("click", open));
  menu.querySelector("[data-menu-close]")?.addEventListener("click", () => close());
  menu.addEventListener("click", (e) => {
    if (e.target === menu) close();
    if (e.target.closest(".pause__list a")) close(false);
  });
  document.addEventListener("keydown", (e) => {
    if (menu.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      // keep focus inside the dialog
      const items = [...menu.querySelectorAll("a, button")];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const list = [...menu.querySelectorAll(".pause__list a")];
      const i = list.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length].focus();
    }
  });
  window.matchMedia?.("(min-width: 1181px)").addEventListener?.("change", (e) => e.matches && close(false));
}

/* ---------- share: native sheet on phones, popover elsewhere ---------- */
function initShare() {
  const panel = document.querySelector("[data-share-panel]");
  const buttons = document.querySelectorAll("[data-share]");
  if (!panel || !buttons.length) return;
  const url = embedded ? SITE_URL : (location.protocol.startsWith("http") ? location.href.split("#")[0] : SITE_URL);
  const title = "Dinesh Kumar S — Game Developer + Front-End Developer";
  const text = "Check out Dinesh's portfolio — two playable games and a lot of game UI.";
  const u = encodeURIComponent(url);
  const targets = {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${u}`,
    email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`
  };
  panel.querySelectorAll("[data-share-to]").forEach((a) => { a.href = targets[a.dataset.shareTo]; });

  let anchor = null;
  const place = (btn) => {
    const r = btn.getBoundingClientRect();
    const w = panel.offsetWidth || 300;
    const left = Math.min(Math.max(12, r.right - w), window.innerWidth - w - 12);
    const below = r.bottom + 10;
    const top = below + 230 > window.innerHeight ? Math.max(12, r.top - 240) : below;
    panel.style.left = `${left}px`;
    panel.style.right = "auto";
    panel.style.top = `${top}px`;
  };
  const close = () => { panel.hidden = true; anchor?.setAttribute("aria-expanded", "false"); anchor = null; };

  buttons.forEach((btn) => {
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const coarse = window.matchMedia?.("(pointer: coarse)").matches;
      if (navigator.share && coarse) {
        try { await navigator.share({ title, text, url }); return; } catch (err) { if (err?.name === "AbortError") return; }
      }
      if (!panel.hidden && anchor === btn) return close();
      anchor = btn;
      panel.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      place(btn);
      panel.querySelector("button, a")?.focus();
    });
  });
  panel.querySelector("[data-share-copy]")?.addEventListener("click", async () => {
    (await copyText(url)) ? toast("Link copied — thanks for sharing!") : toast("Couldn't copy — the link is " + url);
    close();
  });
  panel.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
  document.addEventListener("click", (e) => { if (!panel.hidden && !panel.contains(e.target)) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { const a = anchor; close(); a?.focus(); } });
  window.addEventListener("resize", () => !panel.hidden && anchor && place(anchor));
  window.addEventListener("scroll", () => !panel.hidden && close(), { passive: true });
}

/* ---------- headings rise in letter by letter; letters jump on hover ---------- */
function initSplitHeadings() {
  if (reducedMotion) return;
  document.querySelectorAll(".section-head h2, .world__title").forEach((heading) => {
    const text = heading.textContent.trim().replace(/\s+/g, " ");
    heading.setAttribute("aria-label", text);
    let i = 0;
    const frag = document.createDocumentFragment();
    text.split(" ").forEach((word, index) => {
      if (index) frag.append(" ");
      const w = document.createElement("span");
      w.className = "word";
      w.setAttribute("aria-hidden", "true");
      for (const letter of word) {
        const c = document.createElement("span");
        c.className = "char";
        c.style.setProperty("--i", String(i++));
        c.textContent = letter;
        w.append(c);
      }
      frag.append(w);
    });
    heading.replaceChildren(frag);
    heading.classList.add("split");
    const host = heading.closest(".reveal");
    const done = () => window.setTimeout(() => heading.classList.add("is-done"), 700 + i * 22);
    if (!host || host.classList.contains("is-in")) done();
    else new MutationObserver((_, obs) => {
      if (host.classList.contains("is-in")) { obs.disconnect(); done(); }
    }).observe(host, { attributes: true, attributeFilter: ["class"] });
  });
}

/* ---------- reveal on scroll ---------- */
function initReveals() {
  const items = [...document.querySelectorAll(".reveal")];
  if (reducedMotion || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }
  document.querySelectorAll(".title .reveal").forEach((el, i) => el.style.setProperty("--delay", `${0.05 + i * 0.08}s`));
  document.querySelectorAll(".carts, .notes, .toolbelt").forEach((group) => {
    [...group.children].forEach((el, i) => el.style.setProperty("--delay", `${(i % 6) * 0.06}s`));
  });
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    }),
    { rootMargin: "0px 0px -6% 0px", threshold: 0.06 }
  );
  items.forEach((el) => io.observe(el));
}

/* ---------- the seam: drag between the game and its code ---------- */
function initSeam() {
  const seam = document.querySelector("[data-seam]");
  if (!seam) return;
  const stage = seam.querySelector(".seam__stage");
  const handle = seam.querySelector("[data-seam-handle]");
  const live = Object.fromEntries([...seam.querySelectorAll("[data-live]")].map((el) => [el.dataset.live, el]));
  let split = 55;

  const set = (value, animate = false) => {
    split = Math.max(0, Math.min(100, value));
    seam.classList.toggle("is-animating", animate);
    seam.style.setProperty("--split", `${split}%`);
    seam.style.setProperty("--split-n", String(split));
    handle.setAttribute("aria-valuenow", String(Math.round(split)));
    handle.setAttribute("aria-valuetext", `${Math.round(split)}% game, ${Math.round(100 - split)}% code`);
    if (animate) window.setTimeout(() => seam.classList.remove("is-animating"), 750);
  };

  const fromPointer = (e) => {
    const r = stage.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 100);
  };
  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add("is-dragging");
    fromPointer(e);
  });
  handle.addEventListener("pointermove", (e) => handle.hasPointerCapture(e.pointerId) && fromPointer(e));
  const end = (e) => { handle.classList.remove("is-dragging"); if (handle.hasPointerCapture?.(e.pointerId)) handle.releasePointerCapture(e.pointerId); };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  handle.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 20 : 5;
    const map = { ArrowLeft: split - step, ArrowRight: split + step, Home: 0, End: 100 };
    if (e.key in map) { e.preventDefault(); set(map[e.key], e.key === "Home" || e.key === "End"); }
  });
  seam.querySelectorAll("[data-seam-go]").forEach((b) => b.addEventListener("click", () => set(Number(b.dataset.seamGo), true)));

  // teach the interaction once: the code slides in from the right. Narrow screens
  // need the whole game to play it, so there the code only peeks in and back out.
  const narrow = stage.getBoundingClientRect().width < 520;
  if (narrow) set(100);
  if (!reducedMotion) {
    set(100);
    window.setTimeout(() => set(narrow ? 58 : 55, true), 1600);
    if (narrow) window.setTimeout(() => set(100, true), 4200);
  }

  // live values from the running round
  const fmt = (n) => n.toFixed(2);
  const write = (key, value) => { if (live[key] && live[key].textContent !== value) live[key].textContent = value; };
  createCrashDemo(seam.querySelector("[data-crash]"), {
    onTick({ state, t, mult, crashPoint }) {
      seam.dataset.state = state;
      write("state", state);
      write("t", fmt(t));
      write("mult", fmt(mult));
      write("payout", fmt(mult));
      if (crashPoint) write("crash", `${fmt(crashPoint)}  // boom`);
      else if (live.crash && !live.crash.querySelector(".t-c")) live.crash.innerHTML = '<span class="t-c">/* hidden */</span>';
    }
  });
}

/* ---------- level select filter ---------- */
function initFilter() {
  const group = document.querySelector("[data-filter]");
  const carts = [...document.querySelectorAll("[data-carts] .cart")];
  if (!group) return;
  group.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter-by]");
    if (!btn) return;
    const by = btn.dataset.filterBy;
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    carts.forEach((c) => c.classList.toggle("is-dim", by !== "all" && !c.dataset.kind.split(" ").includes(by)));
  });
}

/* ---------- accessible tabs ---------- */
function initTabs() {
  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const select = (tab, focus = false) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls"))?.toggleAttribute("hidden", !on);
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab));
      tab.addEventListener("keydown", (e) => {
        const next = { ArrowRight: tabs[(i + 1) % tabs.length], ArrowLeft: tabs[(i - 1 + tabs.length) % tabs.length], Home: tabs[0], End: tabs[tabs.length - 1] }[e.key];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });
}

/* ---------- game screenshots: thumbnails swap the main image ---------- */
function initShots() {
  document.querySelectorAll("[data-shots]").forEach((root) => {
    const main = root.querySelector("[data-shot-main]");
    const thumbs = [...root.querySelectorAll(".thumb")];
    thumbs.forEach((thumb) => thumb.addEventListener("click", () => {
      if (thumb.getAttribute("aria-pressed") === "true") return;
      thumbs.forEach((t) => t.setAttribute("aria-pressed", String(t === thumb)));
      main.classList.add("is-swapping");
      const img = new Image();
      img.onload = img.onerror = () => {
        main.src = thumb.dataset.src;
        main.alt = thumb.dataset.alt;
        requestAnimationFrame(() => main.classList.remove("is-swapping"));
      };
      img.src = thumb.dataset.src;
    }));
  });
}

/* ---------- screenshots tilt toward the mouse ---------- */
function initTilt() {
  if (reducedMotion || !window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;
  document.querySelectorAll(".shot").forEach((shot) => {
    shot.addEventListener("pointermove", (e) => {
      const r = shot.getBoundingClientRect();
      shot.classList.add("is-tilting");
      shot.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2)}deg`);
      shot.style.setProperty("--rx", `${(-((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(2)}deg`);
    });
    shot.addEventListener("pointerleave", () => {
      shot.classList.remove("is-tilting");
      shot.style.setProperty("--ry", "0deg");
      shot.style.setProperty("--rx", "0deg");
    });
  });
}

/* ---------- live responsive preview: this site inside a device, on an auto-tour ---------- */
function initDevice() {
  const root = document.querySelector("[data-device]");
  if (!root) return;
  const viewport = root.querySelector("[data-device-viewport]");
  const frame = root.querySelector("[data-device-frame]");
  const screen = root.querySelector("[data-device-screen]");
  const size = root.querySelector("[data-device-size]");
  const label = root.querySelector("[data-tour-label]");
  const tourBtn = root.querySelector("[data-tour-toggle]");
  const controlBtn = root.querySelector("[data-take-control]");
  const stops = [
    ["top", "Title screen"], ["levels", "Level select"], ["profile", "Player profile"], ["quest", "Quest log"],
    ["games", "World 1 · Games"], ["game-ui", "World 2 · Game UI lab"], ["web", "World 3 · Web"],
    ["skills", "Inventory"], ["contact", "Continue?"]
  ];
  const DWELL = 2800;
  let width = 390;
  let iframe = null;
  let ready = false;
  let touring = !reducedMotion;
  let inView = false;
  let stop = 0;
  let timer = 0;

  const fit = () => {
    const avail = viewport.clientWidth - 32;
    const scale = Math.min(1, avail / width);
    frame.style.setProperty("--dw", String(width));
    frame.style.setProperty("--scale", scale.toFixed(4));
    size.textContent = `${width} px${scale < 1 ? ` · shown at ${Math.round(scale * 100)}%` : ""}`;
  };
  root.querySelectorAll("[data-device-w]").forEach((b) => b.addEventListener("click", () => {
    width = Number(b.dataset.deviceW);
    root.dataset.kind = b.dataset.deviceKind;
    root.querySelectorAll("[data-device-w]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    fit();
  }));
  if ("ResizeObserver" in window) new ResizeObserver(fit).observe(viewport);
  fit();

  if (embedded) {
    // this copy is the one being previewed: don't nest another copy inside it
    label.textContent = "Preview inside a preview";
    tourBtn.hidden = controlBtn.hidden = true;
    return;
  }

  const setTourUI = () => {
    tourBtn.setAttribute("aria-pressed", String(touring));
    tourBtn.textContent = touring ? "Pause tour" : "Play tour";
    root.classList.toggle("is-touring", touring);
  };
  setTourUI();

  const goTo = (i) => {
    if (!ready) return;
    stop = (i + stops.length) % stops.length;
    const [id, name] = stops[stop];
    try {
      const doc = iframe.contentDocument;
      const target = doc?.getElementById(id);
      if (target) iframe.contentWindow.scrollTo({ top: target.getBoundingClientRect().top + iframe.contentWindow.scrollY, behavior: reducedMotion ? "auto" : "smooth" });
    } catch { /* cross-origin preview: nothing to drive */ }
    label.textContent = `Now showing: ${name}`;
  };
  const schedule = () => {
    window.clearTimeout(timer);
    if (touring && inView && ready && !document.hidden) timer = window.setTimeout(() => { goTo(stop + 1); schedule(); }, DWELL);
  };

  const load = () => {
    if (iframe) return;
    iframe = document.createElement("iframe");
    iframe.src = "./index.html?preview=1";
    iframe.title = "Live preview of this portfolio";
    iframe.setAttribute("tabindex", "-1");
    iframe.addEventListener("load", () => {
      ready = true;
      root.classList.add("is-ready");
      goTo(0);
      label.textContent = touring ? "Now showing: Title screen" : "Live · scroll inside the device";
      schedule();
    });
    screen.append(iframe);
  };

  tourBtn.addEventListener("click", () => {
    touring = !touring;
    setTourUI();
    if (touring) { root.classList.remove("is-controlled"); controlBtn.textContent = "Take control"; goTo(stop + 1); }
    else label.textContent = "Tour paused";
    schedule();
  });
  controlBtn.addEventListener("click", () => {
    const controlled = root.classList.toggle("is-controlled");
    controlBtn.textContent = controlled ? "Stop controlling" : "Take control";
    if (controlled) {
      touring = false;
      setTourUI();
      label.textContent = "You're in control · scroll and click inside";
      iframe?.setAttribute("tabindex", "0");
      iframe?.focus();
    } else {
      iframe?.setAttribute("tabindex", "-1");
      label.textContent = "Tour paused";
    }
    schedule();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView) load();
      schedule();
    }, { rootMargin: "200px 0px" }).observe(root);
  } else { inView = true; load(); }
  document.addEventListener("visibilitychange", schedule);
}

/* ---------- spine tool workflow illustration ---------- */
function initFlow() {
  const root = document.querySelector("[data-flow]");
  if (!root) return;
  const steps = [...root.querySelectorAll("[data-step]")];
  const loops = root.querySelector("[data-flow-loops]");
  let step = -1;
  let timer = 0;
  let count = 0;

  const go = (n) => {
    step = n;
    root.dataset.step = String(n);
    steps.forEach((s, i) => s.classList.toggle("is-on", i <= n));
  };
  if (reducedMotion) { go(3); loops.textContent = "3"; return; }

  const tick = () => {
    if (step < 3) go(step + 1);
    else {
      count += 1;
      loops.textContent = String(count);
      if (count % 4 === 0) { go(-1); root.removeAttribute("data-step"); step = -1; }
    }
  };
  const start = () => { if (!timer) timer = window.setInterval(tick, 1500); };
  const stop = () => { window.clearInterval(timer); timer = 0; };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(root);
  } else start();
  steps.forEach((s, i) => s.addEventListener("mouseenter", () => { go(i); }));
}

/* ---------- copy email ---------- */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.cssText = "position:fixed;opacity:0";
    document.body.append(field);
    field.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    field.remove();
    return ok;
  }
}
function initCopy() {
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (await copyText(button.dataset.copy)) {
        button.textContent = "Copied ✓";
        button.classList.add("is-done");
        toast("Email copied to clipboard");
        window.setTimeout(() => { button.textContent = "Copy"; button.classList.remove("is-done"); }, 2200);
      } else {
        toast("Couldn't copy — please select the address instead");
      }
    });
  });
}

/* ---------- press 0–7 to jump to a level (like a game menu) ---------- */
function initLevelKeys() {
  const targets = ["top", "profile", "quest", "games", "game-ui", "web", "skills", "contact"];
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.("input, textarea, select, [contenteditable], [role='slider'], [role='tab']")) return;
    if (!document.querySelector("[data-menu]")?.hidden && !/^[0-7]$/.test(e.key)) return;
    if (!/^[0-7]$/.test(e.key)) return;
    const el = document.getElementById(targets[Number(e.key)]);
    if (!el) return;
    const menu = document.querySelector("[data-menu]");
    if (menu && !menu.hidden) menu.querySelector("[data-menu-close]")?.click();
    el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
  });
}

function initYear() {
  const el = document.querySelector("[data-year]");
  if (el) el.textContent = String(new Date().getFullYear());
}
