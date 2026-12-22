// The drawing kit: sunlit, softly shaded models with even pen lines, so they sit beside the site's ink drawings.
import * as THREE from "../../vendor/three/three.lit.min.js?v=20261222b";
THREE.ColorManagement.enabled = false;
export { THREE };
export const INK = "#16181d", PAPER = "#fdfcf9", SAND = "#e3ded2", HOT = "#b4472e", COOL = "#2f35d6", FLUID = "#1d8348", GOLD = "#d99a1c";
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const chance = (i, j = 0) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return mix(mix(chance(i, j), chance(i + 1, j), u), mix(chance(i, j + 1), chance(i + 1, j + 1), u), v);
}
export const time = { value: 0 };
const SUN = 2.15;

/* A shaded material with pen hatching where the sun does not reach. `paint` is GLSL that may change `c`,
   using vW (world position), vU (uv) and time. */
export function matte(color, { hatch = 1, freq = 5, paint = "", flat = false, uniforms = {}, side, glow = 0, lit = 0, opacity = 1 } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: flat, side: side ?? THREE.FrontSide, transparent: opacity < 1, opacity });
  if (glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = glow; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time, inkC: { value: new THREE.Color("#23283a") } }, uniforms);
    s.vertexShader = "varying vec3 vW; varying vec2 vU;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vW = (modelMatrix * wq).xyz; vU = uv;`);
    s.fragmentShader = `varying vec3 vW; varying vec2 vU; uniform float time; uniform vec3 inkC;
      ${Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isColor || u.value.isVector3 ? "vec3" : "float"} ${k};`).join("")}
      vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float stroke(float d, float w) { float aa = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - aa, w + aa, abs(d)); }
      float rule(float v, float w) { return stroke(abs(fract(v) - 0.5) - 0.5, w); }
    ` + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 c = diffuseColor.rgb; ${paint} diffuseColor.rgb = c; }`)
      .replace("#include <opaque_fragment>", `
      { float lit = dot(reflectedLight.directDiffuse, vec3(1.0)) / max(0.02, dot(diffuseColor.rgb, vec3(1.0))) / ${(SUN / Math.PI).toFixed(3)};
        float shade = smoothstep(0.55, 0.05, lit) * ${hatch.toFixed(2)};
        vec3 a = abs(normalize(cross(dFdx(vW), dFdy(vW))));
        vec3 d = a.y > a.x && a.y > a.z ? vec3(0.7, 0.0, 0.7) : (a.z > a.x ? vec3(0.7, 0.7, 0.0) : vec3(0.0, 0.7, 0.7));
        float q = dot(vW, d) * ${freq.toFixed(2)}, aa = fwidth(q);
        float l = mix(1.0 - smoothstep(0.16 - aa, 0.16 + aa, abs(fract(q) - 0.5)), 0.32, clamp(aa * 2.2 - 0.5, 0.0, 1.0));
        outgoingLight = mix(outgoingLight, inkC, shade * l * 0.15); outgoingLight = mix(outgoingLight, diffuseColor.rgb, ${lit.toFixed(2)}); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => [hatch, freq, lit, paint, flat, Object.keys(uniforms)].join("|");
  return m;
}

/* ---------- shapes ---------- */
export function solid(parent, geometry, material, at = [0, 0, 0], { cast = true, receive = true, line = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at); mesh.castShadow = cast; mesh.receiveShadow = receive;
  if (!line) mesh.layers.set(1);
  parent.add(mesh); return mesh;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rod = (r, h, top = r, n = 40) => new THREE.CylinderGeometry(top, r, h, n);
export function instances(parent, geometry, material, list, options) { // list: [x,y,z, rotY, sx,sy,sz]
  const mesh = new THREE.InstancedMesh(geometry, material, list.length), o = new THREE.Object3D();
  list.forEach(([x, y, z, r = 0, sx = 1, sy = sx, sz = sx], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.castShadow = options?.cast ?? true; mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh); return mesh;
}
export function beam(a, b, r, n = 6) { // a straight bar between two points
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), n), m = new THREE.Matrix4();
  m.compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
}
export function merge(list) {
  const p = [], n = [], u = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); u.push(...(g.attributes.uv?.array ?? new Float32Array(g.attributes.position.count * 2))); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); return g;
}
export function route(points, radius = .35) {
  const path = new THREE.CurvePath(); let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], r = Math.min(radius, p.distanceTo(points[i - 1]) / 2, p.distanceTo(points[i + 1]) / 2);
    const a = p.clone().add(points[i - 1].clone().sub(p).setLength(r)), b = p.clone().add(points[i + 1].clone().sub(p).setLength(r));
    path.add(new THREE.LineCurve3(last, a)); path.add(new THREE.QuadraticBezierCurve3(a, p, b)); last = b;
  }
  path.add(new THREE.LineCurve3(last, points[points.length - 1])); return path;
}
export function pipe(parent, curve, radius, from, to = from, { speed = 1, rate = null, gap = .55, line = true, cast = true } = {}) {
  const length = curve.getLength();
  const mesh = solid(parent, new THREE.TubeGeometry(curve, Math.max(24, Math.round(length * 9)), radius, 14, false), matte("#ffffff", {
    hatch: 0, lit: .6, uniforms: { from: { value: new THREE.Color(from) }, to: { value: new THREE.Color(to) }, len: { value: length }, speed: { value: speed }, gap: { value: gap }, rate: rate ?? time },
    paint: "vec3 f = mix(from, to, vU.x); float k = fract(vU.x * len * 0.8 - rate * speed); float on = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(gap - 0.08, gap, k)); c = mix(mix(f, vec3(1.0), 0.62), f, on);",
  }), [0, 0, 0], { line, cast });
  return mesh;
}
export function lathe(points, material, parent, at, start = 0, sweep = Math.PI * 2, cap = null) { // a turned wall; an open sweep gets flat cut faces
  const loop = points.map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.Group(); g.position.set(...at); parent.add(g);
  const parts = []; // every wall section keeps its own crisp corners
  const run = []; for (const p of points) run.push(p);
  let seg = [run[0]];
  const flush = () => { if (seg.length > 1) parts.push(new THREE.LatheGeometry(seg.map(([x, y]) => new THREE.Vector2(x, y)), 72, start, sweep)); };
  for (let i = 1; i < run.length; i++) { seg.push(run[i]); if (run[i][2]) { flush(); seg = [run[i]]; } }
  flush();
  for (const part of parts) solid(g, part, material);
  if (cap) for (const phi of [start, start + sweep]) { const m = solid(g, new THREE.ShapeGeometry(new THREE.Shape(loop)), cap); m.rotation.y = phi - Math.PI / 2; }
  return g;
}

export const curve = (pts, n = 48) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n).map((p) => [Math.max(.001, p.x), p.y]);

/* ---------- scenery both plants share ---------- */
export function land(parent, height, material, { span = 40, back = -46, front = 14, step = 1 } = {}) {
  const p = [], at = (x, z) => p.push(x, height(x, z), z);
  for (let z = front; z > back; z -= step) for (let x = -span; x < span; x += step) { at(x, z); at(x + step, z); at(x + step, z - step); at(x, z); at(x + step, z - step); at(x, z - step); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  // smooth normals from the height itself
  const n = []; for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2], e = .4, v = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); n.push(v.x, v.y, v.z); }
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  return solid(parent, g, material, [0, 0, 0], { cast: false });
}
export function towers(parent, places, height, from, color = COOL, rate = null) {
  const bars = [], H = 5.2;
  for (const [tx, tz] of places) {
    const y0 = height(tx, tz), w = (h) => .55 * (1 - .84 * h / H), at = (x, y, z) => V(tx + x, y0 + y, tz + z), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [x, z] of c) bars.push(beam(at(x * .55, 0, z * .55), at(x * w(H), H, z * w(H)), .035));
    for (let i = 0; i < 6; i++) { const a = i * .82, b = a + .82; for (let k = 0; k < 4; k++) { const [x, z] = c[k], [u, v] = c[(k + 1) % 4]; bars.push(beam(at(x * w(a), a, z * w(a)), at(u * w(b), b, v * w(b)), .018, 4), beam(at(u * w(a), a, v * w(a)), at(x * w(b), b, z * w(b)), .018, 4)); } }
    for (const y of [3.7, 4.7]) bars.push(beam(at(0, y, -1.25), at(0, y, 1.25), .045));
  }
  solid(parent, merge(bars), matte("#8d9198", { hatch: 0 }));
  for (const [side, y] of [[-1.15, 3.6], [1.15, 3.6], [-1.15, 4.6], [1.15, 4.6]]) {
    const hang = places.map(([x, z]) => V(x, height(x, z) + y, z + side)), path = new THREE.CurvePath(), start = from.clone().add(V(0, 0, side * .3)); let prev = start;
    for (const h of hang) { const sag = prev.clone().add(h).multiplyScalar(.5); sag.y -= .06 * prev.distanceTo(h); path.add(new THREE.QuadraticBezierCurve3(prev, sag, h)); prev = h; }
    pipe(parent, path, .035, color, color, { speed: 1.6, gap: .4, rate, line: false, cast: false });
  }
}
export function truck(parent, at, turn, color = "#f4f1ea") {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.y = turn; const b = matte(color), d = matte("#3a4152");
  solid(g, box(1.5, .3, .62), b, [0, .36, 0]); solid(g, box(.62, .32, .56), d, [.12, .66, 0]); solid(g, box(.56, .05, .58), b, [.12, .84, 0]);
  for (const x of [-.46, .46]) for (const z of [-.3, .3]) solid(g, rod(.17, .1, .17, 20), d, [x, .18, z]).rotation.x = Math.PI / 2;
  parent.add(g); return g;
}
export function fence(parent, corners, h = .7) {
  const bars = [];
  for (let i = 1; i < corners.length; i++) { const [ax, az] = corners[i - 1], [bx, bz] = corners[i], n = Math.round(Math.hypot(bx - ax, bz - az) / 1);
    for (let k = 0; k <= n; k++) { const x = mix(ax, bx, k / n), z = mix(az, bz, k / n); bars.push(beam(V(x, 0, z), V(x, h, z), .022, 4)); }
    for (const y of [.35 * h, .66 * h, .97 * h]) bars.push(beam(V(ax, y, az), V(bx, y, bz), .01, 4)); }
  solid(parent, merge(bars), matte("#6f747e", { hatch: 0 }));
}

/* ---------- renderer: colour, then shape, then the pen ---------- */
const QUAD = "varying vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const COMMON = `varying vec2 v; uniform sampler2D tD, tN; uniform mat4 invP; uniform vec2 px;
  vec3 pos(vec2 uv) { vec4 p = invP * vec4(vec3(uv, texture2D(tD, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  vec3 nor(vec2 uv) { return normalize(texture2D(tN, uv).xyz * 2.0 - 1.0); }`;

export function createStage(canvas, { fade, sun = [-6, 10, 6], reach = 24, ambient = 1.55, shadowCenter = [0, 0, -4] }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 0); renderer.autoClear = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 2, 130);
  const sky = new THREE.HemisphereLight("#dfe6f7", "#cfc3ae", ambient), light = new THREE.DirectionalLight("#fff3dd", SUN);
  light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.normalBias = .04; light.shadow.bias = -.0006; light.shadow.radius = 2.5;
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 110 });
  scene.add(sky, light, light.target); light.target.position.set(...shadowCenter);
  const setSun = (d, strength = 1, warmth = 0) => { const k = V(...d).normalize().multiplyScalar(52); light.position.copy(light.target.position).add(k); light.intensity = SUN * strength; light.color.set("#fff3dd").lerp(new THREE.Color("#ffc27a"), warmth); sky.intensity = ambient * mix(.82, 1, strength); renderer.shadowMap.needsUpdate = true; };
  setSun(sun);

  const colorRT = new THREE.WebGLRenderTarget(4, 4, { samples: 4 }), shapeRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), aoRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  shapeRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const normals = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const shared = { tD: { value: shapeRT.depthTexture }, tN: { value: shapeRT.texture }, invP: { value: camera.projectionMatrixInverse }, px: { value: new THREE.Vector2() } };
  const ao = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD, uniforms: { ...shared, P: { value: camera.projectionMatrix } }, fragmentShader: `${COMMON} uniform mat4 P;
    void main() { if (texture2D(tD, v).x >= 1.0) { gl_FragColor = vec4(1.0); return; }
      vec3 p = pos(v), n = nor(v); float R = 1.1, spin = 6.2831 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))), o = 0.0;
      vec2 r = R * vec2(P[0][0], P[1][1]) * 0.5 / -p.z;
      for (int i = 0; i < 14; i++) { float t = (float(i) + 0.5) / 14.0, a = spin + float(i) * 2.4; vec2 q = v + r * t * vec2(cos(a), sin(a)); vec3 d = pos(q) - p; float l = dot(d, d);
        o += max(0.0, dot(d, n) - 0.02 - 0.0008 * -p.z) / (l + 0.06) * step(l, R * R * 2.0); }
      gl_FragColor = vec4(vec3(clamp(1.0 - o * 0.13, 0.0, 1.0)), 1.0); }` });
  const pen = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending, vertexShader: QUAD,
    uniforms: { ...shared, tC: { value: colorRT.texture }, tA: { value: aoRT.texture }, camW: { value: camera.matrixWorld }, w: { value: 1 }, ink: { value: new THREE.Color(INK) } }, fragmentShader: `${COMMON}
    uniform sampler2D tC, tA; uniform mat4 camW; uniform float w; uniform vec3 ink;
    float fade(vec3 p) { ${fade} }
    void main() {
      vec4 c = texture2D(tC, v); float z = texture2D(tD, v).x, line = 0.0, best = z; vec2 near = v;
      vec3 p = pos(v), n = nor(v); bool empty = z >= 1.0;
      for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec2 q = v + px * w * vec2(cos(a), sin(a)); float zq = texture2D(tD, q).x;
        if (zq < best) { best = zq; near = q; }
        if (empty) { line = max(line, step(zq, 0.99999)); continue; }
        if (zq >= 1.0) { line = 1.0; continue; }
        vec3 d = pos(q) - p; float off = abs(dot(n, d)) / -p.z, bend = 1.0 - dot(n, nor(q));
        line = max(line, max(smoothstep(0.0035, 0.007, off), 0.8 * smoothstep(0.22, 0.5, bend))); }
      vec3 world = (camW * vec4(pos(near), 1.0)).xyz; float far = smoothstep(26.0, 62.0, -pos(near).z);
      float a = 0.0; for (int i = 0; i < 4; i++) a += texture2D(tA, v + px * 1.5 * vec2(float(i % 2) * 2.0 - 1.0, float(i / 2) * 2.0 - 1.0)).x * 0.25;
      if (!empty) c.rgb *= mix(vec3(0.60, 0.62, 0.74), vec3(1.0), a);
      line *= mix(0.86, 0.32, far);
      float alpha = max(c.a, line); vec3 rgb = mix(c.rgb, ink, line);
      float f = best < 1.0 ? fade(world) : 1.0; gl_FragColor = vec4(rgb, alpha) * f; }` });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ao), flatScene = new THREE.Scene(), flatCam = new THREE.Camera(); plate.frustumCulled = false; flatScene.add(plate);
  const pass = (material, target) => { plate.material = material; renderer.setRenderTarget(target); renderer.clear(); renderer.render(flatScene, flatCam); };
  return { scene, camera, renderer, setSun,
    shadows() { renderer.shadowMap.needsUpdate = true; },
    resize(width, height) {
      const dpr = window.devicePixelRatio || 1, k = clamp(dpr, 1.6, 2); renderer.setPixelRatio(k); renderer.setSize(width, height, false);
      const W = Math.round(width * k), H = Math.round(height * k); colorRT.setSize(W, H); shapeRT.setSize(W, H); aoRT.setSize(W >> 1, H >> 1);
      shared.px.value.set(1 / W, 1 / H); pen.uniforms.w.value = k * .62; camera.aspect = width / height; camera.updateProjectionMatrix();
    },
    render() {
      camera.layers.enable(1); renderer.setRenderTarget(colorRT); renderer.clear(); renderer.render(scene, camera);
      camera.layers.disable(1); scene.overrideMaterial = normals; renderer.setRenderTarget(shapeRT); renderer.clear(); renderer.render(scene, camera); scene.overrideMaterial = null;
      pass(ao, aoRT); pass(pen, null);
    },
    project(point, width, height) { const p = (point.isVector3 ? point.clone() : V(...point)).project(camera); return { x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height }; },
  };
}
