/* Pelagic Research — every picture printed in dots, like the homepage cover
   Each painting and photograph (anything under assets/img/paintings/ or assets/img/photos/, unless it has data-ink="off")
   is printed by one shared WebGL renderer into the same fine ordered dot screen as the cover (finer still on small pictures), pen
   lines kept solid, shading lifted towards the paper. The printed picture goes back into the same <img>, sized so each
   dot lands on one screen pixel, so the page's own layout, crops and hovers keep working.
   When a picture first comes into view it fades in through a fine paper screen that thins away along a soft, ragged
   front climbing from its lower left, while the picture settles in slightly, like the cover.
   The pictures stay hidden (polish.css) until printed. No WebGL, or anything fails: the original picture is shown.
   Reduced motion: printed, no dissolve. */
(() => {
  const PICTURES = 'img[src*="assets/img/ink/"]:not([data-ink="off"]), img[src*="assets/img/paintings/"]:not([data-ink="off"]), img[src*="assets/img/photos/"]:not([data-ink="off"])';
  const LIGHTEN = 0.3;          // as on the cover: how far the grey shading is lifted towards the paper
  const FADE_PX = 1;            // the entrance's paper screen: page px a cell, as fine as the dots so no squares show
  const FADE_BAND = 0.45;       // how wide the soft front is, as a share of the picture
  // a small picture is printed finer than the screen and each screen pixel averages the fine dots under it, so its dots
  // shrink below a screen pixel and read as fine engraving rather than blocks: up to SUPER fine dots per page px, aiming
  // for FINE_PX across
  const FINE_PX = 1600, SUPER = 3;
  const PIXEL_PX = 360;         // on a laptop or monitor, pictures at least this wide get MID_DOTS dots per page px
  const MID_DOTS = 2;           // twice as fine as the cover's dots: clean, but the dots still show
  let MAX_SIDE = 8192;          // the largest bitmap printed (or the GPU's limit, if lower); anything bigger is scaled
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // a laptop or monitor (as on the cover): one page px per dot on a large picture, finer on a small one, printed at up to
  // 2x. A phone or tablet prints at its screen's full resolution (up to 3x), one screen pixel per dot, so a picture is
  // as sharp there as on a computer
  const desk = () => Math.max(screen.width || 0, innerWidth) >= 1100;
  const dprNow = () => Math.min(devicePixelRatio || 1, desk() ? 2 : 3);

  const showPlain = (img) => { img.classList.remove("ink-wait"); img.classList.add("ink-plain"); };
  // a printed picture is held hidden (.ink-wait) until its entrance starts, so the finished print never shows first
  // and then fades in a second time
  const reveal = (plate) => { plate.shown = true; plate.img.classList.remove("ink-wait"); };

  /* ---------- the shared renderer ---------- */
  const glc = document.createElement("canvas");
  const gl = glc.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) { document.querySelectorAll(PICTURES).forEach(showPlain); return; }
  // the renderer is running: from here this script decides when each picture shows, not polish.css's safety timer
  document.documentElement.classList.add("ink-live");
  MAX_SIDE = Math.min(MAX_SIDE, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));

  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform vec2 res;       // the printed bitmap, device px
uniform float ss;       // fine dots per device px along each side (1 to 3): a small picture is printed finer and averaged
uniform float cell;     // dot size, whole fine px
uniform float lighten;
uniform vec2 range;     // the picture's darkest and lightest tones, stretched to ink and paper
out vec4 o;
const vec3 PAPER = vec3(253., 252., 249.) / 255.;
const vec3 INK = vec3(22., 24., 29.) / 255.;
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
float bayer8(vec2 a) { return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }
float lum(vec2 uv, float bias) {
  float l = dot(texture(tex, clamp(uv, 0., 1.), bias).rgb, vec3(.299, .587, .114));
  return clamp((l - range.x) / (range.y - range.x), 0., 1.);
}
// the print at one fine px: a line darker than its surroundings stays solid; the shading is printed in dots
float inkAt(vec2 px, vec2 vres) {
  float fine = lum(px / vres, 0.);
  float solid = (1. - smoothstep(.22, .38, fine)) * smoothstep(.1, .25, lum(px / vres, 4.) - fine);
  vec2 c = floor(px / cell);
  float t = lum((c + .5) * cell / vres, 0.);
  t = mix(t, 1., lighten * (.35 + .65 * smoothstep(0., .6, t)));
  return max(solid, step(t, bayer8(c) * .98 + .01));
}
void main() {
  // each device px averages its ss x ss fine px, so a small picture's sub-pixel dots come out as clean grey
  vec2 base = floor(vec2(gl_FragCoord.x, res.y - gl_FragCoord.y));
  float acc = 0.;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
    if (float(i) >= ss || float(j) >= ss) continue;
    acc += inkAt(base * ss + vec2(float(i), float(j)) + .5, res * ss);
  }
  o = vec4(mix(PAPER, INK, acc / (ss * ss)), 1.);
}`;
  let U;
  try {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = {};
    ["res", "ss", "cell", "lighten", "range"].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  } catch (err) {
    console.error("ink plates: WebGL setup failed, showing the original pictures", err);
    document.querySelectorAll(PICTURES).forEach(showPlain);
    return;
  }

  // the picture's tonal range, from a small copy: its 2nd and 98th percentile, never closer than .35 apart
  function toneRange(source) {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(source, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data, ls = [];
    for (let i = 0; i < d.length; i += 4) ls.push((d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255);
    ls.sort((a, b) => a - b);
    let lo = ls[Math.floor(ls.length * .02)], hi = ls[Math.floor(ls.length * .98)];
    if (hi - lo < .35) { const mid = (hi + lo) / 2; lo = Math.max(0, mid - .175); hi = Math.min(1, mid + .175); }
    return [lo, hi];
  }

  /* ---------- where a picture is shown: the size its printed bitmap needs ---------- */
  function fitOf(img) {
    const W = img.clientWidth, H = img.clientHeight, d = dprNow();
    const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
    const cs = getComputedStyle(img), fit = cs.objectFit;
    let cw = W, ch = H;   // the picture's drawn size inside its box, css px
    if (fit === "cover" || fit === "contain") {
      const s = fit === "cover" ? Math.max(W / nw, H / nh) : Math.min(W / nw, H / nh);
      cw = nw * s; ch = nh * s;
    }
    const [px, py] = (cs.objectPosition || "50% 50%").split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : .5));
    // dots per page px: up to SUPER for a picture narrower than FINE_PX page px, one on a large one
    const k = Math.min(SUPER, Math.max(1, FINE_PX / Math.max(cw, 1)));
    // fine dots per device px (averaged by the shader), and the dot's size in fine dots. On a laptop or monitor a
    // picture PIXEL_PX wide or more gets MID_DOTS dots per page px: half the size of the cover's one-page-px dots, so
    // the dots still show but the cover stays the coarsest picture on the site; a smaller one (a thumbnail) keeps
    // finer dots, or it turns to blocks. A phone or tablet prints every dot one screen pixel or finer, at full
    // resolution, as the cover does there
    const mid = desk() && cw >= PIXEL_PX;
    const ss = mid ? Math.max(1, Math.round(MID_DOTS / d)) : Math.min(3, Math.max(1, Math.round(k / d)));
    const cell = mid ? Math.max(1, Math.round(d * ss / MID_DOTS)) : desk() ? Math.max(1, Math.round(d / ss)) : 1;
    let bw = Math.round(cw * d), bh = Math.round(ch * d);
    const over = Math.max(bw, bh) / MAX_SIDE;
    if (over > 1) { bw = Math.round(bw / over); bh = Math.round(bh / over); }
    return { W, H, d, ss, cell, bw, bh, cw, ch, ox: (W - cw) * px, oy: (H - ch) * py };
  }

  /* ---------- printing, one picture at a time ---------- */
  let queue = Promise.resolve();
  function print(plate) {
    queue = queue.then(() => new Promise((done) => {
      const f = fitOf(plate.img);
      if (!f.bw || !f.bh) return done();
      glc.width = f.bw; glc.height = f.bh;
      gl.viewport(0, 0, f.bw, f.bh);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate.source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform2f(U.res, f.bw, f.bh);
      // the dot keeps its screen size on a large picture and shrinks with the extra resolution on a small one
      gl.uniform1f(U.ss, f.ss);
      gl.uniform1f(U.cell, f.cell);
      gl.uniform1f(U.lighten, LIGHTEN);
      gl.uniform2f(U.range, plate.range[0], plate.range[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      glc.toBlob((blob) => {
        if (!blob) { showPlain(plate.img); return done(); }
        const old = plate.url;
        plate.url = URL.createObjectURL(blob);
        plate.size = [f.bw, f.bh];
        plate.swapping = true;
        if (!plate.shown) plate.img.classList.add("ink-wait");
        // handed over with its true density, so the browser sizes it as the page showed the original
        plate.img.removeAttribute("sizes");
        plate.img.srcset = `${plate.url} ${f.bw / f.cw}x`;
        plate.img.src = plate.url;
        const settle = () => { plate.swapping = false; if (old) URL.revokeObjectURL(old); done(); };
        plate.img.decode ? plate.img.decode().then(settle, settle) : settle();
      }, "image/png");
    })).catch((err) => { console.error("ink plates: could not print a picture", err); showPlain(plate.img); });
    return queue;
  }

  /* ---------- the dissolve: a paper veil over the picture, opened by the front ---------- */
  const fract = (x) => x - Math.floor(x);
  const b2 = (x, y) => { x = Math.floor(x); y = Math.floor(y); return fract(x * .5 + y * y * .75); };
  const b8 = (x, y) => b2(x * .25, y * .25) * .0625 + b2(x * .5, y * .5) * .25 + b2(x, y);
  const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const top = h2(ix, iy) + (h2(ix + 1, iy) - h2(ix, iy)) * fx;
    const bottom = h2(ix, iy + 1) + (h2(ix + 1, iy + 1) - h2(ix, iy + 1)) * fx;
    return top + (bottom - top) * fy;
  }
  function paperBehind(el) {
    for (let e = el.parentElement; e; e = e.parentElement) {
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0)) return m.slice(0, 3).map(Number);
    }
    return [253, 252, 249];
  }

  // the ragged front, shared by the entrance and the hand-over between step drawings: for a screen of cw x ch cells it
  // works out once where each cell sits on the climb from the lower left, and its own dither order; open(k) then says,
  // for a moment k from 0 to 1, whether each cell has opened yet
  function frontOf(cw, ch, bc) {
    const n = .045 * bc / 2.5, at = new Float32Array(cw * ch), order = new Float32Array(cw * ch);
    // the ragged edge's noise is smooth, so it is worked out every NOISE_STEP cells and blended between, which keeps a
    // fine grid on a big picture quick to set up
    const NOISE_STEP = 4, gw = Math.ceil(cw / NOISE_STEP) + 2, gh = Math.ceil(ch / NOISE_STEP) + 2, grid = new Float32Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) grid[y * gw + x] = vnoise(x * NOISE_STEP * n, y * NOISE_STEP * n);
    for (let j = 0; j < ch; j++) {
      const gy = j / NOISE_STEP, y0 = Math.floor(gy), fy = gy - y0;
      for (let i = 0; i < cw; i++) {
        const gx = i / NOISE_STEP, x0 = Math.floor(gx), fx = gx - x0, r = y0 * gw + x0;
        const top = grid[r] + (grid[r + 1] - grid[r]) * fx, bottom = grid[r + gw] + (grid[r + gw + 1] - grid[r + gw]) * fx;
        const c = j * cw + i;
        at[c] = (1 - (j + .5) / ch) * .7 + ((i + .5) / cw) * .3 + (top + (bottom - top) * fy - .5) * .35;
        order[c] = b8(i, j);
      }
    }
    return (k, alpha) => {
      const e = 1 - Math.pow(1 - k, 3);   // ease-out: quick to start, gentle to finish
      const head = e * (1.4 + 2 * FADE_BAND) - FADE_BAND - .2;   // the front starts below every cell and ends past every cell
      for (let c = 0; c < at.length; c++) {
        const m = Math.min(1, Math.max(0, (head - at[c]) / FADE_BAND * .5 + .5));
        alpha[c * 4 + 3] = order[c] < m ? 0 : 255;
      }
    };
  }

  function dissolve(plate) {
    const img = plate.img, parent = img.parentElement;
    if (reduce || !parent) return reveal(plate);
    // a fine paper screen over the finished print, two page px a cell, that thins away cell by cell along a ragged front
    // climbing from the lower left; the front is wide and soft, so the print reads as fading in through its own dots
    const f = fitOf(img), d = f.d, bc = Math.max(1, Math.round(FADE_PX * d));
    const cw = Math.ceil(f.W * d / bc), ch = Math.ceil(f.H * d / bc);
    if (!cw || !ch) return reveal(plate);
    const veil = document.createElement("canvas");
    veil.setAttribute("aria-hidden", "true");
    if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
    const is = getComputedStyle(img);
    Object.assign(veil.style, {
      position: "absolute", pointerEvents: "none", left: img.offsetLeft + "px", top: img.offsetTop + "px",
      width: f.W + "px", height: f.H + "px", borderRadius: is.borderRadius, zIndex: is.zIndex === "auto" ? "" : is.zIndex,
      imageRendering: "pixelated",
    });
    veil.width = cw; veil.height = ch;
    img.after(veil);
    plate.veil = veil;
    const vx = veil.getContext("2d");
    const cells = vx.createImageData(cw, ch), px = cells.data;
    const paper = paperBehind(img), open = frontOf(cw, ch, bc);
    for (let c = 0; c < cw * ch; c++) { px[c * 4] = paper[0]; px[c * 4 + 1] = paper[1]; px[c * 4 + 2] = paper[2]; }
    const ms = Math.min(2400, Math.max(1200, 1200 + f.W * .8));
    // like the cover, the picture pushes in a little as it settles
    if (img.animate) img.animate([{ transform: "scale(1.035)" }, { transform: "none" }], { duration: ms * 1.1, easing: "cubic-bezier(.16, 1, .3, 1)" });
    const t0 = performance.now();
    const frame = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      open(k, px);
      vx.putImageData(cells, 0, 0);
      if (!plate.shown) reveal(plate);   // the veil is painted over it: now the print can show beneath
      if (plate.veil !== veil) return;   // a newer dissolve has taken over
      if (k < 1) requestAnimationFrame(frame); else { veil.remove(); plate.veil = null; }
    };
    frame(t0);
  }

  /* ---------- each picture: print it once it has loaded and is near the screen; dissolve it in when it is seen ---------- */
  const plates = new WeakMap();
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); start(e.target); } }), { rootMargin: "1200px 0px" });
  // a drawing waiting in a hidden step of a pinned step section (painted.js) is shown as soon as it is printed, with
  // no paper entrance: its step hands over to it through the dots, and a paper screen over it would flash white
  const waitingStep = (img) => { const p = img.closest(".route-frame > .route-panel"); return !!p && !p.classList.contains("is-on"); };
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const plate = plates.get(e.target);
    if (!plate || !plate.url) return;
    seen.unobserve(e.target);
    if (plate.shown) return;
    if (waitingStep(e.target)) { reveal(plate); warmHandover(e.target); } else dissolve(plate);
  }), { threshold: 0, rootMargin: "0px 0px -10% 0px" });   // a tall banner counts as seen as soon as it is well on screen
  // reprint when the picture is shown at a different size, so its dots stay one screen pixel each; a check that comes
  // while a print is still being swapped in waits for it rather than being lost
  function recheck(plate) {
    clearTimeout(plate.timer);
    plate.timer = setTimeout(() => {
      if (plate.swapping) return recheck(plate);
      const f = fitOf(plate.img);
      if (Math.abs(f.bw - plate.size[0]) / plate.size[0] > .04 || Math.abs(f.bh - plate.size[1]) / plate.size[1] > .04) print(plate).then(() => recheck(plate));
    }, 250);
  }
  const resized = new ResizeObserver((es) => es.forEach((e) => {
    const plate = plates.get(e.target);
    if (plate && plate.size) recheck(plate);
  }));

  // the print is made from the sharpest copy of the picture: its data-ink-src, or the widest one in its srcset,
  // when that is wider than the copy the page loaded
  function sharpest(img) {
    let url = img.dataset.inkSrc || "", w = url ? Infinity : 0;
    (img.getAttribute("srcset") || "").split(",").forEach((c) => {
      const [u, d] = c.trim().split(/\s+/);
      const n = d && d.endsWith("w") ? parseFloat(d) : 0;
      if (u && n > w) { url = u; w = n; }
    });
    if (!url || w <= img.naturalWidth) return Promise.resolve(img);
    const big = new Image();
    big.src = url;
    return big.decode().then(() => big, () => img);
  }

  function start(img) {
    const go = () => {
      if (!img.naturalWidth) { showPlain(img); return; }
      sharpest(img).then((pic) => createImageBitmap(pic)).then((source) => {
        const plate = { img, source, range: toneRange(source) };
        plates.set(img, plate);
        // a banner has its own fade-in; the dissolve takes its place
        const art = img.closest(".banner-art");
        if (art) art.classList.add("is-ready", "is-instant");
        return print(plate).then(() => {
          if (!plate.url) return;
          resized.observe(img);
          seen.observe(img);
        });
      }).catch((err) => { console.error("ink plates: could not read a picture", err); showPlain(img); });
    };
    if (img.complete) go(); else img.addEventListener("load", go, { once: true });
    img.addEventListener("error", () => showPlain(img), { once: true });
  }

  /* ---------- the hand-over between step drawings (painted.js): the old drawing thins away through its dots ---------- */
  // the outgoing drawing is copied onto a canvas laid over its frame, the new one is shown beneath at once, and the copy
  // opens cell by cell along the same ragged front as the entrance, slower, like a page being turned. Nothing passes
  // through the paper, so the frame never washes out, and it runs the same forwards and backwards
  const HANDOVER_SLOW = 1.8;
  const HANDOVER_PX = 1;   // page px a cell: as fine as the drawing's own dots, so it breaks up dot by dot, not in squares
  // the hand-over's grid for a drawing as it is shown now; every step frame is the same size, so its front is worked out
  // once (in spare time, as the drawings are printed) and shared, and a change never stalls on it
  const fronts = new Map();
  function handoverGrid(img) {
    const f = fitOf(img), d = f.d;
    const W = Math.round(f.W * d), H = Math.round(f.H * d), bc = Math.max(1, Math.round(HANDOVER_PX * d));
    const cw = Math.ceil(W / bc), ch = Math.ceil(H / bc), key = `${cw}x${ch}x${bc}`;
    const front = () => { if (!fronts.has(key)) fronts.set(key, frontOf(cw, ch, bc)); return fronts.get(key); };
    return { f, d, W, H, bc, cw, ch, front };
  }
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  const warmHandover = (img) => idle(() => { const g = handoverGrid(img); if (g.W && g.H) g.front(); });
  document.addEventListener("ink:leave", (e) => {
    const img = e.target, next = e.detail && e.detail.next;
    const panel = img.parentElement, frame = panel && panel.parentElement;
    if (!frame || !(img instanceof HTMLImageElement)) return;
    if (frame.inkLeave) { frame.inkLeave.remove(); frame.inkLeave = null; }   // a hand-over still running gives way
    if (reduce || !img.complete || !img.naturalWidth) return;
    const g = handoverGrid(img), { f, d, W, H, cw, ch } = g;
    if (!f.W || !f.H) return;
    const snap = document.createElement("canvas");
    snap.width = W; snap.height = H;
    try { snap.getContext("2d").drawImage(img, f.ox * d, f.oy * d, f.cw * d, f.ch * d); }
    catch (err) { console.error("ink plates: could not hand a step drawing over", err); return; }
    const veil = document.createElement("canvas");
    veil.setAttribute("aria-hidden", "true");
    veil.width = W; veil.height = H;
    Object.assign(veil.style, {
      position: "absolute", pointerEvents: "none", zIndex: "5", borderRadius: "3px",
      left: panel.offsetLeft + panel.clientLeft + img.offsetLeft + "px", top: panel.offsetTop + panel.clientTop + img.offsetTop + "px",
      width: f.W + "px", height: f.H + "px",
    });
    frame.appendChild(veil);
    frame.inkLeave = veil;
    const vx = veil.getContext("2d");
    vx.imageSmoothingEnabled = false;
    vx.drawImage(snap, 0, 0);   // the old drawing whole from the first frame, while the new one may still be printing
    const mask = document.createElement("canvas");
    mask.width = cw; mask.height = ch;
    const mx = mask.getContext("2d"), cells = mx.createImageData(cw, ch), open = g.front();
    const ms = Math.min(2400, Math.max(1200, 1200 + f.W * .8)) * HANDOVER_SLOW;
    // the new drawing must be printed and showing before the old one opens over it, or the frame shows white through
    // the gaps: until then the old one simply stays (on a slow screen the step drawings are still being printed)
    const ready = () => {
      const np = next && plates.get(next);
      if (!next) return true;
      if (!np) return next.classList.contains("ink-plain");
      if (!np.url || np.swapping) return false;
      if (np.veil) { np.veil.remove(); np.veil = null; }
      if (!np.shown) { seen.unobserve(next); reveal(np); }
      return true;
    };
    let t0 = 0;
    const step = (now) => {
      if (frame.inkLeave !== veil) return;   // a newer hand-over has taken over
      if (!t0) {
        if (!ready()) { requestAnimationFrame(step); return; }
        t0 = now;
        if (next && next.animate) next.animate([{ transform: "scale(1.035)" }, { transform: "none" }], { duration: ms * 1.1, easing: "cubic-bezier(.16, 1, .3, 1)" });
      }
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      open(k, cells.data);
      mx.putImageData(cells, 0, 0);
      vx.globalCompositeOperation = "copy";
      vx.drawImage(mask, 0, 0, W, H);          // the cells still closed
      vx.globalCompositeOperation = "source-in";
      vx.drawImage(snap, 0, 0);                // the old drawing, only where they are
      vx.globalCompositeOperation = "source-over";
      if (k < 1) requestAnimationFrame(step); else { veil.remove(); frame.inkLeave = null; }
    };
    step(performance.now());
  });

  function take(root) {
    const found = root.matches && root.matches(PICTURES) ? [root] : [...(root.querySelectorAll ? root.querySelectorAll(PICTURES) : [])];
    found.forEach((img) => { if (!img.dataset.ink) { img.dataset.ink = "on"; near.observe(img); } });
  }
  take(document);
  // pictures that the page's scripts add later (the research list, the report cards)
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && take(n)))).observe(document.body, { childList: true, subtree: true });
})();
