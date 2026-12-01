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

  /* ---------- the banner painting fades in only once it has loaded ---------- */
  const art = document.querySelector(".banner-art");
  const artImg = art && art.querySelector("img");
  if (artImg) {
    const ready = () => art.classList.add("is-ready");
    if (artImg.complete && artImg.naturalWidth) requestAnimationFrame(ready);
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

  /* ---------- scrolling from the cover (homepage): the words lift away, the painting fades into the paper
     while the engraved manta appears in its place, then the manta flies up and lands on the header logo.
     It plays once per visit: after the manta lands, the stage folds away (the page is shifted so nothing on
     screen moves) and the cover goes back to an ordinary painted first screen, so scrolling back up shows the
     painting instead of replaying, and later loads in the same browser session skip it entirely.
     The cover is pinned inside .stage, which is only made tall here, so without this script (or with reduced
     motion) the cover is an ordinary first screen. Kept light: sizes and positions are measured once (and on
     resize), and each scroll frame only changes opacity and transform. ---------- */
  const stage = document.querySelector(".stage");
  const inkManta = stage && stage.querySelector(".ink-manta");
  const brandMark = document.querySelector(".site-header .brand img");
  const PLAYED = "pr-cover-played";
  const playedThisSession = () => { try { return sessionStorage.getItem(PLAYED) === "1"; } catch { return false; } };
  if (cover && inkManta && brandMark && !playedThisSession() && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stage.classList.add("is-live");
    const coverArt = cover.querySelector(".cover-art");
    const words = cover.querySelector(".cover-text");
    const cue = cover.querySelector(".cue");
    const line = stage.querySelector(".manta-line");
    const sheet = stage.nextElementSibling;
    const RATIO = 582 / 1200; // the engraving's height to width
    const clamp = (v) => Math.min(1, Math.max(0, v));
    const out = (t) => 1 - Math.pow(1 - t, 3);
    const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const mix = (a, b, t) => a + (b - a) * t;
    let m = null;        // measurements
    let last = "";       // the last state drawn, so a frame that changes nothing writes nothing
    let landed = false;  // the manta has reached the logo at least once
    let lastY = scrollY;
    let pending = false;
    const measure = () => {
      const vw = root.clientWidth, vh = innerHeight;
      const big = vw < 900 ? vw * 0.8 : Math.min(vw * 0.42, 640);
      const r = brandMark.getBoundingClientRect(); // the header is fixed, so this holds while scrolling
      m = { vh, big, start: stage.offsetTop, run: stage.offsetHeight - vh, sheetTop: sheet ? sheet.offsetTop : Infinity,
            x0: vw / 2, y0: vh * 0.44, x1: r.left + r.width / 2, y1: r.top + r.height / 2, s1: r.width / big };
      inkManta.style.width = `${big}px`;
      line.style.top = `${m.y0 + (big * RATIO) / 2 + 30}px`;
      last = "";
    };
    // fold the stage away and give the cover back its painting; the page is shifted by exactly the height removed,
    // so the report under the reader's eyes stays put
    const settle = (fade) => {
      removeEventListener("scroll", request);
      removeEventListener("resize", onResize);
      try { sessionStorage.setItem(PLAYED, "1"); } catch { /* private mode: it simply plays again next load */ }
      const before = sheet ? sheet.getBoundingClientRect().top : 0;
      if (fade) cover.classList.add("is-settling");
      stage.classList.remove("is-live");
      [words, cue, coverArt, inkManta, line, brandMark].forEach((el) => el.removeAttribute("style"));
      const after = sheet ? sheet.getBoundingClientRect().top : 0;
      scrollTo({ top: scrollY + (after - before), behavior: "instant" });
    };
    const draw = () => {
      pending = false;
      const y = scrollY, goingUp = y < lastY;
      lastY = y;
      const p = clamp((y - m.start) / m.run);
      if (p >= 1) landed = true;
      if (landed && y >= m.sheetTop) return settle(false);   // the cover is out of sight: fold it away unseen
      if (landed && goingUp) return settle(true);             // heading back up: the painting fades back in, no replay
      const key = p.toFixed(4);
      if (key === last) return;
      last = key;
      // 1. the words lift away first, and stop taking clicks once gone
      const w = clamp(p / 0.16);
      words.style.opacity = cue.style.opacity = String(1 - w);
      words.style.visibility = cue.style.visibility = w >= 1 ? "hidden" : "";
      words.style.transform = w ? `translate3d(0, ${-40 * w}px, 0)` : "";
      // 2. the painting fades into the paper
      coverArt.style.opacity = String(1 - out(clamp(p / 0.4)));
      // 3. the engraving appears large where the painting was, then flies up and lands on the header logo
      const appear = out(clamp((p - 0.1) / 0.28));
      const fly = inOut(clamp((p - 0.58) / 0.34));
      const home = fly > 0.97;
      const cx = mix(m.x0, m.x1, fly), cy = mix(m.y0, m.y1, fly) + 12 * (1 - appear);
      inkManta.style.transform = `translate3d(${cx - m.big / 2}px, ${cy - (m.big * RATIO) / 2}px, 0) scale(${mix(1, m.s1, fly)})`;
      inkManta.style.opacity = String(home ? 0 : appear);
      brandMark.style.opacity = p > 0.1 && !home ? "0" : "";
      // 4. the tagline settles under the engraving, and clears before it flies
      line.style.opacity = String(clamp((p - 0.32) / 0.14) * (1 - clamp((p - 0.56) / 0.08)));
    };
    const request = () => { if (!pending) { pending = true; requestAnimationFrame(draw); } };
    const onResize = () => { measure(); request(); };
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", onResize);
    if (document.fonts) document.fonts.ready.then(() => { if (stage.classList.contains("is-live")) onResize(); });
    measure();
    draw();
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
