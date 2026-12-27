/* Step drawings change through a mosaic, as on Aldaron's "path to partnership" (homepage "How a report gets made",
   Methodology). The change follows the scroll exactly, so it plays forwards and backwards at the reader's pace:
   the drawing breaks into halftone dots, the dots open onto a mosaic of the same drawing in small rounded tiles on dark
   ink, the old tiles fall away as the next drawing's tiles rain in from above, left to right, and the new drawing grows
   back out of its dots. Between changes the drawing itself shows, as before. Only frames whose panels are all drawings
   take part; without WebGL2 the drawings simply switch (route.css). painted.js pins the section and moves the panels
   into the frame (.is-live); this script only draws. */
(() => {
  "use strict";
  const INK = [0x16, 0x18, 0x1d], PAPER = [0xfd, 0xfc, 0xf9];
  const COLS = 172;           // tiles across the frame, as Aldaron's (never smaller than 3 page px)
  const LEVELS = 5;           // each tile's grey is rounded to one of six steps, so the mosaic reads as tiles
  const DOT = 12;             // halftone screen: page px between dots (two grids, the second offset by half)
  const DOT_FULL = 7.7;       // dot radius at which the dots have merged into the whole picture
  const OUT = [-0.45, -0.3];  // around each change (in steps of scrolling): the old drawing shrinks into its dots
  const TILES = [-0.3, 0.3];  //   the tiles change over
  const IN = [0.3, 0.45];     //   the new drawing grows back out of its dots
  const FOLLOW_MS = 380;      // the picture follows the scroll with this much give, so a flick doesn't snap it
  // on a phone a change never stops halfway: once the step changes, its picture plays the whole change through, this
  // long a step, forwards or backwards (a computer follows the scroll exactly)
  const PHONE = matchMedia("(max-width: 899px)"), PHONE_MS = 1100;
  // a drawing whose pixels read back as nearly all ink is a blank read (Safari can hand over a picture before it is
  // decoded): the mosaic then stands down for that section and the drawings simply switch, never black tiles
  const BLANK = 0.15;

  const VS = `#version 300 es
precision highp float;
uniform vec2 grid, res, off;
uniform float tile, gap, a;
uniform sampler2D oldT, newT;
out vec4 col; out vec2 lp; flat out float half_;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  int cols = int(grid.x), count = cols * int(grid.y), id = gl_InstanceID;
  bool isNew = id >= count;
  if (isNew) id -= count;
  ivec2 cell = ivec2(id % cols, id / cols);
  float fi = float(id), j = h(fi + 1.9);
  float m = float(cell.x) / grid.x * .6 + h(fi) * .2;   // left to right, a little ragged
  float w = clamp((a - m) / .2, 0., 1.);
  w = w * w * (3. - 2. * w);
  vec2 p = off + vec2(cell) * tile;
  float alpha; vec3 c;
  if (!isNew) {   // the old tile falls away
    float I = w * w;
    p += vec2(sin(I * 3. + j * 6.) * 14. * I, I * res.y * .6);
    alpha = 1. - w; c = texelFetch(oldT, cell, 0).rgb;
  } else {        // the new one drops in from above
    float L = 1. - w;
    p += vec2(sin(L * 4. + j * 6.) * 16. * L, -L * L * (res.y * .5 + j * res.y * .35));
    alpha = min(1., w * 1.4); c = texelFetch(newT, cell, 0).rgb;
  }
  float size = tile - gap;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 pos = p + corner * size;
  gl_Position = alpha < .004 ? vec4(2., 2., 2., 1.) : vec4(pos / res * 2. - 1., 0., 1.) * vec4(1., -1., 1., 1.);
  col = vec4(c, alpha); lp = (corner - .5) * size; half_ = size * .5;
}`;
  const FS = `#version 300 es
precision highp float;
uniform float dpr;
in vec4 col; in vec2 lp; flat in float half_;
out vec4 o;
void main() {
  float r = half_ * .6;
  vec2 q = abs(lp) - vec2(half_ - r);
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  o = vec4(col.rgb, col.a * clamp(.5 - d * dpr, 0., 1.));
}`;

  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const ramp = (x, [a, b]) => clamp01((x - a) / (b - a));
  const smooth = (x) => x * x * (3 - 2 * x);

  function program(gl) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  // a drawing's tiles: its picture as the frame shows it (object-fit: cover at its focus), averaged over each tile and
  // rounded to a few greys between the ink and the paper
  // (pic is a plain copy of the picture: an img chosen from a srcset reports its size scaled by the pick's density)
  function tilesOf(pic, img, cols, rows, W, H) {
    const nw = pic.naturalWidth, nh = pic.naturalHeight;
    if (!nw || !nh) return null;
    const s = Math.max(W / nw, H / nh), sw = W / s, sh = H / s;
    const pos = getComputedStyle(img).objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
    const sx = (nw - sw) * (pos[0] ?? 0.5), sy = (nh - sh) * (pos[1] ?? 0.5);
    const K = 4, c = document.createElement("canvas");
    c.width = cols * K; c.height = rows * K;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.imageSmoothingQuality = "high";
    x.drawImage(pic, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const px = x.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(cols * rows * 4);
    let mean = 0;
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
      let sum = 0;
      for (let yy = 0; yy < K; yy++) for (let xx = 0; xx < K; xx++) {
        const i = ((ty * K + yy) * c.width + tx * K + xx) * 4;
        sum += px[i] * .299 + px[i + 1] * .587 + px[i + 2] * .114;
      }
      mean += sum / (K * K * 255);
      const q = Math.round(Math.pow(sum / (K * K * 255), .8) * LEVELS) / LEVELS, o = (ty * cols + tx) * 4;
      for (let k = 0; k < 3; k++) out[o + k] = Math.round(INK[k] + (PAPER[k] - INK[k]) * q);
      out[o + 3] = 255;
    }
    return mean / (cols * rows) < BLANK ? "blank" : out;
  }

  // a drawing's halftone: dots of radius r on two offset grids; none at 0, the whole picture once they merge
  function halftone(img, k) {
    if (k >= 1) { img.style.opacity = ""; img.style.maskImage = img.style.webkitMaskImage = ""; return; }
    if (k <= 0) { img.style.opacity = "0"; return; }
    const r = (smooth(k) * DOT_FULL).toFixed(2), g = `radial-gradient(circle, #000 ${r}px, transparent ${(+r + .75).toFixed(2)}px)`;
    img.style.opacity = "";
    img.style.maskImage = img.style.webkitMaskImage = `${g}, ${g}`;
    img.style.maskSize = img.style.webkitMaskSize = `${DOT}px ${DOT}px`;
    img.style.maskPosition = img.style.webkitMaskPosition = `0 0, ${DOT / 2}px ${DOT / 2}px`;
  }

  function mosaic(sec) {
    const run = sec.querySelector(".route-run"), frame = sec.querySelector(".route-frame");
    // in step order whether they sit under their steps or have already been moved into the frame
    const panels = [...sec.querySelectorAll(".route-panel")];
    const n = panels.length;
    if (!run || !frame || n < 2 || n !== sec.querySelectorAll(".route-step").length || panels.some((p) => !p.classList.contains("is-art"))) return;
    const imgs = panels.map((p) => p.querySelector("img"));
    if (imgs.some((i) => !i)) return;

    let canvas = null, gl = null, prog, u, texs = [], grid = null, on = false, seen = false, off = false;
    let target = 0, cur = 0, last = 0, raf = 0, drawn = "";

    const progress = () => {
      const span = run.offsetHeight - innerHeight, top = run.getBoundingClientRect().top;
      const f = clamp01(-top / Math.max(span, 1)) * n;
      return PHONE.matches ? Math.min(n - 1, Math.floor(f)) + 0.5 : f;   // a phone aims for the step's settled picture
    };

    function layout() {
      const p = panels[0];
      const W = p.clientWidth, H = p.clientHeight;
      if (!W || !H) return false;
      Object.assign(canvas.style, { left: p.offsetLeft + p.clientLeft + "px", top: p.offsetTop + p.clientTop + "px", width: W + "px", height: H + "px" });
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const tile = Math.max(3, W / COLS), cols = Math.floor(W / tile), rows = Math.floor(H / tile);
      grid = { W, H, dpr, tile, cols, rows, gap: Math.max(.5, tile * .14), off: [(W - cols * tile) / 2, (H - rows * tile) / 2] };
      imgs.forEach((img, i) => fill(i));
      drawn = "";
      return true;
    }

    function fill(i) {
      if (!grid || !gl) return;
      const g = grid, img = imgs[i], pic = new Image();
      pic.src = img.currentSrc || img.src;
      pic.decode().then(() => {
        if (grid !== g || !gl) return;   // laid out again meanwhile: that layout fills it
        const data = tilesOf(pic, img, g.cols, g.rows, g.W, g.H);
        if (!data) return;
        if (data === "blank") { console.error("step mosaic: a drawing read as blank; the steps switch without the mosaic"); off = true; stop(); return; }
        gl.bindTexture(gl.TEXTURE_2D, texs[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.cols, g.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        drawn = "";
        if (on && seen) draw(cur);
      }).catch((err) => console.error("step mosaic: could not read a drawing", err));
    }

    function draw(f) {
      // the change in hand is the one nearest: from drawing b - 1 to drawing b, centred where the step changes
      const b = Math.min(n - 1, Math.max(1, Math.round(f))), x = f - b;
      const a = smooth(ramp(x, TILES));
      imgs.forEach((img, i) => {
        if (i === b - 1) halftone(img, 1 - ramp(x, OUT));
        else if (i === b) halftone(img, ramp(x, IN));
        else halftone(img, 0);
      });
      // between changes the canvas is plain paper, as the frame always was: a drawing still waiting to fade in
      // (ink-plates.js) must show paper behind it, not its tiles, or it seems to load twice
      const rest = x <= OUT[0] || x >= IN[1];
      const key = rest ? `rest:${canvas.width}` : `${b}:${a.toFixed(4)}:${canvas.width}`;
      if (key === drawn) return;
      drawn = key;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const ground = rest ? PAPER : INK;
      gl.clearColor(ground[0] / 255, ground[1] / 255, ground[2] / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (rest) return;
      gl.uniform2f(u.grid, grid.cols, grid.rows);
      gl.uniform2f(u.res, grid.W, grid.H);
      gl.uniform2f(u.off, grid.off[0], grid.off[1]);
      gl.uniform1f(u.tile, grid.tile);
      gl.uniform1f(u.gap, grid.gap);
      gl.uniform1f(u.a, a);
      gl.uniform1f(u.dpr, grid.dpr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[b - 1]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[b]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, grid.cols * grid.rows * 2);
    }

    const tick = (now) => {
      raf = 0;
      if (!on) return;
      const dt = Math.min(64, now - (last || now));
      last = now;
      if (PHONE.matches) {
        const step = dt / PHONE_MS;
        cur = Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step;
      } else {
        cur += (target - cur) * (1 - Math.exp(-dt / FOLLOW_MS));
        if (Math.abs(target - cur) < .0005) cur = target;
      }
      if (seen && grid) draw(cur);
      if (cur !== target) raf = requestAnimationFrame(tick); else last = 0;
    };
    const follow = () => { if (!on) return; target = progress(); if (!raf) raf = requestAnimationFrame(tick); };

    function build() {
      canvas = document.createElement("canvas");
      canvas.className = "route-mosaic";
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false });
      if (!gl) { canvas = null; return false; }
      try { prog = program(gl); }
      catch (err) { console.error("step mosaic: could not start", err); canvas = gl = null; return false; }
      gl.useProgram(prog);
      u = {};
      ["grid", "res", "off", "tile", "gap", "a", "dpr", "oldT", "newT"].forEach((k) => { u[k] = gl.getUniformLocation(prog, k); });
      gl.uniform1i(u.oldT, 0); gl.uniform1i(u.newT, 1);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      texs = imgs.map(() => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(PAPER.concat(255)));
        [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
        return t;
      });
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); off = true; stop(); }, { once: true });
      return true;
    }

    function start() {
      if (on || off || !frame.contains(panels[0])) return;
      if (!canvas && !build()) return;
      frame.prepend(canvas);
      frame.classList.add("has-mosaic");
      on = true;
      if (!layout()) { stop(); return; }
      cur = target = progress();
      draw(cur);
    }
    function stop() {
      on = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; last = 0;
      frame.classList.remove("has-mosaic");
      if (canvas) canvas.remove();
      imgs.forEach((img) => halftone(img, 1));
    }

    const decide = () => (sec.classList.contains("is-live") ? start() : stop());
    new MutationObserver(decide).observe(sec, { attributes: true, attributeFilter: ["class"] });
    // the drawings are printed (ink-plates.js) after the page loads: their tiles are taken again once they are
    imgs.forEach((img, i) => img.addEventListener("load", () => { if (on) fill(i); }));
    new ResizeObserver(() => { if (on && layout()) draw(cur); }).observe(frame);
    // a window dragged to another screen: the same size on the page, but different pixels
    let ratio = devicePixelRatio;
    const newScreen = () => { if (devicePixelRatio === ratio) return; ratio = devicePixelRatio; if (on && layout()) draw(cur); };
    ["resize", "scroll"].forEach((e) => addEventListener(e, newScreen, { passive: true }));
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) follow(); }).observe(frame);
    addEventListener("scroll", follow, { passive: true });
    decide();
  }

  const go = () => document.querySelectorAll("[data-route]").forEach(mosaic);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
