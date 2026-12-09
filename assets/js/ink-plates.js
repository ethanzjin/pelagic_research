/* Pelagic Research — every picture printed in dots, like the homepage cover
   Each painting and photograph (anything under assets/img/paintings/ or assets/img/photos/, unless it has data-ink="off")
   is printed by one shared WebGL renderer into the same fine ordered dot screen as the cover (finer still on small pictures), pen
   lines kept solid, shading lifted towards the paper. The printed picture goes back into the same <img>, sized so each
   dot lands on one screen pixel, so the page's own layout, crops and hovers keep working.
   When a picture first comes into view it dissolves in like the cover: a ragged front climbs from its lower left,
   printing it for a moment in coarse black dots, then leaves the fine print behind.
   The pictures stay hidden (polish.css) until printed. No WebGL, or anything fails: the original picture is shown.
   Reduced motion: printed, no dissolve. */
(() => {
  const PICTURES = 'img[src*="assets/img/ink/"]:not([data-ink="off"]), img[src*="assets/img/paintings/"]:not([data-ink="off"]), img[src*="assets/img/photos/"]:not([data-ink="off"])';
  const LIGHTEN = 0.3;          // as on the cover: how far the grey shading is lifted towards the paper
  const BAND = 0.2;             // how wide the coarse inked front is, as a share of the picture
  // a small picture is printed at a higher resolution than the screen and scaled down, so its dots shrink below a
  // screen pixel and read as fine engraving rather than blocks: it gets at least FINE_PX bitmap px across, up to SUPER per page px
  const FINE_PX = 1600, SUPER = 3;
  let MAX_SIDE = 8192;          // the largest bitmap printed (or the GPU's limit, if lower); anything bigger is scaled
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // as on the cover: a phone or tablet gets 1.5 page px per dot, a laptop or monitor 1
  const dotPx = () => (Math.max(screen.width || 0, innerWidth) >= 1100 ? 1 : 1.5);
  const dprNow = () => Math.min(devicePixelRatio || 1, 2);

  const showPlain = (img) => img.classList.add("ink-plain");

  /* ---------- the shared renderer ---------- */
  const glc = document.createElement("canvas");
  const gl = glc.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) { document.querySelectorAll(PICTURES).forEach(showPlain); return; }
  MAX_SIDE = Math.min(MAX_SIDE, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));

  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform vec2 res;       // the printed bitmap, device px
uniform float cell;     // dot size, whole device px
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
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  float fine = lum(px / res, 0.);
  // a line darker than its surroundings stays solid; a dark patch is printed in dots like the rest of the shading
  float solid = (1. - smoothstep(.22, .38, fine)) * smoothstep(.1, .25, lum(px / res, 4.) - fine);
  vec2 c = floor(px / cell);
  float t = lum((c + .5) * cell / res, 0.);
  t = mix(t, 1., lighten * (.35 + .65 * smoothstep(0., .6, t)));
  o = vec4(mix(PAPER, INK, max(solid, step(t, bayer8(c) * .98 + .01))), 1.);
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
    ["res", "cell", "lighten", "range"].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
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
    const p = Math.max(d, Math.min(SUPER, FINE_PX / Math.max(cw, 1)));   // bitmap px per page px
    let bw = Math.round(cw * p), bh = Math.round(ch * p);
    const over = Math.max(bw, bh) / MAX_SIDE;
    if (over > 1) { bw = Math.round(bw / over); bh = Math.round(bh / over); }
    return { W, H, d, p, bw, bh, cw, ch, ox: (W - cw) * px, oy: (H - ch) * py };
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
      gl.uniform1f(U.cell, Math.max(1, Math.round(dotPx() * f.d * f.d / f.p)));
      gl.uniform1f(U.lighten, LIGHTEN);
      gl.uniform2f(U.range, plate.range[0], plate.range[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      glc.toBlob((blob) => {
        if (!blob) { showPlain(plate.img); return done(); }
        const old = plate.url;
        plate.url = URL.createObjectURL(blob);
        plate.size = [f.bw, f.bh];
        plate.swapping = true;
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

  function dissolve(plate) {
    const img = plate.img, parent = img.parentElement;
    if (reduce || !parent) return;
    const f = fitOf(img), d = f.d, bc = Math.max(2, Math.round(2.5 * d));
    const cw = Math.ceil(f.W * d / bc), ch = Math.ceil(f.H * d / bc);
    if (!cw || !ch) return;
    // the picture's tones on the coarse grid, placed as the page shows it, for the inked front
    const tones = document.createElement("canvas");
    tones.width = cw; tones.height = ch;
    const tx = tones.getContext("2d", { willReadFrequently: true });
    tx.drawImage(plate.source, f.ox * d / bc, f.oy * d / bc, f.cw * d / bc, f.ch * d / bc);
    const td = tx.getImageData(0, 0, cw, ch).data;
    const [lo, hi] = plate.range;
    const tone = (i) => Math.min(1, Math.max(0, ((td[i] * .299 + td[i + 1] * .587 + td[i + 2] * .114) / 255 - lo) / (hi - lo)));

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
    const vx = veil.getContext("2d");
    const cells = vx.createImageData(cw, ch), px = cells.data;
    const paper = paperBehind(img), INK = [22, 24, 29], n = .045 * bc / 2.5;
    const ms = Math.min(2600, Math.max(1300, 1300 + f.W * .9));
    const t0 = performance.now();
    const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;
    const frame = (now) => {
      const k = ease(Math.min(1, Math.max(0, (now - t0) / ms)));
      for (let j = 0; j < ch; j++) {
        for (let i = 0; i < cw; i++) {
          const o = (j * cw + i) * 4, sx = (i + .5) / cw, sy = (j + .5) / ch;
          const fr = (1 - sy) * .7 + sx * .3 + (vnoise(i * n, j * n) - .5) * .35;
          const m = Math.min(1, Math.max(0, (k * (1 + 2 * BAND) - BAND - fr) / BAND * .5 + .5));
          const w = 1 - Math.abs(m * 2 - 1);
          let col = null;   // null: the printed picture shows through
          if (b8(i + 6, j + 1) < w * 1.15) {
            const t = tone(o);
            col = t * .93 + .05 < b8(i + 3, j + 5) && t < .9 ? INK : paper;   // the coarse front: darker, bare paper stays bare
          } else if (b8(i, j) >= m) col = paper;                               // the front has not reached it yet
          if (col) { px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255; } else px[o + 3] = 0;
        }
      }
      vx.putImageData(cells, 0, 0);
      if (k < 1) requestAnimationFrame(frame); else veil.remove();
    };
    frame(t0);
  }

  /* ---------- each picture: print it once it has loaded and is near the screen; dissolve it in when it is seen ---------- */
  const plates = new WeakMap();
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); start(e.target); } }), { rootMargin: "800px 0px" });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const plate = plates.get(e.target);
    if (!plate || !plate.url) return;
    seen.unobserve(e.target);
    dissolve(plate);
  }), { threshold: .15 });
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

  function take(root) {
    const found = root.matches && root.matches(PICTURES) ? [root] : [...(root.querySelectorAll ? root.querySelectorAll(PICTURES) : [])];
    found.forEach((img) => { if (!img.dataset.ink) { img.dataset.ink = "on"; near.observe(img); } });
  }
  take(document);
  // pictures that the page's scripts add later (the research list, the report cards)
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && take(n)))).observe(document.body, { childList: true, subtree: true });
})();
