// A binary geothermal plant in a desert valley, with the ground cut open in front: two wells, hot rock, and the plant between them.
import { THREE, V, COOL, HOT, FLUID, matte, solid, box, rod, instances, merge, beam, route, pipe, lathe, curve, land, towers, truck, fence, createStage, clamp, mix, smooth, chance, noise } from "./kit.js?v=20261222b";

export const WELL_IN = -7.6, WELL_OUT = 7.6;
const SPAN = 26, FLOOR = -13, RECESS = -.42;                                   // the hot rock sits in a shallow recess behind the cut face
const seam = (x) => -1.7 + .14 * Math.sin(x * .23 + .6), roof = (x) => -4.3 + .18 * Math.sin(x * .19 + 2);
const height = (x, z) => {
  const r = smooth(-17, -34, z + 2 * Math.sin(x * .2)), k = noise(x * .12 + 5, z * .1 + 3);
  return r * (1 + 5.6 * k + 1.1 * noise(x * .32, z * .32));
};
const roadAt = (z) => -8.6 - 5 * smooth(-11, -20, z);

/* ---------- the hot rock: irregular blocks with gaps between them, wider where water runs ---------- */
const CELL = [1.62, 1.18];
const wet = ([x, y]) => { const a = clamp((x - WELL_IN) / (WELL_OUT - WELL_IN), 0, 1); return Math.abs(x) < WELL_OUT + .2 && Math.abs(y + 6.3) < .6 + .7 * Math.sqrt(4 * a * (1 - a)); };
const seed = (i, j) => [(i + .16 + .68 * chance(i + 40, j + 7)) * CELL[0], (j + .16 + .68 * chance(i + 11, j + 63)) * CELL[1]];
function clip(poly, nx, ny, d) { // keep the side where n.p <= d
  const out = [];
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], u = a[0] * nx + a[1] * ny - d, v = b[0] * nx + b[1] * ny - d; if (u <= 0) out.push(a); if (u * v < 0) { const t = u / (u - v); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } });
  return out;
}
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
function cell(i, j, gap) {
  const s = seed(i, j); let poly = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, y]) => [s[0] + x, s[1] + y]);
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (!a && !b) continue; const o = seed(i + a, j + b), dx = o[0] - s[0], dy = o[1] - s[1], l = Math.hypot(dx, dy); poly = clip(poly, dx / l, dy / l, (dx * (o[0] + s[0]) + dy * (o[1] + s[1])) / 2 / l - gap(o)); }
  const k = (roof(s[0] + .1) - roof(s[0] - .1)) / .2, l = Math.hypot(k, 1); // the top row follows the cap rock
  return clip(poly, -k / l, 1 / l, (roof(s[0]) - .03 - k * s[0]) / l);
}
function rock() {
  const p = [], n = [], u = [], q = [], tri = (a, b, c, tint) => { const m = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const v of [a, b, c]) { p.push(v.x, v.y, v.z); n.push(m.x, m.y, m.z); u.push(tint, 0); } };
  const block = (poly, tint) => {
    if (poly.length < 3 || area(poly) < .06) return; const c = poly.reduce((s, [x, y]) => [s[0] + x / poly.length, s[1] + y / poly.length], [0, 0]), z = -.05 * chance(tint * 91, 3);
    const ring = (inset, depth) => poly.map(([x, y]) => { const dx = c[0] - x, dy = c[1] - y, t = Math.min(.5, inset / Math.hypot(dx, dy)); return V(x + dx * t, y + dy * t, depth); }), face = ring(.085, z), edge = ring(0, z - .07), back = ring(0, RECESS);
    poly.forEach((_, i) => { const k = (i + 1) % poly.length; if (i > 1) tri(face[0], face[i - 1], face[i], tint); tri(edge[i], edge[k], face[k], tint); tri(edge[i], face[k], face[i], tint); tri(back[i], back[k], edge[k], tint); tri(back[i], edge[k], edge[i], tint); });
  };
  for (let i = Math.floor(-SPAN / CELL[0]); i < SPAN / CELL[0]; i++) for (let j = Math.floor(FLOOR / CELL[1]); j <= Math.ceil(-4 / CELL[1]); j++) {
    const s = seed(i, j), w = wet(s); let parts = [cell(i, j, (o) => w || wet(o) ? .1 : .012)];
    for (const x of [WELL_IN, WELL_OUT]) if (s[1] > -7.1) parts = parts.flatMap((a) => [clip(a, 1, 0, x - .42), clip(a, -1, 0, -x - .42)]);
    parts.forEach((a) => block(a, chance(i, j)));
    if (w) { const sheet = cell(i, j, () => -.1); for (let k = 2; k < sheet.length; k++) for (const c of [0, k - 1, k]) q.push(...sheet[c], RECESS + .24); }
  }
  for (const x of [WELL_IN, WELL_OUT]) for (const [a, b] of [[-.42, -7], [.42, -7], [.42, -5.3], [-.42, -7], [.42, -5.3], [-.42, -5.3]]) q.push(x + a, b, RECESS + .245);
  return [geometry(p, n, u), geometry(q, q.map((_, i) => i % 3 === 2 ? 1 : 0))];
}
function geometry(p, n, u = new Array(p.length / 3 * 2).fill(0)) {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); return g;
}
function cutFace() { // soil and cap rock, with a slot left for each well
  const p = [], slot = (x) => [WELL_IN, WELL_OUT].some((w) => Math.abs(x - w) < .42), xs = [];
  for (let x = -SPAN; x <= SPAN; x += .5) if (!slot(x)) xs.push(x); for (const w of [WELL_IN, WELL_OUT]) xs.push(w - .42, w + .42); xs.sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) { const a = xs[i - 1], b = xs[i]; if (slot((a + b) / 2)) continue; p.push(a, roof(a), 0, b, roof(b), 0, b, 0, 0, a, roof(a), 0, b, 0, 0, a, 0, 0); }
  return geometry(p, p.map((_, i) => i % 3 === 2 ? 1 : 0));
}

const hoop = (r, t) => new THREE.LatheGeometry(Array.from({ length: 11 }, (_, i) => new THREE.Vector2(r + t * Math.cos(i * Math.PI / 5), t * Math.sin(i * Math.PI / 5))), 36);

export function buildScene(canvas) {
  const stage = createStage(canvas, { fade: "float wide = 1.0 + 0.030 * max(0.0, -p.z); return (1.0 - smoothstep(11.0, 16.5, abs(p.x) / wide)) * smoothstep(-11.2, -7.9, p.y) * smoothstep(-44.0, -29.0, p.z);", sun: [-7, 11, 8], reach: 22, shadowCenter: [0, -1, -6], ambient: 1.95 });
  const { scene } = stage, run = { value: 0 }, D = THREE.DoubleSide;

  // --- the valley
  land(scene, height, matte("#eedfc1", { hatch: .3, freq: 2.2, paint: `
    float hill = smoothstep(0.2, 3.5, vW.y); c = mix(c, vec3(0.83, 0.66, 0.52), hill * 0.8); c = mix(c, vec3(0.72, 0.62, 0.65), smoothstep(-24.0, -40.0, vW.z) * 0.6);
    float yard = max(abs(vW.x + 0.4) - 10.6, max(-vW.z - 11.6, vW.z + 0.55)), bend = -8.6 - 5.0 * smoothstep(-11.0, -20.0, vW.z), road = max(abs(vW.x - bend) - 1.0, max(vW.z + 11.0, -26.0 - vW.z)), bare = min(yard, road);
    vec2 q = vW.xz * 1.6, h = hash2(floor(q)); c = mix(c, inkC, 0.35 * (1.0 - hill) * step(0.0, bare) * step(0.55, h.x) * stroke(length(fract(q) - 0.25 - 0.5 * h.yx), 0.045));
    c = mix(c, vec3(0.945, 0.915, 0.85), 1.0 - smoothstep(-0.03, 0.03, bare)); c = mix(c, inkC, 0.3 * stroke(bare, 0.025) * (1.0 - hill));` }), { front: 0, back: -48 });

  // --- the cut through the ground
  solid(scene, cutFace(), matte("#dcc49b", { hatch: 0, lit: .75, paint: `
    float y1 = -1.7 + 0.14 * sin(vW.x * 0.23 + 0.6), y2 = -4.3 + 0.18 * sin(vW.x * 0.19 + 2.0), y = vW.y;
    if (y > y1) { c = mix(c, vec3(0.78, 0.64, 0.47), smoothstep(0.0, y1, y) * 0.55); c = mix(c, vec3(0.63, 0.50, 0.37), step(-0.16, y));
      vec2 q = vW.xy * vec2(2.3, 2.9), h = hash2(floor(q)); vec2 o = (fract(q) - 0.28 - 0.44 * h.yx) * vec2(0.8, 1.15); float d = length(o) - 0.05 - 0.09 * h.y, on = step(0.55, h.x) * step(y, -0.3) * step(y1 + 0.1, y);
      c = mix(c, vec3(0.93, 0.86, 0.74), on * (1.0 - smoothstep(-0.02, 0.02, d))); c = mix(c, inkC, 0.45 * on * stroke(d, 0.018)); }
    else { float t = (y1 - y) / (y1 - y2), k = floor(t * 5.0); c = mix(vec3(0.70, 0.68, 0.64), vec3(0.58, 0.56, 0.55), hash2(vec2(k, 4.0)).x);
      c = mix(c, inkC, 0.28 * stroke(abs(fract(t * 5.0) - 0.5) - 0.5, 0.022)); float row = t * 15.0, r = floor(row), x = vW.x * 0.5 + hash2(vec2(r, 3.0)).x * 7.0; c = mix(c, inkC, 0.24 * step(0.25, fract(x)) * step(fract(x), 0.7) * stroke(fract(row) - 0.5, 0.05)); }
    c = mix(c, inkC, 0.7 * max(stroke(y - y1, 0.022), stroke(y - y2, 0.03)));` }), [0, 0, 0], { cast: false });
  const [blocks, water] = rock();
  solid(scene, new THREE.PlaneGeometry(SPAN * 2, -FLOOR), matte("#5d3a30", { hatch: 0, lit: .8 }), [0, FLOOR / 2, RECESS - .06], { cast: false });
  solid(scene, blocks, matte("#dfbfa4", { hatch: .3, lit: .25, paint: "float deep = smoothstep(-4.4, -10.5, vW.y); c = mix(c, vec3(0.80, 0.42, 0.30), 0.12 + 0.75 * deep); c *= 0.93 + 0.13 * vU.x; vec2 q = vW.xy * 3.4, h = hash2(floor(q)); c = mix(c, inkC, 0.22 * step(0.6, h.x) * stroke(length(fract(q) - 0.25 - 0.5 * h.yx), 0.05));" }), [0, 0, 0], { cast: false });
  // water crosses the reservoir from the injection well (right) to the production well (left), warming on the way
  solid(scene, water, matte("#ffffff", { hatch: 0, lit: 1, uniforms: { hotC: { value: new THREE.Color(HOT) }, coolC: { value: new THREE.Color(COOL) }, run }, paint: `
    vec3 f = mix(hotC, coolC, smoothstep(-4.6, 4.6, vW.x)); float k = fract(vW.x * 0.6 + 0.3 * sin(vW.y * 2.3) + run * 0.35), on = smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.52, 0.62, k)); c = mix(mix(f, vec3(1.0), 0.6), f, on);` }), [0, 0, 0], { cast: false });

  const steel = matte("#c3c9d2", { side: D }), dark = matte("#5f6778"), pale = matte("#f3f1eb"), slab = matte("#d9d4c8"), navy = matte("#5d759f", { side: D }), navyCut = matte("#44577c", { side: D }), cement = matte("#cfc9bd", { side: D, lit: .5 }), copper = matte("#c4874c"), rib = matte("#a96f39");
  const flat = (r, l, t = r, n = 48) => rod(r, l, t, n).rotateZ(Math.PI / 2); // a cylinder lying along x

  // --- the wells: a steel casing set in cement, cut open, with a valve tree on top
  for (const [x, color] of [[WELL_IN, HOT], [WELL_OUT, COOL]]) {
    lathe([[.42, 0, 1], [.42, -5.3, 1], [.27, -5.3, 1], [.27, 0, 1]], steel, scene, [x, 0, 0], Math.PI / 2, Math.PI, cement);
    solid(scene, box(1.7, .18, 1.5), slab, [x, .09, -.72]); solid(scene, rod(.4, .1), steel, [x, .23, 0]); solid(scene, rod(.24, 1.0), steel, [x, .7, 0]);
    for (const y of [.42, .72, 1.08]) solid(scene, rod(.34, .08), dark, [x, y, 0]);
    solid(scene, box(.42, .3, .42), matte(color), [x, .9, 0]); solid(scene, rod(.05, .5, .05, 12), dark, [x, 1.42, 0]);
    solid(scene, hoop(.25, .035), matte(color), [x, 1.62, 0]); solid(scene, merge([0, 1, 2].map((i) => rod(.02, .5, .02, 8).rotateZ(Math.PI / 2).rotateY(i * Math.PI / 3))), dark, [x, 1.62, 0]);
    const side = solid(scene, rod(.2, .09), dark, [x, .9, -.32]); side.rotation.x = Math.PI / 2;
  }

  // --- the heat exchanger, cut open: hot water in the tubes, the second fluid around them
  const [ex, ey, ez] = [-3.9, 1.5, -2.9], er = .92;
  const shell = lathe([[er, -1.5, 1], [er, 1.5, 1], [er - .09, 1.5, 1], [er - .09, -1.5, 1]], navy, scene, [ex, ey, ez], 1.5, Math.PI * 2 - 1.85, navyCut); shell.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    const head = lathe([...curve([[er, .1], [er, .42], [er * .84, .72], [er * .45, .9], [0, .95]], 24)], navy, scene, [ex + s * 1.5, ey, ez]); head.rotation.z = -s * Math.PI / 2;
    for (const d of [.03, .17]) solid(scene, flat(er + .13, .1), steel, [ex + s * (1.5 + d), ey, ez]);
    solid(scene, box(.34, 1.0, 1.5), slab, [ex + s * 1.0, .42, ez]);
  }
  const pool = solid(scene, new THREE.CylinderGeometry(er - .1, er - .1, 2.98, 48, 1, false, Math.PI, Math.PI).rotateZ(Math.PI / 2), matte("#7dbb95", { hatch: 0, lit: .4, side: D }), [ex, ey - .3, ez], { cast: false }); pool.scale.set(1, .62, .93);
  solid(scene, new THREE.PlaneGeometry(2.98, 1.42).rotateX(-Math.PI / 2), matte("#8fcaa6", { hatch: 0, lit: .5, side: D, paint: "c = mix(c, vec3(1.0), 0.55 * step(0.6, hash2(floor(vW.xz * vec2(5.0, 7.0))).x) * stroke(length(fract(vW.xz * vec2(5.0, 7.0)) - 0.5) - 0.22, 0.05));" }), [ex, ey - .29, ez], { cast: false });
  for (const [y, z] of [[-.08, -.36], [-.08, .02], [-.08, .4], [.2, -.2], [.2, .2], [.46, 0]]) pipe(scene, new THREE.LineCurve3(V(ex - 1.5, ey + y, ez + z), V(ex + 1.5, ey + y, ez + z)), .085, HOT, "#8f5a9a", { rate: run });

  // --- the turbine, top half lifted off, and the generator it turns
  const [tx, ty, tz] = [1.55, 1.75, -2.9];
  solid(scene, box(6.1, .32, 2.1), slab, [2.75, .16, tz]);
  const rotor = new THREE.Group(); rotor.position.set(0, ty, tz); scene.add(rotor); solid(rotor, flat(.13, 4.6, .13, 24), steel, [2.35, 0, 0]);
  const blades = [], STAGES = [[-1.0, .5], [-.66, .62], [-.3, .75], [.1, .88], [.52, 1.0]];
  for (const [x, r] of STAGES) { blades.push(flat(r * .42, .15, r * .42, 28).translate(x, 0, 0)); for (let i = 0; i < 24; i++) blades.push(box(.04, r * .6, .11).rotateY(.5).translate(0, r * .7, 0).rotateX(i * Math.PI / 12).translate(x, 0, 0)); }
  solid(rotor, merge(blades), matte("#dfe4ea", { hatch: .5 }), [tx, 0, 0]);
  const casing = matte("#6f8fbf", { side: D }), bowl = new THREE.CylinderGeometry(1.16, .64, 2.2, 48, 1, true, Math.PI, Math.PI).rotateZ(-Math.PI / 2);
  solid(scene, bowl.scale(1, -1, 1), casing, [tx - .22, ty, tz]);
  for (const [x, r] of [[-1.32, .66], [.88, 1.18]]) solid(scene, new THREE.CylinderGeometry(r, r, .1, 48, 1, false, Math.PI, Math.PI).rotateZ(Math.PI / 2), casing, [tx + x, ty, tz]);
  for (const s of [-1, 1]) solid(scene, beam(V(tx - 1.32, ty, tz + s * .66), V(tx + .88, ty, tz + s * 1.18), .05, 8), casing);
  solid(scene, box(.5, 1.0, .9), dark, [tx - 1.1, .75, tz]); solid(scene, box(.5, .5, 1.2), dark, [tx + .6, .5, tz]);
  const gx = 4.45; solid(scene, flat(.82, 1.9), copper, [gx, ty, tz]); for (const d of [-.95, -.55, -.18, .18, .55, .95]) solid(scene, flat(.87, .08), rib, [gx + d, ty, tz]);
  solid(scene, flat(.3, .35), steel, [gx + 1.1, ty, tz]); solid(scene, box(2.0, .8, 1.3), dark, [gx, .7, tz]); solid(scene, box(.8, .5, .6), pale, [gx, ty + 1.0, tz]);
  solid(scene, flat(.32, .28), dark, [3.1, ty, tz]);

  // --- the air-cooled condenser: finned tubes on a tall frame, fans on top
  const [ax, ay, az, aw, ad] = [.1, 3.15, -8.1, 12.2, 4.6];
  const legs = [], xs = [-5.8, -2.9, 0, 2.9, 5.8], zs = [-2, 2]; for (const x of xs) for (const z of zs) { legs.push(box(.2, ay, .2).translate(ax + x, ay / 2, az + z)); }
  for (let i = 1; i < xs.length; i++) for (const z of zs) { const a = ax + xs[i - 1], b = ax + xs[i]; if (i % 2) legs.push(beam(V(a, .3, az + z), V(b, ay - .1, az + z), .04), beam(V(b, .3, az + z), V(a, ay - .1, az + z), .04)); }
  solid(scene, merge(legs), steel); instances(scene, box(.5, .14, .5), slab, xs.flatMap((x) => zs.map((z) => [ax + x, .07, az + z])));
  const fins = matte("#aeb9c9", { hatch: .5, paint: "float side = step(abs(normalize(cross(dFdx(vW), dFdy(vW))).y), 0.5); c = mix(c, inkC, side * 0.38 * clamp(1.3 - fwidth(vW.x + vW.z) * 9.0, 0.35, 1.0) * rule((vW.x + vW.z) * 5.0, 0.13));" });
  solid(scene, box(aw, .62, ad), fins, [ax, ay + .3, az]); for (const y of [-.02, .64]) solid(scene, box(aw + .16, .09, ad + .16), navy, [ax, ay + y, az]);
  const fans = [], hood = matte("#eceae3", { side: D }), spots = []; for (let i = 0; i < 6; i++) for (const z of [-1.12, 1.12]) spots.push([ax - 5 + i * 2, z + az]);
  for (const [x, z] of spots) {
    lathe([[.98, 0], [.88, .14], [.86, .5, 1], [.79, .5, 1], [.8, 0]], hood, scene, [x, ay + .68, z]); solid(scene, rod(.8, .03), matte("#3f4656", { hatch: 0 }), [x, ay + .72, z]);
    const fan = new THREE.Group(); fan.position.set(x, ay + 1.0, z); scene.add(fan); fans.push(fan);
    solid(fan, merge([rod(.14, .16, .1, 20), ...Array.from({ length: 5 }, (_, b) => box(.62, .025, .2).rotateX(.3).translate(.42, 0, 0).rotateY(b * Math.PI * .4))]), pale, [0, 0, 0], { cast: false });
  }
  const rail = []; for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) { const p = V(ax + a[0] * aw / 2, 0, az + a[1] * ad / 2), q = V(ax + b[0] * aw / 2, 0, az + b[1] * ad / 2), n = Math.round(p.distanceTo(q) / 1.2); for (let i = 0; i <= n; i++) { const m = p.clone().lerp(q, i / n); rail.push(beam(V(m.x, ay + .68, m.z), V(m.x, ay + 1.24, m.z), .02, 4)); } for (const h of [.96, 1.24]) rail.push(beam(V(p.x, ay + h, p.z), V(q.x, ay + h, q.z), .016, 4)); }
  solid(scene, merge(rail), matte("#6f747e", { hatch: 0 }));
  const steps = []; for (const s of [-.22, .22]) steps.push(beam(V(ax + aw / 2 + .22, 0, az + s), V(ax + aw / 2 + .22, ay + 1.24, az + s), .03, 5)); for (let y = .3; y < ay + .7; y += .28) steps.push(beam(V(ax + aw / 2 + .22, y, az - .22), V(ax + aw / 2 + .22, y, az + .22), .018, 4)); solid(scene, merge(steps), dark);

  // --- pipework. Water: up one well, through the exchanger, down the other
  pipe(scene, route([V(WELL_IN, -6.75, 0), V(WELL_IN, .3, 0)]), .17, HOT, HOT, { rate: run }); pipe(scene, route([V(WELL_IN, .9, -.3), V(WELL_IN, .9, -1.6), V(WELL_IN, 1.5, -2.2), V(WELL_IN, 1.5, ez), V(ex - 2.3, 1.5, ez)], .4), .18, HOT, HOT, { rate: run });
  pipe(scene, route([V(ex + 2.05, ey - .5, ez + .2), V(ex + 2.05, .42, ez + .2), V(ex + 2.05, .42, -1.3), V(WELL_OUT, .42, -1.3), V(WELL_OUT, .9, -1.0), V(WELL_OUT, .9, -.3)], .4), .18, COOL, COOL, { rate: run }); pipe(scene, route([V(WELL_OUT, .3, 0), V(WELL_OUT, -6.75, 0)]), .17, COOL, COOL, { rate: run });
  instances(scene, box(.5, .24, .3), slab, [-.6, 1.2, 3, 4.8, 6.4].map((x) => [x, .12, -1.3]));
  // The second fluid: exchanger, turbine, condenser, pump, and round again
  pipe(scene, route([V(ex, ey + .75, ez - .3), V(ex, 3.25, ez - .3), V(tx - 1.15, 3.25, tz - .3), V(tx - 1.15, ty + .1, tz - .3)], .45), .19, FLUID, FLUID, { rate: run, speed: 1.7 });
  pipe(scene, route([V(tx + .55, 1.1, tz - .8), V(tx + .55, 1.1, -4.9), V(tx + .55, ay + .3, -4.9), V(tx + .55, ay + .3, az + ad / 2 - .1)], .5), .24, FLUID, FLUID, { rate: run, speed: 1.4 });
  const px = -6.7; pipe(scene, route([V(ax - aw / 2 + .1, ay + .25, az + 1.2), V(px, ay + .25, az + 1.2), V(px, .55, az + 1.2), V(px, .55, -5.4)], .4), .14, FLUID, FLUID, { rate: run, speed: .9 }); pipe(scene, route([V(px + .3, .55, -4.9), V(ex - .5, .55, -4.9), V(ex - .5, .55, ez - .7), V(ex - .5, ey - .5, ez - .55)], .35), .14, FLUID, FLUID, { rate: run, speed: .9 });
  solid(scene, box(1.2, .2, 1.1), slab, [px, .1, -5.0]); solid(scene, rod(.36, .55), navy, [px, .5, -5.0]); solid(scene, rod(.24, .6), copper, [px, 1.05, -5.0]); solid(scene, rod(.28, .07), dark, [px, 1.38, -5.0]);

  // --- the way out, and what makes it a place
  const [sx, sz] = [8.0, -4.9]; solid(scene, box(2.6, .16, 2.2), slab, [sx, .08, sz]); solid(scene, box(1.5, 1.2, 1.0), matte("#8fa08f"), [sx, .78, sz]); for (const s of [-1, 1]) solid(scene, merge(Array.from({ length: 6 }, (_, i) => box(.06, .95, .3).translate(-.6 + i * .24, 0, s * .65))), matte("#a9b8a8"), [sx, .74, sz]);
  for (const x of [-.45, 0, .45]) { solid(scene, merge([0, 1, 2, 3].map((i) => rod(.11 - .012 * i, .05, undefined, 20).translate(0, i * .11, 0))), matte("#a5573f"), [sx + x, 1.46, sz]); solid(scene, rod(.035, .7, .035, 10), dark, [sx + x, 1.72, sz]); }
  pipe(scene, route([V(gx + .3, ty + 1.05, tz - .2), V(gx + .3, ty + 1.05, tz - 1), V(6.4, .5, tz - 1.6), V(sx - .7, .6, sz)], .3), .06, "#3a4152", "#3a4152", { rate: run, speed: 1.6 });
  towers(scene, [[11.2, -8.6], [15.2, -15.5], [20.5, -24]], height, V(sx, 2.05, sz), "#3a4152", run);
  const hx = -9.2, hz = -7.2, wall = matte("#efe9dc", { paint: "c = mix(c, inkC, 0.10 * rule(vW.x * 3.0 + vW.z * 3.0, 0.05));" }); solid(scene, box(2.3, 1.5, 2.6), wall, [hx, .75, hz]); solid(scene, box(2.6, .13, 2.9), navy, [hx, 1.56, hz]);
  solid(scene, box(.5, 1.0, .05), dark, [hx + .5, .5, hz + 1.31]); solid(scene, box(.8, .45, .05), matte("#8fb0cc"), [hx - .45, .9, hz + 1.31]); solid(scene, box(.6, .36, .6), steel, [hx - .4, 1.8, hz - .4]);
  const tank = lathe(curve([[0, -1.25], [.42, -1.12], [.55, -.8], [.55, 0], [.55, .8], [.42, 1.12], [0, 1.25]]), pale, scene, [-8.7, .95, -4.2]); tank.rotation.z = Math.PI / 2; for (const d of [-.7, .7]) solid(scene, box(.2, .7, .9), slab, [-8.7 + d, .35, -4.2]);
  fence(scene, [[-10.9, -1.2], [-10.9, -11.5], [-9.8, -11.5]]); fence(scene, [[-7.4, -11.5], [10.1, -11.5], [10.1, -1.2]]);
  truck(scene, [roadAt(-17), height(roadAt(-17), -17), -17], Math.PI / 2 + .75); truck(scene, [6.9, 0, -7.9], .15, "#d8b26a");
  const bush = [], tuft = [];
  for (let i = 0; i < 640; i++) { const x = -34 + 68 * chance(i, 1), z = -.35 - 29 * chance(i, 2); if ((Math.abs(x + .4) < 11.1 && z > -12.1) || Math.abs(x - roadAt(z)) < 1.6) continue; const s = .13 + .2 * chance(i, 3); (i % 3 ? bush : tuft).push([x, height(x, z) + s * .35, z, i, s, s * .75, s]); }
  instances(scene, new THREE.IcosahedronGeometry(1, 1), matte("#a3ab84", { flat: true }), bush); instances(scene, new THREE.IcosahedronGeometry(1, 1), matte("#bfa973", { flat: true }), tuft);

  let power = .5, now = .5;
  return Object.assign(stage, {
    set({ power: p }) { power = p; }, step() {}, snap() { now = power; }, busy: () => Math.abs(now - power) > .003, tags: () => [],
    advance(dt) { now += (power - now) * (1 - Math.exp(-dt * 3)); run.value += dt * (.7 + .5 * now); rotor.rotation.x += dt * (1.5 + now * 9); for (const f of fans) f.rotation.y += dt * 4; },
  });
}
