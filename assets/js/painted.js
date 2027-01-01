/* =========================================================
   Pelagic Research, painted design: page behaviour.
   Loaded last on the six main pages, after site.js, which already
   opens the phone menu and fills in the reports, the contact email
   and the year. This file adds:
   - the banner painting fading in once it has loaded
   - the header turning to paper once the painting has scrolled away
   - once-only section reveals
   - the homepage definition: pinned while the paper slides up over it, with resting points
   - the sliding underline under the research filters
   - the "Copy email" confirmation on the contact page
   ========================================================= */

(function () {
  const root = document.documentElement;

  /* ---------- a phone's screen height, held still. Phone browsers slide their bars away while the reader scrolls, and
     in some of them (apps' built-in browsers, Chrome on iPhone) the page is then told the screen has grown: everything
     sized from the height grew with it, and the drawings, which fill their frames, zoomed in mid-scroll. So on a touch
     screen both heights are measured once and kept (--screen-s, --screen-l) until the width changes, as when the phone
     is turned. Elsewhere the variables are never set and the stylesheets use the live heights.
     .is-short (route.css) marks a screen too short for the pinned steps' roomy layout, by the held height on a phone
     so the layout doesn't switch halfway down the page either. ---------- */
  const SHORT_SCREEN = 720;
  const markShort = (height) => root.classList.toggle("is-short", height <= SHORT_SCREEN);
  if (matchMedia("(hover: none) and (pointer: coarse)").matches) {
    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    let heldWidth = 0;
    const hold = () => {
      if (root.clientWidth === heldWidth) return;   // not innerWidth: a pinch zoom changes that
      heldWidth = root.clientWidth;
      document.body.append(probe);
      [["--screen-s", "100svh"], ["--screen-l", "100vh"]].forEach(([name, height]) => {
        probe.style.cssText = `position: fixed; top: 0; width: 0; visibility: hidden; height: 100vh; height: ${height}`;
        root.style.setProperty(name, `${probe.getBoundingClientRect().height}px`);
      });
      probe.remove();
      markShort(parseFloat(root.style.getPropertyValue("--screen-s")));
    };
    hold();
    addEventListener("resize", hold);
  } else {
    markShort(innerHeight);
    addEventListener("resize", () => markShort(innerHeight));
  }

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

  /* ---------- the feel of the scroll: with a mouse wheel or trackpad the page follows the hand and coasts to a stop,
     instead of jumping a step per notch. It only ever goes as far as the reader scrolled. Touch, the keyboard, the
     scrollbar and the browser's own jumps stay as they are, and with reduced motion so does the wheel. ---------- */
  const glider = (() => {
    const PACE = 10.8;            // how fast the page closes on where the wheel has sent it, per second
    const root = document.documentElement;
    let to = 0, at = 0, raf = 0, last = 0, flight = null;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; flight = null; };
    const put = (y) => {
      try { scrollTo({ top: y, behavior: "instant" }); } catch (e) { scrollTo(0, y); }   // older Safari doesn't know "instant"
      dispatchEvent(new Event("coverscroll"));   // the homepage cover moves in the same frame as the page
    };
    const most = () => root.scrollHeight - innerHeight;
    const step = (now) => {
      if (Math.abs(scrollY - at) > 2) return stop();   // something else moved the page: it has the reins
      const dt = Math.min(.05, Math.max(0, now - last) / 1000); last = now;
      to = Math.min(most(), Math.max(0, to));   // the page may have become shorter on the way
      if (flight) {
        const t = Math.min(1, Math.max(0, now - flight.t0) / flight.ms);
        at = flight.from + (to - flight.from) * (1 - Math.pow(1 - t, 4)) ;
        if (t >= 1) flight = null;
      } else at += (to - at) * (1 - Math.exp(-PACE * dt));
      const there = !flight && Math.abs(to - at) < .4;
      if (there) at = to;
      put(at); at = there ? at : Math.abs(scrollY - at) > 1 ? scrollY : at;
      raf = there ? 0 : requestAnimationFrame(step);
    };
    const start = () => { if (!raf) { at = scrollY; last = performance.now(); raf = requestAnimationFrame(step); } };
    // a box that scrolls by itself (a menu, the photo album) keeps the wheel until it reaches its end
    const inBox = (el, dy) => {
      for (; el && el !== document.body && el !== root; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
        if (getComputedStyle(el).overscrollBehaviorY !== "auto" || (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)) return true;
      }
      return false;
    };
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("glides");
      addEventListener("wheel", (e) => {
        if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if (getComputedStyle(root).overflowY === "hidden" || getComputedStyle(document.body).overflowY === "hidden" || inBox(e.target, e.deltaY)) return;
        e.preventDefault();
        const dy = e.deltaY * (e.deltaMode === 1 ? 100 / 3 : e.deltaMode === 2 ? innerHeight : 1);
        if (flight || !raf) { flight = null; to = scrollY; }
        to = Math.min(most(), Math.max(0, to + dy));
        start();
      }, { passive: false });
      ["touchstart", "keydown", "mousedown"].forEach((type) => addEventListener(type, stop, { passive: true }));
    }
    return { to(y) { stop(); to = Math.min(most(), Math.max(0, y)); flight = { from: scrollY, t0: performance.now(), ms: 1100 }; start(); } };
  })();

  /* ---------- the homepage always reloads at the top: a reload is a fresh look at the definition, not a return to the
     spot where the last visit's glide stopped. Back and forward still return the reader to where they were. ---------- */
  const entryHero = document.querySelector(".entry-hero");
  if (entryHero && "scrollRestoration" in history) {
    const how = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (how && how.type === "reload") { history.scrollRestoration = "manual"; scrollTo(0, 0); }
    addEventListener("pagehide", () => { history.scrollRestoration = "auto"; });
  }

  /* ---------- the homepage cover stays pinned while the paper slides up over it (the sticky part is in home.css), its
     words fading out and lifting a little as it goes. The reader's scroll alone drives it: it stops wherever they stop.
     With reduced motion it is an ordinary page that scrolls. ---------- */
  if (entryHero && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const entry = entryHero.querySelector(".entry");
    const sheet = document.querySelector(".sheet");
    const cue = entryHero.querySelector(".cue");
    const restY = () => (sheet ? sheet.offsetTop : entryHero.offsetHeight);
    let ticking = false;
    const draw = () => {
      ticking = false;
      const p = Math.min(1, Math.max(0, scrollY / Math.max(1, restY())));
      entry.style.opacity = p ? String(Math.max(0, 1 - p / 0.6)) : "";   // gone just before the paper reaches it
      entry.style.visibility = p > 0.6 ? "hidden" : "";
      entry.style.translate = p ? `0 ${(-p * 56).toFixed(1)}px` : "";
      entryHero.style.visibility = p >= 1 ? "hidden" : "";   // fully covered: nothing to show through
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener("coverscroll", draw);
    if (cue) cue.addEventListener("click", (e) => { e.preventDefault(); glider.to(restY());
      const next = e.detail === 0 && document.querySelector(cue.getAttribute("href"));   // from the keyboard: the focus goes along
      if (next) { next.setAttribute("tabindex", "-1"); next.style.outline = "none"; next.focus({ preventScroll: true }); }
    });
    addEventListener("resize", draw);
    draw();
  }

  /* ---------- homepage depth gauge: a hairline in the right margin that reads the page as a descent through the
     ocean's zones (real zone depths), one zone per section. It appears once the cover is passed, only where the
     margin is wide enough (polish.css), and is decorative, so screen readers skip it. ---------- */
  if (entryHero) {
    const ZONES = [
      ["#latest-section", "Epipelagic", 0, 200],
      ["#program", "Mesopelagic", 200, 1000],
      [".coverage", "Bathypelagic", 1000, 4000],
      ["#contact", "Abyssopelagic", 4000, 6000],
    ].map(([sel, name, from, to]) => ({ el: document.querySelector(sel), name, from, to })).filter((z) => z.el);
    const MAX_DEPTH = 6000;
    if (ZONES.length) {
      const gauge = document.createElement("div");
      gauge.className = "depth";
      gauge.setAttribute("aria-hidden", "true");
      gauge.innerHTML = `<div class="depth-rail"><span class="depth-fill"></span>${ZONES.map(() => "<i></i>").join("")}`
        + `<span class="depth-mark"><b class="depth-m"></b><span class="depth-zone"></span></span></div>`;
      document.body.append(gauge);
      const rail = gauge.querySelector(".depth-rail");
      const fill = gauge.querySelector(".depth-fill");
      const mark = gauge.querySelector(".depth-mark");
      const metres = gauge.querySelector(".depth-m");
      const zoneName = gauge.querySelector(".depth-zone");
      const ticks = [...gauge.querySelectorAll("i")];
      ZONES.forEach((z, i) => { ticks[i].style.top = `${(z.from / MAX_DEPTH) * 100}%`; });
      let ticking = false;
      const draw = () => {
        ticking = false;
        if (!rail.offsetHeight) return;   // hidden on narrower screens
        const line = scrollY + innerHeight * 0.4;   // the reading line, a little above the middle of the screen
        const tops = ZONES.map((z) => z.el.getBoundingClientRect().top + scrollY);
        const end = document.documentElement.scrollHeight - innerHeight * 0.6 - 2;   // 2px of slack, so rounding never stops it short of 6,000 m
        let depth = 0, zone = null;
        ZONES.forEach((z, i) => {
          const from = tops[i], to = i + 1 < ZONES.length ? tops[i + 1] : end;
          if (line >= from) { zone = z; depth = z.from + (z.to - z.from) * Math.min(1, (line - from) / Math.max(1, to - from)); }
        });
        const p = depth / MAX_DEPTH;
        fill.style.transform = `scaleY(${p.toFixed(4)})`;
        mark.style.transform = `translateY(${(p * rail.offsetHeight).toFixed(1)}px)`;
        metres.textContent = `${Math.round(depth).toLocaleString("en-US")} m`;
        zoneName.textContent = zone ? zone.name : "";
        ticks.forEach((t, i) => t.classList.toggle("is-past", depth >= ZONES[i].from && zone !== null));
        gauge.classList.toggle("is-on", zone !== null);
        // no colour switching here: polish.css draws the gauge in difference against whatever is behind it
      };
      addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
      addEventListener("resize", draw);
      addEventListener("load", draw);
      draw();
    }
  }

  /* ---------- header: clear at the very top, on paper as soon as the page moves,
     so headings never slide underneath the menu ---------- */
  const header = document.querySelector(".site-header");
  const top = document.querySelector(".banner");
  if (header) {
    let ticking = false;
    const paper = () => { ticking = false; header.classList.toggle("on-paper", scrollY > 8); };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(paper); } }, { passive: true });
    paper();
  }
  if (top && "IntersectionObserver" in window) {
    new IntersectionObserver((entries) => { top.classList.toggle("is-off", !entries[0].isIntersecting); }).observe(top);
  }

  /* ---------- section headings rise in word by word as their block is revealed (the motion is in polish.css).
     Plain words are wrapped one by one; an emphasised phrase rises as one piece, so its underline stays whole. ---------- */
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const SKIP = ".visually-hidden, .route-title, .story-label, #latest h2, .site-footer h2";
    document.querySelectorAll("main h2").forEach((h) => {
      if (h.matches(SKIP) || !h.closest("[data-reveal]") || h.querySelector(".w")) return;
      let i = 0;
      const piece = () => {
        const w = document.createElement("span");
        w.className = "w";
        w.style.setProperty("--i", String(i++));
        return w;
      };
      const wrap = (node) => {
        [...node.childNodes].forEach((c) => {
          if (c.nodeType === 1) { const w = piece(); c.replaceWith(w); w.append(c); return; }
          if (c.nodeType !== 3 || !c.textContent.trim()) return;
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = piece();
            w.textContent = part;
            frag.append(w);
          });
          c.replaceWith(frag);
        });
      };
      wrap(h);
      h.setAttribute("data-split", "");
    });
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
    const opening = !!document.querySelector(".banner.plain");
    const reveal = (el) => { show(el); pending.delete(el); io.unobserve(el); };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) reveal(e.target); });
    }, { rootMargin: "0px 0px -10% 0px" });
    items.forEach((el) => {
      // on the plain-banner pages, whatever is on screen at load fades in as one, with the page index (polish.css)
      if (inView(el)) { if (opening) el.classList.add("is-first"); show(el); return; }
      el.classList.add("is-pending");
      pending.add(el);
      io.observe(el);
    });
    // a long block (a report, the privacy notice) would play its entrance once, out of sight below the screen: so its
    // paragraphs, figures and side panels each fade in as they come up instead. The report is drawn by site.js on
    // DOMContentLoaded, so this runs after it.
    const watch = (el) => {
      if (inView(el) || el.offsetHeight === 0) return;
      el.setAttribute("data-reveal", "");
      el.classList.add("is-pending");
      pending.add(el);
      io.observe(el);
    };
    document.addEventListener("DOMContentLoaded", () => {
      document.querySelectorAll(".fine-print > *, #report .prose > *, #report .report-aside > *").forEach(watch);
    });
    let sweepTimer = 0;
    const sweep = () => pending.forEach((el) => { if (inView(el)) reveal(el); });
    addEventListener("scroll", () => { clearTimeout(sweepTimer); sweepTimer = setTimeout(sweep, 120); }, { passive: true });
  }
  // releases the subtitle and page index (held in polish.css) so they start with the blocks marked .is-first above
  document.documentElement.classList.add("is-opened");



  /* ---------- the call's numbers count up once, the first time they come into view ---------- */
  // site.js draws the latest-report card and the report header on DOMContentLoaded; this runs right after it.
  document.addEventListener("DOMContentLoaded", () => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const NUM = /^([^\d+\-−]*)([+\-−]?)(\d[\d,]*)(\.\d+)?(%?)$/;
    const figures = [...document.querySelectorAll("#latest .specimen dd, #report-hero .call-fig b, .ledger-upside .lu-fig, .report-card .upside, .report-aside .stat .value.up, .report-aside .stat .value.down")]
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

  /* ---------- price range: with a mouse, the bar names the marker nearest the pointer (bear, price, target, bull).
     The figure's own label already reads every value to screen readers, so the chip is for sighted pointer users. ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.querySelectorAll(".range").forEach((fig) => {
      const track = fig.querySelector(".range-track");
      const marks = [...fig.querySelectorAll("[data-tip]")];
      if (!track || marks.length < 2) return;
      const xs = marks.map((m) => parseFloat(m.style.getPropertyValue("--x")));
      const tip = document.createElement("span");
      tip.className = "range-tip";
      tip.setAttribute("aria-hidden", "true");
      track.append(tip);
      fig.classList.add("has-tips");
      let hot = null;
      track.addEventListener("pointermove", (e) => {
        const r = track.getBoundingClientRect();
        const at = ((e.clientX - r.left) / r.width) * 100;
        let k = 0;
        xs.forEach((x, i) => { if (Math.abs(x - at) < Math.abs(xs[k] - at)) k = i; });
        const m = marks[k];
        if (m === hot) return;
        if (hot) hot.classList.remove("is-hot");
        hot = m;
        m.classList.add("is-hot");
        const label = document.createElement("b");
        label.textContent = m.dataset.val;
        tip.replaceChildren(`${m.dataset.tip} `, label);
        tip.style.setProperty("--x", String(xs[k]));
        tip.classList.toggle("at-start", xs[k] < 12);
        tip.classList.toggle("at-end", xs[k] > 88);
        fig.classList.add("is-tipping");
      });
      track.addEventListener("pointerleave", () => {
        fig.classList.remove("is-tipping");
        if (hot) hot.classList.remove("is-hot");
        hot = null;
      });
    });
  });

  /* ---------- report pages: an "On this page" list at the top of the side card, following the reader, and a thin
     line under the menu that fills as the reader moves through the report ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    const article = document.querySelector(".p-report #report .prose");
    const aside = document.querySelector(".p-report .report-aside");
    if (!article) return;
    const heads = [...article.querySelectorAll(":scope > h2")];
    const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    let links = [];
    if (aside && heads.length > 1) {
      heads.forEach((h) => { if (!h.id) h.id = slug(h.textContent); });
      const nav = document.createElement("nav");
      nav.className = "report-toc";
      nav.setAttribute("aria-label", "On this page");
      const title = document.createElement("p");
      title.textContent = "On this page";
      title.setAttribute("aria-hidden", "true");
      const ol = document.createElement("ol");
      links = heads.map((h) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = `#${h.id}`;
        a.textContent = h.textContent;
        li.append(a);
        ol.append(li);
        return a;
      });
      nav.append(title, ol);
      aside.append(nav);   // below the card; it stays in view on its own once the card has scrolled away (polish.css)
    }
    const header = document.querySelector(".site-header");
    let bar = null;
    if (header) {
      bar = document.createElement("span");
      bar.className = "read-progress";
      bar.setAttribute("aria-hidden", "true");
      header.append(bar);
    }
    let current = -1, ticking = false;
    const update = () => {
      ticking = false;
      const r = article.getBoundingClientRect();
      if (bar) {
        const p = Math.min(1, Math.max(0, (innerHeight * 0.5 - r.top) / Math.max(r.height, 1)));
        bar.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      if (!links.length) return;
      // the section being read is the last heading above the upper third of the screen
      let k = 0;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.33) k = i; });
      if (k === current) return;
      current = k;
      links.forEach((a, i) => (i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update);
    update();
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

  /* ---------- route steps (homepage "How a report gets made"): the section pins while the reader scrolls through it;
     a curved line with a stop per step fills in, one step's words show at a time, and its panel shows beside them
     (below them on phones). Short landscape phones, reduced motion and no script get the stacked list the markup
     already is. The styles live in route.css. ---------- */
  document.querySelectorAll("[data-route]").forEach((sec) => {
    const steps = [...sec.querySelectorAll(".route-step")];
    const n = steps.length;
    const run = sec.querySelector(".route-run");
    const frame = sec.querySelector(".route-frame");
    const stops = sec.querySelector(".route-stops");
    const done = sec.querySelector(".route-line .done");
    const panels = steps.map((s) => s.querySelector(".route-panel"));
    if (!n || !run || !frame || !stops || !done) return;
    const list = sec.querySelector(".route-list");
    const wide = matchMedia("(min-width: 900px), (min-height: 540px)"); // phones held upright pin too
    sec.classList.toggle("is-many", n > 4); // on phones a long route names only the step you are on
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
      [...stops.children].forEach((li, i) => { li.classList.toggle("is-on", i === k); li.classList.toggle("is-done", i < k); const b = li.querySelector("button"); if (i === k) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      done.style.strokeDashoffset = String(len * (1 - at[k]));
    };
    // the steps sit on top of one another while pinned, so the list keeps the height of the tallest one
    const fit = () => {
      if (list) list.style.setProperty("--tallest", live ? `${Math.max(...steps.map((s) => s.offsetHeight))}px` : "");
      trim(); update();
    };
    // the pinned frame is a full screen tall with the words and panel centred in it; the empty bands above and below
    // them are measured so the stylesheet can pull the blocks either side in, leaving one ordinary gap. Above the
    // frame only when the heading is hidden (wide screens): on a phone the heading sits there and keeps its space.
    const pin = sec.querySelector(".route-pin"), grid = sec.querySelector(".route-grid"), head = sec.querySelector(".route-head");
    const trim = () => {
      if (!live || !pin || !grid) { sec.style.removeProperty("--pin-top"); sec.style.removeProperty("--pin-bot"); return; }
      const kids = [...grid.children].map((c) => c.getBoundingClientRect()).filter((r) => r.height > 0);
      if (!kids.length) return;
      const pr = pin.getBoundingClientRect();
      const top = Math.max(0, Math.min(...kids.map((r) => r.top)) - pr.top), bot = Math.max(0, pr.bottom - Math.max(...kids.map((r) => r.bottom)));
      const headShown = !!head && getComputedStyle(head).display !== "none";
      sec.style.setProperty("--pin-top", `${headShown ? 0 : Math.round(top)}px`);
      sec.style.setProperty("--pin-bot", `${Math.round(bot)}px`);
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
      fit();
    };
    const decide = () => setLive(wide.matches && !still.matches);
    addEventListener("scroll", () => { if (!pending) { pending = true; requestAnimationFrame(update); } }, { passive: true });
    wide.addEventListener("change", decide);
    still.addEventListener("change", decide);
    addEventListener("resize", fit);
    decide();
    if (document.fonts) document.fonts.ready.then(fit);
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
