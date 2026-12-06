/* Pelagic Research — ripples (homepage opening screen)
   The opening screen stays blank. Moving the pointer draws faint rings on the surface,
   like a finger trailed through still water; a click drops a larger set. Every ring
   widens and fades within about 1.5s. Mouse and trackpad only; off under reduced motion. */
(() => {
  const hero = document.querySelector(".entry-hero");
  if (!hero) return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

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
  const STEP = 44;        // px of pointer travel between ripples
  const MAX = 60;         // rings alive at once
  let W = 0, H = 0, rings = [], travelled = 0, last = null, raf = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const easeOut = (k) => 1 - (1 - k) ** 3;

  function resize() {
    const r = hero.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // A disturbance sends out a ring and a fainter one just behind it, as water does.
  function drop(x, y, size, strength) {
    const now = performance.now();
    for (let i = 0; i < (strength > 1 ? 3 : 2); i++) {
      rings.push({ x, y, born: now + i * 130, life: rand(1200, 1600), max: size * (1 - i * 0.18), a: (0.3 - i * 0.09) * strength });
    }
    if (rings.length > MAX) rings.splice(0, rings.length - MAX);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    rings = rings.filter((g) => now - g.born < g.life);
    for (const g of rings) {
      const k = (now - g.born) / g.life;
      if (k < 0) continue;                                 // a trailing ring not yet started
      const r = 2 + easeOut(k) * g.max;
      ctx.strokeStyle = `rgba(${INK},${(g.a * (1 - k) ** 1.5).toFixed(3)})`;
      ctx.lineWidth = 1.1 - k * 0.5;
      ctx.beginPath(); ctx.ellipse(g.x, g.y, r, r * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
    }
    raf = rings.length ? requestAnimationFrame(frame) : 0;  // idle once the surface is still
  }

  const local = (e) => { const r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  hero.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    if (last) {
      const d = Math.hypot(x - last[0], y - last[1]);
      travelled += d < 160 ? d : 0;                        // ignore jumps on re-entry
      if (travelled >= STEP) { travelled = 0; drop(x, y, rand(34, 50), 1); }
    }
    last = [x, y];
  });
  hero.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("a, button")) return;
    const [x, y] = local(e);
    drop(x, y, 95, 1.5);
  });
  hero.addEventListener("pointerleave", () => { last = null; travelled = 0; });
  addEventListener("resize", resize);
  resize();
})();
