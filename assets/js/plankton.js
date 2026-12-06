/* Pelagic Research — plankton wake (homepage opening screen)
   The opening screen stays blank. Moving the pointer leaves a faint trail of stipple specks that drift apart like plankton stirred in water, sink a little and fade.
   Mouse and trackpad only; nothing at all under reduced motion. */
(() => {
  const hero = document.querySelector(".entry-hero");
  if (!hero) return;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!fine || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "0" });
  hero.prepend(canvas);
  hero.querySelectorAll(":scope > :not(canvas)").forEach((el) => {
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.style.zIndex = "1";
  });
  const ctx = canvas.getContext("2d");

  const INK = "22,24,29";
  const SPACING = 5;      // px of pointer travel per speck
  const SPREAD = 16;      // how far specks scatter from the path
  const MAX = 500;
  let W = 0, H = 0, specks = [], last = null, raf = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  function resize() {
    const r = hero.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, dx, dy) {
    const len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const side = rand(-1, 1);
    specks.push({
      x: x + nx * side * SPREAD + rand(-3, 3), y: y + ny * side * SPREAD + rand(-3, 3),
      // pushed outward from the path and carried a little with the pointer, as water would
      vx: nx * side * rand(0.2, 0.7) + dx * 0.015, vy: ny * side * rand(0.2, 0.7) + dy * 0.015,
      r: Math.random() < 0.06 ? rand(1.1, 1.6) : rand(0.45, 0.95),
      a: rand(0.22, 0.5), born: performance.now(), life: rand(900, 1700),
    });
    if (specks.length > MAX) specks.shift();
  }

  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    specks = specks.filter((s) => now - s.born < s.life);
    for (const s of specks) {
      const k = (now - s.born) / s.life;            // 0 → 1 over its life
      s.vx *= 0.94; s.vy = s.vy * 0.94 + 0.012;     // water drag, then a slow sink
      s.x += s.vx; s.y += s.vy;
      const fade = k < 0.12 ? k / 0.12 : 1 - ((k - 0.12) / 0.88) ** 1.6;
      ctx.fillStyle = `rgba(${INK},${(s.a * fade).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    raf = specks.length ? requestAnimationFrame(frame) : 0;  // idle when the water is still
  }

  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (last) {
      const dx = x - last.x, dy = y - last.y, dist = Math.hypot(dx, dy);
      if (dist > 160) { last = { x, y }; return; }   // a jump (re-entry), not a stroke
      for (let d = SPACING; d <= dist; d += SPACING) spawn(last.x + (dx * d) / dist, last.y + (dy * d) / dist, dx, dy);
      if (dist >= SPACING) last = { x, y };
    } else last = { x, y };
    if (!raf && specks.length) raf = requestAnimationFrame(frame);
  });
  hero.addEventListener("pointerleave", () => { last = null; });
  addEventListener("resize", resize);
  resize();
})();
