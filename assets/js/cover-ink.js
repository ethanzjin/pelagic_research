/* Pelagic Research — the homepage cover drawing, printed in dots
   A pen drawing of a salmon farm on Øksfjorden sits under the dictionary entry. Its black pen lines stay solid; its grey
   shading is printed as a fine ordered dot screen, drawn live in WebGL so every dot lands on a whole screen pixel and stays
   crisp. Big screens get finer dots than phones and tablets, which are held closer and look small anyway.
   On load the dots print in, in a loose wave from the lower left; as the paper slides up over the cover they lift off
   again in the same way. Reduced motion: the drawing simply stands. No WebGL: the plain drawing. No JS: the plain entry. */
(() => {
  const hero = document.querySelector(".entry-hero");
  const entry = hero && hero.querySelector(".entry");
  if (!entry) return;

  const SRC = "assets/img/cover/oksfjorden-ink-3160.webp";
  const IMG_W = 3160, IMG_H = 1745;
  const RIDGE = 0.215;   // share of the drawing's height where the mountains peak inside the entry's width
  const LAST = 0.965;    // share of the height where the barge's reflection ends
  const GAP = 22;        // px between the definition and the mountains
  const LIGHTEN = 0.3;   // how far the grey shading is lifted towards the paper
  const PRINT_MS = 1600, PRINT_DELAY = 250;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // a phone or tablet: 1.5 page px per dot; a laptop or monitor: 1 page px, so the dots look as fine there as on a phone
  const dotPx = () => (Math.max(screen.width || 0, innerWidth) >= 1100 ? 1 : 1.5);

  hero.classList.add("has-ink");
  const canvas = document.createElement("canvas");
  canvas.className = "cover-ink";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false });

  const img = new Image();
  img.decoding = "async";
  img.alt = "";
  img.src = SRC;

  const st = { rect: [0, 0, 1, 1], prog: reduce ? 1 : 0, out: 0, dpr: 1 };

  // where the drawing goes: its lowest peaks just under the definition, the barge still in view at the bottom
  function place() {
    const W = hero.clientWidth, H = hero.clientHeight;
    const lift = parseFloat((entry.style.translate || "0 0").split(" ")[1]) || 0;   // painted.js lifts the entry on scroll
    const below = entry.offsetTop + entry.offsetHeight - lift + GAP;
    const narrow = W / H < 0.9;
    const fitH = (H - below - (narrow ? 56 : 4)) / (LAST - RIDGE);
    let h = narrow ? fitH : Math.min(W * IMG_H / IMG_W, fitH);
    if (!narrow) h = Math.max(h, W * 0.86 * IMG_H / IMG_W);   // never much narrower than the page on a desktop
    const w = h * IMG_W / IMG_H, cx = narrow ? 0.55 : 0.5;
    return { x: W / 2 - cx * w, y: below - RIDGE * h, w, h, W, H };
  }

  /* ---------- no WebGL: the plain drawing, placed the same way ---------- */
  function plain() {
    canvas.remove();
    img.className = "cover-ink cover-ink-plain";
    img.setAttribute("aria-hidden", "true");
    hero.prepend(img);
    const fit = () => {
      const r = place();
      Object.assign(img.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    };
    new ResizeObserver(fit).observe(hero);
    fit();
  }
  if (!gl) { plain(); return; }

  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform vec2 res;      // canvas size, device px
uniform vec4 rect;     // the drawing: x, y (from the top), width, height, device px
uniform float cell;    // dot size, whole device px
uniform float lighten;
uniform float prog;    // printing in, 0 to 1
uniform float outp;    // lifting off, 0 to 1
out vec4 o;
const vec3 PAPER = vec3(253., 252., 249.) / 255.;
const vec3 INK = vec3(22., 24., 29.) / 255.;
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
float bayer8(vec2 a) { return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
bool inside(vec2 uv) { return uv.x >= 0. && uv.y >= 0. && uv.x <= 1. && uv.y <= 1.; }
float lum(vec2 px) { vec2 uv = (px - rect.xy) / rect.zw; return inside(uv) ? texture(tex, uv).r : 1.; }
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 uv = (px - rect.xy) / rect.zw;
  float edge = smoothstep(0., .06, uv.x) * smoothstep(1., .94, uv.x);   // the drawing thins out to nothing at its sides
  float fine = lum(px);
  // a pen line darker than its surroundings stays solid; a dark patch is printed in dots like the rest of the shading
  float around = inside(uv) ? texture(tex, uv, 4.).r : 1.;
  float solid = (1. - smoothstep(.22, .38, fine)) * smoothstep(.1, .25, around - fine);
  vec2 c = floor(px / cell);
  float t = lum((c + .5) * cell);
  t = mix(t, 1., lighten * (.35 + .65 * smoothstep(0., .6, t)));
  t = mix(1., t, edge);
  float inked = max(solid * edge, step(t, bayer8(c) * .98 + .01));
  // the dots arrive, and later leave, each in its turn, in a loose wave from the lower left
  vec2 s = px / res;
  float wave = (1. - s.x) * .45 + (1. - s.y) * .25 + vnoise(px / 140.) * .3;
  float order = bayer8(c + 3.);
  float inK = clamp(prog * 1.9 - wave * .9, 0., 1.);
  float outK = clamp(outp * 1.9 - (1. - wave) * .9, 0., 1.);
  inked *= step(order, inK * 1.02) * step(outK * 1.02, order);
  o = vec4(mix(PAPER, INK, inked), 1.);
}`;
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let U;
  try {
    const pr = gl.createProgram();
    gl.attachShader(pr, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = {};
    ["res", "rect", "cell", "lighten", "prog", "outp"].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
  } catch (err) {
    console.error("cover drawing: WebGL setup failed, showing the plain drawing", err);
    plain();
    return;
  }

  let ready = false, queued = false;
  function draw() {
    queued = false;
    if (!ready) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform4f(U.rect, ...st.rect);
    gl.uniform1f(U.cell, Math.max(1, Math.round(dotPx() * st.dpr)));
    gl.uniform1f(U.lighten, LIGHTEN);
    gl.uniform1f(U.prog, st.prog);
    gl.uniform1f(U.outp, st.out);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function layout() {
    st.dpr = Math.min(devicePixelRatio || 1, 2);
    const r = place(), d = st.dpr;
    canvas.width = Math.round(r.W * d); canvas.height = Math.round(r.H * d);
    st.rect = [r.x * d, r.y * d, r.w * d, r.h * d];
    draw();
  }

  // as the paper slides up over the cover, the dots lift off; they are all gone a little before it is covered
  const sheet = document.querySelector(".sheet");
  const restY = () => (sheet ? sheet.offsetTop : hero.offsetHeight);
  function onScroll() {
    const p = Math.min(1, Math.max(0, scrollY / restY()));
    const out = reduce ? 0 : Math.min(1, p / 0.8);
    if (out !== st.out) { st.out = out; redraw(); }
  }

  function printIn() {
    if (reduce) { st.prog = 1; draw(); return; }
    const t0 = performance.now() + PRINT_DELAY;
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / PRINT_MS));
      st.prog = ease(k); draw();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // print once the definition has begun its own entrance (index.html adds .is-typeset when the type is in)
  function whenTypeset(fn) {
    if (hero.classList.contains("is-typeset")) return fn();
    const mo = new MutationObserver(() => { if (hero.classList.contains("is-typeset")) { mo.disconnect(); fn(); } });
    mo.observe(hero, { attributes: true, attributeFilter: ["class"] });
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); plain(); });
  img.onerror = () => console.error("cover drawing: could not load " + SRC);
  img.onload = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    ready = true;
    layout(); onScroll();
    whenTypeset(printIn);
  };
  new ResizeObserver(layout).observe(hero);
  addEventListener("scroll", onScroll, { passive: true });
})();
