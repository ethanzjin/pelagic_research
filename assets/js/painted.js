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

  /* ---------- leaving the cover (homepage): the first scroll starts a short timed sequence, set as a natural-history
     plate. The words lift away and the painting fades into the paper while the engraved manta inks on, with a
     dictionary entry for "pelagic" beneath it; it holds long enough to read, then swims up in a banking arc and lands
     on the header logo. Timed rather than tied to scroll distance, so it is seen however fast the reader scrolls; the
     styles live in home.css (.is-playing, .is-flying). It plays once per visit: afterwards the stage folds away (the
     page is shifted so nothing on screen moves), scrolling back up shows the painting instead of replaying, and later
     loads in the same browser session skip it. Without this script (or with reduced motion) the cover is an ordinary
     first screen. ---------- */
  const stage = document.querySelector(".stage");
  const swim = stage && stage.querySelector(".ink-swim");
  const brandMark = document.querySelector(".site-header .brand img");
  const PLAYED = "pr-cover-played";
  const playedThisSession = () => { try { return sessionStorage.getItem(PLAYED) === "1"; } catch { return false; } };
  if (cover && swim && brandMark && !playedThisSession() && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stage.classList.add("is-live");
    const rise = swim.querySelector(".ink-rise");
    const inkManta = swim.querySelector(".ink-manta");
    const caption = stage.querySelector(".plate-caption");
    const sheet = stage.nextElementSibling;
    const RATIO = 582 / 1200;  // the engraving's height to width
    const HOLD = 2300;         // ms from the start until the manta swims off, unless the report is about to reach it
    const FLIGHT = 1050;       // ms, a little longer than the swim, so it has landed
    const START_AT = 12;       // px of scrolling that starts it
    let big = 0, phase = "waiting", lastY = scrollY;
    const place = () => {      // the engraving sits large, a little above the middle, with the plate caption beneath
      const vw = root.clientWidth, vh = innerHeight;
      big = vw < 900 ? vw * 0.8 : Math.min(vw * 0.4, 600);
      const cy = vh * 0.4;
      inkManta.style.width = `${big}px`;
      swim.style.translate = `${vw / 2 - big / 2}px 0`;
      rise.style.translate = `0 ${cy - (big * RATIO) / 2}px`;
      caption.style.top = `${cy + (big * RATIO) / 2 + 28}px`;
    };
    // fold the stage away and give the cover back its painting; the page is shifted by exactly the height removed
    const settle = (fade) => {
      phase = "done";
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      try { sessionStorage.setItem(PLAYED, "1"); } catch { /* private mode: it simply plays again next load */ }
      const before = sheet ? sheet.getBoundingClientRect().top : 0;
      if (fade) cover.classList.add("is-settling");
      [stage, cover].forEach((el) => el.classList.remove("is-playing", "is-flying"));
      stage.classList.remove("is-live");
      [swim, rise, inkManta, caption, brandMark].forEach((el) => el.removeAttribute("style"));
      const after = sheet ? sheet.getBoundingClientRect().top : 0;
      scrollTo({ top: scrollY + (after - before), behavior: "instant" });
    };
    const fly = () => {
      if (phase !== "playing") return;
      phase = "flying";
      const r = brandMark.getBoundingClientRect(); // the header is fixed, so this is where it lands
      [stage, cover].forEach((el) => el.classList.add("is-flying"));
      setTimeout(() => { brandMark.style.opacity = ""; }, 1000); // the logo takes over the moment the manta arrives on it
      swim.style.translate = `${r.left + r.width / 2 - big / 2}px 0`;
      rise.style.translate = `0 ${r.top + r.height / 2 - (big * RATIO) / 2}px`;
      inkManta.style.scale = String(r.width / big);
      setTimeout(() => {
        phase = "landed";
        brandMark.style.opacity = "";
        if (sheet && sheet.getBoundingClientRect().top <= 0) settle(false);
      }, FLIGHT);
    };
    const play = () => {
      phase = "playing";
      brandMark.style.opacity = "0";
      place();
      [stage, cover].forEach((el) => el.classList.add("is-playing"));
      const flyAt = performance.now() + HOLD;
      // swim off early if the reader has already scrolled the report up towards the plate
      const watch = () => {
        if (phase !== "playing") return;
        const reportNear = sheet && sheet.getBoundingClientRect().top < caption.getBoundingClientRect().bottom + 40;
        if (performance.now() >= flyAt || reportNear) fly(); else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    };
    const onScroll = () => {
      const y = scrollY, goingUp = y < lastY;
      lastY = y;
      if (phase === "waiting" && y > START_AT) play();
      else if (phase === "landed") {
        if (sheet && sheet.getBoundingClientRect().top <= 0) settle(false); // the cover is out of sight: fold it away unseen
        else if (goingUp) settle(true);                                     // heading back up: the painting fades back in
      }
    };
    const onResize = () => { if (phase === "waiting" || phase === "playing") place(); };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    place();
    if (scrollY > START_AT) play(); // a reload part-way down the page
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
