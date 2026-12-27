/* Pelagic Research — the homepage cover drawing, printed in dots
   A pen drawing of a salmon farm on Øksfjorden sits under the dictionary entry. Its black pen lines stay solid; its grey
   shading is printed as a fine ordered dot screen, drawn live in WebGL so every dot lands on a whole screen pixel and stays
   crisp. Big screens get finer dots than phones and tablets, which are held closer and look small anyway.
   On load a ragged front climbs from the lower left like ink soaking through paper: inside it the drawing prints for a
   moment in coarse black dots, behind it the fine drawing is left, pushing in slightly as it settles. The front carries
   on up through the definition, which is printed in by the same wave. As the paper slides up over the cover the dots
   sink away in columns, like silt settling.
   Reduced motion: the drawing and the definition simply stand. No WebGL: the plain drawing. No JS: the plain entry. */
(() => {
  const hero = document.querySelector(".entry-hero");
  const entry = hero && hero.querySelector(".entry");
  if (!entry) return;

  const SRC = "assets/img/cover/oksfjorden-ink-3160.webp";
  const IMG_W = 3160, IMG_H = 1745;
  const RIDGE = 0.215;   // share of the drawing's height where the mountains peak inside the entry's width
  const LAST = 0.965;    // share of the height where the barge's reflection ends
  const REFLECT_CROP = 0.03;   // on a wide screen this much of the reflection may fall below the screen
  const OVERSCAN = 1.04;  // how much wider than the screen the drawing is at least, so the mountains never stop short
  const GAP = 22;        // px between the definition and the mountains
  const LIGHTEN = 0.3;   // how far the grey shading is lifted towards the paper
  const PRINT_MS = 2600, PRINT_DELAY = 250;
  const BAND = 0.2;      // how wide the coarse inked front is, as a share of the screen
  const PAPER_RGB = [253, 252, 249];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // a phone or tablet: 1.5 page px per dot; a laptop or monitor: 1 page px, so the dots look as fine there as on a phone
  // a laptop or monitor: one page px per dot, printed at up to 2x. A phone or tablet: one screen pixel per dot at its full
  // resolution (up to 3x), where the drawing is smaller, so it is just as fine against the drawing as on a computer
  const desk = () => Math.max(screen.width || 0, innerWidth) >= 1100;
  // browser zoom: on a computer the drawing always looks as it does at 90% zoom, the same size, place and dot size
  // whatever the zoom. Chrome and Edge give the zoom away as the window's width over the page's width. Where it can't
  // be read (a phone, or a side panel open beside the page) the drawing is laid out as it always was.
  const REF_ZOOM = 0.9;
  const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
  // the zoom itself, or 0 where it can't be read
  function zoomNow() {
    if (!desk() || !outerWidth || !innerWidth) return 0;
    const raw = outerWidth / innerWidth;
    const z = ZOOMS.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
    return Math.abs(z - raw) / z < 0.04 ? z : 0;
  }
  // a big monitor shows the cover as a 1440px laptop does, only larger: the letter link, the arrow and the space around
  // them grow with the drawing (home.css, --cover-s), and so do the dots, or a sharp 4K screen would blur them to grey
  const REF_W = 1440, REF_H = 780, REF_BELOW = 220;   // that laptop's window, and where its mountains start
  const FARM = 0.8 * (LAST - REFLECT_CROP - RIDGE) * IMG_H / IMG_W;   // least height from the mountains to the barge, in screen widths
  function scaleCover() {
    const zoom = zoomNow(), z = zoom || 1;
    st.k = zoom ? REF_ZOOM / zoom : 1;
    st.zoom = z;
    const W = innerWidth * z, H = innerHeight * z;   // the window at 100% zoom
    // on an ultrawide the last one keeps the barge in view
    const full = desk() ? Math.max(1, Math.min(W / REF_W, H / REF_H, (H - FARM * W) / REF_BELOW)) : 1;
    // zoomed in, the browser enlarges the words itself: take that off, so they don't run into the mountains
    st.s = Math.max(1, full / Math.max(1, z));
    st.grow = full / st.s;
    hero.style.setProperty("--cover-s", st.s.toFixed(3));
    hero.classList.toggle("is-scaled", st.s > 1);
  }
  // how many canvas pixels wide a dot is
  function dotSize() {
    if (!desk() || screen.width <= REF_W) return Math.max(1, Math.round(st.look));
    return Math.max(1, Math.round(st.dpr / st.zoom * Math.sqrt(screen.width / REF_W)));
  }

  hero.classList.add("has-ink");
  const canvas = document.createElement("canvas");
  canvas.className = "cover-ink";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false });
  if (gl) { gl.clearColor(253 / 255, 252 / 255, 249 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); }   // paper, never black, from the first frame

  const img = new Image();
  img.decoding = "async";
  img.alt = "";
  img.src = SRC;

  let dev = null;   // the canvas's size in screen pixels, where the browser reports it
  const st = { rect: [0, 0, 1, 1], prog: reduce ? 1 : 0, out: 0, dpr: 1, k: 1, zoom: 1, s: 1, grow: 1, look: 1, sides: 1, over: [0, 0] };

  // where the drawing goes: its lowest peaks just under the definition, the barge still in view at the bottom
  function place() {
    // the exact size, fractions kept: rounded (clientWidth), the canvas came out a pixel short at zooms like 90% and
    // the browser stretched it to fit, smearing the dots
    const hb = hero.getBoundingClientRect(), W = hb.width, H = hb.height;
    const lift = parseFloat((entry.style.translate || "0 0").split(" ")[1]) || 0;   // painted.js lifts the entry on scroll
    // the entry above is only a spacer; scaled to where it ends at 90% zoom, so zooming doesn't move the drawing
    // never up under the menu bar, which does grow when zoomed in
    const below = Math.max((entry.offsetTop + entry.offsetHeight - lift + GAP * st.s) * st.grow * st.k, parseFloat(getComputedStyle(hero).paddingTop) || 0);
    const narrow = W / H < 0.9;
    // a phone keeps the whole barge and its reflection; a wide screen lets the tail of the reflection run off the bottom
    const fitH = narrow ? (H - below - 56) / (LAST - RIDGE) : (H - below) / (LAST - REFLECT_CROP - RIDGE);
    // as wide as the screen (a little over) when the barge still fits below; otherwise sized so it does, its outer parts
    // then widened by the shader to reach both edges; never much narrower than the page
    let h = narrow ? fitH : Math.min(W * OVERSCAN * IMG_H / IMG_W, fitH);
    if (!narrow) h = Math.max(h, W * 0.8 * IMG_H / IMG_W);
    const w = h * IMG_W / IMG_H, cx = narrow ? 0.55 : 0.5;
    return { x: W / 2 - cx * w, y: below - RIDGE * h, w, h, W, H, sides: w < W * 0.79 ? 1 : 0 };
  }

  /* ---------- the definition's veil ----------
     A paper-coloured veil over the entry is opened dot by dot by the same front that brings in the drawing, so the
     words are printed by the same wave. It works on a coarse grid of dots, drawn small and scaled up without smoothing.
     The JS below mirrors the shader's front (same noise and dot order). */
  const veil = document.createElement("canvas");
  veil.className = "cover-veil";
  veil.setAttribute("aria-hidden", "true");
  const veilCells = document.createElement("canvas");
  const vctx = veil.getContext("2d"), cctx = veilCells.getContext("2d");
  let veilOn = false;
  const fract = (x) => x - Math.floor(x);
  const b2 = (x, y) => { x = Math.floor(x); y = Math.floor(y); return fract(x * 0.5 + y * y * 0.75); };
  const b8 = (x, y) => b2(x * 0.25, y * 0.25) * 0.0625 + b2(x * 0.5, y * 0.5) * 0.25 + b2(x, y);
  const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const top = h2(ix, iy) + (h2(ix + 1, iy) - h2(ix, iy)) * fx;
    const bottom = h2(ix, iy + 1) + (h2(ix + 1, iy + 1) - h2(ix, iy + 1)) * fx;
    return top + (bottom - top) * fy;
  }
  function setVeil(on) {
    const root = document.documentElement;
    // only take over the definition while it is still hidden (index.html's 4s safety may already have shown it)
    veilOn = on && !reduce && !!vctx && !!cctx && root.classList.contains("ink-pending");
    if (!veilOn) root.classList.remove("ink-pending");
    hero.classList.toggle("ink-entry", veilOn);
    if (veilOn) { hero.append(veil); placeVeil(); } else veil.remove();
  }
  // the veil spans the whole width over the definition's rows: the rules beside "Letter to readers" and the italic
  // link run past the definition's own box, and a veil cut to that box left them showing as a stray outline
  function placeVeil() {
    veil.style.top = (entry.offsetTop - 8) + "px";
    veil.style.height = (entry.offsetHeight + 16) + "px";
  }
  function drawVeil() {
    if (!veilOn) return;
    // printed: the veil is done with for good (the class stays, so the words' own entrance never replays)
    if (st.prog >= 1) { veilOn = false; veil.remove(); return; }
    veil.style.background = "transparent";
    placeVeil();
    const d = st.dpr, r = veil.getBoundingClientRect(), hr = hero.getBoundingClientRect();
    const bc = Math.max(2, Math.round(2.5 * d));
    const W = Math.round(r.width * d), H = Math.round(r.height * d);
    if (!W || !H) return;
    if (veil.width !== W || veil.height !== H) { veil.width = W; veil.height = H; }
    const cw = Math.ceil(W / bc), ch = Math.ceil(H / bc);
    if (veilCells.width !== cw || veilCells.height !== ch) { veilCells.width = cw; veilCells.height = ch; }
    const cells = cctx.createImageData(cw, ch), px = cells.data;
    const gx0 = Math.floor((r.left - hr.left) * d / bc), gy0 = Math.floor((r.top - hr.top) * d / bc);
    const RW = canvas.width || 1, RH = canvas.height || 1, k = st.prog, n = 0.045 * bc / 2.5;
    for (let j = 0; j < ch; j++) {
      for (let i = 0; i < cw; i++) {
        const gx = gx0 + i, gy = gy0 + j;
        const sx = (gx + 0.5) * bc / RW, sy = (gy + 0.5) * bc / RH;
        const f = (1 - sy) * 0.7 + sx * 0.3 + (vnoise(gx * n, gy * n) - 0.5) * 0.35;
        const m = Math.min(1, Math.max(0, (k * (1 + 2 * BAND) - BAND - f) / BAND * 0.5 + 0.5));
        if (b8(gx, gy) < m) continue;   // the front has passed this dot: the words show through
        const o = (j * cw + i) * 4;
        px[o] = PAPER_RGB[0]; px[o + 1] = PAPER_RGB[1]; px[o + 2] = PAPER_RGB[2]; px[o + 3] = 255;
      }
    }
    cctx.putImageData(cells, 0, 0);
    vctx.imageSmoothingEnabled = false;
    vctx.clearRect(0, 0, W, H);
    vctx.drawImage(veilCells, 0, 0, cw * bc, ch * bc);
  }

  /* ---------- no WebGL: the plain drawing, placed the same way ---------- */
  function plain() {
    setVeil(false);
    canvas.remove();
    img.className = "cover-ink cover-ink-plain";
    img.setAttribute("aria-hidden", "true");
    hero.prepend(img);
    const fit = () => {
      scaleCover();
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
uniform float outp;    // sinking away, 0 to 1
uniform float dpr;
uniform vec2 over;     // how far past the drawing's left and right edges the screen's edges lie, in drawing widths
uniform float sides;   // 1: the drawing is narrower than the screen and thins out at its sides; 0: it runs past both edges
out vec4 o;
const vec3 PAPER = vec3(253., 252., 249.) / 255.;
const vec3 INK = vec3(22., 24., 29.) / 255.;
const float BAND = ${BAND.toFixed(3)};
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
float bayer8(vec2 a) { return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// the drawing's top and bottom edges are blank sky and water, read as paper
const float EDGE_Y = .015;
bool inside(vec2 uv) { return uv.x >= 0. && uv.y >= EDGE_Y && uv.x <= 1. && uv.y <= 1. - EDGE_Y; }
// the drawing is always read, and only then kept or dropped: a read taken on one side of the edge only leaves Apple
// GPUs (iPhone, iPad) guessing how blurred a copy to use along the edge row, and they printed a row of grey dots there,
// a dashed line across the screen just under the menu bar on a phone
float at(vec2 uv, float bias) { float v = texture(tex, uv, bias).r; return inside(uv) ? v : 1.; }
// when the drawing is a little narrower than the screen, its outer parts are widened to reach both edges: the middle
// stays exactly as drawn, and the stretch grows smoothly towards each edge (1.25 times on average), so slopes just
// run a little wider and nothing is ever repeated. over: how far past the drawing each screen edge lies, in its widths
const float KEEP = .5;   // the stretch starts this far in from each side of the drawing
float widen(float x, float o, float d) { float D = KEEP + o, a = o / (D * D); return d - a * d * d; }
vec2 across(vec2 uv) {
  if (uv.x < KEEP && over.x > 0.) uv.x = KEEP - widen(uv.x, over.x, KEEP - uv.x);
  else if (uv.x > 1. - KEEP && over.y > 0.) uv.x = 1. - KEEP + widen(uv.x, over.y, uv.x - 1. + KEEP);
  return uv;
}
float lum(vec2 px, float bias) { return at(across((px - rect.xy) / rect.zw), bias); }
// the drawing at a point, read from px + off: a pen line darker than its surroundings stays solid, the rest is dots
float ink(vec2 px, vec2 off) {
  vec2 sp = px + off, uv = across((sp - rect.xy) / rect.zw);
  float edge = mix(1., smoothstep(0., .06, uv.x) * smoothstep(1., .94, uv.x), sides);   // much narrower than the screen: thins out at its sides
  float fine = lum(sp, 0.);
  float around = at(uv, 4.);
  float solid = (1. - smoothstep(.22, .38, fine)) * smoothstep(.1, .25, around - fine) * edge;
  vec2 c = floor(px / cell);
  float t = lum((c + .5) * cell + off, 0.);
  t = mix(t, 1., lighten * (.35 + .65 * smoothstep(0., .6, t)));
  t = mix(1., t, edge);
  return max(solid, step(t, bayer8(c) * .98 + .01));
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 s = px / res;
  if (outp > 0.) {
    // sinking: columns of dots slide down at slightly different speeds, the bottom first, thinning out as they fall
    float col = floor(px.x / (3. * max(cell, floor(dpr + .5))));   // three page px wide, however fine the dots
    float speed = .75 + hash(vec2(col, 7.)) * .5;
    float k = clamp(outp * 1.45 - hash(vec2(col, 3.)) * .25 - (1. - s.y) * .2, 0., 1.);
    vec2 drop = floor(vec2(0., 75. * dpr * speed * k * k) / cell + .5) * cell;   // whole dots, so they stay crisp
    vec2 q = px - drop;
    float order = bayer8(floor(q / cell) + 3.);
    float inked = ink(q, vec2(0.)) * step(min(1., k * 1.3) * 1.02, order);
    o = vec4(mix(PAPER, INK, inked), 1.);
    return;
  }
  // printing in: a ragged front climbs from the lower left; ahead of it bare paper, inside it the drawing in coarse
  // black dots, behind it the fine drawing, pushing in slightly as it settles
  float zoom = 1. + .045 * (1. - prog);
  vec2 C = rect.xy + rect.zw * vec2(.5, .6);
  vec2 off = (C - px) * (1. - 1. / zoom);
  float fine = ink(px, off);
  float bc = max(2., floor(2.5 * dpr + .5));
  vec2 g = floor(px / bc);
  float f = (1. - s.y) * .7 + s.x * .3 + (vnoise(g * .045 * bc / 2.5) - .5) * .35;
  float m = clamp((prog * (1. + 2. * BAND) - BAND - f) / BAND * .5 + .5, 0., 1.);
  float inked = bayer8(g) < m ? fine : 0.;
  float tb = lum((g + .5) * bc + off, 1.);
  // darker than the fine print, but bare paper stays bare
  float coarse = step(tb * .93 + .05, bayer8(g + vec2(3., 5.))) * (1. - smoothstep(.86, .93, tb));
  float w = 1. - abs(m * 2. - 1.);
  if (bayer8(g + vec2(6., 1.)) < w * 1.15) inked = coarse;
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
    ["res", "rect", "cell", "lighten", "prog", "outp", "dpr", "sides", "over"].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
  } catch (err) {
    console.error("cover drawing: WebGL setup failed, showing the plain drawing", err);
    plain();
    return;
  }

  // the definition waits under its veil until the drawing can print it in
  let printing = false;
  setVeil(true);
  // index.html stops hiding the definition after 4s; if the drawing still hasn't come by then, the veil goes too, so a
  // slow or stalled drawing never leaves the first screen blank. The drawing prints in behind the words when it arrives
  if (veilOn) {
    const root = document.documentElement;
    const late = new MutationObserver(() => {
      if (root.classList.contains("ink-pending")) return;
      late.disconnect();
      if (veilOn && !printing) setVeil(false);
    });
    late.observe(root, { attributes: true, attributeFilter: ["class"] });
  }

  let ready = false, queued = false;
  function draw() {
    queued = false;
    // until the drawing has loaded the canvas shows plain paper: an opaque WebGL canvas is black until drawn into
    if (!ready) { gl.clearColor(253 / 255, 252 / 255, 249 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform4f(U.rect, ...st.rect);
    gl.uniform1f(U.cell, dotSize());
    gl.uniform1f(U.lighten, LIGHTEN);
    gl.uniform1f(U.prog, st.prog);
    gl.uniform1f(U.outp, st.out);
    gl.uniform1f(U.dpr, st.look);
    gl.uniform1f(U.sides, st.sides);
    gl.uniform2f(U.over, ...st.over);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    drawVeil();
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function layout() {
    scaleCover();
    // zoomed in, a computer screen's pixel ratio climbs past 2 although its pixels are no finer: keep them all
    st.dpr = Math.min(devicePixelRatio || 1, desk() ? 2 * Math.max(1, REF_ZOOM / st.k) : 3);
    st.look = st.dpr * st.k;   // canvas px to a page px as it would be at 90% zoom: sizes the dots
    const r = place(), d = st.dpr;
    // at full resolution, the canvas takes the exact pixel size the browser gives it on screen, so it is never stretched
    const full = dev && st.dpr === devicePixelRatio && Math.abs(dev[0] - r.W * d) <= 2 && Math.abs(dev[1] - r.H * d) <= 2;
    canvas.width = full ? dev[0] : Math.round(r.W * d); canvas.height = full ? dev[1] : Math.round(r.H * d);
    const sx = canvas.width / r.W, sy = canvas.height / r.H;
    st.rect = [r.x * sx, r.y * sy, r.w * sx, r.h * sy];
    st.sides = r.sides;
    // widen only as far as needed (the drawing is never under .8 of the screen, so at most .125 per side)
    st.over = r.sides ? [0, 0] : [Math.min(.14, Math.max(0, r.x / r.w)), Math.min(.14, Math.max(0, (r.W - r.x - r.w) / r.w))];
    draw();
  }

  // as the paper slides up over the cover, the dots sink away over the whole of its slide
  const sheet = document.querySelector(".sheet");
  const restY = () => (sheet ? sheet.offsetTop : hero.offsetHeight);
  function onScroll() {
    const out = reduce ? 0 : Math.min(1, Math.max(0, scrollY / restY()));
    if (out !== st.out) { st.out = out; redraw(); }
  }

  function printIn() {
    printing = true;
    if (reduce) { st.prog = 1; draw(); return; }
    const t0 = performance.now() + PRINT_DELAY;
    const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;   // a gentle sine in and out: it never rushes
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / PRINT_MS));
      st.prog = ease(k); draw();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // print once the definition's typeface is in (index.html adds .is-typeset when it is, after 1.5s at most)
  function whenTypeset(fn) {
    if (hero.classList.contains("is-typeset")) return fn();
    const mo = new MutationObserver(() => { if (hero.classList.contains("is-typeset")) { mo.disconnect(); fn(); } });
    mo.observe(hero, { attributes: true, attributeFilter: ["class"] });
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); plain(); });
  img.onerror = () => { setVeil(false); console.error("cover drawing: could not load " + SRC); };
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
  try {
    new ResizeObserver((es) => {
      const b = es[0].devicePixelContentBoxSize && es[0].devicePixelContentBoxSize[0];
      if (b && (!dev || dev[0] !== b.inlineSize || dev[1] !== b.blockSize)) { dev = [b.inlineSize, b.blockSize]; layout(); }
    }).observe(canvas, { box: "device-pixel-content-box" });
  } catch (e) { dev = null; }   // older browsers: sized from the page size as before
  addEventListener("scroll", onScroll, { passive: true });

})();
