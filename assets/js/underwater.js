/* Pelagic Research — the word under water (homepage opening screen)
   The dictionary entry is redrawn into a WebGL canvas and the real
   text is hidden visually (it stays in the page for screen readers, search and selection).
   The pointer stirs a ripple tank that covers the whole opening screen: rings spread from its path, the
   letters bend as they pass under them, and the ripples catch a little light and shade on the bare paper too.
   When the water is still again the real text is back, pixel-exact. */
(() => {
  const hero = document.querySelector(".entry-hero");
  const entry = hero && hero.querySelector(".entry");
  if (!entry) return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "2", visibility: "hidden" });
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return;                                   // no WebGL: leave the page exactly as it is

  // what gets redrawn: everything in the entry except the small label with its ruled lines
  const targets = [...entry.querySelectorAll("h1 .syl, .entry-ipa, .entry-sense")];

  /* ---------- text texture: draw each text node where the browser laid it out ---------- */
  const paper = document.createElement("canvas");
  const pctx = paper.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  // painted.js lifts and fades the entry as the page scrolls (inline translate/opacity); the copy has to go with it
  const liftY = () => parseFloat((entry.style.translate || "0 0").split(" ")[1]) || 0;
  const follow = () => { canvas.style.translate = entry.style.translate; canvas.style.opacity = entry.style.opacity; };

  function drawText() {
    // the real text's ink is hidden once the copy is up; show it for this measurement so the copy takes its true colour
    // (otherwise a redraw on resize paints in transparent and the word vanishes)
    const hidden = entry.classList.contains("is-underwater");
    if (hidden) entry.classList.remove("is-underwater");
    const box = hero.getBoundingClientRect(), lift = liftY();   // measure the entry where it rests, not where scrolling has lifted it
    W = box.width; H = box.height; dpr = Math.min(devicePixelRatio || 1, 2);
    paper.width = Math.round(W * dpr); paper.height = Math.round(H * dpr);
    canvas.width = paper.width; canvas.height = paper.height;
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, W, H);
    pctx.textBaseline = "alphabetic";
    pctx.letterSpacing = "0px";
    const range = document.createRange();
    // where the browser paints a baseline: the line's top and the ascent are each rounded to whole device pixels
    const baseline = (top, ascent) => (Math.round(top * dpr) + Math.round(ascent * dpr)) / dpr;
    for (const node of textNodes()) {
      const cs = getComputedStyle(node.parentElement), pin = pins.get(pinKey(cs));
      pctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${pin ? `"${pin}", ` : ""}${cs.fontFamily}`;
      pctx.fillStyle = cs.color;
      const ascent = Math.round(pctx.measureText(node.textContent).fontBoundingBoxAscent);   // layout rounds the ascent to a whole px
      // each character goes exactly where the browser set it, so spacing and kerning can't drift from the real text
      const text = node.textContent;
      for (let i = 0; i < text.length; ) {
        const step = text.codePointAt(i) > 0xffff ? 2 : 1, ch = text.slice(i, i + step);
        if (ch.trim()) {
          range.setStart(node, i); range.setEnd(node, i + step);
          const r = range.getClientRects()[0];
          if (r) pctx.fillText(ch, r.left - box.left, baseline(r.top, ascent) - box.top - lift);
        }
        i += step;
      }
    }
    if (hidden) entry.classList.add("is-underwater");
  }

  const textNodes = () => targets.flatMap((root) => {
    const out = [], walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent.trim()) out.push(n);
    return out;
  });

  /* ---------- the copy's font: Newsreader changes shape with size (optical sizing), and not every browser applies that
     when drawing to a canvas, so the copy came out lighter and looser than the real word. So each style is drawn from a
     fixed cut made for the exact size the page sets it at (assets/fonts/pin, cut down to the entry's characters and
     served from this site; regenerated with fontTools' instancer from Newsreader's variable fonts). ---------- */
  const pins = new Map();   // "ital,opsz,wght" -> loaded family name
  const pinKey = (cs) => /newsreader/i.test(cs.fontFamily)
    ? `${cs.fontStyle === "italic" ? 1 : 0},${Math.max(6, Math.min(72, Math.round(parseFloat(cs.fontSize))))},${parseInt(cs.fontWeight, 10) || 400}`
    : "";
  async function pinFonts() {
    const keys = [...new Set(textNodes().map((n) => pinKey(getComputedStyle(n.parentElement))))].filter((k) => k && !pins.has(k));
    await Promise.all(keys.map(async (key) => {
      try {
        const [ital, opsz, wght] = key.split(","), family = `Newsreader pin ${key.replace(/,/g, "-")}`;
        const face = new FontFace(family, `url(assets/fonts/pin/newsreader-${ital}-${opsz}-${wght}.woff2)`, { style: ital === "1" ? "italic" : "normal", weight: wght });
        document.fonts.add(face); await face.load();
        pins.set(key, family);
      } catch (e) { /* no cut for this size (text zoomed past the usual range): the copy uses the page's own Newsreader */ }
    }));
  }
  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

  /* ---------- the water: a ripple tank on the CPU. Each cell holds the surface height; every step a cell takes the
     average of its neighbours minus its own last height, so a touch spreads out as rings that cross the whole cover,
     meet, and slowly die away. ---------- */
  const CELL = 3, STEPS = 1, DAMP = 0.978;           // CELL in css px; one step a frame keeps the rings travelling slowly
  const GRAD = 255 / 1.2;                            // slope → byte encoding (slopes up to ±0.6 per cell)
  let gw = 0, gh = 0, cur, prev, soft, waveBytes, calm = 1, busy = 0;
  function sizeField() {
    gw = Math.ceil(W / CELL) + 2; gh = Math.ceil(H / CELL) + 2;
    cur = new Float32Array(gw * gh); prev = new Float32Array(gw * gh); soft = new Float32Array(gw * gh);
    waveBytes = new Uint8Array(gw * gh * 4);
  }
  // a soft dip pressed along a stroke, like a fingertip drawn through water: one continuous groove, so a drag leaves a
  // single smooth wake rather than a chain of separate rings (a stroke with no length is a single round drop)
  function press(x0, y0, x1, y1, amp, R) {
    const ax = x0 / CELL, ay = y0 / CELL, bx = x1 / CELL, by = y1 / CELL, ex = bx - ax, ey = by - ay, len2 = ex * ex + ey * ey;
    const xa = Math.max(1, Math.floor(Math.min(ax, bx) - R)), xb = Math.min(gw - 1, Math.ceil(Math.max(ax, bx) + R));
    const ya = Math.max(1, Math.floor(Math.min(ay, by) - R)), yb = Math.min(gh - 1, Math.ceil(Math.max(ay, by) + R));
    for (let y = ya; y < yb; y++)
      for (let x = xa; x < xb; x++) {
        const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / len2)) : 0;
        const d = Math.hypot(x - ax - ex * t, y - ay - ey * t) / R;
        // pressed down to a depth rather than added on, so where strokes overlap (the joins, a second pass) the dip
        // never doubles into a blob, and fast scribbling can't pile up into choppy water
        if (d < 1) { const i = y * gw + x, h = -amp * 0.5 * (1 + Math.cos(Math.PI * d)); if (h < cur[i]) cur[i] = h; }
      }
  }
  function stepField() {
    let peak = 0, sum = 0;
    for (let s = 0; s < STEPS; s++) {
      for (let y = 1; y < gh - 1; y++)
        for (let x = 1, i = y * gw + 1; x < gw - 1; x++, i++) {
          const n = ((cur[i - 1] + cur[i + 1] + cur[i - gw] + cur[i + gw]) * 0.5 - prev[i]) * DAMP;
          prev[i] = n;
          if (s === STEPS - 1) { const a = n < 0 ? -n : n; if (a > peak) peak = a; sum += a; }
        }
      [cur, prev] = [prev, cur];
    }
    // a light blur each frame smooths away the finest ripples, which only ever read as grain, so the water keeps to soft swells
    for (let y = 1; y < gh - 1; y++)
      for (let x = 1, i = y * gw + 1; x < gw - 1; x++, i++)
        soft[i] = cur[i] * 0.92 + (cur[i - 1] + cur[i + 1] + cur[i - gw] + cur[i + gw]) * 0.02;
    [cur, soft] = [soft, cur];
    // the slope of the surface is what bends the light: x slope in red, y slope in green
    for (let y = 0; y < gh; y++)
      for (let x = 0, i = y * gw; x < gw; x++, i++) {
        const gx = x > 0 && x < gw - 1 ? (cur[i + 1] - cur[i - 1]) * 0.5 : 0;
        const gy = y > 0 && y < gh - 1 ? (cur[i + gw] - cur[i - gw]) * 0.5 : 0;
        waveBytes[i * 4] = Math.max(0, Math.min(255, 128 + gx * GRAD));
        waveBytes[i * 4 + 1] = Math.max(0, Math.min(255, 128 + gy * GRAD));
        waveBytes[i * 4 + 3] = 255;
      }
    busy = sum / (gw * gh);
    return peak;
  }

  /* ---------- WebGL: look at the page through the moving surface ---------- */
  const vs = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
  const fs = `precision highp float; varying vec2 uv;
    uniform sampler2D text, wave; uniform vec2 res; uniform float grad;
    void main(){
      vec2 g = (texture2D(wave, uv).rg - 128./255.) * (255./grad);      // surface slope per cell
      // what lies under the water is seen bent through it
      vec4 ink = texture2D(text, uv - g * 11. / res);
      // the ripples catch the light: slopes facing the light (from the upper left) brighten, the far sides darken
      float l = dot(g, vec2(-.6, -.8)) * 2.6;
      float lit = clamp(l, 0., 1.), shade = clamp(-l, 0., 1.);
      vec4 sea = vec4(vec3(1.) * lit * .6, lit * .6) + vec4(vec3(.09, .2, .3) * shade * .26, shade * .26);
      gl_FragColor = ink + sea * (1. - ink.a);                              // premultiplied: ink over the light on the water
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const textTex = tex(0), waveTex = tex(1);
  gl.uniform1i(gl.getUniformLocation(prog, "text"), 0); gl.uniform1i(gl.getUniformLocation(prog, "wave"), 1);
  const uRes = gl.getUniformLocation(prog, "res");
  gl.uniform1f(gl.getUniformLocation(prog, "grad"), GRAD);

  function uploadText() {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
  }
  function uploadFlow() {
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, waveTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, waveBytes);
  }
  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, W / CELL, H / CELL);   // the offset is in cells, so it is the same at any screen size
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- loop: runs only while the water moves ---------- */
  let raf = 0, still = 0, pending = [];
  function frame() {
    // the busier the water already is, the lighter the pointer presses, so scribbling can't churn it into a chop
    for (const [x0, y0, x1, y1, amp, r] of pending) press(x0, y0, x1, y1, amp * calm, r);
    pending = [];
    const peak = stepField();
    // how busy the water is overall (its mean height): an ordinary stroke stays under 0.006, a frantic scribble passes 0.02
    calm = Math.max(0.15, Math.min(1, 1 - (busy - 0.006) / 0.016));
    uploadFlow(); draw();
    still = peak < 0.003 ? still + 1 : 0;
    if (still > 20) { cur.fill(0); prev.fill(0); stepField(); uploadFlow(); draw(); raf = 0; surface(); return; }
    raf = requestAnimationFrame(frame);
  }
  // the copy stands in for the real text only while the water moves; at rest (and so on every load) the reader sees
  // the real text, so no browser difference in drawing text can ever show as a jump
  let ready = false;
  const dive = () => { canvas.style.visibility = "visible"; entry.classList.add("is-underwater"); };
  const surface = () => { entry.classList.remove("is-underwater"); canvas.style.visibility = "hidden"; };
  const wake = () => { if (!ready) return; if (!raf) { dive(); raf = requestAnimationFrame(frame); } };

  // the pointer trails a wake: each move presses one groove from where it was to where it is, deeper the faster it goes
  let last = null;
  hero.addEventListener("pointermove", (e) => {
    const b = canvas.isConnected ? canvas.getBoundingClientRect() : hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (last) {
      const dx = x - last[0], dy = y - last[1], d = Math.hypot(dx, dy);
      if (d > 0 && d < 400) {
        pending.push([last[0], last[1], x, y, Math.min(0.5, 0.3 + d * 0.004), 4.5]);
        wake();
      }
    }
    last = [x, y];
  });
  hero.addEventListener("pointerleave", () => { last = null; });
  // a click lets a single drop fall where the pointer is
  hero.addEventListener("pointerdown", (e) => {
    const b = canvas.isConnected ? canvas.getBoundingClientRect() : hero.getBoundingClientRect();
    const x = e.clientX - b.left, y = e.clientY - b.top;
    pending.push([x, y, x, y, 1.4, 3]); wake();
  });

  async function setup() {
    await withTimeout(pinFonts(), 3000);
    drawText(); sizeField(); uploadText(); stepField(); uploadFlow(); draw();
  }
  // draw only once the fonts are in and the entry has finished its entrance, so the copy lands exactly on the text
  const settled = () => Promise.all(entry.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})));
  // the water's fonts and textures are only fetched once a pointer first moves over the cover, so a visit that never
  // stirs it loads none of them; the first stroke lands a moment later, once the copy is ready
  let started = false;
  const start = () => {
    if (started) return; started = true;
    hero.removeEventListener("pointerover", start);
    document.fonts.ready.then(settled).then(setup).then(arm);
  };
  hero.addEventListener("pointerover", start);
  const arm = () => {
    hero.append(canvas);
    follow();
    new MutationObserver(follow).observe(entry, { attributes: true, attributeFilter: ["style"] });
    ready = true;
    // the real text stays in place for screen readers, search and selection; only its ink is hidden
    const st = document.createElement("style");
    st.textContent = ".is-underwater :is(h1 .syl, .entry-ipa, .entry-sense), .is-underwater :is(h1 .syl, .entry-ipa, .entry-sense) * { color: transparent !important; }";
    document.head.append(st);
  };
  let rt; addEventListener("resize", () => { if (!ready) return; clearTimeout(rt); rt = setTimeout(setup, 120); });
})();
