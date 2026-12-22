// The 3D model behind the geothermal explainer: a binary-cycle plant in a desert valley, with the ground cut open in front.
// It is drawn like the site's pen illustrations: paper-coloured faces, ink outlines, and hatching for shade.
// The landscape runs past the frame and fades into the page, so the plant never looks like a cut-out block.
import * as THREE from "../vendor/three/three.trimmed.min.js";

THREE.ColorManagement.enabled = false; // colours below are the site's own hex values, used exactly as written

const INK = "#16181d", PAPER = "#fdfcf9", SAND = "#e3ded2";
export const HOT = "#b4472e", COOL = "#2f35d6", FLUID = "#1d8348";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- materials ---------- */

// How visible a point is: 1 around the plant, falling to 0 toward the edges of the landscape.
// Colours leave the shaders multiplied by it, which lets the page show through without sorting.
const FADE = `
float fade(vec3 p) {
  return (1.0 - smoothstep(13.0, 21.0, abs(p.x))) * smoothstep(-14.0, -8.4, p.y) * smoothstep(-37.0, -25.0, p.z);
}
vec4 faded(vec3 c, vec3 p) { float a = fade(p); return vec4(c * a, a); }`;
const LINES = `
float lines(float c, float w) {
  if (w <= 0.0) return 0.0;
  float aa = fwidth(c) * 2.0;
  float a = abs(fract(c) - 0.5) * 2.0;
  return mix(1.0 - smoothstep(w - aa, w + aa, a), w, clamp(aa * 1.6 - 0.6, 0.0, 1.0));
}`;
const NOISE = `
vec2 hash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }`;
const WORLD_VERT = `
varying vec3 vP; varying vec3 vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const color = (value) => ({ value: new THREE.Color(value) });

function hatch({ paper = PAPER, freq = 7, tone = 0.75 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: `
      uniform vec3 paper; uniform vec3 ink; uniform float freq; uniform float tone;
      varying vec3 vP; varying vec3 vN;
      ${FADE}${LINES}
      void main() {
        vec3 n = normalize(vN), a = abs(n);
        float light = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.55))), 0.0, 1.0);
        float shade = clamp((0.85 - light) * tone, 0.0, 0.8);
        vec3 d = a.y > a.x && a.y > a.z ? vec3(0.7, 0.0, 0.7) : (a.z > a.x ? vec3(0.7, 0.7, 0.0) : vec3(0.0, 0.7, 0.7));
        gl_FragColor = faded(mix(paper, ink, lines(dot(vP, d) * freq, shade)), vP);
      }`,
    uniforms: { paper: color(paper), ink: color(INK), freq: { value: freq }, tone: { value: tone } },
  });
}

// Plain ink lines: tower lattices, fences, wires.
const inkLine = new THREE.ShaderMaterial({
  uniforms: { ink: color(INK) },
  vertexShader: WORLD_VERT.replace("normalize(mat3(modelMatrix) * normal)", "vec3(0.0)"),
  fragmentShader: `uniform vec3 ink; varying vec3 vP; ${FADE} void main() { gl_FragColor = faded(ink, vP); }`,
});

// An ink outline: the same shape, seen from inside, pushed out by a constant width on screen.
const outlineWith = (push) => new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { ink: color(INK), px: { value: 0.0032 } },
  vertexShader: `uniform float px; varying vec3 vP; void main() {
    vP = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    p.xy += ${push} * px * p.w; gl_Position = p; }`,
  fragmentShader: `uniform vec3 ink; varying vec3 vP; ${FADE} void main() { gl_FragColor = faded(ink, vP); }`,
});
const outline = outlineWith("normalize(n.xy + 1e-5)");
const skyline = outlineWith("vec2(0.0, 1.0)"); // open hillsides: only the crest gets a line

// Pipes: dashes that travel along the tube, so the direction of flow is visible.
const time = { value: 0 };
function flow(from, to, { length, speed = 1, solid = 0.3, gap = 0.62 }) {
  return new THREE.ShaderMaterial({
    uniforms: { from: { value: new THREE.Color(from) }, to: { value: new THREE.Color(to) }, paper: { value: new THREE.Color(PAPER) },
      time, len: { value: length }, speed: { value: speed }, solid: { value: solid }, gap: { value: gap } },
    vertexShader: "varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform vec3 from; uniform vec3 to; uniform vec3 paper; uniform float time, len, speed, solid, gap; varying vec2 vUv; varying vec3 vP;
      ${FADE}
      void main() {
        vec3 c = mix(from, to, vUv.x);
        float k = fract(vUv.x * len * 0.9 - time * speed);
        float dash = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(gap - 0.06, gap, k));
        gl_FragColor = faded(mix(paper, c, solid + (1.0 - solid) * dash), vP);
      }`,
  });
}

/* ---------- small building helpers ---------- */

function solid(parent, geometry, material, at = [0, 0, 0], { edges = 28, hull = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  if (hull) mesh.add(new THREE.Mesh(geometry, outline));
  if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, edges), inkLine));
  parent.add(mesh);
  return mesh;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (r, h, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 28);

// A path through the given points with rounded corners.
function route(points, radius = 0.35) {
  const path = new THREE.CurvePath();
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const r = Math.min(radius, p.distanceTo(points[i - 1]) / 2, p.distanceTo(points[i + 1]) / 2);
    const a = p.clone().add(points[i - 1].clone().sub(p).setLength(r));
    const b = p.clone().add(points[i + 1].clone().sub(p).setLength(r));
    path.add(new THREE.LineCurve3(last, a));
    path.add(new THREE.QuadraticBezierCurve3(a, p, b));
    last = b;
  }
  path.add(new THREE.LineCurve3(last, points[points.length - 1]));
  return path;
}

function pipe(parent, curve, radius, from, to, { outlined = true, ...options } = {}) {
  const length = curve.getLength();
  const geometry = new THREE.TubeGeometry(curve, Math.max(24, Math.round(length * 9)), radius, 12, false);
  const mesh = new THREE.Mesh(geometry, flow(from, to, { length, ...options }));
  if (outlined) mesh.add(new THREE.Mesh(geometry, outline));
  parent.add(mesh);
  return mesh;
}

/* ---------- the ground ---------- */

const WELL_IN = -7.6, WELL_OUT = 7.6;
const SPAN = 23, BACK = -38;

// Triangles from a list of corner points; every face keeps its own flat normal.
function facets(corners) {
  const geometry = new THREE.BufferGeometry().setFromPoints(corners);
  geometry.computeVertexNormals();
  return geometry;
}
const quad = (a, b, c, d) => [a, b, c, a, c, d];

// The cut through the ground: four quiet layers, and one network of cracks that carries the water.
function cutaway(parent) {
  const material = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    uniforms: { paper: color(PAPER), sand: color(SAND), ink: color(INK), hot: color(HOT), cool: color(COOL), time },
    fragmentShader: `
      uniform vec3 paper, sand, ink, hot, cool; uniform float time; varying vec3 vP; varying vec3 vN;
      ${FADE}${NOISE}
      const float WELL = ${WELL_OUT.toFixed(1)};
      const vec2 SCALE = vec2(0.62, 0.86);
      // Does water run around the block of rock centred here? The wet zone is widest halfway between the wells.
      float wetBlock(vec2 centre) {
        vec2 at = centre / SCALE - vec2(0.0, 5.0);
        float across = clamp((at.x + WELL) / (2.0 * WELL), 0.0, 1.0);
        return step(abs(at.x), WELL + 0.1) * step(abs(at.y + 6.2), 0.55 + 0.75 * sqrt(4.0 * across * (1.0 - across)));
      }
      // Distance to the nearest crack between irregular blocks, and whether that crack carries water.
      vec2 crack(vec2 p) {
        vec2 cell = floor(p), f = fract(p), toNear, near;
        float best = 8.0, wet = 0.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j)), r = g + 0.14 + 0.72 * hash(cell + g) - f;
          if (dot(r, r) < best) { best = dot(r, r); toNear = r; near = g; }
        }
        best = 8.0;
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
          vec2 g = near + vec2(float(i), float(j)), r = g + 0.14 + 0.72 * hash(cell + g) - f;
          if (dot(toNear - r, toNear - r) < 1e-4) continue;
          float d = dot(0.5 * (toNear + r), normalize(r - toNear));
          if (d < best) { best = d; wet = max(wetBlock(p + toNear), wetBlock(p + r)); }
        }
        return vec2(best, wet);
      }
      float stroke(float d, float w) { float aa = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - aa, w + aa, abs(d)); }
      void main() {
        vec2 p = vP.xy;
        float y1 = -1.7 + 0.14 * sin(p.x * 0.23 + 0.6), y2 = -4.3 + 0.18 * sin(p.x * 0.19 + 2.0), y3 = -8.2 + 0.2 * sin(p.x * 0.16 + 4.0);
        float px = fwidth(p.y);
        vec3 col;
        if (p.y > y1) {                                   // loose soil: a few grains
          col = mix(paper, sand, 0.55);
          vec2 q = p * 3.6, c = floor(q), h = hash(c);
          col = mix(col, ink, 0.45 * step(0.45, h.x) * stroke(length(fract(q) - 0.25 - 0.5 * h.yx), 0.055));
        } else if (p.y > y2) {                            // caprock: tight, layered, drawn as short level dashes
          col = mix(sand, ink, 0.14);
          float row = (p.y - y2) * 2.6, k = floor(row), x = p.x * 0.62 + hash(vec2(k, 3.0)).x * 7.0;
          float dash = step(0.16, fract(x)) * step(fract(x), 0.84);
          col = mix(col, ink, 0.5 * dash * stroke((fract(row) - 0.5) / 2.6, 0.016));
        } else {                                          // hot rock, warmer with depth
          col = mix(mix(paper, sand, 0.4), hot, 0.10 + 0.26 * smoothstep(y2, -10.5, p.y));
          float inside = step(y3, p.y);
          vec2 found = crack((p + vec2(0.0, 5.0)) * SCALE);
          float d = found.x, wet = found.y * inside;
          col = mix(col, ink, mix(0.10, 0.30, inside) * stroke(d, 0.010));
          // Water moves from the injection well (right) to the production well (left), warming on the way.
          vec3 water = mix(hot, cool, smoothstep(0.12, 0.88, (p.x + WELL) / (2.0 * WELL)));
          float k = fract(p.x * 0.55 + 0.35 * sin(p.y * 2.3) + time * 0.3);
          float pulse = smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.5, 0.62, k));
          col = mix(col, ink, wet * stroke(d, 0.056));
          col = mix(col, mix(paper, water, 0.45 + 0.55 * pulse), wet * stroke(d, 0.036));
        }
        float seam = max(stroke(p.y - y1, px * 0.7), max(stroke(p.y - y2, px * 0.7), stroke(p.y - y3, px * 0.5) * 0.5));
        col = mix(col, ink, 0.75 * seam);
        col = mix(col, ink, stroke(p.y, px * 1.6));       // the surface
        gl_FragColor = faded(col, vP);
      }`,
  });
  parent.add(new THREE.Mesh(facets(quad(V(-SPAN, -14, 0), V(SPAN, -14, 0), V(SPAN, 0, 0), V(-SPAN, 0, 0))), material));
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const chance = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return (chance(i, j) * (1 - u) + chance(i + 1, j) * u) * (1 - v) + (chance(i, j + 1) * (1 - u) + chance(i + 1, j + 1) * u) * v;
}
// Flat valley floor near the plant, rising into mountains behind it.
function height(x, z) {
  const rise = smooth(-13, -25, z + 1.6 * Math.sin(x * 0.3));
  const ridge = 1 - Math.abs(2 * noise(x * 0.17 + 9, z * 0.15 + 3) - 1);
  return rise * (0.7 + 2.5 * ridge * ridge + 0.9 * noise(x * 0.55, z * 0.55));
}

function valley(parent) {
  const material = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    uniforms: { paper: color(PAPER), sand: color(SAND), ink: color(INK) },
    fragmentShader: `
      uniform vec3 paper, sand, ink; varying vec3 vP; varying vec3 vN;
      ${FADE}${LINES}${NOISE}
      float block(vec2 p, vec2 at, vec2 half_) { vec2 d = abs(p - at) - half_; return max(d.x, d.y); }
      void main() {
        vec3 n = normalize(vN);
        float hill = smoothstep(0.02, 0.5, vP.y);
        float light = clamp(dot(n, normalize(vec3(-0.75, 0.55, 0.35))), 0.0, 1.0);
        float shade = clamp(0.62 - light, 0.0, 0.5) * hill;
        vec3 col = mix(paper, sand, mix(0.42, 0.2 + 1.2 * shade, hill));
        col = mix(col, ink, 0.5 * lines((vP.x * 0.9 - vP.z * 0.4) * 3.4, shade * 0.7));
        // The gravel yard and the road that leads to it.
        float yard = block(vP.xz, vec2(-0.4, -4.1), vec2(6.6, 3.9));
        float road = max(abs(vP.x - 6.0 - 5.5 * smoothstep(-6.5, -13.0, vP.z) - 0.4 * (-6.5 - vP.z)) - 0.55, max(vP.z + 6.9, -14.5 - vP.z));
        float bare = min(yard, road), aa = fwidth(bare);
        float on = 1.0 - smoothstep(-aa, aa, bare);
        col = mix(col, paper, 0.85 * on);
        col = mix(col, ink, 0.4 * (1.0 - hill) * (1.0 - smoothstep(aa * 0.5, aa * 1.5, abs(bare))));
        vec2 q = vP.xz * 2.2, h = hash(floor(q));
        float r = length(fract(q) - 0.25 - 0.5 * h.yx), ar = fwidth(r);
        col = mix(col, ink, 0.4 * (1.0 - on) * (1.0 - hill) * step(0.62, h.x) * (1.0 - smoothstep(0.05 - ar, 0.05 + ar, r)));
        gl_FragColor = faded(col, vP);
      }`,
  });
  const corners = quad(V(-SPAN, 0, 0), V(SPAN, 0, 0), V(SPAN, 0, -10), V(-SPAN, 0, -10));
  const step = 1, at = (x, z) => V(x, height(x, z), z);
  for (let z = -10; z > BACK; z -= step) for (let x = -SPAN; x < SPAN; x += step) {
    corners.push(...quad(at(x, z), at(x + step, z), at(x + step, z - step), at(x, z - step)));
  }
  const land = facets(corners);
  parent.add(new THREE.Mesh(land, material), new THREE.Mesh(land, skyline));
}

// Sagebrush: small rounded clumps scattered over the open ground, kept off the yard and the road.
function brush(parent) {
  const corners = [];
  for (let i = 0; i < 260; i++) {
    const x = -20 + 40 * chance(i, 1), z = -0.7 - 15.5 * chance(i, 2), r = 0.13 + 0.17 * chance(i, 3);
    const bend = 6 + 5.5 * smooth(-6.5, -13, z) + 0.4 * (-6.5 - z);
    if ((Math.abs(x + 0.4) < 7.1 && z > -8.5) || (Math.abs(x - WELL_OUT) < 1.3 && z > -1.8) || (Math.abs(x - WELL_IN) < 1.3 && z > -4) || (z < -6 && Math.abs(x - bend) < 1)) continue;
    const y = height(x, z), sides = 7;
    const ring = (k, level) => { const a = ((k % sides) / sides) * Math.PI * 2, w = r * (level ? 0.72 : 1) * (0.8 + 0.4 * chance(i + (k % sides), 7 + level)); return V(x + w * Math.cos(a), y + (level ? r * 0.85 : 0), z - w * Math.sin(a)); };
    for (let k = 0; k < sides; k++) corners.push(...quad(ring(k, 0), ring(k + 1, 0), ring(k + 1, 1), ring(k, 1)), ring(k, 1), ring(k + 1, 1), V(x, y + r * 1.25, z));
  }
  const clumps = facets(corners);
  parent.add(new THREE.Mesh(clumps, hatch({ freq: 14, tone: 1.15, paper: SAND })), new THREE.Mesh(clumps, outline));
}

/* ---------- the plant ---------- */

const body = hatch({ freq: 9 });
const dark = hatch({ freq: 9, tone: 1.1, paper: "#e3ded2" });

function wellhead(parent, x) {
  solid(parent, box(1.3, 0.12, 1.1), dark, [x, 0.06, -0.55]);
  solid(parent, rod(0.2, 0.9), body, [x, 0.55, -0.1]);
  for (const y of [0.35, 0.75]) solid(parent, rod(0.3, 0.09), dark, [x, y, -0.1]);
  const wheel = solid(parent, new THREE.TorusGeometry(0.2, 0.035, 8, 24), dark, [x, 1.22, -0.1], { edges: 0 });
  wheel.rotation.x = Math.PI / 2;
}

function exchanger(parent) {
  const g = new THREE.Group();
  g.position.set(-4, 0, -3);
  for (const x of [-1.1, 1.1]) solid(g, box(0.25, 0.7, 0.9), dark, [x, 0.35, 0]);
  const shell = solid(g, rod(0.62, 3.2), body, [0, 1.2, 0]);
  shell.rotation.z = Math.PI / 2;
  for (const x of [-1.66, -1.2, 1.2, 1.66]) solid(g, rod(0.72, 0.1), dark, [x, 1.2, 0]).rotation.z = Math.PI / 2;
  parent.add(g);
}

function turbine(parent) {
  const g = new THREE.Group();
  g.position.set(1.6, 0, -3);
  solid(g, box(4.2, 0.35, 1.5), dark, [0, 0.175, 0]);
  const casing = solid(g, rod(0.42, 1.15, 0.8), body, [-1.2, 1.15, 0]);
  casing.rotation.z = Math.PI / 2;
  const shaft = solid(g, rod(0.1, 1.4), dark, [-0.1, 1.15, 0], { edges: 0 });
  shaft.rotation.z = Math.PI / 2;
  // The coupling between turbine and generator: fins on it make the spin visible.
  const spin = new THREE.Group();
  spin.position.set(-0.12, 1.15, 0);
  solid(spin, rod(0.3, 0.16), body).rotation.z = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const fin = solid(spin, box(0.12, 0.62, 0.1), dark);
    fin.rotation.x = (i * Math.PI) / 6;
  }
  g.add(spin);
  const generator = solid(g, rod(0.66, 1.5), body, [1.15, 1.15, 0]);
  generator.rotation.z = Math.PI / 2;
  for (const x of [0.6, 0.95, 1.3, 1.65]) solid(g, rod(0.71, 0.07), dark, [x, 1.15, 0]).rotation.z = Math.PI / 2;
  solid(g, box(1.3, 0.5, 0.9), dark, [1.15, 0.55, 0]);
  parent.add(g);
  return spin;
}

function pump(parent) {
  solid(parent, box(0.9, 0.2, 0.9), dark, [-5.2, 0.1, -4.4]);
  solid(parent, rod(0.32, 0.5), body, [-5.2, 0.45, -4.4]);
  solid(parent, rod(0.2, 0.45), dark, [-5.2, 0.92, -4.4]);
}

function condenser(parent) {
  const g = new THREE.Group(), fans = [];
  g.position.set(0.2, 0, -6.2);
  for (const x of [-4, -1.35, 1.35, 4]) for (const z of [-0.95, 0.95]) solid(g, box(0.14, 1.7, 0.14), dark, [x, 0.85, z]);
  solid(g, box(8.6, 0.5, 2.3), hatch({ freq: 14, tone: 1.2 }), [0, 1.95, 0]);
  for (let i = 0; i < 6; i++) {
    const x = -3.5 + i * 1.4;
    solid(g, rod(0.6, 0.3), body, [x, 2.35, 0]);
    solid(g, rod(0.52, 0.02), new THREE.MeshBasicMaterial({ color: "#3a3c42" }), [x, 2.51, 0], { edges: 0, hull: false });
    const fan = new THREE.Group();
    fan.position.set(x, 2.55, 0);
    for (let b = 0; b < 2; b++) {
      const blade = new THREE.Mesh(box(0.98, 0.03, 0.16), new THREE.MeshBasicMaterial({ color: PAPER }));
      blade.rotation.y = (b * Math.PI) / 2;
      fan.add(blade);
    }
    g.add(fan);
    fans.push(fan);
  }
  parent.add(g);
  return fans;
}

function grid(parent) {
  solid(parent, box(1.1, 0.9, 0.9), body, [5.6, 0.45, -3]);
  for (const x of [5.3, 5.6, 5.9]) solid(parent, rod(0.06, 0.4), dark, [x, 1.1, -3]);
  // Towers carry the power out of the valley and fade with the landscape.
  const towers = [[8.6, -5], [13.2, -8.6], [18.6, -12.6]], arms = [[-0.85, 3.2], [0.85, 3.2], [0.85, 3.9]];
  const lattice = [];
  for (const [tx, tz] of towers) {
    const w = (h) => 0.45 * (1 - (0.85 * h) / 4.2), ground = height(tx, tz);
    const at = (x, y, z) => V(tx + x, ground + y, tz + z);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lattice.push(at(x * 0.45, 0, z * 0.45), at(x * 0.07, 4.2, z * 0.07));
    for (let i = 0; i < 6; i++) {
      const a = i * 0.7, b = a + 0.7;
      lattice.push(at(-w(a), a, w(a)), at(w(b), b, w(b)), at(w(a), a, w(a)), at(-w(b), b, w(b)));
    }
    for (const y of [3.2, 3.9]) solid(parent, box(0.1, 0.08, 1.9), dark, [tx, ground + y, tz]);
  }
  for (const [side, y] of arms) {
    const hang = towers.map(([x, z]) => V(x, height(x, z) + y, z + side));
    const path = new THREE.CurvePath();
    path.add(new THREE.CatmullRomCurve3([V(5.6 + side * 0.3, 1.3, -3), V(7, 1.9 + (y - 3.2) * 0.5, -3.9 + side * 0.4), hang[0]]));
    for (let i = 1; i < hang.length; i++) {
      const sag = hang[i - 1].clone().add(hang[i]).multiplyScalar(0.5);
      sag.y -= 0.7;
      path.add(new THREE.QuadraticBezierCurve3(hang[i - 1], sag, hang[i]));
    }
    pipe(parent, path, 0.022, INK, INK, { speed: 2.2, solid: 0.55, gap: 0.3, outlined: false });
  }
  parent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lattice), inkLine));
}

// What makes it a working site: a control building, a pickup truck and a fence along the back.
function yard(parent) {
  solid(parent, box(1.9, 1.0, 1.3), body, [-5.6, 0.5, -6.6]);
  solid(parent, box(2.1, 0.1, 1.5), dark, [-5.6, 1.05, -6.6]);
  solid(parent, box(0.36, 0.66, 0.04), dark, [-5.1, 0.33, -5.94], { hull: false });
  solid(parent, box(0.5, 0.3, 0.04), dark, [-5.95, 0.6, -5.94], { hull: false });

  const truck = new THREE.Group();
  truck.position.set(8.9, 0, -9.1);
  truck.rotation.y = 0.9;
  solid(truck, box(1.0, 0.2, 0.42), body, [0, 0.24, 0]);
  solid(truck, box(0.42, 0.2, 0.38), dark, [0.08, 0.44, 0]);
  for (const x of [-0.31, 0.31]) for (const z of [-0.2, 0.2]) solid(truck, rod(0.11, 0.06), dark, [x, 0.12, z]).rotation.x = Math.PI / 2;
  parent.add(truck);

  const posts = [], corner = [[-7, -4.4], [-7, -8], [5.2, -8]];
  for (let i = 1; i < corner.length; i++) {
    const [ax, az] = corner[i - 1], [bx, bz] = corner[i], count = Math.round(Math.hypot(bx - ax, bz - az) / 0.7);
    for (let k = 0; k <= count; k++) { const x = ax + ((bx - ax) * k) / count, z = az + ((bz - az) * k) / count; posts.push(V(x, 0, z), V(x, 0.55, z)); }
    for (const y of [0.28, 0.52]) posts.push(V(ax, y, az), V(bx, y, bz));
  }
  parent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(posts), inkLine));
}

function pipework(parent) {
  // Water: up the production well, through the exchanger, along the front, and down the injection well.
  pipe(parent, route([V(WELL_IN, -6.4, 0.08), V(WELL_IN, 1.0, -0.1), V(WELL_IN, 1.0, -3), V(-5.7, 1.0, -3)]), 0.15, HOT, HOT);
  pipe(parent, route([V(-3, 0.75, -2.6), V(-3, 0.3, -1.2), V(WELL_OUT, 0.3, -1.2), V(WELL_OUT, 0.9, -0.1), V(WELL_OUT, -6.4, 0.08)]), 0.15, COOL, COOL);
  // The second fluid: a closed loop from exchanger to turbine to condenser and back.
  pipe(parent, route([V(-4, 1.8, -3), V(-4, 2.6, -3), V(-0.5, 2.6, -3), V(-0.5, 1.7, -3)]), 0.15, FLUID, FLUID, { speed: 1.7 });
  pipe(parent, route([V(0.75, 0.9, -3.5), V(0.75, 0.7, -4.4), V(5, 0.7, -4.4), V(5, 1.95, -5.2), V(4.4, 1.95, -5.7)]), 0.15, FLUID, FLUID, { speed: 1.4 });
  pipe(parent, route([V(-4.1, 1.8, -5.6), V(-5.2, 1.4, -5.2), V(-5.2, 0.45, -4.7), V(-5.2, 0.45, -3.9), V(-4.4, 0.8, -3.4)]), 0.11, FLUID, FLUID, { speed: 0.9 });
}

/* ---------- the public scene ---------- */

export function buildScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 120);
  cutaway(scene);
  valley(scene);
  brush(scene);
  wellhead(scene, WELL_IN);
  wellhead(scene, WELL_OUT);
  exchanger(scene);
  const rotor = turbine(scene);
  const fans = condenser(scene);
  pump(scene);
  grid(scene);
  yard(scene);
  pipework(scene);

  return {
    camera,
    resize(width, height) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    // Moves everything on by dt seconds; power (0 to 1) sets how fast the turbine turns.
    advance(dt, power) {
      time.value += dt;
      rotor.rotation.x += dt * (1.5 + power * 9);
      for (const fan of fans) fan.rotation.y += dt * 4;
    },
    render() { renderer.render(scene, camera); },
    project(point, width, height) {
      const p = V(...point).project(camera);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
    },
    dispose() { renderer.dispose(); },
  };
}
