// "How a geothermal plant works": the interactive explainer on the Ormat report page.
// site.js loads this file only when the section comes near the screen. The words are in STEPS; the model is geothermal-scene.js.

const STEPS = [
  { title: "Follow the heat", at: null, target: [0.2, -3.1, -2.5], distance: 37, yaw: -0.42, pitch: 0.3,
    text: "This plant turns hot water from deep underground into electricity. Drag to turn it, or tap a number to see what each part does." },
  { title: "Hot, cracked rock", at: [-1.5, -6.1, 0.3], target: [0, -5.2, 0], distance: 27, yaw: -0.16, pitch: 0.08,
    text: "Water trapped in cracked rock soaks up the Earth's heat. A natural site needs heat, water and cracks for the water to move through.",
    ormat: "Ormat is developing enhanced geothermal systems (EGS), which are human-made reservoirs for hot rock that lacks enough water or cracks." },
  { title: "The production well", at: [-7.6, -2.6, 0.3], target: [-6.6, -2, -0.6], distance: 21, yaw: -0.5, pitch: 0.2,
    text: "A production well brings the hot water up to the surface, where pipes carry it to the plant.",
    ormat: "Plants take two to three years from first well to operation, so money goes out well before power sales begin." },
  { title: "The heat exchanger", at: [-4, 1.5, -2.3], target: [-3.6, 1.2, -3], distance: 14, yaw: -0.35, pitch: 0.36,
    text: "The hot water heats a second fluid that boils at a much lower temperature. The two never mix, and only their heat is shared. Two fluids is why it's called a binary plant.",
    ormat: "Ormat has used pentane as the second fluid. At normal pressure it boils at about 97°F, where water needs 212°F." },
  { title: "The turbine and generator", at: [2.75, 2.15, -3], target: [1.6, 1.1, -3], distance: 14, yaw: -0.25, pitch: 0.34,
    text: "The second fluid boils into vapor, and the vapor spins a turbine. The turbine turns a generator, which sends power out to the grid.",
    ormat: "Underground heat is there day and night. Ormat's geothermal plants ran at an 84% capacity factor in 2025." },
  { title: "The air-cooled condenser", at: [0.2, 2.7, -6.2], target: [0.2, 1.8, -6], distance: 18, yaw: 0.3, pitch: 0.52,
    text: "Fans blow air past the used vapor until it turns back into liquid. A pump then returns it to the heat exchanger, and the loop starts again.",
    ormat: "Warm air carries away less heat, so air-cooled plants like this one make less power on hot days." },
  { title: "The injection well", at: [7.6, -2.6, 0.3], target: [5.4, -3, -0.6], distance: 24, yaw: 0.32, pitch: 0.18,
    text: "The cooled water goes back underground, where it helps keep up the reservoir's pressure and heats up again.",
    ormat: "Ormat says its binary plants return all of the geothermal fluid to the ground." },
];

const kelvin = (f) => ((f - 32) * 5) / 9 + 273.15;
// The most any engine could turn into work between two temperatures (the Carnot limit).
export const heatLimit = (waterF, airF) => Math.max(0, 1 - kelvin(airF) / kelvin(waterF));

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const MAX_YAW = 1.1, MIN_PITCH = 0.03, MAX_PITCH = 0.95;

function markup() {
  const pins = STEPS.map((s, i) => (s.at ? `<button type="button" class="geo-pin" data-step="${i}" aria-label="${i}: ${s.title}">${i}</button>` : "")).join("");
  return `
    <div class="geo-view"><div class="geo-stage">
      <canvas aria-hidden="true"></canvas>
      <div class="geo-pins" role="group" aria-label="Parts of the plant">${pins}</div>
    </div>
    <ul class="geo-key" aria-label="Pipe colors"><li class="hot">Hot water</li><li class="fluid">Second fluid</li><li class="cool">Cooled water</li></ul>
    </div>
    <div class="geo-panel">
      <div class="geo-copy" aria-live="polite"></div>
      <div class="geo-nav">
        <button type="button" class="geo-btn" data-go="-1">Back</button>
        <button type="button" class="geo-btn geo-next" data-go="1">Start</button>
      </div>
      <div class="geo-try">
        <h3>Try it: what makes a good site?</h3>
        <label>Water from the ground <output data-out="water"></output><input type="range" data-in="water" min="200" max="360" step="5" value="330"></label>
        <label>Air outside <output data-out="air"></output><input type="range" data-in="air" min="20" max="110" step="5" value="60"></label>
        <p class="geo-result" aria-live="polite">At most <b data-out="limit"></b> of the heat could become electricity.</p>
        <p class="geo-small">This is the limit set by physics. Real plants get well below it, but it moves the same way.</p>
      </div>
    </div>`;
}

export function mount(root) {
  const host = root.querySelector("[data-geo]");
  const canvasTest = document.createElement("canvas");
  if (!canvasTest.getContext("webgl2")) return Promise.resolve(false); // the written steps already on the page stay
  return import("./geothermal-scene.js?v=20261222a").then(({ buildScene }) => {
    const fallback = host.innerHTML;
    host.innerHTML = markup();
    try {
      start(host, buildScene(host.querySelector("canvas")));
    } catch (error) {
      host.innerHTML = fallback;
      throw error;
    }
    host.classList.add("is-live");
    return true;
  });
}

function start(host, model) {
  const stage = host.querySelector(".geo-stage"), copy = host.querySelector(".geo-copy");
  const pins = [...host.querySelectorAll(".geo-pin")];
  const [back, next] = host.querySelectorAll("[data-go]");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let step = 0, power = 0.5, width = 1, height = 1, visible = false, frame = 0, before = 0;
  const pose = (s) => ({ target: [...s.target], distance: s.distance, yaw: s.yaw, pitch: s.pitch });
  let goal = pose(STEPS[0]), view = pose(STEPS[0]);

  function show(i) {
    step = clamp(i, 0, STEPS.length - 1);
    const s = STEPS[step];
    goal = pose(s);
    if (still.matches) view = pose(s);
    copy.innerHTML = `${step ? `<p class="geo-count">${step} of ${STEPS.length - 1}</p>` : ""}<h3>${s.title}</h3><p>${s.text}</p>${s.ormat ? `<p class="geo-ormat"><b>For Ormat</b> ${s.ormat}</p>` : ""}`;
    pins.forEach((p) => p.setAttribute("aria-pressed", String(Number(p.dataset.step) === step)));
    back.disabled = step === 0;
    next.textContent = step === 0 ? "Start" : step === STEPS.length - 1 ? "Start over" : "Next";
    wake();
  }

  function place() {
    const fit = Math.max(1, 1.45 / (width / height)); // stand further back on tall, narrow screens
    const d = view.distance * fit, [x, y, z] = view.target;
    model.camera.position.set(x + d * Math.sin(view.yaw) * Math.cos(view.pitch), y + d * Math.sin(view.pitch), z + d * Math.cos(view.yaw) * Math.cos(view.pitch));
    model.camera.lookAt(x, y, z);
    model.camera.updateMatrixWorld();
    for (const pin of pins) {
      const p = model.project(STEPS[pin.dataset.step].at, width, height);
      pin.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
      pin.classList.toggle("is-off", p.x < 14 || p.y < 14 || p.x > width - 14 || p.y > height - 14);
    }
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(0.05, (now - before) / 1000 || 0);
    before = now;
    const k = 1 - Math.exp(-dt * 5), ease = (a, b) => a + (b - a) * k;
    view = { target: view.target.map((v, i) => ease(v, goal.target[i])), distance: ease(view.distance, goal.distance), yaw: ease(view.yaw, goal.yaw), pitch: ease(view.pitch, goal.pitch) };
    if (!still.matches) model.advance(dt, power);
    place();
    model.render();
    const moving = Math.abs(view.yaw - goal.yaw) + Math.abs(view.pitch - goal.pitch) + Math.abs(view.distance - goal.distance) > 0.002;
    if (visible && (!still.matches || moving)) wake();
  }
  function wake() { if (!frame && visible) frame = requestAnimationFrame(tick); }

  // Turning: sideways drags turn the model; on touch screens, up and down still scrolls the page.
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || !e.isPrimary) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: goal.yaw, pitch: goal.pitch };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("is-dragging");
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const yaw = clamp(drag.yaw - (e.clientX - drag.x) * 0.006, -MAX_YAW, MAX_YAW);
    const pitch = e.pointerType === "touch" ? drag.pitch : clamp(drag.pitch + (e.clientY - drag.y) * 0.005, MIN_PITCH, MAX_PITCH);
    goal = { ...goal, yaw, pitch };
    if (still.matches) view = { ...view, yaw, pitch };
    wake();
  });
  const release = () => { drag = null; stage.classList.remove("is-dragging"); };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  pins.forEach((p) => p.addEventListener("click", () => show(Number(p.dataset.step))));
  back.addEventListener("click", () => show(step - 1));
  next.addEventListener("click", () => show(step === STEPS.length - 1 ? 0 : step + 1));

  const read = (name) => Number(host.querySelector(`[data-in="${name}"]`).value);
  const write = (name, value) => { host.querySelector(`[data-out="${name}"]`).textContent = value; };
  function sliders() {
    const water = read("water"), air = read("air"), limit = heatLimit(water, air);
    write("water", `${water}°F`);
    write("air", `${air}°F`);
    write("limit", `${Math.round(limit * 100)}%`);
    power = clamp((limit - 0.12) / 0.3, 0, 1);
    wake();
  }
  host.querySelectorAll("input").forEach((i) => i.addEventListener("input", sliders));

  new ResizeObserver(() => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    model.resize(width, height);
    place();
    model.render();
  }).observe(stage);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; before = performance.now(); wake(); }).observe(stage);
  sliders();
  show(0);
}
