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
  const MID_DOTS = 2;           // twice as fine as a page px: clean, but the dots still show
  // on a laptop or monitor the large pictures that stand by themselves show their dots as a phone does: about DESK_DOT
  // page px each, crisp. Sector pictures, step drawings and other small ones keep the finer print: coarse dots spoil them
  const DESK_DOT = 1, LARGE = ".wwd-art, .try-art, .contact-art, .banner-art";
  const PHONE = matchMedia("(max-width: 899px)");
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
  // a phone can take the renderer back (memory, a long time in the background). Pictures already printed keep their print;
  // the rest show as the originals, since a lost renderer would only print blank ones
  let lost = false;
  glc.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; });
  const gone = () => lost || gl.isContextLost();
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
uniform vec4 crop;      // the part of the picture that shows: x, y, width, height, as shares of it
uniform vec2 range;     // the picture's darkest and lightest tones, stretched to ink and paper
out vec4 o;
const vec3 PAPER = vec3(253., 252., 249.) / 255.;
const vec3 INK = vec3(22., 24., 29.) / 255.;
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
float bayer8(vec2 a) { return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }
float lum(vec2 uv, float bias) {
  float l = dot(texture(tex, clamp(crop.xy + uv * crop.zw, 0., 1.), bias).rgb, vec3(.299, .587, .114));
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
    ["res", "ss", "cell", "lighten", "range", "crop"].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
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
  // the picture's box, fractions kept: rounded (clientWidth), a print came out a pixel too big on a monitor at 150%, and
  // the browser squeezed it to fit, blurring every dot
  function boxOf(img, cs) {
    const num = (k) => parseFloat(cs[k]) || 0, framed = cs.boxSizing === "border-box";
    const side = (size, a, b, rounded) => {
      const v = num(size) - (framed ? num(`border${a}Width`) + num(`border${b}Width`) + num(`padding${a}`) + num(`padding${b}`) : 0);
      return Math.abs(v - rounded) < 1 ? v : rounded;
    };
    return [side("width", "Left", "Right", img.clientWidth), side("height", "Top", "Bottom", img.clientHeight)];
  }
  // back to the page's own fit: while the box is changing size, until the picture is printed again for it
  const loose = (img) => { img.style.objectFit = img.style.objectPosition = ""; };
  const oneToOne = (img) => { img.style.objectFit = "none"; img.style.objectPosition = "0 0"; };
  function fitOf({ img, source }) {
    const wasExact = img.style.objectFit === "none";
    loose(img);
    const cs = getComputedStyle(img), [W, H] = boxOf(img, cs), d = dprNow();
    const nw = source.width, nh = source.height;   // the picture itself: the img may already hold a cropped print
    const fit = cs.objectFit, at = cs.objectPosition;
    if (wasExact) oneToOne(img);
    let cw = W, ch = H;   // the picture's drawn size inside its box, css px
    if (fit === "cover" || fit === "contain") {
      const s = fit === "cover" ? Math.max(W / nw, H / nh) : Math.min(W / nw, H / nh);
      cw = nw * s; ch = nh * s;
    }
    const [px, py] = (at || "50% 50%").split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : .5));
    // dots per page px: up to SUPER for a picture narrower than FINE_PX page px, one on a large one
    const k = Math.min(SUPER, Math.max(1, FINE_PX / Math.max(cw, 1)));
    // fine dots per device px (averaged by the shader), and the dot's size in fine dots. On a laptop or monitor a
    // picture PIXEL_PX wide or more gets MID_DOTS dots per page px; a smaller one (a thumbnail) keeps finer dots, or it
    // turns to blocks. A phone prints its pictures in the same dots, except the small report pictures (the homepage's
    // Earlier reports, the Research cards), which keep the full-resolution fine dots so they stay sharp
    const mid = desk() ? cw >= PIXEL_PX : !img.closest(".ledger-plate, .card-media");
    let ss = mid ? Math.max(1, Math.round(MID_DOTS / d)) : Math.min(3, Math.max(1, Math.round(k / d)));
    let cell = mid ? Math.max(1, Math.round(d * ss / MID_DOTS)) : desk() ? Math.max(1, Math.round(d / ss)) : 1;
    if (desk() && cw >= PIXEL_PX && img.closest(LARGE)) {
      // the dot in half screen px, never under one: a whole number prints crisp, a half is averaged
      const half = Math.max(2, Math.round(d * DESK_DOT * 2 - .1));
      ss = half % 2 ? 2 : 1;
      cell = half % 2 ? half : half / 2;
    }
    const ox = (W - cw) * px, oy = (H - ch) * py;
    let bw = Math.round(cw * d), bh = Math.round(ch * d), crop = [0, 0, 1, 1], shown = cw;
    // a picture that fills its box is printed as the part that shows, in whole screen pixels, and set in the box one to
    // one (print, below): wherever the box lands, even between pixels, no dot is stretched or blurred
    const exact = fit !== "contain" && Math.abs(d - devicePixelRatio) < .01 && Math.max(W, H) * d < MAX_SIDE;
    if (exact) {
      bw = Math.ceil(W * d - 1 / 32); bh = Math.ceil(H * d - 1 / 32);
      crop = [-ox / cw, -oy / ch, bw / d / cw, bh / d / ch]; shown = bw / d;
    }
    const over = Math.max(bw, bh) / MAX_SIDE;
    if (over > 1) { bw = Math.round(bw / over); bh = Math.round(bh / over); }
    return { W, H, d, ss, cell, bw, bh, shown, crop, exact };
  }

  /* ---------- printing, one picture at a time ---------- */
  let queue = Promise.resolve();
  function print(plate) {
    queue = queue.then(() => new Promise((done) => {
      if (gone()) { if (!plate.url) showPlain(plate.img); return done(); }
      const f = fitOf(plate);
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
      gl.uniform4f(U.crop, ...f.crop);
      gl.uniform2f(U.range, plate.range[0], plate.range[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      glc.toBlob((blob) => {
        if (!blob || gone()) { if (!plate.url) showPlain(plate.img); return done(); }
        const old = plate.url;
        plate.url = URL.createObjectURL(blob);
        plate.size = [f.bw, f.bh];
        plate.box = [f.W, f.H];
        plate.swapping = true;
        if (!plate.shown) plate.img.classList.add("ink-wait");
        // handed over with its true density, so the browser sizes it as the page showed the original
        plate.img.removeAttribute("sizes");
        plate.img.srcset = `${plate.url} ${f.bw / f.shown}x`;
        plate.img.src = plate.url;
        if (f.exact) oneToOne(plate.img); else loose(plate.img);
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

  // On a phone, a picture inside a section that is still sliding in is drawn a little soft, then snaps sharp when the slide
  // stops. A picture marked data-ink-steady waits for the slide to end (never longer than 1.5s) before it fades in.
  const SLIDE_WAIT = 1500;
  function slidesOver(el) {
    const slides = [];
    for (let e = el; e; e = e.parentElement) for (const a of e.getAnimations ? e.getAnimations() : [])
      if (a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)) slides.push(a.finished);
    return slides.length ? Promise.race([Promise.allSettled(slides), new Promise((done) => setTimeout(done, SLIDE_WAIT))]) : null;
  }

  function dissolve(plate) {
    const img = plate.img, parent = img.parentElement;
    if (reduce || !parent) return reveal(plate);
    if (PHONE.matches && "inkSteady" in img.dataset && !plate.waited) {
      plate.waited = true;
      const slide = slidesOver(parent);
      if (slide) return void slide.then(() => dissolve(plate));
    }
    // a fine paper screen over the finished print, two page px a cell, that thins away cell by cell along a ragged front
    // climbing from the lower left; the front is wide and soft, so the print reads as fading in through its own dots
    const f = fitOf(plate), d = f.d, bc = Math.max(1, Math.round(FADE_PX * d));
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
    // like the cover, the picture pushes in a little as it settles; not on a phone, where the pictures fill the width
    // and the push read as the page itself zooming while the reader scrolled
    // nor on a picture marked data-ink-steady: the push softens fine dots, which then snap sharp, and look darker, as it ends
    if (img.animate && !PHONE.matches && !("inkSteady" in img.dataset)) img.animate([{ transform: "scale(1.035)" }, { transform: "none" }], { duration: ms * 1.1, easing: "cubic-bezier(.16, 1, .3, 1)" });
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
    if (waitingStep(e.target)) reveal(plate); else dissolve(plate);   // a step drawing waiting its turn changes in through step-mosaic.js
  }), { threshold: 0, rootMargin: "0px 0px -10% 0px" });   // a tall banner counts as seen as soon as it is well on screen
  // reprint when the picture is shown at a different size, so its dots stay one screen pixel each; a check that comes
  // while a print is still being swapped in waits for it rather than being lost
  // a print can change its own box by a fraction of a pixel: pixel-sized corrections stop after this many at one window
  // width, so a drawing never keeps reprinting itself; a real resize always reprints
  const REPRINTS = 3;
  const far = (a, b) => Math.abs(a - b) / b > .04;
  function mayReprint(plate, f) {
    if (far(f.bw, plate.size[0]) || far(f.bh, plate.size[1])) return true;
    const layout = `${innerWidth}@${devicePixelRatio}`;
    if (plate.layout !== layout) { plate.layout = layout; plate.reprints = 0; }
    return ++plate.reprints <= REPRINTS;
  }
  function recheck(plate) {
    clearTimeout(plate.timer);
    plate.timer = setTimeout(() => {
      if (plate.swapping) return recheck(plate);
      const f = fitOf(plate);
      if (!f.bw || !f.bh) return;
      if (f.bw === plate.size[0] && f.bh === plate.size[1]) { if (f.exact) oneToOne(plate.img); return; }
      if (gone()) return loose(plate.img);   // no reprint: the print it has is fitted to the new size
      if (mayReprint(plate, f)) print(plate).then(() => recheck(plate));
      else if (f.exact) oneToOne(plate.img);
    }, 250);
  }
  const resized = new ResizeObserver((es) => es.forEach((e) => {
    const plate = plates.get(e.target);
    if (!plate || !plate.size) return;
    if (far(plate.img.clientWidth, plate.box[0]) || far(plate.img.clientHeight, plate.box[1])) loose(plate.img);
    recheck(plate);
  }));

  // a window dragged to another screen keeps its size on the page but not its pixels: print everything again for it
  const printed = new Set();
  let ratio = devicePixelRatio;
  function newScreen() {
    if (devicePixelRatio === ratio) return;
    ratio = devicePixelRatio;
    printed.forEach((plate) => { if (plate.img.isConnected) recheck(plate); else printed.delete(plate); });
  }
  ["resize", "scroll"].forEach((e) => addEventListener(e, newScreen, { passive: true }));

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

  // the picture's pixels, ready to print. Safari (and so every browser on an iPhone) can hand over a lazy picture
  // before its pixels are decoded, as a blank black copy, and the print then comes out black; so the picture is decoded
  // first, and a copy that still reads as nearly all black is read again, up to READ_TRIES times; if it never reads
  // properly the original picture is shown instead of a black print
  const READ_TRIES = 3, READ_WAIT_MS = 250, BLANK = .2;
  function readable(pic, tries = READ_TRIES) {
    const decoded = pic.decode ? pic.decode().catch(() => {}) : Promise.resolve();
    return decoded.then(() => createImageBitmap(pic)).then((source) => {
      const range = toneRange(source);
      if (range[1] >= BLANK) return { source, range };
      source.close();
      if (tries <= 1) throw new Error("the picture's pixels read as blank");
      return new Promise((r) => setTimeout(r, READ_WAIT_MS)).then(() => readable(pic, tries - 1));
    });
  }

  function start(img) {
    const go = () => {
      if (!img.naturalWidth) { showPlain(img); return; }
      sharpest(img).then(readable).then(({ source, range }) => {
        const plate = { img, source, range };
        plates.set(img, plate);
        // a banner has its own fade-in; the dissolve takes its place
        const art = img.closest(".banner-art");
        if (art) art.classList.add("is-ready", "is-instant");
        return print(plate).then(() => {
          if (!plate.url) return;
          printed.add(plate);
          resized.observe(img);
          seen.observe(img);
        });
      }).catch((err) => { console.error("ink plates: could not read a picture", err); showPlain(img); });
    };
    if (img.complete) go(); else img.addEventListener("load", go, { once: true });
    img.addEventListener("error", () => showPlain(img), { once: true });
  }

  function take(root) {
    const found = root.matches && root.matches(PICTURES) ? [root] : [...(root.querySelectorAll ? root.querySelectorAll(PICTURES) : [])];
    found.forEach((img) => { if (!img.dataset.ink) { img.dataset.ink = "on"; near.observe(img); } });
  }
  take(document);
  // pictures that the page's scripts add later (the research list, the report cards)
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && take(n)))).observe(document.body, { childList: true, subtree: true });
})();
