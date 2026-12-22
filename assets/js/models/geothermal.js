// The geothermal plant on the Ormat report (set `explainer: "geothermal"` on a report in reports.js).
import { mount as mountModel } from "./ui.js?v=20261222b";
import { buildScene, WELL_IN, WELL_OUT } from "./geothermal-scene.js?v=20261222b";
import { HOT, FLUID, COOL, clamp } from "./kit.js?v=20261222b";

// Where the camera looks at each step, and where its number sits on the model.
const PLACES = {
  views: [
    { target: [0.2, -1.9, -3], distance: 41.5, yaw: -.36, pitch: .27 },
    { target: [0, -4.9, 0], distance: 31, yaw: -.14, pitch: .08 },
    { target: [-6, -1.9, -1], distance: 21, yaw: -.42, pitch: .2 },
    { target: [-3.9, 1.5, -2.9], distance: 13.5, yaw: -.22, pitch: .36 },
    { target: [2.7, 1.7, -2.9], distance: 14.5, yaw: -.2, pitch: .32 },
    { target: [.1, 2.9, -7.4], distance: 26, yaw: .32, pitch: .5 },
    { target: [5.6, -2.3, -1], distance: 24, yaw: .34, pitch: .18 } ],
  pins: [null, [-.4, -6.3, .2], [WELL_IN, -2.9, .3], [-3.9, 2.0, -2.0], [2.0, 3.0, -2.9], [.1, 4.9, -7], [WELL_OUT, -2.9, .3]] };

const WORDS = [
  { title: "Follow the heat", text: "This plant turns hot water from deep underground into electricity. Drag to turn it, or tap a number to see what each part does." },
  { title: "Hot, cracked rock", text: "Water trapped in cracked rock soaks up the Earth's heat. A natural site needs heat, water and cracks for the water to move through.", note: "Ormat is developing enhanced geothermal systems (EGS), which are human-made reservoirs for hot rock that lacks enough water or cracks." },
  { title: "The production well", text: "A production well brings the hot water up to the surface, where pipes carry it to the plant.", note: "Plants take two to three years from first well to operation, so money goes out well before power sales begin." },
  { title: "The heat exchanger", text: "The hot water heats a second fluid that boils at a much lower temperature. The two never mix, and only their heat is shared. Two fluids is why it's called a binary plant.", note: "Ormat has used pentane as the second fluid. At normal pressure it boils at about 97°F, where water needs 212°F." },
  { title: "The turbine and generator", text: "The second fluid boils into vapor, and the vapor spins a turbine. The turbine turns a generator, which sends power out to the grid.", note: "Underground heat is there day and night. Ormat's geothermal plants ran at an 84% capacity factor in 2025." },
  { title: "The air-cooled condenser", text: "Fans blow air past the used vapor until it turns back into liquid. A pump then returns it to the heat exchanger, and the loop starts again.", note: "Warm air carries away less heat, so air-cooled plants like this one make less power on hot days." },
  { title: "The injection well", text: "The cooled water goes back underground, where it helps keep up the reservoir's pressure and heats up again.", note: "Ormat says its binary plants return all of the geothermal fluid to the ground." } ];

const steps = WORDS.map((w, i) => ({ ...w, ...PLACES.views[i], at: PLACES.pins[i] }));
const kelvin = (f) => ((f - 32) * 5) / 9 + 273.15;
// The most any engine could turn into work between two temperatures (the Carnot limit).
export const heatLimit = (waterF, airF) => Math.max(0, 1 - kelvin(airF) / kelvin(waterF));

const options = { label: "plant", about: "Ormat", build: buildScene, steps, key: [["Hot water", HOT], ["Second fluid", FLUID], ["Cooled water", COOL]],
  trial: { html: `<h3>Try it: what makes a good site?</h3><label>Water from the ground <output data-out="water"></output><input type="range" data-in="water" min="200" max="360" step="5" value="330"></label>
    <label>Air outside <output data-out="air"></output><input type="range" data-in="air" min="20" max="110" step="5" value="60"></label><p class="geo-result" aria-live="polite">At most <b data-out="limit"></b> of the heat could become electricity.</p><p class="geo-small">This is the limit set by physics. Real plants get well below it, but it moves the same way.</p>`,
    update($, model) { const water = Number($("[data-in=water]").value), air = Number($("[data-in=air]").value), limit = heatLimit(water, air); model.set({ power: clamp((limit - .12) / .3, 0, 1) }); $("[data-out=water]").textContent = `${water}°F`; $("[data-out=air]").textContent = `${air}°F`; $("[data-out=limit]").textContent = `${Math.round(limit * 100)}%`; } } };

export const mount = (section) => mountModel(section.querySelector("[data-geo]"), options);
