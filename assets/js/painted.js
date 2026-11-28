/* =========================================================
   Pelagic Research, painted design: page behaviour.
   Loaded last on the six main pages, after site.js, which already
   opens the phone menu and fills in the reports, the contact email
   and the year. This file adds:
   - the banner painting fading in once it has loaded
   - the header turning to paper once the painting has scrolled away
   - once-only section reveals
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
