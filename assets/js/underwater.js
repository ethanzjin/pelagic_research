/* Pelagic Research — the word under water (homepage opening screen)
   The dictionary entry is redrawn into a WebGL canvas and the real
   text is hidden visually (it stays in the page for screen readers, search and selection).
   The pointer stirs a soft velocity field; the entry is sampled through it, so the letters
   bend and wobble as the wake passes, then settle back pixel-exact. Blank cream otherwise. */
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
     when drawing to a canvas, so the copy came out lighter and looser than the real word. Google Fonts serves fixed
     instances for an exact size and weight, so each style is loaded pinned to the size the page sets it at. ---------- */
  const pins = new Map();   // "ital,opsz,wght" -> loaded family name
  const pinKey = (cs) => /newsreader/i.test(cs.fontFamily)
    ? `${cs.fontStyle === "italic" ? 1 : 0},${Math.max(6, Math.min(72, Math.round(parseFloat(cs.fontSize))))},${parseInt(cs.fontWeight, 10) || 400}`
    : "";
  async function pinFonts() {
    const keys = [...new Set(textNodes().map((n) => pinKey(getComputedStyle(n.parentElement))))].filter((k) => k && !pins.has(k));
    await Promise.all(keys.map(async (key) => {
      try {
        const [ital, , wght] = key.split(","), family = `Newsreader pin ${key.replace(/,/g, "-")}`;
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@${key}`)).text();
        const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body]) => {
          const src = (body.match(/src:\s*([^;]+);/) || [])[1], range = (body.match(/unicode-range:\s*([^;]+);/) || [])[1];
          return src && new FontFace(family, src, { style: ital === "1" ? "italic" : "normal", weight: wght, unicodeRange: range || "U+0-10FFFF" });
        }).filter(Boolean);
        if (!faces.length) return;
        await Promise.all(faces.map((f) => { document.fonts.add(f); return f.load(); }));
        pins.set(key, family);
      } catch (e) { /* no pinned face: the copy falls back to the page's own Newsreader */ }
    }));
  }
  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

  /* ---------- the water: a coarse velocity field on the CPU ---------- */
  const CELL = 8, DISSIPATE = 0.962, SCALE = 5;      // SCALE: velocity → byte encoding
  let gw = 0, gh = 0, vx, vy, tx, ty, flowBytes;
  function sizeField() {
    gw = Math.ceil(W / CELL) + 2; gh = Math.ceil(H / CELL) + 2;
    vx = new Float32Array(gw * gh); vy = new Float32Array(gw * gh);
    tx = new Float32Array(gw * gh); ty = new Float32Array(gw * gh);
    flowBytes = new Uint8Array(gw * gh * 4);
  }
  const sample = (a, x, y) => {
    x = Math.max(0, Math.min(gw - 1.001, x)); y = Math.max(0, Math.min(gh - 1.001, y));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * gw + x0;
    return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + gw] * (1 - fx) + a[i + gw + 1] * fx) * fy;
  };
  function stamp(px, py, dx, dy) {
    const cx = px / CELL, cy = py / CELL, R = 7, s2 = 2 * 3.2 * 3.2;
    for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(gh, Math.ceil(cy + R)); y++)
      for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(gw, Math.ceil(cx + R)); x++) {
        const w = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / s2) * 0.35, i = y * gw + x;
        vx[i] += dx * w; vy[i] += dy * w;
        const m = Math.hypot(vx[i], vy[i]);
        if (m > 12) { vx[i] *= 12 / m; vy[i] *= 12 / m; }   // a gentle current, never a torrent
      }
  }
  function stepField() {
    let peak = 0;
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x, bx = x - (vx[i] * 0.12) / CELL, by = y - (vy[i] * 0.12) / CELL;   // drift a little along the flow, so the wake lingers behind the pointer
        tx[i] = sample(vx, bx, by) * DISSIPATE; ty[i] = sample(vy, bx, by) * DISSIPATE;
        const m = Math.abs(tx[i]) + Math.abs(ty[i]); if (m > peak) peak = m;
      }
    [vx, tx] = [tx, vx]; [vy, ty] = [ty, vy];
    for (let i = 0; i < gw * gh; i++) {
      flowBytes[i * 4] = Math.max(0, Math.min(255, 128 + vx[i] * SCALE));
      flowBytes[i * 4 + 1] = Math.max(0, Math.min(255, 128 + vy[i] * SCALE));
      flowBytes[i * 4 + 3] = 255;
    }
    return peak;
  }

  /* ---------- WebGL: sample the text through the flow ---------- */
  const vs = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
  const fs = `precision highp float; varying vec2 uv;
    uniform sampler2D text, flow; uniform vec2 res; uniform float t, scale;
    void main(){
      vec2 f = (texture2D(flow, uv).rg - 128./255.) * (255./scale);       // px per frame
      float s = length(f);
      // bend along the flow, plus a small wobble so it shimmers like water, not a smear
      vec2 wob = vec2(sin(uv.y*res.y*.05 + t*3.1), cos(uv.x*res.x*.045 + t*2.7)) * s * .75;
      vec2 off = (f * 2.0 + wob) / res;
      vec4 c = texture2D(text, uv - off);
      gl_FragColor = c;                                                    // the water itself stays invisible: only what's under it bends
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
  const textTex = tex(0), flowTex = tex(1);
  gl.uniform1i(gl.getUniformLocation(prog, "text"), 0); gl.uniform1i(gl.getUniformLocation(prog, "flow"), 1);
  const uRes = gl.getUniformLocation(prog, "res"), uT = gl.getUniformLocation(prog, "t");
  gl.uniform1f(gl.getUniformLocation(prog, "scale"), SCALE);

  function uploadText() {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
  }
  function uploadFlow() {
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, flowTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, flowBytes);
  }
  function draw(time) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, W, H); gl.uniform1f(uT, time / 1000);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- loop: runs only while the water moves ---------- */
  let raf = 0, still = 0, pending = [];
  function frame(time) {
    for (const [x, y, dx, dy] of pending) stamp(x, y, dx, dy);
    pending = [];
    const peak = stepField();
    uploadFlow(); draw(time);
    still = peak < 0.03 ? still + 1 : 0;
    if (still > 30) { vx.fill(0); vy.fill(0); stepField(); uploadFlow(); draw(time); raf = 0; surface(); return; }
    raf = requestAnimationFrame(frame);
  }
  // the copy stands in for the real text only while the water moves; at rest (and so on every load) the reader sees
  // the real text, so no browser difference in drawing text can ever show as a jump
  let ready = false;
  const dive = () => { canvas.style.visibility = "visible"; entry.classList.add("is-underwater"); };
  const surface = () => { entry.classList.remove("is-underwater"); canvas.style.visibility = "hidden"; };
  const wake = () => { if (!ready) return; if (!raf) { dive(); raf = requestAnimationFrame(frame); } };

  let last = null;
  hero.addEventListener("pointermove", (e) => {
    const b = canvas.isConnected ? canvas.getBoundingClientRect() : hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (last) {
      const dx = x - last[0], dy = y - last[1], d = Math.hypot(dx, dy);
      if (d > 0 && d < 220) {
        const n = Math.max(1, Math.round(d / 10));
        for (let k = 1; k <= n; k++) pending.push([last[0] + (dx * k) / n, last[1] + (dy * k) / n, dx / n * 0.9, dy / n * 0.9]);
        wake();
      }
    }
    last = [x, y];
  });
  hero.addEventListener("pointerleave", () => { last = null; });

  async function setup() {
    await withTimeout(pinFonts(), 3000);
    drawText(); sizeField(); uploadText(); stepField(); uploadFlow(); draw(0);
  }
  // draw only once the fonts are in and the entry has finished its entrance, so the copy lands exactly on the text
  const settled = () => Promise.all(entry.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})));
  document.fonts.ready.then(settled).then(setup).then(() => {
    hero.append(canvas);
    follow();
    new MutationObserver(follow).observe(entry, { attributes: true, attributeFilter: ["style"] });
    ready = true;
    // the real text stays in place for screen readers, search and selection; only its ink is hidden
    const st = document.createElement("style");
    st.textContent = ".is-underwater :is(h1 .syl, .entry-ipa, .entry-sense), .is-underwater :is(h1 .syl, .entry-ipa, .entry-sense) * { color: transparent !important; }";
    document.head.append(st);
  });
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(setup, 120); });
})();
