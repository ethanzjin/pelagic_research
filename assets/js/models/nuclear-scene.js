// A pressurized water reactor, cut open: reactor and steam generators in the dome, turbines in the hall, and a cooling tower.
import { THREE, V, INK, COOL, HOT, FLUID, matte, solid, box, rod, instances, merge, beam, route, pipe, lathe, curve, land, towers, truck, fence, createStage, clamp, mix, smooth, chance, noise } from "./kit.js?v=20261222b";

const DOME = [-7.6, 0, -4.4], VESSEL = [-7.6, 0, -3.5], TOWER = [9.4, 0, -17.5];
const height = (x, z) => { const r = smooth(-24, -42, z + 2 * Math.sin(x * .17)); return r * (.6 + 4.2 * noise(x * .09 + 2, z * .09 + 5) + .8 * noise(x * .3, z * .3)); };
const bank = (x) => 3.1 + .5 * Math.sin(x * .16 + 1) + .2 * Math.sin(x * .5);

export function buildScene(canvas) {
  const stage = createStage(canvas, { fade: "float r = length((p.xz - vec2(0.5, -8.0)) / vec2(25.0, 31.0)); return 1.0 - smoothstep(0.66, 0.97, r);", sun: [-7, 11, 9], reach: 25, shadowCenter: [1, 2, -8], ambient: 2.0 });
  const { scene } = stage, run = { value: 0 }, D = THREE.DoubleSide;
  land(scene, height, matte("#cdd4ae", { hatch: .8, freq: 2.2, paint: `
    float far = smoothstep(-22.0, -42.0, vW.z); c = mix(c, vec3(0.62, 0.71, 0.66), far * 0.75);
    float b = vW.z - (3.1 + 0.5 * sin(vW.x * 0.16 + 1.0) + 0.2 * sin(vW.x * 0.5));
    float yard = max(abs(vW.x - 0.6) - 13.2, max(-vW.z - 9.6, vW.z - 1.7)); c = mix(c, vec3(0.91, 0.88, 0.80), 1.0 - smoothstep(-0.03, 0.03, yard)); c = mix(c, inkC, 0.35 * stroke(yard, 0.03));
    vec2 q = vW.xz * 1.5, h = hash2(floor(q)); c = mix(c, vec3(0.42, 0.50, 0.36), 0.55 * step(0.0, yard) * (1.0 - far) * step(0.5, h.x) * stroke(length(fract(q) - 0.25 - 0.5 * h.yx), 0.05));
    if (b > -0.45) c = vec3(0.93, 0.88, 0.76);
    if (b > 0.0) { c = mix(vec3(0.62, 0.78, 0.86), vec3(0.50, 0.68, 0.81), smoothstep(0.0, 4.0, b)); float row = vW.z * 1.7 + 0.16 * sin(vW.x * 1.7), k = floor(row);
      float x = vW.x * 0.38 + hash2(vec2(k, 2.0)).x * 9.0 - time * 0.05; c = mix(c, vec3(1.0), 0.75 * step(0.62, hash2(vec2(floor(x), k)).y) * step(0.2, fract(x)) * stroke(fract(row) - 0.5, 0.045)); }
    c = mix(c, inkC, 0.6 * stroke(b, 0.025));` }), { front: 22 });

  const concrete = matte("#ece7dc", { side: D, freq: 3.4, paint: "c = mix(c, inkC, 0.10 * rule(vW.y * 0.75, 0.03));" }), cut = matte("#c9bfae", { side: D, paint: "vec2 q = vec2(vW.x + vW.z, vW.y) * 5.0, h = hash2(floor(q)); c = mix(c, inkC, 0.35 * step(0.5, h.x) * stroke(length(fract(q) - 0.25 - 0.5 * h.yx), 0.09));" });
  const steel = matte("#c3c9d2", { side: D }), dark = matte("#666e7e"), pale = matte("#f3f1eb"), floor = matte("#d9d4c8"), navy = matte("#5d759f", { side: D });

  // --- the containment building
  const R = 4.3, T = .42, H = 5.6, wall = [];
  wall.push([R, 0], [R, H, 1]); for (let i = 1; i <= 16; i++) { const a = i / 16 * Math.PI / 2; wall.push([Math.max(.001, R * Math.cos(a)), H + 3 * Math.sin(a), i === 16]); }
  for (let i = 0; i <= 16; i++) { const a = (1 - i / 16) * Math.PI / 2; wall.push([Math.max(.001, (R - T) * Math.cos(a)), H + (3 - T) * Math.sin(a), i === 16]); } wall.push([R - T, 0, 1]);
  const gap = 2.5; lathe(wall, concrete, scene, DOME, gap / 2 + .1, Math.PI * 2 - gap, cut);
  solid(scene, rod(R + .3, .24, R + .3, 72), floor, [DOME[0], .12, DOME[2]]);
  solid(scene, rod(1.55, .8, 1.55, 48), floor, [VESSEL[0], .6, VESSEL[2]]);

  // --- the reactor vessel, open at the front, with fuel and control rods
  const [vx, , vz] = VESSEL, vr = .98, vt = .16, shell = [];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI / 2; shell.push([Math.max(.001, vr * Math.cos(a)), 1.9 + .75 * Math.sin(a)]); } shell.push([vr, 4.1, 1], [vr + .14, 4.1, 1], [vr + .14, 4.35, 1], [vr, 4.35, 1]);
  for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; shell.push([Math.max(.001, vr * Math.cos(a)), 4.35 + .7 * Math.sin(a), i === 10]); }
  for (let i = 0; i <= 10; i++) { const a = (1 - i / 10) * Math.PI / 2; shell.push([Math.max(.001, (vr - vt) * Math.cos(a)), 4.3 + (.7 - vt) * Math.sin(a)]); }
  for (let i = 0; i <= 10; i++) { const a = -i / 10 * Math.PI / 2; shell.push([Math.max(.001, (vr - vt) * Math.cos(a)), 1.9 + (.75 - vt) * Math.sin(a)]); }
  lathe(shell, steel, scene, VESSEL, 1.2, Math.PI * 2 - 2.4, matte("#8b93a2", { side: D }));
  const glow = { value: new THREE.Color("#ffb347") }, fuel = [], rods = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (Math.abs(i) + Math.abs(j) > 3) continue; const at = [vx + i * .27, 0, vz + j * .27]; ((i + j) % 2 ? rods : fuel).push(at); }
  const pellet = matte("#ffffff", { hatch: 0, uniforms: { glow }, paint: "c = mix(glow, vec3(0.62, 0.24, 0.14), 0.45 * rule(vU.x * 3.0, 0.13));" }); pellet.emissive = new THREE.Color("#5a2a08");
  instances(scene, box(.2, 1.35, .2), pellet, [...fuel, ...rods].map(([x, , z]) => [x, 2.05, z]));
  const control = instances(scene, box(.1, 1.5, .1), dark, rods.map(([x, , z]) => [x, 0, z])); solid(scene, merge(rods.map(([x, , z]) => rod(.045, 1.1, .045, 10).translate(x, 5.35, z))), dark); 

  // --- two steam generators and the pressurizer; the right-hand one is cut open
  const gen = (x, z, open) => {
    const p = curve([[0, .85], [.42, .95], [.61, 1.3], [.62, 2.3], [.63, 3.3], [.86, 4.1], [.9, 4.8], [.86, 5.5], [.5, 6.05], [0, 6.2]], 60), back = p.slice().reverse().map(([r, y]) => [Math.max(.001, r - .09), clamp(y, .95, 6.1)]);
    open ? lathe([...p, ...back], navy, scene, [x, 0, z], 1.05, Math.PI * 2 - 2.1, matte("#44577c", { side: D })) : lathe(p, navy, scene, [x, 0, z]);
    solid(scene, rod(.75, .7, .6), floor, [x, .55, z]);
    if (open) for (let i = 0; i < 4; i++) { const r = .12 + i * .1; pipe(scene, route([V(x - r, 1.25, z + .06), V(x - r, 3.2 + i * .13, z + .06), V(x + r, 3.2 + i * .13, z + .06), V(x + r, 1.25, z + .06)], r * .95), .035, HOT, "#d58a72", { rate: run, speed: 1.2 }); }
  };
  const sg = [DOME[0] + 2.35, DOME[2] + .55]; gen(...sg, true); gen(DOME[0] - 2.45, DOME[2] + .1, false);
  const pz = [DOME[0] - .9, DOME[2] - 2.1]; lathe(curve([[0, 2.3], [.36, 2.42], [.45, 2.8], [.45, 3.8], [.45, 4.8], [.36, 5.2], [0, 5.32]]), steel, scene, [pz[0], 0, pz[1]]); solid(scene, rod(.4, 2.2), floor, [pz[0], 1.2, pz[1]]);

  // reactor water (never leaves the dome)
  pipe(scene, route([V(vx + .9, 3.35, vz - .1), V(vx + 1.45, 3.35, vz - .1), V(vx + 1.45, .95, vz - .1), V(sg[0] - .2, .95, sg[1] + .1)], .3), .16, HOT, HOT, { rate: run });
  pipe(scene, route([V(sg[0] + .2, 1.1, sg[1] + .3), V(sg[0] + .2, .55, sg[1] + .75), V(vx + 1.1, .55, sg[1] + 1.4), V(vx + 1.1, 2.9, vz + .3), V(vx + .85, 2.9, vz + .2)], .25), .13, "#d58a72", "#d58a72", { rate: run });
  pipe(scene, route([V(vx - .9, 3.35, vz - .1), V(vx - 1.5, 3.35, vz - .1), V(vx - 1.5, 1.2, vz - .5), V(DOME[0] - 2.2, 1.2, DOME[2] + .3)], .3), .16, HOT, HOT, { rate: run });

  // --- the turbine hall, roof and front left off
  const HX = 4.6, HZ = -5.1, HW = 11, HD = 5.2, AX = 3.05;
  solid(scene, box(HW, .2, HD), floor, [HX, .1, HZ]);
  const brick = matte("#dfe3e8", { paint: "c = mix(c, inkC, 0.16 * rule(vW.x * 1.6, 0.035)); if (vW.y > 3.7 && vW.y < 4.7 && fract((vW.x + 0.9) / 1.375) > 0.2) { c = vec3(0.56, 0.68, 0.80); c = mix(c, vec3(1.0), 0.5 * step(0.55, fract((vW.x + vW.y) * 0.7))); }" });
  solid(scene, box(HW, 5.2, .18), brick, [HX, 2.8, HZ - HD / 2]); solid(scene, box(HW + .1, .16, .4), navy, [HX, 5.45, HZ - HD / 2]);
  solid(scene, box(.18, 1.25, HD), pale, [HX - HW / 2, .8, HZ]); solid(scene, box(.18, 1.25, HD), pale, [HX + HW / 2, .8, HZ]);
  const frame = []; for (let i = 0; i <= 4; i++) { const x = HX - HW / 2 + .1 + i * (HW - .2) / 4; frame.push(box(.16, 5.2, .16).translate(x, 2.8, HZ - HD / 2 + .2), box(.12, .22, 2).translate(x, 5.25, HZ - HD / 2 + 1.1)); } solid(scene, merge(frame), navy);
  solid(scene, box(HW - .6, .16, 3.1), floor, [HX, 1.95, HZ - .3]); // the turbine deck
  instances(scene, box(.22, 1.8, .22), pale, [-.5, 6.6, 9.6].flatMap((x) => [[x, 1.0, HZ + 1.05], [x, 1.0, HZ - 1.6]]));

  // turbines: one closed high-pressure stage, two open low-pressure ones
  const rotor = new THREE.Group(); rotor.position.set(0, AX, HZ - .2); scene.add(rotor);
  solid(rotor, rod(.13, 9.4, .13, 24).rotateZ(Math.PI / 2), steel, [HX - .1, 0, 0]);
  const blades = []; const wheel = (x, r) => { blades.push(rod(r * .42, .13, r * .42, 28).rotateZ(Math.PI / 2).translate(x, 0, 0)); for (let i = 0; i < 26; i++) blades.push(box(.035, r * .6, .1).rotateY(.5).translate(0, r * .7, 0).rotateX(i * Math.PI * 2 / 26).translate(x, 0, 0)); };
  for (const c of [2.55, 5.1]) for (const [d, r] of [[-.86, 1], [-.56, .84], [-.28, .68], [.28, .68], [.56, .84], [.86, 1]]) wheel(c + d, r);
  solid(rotor, merge(blades), matte("#dfe4ea", { hatch: .5 }));
  const half = (r, l) => new THREE.CylinderGeometry(r, r, l, 48, 1, false, Math.PI, Math.PI).rotateZ(Math.PI / 2);
  const casing = matte("#6f8fbf", { side: D });
  for (const c of [2.55, 5.1]) { solid(scene, new THREE.CylinderGeometry(1.16, 1.16, 2.2, 48, 1, true, Math.PI, Math.PI).rotateZ(Math.PI / 2), casing, [c, AX, HZ - .2]); for (const s of [-1.1, 1.1]) solid(scene, half(1.2, .1), casing, [c + s, AX, HZ - .2]); }
  const hp = lathe([[.001, -.8], [.34, -.8, 1], ...curve([[.34, -.8], [.55, -.45], [.64, 0], [.55, .45], [.34, .8]], 24), [.001, .8]], casing, scene, [.55, AX, HZ - .2]); hp.rotation.z = Math.PI / 2;
  solid(scene, rod(.72, 1.9, .72, 48).rotateZ(Math.PI / 2), matte("#c4874c"), [8.1, AX, HZ - .2]); for (const x of [7.35, 7.75, 8.15, 8.55, 8.9]) solid(scene, rod(.77, .07, .77, 48).rotateZ(Math.PI / 2), matte("#a96f39"), [x, AX, HZ - .2]);
  solid(scene, box(2.0, .5, 1.1), dark, [8.1, 2.25, HZ - .2]); solid(scene, box(1.0, .45, .8), dark, [.55, 2.25, HZ - .2]);

  // the condenser under them, front open: river-cool tubes in a steam box
  const cz = HZ - .1; solid(scene, box(5, 1.5, .1), navy, [3.85, .98, cz - .9]); for (const x of [1.35, 6.35]) solid(scene, box(.12, 1.5, 1.9), navy, [x, .98, cz]); solid(scene, box(5, .1, 1.9), navy, [3.85, .28, cz]);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) pipe(scene, new THREE.LineCurve3(V(6.3, .55 + r * .3, cz + .55 - k * .4), V(1.4, .55 + r * .3, cz + .55 - k * .4)), .07, COOL, "#7f86ea", { rate: run, speed: 1.1 });

  // steam to the turbines, water back to the dome
  pipe(scene, route([V(sg[0], 6.1, sg[1]), V(sg[0], 6.9, sg[1]), V(-1.5, 6.9, sg[1]), V(-1.5, 4.3, HZ - .2), V(.55, 4.3, HZ - .2), V(.55, 3.6, HZ - .2)], .4), .17, FLUID, FLUID, { rate: run, speed: 1.7 });
  pipe(scene, route([V(.9, 3.55, HZ - .5), V(.9, 4.65, HZ - .9), V(5.1, 4.65, HZ - .9), V(5.1, 4.0, HZ - .4)], .35), .13, FLUID, FLUID, { rate: run, speed: 1.7 }); pipe(scene, new THREE.LineCurve3(V(2.55, 4.65, HZ - .9), V(2.55, 3.9, HZ - .5)), .13, FLUID, FLUID, { rate: run, speed: 1.7 });
  pipe(scene, route([V(2, .4, cz + .95), V(2, .4, -1.7), V(-1.6, .4, -1.7), V(-1.6, .4, -2.9), V(-3.2, .4, -3.3), V(-3.2, 2.6, sg[1] + .1), V(sg[0] + .6, 2.6, sg[1] + .1)], .35), .12, "#4fa673", FLUID, { rate: run });
  solid(scene, rod(.32, .6), dark, [-.3, .5, -1.7]); solid(scene, rod(.2, .5), pale, [-.3, 1.0, -1.7]);

  // --- the cooling tower
  const [tx, , tz] = TOWER, rad = (y) => 2.75 * Math.sqrt(1 + ((y - 9) / 6.6) ** 2), skin = [], open = 1.15;
  for (let i = 0; i <= 26; i++) { const y = 1.2 + i * .42; skin.push([rad(y), y, i === 26]); } for (let i = 26; i >= 0; i--) { const y = 1.2 + i * .42; skin.push([rad(y) - .2, y, i === 26 || i === 0]); }
  const face = .2; lathe(skin, matte("#ece8df", { side: D, freq: 3, paint: "c = mix(c, inkC, 0.09 * rule(vW.y * 0.9, 0.03));" }), scene, TOWER, face + open / 2, Math.PI * 2 - open, cut);
  const legs = [], base = rad(1.2) - .1, foot = base + .45; for (let i = 0; i < 30; i++) { const a = i * Math.PI / 15, b = a + Math.PI / 15; legs.push(beam(V(Math.sin(a) * foot, 0, Math.cos(a) * foot), V(Math.sin(b) * base, 1.25, Math.cos(b) * base), .07), beam(V(Math.sin(b) * foot, 0, Math.cos(b) * foot), V(Math.sin(a) * base, 1.25, Math.cos(a) * base), .07)); } solid(scene, merge(legs), pale, TOWER);
  solid(scene, rod(foot + .5, .16, foot + .5, 72), floor, [tx, .08, tz]); solid(scene, rod(foot - .2, .2, foot - .2, 72), matte("#86b3cf", { hatch: 0 }), [tx, .12, tz]);
  solid(scene, rod(rad(2.4) - .25, .7, rad(2.7) - .25, 72), matte("#9dc0d4", { paint: "c = mix(c, inkC, 0.35 * rule(vU.x * 60.0, 0.07));" }), [tx, 2.4, tz]);
  const rain = []; for (let i = 0; i < 90; i++) { const a = chance(i, 4) * 6.28, r = Math.sqrt(chance(i, 5)) * 4; rain.push([tx + Math.sin(a) * r, 0, tz + Math.cos(a) * r]); }
  const drops = instances(scene, box(.035, .3, .035), matte("#4d6fd8", { hatch: 0 }), rain, { cast: false });
  pipe(scene, route([V(6.4, 1.3, cz - .4), V(11.4, 1.3, cz - .4), V(11.4, .5, -9), V(11.4, .5, -11), V(tx + .5, 3.3, tz + 4.4), V(tx, 3.3, tz + 1)], .5), .19, "#7f86ea", "#7f86ea", { rate: run, speed: 1.2 });
  pipe(scene, route([V(tx - 2.2, .4, tz + 4.6), V(tx - 2.2, .4, -9), V(12.2, .4, -8.4), V(12.2, .4, cz + .3), V(6.4, .5, cz + .3)], .5), .19, COOL, COOL, { rate: run, speed: 1.2 });

  // the plume is water vapour
  const puffs = 90, cloud = instances(scene, new THREE.IcosahedronGeometry(1, 3), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#5a5c63", transparent: true, opacity: .55, depthWrite: false }), Array.from({ length: puffs }, () => [0, 0, 0]), { cast: false }); cloud.layers.set(1); cloud.receiveShadow = false;

  // --- the way out, and what makes it a place
  solid(scene, box(1.6, 1.2, 1.2), matte("#8fa08f"), [11.4, .8, -2.2]); for (const x of [10.9, 11.4, 11.9]) { solid(scene, rod(.11, .5), matte("#a5573f"), [x, 1.6, -2.2]); }
  pipe(scene, route([V(8.7, 2.6, HZ + .6), V(8.7, 2.2, -2.0), V(10.6, 1.9, -2.2)], .3), .06, INK, INK, { rate: run, speed: 1.6 });
  towers(scene, [[14.2, -4.4], [18, -11], [22.5, -19]], height, V(11.4, 1.9, -2.2), "#3a4152", run);
  solid(scene, box(2.6, 1.3, 1.5), pale, [-2.7, .65, -8.4]); solid(scene, box(2.8, .12, 1.7), navy, [-2.7, 1.36, -8.4]); truck(scene, [1.6, 0, .5], .12); truck(scene, [6.6, 0, .75], Math.PI + .06, "#d8b26a");
  const cone = [], trunk = [], round = [];
  for (let i = 0; i < 520; i++) { const x = -30 + 62 * chance(i, 11), z = 1 - 40 * chance(i, 12); if ((Math.abs(x - .6) < 14 && z > -10.4) || Math.hypot(x - tx, z - tz) < 7 || (z > -18 && Math.abs(x - 9) < 4.5) || z > bank(x) - 1) continue; if (chance(i, 14) > .62 - .25 * noise(x * .2, z * .2)) continue; const s = .75 + .7 * chance(i, 13), y = height(x, z); trunk.push([x, y + .2 * s, z, 0, s]); (i % 3 ? cone : round).push([x, y + (i % 3 ? 1.15 : 1.0) * s, z, i, s]); }
  instances(scene, rod(.07, .5, .06, 8), matte("#8a6b4d"), trunk);
  instances(scene, merge([new THREE.ConeGeometry(.52, 1.0, 9).translate(0, -.3, 0), new THREE.ConeGeometry(.4, .85, 9).translate(0, .15, 0), new THREE.ConeGeometry(.26, .7, 9).translate(0, .6, 0)]), matte("#6f8f6e"), cone);
  instances(scene, new THREE.IcosahedronGeometry(.62, 1), matte("#8faa72", { flat: true }), round);

  const o = new THREE.Object3D(), hot = new THREE.Color("#ffc45c"), cold = new THREE.Color("#8d6a5a"); let level = 1, now = 1, clock = 0, down = 0, lastDown = 9;
  return Object.assign(stage, {
    set({ power }) { level = power; }, step() {}, snap() { now = level; down = 1 - level; this.advance(0); }, busy: () => Math.abs(now - level) > .003, tags: () => [],
    advance(dt) {
      now += (level - now) * (1 - Math.exp(-dt * 1.8)); down += ((1 - level) - down) * (1 - Math.exp(-dt * 4)); clock += dt * (.25 + .75 * now);
      run.value += dt * (.12 + .88 * now); rotor.rotation.x += dt * 9 * now; glow.value.copy(cold).lerp(hot, now);
      if (Math.abs(down - lastDown) > .001) { rods.forEach(([x, , z], i) => { o.position.set(x, 3.75 - 1.5 * down, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); control.setMatrixAt(i, o.matrix); }); control.instanceMatrix.needsUpdate = true; stage.shadows(); lastDown = down; }
      rain.forEach(([x, , z], i) => { o.position.set(x, 1.9 - 1.7 * ((clock * .9 + chance(i, 6)) % 1), z); o.scale.setScalar(1); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); }); drops.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < puffs; i++) { const t = (clock * .05 + i / puffs) % 1, w = 1.2 + 2.1 * t, a = i * 2.4; const s = (.95 + 1.5 * t) * smooth(0, .1, t) * (1 - smooth(.72, 1, t)) * Math.pow(now, .6) * (.8 + .4 * chance(i, 8)); o.position.set(tx + 5.2 * t * t + Math.cos(a) * w * .75, 11.3 + 8 * t, tz + Math.sin(a) * w * .7); o.rotation.set(a, a, 0); o.scale.setScalar(Math.max(s, .0001)); o.updateMatrix(); cloud.setMatrixAt(i, o.matrix); } cloud.instanceMatrix.needsUpdate = true;
    },
  });
}
