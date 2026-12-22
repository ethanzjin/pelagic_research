// The 3D model behind the geothermal explainer: a binary-cycle plant standing on a cut-open block of ground.
// It is drawn like the site's pen illustrations: paper-coloured faces, ink outlines, and hatching for shade.
import * as THREE from "../vendor/three/three.trimmed.min.js";

THREE.ColorManagement.enabled = false; // colours below are the site's own hex values, used exactly as written

const INK = "#16181d", PAPER = "#fdfcf9";
export const HOT = "#b4472e", COOL = "#2f35d6", FLUID = "#1d8348";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- materials ---------- */

const HATCH_VERT = `
varying vec3 vP; varying vec3 vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const HATCH_FRAG = `
uniform vec3 paper; uniform vec3 ink; uniform vec3 glow;
uniform float freq; uniform float tone; uniform float strata; uniform float glowTop;
varying vec3 vP; varying vec3 vN;
float lines(float c, float w) {
  if (w <= 0.0) return 0.0;
  float aa = fwidth(c) * 2.0;
  float a = abs(fract(c) - 0.5) * 2.0;
  return mix(1.0 - smoothstep(w - aa, w + aa, a), w, clamp(aa * 1.6 - 0.6, 0.0, 1.0));
}
void main() {
  vec3 n = normalize(vN), a = abs(n);
  float light = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.55))), 0.0, 1.0);
  float shade = clamp((0.85 - light) * tone, 0.0, 0.8);
  vec3 d = a.y > a.x && a.y > a.z ? vec3(0.7, 0.0, 0.7) : (a.z > a.x ? vec3(0.7, 0.7, 0.0) : vec3(0.0, 0.7, 0.7));
  float c = dot(vP, d) * freq;
  if (strata > 0.0) { c = (vP.y + 0.16 * sin(vP.x * 0.9 + vP.z * 0.5) + 0.07 * sin(vP.x * 2.3)) * freq; shade = a.y > 0.8 ? 0.0 : strata * (a.z > a.x ? 0.75 : 1.0); }
  vec3 col = mix(paper, ink, lines(c, shade));
  float g = strata > 0.0 ? smoothstep(glowTop, glowTop - 5.5, vP.y) : 0.0;
  gl_FragColor = vec4(mix(col, glow, g * 0.5), 1.0);
}`;

function hatch({ paper = PAPER, freq = 7, tone = 0.75, strata = 0, glowTop = -99 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: HATCH_VERT, fragmentShader: HATCH_FRAG,
    uniforms: {
      paper: { value: new THREE.Color(paper) }, ink: { value: new THREE.Color(INK) }, glow: { value: new THREE.Color(HOT) },
      freq: { value: freq }, tone: { value: tone }, strata: { value: strata }, glowTop: { value: glowTop },
    },
  });
}

// An ink outline: the same shape, seen from inside, pushed out by a constant width on screen.
const outline = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { ink: { value: new THREE.Color(INK) }, px: { value: 0.0032 } },
  vertexShader: `uniform float px; void main() {
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    p.xy += normalize(n.xy + 1e-5) * px * p.w; gl_Position = p; }`,
  fragmentShader: "uniform vec3 ink; void main() { gl_FragColor = vec4(ink, 1.0); }",
});

// Pipes: dashes that travel along the tube, so the direction of flow is visible.
const time = { value: 0 };
function flow(from, to, { length, speed = 1, solid = 0.3, gap = 0.62 }) {
  return new THREE.ShaderMaterial({
    uniforms: { from: { value: new THREE.Color(from) }, to: { value: new THREE.Color(to) }, paper: { value: new THREE.Color(PAPER) },
      time, len: { value: length }, speed: { value: speed }, solid: { value: solid }, gap: { value: gap } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform vec3 from; uniform vec3 to; uniform vec3 paper; uniform float time, len, speed, solid, gap; varying vec2 vUv;
      void main() {
        vec3 c = mix(from, to, vUv.x);
        float k = fract(vUv.x * len * 0.9 - time * speed);
        float dash = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(gap - 0.06, gap, k));
        gl_FragColor = vec4(mix(paper, c, solid + (1.0 - solid) * dash), 1.0);
      }`,
  });
}

/* ---------- small building helpers ---------- */

function solid(parent, geometry, material, at = [0, 0, 0], { edges = 28, hull = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  if (hull) mesh.add(new THREE.Mesh(geometry, outline));
  if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, edges), new THREE.LineBasicMaterial({ color: INK })));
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

const LEFT = -10, RIGHT = 10, DEPTH = 9;
const wave = (x, seed) => 0.28 * Math.sin(x * 0.42 + seed) + 0.13 * Math.sin(x * 1.05 + seed * 2.1);

function layer(parent, top, bottom, seedTop, seedBottom, material) {
  const shape = new THREE.Shape();
  const steps = 60, at = (i) => LEFT + ((RIGHT - LEFT) * i) / steps;
  for (let i = 0; i <= steps; i++) shape[i ? "lineTo" : "moveTo"](at(i), top + (seedTop === null ? 0 : wave(at(i), seedTop)));
  for (let i = steps; i >= 0; i--) shape.lineTo(at(i), bottom + (seedBottom === null ? 0 : wave(at(i), seedBottom)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false });
  solid(parent, geometry, material, [0, 0, -DEPTH], { edges: 40, hull: false });
}

function ridge(parent, z, height, seed, material) {
  const shape = new THREE.Shape();
  shape.moveTo(LEFT, 0);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, x = LEFT + (RIGHT - LEFT) * t;
    const peak = Math.sin(t * Math.PI) * 0.55 + 0.45 * Math.abs(Math.sin(t * 5.3 + seed));
    shape.lineTo(x, 0.12 + height * peak + 0.16 * Math.sin(t * 37 + seed) + 0.09 * Math.sin(t * 71));
  }
  shape.lineTo(RIGHT, 0);
  solid(parent, new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false }), material, [0, 0, z], { edges: 50, hull: false });
}

function ground(parent) {
  layer(parent, 0, -2, null, 1, hatch({ freq: 3.2, strata: 0.1 }));
  layer(parent, -2, -4.4, 1, 2.4, hatch({ freq: 5.2, strata: 0.42 }));          // caprock: the lid
  layer(parent, -4.4, -8, 2.4, 4, hatch({ freq: 2.4, strata: 0.1, glowTop: -4.2 })); // reservoir
  layer(parent, -8, -10.4, 4, null, hatch({ freq: 4.6, strata: 0.34, glowTop: -4.2 }));
  ridge(parent, -DEPTH + 0.5, 1.5, 0.6, hatch({ freq: 9, tone: 0.75 }));
  ridge(parent, -DEPTH, 2.5, 2.2, hatch({ freq: 9, tone: 1.35 }));

  // Fractures in the reservoir, where the water moves.
  const points = [];
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    let p = V(LEFT + 0.5 + random() * 19, -5.1 - random() * 2.5, 0.02);
    for (let k = 0; k < 3; k++) {
      const q = p.clone().add(V((random() - 0.35) * 0.95, (random() - 0.5) * 0.6, 0));
      if (q.x > RIGHT - 0.2 || q.y < -7.7 || q.y > -4.9) break;
      points.push(p, q);
      p = q;
    }
  }
  parent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: INK })));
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
  const mast = new THREE.Group();
  mast.position.set(8.4, 0, -4.6);
  const post = [];
  for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) post.push(V(x, 0, z), V(x * 0.15, 4.2, z * 0.15));
  for (let i = 0; i < 6; i++) {
    const w = (h) => 0.45 * (1 - (0.85 * h) / 4.2), a = i * 0.7, b = a + 0.7;
    post.push(V(-w(a), a, w(a)), V(w(b), b, w(b)), V(w(a), a, w(a)), V(-w(b), b, w(b)));
  }
  mast.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(post), new THREE.LineBasicMaterial({ color: INK })));
  for (const y of [3.2, 3.9]) solid(mast, box(0.1, 0.08, 1.9), dark, [0, y, 0]);
  parent.add(mast);
  for (const [z, y] of [[-0.85, 3.2], [0.85, 3.2], [0.85, 3.9]]) {
    const wire = new THREE.CatmullRomCurve3([V(5.6 + z * 0.3, 1.3, -3), V(7, 1.9 + (y - 3.2) * 0.5, -3.7 + z * 0.4), V(8.4, y, -4.6 + z)]);
    pipe(parent, wire, 0.022, INK, INK, { speed: 2.2, solid: 0.55, gap: 0.3, outlined: false });
    pipe(parent, new THREE.QuadraticBezierCurve3(V(8.4, y, -4.6 + z), V(9.4, y - 0.3, -4.9 + z), V(10.6, y, -5.2 + z)), 0.022, INK, INK, { speed: 2.2, solid: 0.55, gap: 0.3, outlined: false });
  }
}

const WELL_IN = -7.6, WELL_OUT = 7.6;

function pipework(parent) {
  // Water: up the production well, through the exchanger, along the front, and down the injection well.
  pipe(parent, route([V(WELL_IN, -6.4, 0.08), V(WELL_IN, 1.0, -0.1), V(WELL_IN, 1.0, -3), V(-5.7, 1.0, -3)]), 0.15, HOT, HOT);
  pipe(parent, route([V(-3, 0.75, -2.6), V(-3, 0.3, -1.2), V(WELL_OUT, 0.3, -1.2), V(WELL_OUT, 0.9, -0.1), V(WELL_OUT, -6.4, 0.08)]), 0.15, COOL, COOL);
  // Under the ground it spreads through the fractures and picks its heat back up.
  for (const [dy, lift] of [[0, 0.6], [-0.35, -0.1], [-0.7, -0.75]]) {
    const y = -6 + dy * 0.6;
    const seep = new THREE.CatmullRomCurve3([V(WELL_OUT, y, 0.1), V(4.6, y + lift, 0.1), V(1.5, y + lift * 0.6 - 0.15, 0.1), V(-1.8, y + lift + 0.1, 0.1), V(-4.8, y + lift * 0.7, 0.1), V(WELL_IN, y, 0.1)]);
    pipe(parent, seep, 0.06, COOL, HOT, { speed: 0.45, solid: 0.12, gap: 0.5 });
  }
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
  ground(scene);
  wellhead(scene, WELL_IN);
  wellhead(scene, WELL_OUT);
  exchanger(scene);
  const rotor = turbine(scene);
  const fans = condenser(scene);
  pump(scene);
  grid(scene);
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
