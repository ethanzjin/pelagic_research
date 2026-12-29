/* Pelagic Research — the homepage cover drawing, printed in dots
   A pen drawing of a salmon farm on Øksfjorden sits under the dictionary entry. Its black pen lines stay solid; its grey
   shading is printed as a fine ordered dot screen, drawn live in WebGL so every dot lands on a whole screen pixel and stays
   crisp. Big screens get dots a little over a page px (DESK_DOT), so they show about as plainly as on a phone.
   It comes in one wave from the middle: at the wave's edge there are dots twice the size, and each turns straight into the
   finished drawing under it. In the opening, once a visit and on a reload, PRG first fills with ink as the drawing
   downloads (index.html), then breaks into dots from its middle as the same wave passes through it.
   As the paper slides up over the cover the dots sink away in columns, like silt settling,
   and the words in its sky go the same way. A mouse passing over the
   drawing leaves it darker for a moment, like wet ink drying.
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
  const WET = 16, DRY = 1.2;   // the mouse's wet ink: how many touches are kept, and the seconds each takes to dry
  const BAND = 0.42, PRINT_MS = 3400;   // the wave: how wide its front is, and how long it takes
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // a laptop or monitor is printed at up to 2x, its dots sized by dotSize below. A phone or tablet: one page px per dot,
  // printed at its full resolution (up to 3x)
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
  // how many canvas pixels wide a dot is. A laptop or monitor's dots are a little over a page px, in half pixel steps,
  // so the drawing shows its dots about as plainly there as on a phone without turning coarse on a big screen
  const DESK_DOT = 1.15;
  function dotSize() {
    if (!desk()) return Math.max(1, Math.round(st.look));
    const px = st.dpr / st.zoom * Math.max(1, Math.sqrt(screen.width / REF_W)) * DESK_DOT;
    return Math.max(1, Math.round(px * 2) / 2);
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

  // index.html has already begun fetching the drawing, counting it in for the opener
  function load() {
    const early = window.prgCover;
    if (!early) { img.src = SRC; return; }
    early.blob.then((b) => { img.src = URL.createObjectURL(b); }, () => { img.src = SRC; });   // the plain way, whose own error is dealt with below
  }

  let dev = null;   // the canvas's size in screen pixels, where the browser reports it
  const st = { rect: [0, 0, 1, 1], prog: reduce ? 1 : 0, out: 0, dpr: 1, k: 1, zoom: 1, s: 1, grow: 1, look: 1, from: [0.5, 0.46], sides: 1, over: [0, 0] };

  // where the drawing goes: its lowest peaks just under the definition, the barge still in view at the bottom
  function place() {
    // the exact size, fractions kept: rounded (clientWidth), the canvas came out a pixel short at zooms like 90% and
    // the browser stretched it to fit, smearing the dots
    const hb = hero.getBoundingClientRect(), W = hb.width, H = hb.height;
    // the entry above is only a spacer; scaled to where it ends at 90% zoom, so zooming doesn't move the drawing
    // never up under the menu bar, which does grow when zoomed in
    const below = Math.max((entry.offsetTop + entry.offsetHeight + GAP * st.s) * st.grow * st.k, parseFloat(getComputedStyle(hero).paddingTop) || 0);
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

  /* ---------- the definition waits for the drawing ----------
     Its words come up as the ink reaches them, or when the opening says so. */
  let held = false;
  function holdWords(on) {
    const root = document.documentElement;
    // only take over the definition while it is still hidden (index.html's 4s safety may already have shown it)
    held = on && !reduce && root.classList.contains("ink-pending");
    if (!held) root.classList.remove("ink-pending");
    hero.classList.toggle("ink-entry", held);
    entry.style.filter = held ? "opacity(0)" : "";
  }
  const smooth = (x) => x * x * (3 - 2 * x);
  function fadeWords() {
    if (!held) return;
    if (st.prog >= 1) { held = false; entry.style.filter = ""; return; }   // printed (the class stays, so the words' own entrance never replays)
    // how far the front has got at the middle of the words: the shader's front(), without its noise
    const r = entry.getBoundingClientRect(), h = hero.getBoundingClientRect(), sy = (r.top + r.height / 2 - h.top) / Math.max(1, h.height);
    const [x, y] = st.from, wide = canvas.width / Math.max(1, canvas.height);
    const f = Math.hypot((0.5 - x) * wide, sy - y) / Math.hypot(Math.max(x, 1 - x) * wide, Math.max(y, 1 - y));
    const m = st.prog <= 0 ? 0 : Math.min(1, Math.max(0, (st.prog * (1 + 2 * BAND) - BAND - f) / BAND * 0.5 + 0.5));
    entry.style.filter = `opacity(${smooth(Math.min(1, Math.max(0, (m - 0.15) / 0.7))).toFixed(3)})`;
  }

  /* ---------- no WebGL: the plain drawing, placed the same way ---------- */
  const closeOpener = () => { document.documentElement.classList.remove("intro-on"); const o = document.querySelector(".cover-opener"); if (o) o.remove(); };
  let dead = false;   // the plain drawing has taken over: nothing below may draw any more
  const eyes = [];
  function plain() {
    if (dead) return;
    dead = true; eyes.forEach((o) => o.disconnect());
    closeOpener();
    holdWords(false);
    canvas.remove(); hero.classList.remove("words-ink", "words-gone");
    img.className = "cover-ink cover-ink-plain";
    img.setAttribute("aria-hidden", "true");
    hero.prepend(img);
    const fit = () => {
      scaleCover();
      const r = place();
      const w = r.sides ? r.w : Math.max(r.w, r.W), x = w > r.w ? 0 : r.x;   // to both edges of the screen, as the printed one
      Object.assign(img.style, { left: x + "px", top: r.y + "px", width: w + "px", height: r.h + "px", maxWidth: "none" });
    };
    new ResizeObserver(fit).observe(hero);
    fit();
  }
  if (!gl) { load(); plain(); return; }

  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
#define DESK ${desk() ? 1 : 0}
#define WET ${WET}
precision highp float;
uniform sampler2D tex;
uniform vec2 res;      // canvas size, device px
uniform vec4 rect;     // the drawing: x, y (from the top), width, height, device px
uniform float cell;    // dot size, device px, in halves
uniform float lighten;
uniform float prog;    // printing in, 0 to 1
uniform vec2 from;     // where the wave starts, as shares of the screen
uniform float outp;    // sinking away, 0 to 1
uniform float edge;    // where the paper sliding up over the drawing starts, device px from the top
uniform float dpr;
uniform sampler2D words;   // the words in the sky
uniform vec4 wbox;         // where they stand: x, y, width, height, device px
uniform vec3 wet[WET];  // where the mouse has just been: x, y, device px, and how wet the ink still is, 0 to 1
uniform vec2 over;     // how far past the drawing's left and right edges the screen's edges lie, in drawing widths
uniform float sides;   // 1: the drawing is narrower than the screen and thins out at its sides; 0: it runs past both edges
out vec4 o;
const vec3 PAPER = vec3(253., 252., 249.) / 255.;
const vec3 INK = vec3(22., 24., 29.) / 255.;
const float BAND = ${BAND.toFixed(3)};
const float SOFT = 150.;   // how far above the sliding paper the dots start to thin out, page px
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
// a computer works out how blurred a copy to use from the drawing's size, as its reads sit in a loop (dots, below), where
// each graphics card would guess in its own way
float at(vec2 uv, float bias) {
#if DESK
  float v = textureLod(tex, uv, log2(float(textureSize(tex, 0).x) / rect.z) + bias).r;
#else
  float v = texture(tex, uv, bias).r;
#endif
  return inside(uv) ? v : 1.;
}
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
float damp = 0.;   // how wet the ink is here
float big = 1.;   // how many times larger its dots are here
float ink(vec2 px, vec2 off) {
  float cell = cell * big;
  vec2 sp = px + off, uv = across((sp - rect.xy) / rect.zw);
  float edge = mix(1., smoothstep(0., .06, uv.x) * (1. - smoothstep(.94, 1., uv.x)), sides);   // much narrower than the screen: thins out at its sides
  float fine = lum(sp, 0.);
  float around = at(uv, 4.);
  float solid = (1. - smoothstep(.22, .38, fine)) * smoothstep(.1, .25, around - fine) * edge;
  vec2 c = floor(px / cell);
  float t = lum((c + .5) * cell + off, log2(big));
  t = mix(t, 1., lighten * (.35 + .65 * smoothstep(0., .6, t)));
  t = mix(1., t, edge);
  t *= 1. - .5 * damp * (1. - smoothstep(.8, .97, t));   // wet ink prints darker; bare paper stays bare
  solid *= step(big, 1.);   // the pen lines come with the finished drawing
  return max(solid, step(t, bayer8(c) * .98 + .01));
}
// the drawing at a screen px. On a computer a dot that ends on a half px is averaged from the four quarters under it. main calls this
// in one place only: every call is compiled in full, and more of them made the page stall as it opened
float dots(vec2 px, vec2 off) {
#if DESK
  int n = fract(cell) < .01 ? 1 : 4;
  float a = 0.;
  for (int i = 0; i < 4; i++) {
    if (i >= n) break;
    a += ink(px + (n == 1 ? vec2(0.) : vec2(i & 1, i >> 1) * .5 - .25), off);
  }
  return a / float(n);
#else
  return ink(px, off);   // a phone or tablet: always whole px
#endif
}
float front(vec2 px) {
  if (prog <= 0.) return 0.;   // nothing yet: bare paper, no stray dots
  vec2 s = px / res, a = vec2(res.x / res.y, 1.);
  float f = length((s - from) * a) / length(max(from, 1. - from) * a) + (vnoise(px * .018) - .5) * .11;
  return clamp((prog * (1. + 2. * BAND) - BAND - f) / BAND * .5 + .5, 0., 1.);
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 s = px / res, at0 = px;
  // the wave: every block of dots has its own moment in it, first as one big dot, then as the finished drawing, so
  // there is one edge and no second ring behind it
  vec2 b = floor(px / (cell * 2.));
  float m = clamp((front((b + .5) * cell * 2.) - .22) / .46, 0., 1.), a = hash(b + .5) * .62 + .001;
  float here = step(a, m);
  big = m < a + .3 ? 2. : 1.;
  float word = 0.;
  if (outp > 0. && px.y < wbox.y + wbox.w + 90. * dpr) {
    // the words sink as the drawing does, at a pace of their own: gone before the paper reaches them
    float col = floor(px.x / (3. * max(cell, floor(dpr + .5))));
    float k = clamp(outp * 2.4 - hash(vec2(col, 3.)) * .3, 0., 1.);
    vec2 at = px - vec2(0., floor(60. * dpr * (.75 + hash(vec2(col, 7.)) * .5) * k * k / cell + .5) * cell), uv = (at - wbox.xy) / wbox.zw;
    if (uv == clamp(uv, 0., 1.) && min(1., k * 1.3) * 1.02 <= bayer8(floor(at / cell) + 3.)) word = textureLod(words, uv, 0.).a;
  }
  if (outp > 0.) {
    // sinking: columns of dots slide down at slightly different speeds, the bottom first, thinning out as they fall
    float col = floor(px.x / (3. * max(cell, floor(dpr + .5))));   // three page px wide, however fine the dots
    float speed = .75 + hash(vec2(col, 7.)) * .5;
    float k = clamp(outp * 1.22 - hash(vec2(col, 3.)) * .25 - (1. - s.y) * .2, 0., 1.);
    float fall = k;
    // the dots just above the paper thin out into it, so it never cuts the drawing off along a line
    float reach = min(outp * 6., 1.) * SOFT * dpr;
    k = max(k, .8 * (1. - smoothstep(0., reach + 1., edge - px.y - hash(vec2(col, 5.)) * reach * .3)));
    vec2 drop = floor(vec2(0., 75. * dpr * speed * fall * fall) / cell + .5) * cell;   // whole dots, so they stay crisp
    at0 = px - drop;
    if (min(1., k * 1.3) * 1.02 > bayer8(floor(at0 / cell) + 3.)) { o = vec4(mix(PAPER, INK, word), 1.); return; }   // gone
  }
  for (int i = 0; i < WET; i++) {
    if (wet[i].z <= 0.) continue;
    vec2 d = ((floor(px / cell) + .5) * cell - wet[i].xy) / (60. * dpr);
    damp = max(damp, wet[i].z * exp(-.5 * dot(d, d)));
  }
  o = vec4(mix(PAPER, INK, max(dots(at0, vec2(0.)) * here, word)), 1.);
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
    ["res", "rect", "cell", "lighten", "prog", "outp", "from", "edge", "wet", "dpr", "sides", "over", "words", "wbox"].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
  } catch (err) {
    console.error("cover drawing: WebGL setup failed, showing the plain drawing", err);
    load(); plain();
    return;
  }

  // the definition waits until the drawing can print it in
  let printing = false;
  holdWords(true);
  // index.html stops hiding the definition after 4s; if the drawing still hasn't come by then, it shows anyway, so a
  // slow or stalled drawing never leaves the first screen blank. The drawing prints in behind the words when it arrives
  if (held) {
    const root = document.documentElement;
    const late = new MutationObserver(() => {
      if (root.classList.contains("ink-pending")) return;
      late.disconnect();
      if (held && !printing) holdWords(false);
    });
    late.observe(root, { attributes: true, attributeFilter: ["class"] });
  }

  let ready = false, queued = false;
  const strokes = [], wetNow = new Float32Array(WET * 3);
  const sheet = document.querySelector(".sheet");
  const restY = () => (sheet ? sheet.offsetTop : hero.offsetHeight);
  /* ---------- the words in the sky, copied for the shader as the scroll begins, so they can sink with the drawing.
     The real ones stay in the page, unseen, for links and screen readers ---------- */
  const sky = hero.querySelector(".entry-sky"), pen = document.createElement("canvas").getContext("2d");
  const wbox = [0, 0, 1, 1];
  let inked = false;
  function inkWords() {
    const h = hero.getBoundingClientRect(), all = [...sky.children].map((c) => c.getBoundingClientRect()), PAD = 6;   // room for an italic's overhang
    const r = { left: Math.min(...all.map((b) => b.left)) - PAD, right: Math.max(...all.map((b) => b.right)) + PAD, top: Math.min(...all.map((b) => b.top)) - PAD, bottom: Math.max(...all.map((b) => b.bottom)) + PAD };
    const sx = canvas.width / h.width, sy = canvas.height / h.height;
    const x = Math.floor((r.left - h.left) * sx), y = Math.floor((r.top - h.top) * sy);
    pen.canvas.width = Math.ceil((r.right - r.left) * sx) + 2; pen.canvas.height = Math.ceil((r.bottom - r.top) * sy) + 2;
    pen.setTransform(sx, 0, 0, sy, -h.left * sx - x, -h.top * sy - y);   // from here on in the page's own px
    const range = document.createRange(), nodes = document.createTreeWalker(sky, NodeFilter.SHOW_TEXT);
    for (let n; (n = nodes.nextNode());) {
      const el = n.parentElement, cs = getComputedStyle(el), up = cs.textTransform === "uppercase";
      pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const rise = pen.measureText("x").fontBoundingBoxAscent;
      let base = 0;
      for (const m of n.data.matchAll(cs.letterSpacing === "normal" ? /\S+/g : /\S/g)) {   // spaced letters one by one
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const b = range.getBoundingClientRect();
        base = Math.round((b.top + rise - h.top) * sy) / sy + h.top;   // on a whole px, as browsers set text
        pen.fillText(up ? m[0].toUpperCase() : m[0], b.left, base);
      }
      if (!base) continue;
      range.selectNodeContents(n);
      const b = range.getBoundingClientRect(), rule = getComputedStyle(el, "::before");
      if (cs.textDecorationLine === "underline") {
        pen.globalAlpha = .45; pen.fillRect(b.left, base + parseFloat(cs.textUnderlineOffset), b.width, 1); pen.globalAlpha = 1;
      }
      if (rule.content !== "none" && parseFloat(rule.width)) {   // the short rules either side of "Letter to readers"
        const w = parseFloat(rule.width), gap = parseFloat(rule.marginLeft), k = el.getBoundingClientRect(), at = Math.round(base - pen.measureText("x").actualBoundingBoxAscent / 2 - .5);
        pen.globalAlpha = .5; pen.fillRect(k.left + gap, at, w, 1); pen.fillRect(k.right - gap - w, at, w, 1); pen.globalAlpha = 1;
      }
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
    gl.activeTexture(gl.TEXTURE0);
    wbox.splice(0, 4, x, y, pen.canvas.width, pen.canvas.height);
    inked = true;
  }

  function draw() {
    queued = false;
    if (dead) return;
    // until the drawing has loaded the canvas shows plain paper: an opaque WebGL canvas is black until drawn into
    if (!ready) { gl.clearColor(253 / 255, 252 / 255, 249 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform4f(U.rect, ...st.rect);
    gl.uniform1f(U.cell, dotSize());
    gl.uniform1f(U.lighten, LIGHTEN);
    gl.uniform1f(U.prog, st.prog);
    gl.uniform1f(U.outp, st.out);
    hero.classList.toggle("words-ink", st.out > 0);   // first, so the words are copied from where they stand
    if (st.out > 0 && !inked) inkWords();
    if (!st.out) inked = false;   // copied afresh next time
    hero.classList.toggle("words-gone", st.out > 0.5);
    gl.uniform1i(U.words, 1);
    gl.uniform4f(U.wbox, ...wbox);
    gl.uniform2f(U.from, ...st.from);
    wetNow.fill(0);
    strokes.forEach((s, i) => wetNow.set([s.x * canvas.width, s.y * canvas.height, s.wet * Math.max(0, 1 - st.out * 3)], i * 3));
    gl.uniform3fv(U.wet, wetNow);
    gl.uniform1f(U.edge, canvas.height * (1 - scrollY / Math.max(1, hero.offsetHeight)));
    gl.uniform1f(U.dpr, st.look);
    gl.uniform1f(U.sides, st.sides);
    gl.uniform2f(U.over, ...st.over);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    fadeWords();
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function layout() {
    if (dead) return;
    scaleCover();
    // zoomed in, a computer screen's pixel ratio climbs past 2 although its pixels are no finer: keep them all
    st.dpr = Math.min(devicePixelRatio || 1, desk() ? 2 * Math.max(1, REF_ZOOM / st.k) : 3);
    st.look = st.dpr * st.k;   // canvas px to a page px as it would be at 90% zoom: sizes the dots
    const r = place(), d = st.dpr;
    // at full resolution, the canvas takes the exact pixel size the browser gives it on screen, so it is never stretched
    const full = dev && st.dpr === devicePixelRatio && Math.abs(dev[0] - r.W * d) <= 2 && Math.abs(dev[1] - r.H * d) <= 2;
    inked = false;
    canvas.width = full ? dev[0] : Math.round(r.W * d); canvas.height = full ? dev[1] : Math.round(r.H * d);
    const sx = canvas.width / r.W, sy = canvas.height / r.H;
    st.rect = [r.x * sx, r.y * sy, r.w * sx, r.h * sy];
    st.sides = r.sides;
    // widen only as far as needed (the drawing is never under .8 of the screen, so at most .125 per side)
    st.over = r.sides ? [0, 0] : [Math.min(.14, Math.max(0, r.x / r.w)), Math.min(.14, Math.max(0, (r.W - r.x - r.w) / r.w))];
    if (!reduce) st.out = Math.min(1, Math.max(0, scrollY / Math.max(1, restY())));   // a window made taller while scrolled
    draw();
  }

  // as the paper slides up over the cover, the dots sink away over the whole of its slide
  function onScroll(now) {
    if (dead) return;
    const out = reduce ? 0 : Math.min(1, Math.max(0, scrollY / Math.max(1, restY())));
    if (out === st.out) return;
    st.out = out;
    if (now === true) draw(); else redraw();
  }

  /* ---------- a mouse over the drawing wets the ink, which dries behind it. Runs only while something is wet ---------- */
  if (!reduce) {
    let drying = false, last = 0;
    const dry = (now) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i]; s.age += dt;
        s.wet = Math.min(1, s.age / 0.14) * smooth(Math.max(0, 1 - s.age / DRY));
        if (s.age >= DRY) strokes.splice(i, 1);
      }
      draw();
      drying = !dead && strokes.length > 0;
      if (drying) requestAnimationFrame(dry);
    };
    hero.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !ready || dead || st.prog < 1 || st.out > 0.3) return;
      const b = hero.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height, s = strokes[strokes.length - 1];
      if (s && Math.hypot((x - s.x) * b.width, (y - s.y) * b.height) < 30) return;
      if (strokes.length >= WET) strokes.shift();
      strokes.push({ x, y, age: 0, wet: 0 });
      if (!drying) { drying = true; last = performance.now(); requestAnimationFrame(dry); }
    }, { passive: true });
  }

  let hurry = false;   // the reader skipped the opening: straight to the finished drawing
  function printIn() {
    if (dead) return;
    printing = true;
    if (reduce) { st.prog = 1; draw(); return; }
    const t0 = performance.now();
    const step = (now) => {
      const k = hurry ? 1 : Math.min(1, Math.max(0, (now - t0) / PRINT_MS));
      st.prog = 1 - Math.pow(1 - k, 1.8); draw();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /* ---------- the opening: PRG breaks into dots from its middle, and the drawing spreads out through it ---------- */
  const intro = (() => {
    const root = document.documentElement, box = document.querySelector(".cover-opener"), logo = box && box.querySelector(".is-ink");
    const me = { ready: false, next() { if (!printing) printIn(); } };
    if (!root.classList.contains("intro-on") || !logo || reduce) { closeOpener(); return me; }
    let gone = false;   // the opening has begun, or never will
    const print = () => { if (me.ready && !printing) printIn(); };
    // an 8 by 8 ordered pattern, 0 to 1: the shader's bayer8()
    const fract = (x) => x - Math.floor(x), b2 = (x, y) => { x = Math.floor(x); y = Math.floor(y); return fract(x / 2 + y * y * 0.75); };
    const b8 = (x, y) => b2(x * 0.25, y * 0.25) * 0.0625 + b2(x * 0.5, y * 0.5) * 0.25 + b2(x, y);
    // PRG as dots, on a canvas in its place: k is how far the wave is through it, 0 to 1
    function dots() {
      const r = logo.getBoundingClientRect(), d = devicePixelRatio || 1, c = document.createElement("canvas"), x = c.getContext("2d");
      c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
      Object.assign(c.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: c.width / d + "px", height: c.height / d + "px" });
      const read = (b) => {
        const w = Math.ceil(c.width / b), h = Math.ceil(c.height / b), t = document.createElement("canvas"); t.width = w; t.height = h;
        const y = t.getContext("2d", { willReadFrequently: true }); y.drawImage(logo, 0, 0, w, h);
        return { b, w, h, a: y.getImageData(0, 0, w, h).data };
      };
      const small = Math.max(2, Math.round(d * 1.5)), sizes = [read(small), read(small * 2)];
      x.fillStyle = "#16181d"; box.append(c);
      return (size, k) => {
        const { b, w, h, a } = sizes[size]; x.clearRect(0, 0, c.width, c.height);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const gone = k * 1.8 - Math.hypot((i / w - .5) * 1.4, j / h - .5) * .93;
          if (a[(j * w + i) * 4 + 3] / 255 > .25 + b8(i, j) * .5 && b8(i + 1, j + 2) >= gone) x.fillRect(i * b, j * b, b, b);
        }
      };
    }
    function go() {
      if (gone) return; gone = true;
      if (dead || !me.ready) return closeOpener();   // too slow: the page as it is, and the drawing prints in when it comes
      box.classList.add("is-full");
      const r = logo.getBoundingClientRect(), START = 800, t0 = performance.now();
      const prg = logo.naturalWidth && r.width ? dots() : () => {};   // the logo didn't load: the drawing comes without it
      st.from = [0.5, (r.top + r.height / 2) / innerHeight || 0.46];
      const tick = (now) => {
        if (dead || !box.isConnected) return;   // closed early: whoever closed it saw to the drawing
        const t = Math.max(0, now - t0);
        if (t > START) logo.style.visibility = "hidden";   // the real logo until it breaks up: its dots have rougher edges
        if (t > START && t < START + 530) prg(t < START + 100 ? 0 : 1, Math.min(1, Math.max(0, (t - START) / 480)));
        if (t > START) print();
        if (t > START + 1080) root.classList.add("intro-nav");
        if (t < START + PRINT_MS) requestAnimationFrame(tick); else closeOpener();
      };
      tick(t0);
    }
    // whatever goes wrong in the opening, the page itself still comes
    const start = () => { try { go(); } catch (e) { console.error("cover opening:", e); closeOpener(); print(); } };
    if (window.prgCover) prgCover.full = start;   // the count has reached 100
    me.next = () => {
      if (gone) return print();   // too late for the opening: it just prints
      if (window.prgCover) prgCover.ready = true; else start();
    };
    setTimeout(start, Math.max(1500, 6500 - performance.now()));   // a slow drawing never holds the page back
    const away = () => {
      if (!root.classList.contains("intro-on")) return removeEventListener("scroll", away);
      if (scrollY < 4) return;
      gone = true; closeOpener(); print();
    };
    addEventListener("scroll", away, { passive: true });
    // a key or a press ends the opening: the page is simply there
    const skip = () => {
      if (!me.ready || dead) return;   // still loading: nothing to skip to yet, so keep listening
      ["keydown", "pointerdown"].forEach((e) => removeEventListener(e, skip));
      if (!root.classList.contains("intro-on")) return;
      gone = hurry = true; closeOpener(); print();
    };
    ["keydown", "pointerdown"].forEach((e) => addEventListener(e, skip, { passive: true }));
    return me;
  })();
  // print once the definition's typeface is in (index.html adds .is-typeset when it is, after 1.5s at most)
  function whenTypeset(fn) {
    if (hero.classList.contains("is-typeset")) return fn();
    const mo = new MutationObserver(() => { if (hero.classList.contains("is-typeset")) { mo.disconnect(); fn(); } });
    mo.observe(hero, { attributes: true, attributeFilter: ["class"] });
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); plain(); });
  img.onerror = () => { closeOpener(); holdWords(false); console.error("cover drawing: could not load " + SRC); };
  img.onload = () => {
    if (img.src.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(img.src), 0);
    if (dead) return;
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < img.naturalWidth) return plain();   // an old graphics chip can't hold the drawing
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE1);   // the words' place
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    ["MIN_FILTER", "MAG_FILTER"].forEach((n) => gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + n], gl.LINEAR));
    ["WRAP_S", "WRAP_T"].forEach((n) => gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + n], gl.CLAMP_TO_EDGE));
    gl.activeTexture(gl.TEXTURE0);
    ready = true;
    layout(); onScroll();
    whenTypeset(() => { intro.ready = true; intro.next(); });
  };
  load();
  const eye = new ResizeObserver(layout); eye.observe(hero); eyes.push(eye);
  try {
    const eye2 = new ResizeObserver((es) => {
      const b = es[0].devicePixelContentBoxSize && es[0].devicePixelContentBoxSize[0];
      if (b && (!dev || dev[0] !== b.inlineSize || dev[1] !== b.blockSize)) { dev = [b.inlineSize, b.blockSize]; layout(); }
    });
    eye2.observe(canvas, { box: "device-pixel-content-box" }); eyes.push(eye2);
  } catch (e) { dev = null; }   // older browsers: sized from the page size as before
  addEventListener("scroll", onScroll, { passive: true });
  if (document.fonts) document.fonts.ready.then(() => { inked = false; if (st.out > 0) redraw(); });
  sky.addEventListener("focusin", (e) => { if (st.out > 0 && e.target.matches(":focus-visible")) scrollTo(0, 0); });   // tabbed back to: show it
  addEventListener("coverscroll", () => onScroll(true));   // a glide (painted.js): drawn in the same frame as the page moves

})();
