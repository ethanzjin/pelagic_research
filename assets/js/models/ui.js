import { clamp, time } from "./kit.js?v=20261227d";
const MAX_YAW = 1.15, MIN_PITCH = .04, MAX_PITCH = 1;
// Swaps the written steps for the model. If the 3D cannot start, or the browser takes its graphics back later, the written
// steps come back.
export function mount(host, options) {
  const words = host.innerHTML, restore = () => { host.classList.remove("is-live", "is-lit"); host.innerHTML = words; };
  try { return start(host, options, () => { restore(); host.closest("section")?.classList.add("is-static"); }); } catch (error) { restore(); throw error; }
}

function start(host, { steps, key, about, build, trial, label }, onLost) {
  const pins = steps.map((s, i) => s.at ? `<button type="button" class="geo-pin" data-step="${i}" aria-label="${i}: ${s.title}">${i}</button>` : "").join("");
  host.innerHTML = `<div class="geo-view"><div class="geo-stage"><canvas aria-hidden="true"></canvas><div class="geo-tags" aria-hidden="true"></div><div class="geo-pins" role="group" aria-label="Parts of the ${label}">${pins}</div></div>
    <ul class="geo-key" aria-label="Line colors">${key.map(([n, c]) => `<li style="--k:${c}">${n}</li>`).join("")}</ul></div>
    <div class="geo-panel"><div class="geo-copy" aria-live="polite"></div><div class="geo-nav"><button type="button" class="geo-btn" data-go="-1">Back</button><button type="button" class="geo-btn geo-next" data-go="1">Start</button></div><div class="geo-try">${trial.html}</div></div>`;
  host.classList.add("is-live", "is-lit");
  const stage = host.querySelector(".geo-stage"), copy = host.querySelector(".geo-copy"), dots = [...host.querySelectorAll(".geo-pin")], [back, next] = host.querySelectorAll("[data-go]"), tagBox = host.querySelector(".geo-tags");
  const model = build(host.querySelector("canvas")), still = matchMedia("(prefers-reduced-motion: reduce)"), $ = (q) => host.querySelector(q);
  let step = 0, width = 1, height = 1, visible = false, frame = 0, before = 0, lost = false;
  const pose = (s) => ({ target: [...s.target], distance: s.distance, yaw: s.yaw, pitch: s.pitch }); let goal = pose(steps[0]), view = pose(steps[0]);
  function show(i) {
    step = clamp(i, 0, steps.length - 1); const s = steps[step]; goal = pose(s); model.step(step);
    if (still.matches) { view = pose(s); model.snap(); }
    copy.innerHTML = `${step ? `<p class="geo-count">${step} of ${steps.length - 1}</p>` : ""}<h3>${s.title}</h3><p>${s.text}</p>${s.note ? `<p class="geo-ormat"><b>For ${about}</b> ${s.note}</p>` : ""}`;
    dots.forEach((p) => p.setAttribute("aria-pressed", String(Number(p.dataset.step) === step))); back.disabled = step === 0; next.textContent = step === 0 ? "Start" : step === steps.length - 1 ? "Start over" : "Next"; wake();
  }
  function place() {
    const fit = Math.max(1, 1.45 / (width / height)), d = view.distance * fit, [x, y, z] = view.target, c = model.camera;
    c.position.set(x + d * Math.sin(view.yaw) * Math.cos(view.pitch), y + d * Math.sin(view.pitch), z + d * Math.cos(view.yaw) * Math.cos(view.pitch)); c.lookAt(x, y, z); c.updateMatrixWorld();
    const names = model.tags();
    for (const pin of dots) { const p = model.project(steps[pin.dataset.step].at, width, height); pin.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`; pin.classList.toggle("is-off", names.length > 0 || p.x < 18 || p.y < 18 || p.x > width - 18 || p.y > height - 18); }
    if (tagBox.childElementCount !== names.length) tagBox.innerHTML = names.map((t) => `<span>${t.name}</span>`).join("");
    names.forEach((t, i) => { const p = model.project(t.at, width, height); tagBox.children[i].style.transform = `translate(${Math.max(p.x, tagBox.children[i].offsetWidth + 4).toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-100%, -50%)`; });
  }
  function tick(now) {
    frame = 0; const dt = Math.min(.05, (now - before) / 1000 || 0); before = now; const k = 1 - Math.exp(-dt * 4), e = (a, b) => a + (b - a) * k;
    view = { target: view.target.map((v, i) => e(v, goal.target[i])), distance: e(view.distance, goal.distance), yaw: e(view.yaw, goal.yaw), pitch: e(view.pitch, goal.pitch) };
    if (!still.matches) { time.value += dt; model.advance(dt); } place(); model.render();
    if (visible && (!still.matches || Math.abs(view.yaw - goal.yaw) + Math.abs(view.pitch - goal.pitch) > .002)) wake();
  }
  function wake() { if (!frame && visible && !lost) frame = requestAnimationFrame(tick); }
  let drag = null;
  stage.addEventListener("pointerdown", (e) => { if (e.target.closest("button") || !e.isPrimary) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: goal.yaw, pitch: goal.pitch }; stage.setPointerCapture(e.pointerId); stage.classList.add("is-dragging"); });
  stage.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const yaw = clamp(drag.yaw - (e.clientX - drag.x) * .006, -MAX_YAW, MAX_YAW), pitch = e.pointerType === "touch" ? drag.pitch : clamp(drag.pitch + (e.clientY - drag.y) * .005, MIN_PITCH, MAX_PITCH); goal = { ...goal, yaw, pitch }; if (still.matches) view = { ...view, yaw, pitch }; wake(); });
  const release = () => { drag = null; stage.classList.remove("is-dragging"); }; stage.addEventListener("pointerup", release); stage.addEventListener("pointercancel", release);
  dots.forEach((p) => p.addEventListener("click", () => show(Number(p.dataset.step)))); back.addEventListener("click", () => show(step - 1)); next.addEventListener("click", () => show(step === steps.length - 1 ? 0 : step + 1));
  const change = () => { trial.update($, model); if (still.matches) model.snap(); wake(); }; host.querySelectorAll(".geo-try input").forEach((i) => i.addEventListener("input", change));
  const sized = new ResizeObserver(() => { width = stage.clientWidth; height = stage.clientHeight; if (!width || !height) return; model.resize(width, height); place(); model.render(); }); sized.observe(stage);
  const watched = new IntersectionObserver(([e]) => { visible = e.isIntersecting; before = performance.now(); wake(); }); watched.observe(stage);
  host.querySelector("canvas").addEventListener("webglcontextlost", () => { lost = true; cancelAnimationFrame(frame); sized.disconnect(); watched.disconnect(); onLost(); }, { once: true });
  change(); model.snap(); show(0); return { show, model };
}
