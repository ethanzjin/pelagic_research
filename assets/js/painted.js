/* =========================================================
   Pelagic Research, painted design: page behaviour.
   Loaded last on the six main pages, after site.js, which already
   opens the phone menu and fills in the reports, the contact email
   and the year. This file adds:
   - the banner painting fading in once it has loaded
   - the header turning to paper once the painting has scrolled away
   - once-only section reveals
   - the homepage cover's scroll: the title turns into the dictionary entry for "pelagic"
   - the homepage cover's drift pausing while it is off screen
   - the sliding underline under the research filters
   - the "Copy email" confirmation on the contact page
   ========================================================= */

(function () {
  const root = document.documentElement;

  /* ---------- the banner painting fades in only when it has to load; if the browser already has it (a page
     visited before), it is simply there from the first frame, so moving between pages shows no second flash ---------- */
  const art = document.querySelector(".banner-art");
  const artImg = art && art.querySelector("img");
  if (artImg) {
    const ready = () => art.classList.add("is-ready");
    if (artImg.complete && artImg.naturalWidth) art.classList.add("is-ready", "is-instant");
    else {
      artImg.addEventListener("load", ready, { once: true });
      artImg.addEventListener("error", ready, { once: true });
      setTimeout(ready, 2500);
    }
  }

  /* ---------- the homepage cover: its entrance starts once the painting has loaded and decoded
     and the serif font is ready, or after 3 s at most, so a first visit never misses it ---------- */
  const cover = document.querySelector(".cover");
  const coverImg = cover && cover.querySelector(".cover-art .base");
  if (coverImg) {
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      requestAnimationFrame(() => cover.classList.add("is-ready"));
    };
    const loaded = coverImg.complete && coverImg.naturalWidth
      ? Promise.resolve()
      : new Promise((resolve) => {
          coverImg.addEventListener("load", resolve, { once: true });
          coverImg.addEventListener("error", resolve, { once: true });
        });
    const decoded = loaded.then(() => (coverImg.decode ? coverImg.decode().catch(() => {}) : undefined));
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.all([decoded, fonts]).then(start);
    setTimeout(start, 3000);
  }

  /* ---------- the homepage always reloads at the top: a reload is a fresh look at the cover, not a return to the
     spot where the last visit's glide stopped. Back and forward still return the reader to where they were. ---------- */
  if (cover && "scrollRestoration" in history) {
    const how = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (how && how.type === "reload") { history.scrollRestoration = "manual"; scrollTo(0, 0); }
    addEventListener("pagehide", () => { history.scrollRestoration = "auto"; });
  }

  /* ---------- leaving the cover (homepage): the title becomes the dictionary entry. The stage is a runway the
     cover stays pinned through, and everything follows the scroll position, so it can't be skipped or stall, and it
     plays in reverse on the way back up. The painting drains into the paper and the line and button lift away;
     "Research" fades; "Pelagic" turns from white to ink, glides to the middle and settles a little smaller, respelled
     pe·lag·ic with a breath of blur; then the label, the pronunciation and the sense rise in. When the scroll stops
     partway it settles on the next resting point in the direction the reader was going (the full cover above, the
     finished entry below), so the cover is never left half dissolved; then the report slides up over it. Styles in home.css (.has-entry, .is-scrubbed).
     Without this script, or with reduced motion, the cover is an ordinary cover. ---------- */
  const stage = document.querySelector(".stage");
  const headSwap = stage && stage.querySelector(".head-swap");
  if (cover && headSwap && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stage.classList.add("has-entry");
    const coverArt = cover.querySelector(".cover-art");
    const research = cover.querySelectorAll("h1 .word")[1];
    const headA = headSwap.querySelector(".head-a"), headB = headSwap.querySelector(".head-b");
    const lifting = [cover.querySelector(".line"), cover.querySelector(".actions")].filter(Boolean);
    const cue = cover.querySelector(".cue");
    const [entryNo, entryIpa, entrySense] = cover.querySelectorAll(".entry-bit");
    const siteHeader = document.querySelector(".site-header");
    const REST = 0.8;   // the resting point on the finished entry, as a share of the pinned scroll
    const SETTLE_AFTER = 220;   // ms of stillness before a scroll stopped partway glides on to a resting point
    const END = 0.92;   // the entry is complete a little before the cover lets go
    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    const span = (p, a, b) => clamp01((p - a) / (b - a));
    const smooth = (t) => t * t * (3 - 2 * t);
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const inkMix = (t) => `rgb(${Math.round(255 - 233 * t)}, ${Math.round(255 - 231 * t)}, ${Math.round(255 - 226 * t)})`;
    // position within the cover from offsets, which ignore the entrance animation's transforms
    const offsetIn = (el) => {
      let x = 0, y = 0;
      for (let n = el; n && n !== cover; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { x, y };
    };
    let geo = null, queued = false;
    const measure = () => {
      const vw = root.clientWidth, vh = innerHeight;
      const at = offsetIn(headSwap), w = headSwap.offsetWidth, h = headSwap.offsetHeight;
      const font = parseFloat(getComputedStyle(headSwap).fontSize);
      const size = Math.min(font, Math.max(44, vw * 0.055), 72);
      const cy = vh * 0.42;
      geo = { dx: vw / 2 - (at.x + w / 2), dy: cy - (at.y + h / 2), s: size / font, run: Math.max(1, stage.offsetHeight - vh) };
      entryNo.style.top = `${cy - size * 0.62 - 34}px`;
      entryIpa.style.top = `${cy + size * 0.58 + 4}px`;
      entrySense.style.top = `${cy + size * 0.58 + 44}px`;
    };
    const rise = (el, t) => { el.style.opacity = t; el.style.transform = t < 1 ? `translateY(${((1 - t) * 8).toFixed(2)}px)` : ""; };
    const draw = () => {
      queued = false;
      if (!geo) measure();
      const p = clamp01(scrollY / (geo.run * END));
      if (p > 0) cover.classList.add("is-scrubbed");
      const fade = smooth(span(p, 0, 0.45));
      coverArt.style.opacity = fade ? 1 - fade : "";
      const lift = smooth(span(p, 0, 0.18));
      lifting.forEach((el) => { el.style.opacity = lift ? 1 - lift : ""; el.style.transform = lift ? `translateY(${(-24 * lift).toFixed(2)}px)` : ""; });
      if (cue) cue.style.opacity = lift ? 0.75 * (1 - lift) : "";
      const gone = smooth(span(p, 0.05, 0.3));
      research.style.opacity = gone ? 1 - gone : "";
      const m = easeInOut(span(p, 0.12, 0.62));
      headSwap.style.transform = m ? `translate(${(geo.dx * m).toFixed(2)}px, ${(geo.dy * m).toFixed(2)}px) scale(${(1 + (geo.s - 1) * m).toFixed(4)})` : "";
      const ink = smooth(span(p, 0.12, 0.45));
      headA.style.color = ink ? inkMix(ink) : "";
      headA.style.textShadow = ink ? `0 1px 24px rgba(5, 26, 30, ${(0.35 * (1 - ink)).toFixed(3)})` : "";
      const swap = smooth(span(p, 0.46, 0.62));
      const blur = Math.sin(swap * Math.PI) * 2;          // a breath of blur while the spelling changes
      headA.style.opacity = swap ? 1 - swap : "";
      headB.style.opacity = swap || "";
      headA.style.filter = headB.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
      rise(entryNo, smooth(span(p, 0.5, 0.64)));
      rise(entryIpa, smooth(span(p, 0.56, 0.7)));
      rise(entrySense, smooth(span(p, 0.62, 0.76)));
      // the header stays clear and white while the painting is still showing behind it
      const painted = fade < 0.5;
      root.classList.toggle("cover-painted", painted);
      if (siteHeader) siteHeader.classList.toggle("on-paper", scrollY > 8 && !painted);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    addEventListener("scroll", queue, { passive: true });
    // resting points: once the scroll has been still for a moment partway through the cover, it glides on to the next
    // stop in the direction the reader was going. Done here rather than with CSS scroll-snap, because a snap point at
    // the top pulled a notched mouse wheel back after every notch, so the reader could never leave the cover.
    // The glide is timed here rather than left to the browser's smooth scroll, which is quick and can't be slowed:
    // an unhurried ease that takes longer the further it has to go, and lets go the moment the reader takes over.
    const GLIDE_MIN = 900, GLIDE_MAX = 1400;   // ms, for the shortest and the longest glides
    let lastY = scrollY, heading = 1, settleTimer = 0, glide = 0;
    const stopGlide = () => { cancelAnimationFrame(glide); glide = 0; };
    const glideTo = (to) => {
      stopGlide();
      const from = scrollY, dist = to - from;
      const ms = GLIDE_MIN + (GLIDE_MAX - GLIDE_MIN) * Math.min(1, Math.abs(dist) / (geo.run * REST));
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        scrollTo({ top: Math.round(from + dist * easeInOut(t)), behavior: "instant" });
        glide = t < 1 ? requestAnimationFrame(step) : 0;
      };
      glide = requestAnimationFrame(step);
    };
    ["wheel", "touchstart", "keydown", "mousedown"].forEach((type) => addEventListener(type, stopGlide, { passive: true }));
    const settle = () => {
      if (!geo || glide) return;
      const restY = Math.round(geo.run * REST), y = scrollY;
      if (y <= 2 || y >= restY - 2) return;
      glideTo(heading < 0 ? 0 : restY);
    };
    addEventListener("scroll", () => {
      const y = scrollY;
      if (y !== lastY) heading = Math.sign(y - lastY);
      lastY = y;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, SETTLE_AFTER);
    }, { passive: true });
    addEventListener("resize", () => { geo = null; queue(); });
    if (document.fonts) document.fonts.ready.then(() => { geo = null; queue(); });
    draw();
  }

  /* ---------- header: clear over the painting at the very top, on paper as soon as the page moves,
     so headings never slide underneath the menu; the cover's drift pauses once it is out of view ---------- */
  const header = document.querySelector(".site-header");
  const top = document.querySelector(".banner, .cover");
  if (header) {
    let ticking = false;
    const paper = () => { ticking = false; header.classList.toggle("on-paper", scrollY > 8 && !root.classList.contains("cover-painted")); };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(paper); } }, { passive: true });
    paper();
  }
  if (top && "IntersectionObserver" in window) {
    new IntersectionObserver((entries) => { top.classList.toggle("is-off", !entries[0].isIntersecting); }).observe(top);
  }

  /* ---------- once-only reveals: anything already on screen shows at once ---------- */
  // Content is visible unless this script is watching it: only blocks below the fold get .is-pending (the CSS hides
  // just those), and a scroll check backs up the observer, so nothing can stay hidden if the observer never reports.
  const items = [...document.querySelectorAll("[data-reveal]")];
  const show = (el) => el.classList.add("is-in");
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) items.forEach(show);
  else {
    const pending = new Set();
    const reveal = (el) => { show(el); pending.delete(el); io.unobserve(el); };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) reveal(e.target); });
    }, { rootMargin: "0px 0px -4% 0px" });
    items.forEach((el) => {
      if (inView(el)) { show(el); return; }
      el.classList.add("is-pending");
      pending.add(el);
      io.observe(el);
    });
    let sweepTimer = 0;
    const sweep = () => pending.forEach((el) => { if (inView(el)) reveal(el); });
    addEventListener("scroll", () => { clearTimeout(sweepTimer); sweepTimer = setTimeout(sweep, 120); }, { passive: true });
  }

  /* ---------- footers credit the paintings on the report cards, straight from reports.js ---------- */
  const credits = (window.PELAGIC_REPORTS || []).filter((r) => r.plate && r.plate.credit).map((r) => r.plate.credit);
  document.querySelectorAll("[data-plate-credits]").forEach((el) => {
    if (credits.length) el.innerHTML = `Report paintings: ${credits.join("; ")}, public domain, courtesy of The Metropolitan Museum of Art. `;
  });

  /* ---------- the call's numbers count up once, the first time they come into view ---------- */
  // site.js draws the latest-report card and the report header on DOMContentLoaded; this runs right after it.
  document.addEventListener("DOMContentLoaded", () => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const NUM = /^([^\d+\-−]*)([+\-−]?)(\d[\d,]*)(\.\d+)?(%?)$/;
    const figures = [...document.querySelectorAll("#latest .specimen dd, #report-hero .call-fig b")]
      .filter((el) => NUM.test(el.textContent.trim()));
    if (still || !figures.length || !("IntersectionObserver" in window)) return;
    const count = (el) => {
      if (document.hidden) return;   // nobody is watching: leave the real figure in place
      const final = el.textContent.trim();
      const [, pre, sign, whole, frac = "", post] = final.match(NUM);
      const value = parseFloat((whole + frac).replace(/,/g, ""));
      const places = frac ? frac.length - 1 : 0;
      // screen readers get the final figure at once; only the visible copy counts
      const shown = document.createElement("span");
      const spoken = document.createElement("span");
      shown.setAttribute("aria-hidden", "true");
      spoken.className = "visually-hidden";
      spoken.textContent = final;
      el.replaceChildren(shown, spoken);
      el.style.fontVariantNumeric = "tabular-nums";
      const fmt = (v) => pre + sign + v.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places }) + post;
      const start = performance.now();
      const DURATION = 1100;
      // The real figure is the page's own text (site.js and the build both write it); the count only ever ends on it.
      // A timer finishes it too, in case animation frames stop (a background tab), so it can't stall partway.
      let done = false;
      const finish = () => { if (!done) { done = true; el.textContent = final; } };
      const step = (now) => {
        if (done) return;
        const p = Math.min(1, (now - start) / DURATION);
        shown.textContent = fmt(value * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step); else finish();
      };
      requestAnimationFrame(step);
      setTimeout(finish, DURATION + 200);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { count(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.6 });
    figures.forEach((el) => io.observe(el));
  });

  /* ---------- research filters: the ink line slides to the chosen sector (site.js sets aria-pressed) ---------- */
  const tabs = document.querySelector(".tabs");
  const ink = tabs && tabs.querySelector(".tab-ink");
  if (ink) {
    const move = () => {
      const t = tabs.querySelector('[aria-pressed="true"]');
      if (!t) return;
      ink.style.width = `${t.offsetWidth}px`;
      ink.style.transform = `translateX(${t.offsetLeft}px)`;
    };
    new MutationObserver(move).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
    addEventListener("resize", move);
    ink.style.transition = "none";
    move();
    requestAnimationFrame(() => requestAnimationFrame(() => { ink.style.transition = ""; }));
  }

  /* ---------- route steps (homepage "How a report gets made"): on wide screens the section pins while the reader
     scrolls through it; a curved line with a stop per step fills in, one step's words show at a time, and its panel
     shows beside them. Phones, reduced motion and no script get the stacked list the markup already is. The styles
     live in route.css. ---------- */
  document.querySelectorAll("[data-route]").forEach((sec) => {
    const steps = [...sec.querySelectorAll(".route-step")];
    const n = steps.length;
    const run = sec.querySelector(".route-run");
    const frame = sec.querySelector(".route-frame");
    const stops = sec.querySelector(".route-stops");
    const done = sec.querySelector(".route-line .done");
    const panels = steps.map((s) => s.querySelector(".route-panel"));
    if (!n || !run || !frame || !stops || !done) return;
    const wide = matchMedia("(min-width: 900px)");
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const at = steps.map((_, i) => (n === 1 ? 0.5 : 0.016 + (i * 0.968) / (n - 1))); // where each stop sits along the line
    let live = false, current = -1, len = 0, built = false, pending = false;
    const build = () => {      // the stops are placed on the drawn line, so they wait until it is shown
      if (built) return;
      built = true;
      len = done.getTotalLength();
      done.style.strokeDasharray = String(len);
      // a resting point in the middle of each step's stretch of scrolling (route.css snaps to them)
      steps.forEach((_, i) => {
        const mark = document.createElement("span");
        mark.className = "route-snap";
        mark.style.top = `calc((100% - 100vh) * ${(i + 0.5) / n})`;
        run.appendChild(mark);
      });
      steps.forEach((s, i) => {
        const pt = done.getPointAtLength(len * at[i]);
        const li = document.createElement("li");
        li.style.left = `${pt.x / 5}%`;
        li.style.top = `${pt.y}px`;
        li.innerHTML = `<button type="button"><span class="dot"></span></button><span class="lab"></span>`;
        li.querySelector("button").setAttribute("aria-label", `Step ${i + 1}: ${s.querySelector("h3").textContent}`);
        li.querySelector(".lab").textContent = s.dataset.label || "";
        li.querySelector("button").addEventListener("click", () => {
          const span = run.offsetHeight - innerHeight;
          scrollTo({ top: run.getBoundingClientRect().top + scrollY + span * ((i + 0.5) / n), behavior: "smooth" });
        });
        stops.appendChild(li);
      });
    };
    const show = (k) => {
      if (k === current) return;
      current = k;
      steps.forEach((s, i) => s.classList.toggle("is-on", i === k));
      // the step's panel shows; on a pile (.is-stack) the earlier ones stay beneath it
      panels.forEach((p, i) => { if (p) { p.classList.toggle("is-on", i === k); p.classList.toggle("is-past", i < k); } });
      [...stops.children].forEach((li, i) => { li.classList.toggle("is-on", i === k); li.classList.toggle("is-done", i < k); });
      done.style.strokeDashoffset = String(len * (1 - at[k]));
    };
    const update = () => {
      pending = false;
      if (!live) return;
      const span = run.offsetHeight - innerHeight;
      const p = Math.min(1, Math.max(0, -run.getBoundingClientRect().top / Math.max(span, 1)));
      show(Math.min(n - 1, Math.floor(p * n)));
    };
    const setLive = (on) => {
      if (on === live) return;
      live = on;
      sec.classList.toggle("is-live", on);
      // each panel sits under its step in the stacked list, and in the frame beside the words when pinned
      panels.forEach((p, i) => { if (p) (on ? frame : steps[i]).appendChild(p); });
      current = -1;
      if (on) { build(); update(); }
      else { steps.forEach((s) => s.classList.remove("is-on")); panels.forEach((p) => p && p.classList.remove("is-on", "is-past")); }
    };
    const decide = () => setLive(wide.matches && !still.matches);
    addEventListener("scroll", () => { if (!pending) { pending = true; requestAnimationFrame(update); } }, { passive: true });
    wide.addEventListener("change", decide);
    still.addEventListener("change", decide);
    decide();
  });

  /* ---------- copy email: a short confirmation beside the button ---------- */
  document.querySelectorAll("[data-copy-email]").forEach((btn) => {
    let bubble, timer;
    btn.addEventListener("click", async () => {
      if (!bubble) {
        bubble = document.createElement("span");
        bubble.className = "copy-bubble";
        bubble.setAttribute("role", "status");
        btn.parentElement.append(bubble); // beside the button, so its accessible name stays "Copy email"
      }
      const email = typeof SITE !== "undefined" ? SITE.contactEmail : "";
      try {
        await navigator.clipboard.writeText(email);
        bubble.textContent = "Copied";
      } catch {
        bubble.textContent = email;
      }
      bubble.hidden = false;
      bubble.classList.add("is-on");
      clearTimeout(timer);
      timer = setTimeout(() => bubble.classList.remove("is-on"), 1600);
    });
  });
})();
