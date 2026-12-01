/* =========================================================
   Pelagic Research, painted design: page behaviour.
   Loaded last on the six main pages, after site.js, which already
   opens the phone menu and fills in the reports, the contact email
   and the year. This file adds:
   - the banner painting fading in once it has loaded
   - the header turning to paper once the painting has scrolled away
   - once-only section reveals
   - the homepage cover's scroll: the painting gives way to the engraved manta, which lands on the logo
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

  /* ---------- leaving the cover (homepage): the first scroll down plays a short sequence set as a natural-history
     plate, and the page holds still while it plays (as on aldaron.com), so it is seen in full however hard the reader
     scrolls. The words lift away and the painting fades into the paper while the engraved manta inks on, with a
     dictionary entry for "pelagic" beneath it; then the manta swims up and lands on the header logo, the page is let
     go, and it glides down to the latest report. The styles live in home.css (.is-playing, .is-flying). It plays once
     per visit: once the cover is out of sight it gets its painting back, so scrolling up shows the painting, and later
     loads in the same browser session skip it. Without this script (or with reduced motion) the cover is an ordinary
     first screen. ---------- */
  const stage = document.querySelector(".stage");
  const swim = stage && stage.querySelector(".ink-swim");
  const brandMark = document.querySelector(".site-header .brand img");
  const PLAYED = "pr-cover-played";
  const playedThisSession = () => { try { return sessionStorage.getItem(PLAYED) === "1"; } catch { return false; } };
  if (cover && swim && brandMark && scrollY < 10 && !playedThisSession() && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stage.classList.add("is-live");
    const rise = swim.querySelector(".ink-rise");
    const inkManta = swim.querySelector(".ink-manta");
    const caption = stage.querySelector(".plate-caption");
    const sheet = stage.nextElementSibling;
    const latest = document.getElementById("latest-section") || sheet;
    const RATIO = 582 / 1200;  // the engraving's height to width
    const HOLD = 2300;         // ms the plate shows before the manta swims off
    const SWIM = 1000;         // ms, matches the swim transitions in home.css
    const SAFETY = 6000;       // ms: the page is always let go by then, whatever happens
    const DOWN_KEYS = ["ArrowDown", "PageDown", "End", " ", "Spacebar"];
    let big = 0, phase = "waiting", touchY = null;
    const place = () => {      // the engraving sits large, a little above the middle, with the plate caption beneath
      const vw = root.clientWidth, vh = innerHeight;
      big = vw < 900 ? vw * 0.8 : Math.min(vw * 0.4, 600);
      const cy = vh * 0.4;
      inkManta.style.width = `${big}px`;
      swim.style.translate = `${vw / 2 - big / 2}px 0`;
      rise.style.translate = `0 ${cy - (big * RATIO) / 2}px`;
      caption.style.top = `${cy + (big * RATIO) / 2 + 28}px`;
    };
    // ---- holding the page still while it plays
    const held = () => phase === "playing" || phase === "flying";
    const block = (e) => { if (held()) e.preventDefault(); };
    const hold = (on) => { root.style.overflow = on ? "hidden" : ""; };
    // ---- the cover gets its painting back once it is out of sight, so scrolling up later shows the painting
    const settle = (fade) => {
      phase = "done";
      if (fade) cover.classList.add("is-settling");
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      [stage, cover].forEach((el) => el.classList.remove("is-playing", "is-flying"));
      stage.classList.remove("is-live");
      [swim, rise, inkManta, caption, brandMark].forEach((el) => el.removeAttribute("style"));
    };
    const release = () => {
      if (phase === "released" || phase === "done") return;
      phase = "released";
      hold(false);
      brandMark.style.opacity = "";
      try { sessionStorage.setItem(PLAYED, "1"); } catch { /* private mode: it simply plays again next load */ }
      const nav = parseFloat(getComputedStyle(root).getPropertyValue("--nav-h")) || 72;
      scrollTo({ top: latest.getBoundingClientRect().top + scrollY - nav, behavior: "smooth" });
    };
    const fly = () => {
      if (phase !== "playing") return;
      phase = "flying";
      const r = brandMark.getBoundingClientRect(); // the header is fixed, so this is where it lands
      [stage, cover].forEach((el) => el.classList.add("is-flying"));
      swim.style.translate = `${r.left + r.width / 2 - big / 2}px 0`;
      rise.style.translate = `0 ${r.top + r.height / 2 - (big * RATIO) / 2}px`;
      inkManta.style.scale = String(r.width / big);
      setTimeout(release, SWIM); // the logo takes over the moment the manta arrives on it
    };
    const play = () => {
      if (phase !== "waiting") return;
      phase = "playing";
      hold(true);
      if (scrollY) scrollTo({ top: 0, behavior: "instant" });
      brandMark.style.opacity = "0";
      // the page is held at the top, so the header would stay white for the painting: put it on paper now
      document.querySelector(".site-header").classList.add("on-paper");
      place();
      [stage, cover].forEach((el) => el.classList.add("is-playing"));
      setTimeout(fly, HOLD);
      setTimeout(release, SAFETY);
    };
    // ---- what starts it: a scroll down by wheel, touch or keyboard (or the scrollbar, caught by the scroll event)
    const onWheel = (e) => { if (phase === "waiting" && e.deltaY > 0) { e.preventDefault(); play(); } else block(e); };
    const onTouchStart = (e) => { touchY = e.touches[0].clientY; };
    const onTouchMove = (e) => {
      if (phase === "waiting" && touchY !== null && touchY - e.touches[0].clientY > 8) { e.preventDefault(); play(); }
      else block(e);
    };
    const onKey = (e) => {
      if (!DOWN_KEYS.includes(e.key) || e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (phase === "waiting") { e.preventDefault(); play(); } else block(e);
    };
    let lastY = 0;
    const onScroll = () => {
      const y = scrollY, goingUp = y < lastY;
      lastY = y;
      if (phase === "waiting" && y > 12) play();
      else if (phase === "released") {
        const nav = parseFloat(getComputedStyle(root).getPropertyValue("--nav-h")) || 72;
        if (sheet.getBoundingClientRect().top <= nav + 1) settle(false); // the cover is out of sight, under the header
        else if (goingUp) settle(true);                                  // heading back up early: the painting fades back in
      }
    };
    const onResize = () => { if (phase === "waiting" || phase === "playing") place(); };
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("touchstart", onTouchStart, { passive: true });
    addEventListener("touchmove", onTouchMove, { passive: false });
    addEventListener("keydown", onKey);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    place();
  }

  /* ---------- header: clear over the painting at the very top, on paper as soon as the page moves,
     so headings never slide underneath the menu; the cover's drift pauses once it is out of view ---------- */
  const header = document.querySelector(".site-header");
  const top = document.querySelector(".banner, .cover");
  if (header) {
    let ticking = false;
    const paper = () => { ticking = false; header.classList.toggle("on-paper", scrollY > 8); };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(paper); } }, { passive: true });
    paper();
  }
  if (top && "IntersectionObserver" in window) {
    new IntersectionObserver((entries) => { top.classList.toggle("is-off", !entries[0].isIntersecting); }).observe(top);
  }

  /* ---------- once-only reveals: anything already on screen shows at once ---------- */
  const items = [...document.querySelectorAll("[data-reveal]")];
  const show = (el) => el.classList.add("is-in");
  if (!("IntersectionObserver" in window)) items.forEach(show);
  else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -12% 0px" });
    items.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) show(el); else io.observe(el);
    });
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
      const step = (now) => {
        const p = Math.min(1, (now - start) / DURATION);
        shown.textContent = fmt(value * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = final;
      };
      requestAnimationFrame(step);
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
