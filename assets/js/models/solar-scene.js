// A solar farm: rows of thin-film panels that turn with the sun, and one panel that comes apart to show its layers.
import { THREE, V, INK, COOL, HOT, GOLD, SAND, matte, solid, box, rod, instances, merge, beam, route, pipe, land, towers, truck, fence, createStage, clamp, mix, smooth, chance, noise } from "./kit.js?v=20261222b";

const ROWS = [-17.5, -14, -10.5, -7, -3.5, 0, 3.5], FRONT = 1.6, COUNT = 17, PITCH = 1.24, AXLE = 1.45, LAT = 33 * Math.PI / 180;
const height = (x, z) => {
  const r = smooth(-27, -42, z + 2 * Math.sin(x * .2)), k = 1 - Math.abs(2 * noise(x * .1 + 4, z * .1 + 8) - 1);
  return r * (1 + 5.5 * k * k + 1.4 * noise(x * .4, z * .4));
};
// The sun on an equinox day at 33 degrees north. We look south, so east (morning) is on the left.
export function sunAt(hour) { const h = (hour - 12) * Math.PI / 12; return [Math.sin(h), Math.cos(LAT) * Math.cos(h), -Math.sin(LAT) * Math.cos(h)]; }
// Rows face the sun, then flatten when it is low so they do not shade each other, as real trackers do.
function lean(x, y) {
  const a = Math.atan2(x, Math.max(y, .02)), spread = Math.cos(a) * 3.5 / 2.2;
  return clamp(spread < 1 ? a - Math.sign(a) * Math.acos(spread) : a, -.96, .96);
}
export function output(hour, tracking) {
  const [x, y] = sunAt(hour); if (y <= .02) return 0;
  const tilt = tracking ? lean(x, y) : 0;
  return Math.max(0, x * Math.sin(tilt) + y * Math.cos(tilt)) * Math.pow(.7, Math.pow(1 / y, .678));
}
const PEAK = Math.max(...Array.from({ length: 49 }, (_, i) => output(6 + i / 4, true)));
export const share = (hour, tracking) => output(hour, tracking) / PEAK;

export const LAYERS = [["Front glass", "#bfd9e6", .07, .55], ["Clear front contact", "#e9eef0", .03, .8], ["Cadmium telluride", "#241c33", .035, 1], ["Metal back contact", "#c39a4e", .035, 1], ["Back glass", "#9fbdb9", .07, 1]];

export function buildScene(canvas) {
  const stage = createStage(canvas, { fade: "if (abs(p.z + 30.0) < 0.45 && p.y > 1.3) return 1.0; float r = length((p.xz - vec2(-3.0, -8.0)) / vec2(25.0, 32.0)); return 1.0 - smoothstep(0.66, 0.97, r);", reach: 27, shadowCenter: [-4, 0, -8], ambient: 1.95 });
  const { scene } = stage, power = { value: 0 }; // cables run on this clock, so they slow down with the sun
  land(scene, height, matte("#eedfc1", { hatch: .15, freq: 2.2, paint: `
    float hill = smoothstep(0.2, 3.5, vW.y); c = mix(c, vec3(0.83, 0.66, 0.52), hill * 0.8); c = mix(c, vec3(0.74, 0.62, 0.63), smoothstep(-30.0, -44.0, vW.z) * 0.55);
    vec2 q = vW.xz * 1.6, h = hash2(floor(q)); c = mix(c, inkC, 0.35 * (1.0 - hill) * step(0.55, h.x) * stroke(length(fract(q) - 0.25 - 0.5 * h.yx), 0.045));
    float road = abs(vW.x - 6.1); c = mix(c, vec3(0.955, 0.91, 0.82), (1.0 - smoothstep(0.9, 1.05, road)) * step(-27.0, vW.z)); c = mix(c, inkC, 0.22 * stroke(abs(road - 0.42), 0.05) * step(0.35, fract(vW.z * 0.4)) * step(-27.0, vW.z));` }), { front: 22 });

  // --- trackers
  const steel = matte("#b9bec6"), dark = matte("#5a6170"), rows = [], sky = { value: new THREE.Color("#8fb4dd") };
  const glass = matte("#1b2342", { hatch: 0, uniforms: { sky }, paint: `
    vec2 u = vU; float top = step(0.5, abs(normalize(cross(dFdx(vW), dFdy(vW))).y));
    vec3 e = normalize(cameraPosition - vW); float sheen = pow(1.0 - clamp(abs(dot(e, normalize(cross(dFdx(vW), dFdy(vW))))), 0.0, 1.0), 2.2);
    c = mix(c, sky, 0.16 + 0.62 * sheen); float fine = clamp(1.4 - fwidth(u.x) * 40.0, 0.0, 1.0);
    c = mix(c, vec3(0.62, 0.70, 0.84), 0.22 * fine * rule(u.x * 24.0, 0.05));
    float rim = max(abs(u.x - 0.5), abs(u.y - 0.5)); c = mix(c, vec3(0.80, 0.83, 0.88), smoothstep(0.478, 0.484, rim));` });
  const length = COUNT * PITCH, posts = [], drives = [];
  for (const x of ROWS) {
    const row = new THREE.Group(); row.position.set(x, AXLE, FRONT); scene.add(row); rows.push(row);
    const list = []; for (let i = 0; i < COUNT; i++) list.push([0, .1, -(i + .5) * PITCH]);
    instances(row, box(2.2, .06, PITCH - .06), glass, list);
    solid(row, rod(.075, length + .3, .075, 16).rotateX(Math.PI / 2), steel, [0, 0, -length / 2]);
    solid(row, merge(list.map(([, , z]) => box(1.7, .05, .07).translate(0, .045, z))), steel);
    for (let k = 0; k <= 4; k++) { const z = FRONT - .3 - k * (length - .6) / 4; posts.push([x, AXLE / 2, z]); }
    drives.push([x, AXLE - .12, FRONT - length / 2]);
  }
  instances(scene, box(.13, AXLE, .18), steel, posts); instances(scene, box(.34, .42, .4), dark, drives);

  // --- cables, inverter, transformer, the line out
  const zEnd = FRONT + .9;
  for (const x of ROWS) pipe(scene, route([V(x + .3, .9, FRONT - .3), V(x + .3, .09, FRONT + .1), V(x + .3, .09, zEnd), V(7.9, .09, zEnd)]), .08, GOLD, GOLD, { rate: power, speed: 1.4 });
  const pad = matte("#dcd7cc"), shell = matte("#f1efe9"), blue = matte("#7f93b8");
  solid(scene, box(4.6, .16, 2.6), pad, [9.9, .08, 1.9]);
  const vents = matte("#e8e6e0", { paint: "if (abs(vW.y - 0.95) < 0.42 && fract(vW.x * 0.72 + 0.1) > 0.16) c = mix(c, inkC, 0.45 * rule(vW.y * 9.0, 0.16));" });
  solid(scene, box(3.7, 1.5, 1.35), vents, [9.8, .92, 1.8]); solid(scene, box(3.85, .1, 1.5), blue, [9.8, 1.71, 1.8]);
  for (const x of [8.9, 9.9, 10.7]) solid(scene, rod(.26, .16), dark, [x, 1.83, 1.8]);
  pipe(scene, route([V(9.9, .5, 1.1), V(9.9, .1, .5), V(9.9, .1, -3.2), V(9.9, .6, -3.6)]), .075, COOL, COOL, { rate: power, speed: 1.4 });
  solid(scene, box(4.4, .16, 3.6), pad, [10, .08, -4.8]);
  solid(scene, box(1.8, 1.3, 1.2), matte("#8fa08f"), [10, .85, -4.6]);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) solid(scene, box(.06, 1.05, .45), matte("#a9b8a8"), [10 - .75 + i * .3, .82, -4.6 + s * .84]);
  solid(scene, rod(.24, 1.5).rotateZ(Math.PI / 2), matte("#a9b8a8"), [10, 1.95, -4.9]);
  for (const x of [9.4, 10, 10.6]) { for (let i = 0; i < 4; i++) solid(scene, rod(.12 - .012 * i, .05), matte("#a5573f"), [x, 1.56 + i * .12, -4.3]); solid(scene, rod(.04, .75), dark, [x, 1.85, -4.3]); }
  towers(scene, [[12.6, -8], [16.6, -16], [21.5, -25]], height, V(10, 2.2, -4.3), COOL, power);
  fence(scene, [[7.6, -2.6], [7.6, -7], [12.6, -7], [12.6, -2.6]]);
  truck(scene, [6.1, 0, -8.6], Math.PI / 2 - .05, "#f6f3ec"); 

  // --- sagebrush
  const bush = [], tuft = [];
  for (let i = 0; i < 620; i++) { const x = -34 + 62 * chance(i, 1), z = 14 - 44 * chance(i, 2), free = x < -20 || x > 14 || z < -21 || z > 5.2; if (!free || Math.abs(x - 6.1) < 1.5) continue; const s = .14 + .22 * chance(i, 3); (i % 3 ? bush : tuft).push([x, height(x, z) + s * .35, z, i, s, s * .75, s]); }
  instances(scene, new THREE.IcosahedronGeometry(1, 1), matte("#a3ab84", { flat: true }), bush); instances(scene, new THREE.IcosahedronGeometry(1, 1), matte("#bfa973", { flat: true }), tuft);

  // --- the sun and its path
  const disc = new THREE.Group(); scene.add(disc);
  const plain = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false });
  solid(disc, new THREE.CircleGeometry(1.15, 48), plain("#f0b73d"), [0, 0, 0], { cast: false });
  solid(disc, new THREE.RingGeometry(1.15, 1.22, 48), plain(INK), [0, 0, .02], { cast: false });
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, m = solid(disc, new THREE.PlaneGeometry(i % 2 ? .35 : .6, .06), plain(INK), [Math.cos(a) * (i % 2 ? 1.6 : 1.75), Math.sin(a) * (i % 2 ? 1.6 : 1.75), 0], { cast: false }); m.rotation.z = a; }
  const arc = (h) => { const a = (h - 12) * Math.PI / 12; return V(6 + 14 * Math.sin(a), 4.4 + 7.4 * Math.cos(a), -30); };
  const dots = []; for (let h = 6; h <= 18.01; h += .25) { const p = arc(h); dots.push(new THREE.CircleGeometry(h % 3 ? .05 : .12, 12).translate(p.x, p.y, p.z - .2)); }
  solid(scene, merge(dots), plain("#a99f8a"), [0, 0, 0], { cast: false });

  // --- the panel that comes apart
  const hero = new THREE.Group(), slabs = [], W = 2.2, D = 1.18; scene.add(hero);
  LAYERS.forEach(([name, color, t, a], i) => {
    const m = matte(color, { hatch: i === 2 ? 0 : .5, opacity: a, paint: i === 2 ? "c = mix(c, vec3(0.55, 0.47, 0.72), 0.55 * rule(vU.x * 24.0, 0.05));" : i === 3 ? "c = mix(c, vec3(0.45, 0.33, 0.12), 0.35 * rule(vU.x * 24.0, 0.05));" : i === 0 ? "c = mix(c, vec3(1.0), 0.5 * smoothstep(0.03, 0.0, abs(vU.x + vU.y * 0.4 - 0.55)));" : "" });
    slabs.push(solid(hero, box(W, t, D), m, [0, 0, 0]));
  });
  const beams = new THREE.Group(); hero.add(beams); const rays = { value: 0 };
  const beamPaint = (color, x, z, y0, y1, r) => pipe(beams, new THREE.LineCurve3(V(x, y0, z), V(x, y1, z)), r, color, color, { rate: rays, speed: 1.6, line: false, cast: false });
  for (const [x, z] of [[-.75, .3], [-.25, -.2], [.3, .32], [.8, -.12]]) beamPaint(GOLD, x, z, 2.35, .04, .026);
  const wire = pipe(beams, route([V(1.05, -.3, .3), V(1.5, -.3, .3), V(1.5, -1.1, .3), V(2.4, -1.1, .3)], .15), .028, GOLD, GOLD, { rate: rays, speed: 1.3, line: false, cast: false });

  const home = V(ROWS[5], AXLE + .1, FRONT - PITCH / 2), away = V(1.4, 4.9, 6.2);
  let hour = 9.5, tracking = true, tilt = 0, open = 0, openTo = 0, shownTilt = 99;
  function aim() { const [x, y] = sunAt(hour); return tracking ? -lean(x, y) : 0; }
  function setHour(h, t) { hour = h; tracking = t; const s = sunAt(h), low = 1 - smooth(.1, .55, s[1]); stage.setSun([s[0], Math.max(s[1], .42), s[2]], mix(1, .95, low), low * .8); disc.position.copy(arc(h)); sky.value.set("#8fb4dd").lerp(new THREE.Color("#f1c39a"), low * .7); }
  setHour(hour, tracking); tilt = aim();
  return Object.assign(stage, {
    set({ hour: h, tracking: t }) { setHour(h, t); },
    step(i) { openTo = i === 2 ? 1 : 0; },
    snap() { tilt = aim(); open = openTo; this.advance(0); },
    busy: () => Math.abs(open - openTo) > .002 || Math.abs(tilt - aim()) > .002,
    advance(dt) {
      const p = share(hour, tracking); power.value += dt * p * 1.3; rays.value += dt;
      const k = 1 - Math.exp(-dt * 3.2); tilt += (aim() - tilt) * k; open += (openTo - open) * k;
      if (Math.abs(tilt - shownTilt) > .0008 || open !== openTo && Math.abs(open - openTo) > .0005) { stage.shadows(); shownTilt = tilt; }
      for (const r of rows) r.rotation.z = tilt;
      const e = smooth(0, 1, open); hero.visible = open > .01;
      hero.position.lerpVectors(home, away, e); hero.position.y += Math.sin(e * Math.PI) * .6; hero.scale.setScalar(mix(1, 1.9, e));
      hero.rotation.set(mix(0, .3, e), mix(0, .32, e), mix(tilt, 0, e)); const s = smooth(.55, 1, open);
      slabs.forEach((m, j) => { m.position.y = (2 - j) * mix(.05, .4, s); }); beams.visible = s > .6;
    },
    tags() { return open > .82 ? LAYERS.map(([name], j) => ({ name, at: slabs[j].localToWorld(V(-W / 2, 0, D / 2)) })) : []; },
  });
}
