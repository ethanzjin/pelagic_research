/* The footer: the page thins into dots, sinks into dark water and lands on the seafloor.
   Each row of the picture starts to print as it scrolls onto the screen, spreading out from the tallest peak. The logo
   prints left to right; the text is too small to break into dots, so it fades in, left to right. Nothing prints early,
   nothing prints twice. With reduced motion, or without this script, everything is simply there. */
(() => {
  const src = new URL("../img/seafloor.webp", document.currentScript.src);   // the 404 page is served at any address
  const box = document.querySelector(".ft-floor"), rest = document.querySelector(".ft-rest");
  if (!box || !rest) return;
  const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
  const FOCUS = .62;                    // where the tallest peak stands, as a share of the picture's width
  const SEA_MS = 1000, LOGO_MS = 350;   // how long a row takes once it is on screen
  const EDGE = .06;                     // a row counts as on screen this share of the window above its bottom edge
  const brand = rest.querySelector(".footer-brand"), veil = brand.appendChild(document.createElement("canvas"));
  veil.className = "ft-veil"; veil.ariaHidden = "true";
  const cv = box.querySelector("canvas"), cx = cv.getContext("2d");
  const small = document.createElement("canvas"), sx = small.getContext("2d", { willReadFrequently: true }), vx = veil.getContext("2d"), pic = new Image();
  const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const wave = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), s = (t) => t * t * (3 - 2 * t), a = s(x - X), b = s(y - Y), m = (p, q, t) => p + (q - p) * t;
    return m(m(hash(X, Y), hash(X + 1, Y), a), m(hash(X, Y + 1), hash(X + 1, Y + 1), a), b); };
  let done = matchMedia("(prefers-reduced-motion: reduce)").matches, frame = 0, sea, logo;

  // a sheet of dots: `show(i)` is the finished alpha of dot i, `hide(i)` the alpha before it prints
  function sheet(img, paint, el, ms, px, focus, from, show, hide) {
    const { width: w, height: h } = img, late = new Float32Array(w * h), began = new Float64Array(h).fill(-1), far = Math.max(focus, w - focus);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { late[i] = Math.abs(x - focus) / far * .62 + hash(x, y) * .38; img.data[i * 4 + 3] = y < from ? show(i) : hide(i); }
    paint();
    let next = from, oldest = from;      // rows before `oldest` are finished; rows from `next` on are still off screen
    return { step(now, all) {
      const r = el.getBoundingClientRect(), after = Math.max(0, document.documentElement.getBoundingClientRect().bottom - innerHeight);
      const seen = all ? h : Math.min(h, Math.floor((innerHeight - Math.min(innerHeight * EDGE, after) - r.top) / px));
      while (next < seen) began[next++] = now;
      for (let y = oldest; y < next; y++) {
        const p = all ? 2 : (now - began[y]) / ms;
        for (let x = 0, i = y * w; x < w; x++, i++) if (late[i] <= p) img.data[i * 4 + 3] = show(i);
        if (p >= 1 && y === oldest) oldest++;
      }
      paint();
      return oldest < next;
    }, get finished() { return oldest >= h; } };
  }
  function size() {
    const d = devicePixelRatio || 1, cell = Math.max(1, Math.round(d)), w = Math.round(box.clientWidth * d), h = Math.round(box.clientHeight * d);
    cv.width = w; cv.height = h; cv.style.width = w / d + "px"; cv.style.height = h / d + "px";
    const cols = small.width = Math.ceil(w / cell), rows = small.height = Math.ceil(h / cell);
    const deep = Math.round(box.querySelector("i").offsetHeight * d / cell), sky = rows - deep, css = cell / d;
    const k = Math.max(cols / pic.width, deep / pic.height), vw = cols / k, vh = deep / k, ox = Math.min(pic.width - vw, Math.max(0, pic.width * FOCUS - vw / 2));
    sx.fillRect(0, 0, cols, rows); sx.drawImage(pic, ox, pic.height - vh, vw, vh, 0, sky, cols, deep);
    const img = sx.getImageData(0, 0, cols, rows), px = img.data, on = new Uint8Array(cols * rows);
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      // daylight: the waterline rises and falls in long swells, so the first dots never start in a straight row
      const b = (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64, X = x * css + 2600, Y = y * css + 700, u = y / (sky * 1.5);
      const swell = wave(X / 260, Y / 60) * .55 + wave(X / 90 + 9, Y / 20) * .3 + wave(X / 34 + 3, Y / 5) * .15;
      const v = Math.pow(Math.min(1, Math.max(0, (u - swell * .3) / (1 - swell * .3 - wave(X / 190 + 40, 1) * .24 - wave(X / 47, 5) * .08))), 1.35);
      on[i] = 1 - v * (2 - v) > b ? 2 : px[i * 4] / 255 > b ? 1 : 0;
      px[i * 4] = 253; px[i * 4 + 1] = 252; px[i * 4 + 2] = 249;
    }
    const paint = () => { sx.putImageData(img, 0, 0); cx.imageSmoothingEnabled = false; cx.fillStyle = "#16181d"; cx.fillRect(0, 0, w, h); cx.drawImage(small, 0, 0, cols * cell, rows * cell); };
    sea = sheet(img, paint, box, SEA_MS, css, (pic.width * FOCUS - ox) * k, sky, (i) => on[i] ? 255 : 0, (i) => on[i] === 2 ? 255 : 0);
    // the logo lies under a sheet of ink that lifts off in dots
    const W = veil.width = brand.clientWidth, H = veil.height = brand.clientHeight, ink = vx.createImageData(W, H);
    for (let i = 0; i < ink.data.length; i += 4) { ink.data[i] = 22; ink.data[i + 1] = 24; ink.data[i + 2] = 29; }
    logo = sheet(ink, () => vx.putImageData(ink, 0, 0), brand, LOGO_MS, 1, 0, 0, () => 0, () => 255);
    step(performance.now());
  }
  function step(now) {
    frame = 0;
    const a = sea.finished ? 0 : sea.step(now, done), b = logo.finished ? 0 : logo.step(now, done);
    if (logo.finished) veil.hidden = true;
    if (sea.finished && logo.finished) { done = true; removeEventListener("scroll", wake); } else if (a || b) wake();
  }
  function wake() { if (!frame && sea) frame = requestAnimationFrame(step); }
  const words = done ? [] : [...rest.querySelectorAll("h2, li, p, .ft-legal a")];
  // the tall top margin counts rows a fast jump skipped as seen
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); seen.unobserve(e.target); } }), { rootMargin: "99999px 0px -40px" });
  for (const el of words) { el.classList.add("ft-late"); el.style.setProperty("--w", (el.getBoundingClientRect().left / innerWidth * .15).toFixed(3) + "s"); seen.observe(el); }
  pic.onload = () => {
    size();
    let w = box.clientWidth, h = rest.clientHeight;
    new ResizeObserver(() => { if (box.clientWidth === w && rest.clientHeight === h) return; w = box.clientWidth; h = rest.clientHeight; veil.hidden = false; size(); }).observe(rest);
    addEventListener("scroll", wake, { passive: true });
  };
  rest.addEventListener("focusin", () => { done = true; words.forEach((el) => el.classList.add("is-in")); wake(); });
  pic.fetchPriority = "low"; pic.src = src;
  // the depth gauge's label can't be read over the dots, so it steps aside while it crosses them
  addEventListener("scroll", () => { const m = document.querySelector(".depth-mark"); if (!m) return;
    const a = m.getBoundingClientRect(), r = box.getBoundingClientRect(); m.style.transition = "opacity .2s"; m.style.opacity = a.bottom > r.top + 30 && a.top < r.bottom ? 0 : 1;
    const g = m.closest(".depth"), b = g.getBoundingClientRect(); g.classList.toggle("is-deep", r.top < (b.top + b.bottom) / 2); }, { passive: true });
})();
